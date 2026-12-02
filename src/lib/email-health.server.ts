/**
 * Diagnostics for the booking notification email.
 *
 * The studio needs to answer one question without reading its own secrets:
 * "if someone books a call, will I be emailed?" This module answers it from
 * three angles, and reports nothing that could be used as a credential:
 *
 *   1. Setup    — which transport is configured, from which address, to which
 *                 inbox, and whether a password or API key is present at all.
 *   2. Live     — an actual sign-in to the provider (SMTP AUTH, or an
 *                 authenticated Resend request) with the configured credentials.
 *                 This catches a wrong app password, a blocked port or an
 *                 expired key before a real booking is lost.
 *   3. History  — the outcome of the most recent real notification, and the
 *                 requests currently stored on the calendar, so a silent
 *                 delivery failure is visible after the fact.
 *
 * Passwords, API keys and the mail body never leave this module. Addresses are
 * masked except the delivery address, which is the thing being checked.
 */

import { BOOKING_STORE, SLOT_BLOB_PREFIX } from "./booking-retention";
import {
  fromAddress,
  maskAddress,
  notifyAddress,
  safeErrorMessage,
  smtpSettings,
  transportKind,
  type EmailTransportKind,
} from "./email-config";

export type NotificationAttempt = {
  at: string;
  ok: boolean;
  transport: EmailTransportKind;
  /** A scrubbed reason, e.g. "EAUTH: Invalid login: 535-5.7.8 …". */
  detail: string;
};

const STATUS_KEY = "email-status";

/** Fallback for local development, where there is no Netlify Blobs store. */
let memoryAttempt: NotificationAttempt | null = null;

type HealthStore = {
  get: (key: string, options?: { type?: "json" }) => Promise<unknown>;
  setJSON: (key: string, value: unknown) => Promise<unknown>;
  list: (options?: { prefix?: string }) => Promise<{ blobs: Array<{ key: string }> }>;
};

function netlifyRuntime() {
  return Boolean(process.env["NETLIFY"] || process.env["NETLIFY_BLOBS_CONTEXT"]);
}

let storePromise: Promise<HealthStore | null> | null = null;

async function getStore(): Promise<HealthStore | null> {
  if (!netlifyRuntime()) return null;
  if (!storePromise) {
    storePromise = (async () => {
      try {
        const mod = (await import("@netlify/blobs")) as {
          getStore: (options: { name: string; consistency?: string }) => HealthStore;
        };
        return mod.getStore({ name: BOOKING_STORE, consistency: "strong" });
      } catch (error) {
        console.error("[email-health] Blobs unavailable, keeping the status in memory", error);
        return null;
      }
    })();
  }
  return storePromise;
}

/**
 * Remembers how the last notification went. Never throws: a diagnostics record
 * is not worth failing a booking that has already been accepted.
 */
export async function recordNotificationAttempt(attempt: NotificationAttempt): Promise<void> {
  memoryAttempt = attempt;
  try {
    const store = await getStore();
    await store?.setJSON(STATUS_KEY, attempt);
  } catch (error) {
    console.error("[email-health] could not store the delivery result", error);
  }
}

export async function lastNotificationAttempt(): Promise<NotificationAttempt | null> {
  try {
    const store = await getStore();
    if (!store) return memoryAttempt;
    const stored = (await store.get(STATUS_KEY, { type: "json" })) as NotificationAttempt | null;
    return stored ?? memoryAttempt;
  } catch (error) {
    console.error("[email-health] could not read the delivery result", error);
    return memoryAttempt;
  }
}

export type LiveCheck = { ok: boolean; detail: string };

/** Signs in to the configured provider without sending anything. */
export async function checkTransportLive(): Promise<LiveCheck> {
  const smtp = smtpSettings();

  if (smtp) {
    try {
      const { default: nodemailer } = await import("nodemailer");
      const transport = nodemailer.createTransport({
        host: smtp.host,
        port: smtp.port,
        secure: smtp.secure,
        auth: { user: smtp.user, pass: smtp.pass },
        // Short, because this runs inside a serverless function: a hung
        // provider should fail the check, not the page.
        connectionTimeout: 4_000,
        greetingTimeout: 4_000,
        socketTimeout: 8_000,
      });

      try {
        await transport.verify();
        return {
          ok: true,
          detail: `Signed in to ${smtp.host}:${smtp.port} as ${maskAddress(smtp.user)}.`,
        };
      } catch (error) {
        return {
          ok: false,
          detail: safeErrorMessage(error, [smtp.pass, smtp.user]),
        };
      } finally {
        transport.close();
      }
    } catch (error) {
      return { ok: false, detail: safeErrorMessage(error, [smtp.pass, smtp.user]) };
    }
  }

  const key = process.env["RESEND_API_KEY"];
  if (!key) {
    return {
      ok: false,
      detail:
        "No transport configured: SMTP_USER and SMTP_PASS (or RESEND_API_KEY) are not set on this deployment.",
    };
  }

  try {
    // Reading the account's sending domains proves the key is valid without
    // sending a message or revealing any part of the key.
    const response = await fetch("https://api.resend.com/domains", {
      headers: { authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(8_000),
    });

    if (response.ok) return { ok: true, detail: "Resend accepted the API key." };
    if (response.status === 401 || response.status === 403) {
      return { ok: false, detail: `Resend rejected the API key (HTTP ${response.status}).` };
    }
    return { ok: false, detail: `Resend answered HTTP ${response.status}.` };
  } catch (error) {
    return { ok: false, detail: safeErrorMessage(error, [key]) };
  }
}

export type StoredRequest = {
  reference: string;
  date: string;
  hour: number;
  createdAt: string;
};

export type StoredRequests = {
  ok: boolean;
  total: number;
  recent: StoredRequest[];
  detail?: string;
};

/**
 * Requests on the calendar, without a name, address or note. This is enough to
 * prove a submission was stored when the notification email did not arrive.
 */
export async function storedRequests(limit = 10): Promise<StoredRequests> {
  const store = await getStore();
  if (!store) {
    return {
      ok: false,
      total: 0,
      recent: [],
      detail: "Not running on Netlify Blobs; nothing to list.",
    };
  }

  try {
    const { blobs } = await store.list({ prefix: SLOT_BLOB_PREFIX });
    const records: StoredRequest[] = [];

    for (const blob of blobs) {
      const record = (await store.get(blob.key, { type: "json" })) as {
        id?: unknown;
        date?: unknown;
        hour?: unknown;
        createdAt?: unknown;
      } | null;
      // A stored request carries its reference as `id`; anything without one is
      // not a booking record and is skipped rather than guessed at.
      if (!record || typeof record.id !== "string") continue;
      records.push({
        reference: record.id,
        date: typeof record.date === "string" ? record.date : "",
        hour: typeof record.hour === "number" ? record.hour : 0,
        createdAt: typeof record.createdAt === "string" ? record.createdAt : "",
      });
    }

    records.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return { ok: true, total: records.length, recent: records.slice(0, limit) };
  } catch (error) {
    return {
      ok: false,
      total: 0,
      recent: [],
      detail: safeErrorMessage(error),
    };
  }
}

export type StudioDiagnostics = {
  checkedAt: string;
  transport: EmailTransportKind;
  setup: {
    deliveryAddress: string;
    from: string;
    smtp: { host: string; port: number; secure: boolean; user: string; userMasked: string } | null;
    resendKeySet: boolean;
    passwordSet: boolean;
  };
  live: LiveCheck;
  lastAttempt: NotificationAttempt | null;
  stored: StoredRequests;
};

export async function getStudioDiagnostics(): Promise<StudioDiagnostics> {
  const smtp = smtpSettings();
  const [live, lastAttempt, stored] = await Promise.all([
    checkTransportLive(),
    lastNotificationAttempt(),
    storedRequests(),
  ]);

  return {
    checkedAt: new Date().toISOString(),
    transport: transportKind(),
    setup: {
      deliveryAddress: notifyAddress(),
      from: fromAddress(),
      smtp: smtp
        ? {
            host: smtp.host,
            port: smtp.port,
            secure: smtp.secure,
            user: smtp.user,
            userMasked: maskAddress(smtp.user),
          }
        : null,
      resendKeySet: Boolean(process.env["RESEND_API_KEY"]),
      passwordSet: Boolean(process.env["SMTP_PASS"]),
    },
    live,
    lastAttempt,
    stored,
  };
}

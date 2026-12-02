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
 * The page is public and unlisted, so the live sign-in is both cached and
 * rate-limited: a stranger reloading it cannot turn the studio's mail account
 * into a login-guessing target. A cached result is reused for a minute (shared
 * through Netlify Blobs, so every server instance agrees), and one connection
 * may force only a handful of fresh checks. A manual refresh beyond that shows
 * the last known answer instead of contacting the provider again.
 *
 * Passwords, API keys and the mail body never leave this module. Addresses are
 * masked except the delivery address, which is the thing being checked.
 * Customer details require STUDIO_ACCESS_TOKEN and are only returned to a
 * matching constant-time token.
 */

import { BOOKING_STORE, SLOT_BLOB_PREFIX } from "./booking-retention";
import { SlidingWindow } from "./booking-guard";
import {
  fromAddress,
  maskAddress,
  notifyAddress,
  safeErrorMessage,
  smtpSettings,
  transportKind,
  type EmailTransportKind,
} from "./email-config";
import { requestKey, tokenMatches } from "./request-identity.server";

export type NotificationAttempt = {
  at: string;
  ok: boolean;
  transport: EmailTransportKind;
  /** A scrubbed reason, e.g. "EAUTH: Invalid login: 535-5.7.8 …". */
  detail: string;
};

const STATUS_KEY = "email-status";
const LIVE_KEY = "email-live-check";

/** How long one provider sign-in answers for every visitor. */
export const LIVE_CHECK_CACHE_MS = 60_000;

/** Fresh sign-ins one connection may ask for. Enough to fix a value; not enough to guess one. */
export const LIVE_CHECK_LIMIT = { windowMs: 10 * 60_000, max: 5 } as const;

const connectionChecks = new SlidingWindow(LIVE_CHECK_LIMIT.max, LIVE_CHECK_LIMIT.windowMs, 2000);

/** Fallback for local development, where there is no Netlify Blobs store. */
let memoryAttempt: NotificationAttempt | null = null;

/** The last provider answer this instance saw, whatever the shared cache says. */
type CachedLive = { at: number; ok: boolean; detail: string };
let memoryLive: CachedLive | null = null;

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

/* ------------------------------------------------------------ provider check */

async function readSharedLive(): Promise<CachedLive | null> {
  try {
    const store = await getStore();
    if (!store) return null;
    const stored = (await store.get(LIVE_KEY, { type: "json" })) as Partial<CachedLive> | null;
    if (
      !stored ||
      typeof stored.at !== "number" ||
      typeof stored.ok !== "boolean" ||
      typeof stored.detail !== "string"
    ) {
      return null;
    }
    return { at: stored.at, ok: stored.ok, detail: stored.detail };
  } catch {
    return null;
  }
}

async function writeSharedLive(entry: CachedLive): Promise<void> {
  try {
    const store = await getStore();
    await store?.setJSON(LIVE_KEY, entry);
  } catch (error) {
    console.error("[email-health] could not cache the live check", error);
  }
}

function newerLive(a: CachedLive | null, b: CachedLive | null): CachedLive | null {
  if (!a) return b;
  if (!b) return a;
  return a.at >= b.at ? a : b;
}

function cachedView(cached: CachedLive, limited = false): LiveCheck {
  return {
    ok: cached.ok,
    detail: cached.detail,
    checkedAt: new Date(cached.at).toISOString(),
    cached: true,
    limited,
  };
}

export type LiveCheck = {
  ok: boolean;
  detail: string;
  /** When the provider last answered, which may be earlier than the page view. */
  checkedAt: string;
  /** True when the provider was not contacted for this answer. */
  cached: boolean;
  /** True when this connection had used its allowance and an older answer is shown. */
  limited: boolean;
};

/** Signs in to the configured provider without sending anything. */
async function checkTransportLive(): Promise<{ ok: boolean; detail: string }> {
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

/**
 * The live sign-in result, from the shared cache when it is recent enough.
 *
 * `refresh` is set by the page's button. It skips the minute-long cache but
 * still respects the per-connection allowance, so the button cannot be used to
 * grind against the provider.
 */
export async function liveCheck(
  options: { refresh?: boolean; clientKey?: string | null } = {},
): Promise<LiveCheck> {
  const now = Date.now();
  const cached = newerLive(await readSharedLive(), memoryLive);

  if (!options.refresh && cached && now - cached.at < LIVE_CHECK_CACHE_MS) {
    return cachedView(cached);
  }

  const key = options.clientKey === undefined ? await requestKey() : options.clientKey;
  const allowed = key === null || connectionChecks.take(key, now);

  if (!allowed) {
    if (cached) return cachedView(cached, true);
    return {
      ok: false,
      detail:
        "Too many checks from this connection in the last ten minutes. Wait a few minutes, then reload the page.",
      checkedAt: new Date(now).toISOString(),
      cached: false,
      limited: true,
    };
  }

  const result = await checkTransportLive();
  const entry: CachedLive = { at: Date.now(), ok: result.ok, detail: result.detail };
  memoryLive = newerLive(memoryLive, entry);

  // Shared so the other instances serve the same answer instead of each
  // signing in again; a failure here only costs a cache miss.
  void writeSharedLive(entry);

  return {
    ok: entry.ok,
    detail: entry.detail,
    checkedAt: new Date(entry.at).toISOString(),
    cached: false,
    limited: false,
  };
}

/* ------------------------------------------------------------- stored requests */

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

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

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

/* ------------------------------------------------------- customer recovery */

export type FullRequest = {
  reference: string;
  date: string;
  hour: number;
  createdAt: string;
  name: string;
  email: string;
  phone: string;
  company: string;
  role: string;
  country: string;
  engagement: string;
  budget: string;
  timeline: string;
  source: string;
  notes: string;
  links: string;
};

export type RequestAccess =
  | { ok: true; records: FullRequest[] }
  | {
      ok: false;
      reason: "not-configured" | "denied" | "rate-limited" | "unavailable";
      detail: string;
    };

/** Failed attempts one connection may make before it is asked to wait. */
export const TOKEN_ATTEMPT_LIMIT = { windowMs: 10 * 60_000, max: 8 } as const;

const tokenAttempts = new SlidingWindow(
  TOKEN_ATTEMPT_LIMIT.max,
  TOKEN_ATTEMPT_LIMIT.windowMs,
  2000,
);

/**
 * The full stored requests, including the visitor's details.
 *
 * This is the recovery path when the notification email did not arrive: the
 * request is on the calendar either way. It is gated on STUDIO_ACCESS_TOKEN,
 * compared in constant time and rate-limited per connection, so the public URL
 * of the diagnostics page does not expose customer data.
 */
export async function fullRequestRecords(token: string, limit = 50): Promise<RequestAccess> {
  const expected = process.env["STUDIO_ACCESS_TOKEN"];
  if (!expected) {
    return {
      ok: false,
      reason: "not-configured",
      detail:
        "Set STUDIO_ACCESS_TOKEN on this deployment to read stored customer details here, then redeploy.",
    };
  }

  const key = await requestKey();
  if (key !== null && !tokenAttempts.take(key, Date.now())) {
    return {
      ok: false,
      reason: "rate-limited",
      detail: "Too many attempts from this connection. Wait ten minutes and try again.",
    };
  }

  if (!tokenMatches(token, expected)) {
    return { ok: false, reason: "denied", detail: "That token is not correct." };
  }

  const store = await getStore();
  if (!store) {
    return {
      ok: false,
      reason: "unavailable",
      detail: "Not running on Netlify Blobs; there is no stored calendar to read.",
    };
  }

  try {
    const { blobs } = await store.list({ prefix: SLOT_BLOB_PREFIX });
    const records: FullRequest[] = [];

    for (const blob of blobs) {
      const record = (await store.get(blob.key, { type: "json" })) as Record<
        string,
        unknown
      > | null;
      if (!record || typeof record["id"] !== "string") continue;
      records.push({
        reference: record["id"],
        date: text(record["date"]),
        hour: typeof record["hour"] === "number" ? record["hour"] : 0,
        createdAt: text(record["createdAt"]),
        name: text(record["name"]),
        email: text(record["email"]),
        phone: text(record["phone"]),
        company: text(record["company"]),
        role: text(record["role"]),
        country: text(record["country"]),
        engagement: text(record["engagement"]),
        budget: text(record["budget"]),
        timeline: text(record["timeline"]),
        source: text(record["source"]),
        notes: text(record["notes"]),
        links: text(record["links"]),
      });
    }

    records.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return { ok: true, records: records.slice(0, limit) };
  } catch (error) {
    return { ok: false, reason: "unavailable", detail: safeErrorMessage(error) };
  }
}

/* ---------------------------------------------------------------- diagnostics */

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

export async function getStudioDiagnostics(
  options: { refresh?: boolean } = {},
): Promise<StudioDiagnostics> {
  const smtp = smtpSettings();
  const [live, lastAttempt, stored] = await Promise.all([
    liveCheck(options),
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

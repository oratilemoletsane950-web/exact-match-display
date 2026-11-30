/**
 * Consultation booking — server side.
 *
 * Availability and booking are server functions so that the real bookings never
 * leave the server as anything other than "this hour is taken". Names, email
 * addresses and notes are stored but never returned to the browser.
 *
 * Storage: Netlify Blobs when the app runs on Netlify (strong consistency, one
 * key per slot so two visitors cannot claim the same hour), and an in-process
 * map for local development.
 */

import { createServerFn } from "@tanstack/react-start";

import {
  CONSULTATION,
  isValidSlot,
  slotKey,
  upcomingSlots,
  unavailableKeys,
  type Slot,
} from "./booking";
import { sendBookingEmails, type BookingDetails } from "./email.server";

type BookingFormat = "phone" | "video";

type BookingRecord = BookingDetails & { createdAt: string };

type BookingInput = {
  date: string;
  hour: number;
  name: string;
  email: string;
  company?: string | undefined;
  phone?: string | undefined;
  format: BookingFormat;
  notes?: string | undefined;
  /** Honeypot — must stay empty. */
  website?: string | undefined;
  consent?: boolean | undefined;
};

const memory = new Map<string, BookingRecord>();

type BlobStore = {
  get: (key: string) => Promise<unknown>;
  setJSON: (key: string, value: unknown, options?: { onlyIfNew?: boolean }) => Promise<unknown>;
  list: (options?: { prefix?: string }) => Promise<{ blobs: Array<{ key: string }> }>;
};

let storePromise: Promise<BlobStore | null> | null = null;

function netlifyRuntime() {
  return Boolean(process.env["NETLIFY"] || process.env["NETLIFY_BLOBS_CONTEXT"]);
}

async function getStore(): Promise<BlobStore | null> {
  if (!netlifyRuntime()) return null;
  if (!storePromise) {
    storePromise = (async () => {
      try {
        const mod = (await import("@netlify/blobs")) as {
          getStore: (options: { name: string; consistency?: string }) => BlobStore;
        };
        return mod.getStore({ name: "consultation-bookings", consistency: "strong" });
      } catch (error) {
        console.error("[booking] Netlify Blobs unavailable, falling back to memory", error);
        return null;
      }
    })();
  }
  return storePromise;
}

async function bookedSlotKeys(): Promise<string[]> {
  const store = await getStore();
  if (!store) return [...memory.keys()];

  try {
    const { blobs } = await store.list({ prefix: "slot-" });
    return blobs.map((blob) => blob.key.replace(/^slot-/, ""));
  } catch (error) {
    console.error("[booking] could not list booked slots", error);
    return [];
  }
}

async function claimSlot(key: string, record: BookingRecord): Promise<boolean> {
  const store = await getStore();
  if (!store) {
    if (memory.has(key)) return false;
    memory.set(key, record);
    return true;
  }

  try {
    await store.setJSON(`slot-${key}`, record, { onlyIfNew: true });
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/exist|modified|precondition/i.test(message)) return false;
    console.error("[booking] could not store the booking", error);
    throw new Error("storage-unavailable");
  }
}

/* ------------------------------------------------------------------ helpers */

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function validEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

function parseInput(input: unknown): BookingInput {
  if (!input || typeof input !== "object") throw new Error("invalid-input");
  const raw = input as Record<string, unknown>;

  const date = clean(raw["date"], 10);
  const hour = Number(raw["hour"]);
  if (!isValidSlot(date, hour)) throw new Error("slot-unavailable");

  const name = clean(raw["name"], 120);
  if (name.length < 2) throw new Error("name-required");

  const email = clean(raw["email"], 254).toLowerCase();
  if (!validEmail(email)) throw new Error("email-invalid");

  const format = raw["format"] === "video" ? "video" : "phone";
  const phone = clean(raw["phone"], 40);
  if (format === "phone" && phone.length < 6) throw new Error("phone-required");

  return {
    date,
    hour,
    name,
    email,
    company: clean(raw["company"], 160) || undefined,
    phone: phone || undefined,
    format,
    notes: clean(raw["notes"], 2000) || undefined,
    website: clean(raw["website"], 80),
    consent: raw["consent"] === true,
  };
}

/* ------------------------------------------------------------ server funcs */

export const getAvailability = createServerFn({ method: "GET" }).handler(async () => {
  const now = Date.now();
  const slots = upcomingSlots(now);
  const booked = await bookedSlotKeys();
  const blocked = unavailableKeys(slots, booked, now);

  const days = new Map<string, Array<{ hour: number; status: "open" | "booked" }>>();
  for (const slot of slots) {
    const list = days.get(slot.date) ?? [];
    list.push({
      hour: slot.hour,
      status: blocked.has(slotKey(slot.date, slot.hour)) ? "booked" : "open",
    });
    days.set(slot.date, list);
  }

  return {
    timezone: CONSULTATION.timezone,
    generatedAt: new Date(now).toISOString(),
    slotCount: slots.length,
    days: [...days.entries()].map(([date, hours]) => ({
      date,
      slots: hours.map((entry) => entry),
    })),
  };
});

export type AvailabilityResult = Awaited<ReturnType<typeof getAvailability>>;

export const bookConsultation = createServerFn({ method: "POST" })
  .inputValidator(parseInput)
  .handler(async ({ data }) => {
    // Honeypot fields are filled by bots and never by people.
    if (data.website) return { ok: false as const, error: "rejected" as const };
    if (!data.consent) return { ok: false as const, error: "consent-required" as const };

    const key = slotKey(data.date, data.hour);
    const record: BookingRecord = {
      id: `OL-${Date.now().toString(36).toUpperCase()}`,
      date: data.date,
      hour: data.hour,
      name: data.name,
      email: data.email,
      company: data.company,
      phone: data.phone,
      format: data.format,
      notes: data.notes,
      createdAt: new Date().toISOString(),
    };

    const claimed = await claimSlot(key, record);
    if (!claimed) return { ok: false as const, error: "slot-taken" as const };

    const delivery = await sendBookingEmails(record).catch((error) => {
      console.error("[booking] email delivery threw", error);
      return { studio: false, client: false };
    });

    return {
      ok: true as const,
      reference: record.id,
      date: record.date,
      hour: record.hour,
      format: record.format,
      email: record.email,
      emailDelivered: delivery.client,
    };
  });

export type BookingResult = Awaited<ReturnType<typeof bookConsultation>>;

/** Used by the route loader so the calendar is server-rendered, not empty. */
export function availabilityForRender(): Slot[] {
  return upcomingSlots(Date.now());
}

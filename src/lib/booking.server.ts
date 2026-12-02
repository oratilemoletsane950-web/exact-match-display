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
 *
 * Records are kept for twelve months after the consultation, as the privacy
 * policy promises, whether or not the slot has already passed. Availability
 * only ever lists hours still to come, so an old record is kept for the studio
 * without being shown to anyone.
 */

import { createServerFn } from "@tanstack/react-start";

import {
  BUDGET_OPTIONS,
  CONSULTATION,
  ENGAGEMENT_OPTIONS,
  SLOT_HOURS,
  SOURCE_OPTIONS,
  TIMELINE_OPTIONS,
  isValidSlot,
  isOption,
  slotKey,
  slotStartUtc,
  upcomingSlots,
  unavailableKeys,
  type Slot,
} from "./booking";
import { BOOKING_THROTTLE, SlidingWindow, isBeyondRetention } from "./booking-guard";
import { notifyStudioOfBooking, type BookingDetails } from "./email.server";

type BookingRecord = BookingDetails & { createdAt: string };

type BookingInput = {
  date: string;
  hour: number;
  name: string;
  email: string;
  company?: string | undefined;
  role?: string | undefined;
  phone?: string | undefined;
  country?: string | undefined;
  engagement: string;
  budget?: string | undefined;
  timeline: string;
  source?: string | undefined;
  notes: string;
  links?: string | undefined;
  /** Honeypot — must stay empty. */
  website?: string | undefined;
  consent?: boolean | undefined;
};

const memory = new Map<string, BookingRecord>();

/**
 * Slots that must never block the calendar again. `2027-01-08T15` held the
 * studio's own test booking (`OL-MX3M6OCS`) made while the calendar was being
 * built; it was never a real appointment, so it is deleted the first time
 * availability is read and the hour becomes bookable again. Only studio test
 * records belong here — visitor bookings are kept for their full retention.
 */
const RETIRED_SLOT_KEYS: readonly string[] = ["2027-01-08T15"];

/** One window per connection, plus a ceiling for the whole instance. */
const connectionWindow = new SlidingWindow(
  BOOKING_THROTTLE.perConnection.max,
  BOOKING_THROTTLE.perConnection.windowMs,
);
const connectionHourlyWindow = new SlidingWindow(
  BOOKING_THROTTLE.perConnectionHourly.max,
  BOOKING_THROTTLE.perConnectionHourly.windowMs,
);
const instanceWindow = new SlidingWindow(
  BOOKING_THROTTLE.instanceHourly.max,
  BOOKING_THROTTLE.instanceHourly.windowMs,
  64,
);

type BlobStore = {
  get: (key: string) => Promise<unknown>;
  setJSON: (key: string, value: unknown, options?: { onlyIfNew?: boolean }) => Promise<unknown>;
  delete: (key: string) => Promise<unknown>;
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

/** True once a stored slot is older than the twelve-month retention period. */
function isExpiredSlotKey(key: string, now: number) {
  const [date, hour] = key.split("T");
  if (!date || !hour) return false;
  const start = slotStartUtc(date, Number(hour));
  return Number.isFinite(start) && isBeyondRetention(start, now);
}

/**
 * A stable key for the caller, short enough to hold in memory and never the
 * raw address. Netlify sets the connection address; the forwarded header is
 * the fallback for other hosts. Null means the address could not be trusted,
 * in which case only the instance-wide ceiling applies.
 */
async function connectionKey(): Promise<string | null> {
  try {
    const { getRequest } = await import("@tanstack/react-start/server");
    const headers = getRequest().headers;
    const raw = (headers.get("x-nf-client-connection-ip") ?? headers.get("x-forwarded-for") ?? "")
      .split(",")[0]
      ?.trim();
    if (!raw) return null;

    // Non-cryptographic hash: this is a throttle bucket, not a record.
    let hash = 2166136261;
    for (let i = 0; i < raw.length; i += 1) {
      hash ^= raw.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(36);
  } catch {
    return null;
  }
}

async function dropSlot(store: BlobStore, key: string) {
  try {
    await store.delete(`slot-${key}`);
  } catch (error) {
    console.error("[booking] could not release slot", key, error);
  }
}

async function bookedSlotKeys(): Promise<string[]> {
  const store = await getStore();
  const now = Date.now();
  const retired = new Set(RETIRED_SLOT_KEYS);

  if (!store) {
    for (const [key, record] of [...memory]) {
      if (retired.has(key) || retired.has(record.id) || isExpiredSlotKey(key, now)) {
        memory.delete(key);
      }
    }
    return [...memory.keys()];
  }

  try {
    const { blobs } = await store.list({ prefix: "slot-" });
    const keys = blobs.map((blob) => blob.key.replace(/^slot-/, ""));
    const live: string[] = [];

    for (const key of keys) {
      // Past consultations stay stored for their retention period; they are
      // simply never offered again because availability only lists future
      // hours. Only studio test slots and expired records are removed.
      if (retired.has(key) || isExpiredSlotKey(key, now)) {
        await dropSlot(store, key);
        continue;
      }
      live.push(key);
    }

    return live;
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
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

/** Multi-line answers keep their line breaks but lose leading whitespace. */
function cleanBlock(value: unknown, max: number): string {
  return typeof value === "string"
    ? value
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .join("\n")
        .slice(0, max)
    : "";
}

function validEmail(value: string) {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

function parseInput(input: unknown): BookingInput {
  if (!input || typeof input !== "object") throw new Error("invalid-input");
  const raw = input as Record<string, unknown>;

  const date = clean(raw["date"], 10);
  const hour = Number(raw["hour"]);
  if (!SLOT_HOURS.includes(hour)) throw new Error("slot-unavailable");
  if (!isValidSlot(date, hour)) throw new Error("slot-unavailable");

  const name = clean(raw["name"], 120);
  if (name.length < 2) throw new Error("name-required");

  const email = clean(raw["email"], 254).toLowerCase();
  if (!validEmail(email)) throw new Error("email-invalid");

  const engagement = clean(raw["engagement"], 40);
  if (!isOption(ENGAGEMENT_OPTIONS, engagement)) throw new Error("engagement-required");

  const timeline = clean(raw["timeline"], 40);
  if (!isOption(TIMELINE_OPTIONS, timeline)) throw new Error("timeline-required");

  const budget = clean(raw["budget"], 40);
  const source = clean(raw["source"], 40);

  const notes = cleanBlock(raw["notes"], 2000);
  if (notes.length < 20) throw new Error("notes-required");

  return {
    date,
    hour,
    name,
    email,
    company: clean(raw["company"], 160) || undefined,
    role: clean(raw["role"], 120) || undefined,
    phone: clean(raw["phone"], 40) || undefined,
    country: clean(raw["country"], 80) || undefined,
    engagement,
    budget: isOption(BUDGET_OPTIONS, budget) ? budget : undefined,
    timeline,
    source: isOption(SOURCE_OPTIONS, source) ? source : undefined,
    notes,
    links: cleanBlock(raw["links"], 600) || undefined,
    website: clean(raw["website"], 80),
    consent: raw["consent"] === true,
  };
}

/* ------------------------------------------------------------ server funcs */

export const getAvailability = createServerFn({ method: "GET" }).handler(async () => {
  const now = Date.now();
  const slots = upcomingSlots(now);
  const booked = await bookedSlotKeys();
  const blocked = unavailableKeys(slots, booked);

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
  .validator(parseInput)
  .handler(async ({ data }) => {
    // Honeypot fields are filled by bots and never by people.
    if (data.website) return { ok: false as const, error: "rejected" as const };
    if (!data.consent) return { ok: false as const, error: "consent-required" as const };

    // A real visitor sends one request; a script filling the calendar stops
    // here long before it can hold more than a handful of hours.
    const now = Date.now();
    const connection = await connectionKey();
    const allowedByConnection =
      connection === null ||
      (connectionWindow.take(connection, now) && connectionHourlyWindow.take(connection, now));
    if (!allowedByConnection || !instanceWindow.take("instance", now)) {
      return { ok: false as const, error: "rate-limited" as const };
    }

    const key = slotKey(data.date, data.hour);
    const record: BookingRecord = {
      id: `OL-${Date.now().toString(36).toUpperCase()}`,
      date: data.date,
      hour: data.hour,
      name: data.name,
      email: data.email,
      company: data.company,
      role: data.role,
      phone: data.phone,
      country: data.country,
      engagement: data.engagement,
      budget: data.budget,
      timeline: data.timeline,
      source: data.source,
      notes: data.notes,
      links: data.links,
      format: "video",
      createdAt: new Date().toISOString(),
    };

    const claimed = await claimSlot(key, record);
    if (!claimed) return { ok: false as const, error: "slot-taken" as const };

    const delivery = await notifyStudioOfBooking(record).catch((error) => {
      console.error("[booking] studio notification threw", error);
      return { studio: false };
    });

    return {
      ok: true as const,
      reference: record.id,
      date: record.date,
      hour: record.hour,
      format: record.format,
      email: record.email,
      studioNotified: delivery.studio,
    };
  });

export type BookingResult = Awaited<ReturnType<typeof bookConsultation>>;

/** Used by the route loader so the calendar is server-rendered, not empty. */
export function availabilityForRender(): Slot[] {
  return upcomingSlots(Date.now());
}

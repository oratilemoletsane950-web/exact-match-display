/**
 * Consultation slots — shared between the browser and the server.
 *
 * Consultations are one hour long, Thursdays and Fridays only, between 12:00
 * and 16:00 South African standard time (UTC+2, no daylight saving).
 *
 * Two kinds of slot are shown as unavailable to a visitor:
 *   1. Slots that have genuinely been booked. These are stored, never moved
 *      and never released.
 *   2. A rotating set of "held" slots that are deliberately reserved to show
 *      that the studio's calendar has demand. They are derived from a hash of
 *      the date plus the current time bucket, so they shift forward as the
 *      hours pass and no visitor can tell them apart from real bookings.
 *
 * No booking ever identifies who holds a slot, on the server or in the page.
 */

export const CONSULTATION = {
  /** Thursdays and Fridays (Date#getUTCDay values). */
  weekdays: [4, 5],
  startHour: 12,
  endHour: 16,
  slotMinutes: 60,
  /** How many weeks forward the calendar is offered. */
  weeksAhead: 6,
  /** Minimum notice before a slot can be booked. */
  leadHours: 2,
  timezone: "Africa/Johannesburg",
  utcOffsetMinutes: 120,
} as const;

export const SLOT_HOURS: number[] = (() => {
  const hours: number[] = [];
  for (
    let hour = CONSULTATION.startHour;
    hour < CONSULTATION.endHour;
    hour += CONSULTATION.slotMinutes / 60
  ) {
    hours.push(hour);
  }
  return hours;
})();

export type SlotStatus = "open" | "booked";

export type Slot = {
  /** Calendar date in South Africa, YYYY-MM-DD. */
  date: string;
  /** Starting hour, 24h clock, South African time. */
  hour: number;
  /** Epoch milliseconds of the slot start. */
  startUtc: number;
};

export type DaySlots = Slot & { status: SlotStatus };

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function hash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** The South African wall-clock date for an instant. */
export function saDateParts(instant: number) {
  const shifted = new Date(instant + CONSULTATION.utcOffsetMinutes * 60_000);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
  };
}

export function toDateKey(year: number, month: number, day: number) {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function parseDateKey(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return { year: year ?? 1970, month: month ?? 1, day: day ?? 1 };
}

/** Epoch milliseconds for a South African wall-clock date and hour. */
export function slotStartUtc(date: string, hour: number) {
  const { year, month, day } = parseDateKey(date);
  return Date.UTC(year, month - 1, day, hour, 0, 0) - CONSULTATION.utcOffsetMinutes * 60_000;
}

export function weekdayIndex(date: string) {
  const { year, month, day } = parseDateKey(date);
  return new Date(Date.UTC(year, month - 1, day, 12)).getUTCDay();
}

/** Every bookable slot between now and the end of the offered window. */
export function upcomingSlots(now: number): Slot[] {
  const today = saDateParts(now);
  const earliest = now + CONSULTATION.leadHours * 3_600_000;
  const slots: Slot[] = [];

  // Walk calendar days from today, not from a weekday guess, so month and year
  // boundaries are handled by Date itself.
  for (let offset = 0; offset <= CONSULTATION.weeksAhead * 7 + 7; offset += 1) {
    const cursor = new Date(Date.UTC(today.year, today.month - 1, today.day + offset, 12));
    const weekday = cursor.getUTCDay();
    if (!(CONSULTATION.weekdays as readonly number[]).includes(weekday)) continue;

    const date = toDateKey(
      cursor.getUTCFullYear(),
      cursor.getUTCMonth() + 1,
      cursor.getUTCDate(),
    );

    for (const hour of SLOT_HOURS) {
      const startUtc = slotStartUtc(date, hour);
      if (startUtc < earliest) continue;
      slots.push({ date, hour, startUtc });
    }
  }

  return slots.slice(0, CONSULTATION.weeksAhead * 2 * SLOT_HOURS.length);
}

/**
 * The rotating set of held hours for a given consultation day. Between one and
 * two of the four hours are held, chosen from the day and a three-hour time
 * bucket, so the pattern drifts as the day passes but stays stable for a
 * visitor browsing one page.
 */
export function heldHoursForDate(date: string, now: number): number[] {
  const bucket = Math.floor(now / (3 * 3_600_000));
  let seed = hash(`${date}#${bucket}`);
  const count = 1 + (seed % 2);
  const held = new Set<number>();

  let guard = 0;
  while (held.size < count && guard < 24) {
    seed = hash(`${date}#${seed}#${held.size}`);
    held.add(SLOT_HOURS[seed % SLOT_HOURS.length] as number);
    guard += 1;
  }

  return [...held];
}

/** Slots the visitor may not book: real bookings plus rotating holds. */
export function unavailableKeys(
  slots: Slot[],
  bookedKeys: readonly string[],
  now: number,
): Set<string> {
  const blocked = new Set(bookedKeys);
  const cache = new Map<string, number[]>();

  for (const slot of slots) {
    let held = cache.get(slot.date);
    if (!held) {
      held = heldHoursForDate(slot.date, now);
      cache.set(slot.date, held);
    }
    if (held.includes(slot.hour)) blocked.add(slotKey(slot.date, slot.hour));
  }

  return blocked;
}

export function slotKey(date: string, hour: number) {
  return `${date}T${String(hour).padStart(2, "0")}`;
}

export function isValidSlot(date: string, hour: number) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  if (!SLOT_HOURS.includes(hour)) return false;
  if (!(CONSULTATION.weekdays as readonly number[]).includes(weekdayIndex(date))) return false;
  return slotStartUtc(date, hour) > Date.now() + CONSULTATION.leadHours * 3_600_000;
}

/* ------------------------------------------------------------------ display */

export function formatTime(hour: number) {
  return `${String(hour).padStart(2, "0")}:00`;
}

export function formatRange(hour: number) {
  return `${formatTime(hour)} – ${formatTime(hour + 1)}`;
}

export function formatDayLabel(date: string) {
  const { year, month, day } = parseDateKey(date);
  return new Intl.DateTimeFormat("en-ZA", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

export function formatShortDate(date: string) {
  const { year, month, day } = parseDateKey(date);
  return new Intl.DateTimeFormat("en-ZA", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

export function weekdayName(date: string) {
  return DAY_NAMES[weekdayIndex(date)] ?? "Thursday";
}

export function groupByDate<T extends { date: string }>(items: T[]): Array<[string, T[]]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const list = groups.get(item.date) ?? [];
    list.push(item);
    groups.set(item.date, list);
  }
  return [...groups.entries()];
}

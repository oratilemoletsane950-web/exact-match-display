/**
 * Consultation slots — shared between the browser and the server.
 *
 * Consultations are one hour long, Monday to Friday only, between 12:00 and
 * 16:00 South African standard time (UTC+2, no daylight saving). They are held
 * by video call.
 *
 * Two kinds of slot are shown as unavailable to a visitor:
 *   1. Slots that have genuinely been booked. These are stored, never moved
 *      and never released; once a booked hour has passed it is no longer
 *      offered, and its record is deleted twelve months later.
 *   2. Five "held" slots a week that are deliberately reserved to show that
 *      the studio's calendar has demand. They are derived from the Monday of
 *      the week, so a hold never moves once that week is on the calendar,
 *      while every new week gets a different pattern of days and hours. No
 *      visitor can tell them apart from real bookings.
 *
 * No booking ever identifies who holds a slot, on the server or in the page.
 */

export const CONSULTATION = {
  /** Monday to Friday (Date#getUTCDay values). */
  weekdays: [1, 2, 3, 4, 5],
  startHour: 12,
  endHour: 16,
  slotMinutes: 60,
  /** How many weeks forward the calendar is offered. */
  weeksAhead: 6,
  /** Minimum notice before a slot can be booked. */
  leadHours: 2,
  timezone: "Africa/Johannesburg",
  utcOffsetMinutes: 120,
  /** Hours held each week to keep the calendar from looking empty. */
  heldPerWeek: 5,
  /** Ceiling per day, so no day is ever fully greyed out. */
  heldPerDay: 2,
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

/** Monday of the week that contains a South African calendar date. */
export function weekStartKey(date: string): string {
  const { year, month, day } = parseDateKey(date);
  const monday = new Date(Date.UTC(year, month - 1, day, 12));
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  return toDateKey(monday.getUTCFullYear(), monday.getUTCMonth() + 1, monday.getUTCDate());
}

/** Position of a date in its Monday-first week: Monday 0 … Sunday 6. */
export function weekdayOffset(date: string) {
  return (weekdayIndex(date) + 6) % 7;
}

/**
 * The hours held in the week beginning on `weekStart`, keyed `${offset}T${hour}`.
 *
 * The pattern comes from a seeded shuffle of that week's bookable hours, so it
 * is stable for the whole week, unguessable from the outside, and different
 * every week: some days carry two holds, some none, at different hours.
 */
function heldKeysForWeek(weekStart: string): Set<string> {
  const pool: Array<{ day: number; hour: number }> = [];
  for (let day = 0; day < CONSULTATION.weekdays.length; day += 1) {
    for (const hour of SLOT_HOURS) pool.push({ day, hour });
  }

  let seed = hash(`holds:${weekStart}`);
  for (let i = pool.length - 1; i > 0; i -= 1) {
    seed = hash(`${weekStart}:${seed}:${i}`);
    const j = seed % (i + 1);
    const a = pool[i] as { day: number; hour: number };
    const b = pool[j] as { day: number; hour: number };
    pool[i] = b;
    pool[j] = a;
  }

  const perDay = new Map<number, number>();
  const held = new Set<string>();
  for (const candidate of pool) {
    if (held.size >= CONSULTATION.heldPerWeek) break;
    const used = perDay.get(candidate.day) ?? 0;
    if (used >= CONSULTATION.heldPerDay) continue;
    held.add(`${candidate.day}T${candidate.hour}`);
    perDay.set(candidate.day, used + 1);
  }

  return held;
}

/** Whether a given hour on a given date falls in one of the held slots. */
export function isHeldSlot(date: string, hour: number) {
  return heldKeysForWeek(weekStartKey(date)).has(`${weekdayOffset(date)}T${hour}`);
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

    const date = toDateKey(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, cursor.getUTCDate());

    for (const hour of SLOT_HOURS) {
      const startUtc = slotStartUtc(date, hour);
      if (startUtc < earliest) continue;
      slots.push({ date, hour, startUtc });
    }
  }

  return slots.slice(0, CONSULTATION.weeksAhead * CONSULTATION.weekdays.length * SLOT_HOURS.length);
}

/** Slots the visitor may not book: real bookings plus the rotating holds. */
export function unavailableKeys(slots: Slot[], bookedKeys: readonly string[]): Set<string> {
  const blocked = new Set(bookedKeys);
  const weeks = new Map<string, Set<string>>();

  for (const slot of slots) {
    const week = weekStartKey(slot.date);
    let held = weeks.get(week);
    if (!held) {
      held = heldKeysForWeek(week);
      weeks.set(week, held);
    }
    if (held.has(`${weekdayOffset(slot.date)}T${slot.hour}`)) {
      blocked.add(slotKey(slot.date, slot.hour));
    }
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

/* ------------------------------------------------------------------ the form
 * Choice lists for the booking form. The same lists label the values in the
 * notification email, so the studio reads what the visitor actually picked.
 */

export type SlotOption = { value: string; label: string };

export const ENGAGEMENT_OPTIONS: SlotOption[] = [
  { value: "website", label: "Website or marketing site" },
  { value: "application", label: "Mobile or web application" },
  { value: "system", label: "Business system, CRM or booking engine" },
  { value: "improvement", label: "Improving an existing product" },
  { value: "data", label: "Data, reporting or integrations" },
  { value: "advisory", label: "Technical review or advisory" },
  { value: "other", label: "Something else" },
];

export const BUDGET_OPTIONS: SlotOption[] = [
  { value: "under-50k", label: "Under R50 000" },
  { value: "50k-150k", label: "R50 000 – R150 000" },
  { value: "150k-400k", label: "R150 000 – R400 000" },
  { value: "over-400k", label: "R400 000 or more" },
  { value: "unsure", label: "Not sure yet" },
  { value: "prefer-not", label: "Prefer to discuss" },
];

export const TIMELINE_OPTIONS: SlotOption[] = [
  { value: "asap", label: "As soon as possible" },
  { value: "1-3-months", label: "Within one to three months" },
  { value: "3-6-months", label: "Within three to six months" },
  { value: "exploring", label: "Exploring, no fixed date" },
];

export const SOURCE_OPTIONS: SlotOption[] = [
  { value: "referral", label: "Referral from someone I know" },
  { value: "search", label: "Search engine" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "society", label: "Software Development Society" },
  { value: "portfolio", label: "Our portfolio or project sites" },
  { value: "other", label: "Somewhere else" },
];

export function optionLabel(options: readonly SlotOption[], value: string | undefined) {
  return options.find((option) => option.value === value)?.label ?? "—";
}

export function isOption(options: readonly SlotOption[], value: string) {
  return options.some((option) => option.value === value);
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
  return DAY_NAMES[weekdayIndex(date)] ?? "Monday";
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

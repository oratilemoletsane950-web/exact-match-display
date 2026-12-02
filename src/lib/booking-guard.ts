/**
 * Guardrails for the booking endpoint: how long a request is kept, and how
 * often one connection may ask for a slot.
 *
 * Deliberately free of request or framework imports so the rules can be
 * exercised directly; the server function supplies the clock and the caller's
 * address.
 */

/** Booking records are kept for twelve months after the consultation. */
export const RETENTION_MONTHS = 12;

/** Epoch milliseconds of the consultation start. */
export function retentionExpiry(slotStartUtc: number): number {
  const expiry = new Date(slotStartUtc);
  expiry.setUTCMonth(expiry.getUTCMonth() + RETENTION_MONTHS);
  return expiry.getTime();
}

/** Whether a consultation is now old enough that its record may be deleted. */
export function isBeyondRetention(slotStartUtc: number, now: number): boolean {
  return retentionExpiry(slotStartUtc) <= now;
}

/**
 * Modest limits, sized for real visitors rather than for maximum strictness: a
 * person needs one request, and two colleagues behind one office address might
 * need two. Anything beyond this is a form being filled by a script.
 */
export const BOOKING_THROTTLE = {
  /** One connection: six requests per ten minutes. */
  perConnection: { windowMs: 10 * 60_000, max: 6 },
  /** One connection: fifteen requests an hour. */
  perConnectionHourly: { windowMs: 60 * 60_000, max: 15 },
  /** This server instance in total: sixty an hour, which no real day reaches. */
  instanceHourly: { windowMs: 60 * 60_000, max: 60 },
} as const;

/**
 * A sliding window of attempts per key.
 *
 * Memory is per server instance, so a fleet of functions holds several windows
 * rather than one shared count: enough to stop one script from filling the
 * calendar, without a database round trip on every submission.
 */
export class SlidingWindow {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly max: number,
    private readonly windowMs: number,
    private readonly maxKeys = 2000,
  ) {}

  /** Records an attempt if it is allowed, and reports whether it was. */
  take(key: string, now: number): boolean {
    const previous = this.hits.get(key) ?? [];
    const recent = previous.filter((time) => now - time < this.windowMs);

    if (recent.length >= this.max) {
      this.hits.set(key, recent);
      return false;
    }

    recent.push(now);
    this.hits.set(key, recent);
    if (this.hits.size > this.maxKeys) this.prune(now);
    return true;
  }

  /** Drops keys whose attempts have all aged out, so memory stays bounded. */
  private prune(now: number) {
    for (const [key, times] of this.hits) {
      if (times.every((time) => now - time >= this.windowMs)) this.hits.delete(key);
    }
  }
}

/**
 * Retention for stored consultation requests.
 *
 * A request is kept for twelve months after its consultation, as the privacy
 * policy states, and then deleted. This module holds the rule and the sweep, so
 * the same code runs from two places:
 *
 *   - `netlify/functions/booking-retention.ts`, on a weekly Netlify schedule,
 *     which is what actually guarantees the deletion happens.
 *   - the availability read, which clears an expired record it happens to see,
 *     so a calendar load never keeps offering nothing but still tidies up.
 *
 * Deleting a record frees its hour only for bookings made from now on; a past
 * hour is never offered again regardless, because availability only lists hours
 * still to come.
 */

import { isBeyondRetention } from "./booking-guard";
import { slotStartUtc } from "./booking";

/** Netlify Blobs store holding the requests; one blob per booked hour. */
export const BOOKING_STORE = "consultation-bookings";

/** Blob name prefix, so the sweep can list only this kind of record. */
export const SLOT_BLOB_PREFIX = "slot-";

/** The part of the store the sweep needs; keeps it testable without Netlify. */
export type RetentionStore = {
  list: (options?: { prefix?: string }) => Promise<{ blobs: Array<{ key: string }> }>;
  delete: (key: string) => Promise<unknown>;
};

/** The slot key (`YYYY-MM-DDTHH`) behind a stored blob name. */
export function slotKeyFromBlob(blobKey: string): string | null {
  return blobKey.startsWith(SLOT_BLOB_PREFIX) ? blobKey.slice(SLOT_BLOB_PREFIX.length) : null;
}

/** True once a stored slot's consultation is past its twelve-month retention. */
export function isExpiredSlotKey(key: string, now: number): boolean {
  const [date, hour] = key.split("T");
  if (!date || !hour) return false;
  const start = slotStartUtc(date, Number(hour));
  return Number.isFinite(start) && isBeyondRetention(start, now);
}

export type RetentionSweepResult = {
  scanned: number;
  deleted: number;
  kept: number;
  failed: number;
};

/**
 * Deletes every stored request whose consultation is older than the retention
 * period. Records that are still inside the period, and anything unrecognised,
 * are left exactly as they are.
 */
export async function runRetentionSweep(
  store: RetentionStore,
  now = Date.now(),
): Promise<RetentionSweepResult> {
  const { blobs } = await store.list({ prefix: SLOT_BLOB_PREFIX });
  const result: RetentionSweepResult = { scanned: blobs.length, deleted: 0, kept: 0, failed: 0 };

  for (const blob of blobs) {
    const key = slotKeyFromBlob(blob.key);
    if (!key || !isExpiredSlotKey(key, now)) {
      result.kept += 1;
      continue;
    }

    try {
      await store.delete(blob.key);
      result.deleted += 1;
    } catch (error) {
      result.failed += 1;
      // The record's key only; its contents are never logged.
      console.error(
        "[booking-retention] could not delete",
        blob.key,
        error instanceof Error ? error.message : "unknown error",
      );
    }
  }

  return result;
}

/**
 * Scheduled deletion of consultation requests older than the retention period.
 *
 * Netlify runs this from its function runtime every Monday at 03:00 UTC, so the
 * twelve months the privacy policy promises no longer depend on a visitor
 * happening to open the booking page. The rule itself lives in
 * `src/lib/booking-retention.ts` and is shared with the availability read.
 *
 * The store is Netlify Blobs; the schedule is the `config` export below, which
 * Netlify registers on deploy.
 */

import { getStore } from "@netlify/blobs";

import { BOOKING_STORE, runRetentionSweep } from "../../src/lib/booking-retention";

export const config = {
  /** Every Monday at 03:00 UTC — outside South African working hours. */
  schedule: "0 3 * * 1",
};

export default async function retentionSweep() {
  const store = getStore({ name: BOOKING_STORE, consistency: "strong" });
  const result = await runRetentionSweep(store);

  console.log(
    `[booking-retention] scanned ${result.scanned}, deleted ${result.deleted}, kept ${result.kept}, failed ${result.failed}`,
  );

  if (result.failed > 0) {
    return new Response(`retention sweep incomplete: ${result.failed} failed`, { status: 500 });
  }

  return new Response(`retention sweep complete: ${result.deleted} deleted`, { status: 200 });
}

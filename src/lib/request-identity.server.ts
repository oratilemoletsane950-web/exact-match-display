/**
 * Identifying a caller without recording them.
 *
 * Two things need to know who is asking: the booking throttle and the studio
 * diagnostics page. Both only need a stable bucket, never the address itself,
 * so the connection address is hashed before it is used as a key.
 */

import { createHash, timingSafeEqual } from "node:crypto";

/**
 * A short, stable key for the caller's connection, or null when the request
 * carries no trustworthy address. Netlify sets the connection address; the
 * forwarded header is the fallback for other hosts.
 */
export async function requestKey(): Promise<string | null> {
  try {
    const { getRequest } = await import("@tanstack/react-start/server");
    const headers = getRequest().headers;
    const raw = (headers.get("x-nf-client-connection-ip") ?? headers.get("x-forwarded-for") ?? "")
      .split(",")[0]
      ?.trim();
    if (!raw) return null;
    return createHash("sha256").update(raw).digest("hex").slice(0, 16);
  } catch {
    return null;
  }
}

/**
 * Compares a caller-supplied token with the configured one in constant time,
 * so the comparison leaks neither the value nor its length.
 */
export function tokenMatches(provided: string, expected: string): boolean {
  if (!provided || !expected) return false;
  const a = createHash("sha256").update(provided).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

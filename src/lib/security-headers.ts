/**
 * Security headers for server-rendered responses.
 *
 * Netlify only applies the `[[headers]]` rules in netlify.toml to static files,
 * so the SSR function sets the same policy itself. The site is static plus one
 * booking endpoint, so the policy stays tight: own scripts and styles, Google
 * Fonts for type, Google Analytics for the measurement tag, and nothing framed.
 *
 * Strict-Transport-Security is left to the host: Netlify already sends it, and
 * a duplicate header is worse than none.
 */

const GOOGLE_ANALYTICS = "https://www.google-analytics.com https://*.google-analytics.com https://analytics.google.com";

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "frame-src 'none'",
  "form-action 'self'",
  "manifest-src 'self'",
  "upgrade-insecure-requests",
  "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  `img-src 'self' data: blob: ${GOOGLE_ANALYTICS} https://www.googletagmanager.com`,
  `connect-src 'self' ${GOOGLE_ANALYTICS} https://www.googletagmanager.com`,
  "worker-src 'self' blob:",
].join("; ");

export const SECURITY_HEADERS: Record<string, string> = {
  "Content-Security-Policy": CONTENT_SECURITY_POLICY,
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy":
    "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  "Cross-Origin-Opener-Policy": "same-origin",
  "X-Permitted-Cross-Domain-Policies": "none",
};

/** Adds the policy to a response without overwriting what the handler set. */
export function withSecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    if (!headers.has(name)) headers.set(name, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

/**
 * Analytics — a thin, dependency-free event bridge.
 *
 * The site ships no third-party tag by default. When a Google Analytics 4
 * measurement ID is configured (VITE_GA_MEASUREMENT_ID in the Netlify
 * environment) AnalyticsTag loads gtag.js once; until then every event is
 * pushed onto a dataLayer array so a tag manager added later still receives the
 * history for the current page view. Nothing is sent anywhere without a tag.
 */

type Params = Record<string, string | number | boolean | undefined>;

declare global {
  interface Window {
    dataLayer?: Array<Record<string, unknown>>;
    gtag?: (...args: unknown[]) => void;
  }
}

export const GA_MEASUREMENT_ID = import.meta.env["VITE_GA_MEASUREMENT_ID"] as string | undefined;

export function track(event: string, params: Params = {}) {
  if (typeof window === "undefined") return;

  const payload = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined),
  );

  try {
    if (typeof window.gtag === "function") {
      window.gtag("event", event, payload);
      return;
    }
    window.dataLayer = window.dataLayer ?? [];
    window.dataLayer.push({ event, ...payload });
  } catch {
    // Tracking must never break an interaction.
  }
}

/** True when GA4 is wired up, used to avoid claiming data we cannot collect. */
export const analyticsConfigured = Boolean(GA_MEASUREMENT_ID);

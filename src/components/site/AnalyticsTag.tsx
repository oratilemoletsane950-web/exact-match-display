import { useEffect } from "react";

import { GA_MEASUREMENT_ID } from "@/lib/analytics";

/**
 * Loads GA4 exactly once, and only when a measurement ID is configured.
 * Renders nothing — the site ships no tracking script without an ID.
 */
export function AnalyticsTag() {
  useEffect(() => {
    if (!GA_MEASUREMENT_ID) return;
    if (document.getElementById("ga4-script")) return;

    const script = document.createElement("script");
    script.id = "ga4-script";
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
    document.head.appendChild(script);

    window.dataLayer = window.dataLayer ?? [];
    window.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer?.push(arguments as unknown as Record<string, unknown>);
    };
    window.gtag("js", new Date());
    window.gtag("config", GA_MEASUREMENT_ID, { anonymize_ip: true });
  }, []);

  return null;
}

/**
 * Rewrites the public files that contain absolute URLs, before Vite copies
 * `public/` into the build.
 *
 * The site address is a build setting (SITE_URL, or VITE_SITE_URL, which also
 * reaches the browser bundle), so the canonical origin, the sitemap and the
 * robots pointer all follow it without editing code. The sitemap's lastmod is
 * set to the build date, because a hand-written date is stale the day after it
 * is written.
 *
 * Runs from `npm run build`. With no setting it writes the current production
 * origin, so a local build changes nothing.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_ORIGIN = "https://obsidianlabssoftware.netlify.app";

const rawOrigin = (process.env["SITE_URL"] ?? process.env["VITE_SITE_URL"] ?? "").trim();
const requested = rawOrigin || DEFAULT_ORIGIN;

let origin;
try {
  const parsed = new URL(requested);
  if (
    !/^https?:$/.test(parsed.protocol) ||
    parsed.pathname !== "/" ||
    parsed.search ||
    parsed.hash
  ) {
    throw new Error("expected a bare origin such as https://example.com");
  }
  origin = parsed.origin;
} catch (error) {
  console.error(`[prepare-public] SITE_URL is not a usable origin: ${requested}`);
  console.error(`[prepare-public] ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}

const today = new Date().toISOString().slice(0, 10);

function rewrite(file, transform) {
  const path = join(root, file);
  const before = readFileSync(path, "utf8");
  const after = transform(before);
  if (after !== before) writeFileSync(path, after);
  return before !== after;
}

// Sitemap: every <loc> points at the current origin, and every <lastmod> at the
// date of this build.
const sitemapChanged = rewrite("public/sitemap.xml", (xml) =>
  xml
    .replace(/<loc>([^<]+)<\/loc>/g, (_match, loc) => {
      let pathname = "/";
      try {
        pathname = new URL(loc).pathname || "/";
      } catch {
        pathname = "/";
      }
      return `<loc>${origin}${pathname}</loc>`;
    })
    .replace(/<lastmod>[^<]*<\/lastmod>/g, `<lastmod>${today}</lastmod>`),
);

// robots.txt points crawlers at the sitemap.
const robotsChanged = rewrite("public/robots.txt", (text) =>
  text.replace(/^Sitemap:.*$/m, `Sitemap: ${origin}/sitemap.xml`),
);

// llms.txt lists the site's pages by absolute URL, alongside other studios'
// project sites. Only URLs on our own host are rewritten; the previous origin
// is read from the file's own canonical line, so switching domains twice works.
const llmsChanged = rewrite("public/llms.txt", (text) => {
  const ownHosts = new Set([new URL(DEFAULT_ORIGIN).hostname]);
  const canonical = text.match(/^Canonical site:\s*(\S+)\s*$/m);
  if (canonical?.[1]) {
    try {
      ownHosts.add(new URL(canonical[1]).hostname);
    } catch {
      // A malformed line is simply not used as an alias.
    }
  }

  return text
    .replace(/https?:\/\/[^\s)]+/g, (url) => {
      try {
        const parsed = new URL(url);
        if (!ownHosts.has(parsed.hostname)) return url;
        const clean = parsed.pathname.replace(/\/{2,}/g, "/").replace(/^\/+|\/+$/g, "");
        return `${origin}/${clean}${parsed.search}`;
      } catch {
        return url;
      }
    })
    .replace(/^Canonical site:.*$/m, `Canonical site: ${origin}`);
});

const touched = [
  sitemapChanged && "sitemap.xml",
  robotsChanged && "robots.txt",
  llmsChanged && "llms.txt",
].filter(Boolean);

console.log(
  `[prepare-public] ${origin} · ${touched.length ? `updated ${touched.join(", ")}` : "public files already current"}`,
);

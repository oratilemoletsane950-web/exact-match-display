import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { createServerFn } from "@tanstack/react-start";

import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { ScrollProgress } from "@/components/site/primitives";
import { formatDayLabel, formatRange } from "@/lib/booking";
import { getStudioDiagnostics, type StudioDiagnostics } from "@/lib/email-health.server";
import { cn } from "@/lib/utils";

const TITLE = "Booking email status | Obsidian Labs Software";
const DESCRIPTION =
  "Internal check for the studio: whether booking notification email is configured and working.";

const readDiagnostics = createServerFn({ method: "GET" }).handler(async () =>
  getStudioDiagnostics(),
);

export const Route = createFileRoute("/studio/email")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { name: "robots", content: "noindex, nofollow, noarchive" },
    ],
  }),
  component: EmailStatusPage,
});

type Verdict = { tone: "good" | "warn" | "bad"; title: string; body: string };

function verdictFor(data: StudioDiagnostics): Verdict {
  if (data.transport === "none") {
    return {
      tone: "bad",
      title: "No email transport is configured",
      body: "Bookings are still stored and shown on the calendar, but the studio is not emailed, so a request would only be noticed by looking at the calendar. Set SMTP_USER and SMTP_PASS on this deployment, then redeploy.",
    };
  }

  if (data.live.ok) {
    return {
      tone: "good",
      title: "Configured and working",
      body: `The provider accepted the credentials just now, and notifications are addressed to ${data.setup.deliveryAddress}. If an email still does not arrive, it is being filtered or filed by the receiving inbox rather than lost by the website.`,
    };
  }

  return {
    tone: "warn",
    title: "Configured, but the provider rejected the check",
    body: "The settings exist but signing in failed, so a booking would not be emailed. Correct the value below, redeploy, and run the check again.",
  };
}

function EmailStatusPage() {
  const [data, setData] = useState<StudioDiagnostics | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);

  const check = useCallback(async () => {
    setChecking(true);
    setError(null);
    try {
      setData(await readDiagnostics());
    } catch {
      setError("The check could not run. Reload the page and try again.");
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void check();
  }, [check]);

  const verdict = data ? verdictFor(data) : null;

  return (
    <>
      <ScrollProgress />
      <SiteHeader />
      <main id="main-content">
        <section className="surface-dark grain pt-32 pb-16 md:pt-40 md:pb-20">
          <div className="shell">
            <p className="eyebrow">Studio only · not indexed</p>
            <h1 className="display-lg mt-6 max-w-[24ch] text-[#f6f2e9]">
              Booking notification email
            </h1>
            <p className="mt-6 max-w-[62ch] text-sm leading-relaxed text-[#f6f2e9]/65">
              Whether the site can email the studio when someone books a call. Nothing secret is
              shown here: passwords and API keys appear only as “set” or “not set”, and no visitor’s
              name, address or notes are listed.
            </p>
          </div>
        </section>

        <div className="shell py-16 md:py-20">
          {error && (
            <p className="border-l-2 border-[color:var(--destructive)] bg-[color:var(--secondary)] px-4 py-3 text-sm">
              {error}
            </p>
          )}

          {!data && checking && (
            <p className="text-sm text-muted-foreground">Signing in to the mail provider…</p>
          )}

          {data && verdict && (
            <div className="space-y-12">
              <div
                className={cn(
                  "border-l-2 bg-[color:var(--card)] px-6 py-5",
                  verdict.tone === "good" && "border-[color:var(--gold)]",
                  verdict.tone === "warn" && "border-[#b06f3f]",
                  verdict.tone === "bad" && "border-[color:var(--destructive)]",
                )}
              >
                <p className="label-mono text-muted-foreground">Status</p>
                <h2 className="mt-2 font-serif text-2xl md:text-3xl">{verdict.title}</h2>
                <p className="mt-3 max-w-[70ch] text-sm leading-relaxed text-muted-foreground">
                  {verdict.body}
                </p>
              </div>

              <section>
                <h2 className="font-serif text-2xl">Configuration</h2>
                <dl className="mt-5 divide-y divide-[color:var(--rule)] border-y border-[color:var(--rule)] text-sm">
                  <Row label="Transport" value={transportLabel(data.transport)} />
                  <Row label="Delivering to" value={data.setup.deliveryAddress} />
                  <Row label="Sending from" value={data.setup.from} />
                  <Row
                    label="SMTP server"
                    value={
                      data.setup.smtp
                        ? `${data.setup.smtp.host}:${data.setup.smtp.port}${
                            data.setup.smtp.secure ? " (implicit TLS)" : " (STARTTLS)"
                          }`
                        : "Not used"
                    }
                  />
                  <Row label="SMTP account" value={data.setup.smtp?.userMasked ?? "Not set"} />
                  <Row label="SMTP password" value={data.setup.passwordSet ? "Set" : "Not set"} />
                  <Row label="Resend API key" value={data.setup.resendKeySet ? "Set" : "Not set"} />
                </dl>
              </section>

              <section>
                <h2 className="font-serif text-2xl">Live sign-in check</h2>
                <p
                  className={cn(
                    "mt-4 border-l-2 pl-4 text-sm leading-relaxed",
                    data.live.ok
                      ? "border-[color:var(--gold)]"
                      : "border-[color:var(--destructive)]",
                  )}
                >
                  {data.live.ok ? "Passed — " : "Failed — "}
                  {data.live.detail}
                </p>
                <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                  Nothing is sent by this check: the site connects to the provider and signs in, the
                  same way a real notification does.
                </p>
              </section>

              <section>
                <h2 className="font-serif text-2xl">Last real notification</h2>
                {data.lastAttempt ? (
                  <dl className="mt-5 divide-y divide-[color:var(--rule)] border-y border-[color:var(--rule)] text-sm">
                    <Row
                      label="When"
                      value={new Date(data.lastAttempt.at).toLocaleString("en-ZA")}
                    />
                    <Row
                      label="Result"
                      value={data.lastAttempt.ok ? "Accepted by the provider" : "Failed"}
                    />
                    <Row label="Transport" value={transportLabel(data.lastAttempt.transport)} />
                    <Row label="Detail" value={data.lastAttempt.detail} />
                  </dl>
                ) : (
                  <p className="mt-4 text-sm text-muted-foreground">
                    No notification has been attempted on this deployment yet. Submit a booking on
                    the booking page to produce one, then reload this page.
                  </p>
                )}
              </section>

              <section>
                <h2 className="font-serif text-2xl">Requests stored on the calendar</h2>
                {data.stored.ok ? (
                  <>
                    <p className="mt-3 text-sm text-muted-foreground">
                      {data.stored.total === 0
                        ? "No requests are stored."
                        : `${data.stored.total} request${
                            data.stored.total === 1 ? "" : "s"
                          } stored. A request here was accepted even if its email failed.`}
                    </p>
                    {data.stored.recent.length > 0 && (
                      <div className="mt-5 overflow-x-auto">
                        <table className="w-full border-collapse text-left text-sm">
                          <thead>
                            <tr className="border-b border-[color:var(--rule)]">
                              <th className="label-mono py-3 pr-6 font-normal text-muted-foreground">
                                Reference
                              </th>
                              <th className="label-mono py-3 pr-6 font-normal text-muted-foreground">
                                Slot
                              </th>
                              <th className="label-mono py-3 font-normal text-muted-foreground">
                                Received
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {data.stored.recent.map((request) => (
                              <tr
                                key={request.reference}
                                className="border-b border-[color:var(--rule)]"
                              >
                                <td className="py-3 pr-6 font-mono text-xs">{request.reference}</td>
                                <td className="py-3 pr-6">
                                  {request.date
                                    ? `${formatDayLabel(request.date)} · ${formatRange(
                                        request.hour,
                                      )} SAST`
                                    : "—"}
                                </td>
                                <td className="py-3 text-muted-foreground">
                                  {request.createdAt
                                    ? new Date(request.createdAt).toLocaleString("en-ZA")
                                    : "—"}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="mt-3 text-sm text-muted-foreground">
                    {data.stored.detail ?? "The stored requests could not be listed."}
                  </p>
                )}
              </section>

              <div className="flex flex-wrap items-center gap-4 border-t border-[color:var(--rule)] pt-8">
                <button type="button" onClick={check} disabled={checking} className="lux-btn">
                  {checking ? "Checking…" : "Run the check again"}
                </button>
                <p className="label-mono text-muted-foreground">
                  Checked {new Date(data.checkedAt).toLocaleString("en-ZA")}
                </p>
              </div>

              <section className="border-t border-[color:var(--rule)] pt-8">
                <h2 className="font-serif text-2xl">Where the settings live</h2>
                <ol className="mt-4 max-w-[70ch] space-y-2 text-sm leading-relaxed text-muted-foreground">
                  <li>
                    Netlify → this site →{" "}
                    <strong className="font-normal">Site configuration</strong> →{" "}
                    <strong className="font-normal">Environment variables</strong>.
                  </li>
                  <li>
                    Set <code className="font-mono text-xs">SMTP_USER</code> to the studio Gmail
                    address and <code className="font-mono text-xs">SMTP_PASS</code> to a Google app
                    password generated for that account (not the account password; it needs 2-Step
                    Verification).
                  </li>
                  <li>
                    Redeploy with “Clear cache and deploy site” — environment changes only reach a
                    running deployment after a new build.
                  </li>
                  <li>Reload this page and confirm the live check passes.</li>
                </ol>
              </section>
            </div>
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

function transportLabel(transport: StudioDiagnostics["transport"]) {
  if (transport === "smtp") return "SMTP (studio Gmail account)";
  if (transport === "resend") return "Resend API";
  return "None";
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid gap-1 py-3 md:grid-cols-12 md:gap-4">
      <dt className="label-mono text-muted-foreground md:col-span-4">{label}</dt>
      <dd className="break-words md:col-span-8">{value}</dd>
    </div>
  );
}

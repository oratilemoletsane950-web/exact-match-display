import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { createServerFn } from "@tanstack/react-start";

import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { ScrollProgress } from "@/components/site/primitives";
import {
  BUDGET_OPTIONS,
  ENGAGEMENT_OPTIONS,
  SOURCE_OPTIONS,
  TIMELINE_OPTIONS,
  formatDayLabel,
  formatRange,
  optionLabel,
} from "@/lib/booking";
import {
  fullRequestRecords,
  getStudioDiagnostics,
  type FullRequest,
  type StudioDiagnostics,
} from "@/lib/email-health.server";
import { cn } from "@/lib/utils";

const TITLE = "Booking email status | Obsidian Labs Software";
const DESCRIPTION =
  "Internal check for the studio: whether booking notification email is configured and working.";

const readDiagnostics = createServerFn({ method: "POST" })
  .validator((data: unknown) => ({
    refresh: Boolean((data as { refresh?: unknown } | undefined)?.refresh),
  }))
  .handler(async ({ data }) => getStudioDiagnostics({ refresh: data.refresh }));

const revealRequests = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    const token = (data as { token?: unknown } | undefined)?.token;
    return { token: typeof token === "string" ? token.slice(0, 400) : "" };
  })
  .handler(async ({ data }) => fullRequestRecords(data.token));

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

  const [token, setToken] = useState("");
  const [revealing, setRevealing] = useState(false);
  const [details, setDetails] = useState<FullRequest[] | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailNotice, setDetailNotice] = useState<string | null>(null);

  const check = useCallback(async (refresh = false) => {
    setChecking(true);
    setError(null);
    try {
      setData(await readDiagnostics({ data: { refresh } }));
    } catch {
      setError("The check could not run. Reload the page and try again.");
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void check();
  }, [check]);

  const reveal = async (event: FormEvent) => {
    event.preventDefault();
    if (!token.trim()) return;
    setRevealing(true);
    setDetailError(null);
    setDetailNotice(null);
    try {
      const result = await revealRequests({ data: { token } });
      if (result.ok) {
        setDetails(result.records);
        setToken("");
        setDetailNotice(
          result.records.length === 0
            ? "No requests are stored."
            : `${result.records.length} stored request${result.records.length === 1 ? "" : "s"}.`,
        );
      } else {
        setDetails(null);
        setDetailError(result.detail);
      }
    } catch {
      setDetails(null);
      setDetailError("The records could not be read. Reload the page and try again.");
    } finally {
      setRevealing(false);
    }
  };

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
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  {data.live.limited
                    ? "Too many checks from this connection just now, so this is the last known answer rather than a new sign-in. Wait a few minutes, then run the check again."
                    : data.live.cached
                      ? `Reusing the sign-in result from ${new Date(
                          data.live.checkedAt,
                        ).toLocaleString(
                          "en-ZA",
                        )}. A result is reused for a minute so repeated page views cannot hammer the mail provider; “Run the check again” asks for a fresh sign-in.`
                      : "This is a fresh sign-in, just made."}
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

              <section>
                <h2 className="font-serif text-2xl">Stored customer details</h2>
                <p className="mt-3 max-w-[70ch] text-sm leading-relaxed text-muted-foreground">
                  The recovery path when a notification does not arrive: the request itself is
                  stored either way. Enter the studio access token to read names, addresses and
                  notes. The token is compared on the server and is never stored in this page.
                </p>
                <form onSubmit={reveal} className="mt-5 flex flex-wrap items-end gap-3">
                  <label className="min-w-[16rem] flex-1">
                    <span className="label-mono text-muted-foreground">Access token</span>
                    <input
                      type="password"
                      value={token}
                      onChange={(event) => setToken(event.target.value)}
                      autoComplete="off"
                      className="mt-2 w-full border border-[color:var(--rule)] bg-[color:var(--card)] px-3 py-2 text-sm"
                    />
                  </label>
                  <button type="submit" className="lux-btn" disabled={revealing || !token.trim()}>
                    {revealing ? "Reading…" : "Show stored details"}
                  </button>
                </form>
                {detailError && (
                  <p className="mt-4 border-l-2 border-[color:var(--destructive)] pl-4 text-sm">
                    {detailError}
                  </p>
                )}
                {detailNotice && (
                  <p className="mt-4 text-sm text-muted-foreground">{detailNotice}</p>
                )}
                {details && details.length > 0 && (
                  <div className="mt-6 space-y-5">
                    {details.map((request) => (
                      <article
                        key={request.reference}
                        className="border border-[color:var(--rule)] p-5"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-3">
                          <p className="font-mono text-xs">{request.reference}</p>
                          <p className="label-mono text-muted-foreground">
                            {request.date
                              ? `${formatDayLabel(request.date)} · ${formatRange(
                                  request.hour,
                                )} SAST`
                              : "—"}
                          </p>
                        </div>
                        <dl className="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                          <Detail label="Name" value={request.name} />
                          <Detail label="Email" value={request.email} />
                          <Detail label="Telephone" value={request.phone} />
                          <Detail label="Company" value={request.company} />
                          <Detail label="Role" value={request.role} />
                          <Detail label="Country" value={request.country} />
                          <Detail
                            label="Engagement"
                            value={optionLabel(ENGAGEMENT_OPTIONS, request.engagement)}
                          />
                          <Detail
                            label="Budget"
                            value={optionLabel(BUDGET_OPTIONS, request.budget)}
                          />
                          <Detail
                            label="Timeline"
                            value={optionLabel(TIMELINE_OPTIONS, request.timeline)}
                          />
                          <Detail
                            label="Heard about us"
                            value={optionLabel(SOURCE_OPTIONS, request.source)}
                          />
                          <Detail
                            label="Received"
                            value={
                              request.createdAt
                                ? new Date(request.createdAt).toLocaleString("en-ZA")
                                : "—"
                            }
                          />
                        </dl>
                        <div className="mt-4 grid gap-3 text-sm">
                          <div>
                            <p className="label-mono text-muted-foreground">Notes</p>
                            <p className="mt-1 break-words whitespace-pre-line">
                              {request.notes || "—"}
                            </p>
                          </div>
                          {request.links && (
                            <div>
                              <p className="label-mono text-muted-foreground">Links</p>
                              <p className="mt-1 break-words whitespace-pre-line">
                                {request.links}
                              </p>
                            </div>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>

              <div className="flex flex-wrap items-center gap-4 border-t border-[color:var(--rule)] pt-8">
                <button
                  type="button"
                  onClick={() => void check(true)}
                  disabled={checking}
                  className="lux-btn"
                >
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
                  <li>
                    Set <code className="font-mono text-xs">STUDIO_ACCESS_TOKEN</code> to a long
                    random value to read stored customer details on this page when an email does not
                    arrive.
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

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="label-mono text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words">{value || "—"}</dd>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid gap-1 py-3 md:grid-cols-12 md:gap-4">
      <dt className="label-mono text-muted-foreground md:col-span-4">{label}</dt>
      <dd className="break-words md:col-span-8">{value}</dd>
    </div>
  );
}

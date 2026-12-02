/**
 * Consultation request notifications.
 *
 * A visitor submits the form and the studio is emailed every field they filled
 * in, so the appointment can be confirmed by hand from the studio inbox. The
 * visitor is not emailed automatically; their confirmation comes from a person.
 *
 * Credentials are read from the environment at send time and never written to
 * the repository, the client bundle or the logs. On Netlify they belong in
 * Site configuration → Environment variables, marked "Contains secret values".
 *
 * Two transports are supported:
 *
 * 1. SMTP (preferred — sends from the studio's own Gmail address, so no domain
 *    purchase or DNS verification is needed):
 *      SMTP_USER   — continentalobsidian@gmail.com
 *      SMTP_PASS   — a Google app password for that account
 *      SMTP_HOST   — optional, defaults to smtp.gmail.com
 *      SMTP_PORT   — optional, defaults to 465 (implicit TLS)
 *
 * 2. Resend's HTTPS API, used when SMTP is not configured:
 *      RESEND_API_KEY — API key from resend.com
 *      BOOKING_FROM_EMAIL — a sender on a domain verified in Resend
 *
 * Optional for both:
 *      BOOKING_NOTIFY_EMAIL — where requests are delivered (defaults to SITE.email)
 *
 * Reply-To is the visitor's address, so hitting Reply in the studio inbox
 * answers the person who sent the request.
 *
 * If neither transport is configured the request is still stored and shown on
 * the booking calendar; the studio simply is not emailed about it.
 *
 * Open `/studio/email` on the deployed site to see which transport is in use,
 * whether the provider accepts the credentials right now, and how the last
 * notification went. That page reads this configuration without revealing the
 * password, the API key or the message body.
 */

import {
  BUDGET_OPTIONS,
  ENGAGEMENT_OPTIONS,
  SOURCE_OPTIONS,
  TIMELINE_OPTIONS,
  formatDayLabel,
  formatRange,
  optionLabel,
} from "./booking";
import {
  fromAddress,
  notifyAddress,
  safeErrorMessage,
  smtpSettings,
  transportKind,
} from "./email-config";
import { recordNotificationAttempt } from "./email-health.server";
import { SITE } from "./site";

export type BookingDetails = {
  id: string;
  date: string;
  hour: number;
  name: string;
  email: string;
  company?: string | undefined;
  role?: string | undefined;
  phone?: string | undefined;
  country?: string | undefined;
  engagement?: string | undefined;
  budget?: string | undefined;
  timeline?: string | undefined;
  source?: string | undefined;
  notes?: string | undefined;
  links?: string | undefined;
  /** Consultations are held by video call; kept in the record for the studio. */
  format: "video";
};

const ENDPOINT = "https://api.resend.com/emails";

type Message = {
  to: string;
  replyTo: string;
  subject: string;
  text: string;
  html: string;
};

function slotLine(booking: BookingDetails) {
  return `${formatDayLabel(booking.date)} · ${formatRange(booking.hour)} SAST`;
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function shell(title: string, body: string) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;background:#f6f2e9;color:#0b0b0c;font-family:Helvetica,Arial,sans-serif;">
  <div style="max-width:560px;margin:0 auto;padding:32px 24px;">
    <p style="font-size:11px;letter-spacing:0.2em;text-transform:uppercase;color:#7d5f2e;margin:0 0 24px;">
      Obsidian Labs Software
    </p>
    ${body}
    <p style="margin-top:32px;font-size:11px;line-height:1.7;color:#6c6558;">
      Obsidian Labs Software · ${SITE.city}, ${SITE.region}, ${SITE.country}<br />
      ${SITE.email}
    </p>
  </div>
</body></html>`;
}

/** The request as plain rows, in the order the studio wants to read it. */
function fields(booking: BookingDetails): string[][] {
  return [
    ["When", slotLine(booking)],
    ["Format", "Video call"],
    ["Name", booking.name],
    ["Email", booking.email],
    ["Company", booking.company ?? "—"],
    ["Role", booking.role ?? "—"],
    ["Telephone", booking.phone ?? "—"],
    ["Country / time zone", booking.country ?? "—"],
    ["Enquiry", optionLabel(ENGAGEMENT_OPTIONS, booking.engagement)],
    ["Budget", optionLabel(BUDGET_OPTIONS, booking.budget)],
    ["Timing", optionLabel(TIMELINE_OPTIONS, booking.timeline)],
    ["Heard via", optionLabel(SOURCE_OPTIONS, booking.source)],
    ["Notes", booking.notes ?? "—"],
    ["Links", booking.links ?? "—"],
    ["Reference", booking.id],
  ];
}

function studioEmail(booking: BookingDetails) {
  const table = fields(booking)
    .map(
      ([label, value]) =>
        `<tr><td style="padding:8px 16px 8px 0;font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#6c6558;vertical-align:top;white-space:nowrap;">${escapeHtml(
          label as string,
        )}</td><td style="padding:8px 0;font-size:14px;line-height:1.6;">${escapeHtml(
          value as string,
        ).replace(/\n/g, "<br />")}</td></tr>`,
    )
    .join("");

  return shell(
    `Consultation request — ${booking.name}`,
    `<h1 style="font-size:24px;font-weight:400;margin:0 0 16px;">New consultation request</h1>
     <p style="font-size:14px;line-height:1.6;margin:0 0 20px;">
       ${escapeHtml(booking.name)} has requested a one-hour video consultation through the website.
       The time is held on the calendar; reply to confirm it or to offer another slot.
     </p>
     <table style="width:100%;border-collapse:collapse;border-top:1px solid #d8d1c2;">${table}</table>
     <p style="font-size:13px;line-height:1.6;margin:24px 0 0;color:#6c6558;">
       Reply to this message to answer ${escapeHtml(booking.name)} directly — Reply-To is set to their address.
     </p>`,
  );
}

/** Whether the provider accepted the message, and a scrubbed reason if not. */
type Delivery = { ok: boolean; detail: string };

async function sendViaSmtp(
  settings: NonNullable<ReturnType<typeof smtpSettings>>,
  message: Message,
): Promise<Delivery> {
  const secrets = [settings.pass, settings.user];

  try {
    const { default: nodemailer } = await import("nodemailer");
    const transport = nodemailer.createTransport({
      host: settings.host,
      port: settings.port,
      secure: settings.secure,
      auth: { user: settings.user, pass: settings.pass },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });

    try {
      await transport.sendMail({
        from: fromAddress(),
        to: message.to,
        replyTo: message.replyTo,
        subject: message.subject,
        text: message.text,
        html: message.html,
      });
      return { ok: true, detail: "accepted by the SMTP server" };
    } catch (error) {
      // Never log the message body: it holds the visitor's personal details.
      const detail = safeErrorMessage(error, secrets);
      console.error("[booking] SMTP send failed:", detail);
      return { ok: false, detail };
    } finally {
      transport.close();
    }
  } catch (error) {
    const detail = safeErrorMessage(error, secrets);
    console.error("[booking] SMTP transport unavailable:", detail);
    return { ok: false, detail };
  }
}

async function sendViaResend(message: Message): Promise<Delivery> {
  const key = process.env["RESEND_API_KEY"];
  if (!key) return { ok: false, detail: "RESEND_API_KEY is not set" };

  try {
    const response = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        authorization: `Bearer ${key}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        from: fromAddress(),
        to: [message.to],
        reply_to: message.replyTo,
        subject: message.subject,
        text: message.text,
        html: message.html,
      }),
      signal: AbortSignal.timeout(15_000),
    });

    if (!response.ok) {
      console.error("[booking] Resend rejected the message", response.status);
      return { ok: false, detail: `Resend answered HTTP ${response.status}` };
    }
    return { ok: true, detail: "accepted by Resend" };
  } catch (error) {
    const detail = safeErrorMessage(error, [key]);
    console.error("[booking] Resend send failed:", detail);
    return { ok: false, detail };
  }
}

/** Sends the message over SMTP when configured, otherwise through Resend. */
async function deliver(message: Message): Promise<Delivery> {
  const smtp = smtpSettings();
  if (smtp) return sendViaSmtp(smtp, message);

  if (!process.env["RESEND_API_KEY"]) {
    const detail =
      "No transport configured: set SMTP_USER and SMTP_PASS (or RESEND_API_KEY) on this deployment";
    console.warn(`[booking] ${detail} — request stored, studio not notified.`);
    return { ok: false, detail };
  }

  return sendViaResend(message);
}

/**
 * Emails the studio the details of a consultation request.
 *
 * Resolves to whether the notification was accepted by the transport. A false
 * result never loses the request: it is already stored and blocked out on the
 * calendar, and the visitor is told to expect a reply from the studio.
 */
export async function notifyStudioOfBooking(booking: BookingDetails) {
  const message: Message = {
    to: notifyAddress(),
    replyTo: booking.email,
    subject: `Consultation request — ${booking.name}, ${formatDayLabel(booking.date)}`,
    text: [
      "New consultation request",
      "",
      ...fields(booking).map(([label, value]) => `${label}: ${value}`),
      "",
      "Reply to this message to answer the visitor directly.",
    ].join("\n"),
    html: studioEmail(booking),
  };

  const delivery = await deliver(message);

  // Recorded so the studio diagnostics page can show why an email did not
  // arrive, long after the visitor has closed the confirmation screen.
  await recordNotificationAttempt({
    at: new Date().toISOString(),
    ok: delivery.ok,
    transport: transportKind(),
    detail: delivery.detail,
  });

  return { studio: delivery.ok };
}

export { CONSULTATION } from "./booking";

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

function fromAddress() {
  const configured = process.env["BOOKING_FROM_EMAIL"];
  if (configured) return configured;

  // Gmail only accepts a From address it can send as: the authenticated
  // account itself, or an alias verified on that account.
  const smtpUser = process.env["SMTP_USER"];
  if (smtpUser) return `Obsidian Labs Software <${smtpUser}>`;

  return "Obsidian Labs Software <bookings@obsidianlabssoftware.co.za>";
}

function notifyAddress() {
  return process.env["BOOKING_NOTIFY_EMAIL"] ?? SITE.email;
}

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

type SmtpSettings = {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
};

function smtpSettings(): SmtpSettings | null {
  const user = process.env["SMTP_USER"];
  const pass = process.env["SMTP_PASS"];
  if (!user || !pass) return null;

  const port = Number(process.env["SMTP_PORT"] ?? 465);
  return {
    host: process.env["SMTP_HOST"] ?? "smtp.gmail.com",
    port: Number.isFinite(port) ? port : 465,
    secure: port !== 587,
    user,
    pass,
  };
}

async function sendViaSmtp(settings: SmtpSettings, message: Message): Promise<boolean> {
  try {
    const { default: nodemailer } = await import("nodemailer");
    const transport = nodemailer.createTransport({
      host: settings.host,
      port: settings.port,
      secure: settings.secure,
      auth: { user: settings.user, pass: settings.pass },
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
      return true;
    } catch (error) {
      // Never log the message body: it holds the visitor's personal details.
      console.error(
        "[booking] SMTP send failed:",
        error instanceof Error ? error.message : "unknown error",
      );
      return false;
    } finally {
      transport.close();
    }
  } catch (error) {
    console.error(
      "[booking] SMTP transport unavailable:",
      error instanceof Error ? error.message : "unknown error",
    );
    return false;
  }
}

async function sendViaResend(message: Message): Promise<boolean> {
  const key = process.env["RESEND_API_KEY"];
  if (!key) return false;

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
    });

    if (!response.ok) {
      console.error("[booking] Resend rejected the message", response.status);
      return false;
    }
    return true;
  } catch (error) {
    console.error(
      "[booking] Resend send failed:",
      error instanceof Error ? error.message : "unknown error",
    );
    return false;
  }
}

/** Sends the message over SMTP when configured, otherwise through Resend. */
async function deliver(message: Message): Promise<boolean> {
  const smtp = smtpSettings();
  if (smtp) return sendViaSmtp(smtp, message);

  if (!process.env["RESEND_API_KEY"]) {
    console.warn(
      "[booking] No email transport configured (SMTP_USER/SMTP_PASS or RESEND_API_KEY) — request stored, studio not notified.",
    );
    return false;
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

  return { studio: await deliver(message) };
}

export { CONSULTATION } from "./booking";

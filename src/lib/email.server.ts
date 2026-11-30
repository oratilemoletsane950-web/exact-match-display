/**
 * Transactional email for consultation bookings.
 *
 * Two transports are supported, configured in the Netlify environment:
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
 *      BOOKING_NOTIFY_EMAIL — where booking requests are delivered
 *                             (defaults to SITE.email)
 *
 * Reply-To on every message is the studio inbox, so replying to a confirmation
 * reaches the same address a client would email directly.
 *
 * If neither transport is configured the booking is still recorded and the
 * visitor is told to expect the studio to confirm by email — nothing is
 * fabricated.
 */

import { CONSULTATION, formatDayLabel, formatRange } from "./booking";
import { SITE } from "./site";

export type BookingDetails = {
  id: string;
  date: string;
  hour: number;
  name: string;
  email: string;
  company?: string | undefined;
  phone?: string | undefined;
  format: "phone" | "video";
  notes?: string | undefined;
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

function formatLabel(format: BookingDetails["format"]) {
  return format === "video" ? "Video call" : "Telephone call";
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

function rows(booking: BookingDetails) {
  const lines = [
    ["When", slotLine(booking)],
    ["Format", formatLabel(booking.format)],
    ["Name", booking.name],
    ["Email", booking.email],
    booking.company ? ["Company", booking.company] : null,
    booking.phone ? ["Telephone", booking.phone] : null,
    booking.notes ? ["Notes", booking.notes] : null,
    ["Reference", booking.id],
  ].filter(Boolean) as string[][];

  return lines
    .map(
      ([label, value]) =>
        `<tr><td style="padding:8px 16px 8px 0;font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#6c6558;vertical-align:top;white-space:nowrap;">${escapeHtml(
          label as string,
        )}</td><td style="padding:8px 0;font-size:14px;line-height:1.6;">${escapeHtml(
          value as string,
        ).replace(/\n/g, "<br />")}</td></tr>`,
    )
    .join("");
}

function studioEmail(booking: BookingDetails) {
  return shell(
    `New consultation booking — ${booking.name}`,
    `<h1 style="font-size:24px;font-weight:400;margin:0 0 16px;">New consultation booking</h1>
     <p style="font-size:14px;line-height:1.6;margin:0 0 20px;">A one-hour consultation has been booked through the website.</p>
     <table style="width:100%;border-collapse:collapse;border-top:1px solid #d8d1c2;">${rows(booking)}</table>
     <p style="font-size:13px;line-height:1.6;margin:24px 0 0;color:#6c6558;">
       Reply to this message to answer ${escapeHtml(booking.name)} directly — Reply-To is set to their address.
     </p>`,
  );
}

function clientEmail(booking: BookingDetails) {
  return shell(
    `Your consultation with Obsidian Labs Software`,
    `<h1 style="font-size:24px;font-weight:400;margin:0 0 16px;">Your consultation is booked</h1>
     <p style="font-size:14px;line-height:1.6;margin:0 0 20px;">
       Hello ${escapeHtml(booking.name)}, thank you for booking a consultation with Obsidian Labs Software.
     </p>
     <table style="width:100%;border-collapse:collapse;border-top:1px solid #d8d1c2;">${rows({
       ...booking,
       notes: undefined,
     })}</table>
     <p style="font-size:14px;line-height:1.6;margin:24px 0 0;">
       ${booking.format === "video" ? "We will email you a video call link before the appointment." : "We will call you on the number you supplied at the booked time."}
       A one-hour consultation is enough to cover the business, what the software has to do, and the realistic shape of a project.
     </p>
     <p style="font-size:14px;line-height:1.6;margin:16px 0 0;">
       Need to move it? Reply to this email and we will find another slot.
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

async function sendViaSmtp(settings: SmtpSettings, messages: Message[]): Promise<boolean[]> {
  try {
    const { default: nodemailer } = await import("nodemailer");
    const transport = nodemailer.createTransport({
      host: settings.host,
      port: settings.port,
      secure: settings.secure,
      auth: { user: settings.user, pass: settings.pass },
    });

    const results: boolean[] = [];
    for (const message of messages) {
      try {
        await transport.sendMail({
          from: fromAddress(),
          to: message.to,
          replyTo: message.replyTo,
          subject: message.subject,
          text: message.text,
          html: message.html,
        });
        results.push(true);
      } catch (error) {
        console.error("[booking] SMTP send failed", error);
        results.push(false);
      }
    }
    transport.close();
    return results;
  } catch (error) {
    console.error("[booking] SMTP transport unavailable", error);
    return messages.map(() => false);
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
      console.error(
        "[booking] Resend rejected the message",
        response.status,
        await response.text(),
      );
      return false;
    }
    return true;
  } catch (error) {
    console.error("[booking] Resend send failed", error);
    return false;
  }
}

/** Sends messages over SMTP when configured, otherwise through Resend. */
async function deliver(messages: Message[]): Promise<boolean[]> {
  const smtp = smtpSettings();
  if (smtp) return sendViaSmtp(smtp, messages);

  if (!process.env["RESEND_API_KEY"]) {
    console.warn(
      "[booking] No email transport configured (SMTP_USER/SMTP_PASS or RESEND_API_KEY) — booking stored, emails not sent.",
    );
    return messages.map(() => false);
  }

  return Promise.all(messages.map(sendViaResend));
}

/** Sends the studio notification and the visitor's confirmation. */
export async function sendBookingEmails(booking: BookingDetails) {
  const messages: Message[] = [
    {
      to: notifyAddress(),
      replyTo: booking.email,
      subject: `Consultation booked — ${booking.name}, ${formatDayLabel(booking.date)}`,
      text: [
        "New consultation booking",
        "",
        `When: ${slotLine(booking)}`,
        `Format: ${formatLabel(booking.format)}`,
        `Name: ${booking.name}`,
        `Email: ${booking.email}`,
        booking.company ? `Company: ${booking.company}` : null,
        booking.phone ? `Telephone: ${booking.phone}` : null,
        booking.notes ? `Notes: ${booking.notes}` : null,
        `Reference: ${booking.id}`,
      ]
        .filter(Boolean)
        .join("\n"),
      html: studioEmail(booking),
    },
    {
      to: booking.email,
      replyTo: notifyAddress(),
      subject: `Your consultation is booked — ${formatDayLabel(booking.date)}`,
      text: [
        `Hello ${booking.name},`,
        "",
        "Your consultation with Obsidian Labs Software is booked.",
        "",
        `When: ${slotLine(booking)}`,
        `Format: ${formatLabel(booking.format)}`,
        booking.format === "video"
          ? "We will email a video call link before the appointment."
          : "We will call you at the booked time.",
        "",
        "Need to move it? Reply to this email and we will find another slot.",
        "",
        `Reference: ${booking.id}`,
      ].join("\n"),
      html: clientEmail(booking),
    },
  ];

  const [studio, client] = await deliver(messages);
  return { studio: studio ?? false, client: client ?? false };
}

export { CONSULTATION };

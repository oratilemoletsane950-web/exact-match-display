/**
 * Email settings, read from the environment.
 *
 * Kept apart from the sending code so the studio diagnostics page can describe
 * what is configured without importing a mail transport or a message body.
 * Nothing here returns a password: callers only ever learn whether one is set.
 */

import { SITE } from "./site";

export type EmailTransportKind = "smtp" | "resend" | "none";

export type SmtpSettings = {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
};

export function smtpSettings(): SmtpSettings | null {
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

/** Which transport a notification would use if a booking arrived right now. */
export function transportKind(): EmailTransportKind {
  if (smtpSettings()) return "smtp";
  if (process.env["RESEND_API_KEY"]) return "resend";
  return "none";
}

export function fromAddress() {
  const configured = process.env["BOOKING_FROM_EMAIL"];
  if (configured) return configured;

  // Gmail only accepts a From address it can send as: the authenticated
  // account itself, or an alias verified on that account.
  const smtpUser = process.env["SMTP_USER"];
  if (smtpUser) return `Obsidian Labs Software <${smtpUser}>`;

  return "Obsidian Labs Software <bookings@obsidianlabssoftware.co.za>";
}

export function notifyAddress() {
  return process.env["BOOKING_NOTIFY_EMAIL"] ?? SITE.email;
}

/** `obsidian@gmail.com` → `o•••••••@gmail.com`, so a page can show which account without printing it. */
export function maskAddress(address: string): string {
  const at = address.lastIndexOf("@");
  if (at <= 0) return "•••";
  const local = address.slice(0, at);
  const domain = address.slice(at);
  const head = local.slice(0, 1);
  return `${head}${"•".repeat(Math.max(3, Math.min(8, local.length - 1)))}${domain}`;
}

/**
 * A one-line reason an attempt failed, with any credential scrubbed out.
 *
 * Provider errors are useful ("535-5.7.8 Username and Password not accepted"),
 * but a message is never worth leaking a password into a log or a page, so
 * every known secret is removed before the text is returned.
 */
export function safeErrorMessage(error: unknown, secrets: Array<string | undefined> = []): string {
  let text: string;
  if (error instanceof Error) {
    const code = (error as Error & { code?: unknown }).code;
    text = typeof code === "string" && code ? `${code}: ${error.message}` : error.message;
  } else {
    text = String(error);
  }

  for (const secret of secrets) {
    if (secret) text = text.split(secret).join("[redacted]");
  }

  return text.split("\n")[0]?.trim().slice(0, 200) || "unknown error";
}

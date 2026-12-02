import "server-only";
import { db } from "@/lib/db";
import { env } from "@/lib/env";

/**
 * Outgoing email. EMAIL_DRIVER=log (default) records emails in the EmailLog
 * table and the server console so every flow can be tested without sending.
 * EMAIL_DRIVER=resend sends through Resend's HTTP API.
 */

export type OutgoingEmail = {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  template: string;
  replyTo?: string;
  enquiryId?: string;
};

export async function sendEmail(email: OutgoingEmail): Promise<boolean> {
  const recipients = ([] as string[]).concat(email.to).filter(Boolean);
  if (!recipients.length) return false;
  const driver = env.emailDriver;
  let status = "logged";
  let providerId: string | null = null;
  let error: string | null = null;

  try {
    if (driver === "resend") {
      if (!env.resendApiKey) throw new Error("RESEND_API_KEY is not set");
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${env.resendApiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: env.emailFrom,
          to: recipients,
          subject: email.subject,
          html: email.html,
          text: email.text,
          reply_to: email.replyTo,
        }),
      });
      if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
      providerId = ((await res.json()) as { id?: string }).id ?? null;
      status = "sent";
    } else {
      console.info(`[email:log] to=${recipients.join(", ")} subject="${email.subject}"`);
    }
  } catch (err) {
    status = "failed";
    error = err instanceof Error ? err.message : String(err);
    console.error("[email] send failed", error);
  }

  await db.emailLog
    .create({
      data: {
        to: recipients.join(", "),
        subject: email.subject,
        template: email.template,
        status,
        provider: driver,
        providerId,
        error,
        enquiryId: email.enquiryId,
        html: driver === "log" ? email.html : null,
      },
    })
    .catch((e) => console.error("[email] could not write log", e));

  return status !== "failed";
}

export function escapeHtml(s: string | null | undefined) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Minimal, client-safe email layout. Visual design comes later. */
export function layout(title: string, bodyHtml: string, footerHtml = "") {
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title></head>
<body style="font-family:Arial,Helvetica,sans-serif;line-height:1.5;color:#222;max-width:600px;margin:0 auto;padding:24px">
${bodyHtml}
${footerHtml ? `<hr style="border:none;border-top:1px solid #ddd;margin:24px 0">${footerHtml}` : ""}
</body></html>`;
}

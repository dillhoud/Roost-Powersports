import "server-only";

/**
 * Sends an email through Resend (https://resend.com) when RESEND_API_KEY and EMAIL_FROM are set.
 * Returns false when email isn't configured or the send failed — callers keep working either
 * way (leads are always saved and shown in the dealer portal).
 */
export async function sendEmail(opts: { to: string | string[]; subject: string; text: string; replyTo?: string }) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) return false;
  try {
    // RESEND_API_URL is only for local testing against a stand-in server; production uses Resend.
    const res = await fetch(`${process.env.RESEND_API_URL || "https://api.resend.com"}/emails`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: Array.isArray(opts.to) ? opts.to : [opts.to], subject: opts.subject, text: opts.text, ...(opts.replyTo ? { reply_to: opts.replyTo } : {}) }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) console.error("Email send failed", res.status, await res.text().catch(() => ""));
    return res.ok;
  } catch (e) {
    console.error("Email send failed", e);
    return false;
  }
}

/** The site's public address, for links in emails. */
export function siteUrl() {
  const u = process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
  return u.replace(/\/$/, "");
}

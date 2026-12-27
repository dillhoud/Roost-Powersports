import "server-only";
import { hasDb, prisma } from "./db";

export type EmailKind = "lead" | "lead_confirm" | "lead_test" | "invite" | "reset" | "alert" | "ops" | "login" | "announce" | "other";

/** Keeps a record of every send attempt, so failed emails show up in admin (System health). */
async function logEmail(kind: EmailKind, to: string[], subject: string, ok: boolean, error = "") {
  if (!hasDb) return;
  await prisma.emailLog
    .create({ data: { kind, to: to.join(", ").slice(0, 500), subject: subject.slice(0, 200), ok, error: error.slice(0, 500) } })
    .catch((e) => console.error("[email] log failed", e));
}

/**
 * Sends an email through Resend (https://resend.com) when RESEND_API_KEY and EMAIL_FROM are set.
 * Returns false when email isn't configured or the send failed — callers keep working either
 * way (leads are always saved and shown in the dealer portal).
 */
export async function sendEmail(opts: { to: string | string[]; subject: string; text: string; replyTo?: string; kind?: EmailKind }) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  const to = Array.isArray(opts.to) ? opts.to : [opts.to];
  if (!key || !from) return false;
  try {
    // RESEND_API_URL is only for local testing against a stand-in server; production uses Resend.
    const res = await fetch(`${process.env.RESEND_API_URL || "https://api.resend.com"}/emails`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to, subject: opts.subject, text: opts.text, ...(opts.replyTo ? { reply_to: opts.replyTo } : {}) }),
      signal: AbortSignal.timeout(8000),
    });
    const detail = res.ok ? "" : `HTTP ${res.status} ${(await res.text().catch(() => "")).slice(0, 300)}`;
    if (!res.ok) console.error("Email send failed", detail);
    await logEmail(opts.kind ?? "other", to, opts.subject, res.ok, detail);
    return res.ok;
  } catch (e) {
    console.error("Email send failed", e);
    await logEmail(opts.kind ?? "other", to, opts.subject, false, e instanceof Error ? e.message : String(e));
    return false;
  }
}

/** The site's public address, for links in emails. */
export function siteUrl() {
  const u = process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
  return u.replace(/\/$/, "");
}

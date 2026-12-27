"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { sendEmail, siteUrl } from "@/lib/email";

/** Sends a test message to ADMIN_EMAIL so the owner can confirm email delivery works. */
export async function sendTestEmail() {
  await requireAdmin();
  const to = process.env.ADMIN_EMAIL?.trim();
  if (!to) redirect(`/admin/setup?error=${encodeURIComponent("Set ADMIN_EMAIL first, so the test has somewhere to go.")}`);
  const ok = await sendEmail({ kind: "ops",
    to,
    subject: "Roost test email",
    text: `This is a test from your Roost admin (${siteUrl()}). If you're reading it, lead emails to dealers will work too.`,
  });
  redirect(
    ok
      ? `/admin/setup?msg=${encodeURIComponent(`Test email sent to ${to}. Check the inbox (and spam folder).`)}`
      : `/admin/setup?error=${encodeURIComponent("The email didn't send. Check RESEND_API_KEY, and that EMAIL_FROM uses a domain verified in Resend.")}`,
  );
}

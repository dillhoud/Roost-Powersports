"use server";

import { hasDb, prisma } from "@/lib/db";
import { sendEmail, siteUrl } from "@/lib/email";
import { throttled } from "@/lib/throttle";
import { INTEREST_KINDS, readInterest } from "@/lib/interest";

export interface InterestState {
  ok?: boolean;
  error?: string;
}

/** Pricing / demo / feed / sales enquiry. Stored apart from buyer leads; never takes payment. */
export async function requestInfo(_prev: InterestState, fd: FormData): Promise<InterestState> {
  if (String(fd.get("website_url") ?? "")) return { ok: true }; // honeypot
  if (!hasDb) return { error: "This form isn't open yet. Please use the contact page." };
  const v = readInterest((k) => String(fd.get(k) ?? ""));
  if ("error" in v) return v;
  if (await throttled("interest", 5)) return { error: "Several requests came from your network just now. Please wait a few minutes." };
  // A repeat of the same request within a day is treated as already received.
  if (await prisma.interestRequest.findFirst({ where: { email: v.email, kind: v.kind, createdAt: { gte: new Date(Date.now() - 86_400_000) } } })) return { ok: true };
  const r = await prisma.interestRequest.create({ data: v });
  if (process.env.ADMIN_EMAIL) {
    await sendEmail({
      kind: "ops",
      to: process.env.ADMIN_EMAIL,
      replyTo: v.email,
      subject: `${INTEREST_KINDS.find((k) => k.id === v.kind)?.label}: ${v.business}`,
      text: `${v.name} <${v.email}>${v.phone ? `, ${v.phone}` : ""}\n${v.business}${v.province ? `, ${v.province}` : ""}${v.units ? ` · ~${v.units} units` : ""}${v.dms ? ` · DMS: ${v.dms}` : ""}\n\n${v.message}\n\n${siteUrl()}/admin/support?tab=interest#${r.id}`,
    });
  }
  return { ok: true };
}

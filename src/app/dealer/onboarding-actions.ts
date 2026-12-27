"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireMember } from "@/lib/dealer-auth";
import { asOnboarding, type OnboardingState } from "@/lib/onboarding";
import { readSupport, supportLabel } from "@/lib/support";
import { overLimit } from "@/lib/rate-limit";
import { sendEmail, siteUrl } from "@/lib/email";

async function update(dealerId: string, change: (s: OnboardingState) => OnboardingState) {
  const d = await prisma.dealer.findUnique({ where: { id: dealerId }, select: { onboarding: true } });
  await prisma.dealer.update({ where: { id: dealerId }, data: { onboarding: change(asOnboarding(d?.onboarding)) as Prisma.InputJsonValue } });
}

/** Hide or bring back the setup checklist (owners and managers). */
export async function setChecklistHidden(fd: FormData) {
  const { dealer } = await requireMember("preferences");
  const hide = fd.get("hide") === "1";
  await update(dealer.id, (s) => ({ ...s, dismissedAt: hide ? new Date().toISOString() : undefined }));
  revalidatePath("/dealer");
  redirect("/dealer");
}

/** Optional steps only (adding staff). */
export async function skipStep(fd: FormData) {
  const { dealer } = await requireMember("preferences");
  if (fd.get("step") !== "staff") return;
  await update(dealer.id, (s) => ({ ...s, skipped: [...new Set([...(s.skipped ?? []), "staff"])] }));
  redirect("/dealer");
}

/** "Send leads to my login email" counts as choosing lead recipients. */
export async function confirmLeadEmails() {
  const { dealer } = await requireMember("preferences");
  await update(dealer.id, (s) => ({ ...s, leadsConfirmedAt: new Date().toISOString() }));
  redirect("/dealer");
}

/** Opens the public showroom and ticks "review your showroom". */
export async function reviewShowroom() {
  const { dealer } = await requireMember();
  await update(dealer.id, (s) => ({ ...s, showroomReviewedAt: s.showroomReviewedAt ?? new Date().toISOString() }));
  redirect(`/dealers/${dealer.slug}?preview=owner`);
}

export interface SupportState {
  error?: string;
  ok?: boolean;
}

/** Help, bug, feature, feedback or call request from the portal. Any role. */
export async function sendSupport(_prev: SupportState, fd: FormData): Promise<SupportState> {
  const m = await requireMember();
  const r = readSupport((k) => String(fd.get(k) ?? ""));
  if ("error" in r) return { error: r.error };
  if (await overLimit(`support:dealer:${m.dealer.id}`, 15, 3600)) return { error: "You've sent a lot of messages this hour. Please wait a bit, or call us." };
  // A double-click or a resubmitted form doesn't make a second request.
  const dup = await prisma.supportRequest.findFirst({ where: { dealerId: m.dealer.id, kind: r.kind, message: r.message, createdAt: { gte: new Date(Date.now() - 10 * 60_000) } } });
  if (!dup) {
    const req = await prisma.supportRequest.create({ data: { dealerId: m.dealer.id, actor: m.email, ...r } });
    if (process.env.ADMIN_EMAIL) {
      await sendEmail({
        kind: "ops",
        to: process.env.ADMIN_EMAIL,
        replyTo: m.email,
        subject: `${supportLabel(r.kind)}: ${m.dealer.name}`,
        text: `${m.name} <${m.email}> at ${m.dealer.name} sent: ${supportLabel(r.kind)}\n${r.page ? `Page: ${r.page}\n` : ""}${r.phone ? `Phone: ${r.phone}  Best time: ${r.preferredTime || "any"}\n` : ""}\n${r.message}\n\nAll requests: ${siteUrl()}/admin/support#${req.id}`,
      });
    }
  }
  return { ok: true };
}

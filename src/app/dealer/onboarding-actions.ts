"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireMember } from "@/lib/dealer-auth";
import { asOnboarding, type OnboardingState } from "@/lib/onboarding";
import { OPEN_STATUSES, readSupport, supportLabel } from "@/lib/support";
import { MAX_SCREENSHOT_BYTES, screenshotType } from "@/lib/upload-check";
import { overLimit } from "@/lib/rate-limit";
import { sendEmail, siteUrl } from "@/lib/email";
import { audit } from "@/lib/audit";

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
  // Optional screenshot: checked by its bytes, size-limited, stored privately.
  const file = fd.get("screenshot");
  let shot: { mime: string; data: Uint8Array<ArrayBuffer> } | null = null;
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_SCREENSHOT_BYTES) return { error: "That screenshot is over 2 MB. Try a smaller one, or crop it." };
    const data = new Uint8Array(await file.arrayBuffer());
    const mime = screenshotType(data.subarray(0, 16));
    if (!mime) return { error: "Screenshots need to be PNG, JPG or WebP images." };
    shot = { mime, data };
  }
  if (await overLimit(`support:dealer:${m.dealer.id}`, 15, 3600)) return { error: "You've sent a lot of messages this hour. Please wait a bit, or call us." };
  // A double-click or a resubmitted form doesn't make a second request.
  const dup = await prisma.supportRequest.findFirst({ where: { dealerId: m.dealer.id, kind: r.kind, message: r.message, createdAt: { gte: new Date(Date.now() - 10 * 60_000) } } });
  if (!dup) {
    const req = await prisma.supportRequest.create({
      data: { dealerId: m.dealer.id, actor: m.email, ...r, ...(shot ? { attachment: { create: { mime: shot.mime, size: shot.data.length, data: shot.data } } } : {}) },
    });
    if (process.env.ADMIN_EMAIL) {
      await sendEmail({
        kind: "ops",
        to: process.env.ADMIN_EMAIL,
        replyTo: m.email,
        subject: `${supportLabel(r.kind)}: ${m.dealer.name}`,
        text: `${m.name} <${m.email}> at ${m.dealer.name}: ${supportLabel(r.kind)}\n${r.feature ? `About: ${r.feature}\n` : ""}${r.page ? `Page: ${r.page}\n` : ""}${r.phone ? `Phone: ${r.phone}  Best time: ${r.preferredTime || "any"}\n` : ""}${shot ? "Screenshot attached in admin.\n" : ""}\n${r.message}\n\nTriage: ${siteUrl()}/admin/support#${req.id}`,
      });
    }
  }
  revalidatePath("/dealer/help");
  return { ok: true };
}

/**
 * Vote (or take back the vote) for a feature idea on the dealer board. One vote per dealership;
 * only ideas Roost has shared and that are still open can be voted on.
 */
export async function toggleVote(fd: FormData) {
  const m = await requireMember();
  const id = String(fd.get("id") ?? "");
  const req = await prisma.supportRequest.findFirst({ where: { id, shared: true, mergedIntoId: null, status: { in: OPEN_STATUSES } } });
  if (!req || (await overLimit(`vote:dealer:${m.dealer.id}`, 60, 3600))) redirect("/dealer/feedback");
  const mine = await prisma.feedbackVote.findUnique({ where: { requestId_dealerId: { requestId: id, dealerId: m.dealer.id } } });
  if (mine) await prisma.feedbackVote.delete({ where: { id: mine.id } });
  else await prisma.feedbackVote.create({ data: { requestId: id, dealerId: m.dealer.id, voter: m.email } }).catch(() => undefined);
  revalidatePath("/dealer/feedback");
  redirect(`/dealer/feedback#${id}`);
}

/** Lead recipients exactly as real lead emails use them. */
const leadRecipients = (d: { leadEmail: string; email: string; leadCc: string[] }) => [...new Set([d.leadEmail || d.email, ...d.leadCc])];

/**
 * Sends a clearly-marked test lead to the dealership's lead recipients (owners and managers).
 * Ticks "Send yourself a test lead" only when the email actually went out. No lead is created.
 */
export async function sendTestLead(fd: FormData) {
  const m = await requireMember("preferences");
  const back = String(fd.get("back") ?? "") === "settings" ? "/dealer/settings" : "/dealer";
  if (await overLimit(`leadtest:dealer:${m.dealer.id}`, 5, 3600)) redirect(`${back}?leadtest=wait`);
  const to = leadRecipients(m.dealer);
  const ok = await sendEmail({
    kind: "lead_test",
    to,
    subject: "TEST lead from Roost: your lead emails work",
    text: [
      "This is a test, not a real buyer.",
      "",
      `When a buyer sends an enquiry on one of ${m.dealer.name}'s listings, an email like this goes to: ${to.join(", ")}.`,
      "Reply-to is set to the buyer, so you can answer straight from your inbox.",
      "",
      "If this landed in spam, mark it \"not spam\" so real leads arrive in your inbox.",
      `Change who gets lead emails: ${siteUrl()}/dealer/settings`,
      `All your leads: ${siteUrl()}/dealer/leads`,
    ].join("\n"),
  });
  if (ok) await update(m.dealer.id, (s) => ({ ...s, leadTestedAt: new Date().toISOString() }));
  await audit(m.email, "dealer.lead_test", { type: "dealer", id: m.dealer.id, dealerId: m.dealer.id, details: { ok, recipients: to.length } });
  revalidatePath("/dealer");
  redirect(`${back}?leadtest=${ok ? "ok" : "fail"}`);
}

/** Closes an announcement banner for the signed-in person only (others at the dealership still see it). */
export async function dismissAnnouncement(fd: FormData) {
  const m = await requireMember();
  const who = m.user?.id ?? "owner";
  const id = String(fd.get("id") ?? "");
  const r = await prisma.announcementRecipient.findUnique({ where: { announcementId_dealerId: { announcementId: id, dealerId: m.dealer.id } } });
  if (r && !r.dismissedBy.includes(who)) await prisma.announcementRecipient.update({ where: { id: r.id }, data: { dismissedBy: { push: who } } });
  revalidatePath("/dealer", "layout");
}

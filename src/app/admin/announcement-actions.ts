"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { sendEmail, siteUrl } from "@/lib/email";
import { readAnnouncement } from "@/lib/announcements";
import { inAudience } from "@/lib/beta-stage";
import { loadBetaDealers } from "@/lib/beta-server";

export type AnnounceState = { error?: string };

/**
 * Sends an announcement to the chosen dealers, by email to each dealership's login email and/or
 * as a banner in their portal. The form's one-time key stops a double-click sending it twice.
 */
export async function sendAnnouncement(_prev: AnnounceState, fd: FormData): Promise<AnnounceState> {
  await requireAdmin();
  const a = readAnnouncement((k) => String(fd.get(k) ?? ""), (k) => fd.getAll(k).map(String));
  if ("error" in a) return { error: a.error };
  if (a.channel !== "app" && fd.get("confirm") !== "on") return { error: "Tick the box to confirm the email goes out." };
  const now = new Date();
  const selected = new Set(a.selected);
  const to = (await loadBetaDealers()).filter((r) => inAudience(r, a.audience, selected, now));
  if (to.length === 0) return { error: "No dealers are in that group yet, so nothing was sent." };
  let ann;
  try {
    ann = await prisma.announcement.create({
      data: {
        title: a.title, body: a.body, link: a.link, audience: a.audience, channel: a.channel, key: a.key,
        showUntil: new Date(now.getTime() + a.showDays * 86_400_000),
        recipients: { create: to.map((r) => ({ dealerId: r.id })) },
      },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const existing = await prisma.announcement.findUnique({ where: { key: a.key } });
      redirect(`/admin/announcements?sent=${existing?.id ?? ""}`);
    }
    throw e;
  }
  let emailed = 0;
  let failed = 0;
  if (a.channel !== "app") {
    const link = a.link ? (a.link.startsWith("/") ? `${siteUrl()}${a.link}` : a.link) : "";
    for (const r of to) {
      const ok = await sendEmail({
        kind: "announce",
        to: r.dealer.email,
        replyTo: process.env.ADMIN_EMAIL || undefined,
        subject: `Roost: ${a.title}`,
        text: [a.body, link && `\n${link}`, `\n—\nYou're getting this because ${r.dealer.name} is in the Roost dealer beta. Reply to this email with any questions.`].filter(Boolean).join("\n"),
      });
      if (ok) emailed++;
      else failed++;
      await prisma.announcementRecipient.update({ where: { announcementId_dealerId: { announcementId: ann.id, dealerId: r.id } }, data: { emailOk: ok } });
    }
    await prisma.announcement.update({ where: { id: ann.id }, data: { emailed, emailFailed: failed } });
  }
  await audit("admin", "announcement.send", { type: "announcement", id: ann.id, details: { audience: a.audience, channel: a.channel, recipients: to.length, emailed, failed } });
  revalidatePath("/dealer", "layout");
  redirect(`/admin/announcements?sent=${ann.id}`);
}

/** Stops showing an announcement's banner now (emails already sent can't be recalled). */
export async function endAnnouncement(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id") ?? "");
  await prisma.announcement.update({ where: { id }, data: { showUntil: new Date() } });
  await audit("admin", "announcement.end", { type: "announcement", id });
  revalidatePath("/dealer", "layout");
  redirect("/admin/announcements");
}

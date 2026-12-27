"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { isCategory, isFeedbackStatus, isPriority } from "@/lib/support";

const INTEREST_STATUSES = ["new", "in_progress", "resolved"] as const;

function backTo(fd: FormData, id: string, extra = "") {
  const q = new URLSearchParams(String(fd.get("back") ?? "").replace(/^\?/, ""));
  if (extra) q.set(extra.split("=")[0], extra.split("=")[1]);
  return `/admin/support${q.size ? `?${q}` : ""}#${id}`;
}

/** Triage a dealer request (status, category, priority, note, voting-board title), or update a pricing enquiry. */
export async function updateRequest(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id") ?? "");
  const adminNote = String(fd.get("adminNote") ?? "").slice(0, 2000);
  if (fd.get("type") === "interest") {
    const status = INTEREST_STATUSES.find((s) => s === fd.get("status")) ?? "new";
    await prisma.interestRequest.update({ where: { id }, data: { status, adminNote } });
    await audit("admin", "interest.update", { type: "interest", id, details: { status } });
    redirect(`/admin/support?tab=interest#${id}`);
  }
  const before = await prisma.supportRequest.findUnique({ where: { id } });
  if (!before) redirect("/admin/support");
  const status = isFeedbackStatus(fd.get("status")) ? (fd.get("status") as string) : before.status;
  const category = isCategory(fd.get("category")) ? (fd.get("category") as string) : before.category;
  const priority = isPriority(fd.get("priority")) ? (fd.get("priority") as string) : before.priority;
  const publicTitle = String(fd.get("publicTitle") ?? before.publicTitle).replace(/\s+/g, " ").trim().slice(0, 120);
  // Only a request with a title Roost wrote can go on the dealer voting board.
  const shared = fd.get("shared") === "on" && publicTitle.length >= 4;
  await prisma.supportRequest.update({ where: { id }, data: { status, category, priority, adminNote, publicTitle, shared } });
  const changed = Object.fromEntries(
    (["status", "category", "priority", "shared", "publicTitle"] as const)
      .filter((k) => ({ status, category, priority, shared, publicTitle })[k] !== before[k])
      .map((k) => [k, String(({ status, category, priority, shared, publicTitle })[k])]),
  );
  await audit("admin", "support.update", { type: "support", id, dealerId: before.dealerId, details: changed });
  revalidatePath("/dealer/feedback");
  redirect(backTo(fd, id));
}

/**
 * Merges a duplicate into another request: the duplicate is linked (its dealer sees where it went),
 * its votes move across, and its dealership counts as a vote for the original. Not reversible
 * in one click, so it's audited.
 */
export async function mergeRequest(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id") ?? "");
  let intoId = String(fd.get("into") ?? "").trim();
  const dup = await prisma.supportRequest.findUnique({ where: { id }, include: { votes: true } });
  let into = intoId ? await prisma.supportRequest.findUnique({ where: { id: intoId } }) : null;
  // Merging into a request that was itself merged goes to the one it was merged into.
  if (into?.mergedIntoId) into = await prisma.supportRequest.findUnique({ where: { id: into.mergedIntoId } });
  intoId = into?.id ?? "";
  if (!dup || !into || dup.id === into.id || dup.mergedIntoId) redirect(backTo(fd, id, "merge=bad"));
  await prisma.$transaction(async (tx) => {
    await tx.supportRequest.update({ where: { id: dup.id }, data: { mergedIntoId: intoId, shared: false } });
    // Anything already merged into the duplicate follows it.
    await tx.supportRequest.updateMany({ where: { mergedIntoId: dup.id }, data: { mergedIntoId: intoId } });
    const voters = [...dup.votes.map((v) => ({ dealerId: v.dealerId, voter: v.voter })), { dealerId: dup.dealerId, voter: dup.actor }];
    await tx.feedbackVote.createMany({ data: voters.map((v) => ({ requestId: intoId, ...v })), skipDuplicates: true });
    await tx.feedbackVote.deleteMany({ where: { requestId: dup.id } });
  });
  await audit("admin", "support.merge", { type: "support", id: dup.id, dealerId: dup.dealerId, details: { into: intoId } });
  revalidatePath("/dealer/feedback");
  redirect(`/admin/support#${intoId}`);
}

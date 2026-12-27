"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";

const STATUSES = ["new", "in_progress", "resolved"] as const;

/** Status and private note on a dealer support request or a pricing/demo enquiry. */
export async function updateRequest(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id") ?? "");
  const type = fd.get("type") === "interest" ? "interest" : "support";
  const status = STATUSES.find((s) => s === fd.get("status")) ?? "new";
  const adminNote = String(fd.get("adminNote") ?? "").slice(0, 2000);
  if (type === "interest") await prisma.interestRequest.update({ where: { id }, data: { status, adminNote } });
  else await prisma.supportRequest.update({ where: { id }, data: { status, adminNote } });
  await audit("admin", `${type}.update`, { type, id, details: { status } });
  redirect(`/admin/support?tab=${type}#${id}`);
}

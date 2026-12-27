"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { DISCLAIMER_KEYS } from "@/lib/disclaimers";

/** Saves the site notices. A blank box goes back to the default wording. */
export async function saveDisclaimers(fd: FormData) {
  await requireAdmin();
  const value = Object.fromEntries(DISCLAIMER_KEYS.map((k) => [k.id, String(fd.get(k.id) ?? "").trim().slice(0, 1000)]));
  await prisma.setting.upsert({ where: { key: "disclaimers" }, create: { key: "disclaimers", value }, update: { value } });
  await audit("admin", "disclaimers.update", { type: "setting", id: "disclaimers" });
  revalidatePath("/", "layout");
  redirect("/admin/disclaimers?saved=1");
}

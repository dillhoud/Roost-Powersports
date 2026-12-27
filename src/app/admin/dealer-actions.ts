"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { requireAdmin } from "@/lib/auth";
import { hasDb, prisma } from "@/lib/db";
import { hashPassword, tempPassword } from "@/lib/passwords";
import { CITIES } from "@/lib/listings";
import { PROVINCES } from "@/lib/provinces";

export interface DealerFormState {
  error?: string;
  ok?: string;
  /** Shown once after creating a dealer or resetting their password. */
  password?: string;
  email?: string;
  dealerId?: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const POSTAL = /^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z] ?\d[ABCEGHJ-NPRSTV-Z]\d$/i;

function slugify(s: string) {
  return (
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "dealer"
  );
}

async function uniqueSlug(name: string, city: string, exceptId?: string) {
  const base = slugify(name);
  for (const candidate of [base, `${base}-${slugify(city)}`, ...Array.from({ length: 20 }, (_, i) => `${base}-${i + 2}`)]) {
    const hit = await prisma.dealer.findUnique({ where: { slug: candidate } });
    if (!hit || hit.id === exceptId) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
}

/** Shared validation for create and edit. */
function readDealer(fd: FormData) {
  const s = (k: string) => String(fd.get(k) ?? "").trim();
  const postal = s("postalCode").toUpperCase().replace(/\s+/g, "");
  const errors: string[] = [];
  if (!s("name")) errors.push("Dealership name is required.");
  if (!EMAIL.test(s("email"))) errors.push("A valid login email is required.");
  if (!s("city")) errors.push("City is required.");
  if (!PROVINCES.some(([c]) => c === s("province"))) errors.push("Choose a province.");
  if (!POSTAL.test(postal)) errors.push("Enter a Canadian postal code, e.g. T2P 1J9.");
  if (!CITIES.some((c) => c.name === s("nearestCity"))) errors.push("Choose the nearest city.");
  if (s("website") && !/^https?:\/\/\S+$/i.test(s("website"))) errors.push("Website must start with https://");
  return {
    errors,
    data: {
      name: s("name").slice(0, 120),
      email: s("email").toLowerCase(),
      phone: s("phone").slice(0, 40),
      website: s("website").slice(0, 200),
      street: s("street").slice(0, 200),
      city: s("city").slice(0, 80),
      province: s("province"),
      postalCode: `${postal.slice(0, 3)} ${postal.slice(3)}`,
      nearestCity: s("nearestCity"),
      leadEmail: s("leadEmail").toLowerCase(),
      plan: s("plan") || "trial",
      financing: fd.get("financing") === "on",
      delivery: fd.get("delivery") === "on",
    },
  };
}

export async function createDealer(_prev: DealerFormState, fd: FormData): Promise<DealerFormState> {
  await requireAdmin();
  if (!hasDb) return { error: "Connect a database first." };
  const { errors, data } = readDealer(fd);
  if (errors.length) return { error: errors.join(" ") };
  const password = String(fd.get("password") ?? "").trim() || tempPassword();
  if (password.length < 10) return { error: "Passwords need at least 10 characters (or leave it blank to generate one)." };
  try {
    const dealer = await prisma.dealer.create({
      data: { ...data, slug: await uniqueSlug(data.name, data.city), passwordHash: await hashPassword(password) },
    });
    const appId = String(fd.get("applicationId") ?? "");
    if (appId) await prisma.dealerApplication.update({ where: { id: appId }, data: { status: "approved" } }).catch(() => {});
    return { password, email: dealer.email, dealerId: dealer.id };
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { error: "A dealer with that login email already exists." };
    throw e;
  }
}

export async function updateDealer(_prev: DealerFormState, fd: FormData): Promise<DealerFormState> {
  await requireAdmin();
  const id = String(fd.get("id") ?? "");
  const { errors, data } = readDealer(fd);
  if (errors.length) return { error: errors.join(" ") };
  try {
    await prisma.dealer.update({
      where: { id },
      data: { ...data, about: String(fd.get("about") ?? "").slice(0, 3000), active: fd.get("active") === "on", slug: await uniqueSlug(String(fd.get("slug") || data.name), data.city, id) },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { error: "Another dealer already uses that login email." };
    throw e;
  }
  revalidatePath("/", "layout");
  return { ok: "Saved." };
}

export async function resetDealerPassword(_prev: DealerFormState, fd: FormData): Promise<DealerFormState> {
  await requireAdmin();
  const dealer = await prisma.dealer.findUnique({ where: { id: String(fd.get("id") ?? "") } });
  if (!dealer) return { error: "Dealer not found." };
  const password = tempPassword();
  // A new hash also ends the dealer's existing sessions.
  await prisma.dealer.update({ where: { id: dealer.id }, data: { passwordHash: await hashPassword(password) } });
  return { password, email: dealer.email, dealerId: dealer.id };
}

export async function deleteDealer(fd: FormData) {
  await requireAdmin();
  await prisma.dealer.delete({ where: { id: String(fd.get("id") ?? "") } });
  revalidatePath("/", "layout");
  redirect("/admin/dealers?deleted=1");
}

const APP_STATUSES = ["new", "contacted", "approved", "declined"] as const;

export async function setApplicationStatus(fd: FormData) {
  await requireAdmin();
  const status = APP_STATUSES.find((s) => s === String(fd.get("status")));
  if (status) await prisma.dealerApplication.update({ where: { id: String(fd.get("id") ?? "") }, data: { status } });
  redirect("/admin/applications");
}

const VERIFICATION = ["unverified", "pending", "verified"] as const;

/** Only admins can change a dealer's verification status. */
export async function setDealerVerification(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id") ?? "");
  const status = VERIFICATION.find((v) => v === fd.get("verification"));
  if (!hasDb || !status) return;
  const current = await prisma.dealer.findUnique({ where: { id }, select: { verification: true, verifiedAt: true } });
  if (!current) return;
  await prisma.dealer.update({
    where: { id },
    data: { verification: status, verifiedAt: status === "verified" ? (current.verification === "verified" ? current.verifiedAt : new Date()) : null },
  });
  revalidatePath("/", "layout");
  redirect(`/admin/dealers/${id}?verified=${status}`);
}

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { requireAdmin } from "@/lib/auth";
import { hasDb, prisma } from "@/lib/db";
import { hashPassword, tempPassword } from "@/lib/passwords";
import { CITIES } from "@/lib/listings";
import { PROVINCES } from "@/lib/provinces";
import { audit } from "@/lib/audit";
import { issueToken } from "@/lib/auth-tokens";
import { sendEmail, siteUrl } from "@/lib/email";
import { dealerStatusLabel, isDealerStatus, statusHasAccess } from "@/lib/dealer-status";
import { endPlacements } from "@/lib/featured";

export interface DealerFormState {
  error?: string;
  ok?: string;
  /** Shown once after creating a dealer or resetting their password. */
  password?: string;
  /** Invitation or reset link, shown once so it can be passed on if email isn't working. */
  link?: string;
  /** Whether the link was emailed. */
  emailed?: boolean;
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
  const invite = fd.get("invite") === "on";
  const password = invite ? "" : String(fd.get("password") ?? "").trim() || tempPassword();
  if (!invite && password.length < 10) return { error: "Passwords need at least 10 characters (or leave it blank to generate one)." };
  try {
    const dealer = await prisma.dealer.create({
      data: {
        ...data,
        slug: await uniqueSlug(data.name, data.city),
        // Invited dealers can't log in until they set their own password from the link.
        ...(invite ? { status: "invited", active: false, invitedAt: new Date() } : { status: "beta", passwordHash: await hashPassword(password), registeredAt: new Date() }),
      },
    });
    const appId = String(fd.get("applicationId") ?? "");
    if (appId) await prisma.dealerApplication.update({ where: { id: appId }, data: { status: "approved" } }).catch(() => {});
    await audit("admin", invite ? "dealer.invite" : "dealer.create", { type: "dealer", id: dealer.id, dealerId: dealer.id, details: { email: dealer.email, fromApplication: appId || undefined } });
    if (invite) return { ...(await sendInvite(dealer)), email: dealer.email, dealerId: dealer.id };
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
      data: { ...data, about: String(fd.get("about") ?? "").slice(0, 3000), slug: await uniqueSlug(String(fd.get("slug") || data.name), data.city, id) },
    });
    await audit("admin", "dealer.update", { type: "dealer", id, dealerId: id });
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
  await audit("admin", "dealer.password_reset", { type: "dealer", id: dealer.id, dealerId: dealer.id });
  return { password, email: dealer.email, dealerId: dealer.id };
}

/** Emails (and returns) a 7-day invitation link to set a password. */
async function sendInvite(dealer: { id: string; name: string; email: string }): Promise<DealerFormState> {
  const token = await issueToken("invite", { dealerId: dealer.id });
  const link = `${siteUrl()}/dealer/invite?token=${token}`;
  const emailed = await sendEmail({
    kind: "invite",
    to: dealer.email,
    subject: `${dealer.name}: your invitation to the Roost dealer beta`,
    text: `You're invited to set up ${dealer.name} on Roost, the Canadian powersports marketplace.\n\nChoose your password here (the link works once, for 7 days):\n${link}\n\nAfter that, a short checklist walks you through your profile, inventory upload and first listing.\n\nQuestions? Just reply to this email.`,
    replyTo: process.env.ADMIN_EMAIL || undefined,
  });
  return { link, emailed };
}

/** A fresh invitation (the old link stops working). */
export async function resendInvite(_prev: DealerFormState, fd: FormData): Promise<DealerFormState> {
  await requireAdmin();
  const dealer = await prisma.dealer.findUnique({ where: { id: String(fd.get("id") ?? "") } });
  if (!dealer) return { error: "Dealer not found." };
  if (!["invited", "approved", "beta", "active"].includes(dealer.status)) return { error: `Set the status to Invited or Beta first (it's ${dealerStatusLabel(dealer.status)}).` };
  await prisma.dealer.update({ where: { id: dealer.id }, data: { invitedAt: new Date() } });
  await audit("admin", "dealer.invite_resent", { type: "dealer", id: dealer.id, dealerId: dealer.id });
  return { ...(await sendInvite(dealer)), email: dealer.email, dealerId: dealer.id };
}

/** Emails the dealer a one-hour link to choose a new password themselves (better than a temp password). */
export async function sendResetLink(_prev: DealerFormState, fd: FormData): Promise<DealerFormState> {
  await requireAdmin();
  const dealer = await prisma.dealer.findUnique({ where: { id: String(fd.get("id") ?? "") } });
  if (!dealer) return { error: "Dealer not found." };
  const token = await issueToken("reset", { dealerId: dealer.id });
  const link = `${siteUrl()}/dealer/reset?token=${token}`;
  const emailed = await sendEmail({ kind: "reset", to: dealer.email, subject: "Reset your Roost dealer password", text: `Roost sent you a link to choose a new password for ${dealer.email} (works once, for one hour):\n${link}` });
  await audit("admin", "dealer.reset_link", { type: "dealer", id: dealer.id, dealerId: dealer.id });
  return { link, emailed, email: dealer.email, dealerId: dealer.id };
}

/**
 * The dealer's account status. Only approved / beta / active can log in and show listings;
 * moving to any other status logs everyone out (their sessions stop validating) and hides listings.
 */
export async function setDealerStatus(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id") ?? "");
  const status = String(fd.get("status") ?? "");
  const reason = String(fd.get("reason") ?? "").trim().slice(0, 500);
  if (!isDealerStatus(status)) return;
  const before = await prisma.dealer.findUnique({ where: { id }, select: { status: true } });
  if (!before) return;
  await prisma.dealer.update({ where: { id }, data: { status, active: statusHasAccess(status) } });
  if (!statusHasAccess(status)) {
    // Featured spots don't stay running for a dealer who's switched off.
    const live = await prisma.featuredPlacement.findMany({ where: { dealerId: id, endedAt: null }, select: { listingId: true } });
    await endPlacements([...new Set(live.map((p) => p.listingId))], `Dealer ${dealerStatusLabel(status).toLowerCase()}`);
  }
  await audit("admin", "dealer.status", { type: "dealer", id, dealerId: id, details: { from: before.status, to: status, reason } });
  revalidatePath("/", "layout");
  redirect(`/admin/dealers/${id}?status=${status}`);
}

/** Private Roost notes about the dealer's onboarding. */
export async function saveInternalNotes(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id") ?? "");
  await prisma.dealer.update({ where: { id }, data: { internalNotes: String(fd.get("notes") ?? "").slice(0, 10_000) } });
  await audit("admin", "dealer.notes", { type: "dealer", id, dealerId: id });
  redirect(`/admin/dealers/${id}?notes=1`);
}


export async function deleteDealer(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id") ?? "");
  const d = await prisma.dealer.delete({ where: { id } });
  await audit("admin", "dealer.delete", { type: "dealer", id, details: { name: d.name, email: d.email } });
  revalidatePath("/", "layout");
  redirect("/admin/dealers?deleted=1");
}

const APP_STATUSES = ["new", "contacted", "approved", "declined"] as const;

export async function setApplicationStatus(fd: FormData) {
  await requireAdmin();
  const status = APP_STATUSES.find((s) => s === String(fd.get("status")));
  const id = String(fd.get("id") ?? "");
  if (status) {
    await prisma.dealerApplication.update({ where: { id }, data: { status } });
    await audit("admin", "application.status", { type: "application", id, details: { status } });
  }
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
  await audit("admin", "dealer.verification", { type: "dealer", id, dealerId: id, details: { from: current.verification, to: status } });
  revalidatePath("/", "layout");
  redirect(`/admin/dealers/${id}?verified=${status}`);
}

"use server";

import { audit } from "@/lib/audit";
import { clientIp, limitReached, overLimit } from "@/lib/rate-limit";
import { revalidatePath } from "next/cache";
import type { ListingStatus } from "@prisma/client";
import { completeness } from "@/lib/listing-completeness";
import { logEvent } from "@/lib/listing-events";
import { endPlacements } from "@/lib/featured";
import { isPlacement, scheduleError } from "@/lib/featured-rules";
import { STATUSES, isSearchable } from "@/lib/listing-status";
import { redirect } from "next/navigation";
import { CATALOG, CATEGORIES } from "@/data/catalog";
import { BRAND_SITES, PROMO_TYPES } from "@/data/promos";
import { checkPassword, endSession, requireAdmin, startSession } from "@/lib/auth";
import { fromKind, fromPromoType } from "@/lib/content";
import { hasDb, prisma } from "@/lib/db";
import { loadStarterContent } from "@/lib/starter";
import { checkAllSources, checkSource } from "@/lib/watch";

// ── helpers ──────────────────────────────────────────────

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const lines = (s: string) => s.split(/[\n,]/).map((x) => x.trim()).filter(Boolean);
const int = (s: string) => (Number.isFinite(Number(s)) ? Math.max(0, Math.round(Number(s))) : 0);

function fail(back: string, msg: string): never {
  redirect(`${back}${back.includes("?") ? "&" : "?"}error=${encodeURIComponent(msg)}`);
}

/** Only ever redirect back inside the admin. */
function safeBack(fd: FormData, fallback: string) {
  const b = str(fd, "back");
  return b.startsWith("/admin/") && !b.startsWith("//") ? b : fallback;
}

function refreshPublicPages() {
  revalidatePath("/", "layout");
}

async function guard() {
  await requireAdmin();
  if (!hasDb) redirect("/admin");
}

// ── session ──────────────────────────────────────────────

export async function login(fd: FormData) {
  // Shared across server instances: 10 tries per network per 15 minutes.
  const key = `admin-login:ip:${await clientIp()}`;
  if (await limitReached(key, 10, 900)) redirect("/admin/login?error=locked");
  if (!checkPassword(str(fd, "password"))) {
    await overLimit(key, 10, 900);
    await new Promise((r) => setTimeout(r, 800)); // slow down guessing
    await audit("unknown", "admin.login_failed", { details: { ip: (await clientIp()).replace(/\.\d+$/, ".x") } });
    redirect("/admin/login?error=1");
  }
  await startSession();
  await audit("admin", "admin.login");
  redirect("/admin");
}

export async function logout() {
  await endSession();
  redirect("/admin/login");
}

export async function loadStarter() {
  await guard();
  await loadStarterContent(prisma);
  refreshPublicPages();
  redirect("/admin");
}

// ── issues ───────────────────────────────────────────────

const SEVERITIES = ["minor", "moderate", "major"];
const KINDS = ["owner-reported", "service-bulletin", "recall"];

export async function saveIssue(fd: FormData) {
  await guard();
  const id = str(fd, "id");
  const back = `/admin/issues/${id || "new"}`;

  const modelSlug = str(fd, "modelSlug");
  const severity = str(fd, "severity");
  const kind = str(fd, "kind");
  const sourceUrls = lines(str(fd, "sourceUrls"));
  if (!CATALOG.some((m) => m.slug === modelSlug)) fail(back, "Pick a model");
  if (!SEVERITIES.includes(severity)) fail(back, "Pick a severity");
  if (!KINDS.includes(kind)) fail(back, "Pick a source type");
  for (const u of ["title", "symptoms", "fix"]) if (!str(fd, u)) fail(back, `${u[0].toUpperCase() + u.slice(1)} is required`);
  for (const u of sourceUrls) if (!/^https?:\/\/\S+$/i.test(u)) fail(back, `Not a valid link: ${u}`);

  const data = {
    modelSlug,
    title: str(fd, "title"),
    severity: severity as "minor" | "moderate" | "major",
    kind: fromKind(kind),
    years: str(fd, "years") || "All",
    symptoms: str(fd, "symptoms"),
    fix: str(fd, "fix"),
    estCost: str(fd, "estCost"),
    mentions: int(str(fd, "mentions")),
    sources: lines(str(fd, "sources")),
    sourceUrls,
    published: fd.get("published") === "on",
    ...(fd.get("verified") === "on" ? { lastVerified: new Date() } : {}),
  };
  if (id) await prisma.issue.update({ where: { id }, data });
  else await prisma.issue.create({ data });
  refreshPublicPages();
  redirect("/admin/issues?saved=1");
}

export async function deleteIssue(fd: FormData) {
  await guard();
  await prisma.issue.delete({ where: { id: str(fd, "id") } });
  refreshPublicPages();
  redirect("/admin/issues?deleted=1");
}

export async function quickIssue(fd: FormData) {
  await guard();
  const id = str(fd, "id");
  const op = str(fd, "op");
  if (op === "verify") await prisma.issue.update({ where: { id }, data: { lastVerified: new Date() } });
  if (op === "publish") await prisma.issue.update({ where: { id }, data: { published: true } });
  if (op === "unpublish") await prisma.issue.update({ where: { id }, data: { published: false } });
  refreshPublicPages();
  redirect(safeBack(fd, "/admin/issues"));
}

// ── deals ────────────────────────────────────────────────

export async function savePromo(fd: FormData) {
  await guard();
  const id = str(fd, "id");
  const back = `/admin/deals/${id || "new"}`;

  const type = str(fd, "type");
  const categories = fd.getAll("categories").map(String).filter((c) => CATEGORIES.some((x) => x.id === c));
  const ends = new Date(str(fd, "ends"));
  const verifyUrl = str(fd, "verifyUrl");
  if (!str(fd, "make")) fail(back, "Brand is required");
  if (!PROMO_TYPES.some((t) => t.id === type)) fail(back, "Pick an offer type");
  for (const u of ["title", "amount", "eligibility"]) if (!str(fd, u)) fail(back, `${u[0].toUpperCase() + u.slice(1)} is required`);
  if (!categories.length) fail(back, "Tick at least one vehicle type");
  if (Number.isNaN(ends.getTime())) fail(back, "End date is required");
  if (!/^https?:\/\/\S+$/i.test(verifyUrl)) fail(back, "Verify link must be a full URL (https://…)");

  const data = {
    make: str(fd, "make"),
    type: fromPromoType(type),
    title: str(fd, "title"),
    amount: str(fd, "amount"),
    value: int(str(fd, "value")),
    categories,
    models: str(fd, "models") || null,
    eligibility: str(fd, "eligibility"),
    ends,
    verifyUrl,
    published: fd.get("published") === "on",
    ...(fd.get("verified") === "on" ? { lastVerified: new Date() } : {}),
  };
  if (id) await prisma.promo.update({ where: { id }, data });
  else await prisma.promo.create({ data });
  refreshPublicPages();
  redirect("/admin/deals?saved=1");
}

export async function deletePromo(fd: FormData) {
  await guard();
  await prisma.promo.delete({ where: { id: str(fd, "id") } });
  refreshPublicPages();
  redirect("/admin/deals?deleted=1");
}

export async function quickPromo(fd: FormData) {
  await guard();
  const id = str(fd, "id");
  const op = str(fd, "op");
  if (op === "verify") await prisma.promo.update({ where: { id }, data: { lastVerified: new Date() } });
  if (op === "publish") await prisma.promo.update({ where: { id }, data: { published: true } });
  if (op === "unpublish") await prisma.promo.update({ where: { id }, data: { published: false } });
  refreshPublicPages();
  redirect(safeBack(fd, "/admin/deals"));
}

// ── offer pages ──────────────────────────────────────────

export async function saveSource(fd: FormData) {
  await guard();
  const id = str(fd, "id");
  const back = id ? `/admin/sources/${id}` : "/admin/sources";
  const make = str(fd, "make");
  const url = str(fd, "url");
  if (!make) fail(back, "Pick a brand");
  if (!/^https?:\/\/\S+$/i.test(url)) fail(back, "Enter the full link, starting with https://");
  const data = { make, url, label: str(fd, "label"), active: id ? fd.get("active") === "on" : true };
  if (id) {
    const old = await prisma.offerSource.findUnique({ where: { id } });
    // A new link starts fresh, so the first check becomes the new starting point.
    const reset = old && old.url !== url ? { hash: null, text: null, previousText: null, status: "new" as const, needsReview: false, error: null } : {};
    await prisma.offerSource.update({ where: { id }, data: { ...data, ...reset } });
  } else {
    const created = await prisma.offerSource.create({ data });
    await checkSource(prisma, created);
    redirect("/admin/sources?added=1");
  }
  redirect("/admin/sources?updated=1");
}

export async function deleteSource(fd: FormData) {
  await guard();
  await prisma.offerSource.delete({ where: { id: str(fd, "id") } });
  redirect("/admin/sources?deleted=1");
}

export async function checkSourceNow(fd: FormData) {
  await guard();
  const s = await prisma.offerSource.findUnique({ where: { id: str(fd, "id") } });
  if (s) await checkSource(prisma, s);
  redirect(safeBack(fd, "/admin/sources"));
}

export async function checkAllNow() {
  await guard();
  await checkAllSources(prisma);
  redirect("/admin/sources?checked=1");
}

export async function reviewSource(fd: FormData) {
  await guard();
  await prisma.offerSource.update({ where: { id: str(fd, "id") }, data: { needsReview: false, status: "ok", reviewedAt: new Date() } });
  redirect(safeBack(fd, "/admin/sources"));
}

/** Adds each brand's Canadian site as a starting point, to be swapped for its offers page. */
export async function addBrandSources() {
  await guard();
  const existing = new Set((await prisma.offerSource.findMany({ select: { make: true } })).map((s) => s.make));
  const data = Object.entries(BRAND_SITES)
    .filter(([make]) => !existing.has(make))
    .map(([make, url]) => ({ make, url, label: "Brand home page: replace with the offers page" }));
  if (data.length) await prisma.offerSource.createMany({ data });
  await checkAllSources(prisma);
  redirect("/admin/sources?checked=1");
}

// ── moderation ───────────────────────────────────────────

/** Hide/unhide one listing. Hiding ends any featured placement. */
export async function setListingFlag(fd: FormData) {
  await guard();
  const id = str(fd, "id");
  const flag = str(fd, "flag");
  const on = str(fd, "on") === "1";
  if (flag !== "hidden") return;
  await prisma.listing.update({ where: { id }, data: { [flag]: on } });
  if (flag === "hidden") await logEvent(id, "admin", on ? "hidden" : "unhidden");
  await audit("admin", on ? "listing.hide" : "listing.unhide", { type: "listing", id, dealerId: (await prisma.listing.findUnique({ where: { id }, select: { dealerId: true } }))?.dealerId });
  if (flag === "hidden" && on) await endPlacements([id], "Hidden by Roost");
  // Hiding a listing settles its open reports.
  if (flag === "hidden" && on) await prisma.report.updateMany({ where: { listingId: id, status: { in: ["new", "under_review"] } }, data: { status: "resolved" } });
  refreshPublicPages();
  redirect(safeBack(fd, "/admin/listings"));
}

/**
 * Review queue and status override. approve: in review → published (only if complete).
 * reject: → rejected, with a reason the dealer sees. status: set any status (admin override).
 */
export async function reviewListing(fd: FormData) {
  await guard();
  const id = str(fd, "id");
  const op = str(fd, "op");
  const back = safeBack(fd, `/admin/listings/${id}`);
  const l = await prisma.listing.findUnique({ where: { id } });
  if (!l) fail("/admin/listings", "That listing no longer exists.");
  let to: ListingStatus;
  let note = "";
  if (op === "approve") {
    if (!completeness(l).canPublish) fail(back, `Can't approve: it's missing ${completeness(l).missing.join(", ").toLowerCase()}. Reject it with that reason instead.`);
    to = "published";
  } else if (op === "reject") {
    note = str(fd, "reason").slice(0, 500);
    if (!note) fail(back, "Give the dealer a reason, so they know what to fix.");
    to = "rejected";
  } else if (op === "status") {
    const s = STATUSES.find((x) => x === str(fd, "status"));
    if (!s) fail(back, "Choose a status.");
    to = s;
    note = str(fd, "note").slice(0, 500);
  } else return;
  await prisma.listing.update({
    where: { id },
    data: {
      status: to,
      rejectionReason: to === "rejected" ? note : "",
      soldAt: to === "sold" ? l.soldAt ?? new Date() : null,
      ...(to === "published" && !isSearchable(l.status) ? { listedAt: new Date() } : {}),
    },
  });
  await logEvent(id, "admin", op === "approve" ? "approved" : op === "reject" ? "rejected" : "status", l.status, to, note);
  await audit("admin", `listing.${op === "status" ? "status" : op}`, { type: "listing", id, dealerId: l.dealerId, details: { from: l.status, to, note } });
  refreshPublicPages();
  redirect(`${back}${back.includes("?") ? "&" : "?"}msg=${encodeURIComponent(op === "approve" ? "Approved — it's live." : op === "reject" ? "Rejected. The dealer sees your reason." : "Status changed.")}`);
}

const REPORT_STATUS_IDS = ["new", "under_review", "resolved", "dismissed"] as const;

/** Change a report's status and/or its private note. */
export async function updateReport(fd: FormData) {
  await guard();
  const status = REPORT_STATUS_IDS.find((s) => s === str(fd, "status"));
  const note = fd.get("adminNote");
  const rep = await prisma.report.update({
    where: { id: str(fd, "id") },
    data: { ...(status ? { status } : {}), ...(note !== null ? { adminNote: String(note).slice(0, 2000) } : {}) },
  });
  if (status) await audit("admin", "report.status", { type: "report", id: rep.id, dealerId: rep.dealerId, details: { status } });
  redirect(safeBack(fd, "/admin/reports"));
}

export async function resolveMessage(fd: FormData) {
  await guard();
  await prisma.contactMessage.update({ where: { id: str(fd, "id") }, data: { resolved: true } });
  redirect(safeBack(fd, "/admin/reports"));
}

// ── model research ───────────────────────────────────────

const SECTION_IDS = ["summary", "strengths", "weaknesses", "msrp"];
const nl = (s: string) => s.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);

/** Save a model's research page: claims, sources (each with a date), checklist lines and review status. */
export async function saveResearch(fd: FormData) {
  await guard();
  const slug = str(fd, "slug");
  const back = `/admin/research/${slug}`;
  if (!CATALOG.some((m) => m.slug === slug)) fail("/admin/research", "Unknown model");

  // One source per line: "Label | https://link | YYYY-MM-DD"
  const sources = nl(str(fd, "sources")).map((line) => {
    const [a, b, c] = line.split("|").map((x) => x.trim());
    const [label, url, date] = b === undefined ? ["", a, ""] : [a, b, c ?? ""];
    if (!/^https?:\/\/\S+$/i.test(url)) fail(back, `Not a valid link: ${url}`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) fail(back, `Add the date you checked it (YYYY-MM-DD): ${line}`);
    return { label, url, date };
  });
  const updated = str(fd, "contentUpdatedAt");
  if (updated && Number.isNaN(Date.parse(updated))) fail(back, "Update date isn't a valid date");
  const review = str(fd, "review");
  if (review === "reviewed" && !sources.length) fail(back, "Add at least one source before marking this reviewed");

  const data = {
    bestUse: str(fd, "bestUse").slice(0, 300),
    strengths: nl(str(fd, "strengths")).slice(0, 12),
    weaknesses: nl(str(fd, "weaknesses")).slice(0, 12),
    reliability: str(fd, "reliability").slice(0, 3000),
    sources,
    checklist: nl(str(fd, "checklist")).slice(0, 30),
    hiddenSections: SECTION_IDS.filter((s) => fd.get(`hide_${s}`) === "on"),
    insufficientData: fd.get("insufficientData") === "on",
    contentUpdatedAt: updated ? new Date(updated) : new Date(),
    ...(review === "reviewed" ? { reviewedAt: new Date() } : review === "unreviewed" ? { reviewedAt: null } : {}),
  };
  await prisma.researchPage.upsert({ where: { slug }, create: { slug, ...data }, update: data });
  refreshPublicPages();
  redirect(`${back}?saved=1`);
}

// ── featured placements ──────────────────────────────────

/** Schedule a listing into one or more placements. Start can be now or later; end is optional. */
export async function scheduleFeature(fd: FormData) {
  await guard();
  const listingId = str(fd, "listingId");
  const back = `/admin/featured?listing=${encodeURIComponent(listingId)}`;
  const placements = fd.getAll("placement").map(String).filter(isPlacement);
  if (!placements.length) fail(back, "Pick at least one placement");
  const listing = await prisma.listing.findUnique({ where: { id: listingId }, include: { dealer: true } });
  if (!listing) fail("/admin/featured", "That listing doesn't exist");
  // Dates from <input type="date"> are taken as midnight UTC. Blank start = now.
  const startsAt = str(fd, "startsAt") ? new Date(`${str(fd, "startsAt")}T00:00:00Z`) : new Date();
  const endsAt = str(fd, "endsAt") ? new Date(`${str(fd, "endsAt")}T00:00:00Z`) : null;
  const err = scheduleError({ startsAt, endsAt, status: listing.status, hidden: listing.hidden || !listing.dealer.active });
  if (err) fail(back, err);
  await prisma.featuredPlacement.createMany({ data: placements.map((placement) => ({ listingId, dealerId: listing.dealerId, placement, startsAt, endsAt })) });
  await audit("admin", "featured.schedule", { type: "listing", id: listingId, dealerId: listing.dealerId, details: { placements, startsAt: startsAt.toISOString(), endsAt: endsAt?.toISOString() ?? null } });
  refreshPublicPages();
  redirect(`/admin/featured?msg=${encodeURIComponent("Scheduled.")}`);
}

/** Change a placement's end date (or clear it). */
export async function setFeatureEnd(fd: FormData) {
  await guard();
  const id = str(fd, "id");
  const p = await prisma.featuredPlacement.findUnique({ where: { id } });
  if (!p || p.endedAt) fail("/admin/featured", "That placement has already ended");
  const endsAt = str(fd, "endsAt") ? new Date(`${str(fd, "endsAt")}T00:00:00Z`) : null;
  if (endsAt && (Number.isNaN(endsAt.getTime()) || endsAt <= p.startsAt)) fail("/admin/featured", "The end date must be after the start date");
  await prisma.featuredPlacement.update({ where: { id }, data: { endsAt } });
  await audit("admin", "featured.end_date", { type: "placement", id, dealerId: p.dealerId, details: { endsAt: endsAt?.toISOString() ?? null } });
  refreshPublicPages();
  redirect(`/admin/featured?msg=${encodeURIComponent("End date saved.")}`);
}

/** End a placement now (or cancel a scheduled one). */
export async function removeFeature(fd: FormData) {
  await guard();
  await prisma.featuredPlacement.updateMany({ where: { id: str(fd, "id"), endedAt: null }, data: { endedAt: new Date(), endedReason: "Removed by Roost" } });
  await audit("admin", "featured.remove", { type: "placement", id: str(fd, "id") });
  refreshPublicPages();
  redirect(`/admin/featured?msg=${encodeURIComponent("Removed.")}`);
}

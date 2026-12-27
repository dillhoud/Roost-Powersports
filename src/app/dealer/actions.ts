"use server";

import { hoursFromForm } from "@/lib/dealer-hours";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { Prisma } from "@prisma/client";
import { CITIES } from "@/lib/listings";
import { csvRecords, normalizeHeader } from "@/lib/csv";
import { prisma } from "@/lib/db";
import {
  MIN_PASSWORD,
  currentDealer,
  dealerLoginEnabled,
  endDealerSession,
  hashPassword,
  requireDealer,
  startDealerSession,
  verifyPassword,
} from "@/lib/dealer-auth";
import { parseListingInput, type ListingInput } from "@/lib/listing-input";
import { autoFitment, rowFitsSaved } from "@/lib/fitment/auto-match";
import { asListingFitment, checkListingFitment, type ListingFitment } from "@/lib/fitment/listing-fitment";
import { getLiveCatalog } from "@/lib/fitment/store";
import { copyPendingPhotos, resolvePhotoMap, resolvePhotos } from "@/lib/photo-copy";

const today = () => new Date().toISOString().slice(0, 10);
type PricePoint = { date: string; price: number };

/** Public pages that show inventory. */
function refreshPublic() {
  revalidatePath("/", "layout");
}

/** Copy dealer photo links into our storage once the response has gone out. */
function copyPhotosLater(dealerId: string) {
  after(async () => {
    const r = await copyPendingPhotos({ dealerId, budgetMs: 40_000 }).catch((e) => (console.error("Photo copy failed", e), null));
    if (r?.copied) refreshPublic();
  });
}

// ── session ──────────────────────────────────────────────

const failures = new Map<string, number[]>();

export async function dealerLogin(_prev: { error?: string }, fd: FormData): Promise<{ error?: string }> {
  if (!dealerLoginEnabled()) return { error: "Dealer login isn't switched on yet." };
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  const now = Date.now();
  const recent = (failures.get(email) ?? []).filter((t) => now - t < 15 * 60_000);
  if (recent.length >= 8) return { error: "Too many attempts. Wait 15 minutes, or ask Roost to reset your password." };

  const dealer = await prisma.dealer.findUnique({ where: { email } });
  const ok = dealer?.active && (await verifyPassword(password, dealer.passwordHash));
  if (!dealer || !ok) {
    failures.set(email, [...recent, now]);
    await new Promise((r) => setTimeout(r, 600));
    return { error: dealer && !dealer.active ? "This account is paused. Contact Roost." : "Email or password is wrong." };
  }
  failures.delete(email);
  await prisma.dealer.update({ where: { id: dealer.id }, data: { lastLoginAt: new Date() } });
  await startDealerSession(dealer);
  // Back to the portal page they were trying to open (only ever a portal path).
  const next = String(fd.get("next") ?? "");
  redirect(/^\/dealer(\/[\w\-/]*)?$/.test(next) && !next.startsWith("/dealer/login") ? next : "/dealer");
}

export async function dealerLogout() {
  await endDealerSession();
  redirect("/dealer/login");
}

// ── listings ─────────────────────────────────────────────

export interface ListingFormState {
  errors?: string[];
}

/** Form field names → the record parseListingInput expects. */
function formRecord(fd: FormData) {
  const raw: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (typeof v === "string") raw[normalizeHeader(k)] = v;
  return raw;
}

function toData(d: ListingInput) {
  return {
    category: d.category,
    year: d.year,
    make: d.make,
    model: d.model,
    trim: d.trim,
    modelSlug: d.modelSlug,
    condition: d.condition,
    price: d.price,
    priceType: d.priceType,
    usage: d.usage,
    colour: d.colour,
    vin: d.vin,
    stockNumber: d.stockNumber,
    grade: d.grade,
    owners: d.owners,
    serviceRecords: d.serviceRecords,
    titleStatus: d.titleStatus,
    features: d.features,
    description: d.description,
    photos: d.photos,
    financing: d.financing,
    delivery: d.delivery,
    status: d.status,
  };
}

/** Price history gets a new point whenever the price changes. */
function nextHistory(old: Prisma.JsonValue, oldPrice: number, newPrice: number): PricePoint[] {
  const h = (Array.isArray(old) ? (old as PricePoint[]) : []).slice();
  if (!h.length) h.push({ date: today(), price: oldPrice });
  if (newPrice !== oldPrice) h.push({ date: today(), price: newPrice });
  return h.slice(-20);
}

export async function saveListing(_prev: ListingFormState, fd: FormData): Promise<ListingFormState> {
  const dealer = await requireDealer();
  const id = String(fd.get("id") ?? "");
  const parsed = parseListingInput(formRecord(fd));
  // Snowmobiles listed with the fitment picker: check the configuration against the live catalog.
  const sled = parsed.data?.category === "snowmobile" || String(fd.get("category")) === "snowmobile";
  const fit = sled ? checkListingFitment(await getLiveCatalog(), String(fd.get("fitment") ?? "")) : { fitment: null, errors: [] };
  const { data } = parsed;
  const errors = [...parsed.errors, ...fit.errors];
  if (!data || errors.length) return { errors };
  const resolved = await resolvePhotos(dealer.id, data.photos);
  data.photos = resolved.photos;

  const existing = id ? await prisma.listing.findFirst({ where: { id, dealerId: dealer.id } }) : null;
  if (id && !existing) return { errors: ["That listing wasn't found in your inventory."] };

  try {
    if (existing) {
      await prisma.listing.update({
        where: { id: existing.id },
        data: {
          ...toData(data),
          fitment: fit.fitment ? (fit.fitment as object) : Prisma.DbNull,
          priceHistory: nextHistory(existing.priceHistory, existing.price, data.price),
          soldAt: data.status === "sold" ? existing.soldAt ?? new Date() : null,
        },
      });
    } else {
      await prisma.listing.create({
        data: {
          ...toData(data),
          ...(fit.fitment ? { fitment: fit.fitment as object } : {}),
          dealerId: dealer.id,
          priceHistory: [{ date: today(), price: data.price }],
          soldAt: data.status === "sold" ? new Date() : null,
        },
      });
    }
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { errors: [`Stock # ${data.stockNumber} is already used by another unit in your inventory.`] };
    throw e;
  }
  refreshPublic();
  if (resolved.pending) copyPhotosLater(dealer.id);
  redirect(`/dealer/inventory?saved=1`);
}

const STATUSES = ["active", "pending", "sold", "expired"] as const;

export async function quickListing(fd: FormData) {
  const dealer = await requireDealer();
  const id = String(fd.get("id") ?? "");
  const op = String(fd.get("op") ?? "");
  const listing = await prisma.listing.findFirst({ where: { id, dealerId: dealer.id } });
  if (!listing) redirect("/dealer/inventory");
  if (op === "delete") {
    await prisma.listing.delete({ where: { id } });
  } else {
    const status = STATUSES.find((s) => s === op);
    if (status) {
      await prisma.listing.update({
        where: { id },
        // Relisting resets "days on market", as dealers expect.
        data: { status, soldAt: status === "sold" ? new Date() : null, ...(status === "active" && listing.status !== "pending" && listing.status !== "active" ? { listedAt: new Date() } : {}) },
      });
    }
  }
  refreshPublic();
  const back = String(fd.get("back") ?? "");
  redirect(back.startsWith("/dealer/") ? back : "/dealer/inventory");
}

// ── CSV import ───────────────────────────────────────────

export interface ImportState {
  done?: boolean;
  created?: number;
  updated?: number;
  unchanged?: number;
  markedSold?: number;
  /** Photo links queued to be copied into Roost's storage. */
  photosQueued?: number;
  skipped?: { row: number; reasons: string[] }[];
  /** Snowmobiles matched to an exact catalog model and track (or already confirmed by the dealer). */
  sledsMatched?: number;
  /** Snowmobiles the catalog covers but that need the dealer to pick the model or track. */
  sledsToCheck?: number;
  error?: string;
}


const MAX_ROWS = 2000;

/** JSON with sorted keys: Postgres stores JSON with its own key order, so plain stringify can't compare. */
const stableJson = (v: unknown): string =>
  Array.isArray(v) ? `[${v.map(stableJson).join(",")}]` : v && typeof v === "object" ? `{${Object.keys(v).sort().filter((k) => (v as Record<string, unknown>)[k] !== undefined).map((k) => `${JSON.stringify(k)}:${stableJson((v as Record<string, unknown>)[k])}`).join(",")}}` : JSON.stringify(v ?? null);

export async function importInventory(_prev: ImportState, fd: FormData): Promise<ImportState> {
  const dealer = await requireDealer();
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a CSV file to upload." };
  if (file.size > 4_000_000) return { error: "That file is over 4 MB. Split it into smaller files." };
  const text = await file.text();
  const { headers, records } = csvRecords(text);
  if (!records.length) return { error: "No rows found. The first row should be column names (download the template to see them)." };
  if (records.length > MAX_ROWS) return { error: `That's ${records.length} rows; the limit is ${MAX_ROWS} per upload.` };
  if (!headers.some((h) => ["stocknumber", "stock", "stockno", "stocknum", "unitnumber", "vin", "serial", "serialnumber"].includes(h))) {
    return { error: "Add a Stock # or VIN column so re-uploads update units instead of duplicating them." };
  }

  const existing = await prisma.listing.findMany({ where: { dealerId: dealer.id } });
  const byStock = new Map(existing.filter((l) => l.stockNumber).map((l) => [l.stockNumber!.toLowerCase(), l]));
  const byVin = new Map(existing.filter((l) => l.vin).map((l) => [l.vin!, l]));

  const out: ImportState = { done: true, created: 0, updated: 0, unchanged: 0, markedSold: 0, skipped: [], sledsMatched: 0, sledsToCheck: 0 };
  let catalog: Awaited<ReturnType<typeof getLiveCatalog>> | undefined;
  const seen = new Set<string>();

  // Parse every row first, so all photo links can be looked up in one go.
  const parsed = records.map((rec) => parseListingInput(rec));
  const { map: copies, pending } = await resolvePhotoMap(dealer.id, parsed.flatMap((p) => p.data?.photos ?? []));
  out.photosQueued = pending;

  for (const [i, { data, errors }] of parsed.entries()) {
    if (data) data.photos = data.photos.map((u) => copies.get(u) ?? u);
    const row = i + 2; // header is row 1
    if (!data) {
      out.skipped!.push({ row, reasons: errors });
      continue;
    }
    if (!data.stockNumber && !data.vin) {
      out.skipped!.push({ row, reasons: ["Needs a Stock # or VIN."] });
      continue;
    }
    const match = (data.stockNumber && byStock.get(data.stockNumber.toLowerCase())) || (data.vin && byVin.get(data.vin)) || null;

    // Snowmobiles: match the row to the catalog and fill in factory equipment. A configuration the
    // dealer saved in the form is kept as long as the file row doesn't contradict it.
    let fitment: ListingFitment | null = null;
    if (data.category === "snowmobile") {
      catalog ??= await getLiveCatalog();
      const saved = match ? asListingFitment(match.fitment) : null;
      if (saved && saved.source !== "upload" && rowFitsSaved(catalog, data, saved.answers.selection)) {
        fitment = saved;
        out.sledsMatched!++;
      } else {
        const auto = autoFitment(catalog, data);
        fitment = auto.fitment;
        if (auto.match.level === "exact") out.sledsMatched!++;
        else if (auto.match.level !== "not_covered") out.sledsToCheck!++;
      }
    }

    if (match) {
      seen.add(match.id);
      // Keep photos the dealer added in Roost when the file has none.
      const next = { ...toData(data), photos: data.photos.length ? data.photos : match.photos, fitment: fitment as Prisma.JsonValue };
      const changed = (Object.keys(next) as (keyof typeof next)[]).some((k) => stableJson(next[k]) !== stableJson(match[k]));
      if (!changed) {
        out.unchanged!++;
        continue;
      }
      await prisma.listing.update({
        where: { id: match.id },
        data: { ...next, fitment: fitment ? (fitment as object) : Prisma.DbNull, priceHistory: nextHistory(match.priceHistory, match.price, data.price), soldAt: data.status === "sold" ? match.soldAt ?? new Date() : null },
      });
      out.updated!++;
    } else {
      try {
        const created = await prisma.listing.create({
          data: { ...toData(data), ...(fitment ? { fitment: fitment as object } : {}), dealerId: dealer.id, priceHistory: [{ date: today(), price: data.price }], soldAt: data.status === "sold" ? new Date() : null },
        });
        seen.add(created.id);
        if (created.stockNumber) byStock.set(created.stockNumber.toLowerCase(), created);
        if (created.vin) byVin.set(created.vin, created);
        out.created!++;
      } catch (e) {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") out.skipped!.push({ row, reasons: [`Stock # ${data.stockNumber} appears twice in the file.`] });
        else throw e;
      }
    }
  }

  if (fd.get("markMissingSold") === "on") {
    const missing = existing.filter((l) => !seen.has(l.id) && (l.status === "active" || l.status === "pending"));
    if (missing.length) {
      await prisma.listing.updateMany({ where: { id: { in: missing.map((m) => m.id) } }, data: { status: "sold", soldAt: new Date() } });
      out.markedSold = missing.length;
    }
  }
  refreshPublic();
  if (pending) copyPhotosLater(dealer.id);
  return out;
}

// ── leads ────────────────────────────────────────────────

const LEAD_STATUSES = ["new", "contacted", "won", "lost"] as const;

export async function setLeadStatus(fd: FormData) {
  const dealer = await requireDealer();
  const status = LEAD_STATUSES.find((s) => s === String(fd.get("status")));
  if (status) await prisma.lead.updateMany({ where: { id: String(fd.get("id") ?? ""), dealerId: dealer.id }, data: { status } });
  const back = String(fd.get("back") ?? "");
  redirect(back.startsWith("/dealer/") ? back : "/dealer/leads");
}

// ── settings ─────────────────────────────────────────────

export interface SettingsState {
  ok?: string;
  error?: string;
}

const POSTAL = /^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z] ?\d[ABCEGHJ-NPRSTV-Z]\d$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function saveDealerProfile(_prev: SettingsState, fd: FormData): Promise<SettingsState> {
  const dealer = await requireDealer();
  const s = (k: string) => String(fd.get(k) ?? "").trim();
  const postal = s("postalCode").toUpperCase().replace(/\s+/g, "");
  if (!s("name")) return { error: "Dealership name is required." };
  if (!s("city")) return { error: "City is required." };
  if (!POSTAL.test(postal)) return { error: "Enter a Canadian postal code, e.g. T2P 1J9." };
  if (!CITIES.some((c) => c.name === s("nearestCity"))) return { error: "Choose the nearest city." };
  if (s("leadEmail") && !EMAIL.test(s("leadEmail"))) return { error: "Lead email doesn't look right." };
  if (s("website") && !/^https?:\/\/\S+$/i.test(s("website"))) return { error: "Website must start with https://" };
  if (s("publicEmail") && !EMAIL.test(s("publicEmail"))) return { error: "Public email doesn't look right." };
  if (s("logoUrl") && !/^https:\/\/\S+$/i.test(s("logoUrl"))) return { error: "Logo link must start with https://" };
  const hours = hoursFromForm((k) => (fd.get(k) === null ? null : String(fd.get(k))));
  if ("error" in hours) return { error: hours.error };
  await prisma.dealer.update({
    where: { id: dealer.id },
    data: {
      publicEmail: s("publicEmail").toLowerCase().slice(0, 200),
      logoUrl: s("logoUrl").slice(0, 500),
      hours: hours.hours,
      tradeIns: fd.get("tradeIns") === "on",
      name: s("name").slice(0, 120),
      phone: s("phone").slice(0, 40),
      website: s("website").slice(0, 200),
      street: s("street").slice(0, 200),
      city: s("city").slice(0, 80),
      province: s("province").slice(0, 2).toUpperCase(),
      postalCode: `${postal.slice(0, 3)} ${postal.slice(3)}`,
      nearestCity: s("nearestCity"),
      leadEmail: s("leadEmail").toLowerCase(),
      about: s("about").slice(0, 3000),
      financing: fd.get("financing") === "on",
      delivery: fd.get("delivery") === "on",
    },
  });
  refreshPublic();
  return { ok: "Saved." };
}

export async function changeDealerPassword(_prev: SettingsState, fd: FormData): Promise<SettingsState> {
  const dealer = await requireDealer();
  const current = String(fd.get("current") ?? "");
  const next = String(fd.get("next") ?? "");
  if (!(await verifyPassword(current, dealer.passwordHash))) return { error: "Your current password is wrong." };
  if (next.length < MIN_PASSWORD) return { error: `Use at least ${MIN_PASSWORD} characters.` };
  if (next !== String(fd.get("confirm") ?? "")) return { error: "The new passwords don't match." };
  const updated = await prisma.dealer.update({ where: { id: dealer.id }, data: { passwordHash: await hashPassword(next) } });
  // The old session is now invalid (it was signed with the old hash); start a fresh one.
  await startDealerSession(updated);
  return { ok: "Password changed." };
}

/** Used by the login page to skip the form when already signed in. */
export async function isDealerSignedIn() {
  return Boolean(await currentDealer());
}

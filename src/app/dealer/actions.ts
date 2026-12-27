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
  requireMember,
  startDealerSession,
  startStaffSession,
  tempPassword,
  verifyPassword,
} from "@/lib/dealer-auth";
import { ALIASES, parseListingInput, type ListingInput } from "@/lib/listing-input";
import { completeness } from "@/lib/listing-completeness";
import { duplicateWarnings, type DupCandidate } from "@/lib/listing-duplicates";
import { logEvent, logEvents } from "@/lib/listing-events";
import { dealerOps, isSearchable, opTarget, type ListingStatus } from "@/lib/listing-status";
import { autoFitment, rowFitsSaved } from "@/lib/fitment/auto-match";
import { asListingFitment, checkListingFitment, type ListingFitment } from "@/lib/fitment/listing-fitment";
import { getLiveCatalog } from "@/lib/fitment/store";
import { copyPendingPhotos, resolvePhotoMap, resolvePhotos } from "@/lib/photo-copy";
import { assignableRoles, canManage, type Role } from "@/lib/dealer-roles";
import { loginBlockedMessage } from "@/lib/dealer-status";
import { clientIp, limitReached, overLimit } from "@/lib/rate-limit";
import { audit } from "@/lib/audit";
import { csvFileProblem } from "@/lib/upload-check";
import { applyMapping, cleanMapping, missingSoldGuard, FEED_FIELDS } from "@/lib/inventory-feed";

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


export async function dealerLogin(_prev: { error?: string }, fd: FormData): Promise<{ error?: string }> {
  if (!dealerLoginEnabled()) return { error: "Dealer login isn't switched on yet." };
  const email = String(fd.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const password = String(fd.get("password") ?? "").slice(0, 200);
  // Failed attempts per account and per network, shared across all server instances. Successful
  // logins don't count, so a busy dealership on one connection never locks itself out.
  const ip = await clientIp();
  if ((await limitReached(`login:email:${email}`, 8, 900)) || (await limitReached(`login:ip:${ip}`, 30, 900))) {
    return { error: "Too many attempts. Wait 15 minutes, or reset your password." };
  }

  const dealer = await prisma.dealer.findUnique({ where: { email } });
  // Not the dealership's own login? Try staff accounts.
  const staff = dealer ? null : await prisma.dealerUser.findUnique({ where: { email }, include: { dealer: true } });
  const ok = await verifyPassword(password, dealer ? dealer.passwordHash : (staff?.passwordHash ?? null));
  if ((!dealer && !staff) || !ok) {
    await overLimit(`login:email:${email}`, 8, 900);
    await overLimit(`login:ip:${ip}`, 30, 900);
    await new Promise((r) => setTimeout(r, 600));
    return { error: "Email or password is wrong." };
  }
  // Right password: now say why they can't come in, if they can't.
  const d = dealer ?? staff!.dealer;
  const blocked = loginBlockedMessage(d.status) ?? (!d.active ? "This dealership's account is switched off. Contact Roost." : null);
  if (blocked) return { error: blocked };
  if (staff && !staff.active) return { error: "Your login is paused. Ask your dealership's owner or manager." };

  if (dealer) {
    await prisma.dealer.update({ where: { id: dealer.id }, data: { lastLoginAt: new Date(), lastSeenAt: new Date() } });
    await startDealerSession(dealer);
  } else {
    await prisma.dealerUser.update({ where: { id: staff!.id }, data: { lastLoginAt: new Date() } });
    await prisma.dealer.update({ where: { id: staff!.dealerId }, data: { lastSeenAt: new Date() } });
    await startStaffSession(staff!);
  }
  // Back to the portal page they were trying to open (only ever a portal path).
  const next = String(fd.get("next") ?? "");
  redirect(/^\/dealer(\/[\w\-/]*)?$/.test(next) && !/^\/dealer\/(login|forgot|reset|invite)/.test(next) ? next : "/dealer");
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
    salePrice: d.salePrice,
    priceType: d.priceType,
    usage: d.usage,
    colour: d.colour,
    vin: d.vin,
    stockNumber: d.stockNumber,
    grade: d.grade,
    owners: d.owners,
    serviceRecords: d.serviceRecords,
    serviceNotes: d.serviceNotes,
    titleStatus: d.titleStatus,
    features: d.features,
    accessories: d.accessories,
    modifications: d.modifications,
    specs: d.specs,
    location: d.location,
    description: d.description,
    photos: d.photos,
    financing: d.financing,
    delivery: d.delivery,
    tradeIns: d.tradeIns,
  };
}

/** Price history gets a new point whenever the price changes. */
function nextHistory(old: Prisma.JsonValue, oldPrice: number, newPrice: number): PricePoint[] {
  const h = (Array.isArray(old) ? (old as PricePoint[]) : []).slice();
  if (!h.length) h.push({ date: today(), price: oldPrice });
  if (newPrice !== oldPrice) h.push({ date: today(), price: newPrice });
  return h.slice(-20);
}

const isVerified = (d: { verification: string }) => d.verification === "verified";

/** Status-change fields: sold date, and "days on market" restarting when a unit goes (back) on sale. */
function statusData(from: ListingStatus, to: ListingStatus) {
  return {
    status: to,
    soldAt: to === "sold" ? new Date() : null,
    ...(to === "published" && !isSearchable(from) ? { listedAt: new Date() } : {}),
    ...(to === "pending_review" || to === "published" ? { rejectionReason: "" } : {}),
  };
}

/**
 * Saves the add/edit form. The submit button says what to do:
 * - "draft": save without publishing (new units start here);
 * - "publish": save, then publish (verified dealers) or send to Roost for review (everyone else);
 * - "save": save changes and keep the current status.
 * Publishing, or saving a unit that's already public, needs every required field (see completeness).
 */
export async function saveListing(_prev: ListingFormState, fd: FormData): Promise<ListingFormState> {
  const { dealer } = await requireMember("edit_listings");
  const id = String(fd.get("id") ?? "");
  const intent = String(fd.get("intent") ?? "save");
  const existing = id ? await prisma.listing.findFirst({ where: { id, dealerId: dealer.id } }) : null;
  if (id && !existing) return { errors: ["That listing wasn't found in your inventory."] };

  const parsed = parseListingInput(formRecord(fd), { draft: intent === "draft" || (!!existing && !isSearchable(existing.status) && intent !== "publish") });
  // Snowmobiles listed with the fitment picker: check the configuration against the live catalog.
  const sled = parsed.data?.category === "snowmobile" || String(fd.get("category")) === "snowmobile";
  const fit = sled ? checkListingFitment(await getLiveCatalog(), String(fd.get("fitment") ?? "")) : { fitment: null, errors: [] };
  const { data } = parsed;
  const errors = [...parsed.errors, ...fit.errors];
  if (!data || errors.length) return { errors };

  const from: ListingStatus = existing?.status ?? "draft";
  const to: ListingStatus = intent === "publish" ? opTarget("publish", isVerified(dealer)) : existing ? from : "draft";
  if (isSearchable(to) || to === "pending_review") {
    const c = completeness({ ...data, specs: data.specs });
    if (!c.canPublish) {
      return { errors: [`${isSearchable(from) ? "A unit buyers can see" : "To publish, a unit"} needs: ${c.missing.join(", ").toLowerCase()}.`, ...(intent === "publish" && !existing ? ["Or save it as a draft and finish it later."] : [])] };
    }
  }

  const resolved = await resolvePhotos(dealer.id, data.photos);
  data.photos = resolved.photos;
  // Which of the dealer's locations it's at (only when the form offers the choice).
  let locationData: { locationId?: string | null } = {};
  if (fd.has("locationId")) {
    const loc = String(fd.get("locationId") ?? "") ? await prisma.dealerLocation.findFirst({ where: { id: String(fd.get("locationId")), dealerId: dealer.id } }) : null;
    locationData = { locationId: loc?.id ?? null };
    if (loc && !data.location) data.location = `${loc.name}, ${loc.city}, ${loc.province}`;
  }

  let savedId: string;
  try {
    if (existing) {
      await prisma.listing.update({
        where: { id: existing.id },
        data: {
          ...toData(data),
          ...locationData,
          fitment: fit.fitment ? (fit.fitment as object) : Prisma.DbNull,
          priceHistory: nextHistory(existing.priceHistory, existing.salePrice ?? existing.price, data.salePrice ?? data.price),
          ...(to !== from ? statusData(from, to) : {}),
        },
      });
      savedId = existing.id;
    } else {
      const created = await prisma.listing.create({
        data: {
          ...toData(data),
          ...locationData,
          ...(fit.fitment ? { fitment: fit.fitment as object } : {}),
          dealerId: dealer.id,
          status: to,
          priceHistory: [{ date: today(), price: data.salePrice ?? data.price }],
        },
      });
      savedId = created.id;
    }
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { errors: [`Stock # ${data.stockNumber} is already used by another unit in your inventory.`] };
    throw e;
  }
  await logEvent(savedId, "dealer", existing ? (to !== from ? (to === "pending_review" ? "submitted" : "published") : "edited") : "created", existing ? from : "", to);
  refreshPublic();
  if (resolved.pending) copyPhotosLater(dealer.id);
  redirect(`/dealer/inventory/${savedId}?saved=${to === from && existing ? "1" : to}`);
}

/** One-click status changes from the inventory list or the edit page, plus delete and "publish all ready drafts". */
export async function quickListing(fd: FormData) {
  const { dealer, email: actor } = await requireMember("edit_listings");
  const id = String(fd.get("id") ?? "");
  const op = String(fd.get("op") ?? "");
  const back = String(fd.get("back") ?? "");
  const goBack = (extra = "") => {
    const url = back.startsWith("/dealer/") ? back : "/dealer/inventory";
    redirect(extra ? `${url}${url.includes("?") ? "&" : "?"}${extra}` : url);
  };

  if (op === "publishDrafts") {
    const drafts = await prisma.listing.findMany({ where: { dealerId: dealer.id, status: "draft" } });
    const ready = drafts.filter((l) => completeness(l).canPublish);
    const to = opTarget("publish", isVerified(dealer));
    if (ready.length) {
      await prisma.listing.updateMany({ where: { id: { in: ready.map((l) => l.id) }, status: "draft" }, data: { status: to, listedAt: new Date(), rejectionReason: "" } });
      await logEvents(ready.map((l) => ({ listingId: l.id, actor: "dealer" as const, action: to === "published" ? "published" : "submitted", fromStatus: "draft", toStatus: to })));
      refreshPublic();
    }
    goBack(`bulk=${ready.length}&to=${to}`);
  }

  const listing = await prisma.listing.findFirst({ where: { id, dealerId: dealer.id } });
  if (!listing) redirect("/dealer/inventory");
  if (op === "delete") {
    await prisma.listing.delete({ where: { id } });
    await audit(actor, "listing.delete", { type: "listing", id, dealerId: dealer.id, details: { title: `${listing.year} ${listing.make} ${listing.model}`, stock: listing.stockNumber } });
    refreshPublic();
    redirect("/dealer/inventory?deleted=1");
  }
  const dop = dealerOps(listing.status).find((o) => o === op);
  if (!dop) goBack();
  const to = opTarget(dop!, isVerified(dealer));
  if ((isSearchable(to) || to === "pending_review") && !completeness(listing).canPublish) goBack(`incomplete=${listing.id}`);
  await prisma.listing.update({ where: { id }, data: statusData(listing.status, to) });
  await logEvent(id, "dealer", dop === "publish" ? (to === "pending_review" ? "submitted" : "published") : "status", listing.status, to);
  refreshPublic();
  goBack(dop === "publish" ? `done=${to}` : "");
}

// ── CSV import ───────────────────────────────────────────

export interface ImportRow {
  row: number;
  title: string;
  stock: string;
  price: number;
  /** new = added as a draft; update = changes an existing unit (status kept); skip = has errors. */
  action: "new" | "update" | "unchanged" | "skip";
  errors: string[];
  warnings: string[];
  /** For new rows: whether the draft has everything needed to publish. */
  ready?: boolean;
}

export interface ImportState {
  /** "preview": nothing saved yet. "done": imported. */
  stage?: "preview" | "done";
  rows?: ImportRow[];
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
  /** Units the "complete inventory" option would mark sold (preview) or did (done). */
  missing?: number;
  /** Why "mark missing sold" was refused (the file looked incomplete); nothing was marked sold. */
  missingRefused?: string;
  /** Columns a chosen template expects that the file doesn't have. */
  templateMissing?: string[];
  error?: string;
}


const MAX_ROWS = 2000;

/** JSON with sorted keys: Postgres stores JSON with its own key order, so plain stringify can't compare. */
const stableJson = (v: unknown): string =>
  Array.isArray(v) ? `[${v.map(stableJson).join(",")}]` : v && typeof v === "object" ? `{${Object.keys(v).sort().filter((k) => (v as Record<string, unknown>)[k] !== undefined).map((k) => `${JSON.stringify(k)}:${stableJson((v as Record<string, unknown>)[k])}`).join(",")}}` : JSON.stringify(v ?? null);

/**
 * CSV inventory upload, in two steps with the same file: "preview" checks every row and saves
 * nothing; "import" saves. New units always arrive as drafts (never published automatically).
 * Units already on Roost (matched by Stock # or VIN) are updated in place and keep their status,
 * so a nightly price update doesn't take live units down.
 */
export async function importInventory(_prev: ImportState, fd: FormData): Promise<ImportState> {
  const m = await requireMember("edit_listings");
  const commit = fd.get("intent") === "import";
  const file = fd.get("file");
  const fileName = file instanceof File ? file.name.slice(0, 200) : "";
  const templateId = String(fd.get("templateId") ?? "") || null;
  let out: ImportState;
  try {
    out = await runImport(m.dealer, fd, commit, file, templateId);
  } catch (e) {
    console.error("[import] failed", e);
    out = { error: "Something went wrong part-way through the import. Units already saved stay saved; nothing was marked sold or removed. Check Inventory, then try again." };
  }
  // Every import (not checks) is logged, including ones that failed.
  if (commit) {
    const rowErrors = (out.skipped ?? []).map((x) => ({ row: x.row, messages: x.reasons }));
    const rowWarnings = (out.rows ?? []).filter((x) => x.warnings.length).map((x) => ({ row: x.row, messages: x.warnings }));
    const saved = (out.created ?? 0) + (out.updated ?? 0) + (out.markedSold ?? 0);
    await prisma.importLog
      .create({
        data: {
          dealerId: m.dealer.id,
          actor: m.email,
          fileName,
          templateId: templateId && out.stage ? templateId : null,
          status: out.error ? (saved ? "partial" : "failed") : rowErrors.length ? "partial" : "success",
          received: out.rows?.length ?? 0,
          created: out.created ?? 0,
          updated: out.updated ?? 0,
          unchanged: out.unchanged ?? 0,
          markedSold: out.markedSold ?? 0,
          skipped: rowErrors.length,
          errors: rowErrors.slice(0, 500),
          warnings: rowWarnings.slice(0, 500),
          note: [out.error, out.missingRefused].filter(Boolean).join(" ").slice(0, 1000),
        },
      })
      .catch((e) => console.error("[import] log failed", e));
    revalidatePath("/dealer/upload");
  }
  return out;
}

async function runImport(dealer: { id: string; verifiedAt: Date | null }, fd: FormData, commit: boolean, file: FormDataEntryValue | null, templateId: string | null): Promise<ImportState> {
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a CSV file to upload." };
  if (file.size > 4_000_000) return { error: "That file is over 4 MB. Split it into smaller files." };
  const problem = csvFileProblem(file.name, new Uint8Array(await file.slice(0, 4096).arrayBuffer()));
  if (problem) return { error: problem };
  const text = await file.text();
  let { headers, records } = csvRecords(text);
  let templateMissing: string[] | undefined;
  if (templateId) {
    const t = await prisma.importTemplate.findFirst({ where: { id: templateId, dealerId: dealer.id } });
    if (!t) return { error: "That column template wasn't found. Pick another or choose \"No template\"." };
    const mapped = applyMapping(headers, records, cleanMapping((t.mapping ?? {}) as Record<string, unknown>));
    ({ headers, records } = mapped);
    if (mapped.missing.length) templateMissing = mapped.missing;
  }
  if (!records.length) return { error: "No rows found. The first row should be column names (download the template to see them)." };
  if (records.length > MAX_ROWS) return { error: `That's ${records.length} rows; the limit is ${MAX_ROWS} per upload.` };
  if (!headers.some((h) => ["stocknumber", "stock", "stockno", "stocknum", "unitnumber", "vin", "serial", "serialnumber"].includes(h))) {
    return { error: "Add a Stock # or VIN column so re-uploads update units instead of duplicating them." };
  }

  const existing = await prisma.listing.findMany({ where: { dealerId: dealer.id } });
  const byStock = new Map(existing.filter((l) => l.stockNumber).map((l) => [l.stockNumber!.toLowerCase(), l]));
  const byVin = new Map(existing.filter((l) => l.vin).map((l) => [l.vin!, l]));

  // Parse every row first (drafts may leave the price blank), so photo links and VINs can be looked up in one go.
  const parsed = records.map((rec) => parseListingInput(rec, { draft: true }));
  const fileVins = [...new Set(parsed.flatMap((p) => (p.data?.vin ? [p.data.vin] : [])))];
  const otherVins = fileVins.length
    ? await prisma.listing.findMany({ where: { vin: { in: fileVins }, dealerId: { not: dealer.id }, status: { notIn: ["archived"] } }, select: { id: true, dealerId: true, year: true, make: true, model: true, trim: true, price: true, usage: true, vin: true, stockNumber: true, status: true } })
    : [];
  const others: DupCandidate[] = [...existing, ...otherVins];

  const out: ImportState = { stage: commit ? "done" : "preview", rows: [], created: 0, updated: 0, unchanged: 0, markedSold: 0, skipped: [], sledsMatched: 0, sledsToCheck: 0, templateMissing };
  let catalog: Awaited<ReturnType<typeof getLiveCatalog>> | undefined;
  const seen = new Set<string>();
  const fileStocks = new Map<string, number>();
  const fileVinRows = new Map<string, number>();
  const history: Parameters<typeof logEvents>[0] = [];

  const photos = commit ? await resolvePhotoMap(dealer.id, parsed.flatMap((p) => p.data?.photos ?? [])) : null;
  out.photosQueued = photos?.pending ?? 0;

  for (const [i, { data, errors }] of parsed.entries()) {
    const row = i + 2; // header is row 1
    const rec = records[i];
    const label = data ? `${data.year} ${data.make} ${data.model}${data.trim ? ` ${data.trim}` : ""}` : [rec.year, rec.make, rec.model].filter(Boolean).join(" ") || "—";
    const info: ImportRow = { row, title: label, stock: data?.stockNumber ?? "", price: data?.salePrice ?? data?.price ?? 0, action: "skip", errors: [...errors], warnings: [] };
    out.rows!.push(info);
    if (data && !data.stockNumber && !data.vin) info.errors.push("Needs a Stock # or VIN.");
    // The same unit twice in one file: only the first row counts.
    const sKey = data?.stockNumber?.toLowerCase();
    if (sKey && fileStocks.has(sKey)) info.errors.push(`Stock # ${data!.stockNumber} is also on row ${fileStocks.get(sKey)}.`);
    if (data?.vin && fileVinRows.has(data.vin)) info.warnings.push(`Same VIN as row ${fileVinRows.get(data.vin)}.`);
    if (!data || info.errors.length) {
      out.skipped!.push({ row, reasons: info.errors });
      continue;
    }
    if (sKey) fileStocks.set(sKey, row);
    if (data.vin) fileVinRows.set(data.vin, row);
    if (photos) data.photos = data.photos.map((u) => photos.map.get(u) ?? u);
    const match = (data.stockNumber && byStock.get(data.stockNumber.toLowerCase())) || (data.vin && byVin.get(data.vin)) || null;

    info.warnings.push(
      ...duplicateWarnings({ id: match?.id, dealerId: dealer.id, ...data, status: match?.status ?? "draft" }, others)
        // Matching an existing unit by stock # or VIN is the update path, not a duplicate.
        .filter((w) => !(match && w.otherId === match.id))
        .map((w) => w.message),
    );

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
      // Blank or missing columns never wipe what the dealer already has (many exports leave out
      // hours, trim or descriptions): a field only changes when the file gives it a value.
      const given = (field: string) => (ALIASES[field] ?? []).some((k) => (rec[k] ?? "").trim() !== "");
      const fresh = toData(data);
      const merged = Object.fromEntries(
        Object.entries(fresh).map(([k, v]) => [k, k in ALIASES && !given(k) ? match[k as keyof typeof match] : v]),
      ) as typeof fresh;
      // The catalog model follows make/model; keep the old one only when those didn't change.
      merged.modelSlug = fresh.modelSlug || (fresh.make === match.make && fresh.model === match.model ? match.modelSlug : fresh.modelSlug);
      const next = {
        ...merged,
        price: data.price || match.price,
        specs: { ...(match.specs && typeof match.specs === "object" && !Array.isArray(match.specs) ? (match.specs as object) : {}), ...data.specs },
        fitment: fitment as Prisma.JsonValue,
      };
      const sold = data.markSold && match.status !== "sold";
      const changed = sold || (Object.keys(next) as (keyof typeof next)[]).some((k) => stableJson(next[k]) !== stableJson(match[k]));
      info.action = changed ? "update" : "unchanged";
      if (isSearchable(match.status) && !completeness({ ...next, specs: data.specs }).canPublish) {
        info.warnings.push(`This unit is live, but the file leaves it without: ${completeness({ ...next, specs: data.specs }).missing.join(", ").toLowerCase()}. It stays live; fix it in Roost.`);
      }
      if (!changed) {
        out.unchanged!++;
        continue;
      }
      out.updated!++;
      if (!commit) continue;
      await prisma.listing.update({
        where: { id: match.id },
        data: {
          ...next,
          fitment: fitment ? (fitment as object) : Prisma.DbNull,
          priceHistory: nextHistory(match.priceHistory, match.salePrice ?? match.price, data.salePrice ?? next.price),
          ...(sold ? statusData(match.status, "sold") : {}),
        },
      });
      history.push({ listingId: match.id, actor: "import", action: sold ? "status" : "edited", fromStatus: match.status, toStatus: sold ? "sold" : match.status, note: "Spreadsheet upload" });
    } else {
      info.action = "new";
      info.ready = completeness({ ...data, specs: data.specs }).canPublish;
      out.created!++;
      if (!commit) continue;
      try {
        const created = await prisma.listing.create({
          data: { ...toData(data), ...(fitment ? { fitment: fitment as object } : {}), dealerId: dealer.id, status: "draft", priceHistory: data.price ? [{ date: today(), price: data.salePrice ?? data.price }] : [] },
        });
        seen.add(created.id);
        if (created.stockNumber) byStock.set(created.stockNumber.toLowerCase(), created);
        if (created.vin) byVin.set(created.vin, created);
        history.push({ listingId: created.id, actor: "import", action: "created", toStatus: "draft", note: "Spreadsheet upload" });
      } catch (e) {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
          out.created!--;
          info.action = "skip";
          info.errors.push(`Stock # ${data.stockNumber} is already used.`);
          out.skipped!.push({ row, reasons: info.errors });
        } else throw e;
      }
    }
  }

  if (fd.get("markMissingSold") === "on") {
    const missing = existing.filter((l) => !seen.has(l.id) && isSearchable(l.status));
    out.missing = missing.length;
    // Never take inventory down on the strength of a bad or partial file.
    const guard = missingSoldGuard({ received: records.length, rowErrors: out.skipped!.length, live: existing.filter((l) => isSearchable(l.status)).length, missing: missing.length });
    if (!guard.ok) {
      out.missingRefused = guard.reason;
      out.missing = 0;
    } else if (commit && missing.length) {
      await prisma.listing.updateMany({ where: { id: { in: missing.map((m) => m.id) } }, data: { status: "sold", soldAt: new Date() } });
      history.push(...missing.map((m) => ({ listingId: m.id, actor: "import" as const, action: "status", fromStatus: m.status, toStatus: "sold", note: "Not in the uploaded file" })));
      out.markedSold = missing.length;
    }
  }
  if (!commit) return out;
  await logEvents(history);
  refreshPublic();
  if (photos?.pending) copyPhotosLater(dealer.id);
  return out;
}

/** Saves a named column template: which of the dealer's column names means which Roost field. */
export async function saveImportTemplate(_prev: SettingsState, fd: FormData): Promise<SettingsState> {
  const { dealer } = await requireMember("edit_listings");
  const name = String(fd.get("name") ?? "").trim().slice(0, 60);
  if (!name) return { error: "Give the template a name, e.g. the system you export from." };
  const mapping = cleanMapping(Object.fromEntries(FEED_FIELDS.map((f) => [f.key, String(fd.get(`map_${f.key}`) ?? "")])));
  if (!Object.keys(mapping).length) return { error: "Fill in at least one of your column names." };
  const count = await prisma.importTemplate.count({ where: { dealerId: dealer.id } });
  const exists = await prisma.importTemplate.findUnique({ where: { dealerId_name: { dealerId: dealer.id, name } } });
  if (!exists && count >= 10) return { error: "You can keep up to 10 templates. Delete one first." };
  await prisma.importTemplate.upsert({ where: { dealerId_name: { dealerId: dealer.id, name } }, create: { dealerId: dealer.id, name, mapping }, update: { mapping } });
  revalidatePath("/dealer/upload");
  return { ok: exists ? `Updated "${name}".` : `Saved "${name}". Pick it when you upload.` };
}

export async function deleteImportTemplate(fd: FormData) {
  const { dealer } = await requireMember("edit_listings");
  await prisma.importTemplate.deleteMany({ where: { id: String(fd.get("id") ?? ""), dealerId: dealer.id } });
  revalidatePath("/dealer/upload");
}

// ── leads ────────────────────────────────────────────────

const LEAD_STATUSES = ["new", "contacted", "in_progress", "sold", "closed", "spam"] as const;

/** Lead status and private notes. Only ever touches the signed-in dealer's own leads. */
export async function setLeadStatus(fd: FormData) {
  const { dealer } = await requireMember("manage_leads");
  const id = String(fd.get("id") ?? "");
  const status = LEAD_STATUSES.find((s) => s === String(fd.get("status")));
  const notes = fd.get("notes");
  await prisma.lead.updateMany({
    where: { id, dealerId: dealer.id },
    data: { ...(status ? { status } : {}), ...(notes !== null ? { notes: String(notes).slice(0, 5000) } : {}) },
  });
  // First time it leaves "new" (spam doesn't count) is when the dealer responded.
  if (status && status !== "new" && status !== "spam") {
    await prisma.lead.updateMany({ where: { id, dealerId: dealer.id, respondedAt: null }, data: { respondedAt: new Date() } });
  }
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
  const { dealer } = await requireMember("business");
  const s = (k: string) => String(fd.get(k) ?? "").trim();
  const postal = s("postalCode").toUpperCase().replace(/\s+/g, "");
  if (!s("name")) return { error: "Dealership name is required." };
  if (!s("city")) return { error: "City is required." };
  if (!POSTAL.test(postal)) return { error: "Enter a Canadian postal code, e.g. T2P 1J9." };
  if (!CITIES.some((c) => c.name === s("nearestCity"))) return { error: "Choose the nearest city." };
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
      name: s("name").slice(0, 120),
      phone: s("phone").slice(0, 40),
      website: s("website").slice(0, 200),
      street: s("street").slice(0, 200),
      city: s("city").slice(0, 80),
      province: s("province").slice(0, 2).toUpperCase(),
      postalCode: `${postal.slice(0, 3)} ${postal.slice(3)}`,
      nearestCity: s("nearestCity"),
      about: s("about").slice(0, 3000),
    },
  });
  refreshPublic();
  return { ok: "Saved." };
}

/** Changes the signed-in person's own password (the owner login, or a staff account). */
export async function changeDealerPassword(_prev: SettingsState, fd: FormData): Promise<SettingsState> {
  const m = await requireMember();
  const current = String(fd.get("current") ?? "");
  const next = String(fd.get("next") ?? "");
  if (!(await verifyPassword(current, m.user ? m.user.passwordHash : m.dealer.passwordHash))) return { error: "Your current password is wrong." };
  if (next.length < MIN_PASSWORD) return { error: `Use at least ${MIN_PASSWORD} characters.` };
  if (next !== String(fd.get("confirm") ?? "")) return { error: "The new passwords don't match." };
  // The old session is now invalid (it was signed with the old hash); start a fresh one.
  if (m.user) await startStaffSession(await prisma.dealerUser.update({ where: { id: m.user.id }, data: { passwordHash: await hashPassword(next) } }));
  else await startDealerSession(await prisma.dealer.update({ where: { id: m.dealer.id }, data: { passwordHash: await hashPassword(next) } }));
  return { ok: "Password changed." };
}

/** Lead email recipients and defaults for new listings (owners and managers). */
export async function saveDealerPreferences(_prev: SettingsState, fd: FormData): Promise<SettingsState> {
  const { dealer } = await requireMember("preferences");
  const leadEmail = String(fd.get("leadEmail") ?? "").trim().toLowerCase();
  const cc = [...new Set(String(fd.get("leadCc") ?? "").split(/[\s,;]+/).map((e) => e.trim().toLowerCase()).filter(Boolean))];
  if (leadEmail && !EMAIL.test(leadEmail)) return { error: "Lead email doesn't look right." };
  const bad = cc.find((e) => !EMAIL.test(e));
  if (bad) return { error: `"${bad}" doesn't look like an email address.` };
  if (cc.length > 5) return { error: "Add up to 5 extra recipients." };
  const priceType = fd.get("defaultPriceType") === "fixed" ? "fixed" : "negotiable";
  await prisma.dealer.update({
    where: { id: dealer.id },
    data: {
      leadEmail,
      leadCc: cc.filter((e) => e !== (leadEmail || dealer.email)),
      defaultPriceType: priceType,
      financing: fd.get("financing") === "on",
      delivery: fd.get("delivery") === "on",
      tradeIns: fd.get("tradeIns") === "on",
    },
  });
  refreshPublic();
  return { ok: "Saved." };
}

// ── locations (owner) ────────────────────────────────────

export async function addLocation(_prev: SettingsState, fd: FormData): Promise<SettingsState> {
  const { dealer } = await requireMember("business");
  const s = (k: string) => String(fd.get(k) ?? "").trim();
  if (!s("name") || !s("city")) return { error: "Give the location a name and city." };
  const province = s("province").toUpperCase();
  if (!/^[A-Z]{2}$/.test(province)) return { error: "Pick a province." };
  const postal = s("postalCode").toUpperCase().replace(/\s+/g, "");
  if (postal && !POSTAL.test(postal)) return { error: "Enter a Canadian postal code, e.g. T2P 1J9." };
  if ((await prisma.dealerLocation.count({ where: { dealerId: dealer.id } })) >= 20) return { error: "You can add up to 20 locations." };
  await prisma.dealerLocation.create({
    data: { dealerId: dealer.id, name: s("name").slice(0, 80), street: s("street").slice(0, 200), city: s("city").slice(0, 80), province, postalCode: postal ? `${postal.slice(0, 3)} ${postal.slice(3)}` : "", phone: s("phone").slice(0, 40) },
  });
  revalidatePath("/dealer/settings");
  return { ok: "Location added." };
}

export async function removeLocation(fd: FormData) {
  const { dealer } = await requireMember("business");
  // Listings at this location fall back to the main address (onDelete: SetNull).
  await prisma.dealerLocation.deleteMany({ where: { id: String(fd.get("id") ?? ""), dealerId: dealer.id } });
  refreshPublic();
  redirect("/dealer/settings?removed=1#locations");
}

// ── team (owners and managers) ───────────────────────────

export interface TeamState {
  ok?: string;
  error?: string;
  /** Shown once, so the owner/manager can pass it on. Never stored in plain text. */
  tempPassword?: string;
  forEmail?: string;
}

const isRole = (r: string): r is Role => ["manager", "salesperson", "inventory", "read_only"].includes(r);

export async function addStaff(_prev: TeamState, fd: FormData): Promise<TeamState> {
  const m = await requireMember("manage_staff");
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const name = String(fd.get("name") ?? "").trim().slice(0, 80);
  const role = String(fd.get("role") ?? "");
  if (!EMAIL.test(email)) return { error: "Enter their work email." };
  if (!isRole(role) || !assignableRoles(m.role).includes(role)) return { error: "You can't give that role." };
  if ((await prisma.dealer.findUnique({ where: { email } })) || (await prisma.dealerUser.findUnique({ where: { email } }))) {
    return { error: "That email already has a Roost dealer login." };
  }
  if ((await prisma.dealerUser.count({ where: { dealerId: m.dealer.id } })) >= 50) return { error: "Up to 50 staff accounts per dealership." };
  const pw = tempPassword();
  const u = await prisma.dealerUser.create({ data: { dealerId: m.dealer.id, email, name, role, passwordHash: await hashPassword(pw) } });
  await audit(m.email, "staff.add", { type: "staff", id: u.id, dealerId: m.dealer.id, details: { email, role } });
  revalidatePath("/dealer/team");
  return { ok: `Added ${email}.`, tempPassword: pw, forEmail: email };
}

/** Change role, pause/unpause, reset password, or remove a staff account. */
export async function updateStaff(_prev: TeamState, fd: FormData): Promise<TeamState> {
  const m = await requireMember("manage_staff");
  const id = String(fd.get("id") ?? "");
  const op = String(fd.get("op") ?? "");
  const target = await prisma.dealerUser.findFirst({ where: { id, dealerId: m.dealer.id } });
  if (!target) return { error: "That person isn't on your team." };
  if (m.user?.id === target.id) return { error: "You can't change your own access. Ask the owner." };
  if (!canManage(m.role, target.role)) return { error: "Only the owner can change a manager." };
  if (op === "role") {
    const role = String(fd.get("role") ?? "");
    if (!isRole(role) || !assignableRoles(m.role).includes(role)) return { error: "You can't give that role." };
    await prisma.dealerUser.update({ where: { id }, data: { role } });
  } else if (op === "pause" || op === "unpause") {
    await prisma.dealerUser.update({ where: { id }, data: { active: op === "unpause" } });
  } else if (op === "reset") {
    const pw = tempPassword();
    await prisma.dealerUser.update({ where: { id }, data: { passwordHash: await hashPassword(pw) } });
    await audit(m.email, "staff.reset", { type: "staff", id, dealerId: m.dealer.id, details: { email: target.email } });
    revalidatePath("/dealer/team");
    return { ok: "Password reset. Their old password and sessions stop working.", tempPassword: pw, forEmail: target.email };
  } else if (op === "remove") {
    await prisma.dealerUser.delete({ where: { id } });
  } else return { error: "Unknown change." };
  await audit(m.email, `staff.${op}`, { type: "staff", id, dealerId: m.dealer.id, details: { email: target.email, role: op === "role" ? String(fd.get("role")) : undefined } });
  revalidatePath("/dealer/team");
  return { ok: "Saved." };
}

/** Used by the login page to skip the form when already signed in. */
export async function isDealerSignedIn() {
  return Boolean(await currentDealer());
}


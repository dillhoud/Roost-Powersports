import "server-only";
import { cache } from "react";
import type { Dealer, Listing as DbListing } from "@prisma/client";
import { getModel, type Category, type VehicleModel } from "@/data/catalog";
import { hasDb, prisma } from "./db";
import { asListingFitment } from "./fitment/listing-fitment";
import { PUBLIC_PAGE, isSearchable } from "./listing-status";
import { dealerCity } from "./listings";
export { dealerCity };
import { asSpecs } from "./vehicle-specs";
import { completeness } from "./listing-completeness";
import { latestPerListing, marketPosition, type Observation } from "./price-intel";
import { recentObservations } from "./price-observe";
import { liveWhere, type PlacementId } from "./featured-rules";
import {
  CITIES,
  CURRENT_YEAR,
  sampleListings,
  usageUnit,
  type City,
  type ConditionGrade,
  type Listing,
} from "./listings";

const DAY = 86_400_000;

export type PricePoint = { date: string; price: number };

/** A stand-in model for units that aren't in the research catalog, so every page can render them. */
function placeholderModel(category: Category, make: string, model: string): VehicleModel {
  return {
    slug: "",
    category,
    make,
    model,
    segment: "",
    years: [CURRENT_YEAR - 30, CURRENT_YEAR + 1],
    msrp: 0,
    engine: "",
    useCases: [],
    depreciation: 0.1,
    summary: "",
    pros: [],
    cons: [],
  };
}

type Row = DbListing & { dealer: Dealer; placements?: { placement: string }[] };

/** Include this to know which placements a listing is featured in right now. */
export const livePlacements = (now = new Date()) => ({ where: liveWhere(now), select: { placement: true } });

export function toListing(r: Row, now = Date.now()): Listing {
  const catalog = r.modelSlug ? getModel(r.modelSlug) : undefined;
  const category = (catalog?.category ?? r.category) as Category;
  const model = catalog ?? placeholderModel(category, r.make, r.model);
  const condition = r.condition === "new" ? "new" : "used";
  // On sale: buyers pay the sale price, so that's what's rated and searched.
  const price = r.salePrice ?? r.price;
  const daysOnMarket = Math.max(0, Math.floor((now - r.listedAt.getTime()) / DAY));
  const points = (Array.isArray(r.priceHistory) ? (r.priceHistory as PricePoint[]) : []).filter((p) => p && typeof p.price === "number");
  const history = points.length
    ? points.map((p) => ({ daysAgo: Math.max(0, Math.floor((now - new Date(p.date).getTime()) / DAY)), price: p.price }))
    : [{ daysAgo: daysOnMarket, price }];
  const highest = Math.max(price, ...history.map((h) => h.price));
  const done = completeness(r);

  return {
    id: r.id,
    modelSlug: catalog?.slug ?? "",
    model,
    year: r.year,
    condition,
    price,
    // Set from comparable listings by withMarket(); until then, no market position.
    marketValue: price,
    deal: null,
    savings: 0,
    usage: r.usage,
    usageUnit: usageUnit(category),
    city: dealerCity(r.dealer),
    seller: r.dealer.name,
    postalCode: r.dealer.postalCode,
    daysOnMarket,
    priceDrop: Math.max(0, highest - price),
    color: r.colour,
    features: r.features,
    titleStatus: r.titleStatus === "Rebuilt" ? "Rebuilt" : "Clean",
    trim: r.trim,
    vin: r.vin ?? undefined,
    priceType: r.priceType === "fixed" ? "fixed" : "negotiable",
    grade: (condition === "new" ? "New" : r.grade) as ConditionGrade,
    owners: condition === "new" ? 0 : r.owners,
    serviceRecords: (["full", "partial", "none"].includes(r.serviceRecords) ? r.serviceRecords : "none") as Listing["serviceRecords"],
    financing: r.financing ?? r.dealer.financing,
    delivery: r.delivery ?? r.dealer.delivery,
    status: r.status,
    listedAt: r.listedAt.toISOString().slice(0, 10),
    listedAtTs: r.listedAt.getTime(),
    updatedAt: r.updatedAt.toISOString().slice(0, 10),
    history,
    photos: r.photos,
    description: r.description,
    real: true,
    dealerId: r.dealerId,
    dealerSlug: r.dealer.slug,
    dealerPhone: r.dealer.phone,
    stockNumber: r.stockNumber ?? undefined,
    views: r.views,
    fitment: asListingFitment(r.fitment) ?? undefined,
    // Placements only count while the unit is actually for sale.
    featuredIn: isSearchable(r.status) && !r.hidden && r.placements?.length ? [...new Set(r.placements.map((p) => p.placement as PlacementId))] : undefined,
    featured: (isSearchable(r.status) && !r.hidden && r.placements?.some((p) => p.placement === "category")) || undefined,
    dealerVerified: r.dealer.verification === "verified" || undefined,
    tradeIns: (r.tradeIns ?? r.dealer.tradeIns) || undefined,
    demo: r.condition === "demo" || undefined,
    wasPrice: r.salePrice !== null && r.salePrice < r.price ? r.price : undefined,
    specs: asSpecs(r.specs),
    location: r.location || undefined,
    serviceNotes: r.serviceNotes || undefined,
    accessories: r.accessories,
    modifications: r.modifications,
    completeness: done.score,
    detailsComplete: done.canPublish && done.recommended.every((c) => c.ok),
    serviceInfo: r.serviceRecords === "full" || r.serviceRecords === "partial" || Boolean(r.serviceNotes.trim()),
  };
}

/** Market position from comparable asking prices (see price-intel.ts). Only rated with enough comparables. */
export function withMarket(l: Listing, r: Pick<DbListing, "modelSlug" | "make" | "model" | "condition">, latest: Observation[]): Listing {
  const market = marketPosition(
    { listingId: l.id, modelSlug: r.modelSlug, make: r.make, model: r.model, condition: r.condition, year: l.year, usage: l.usage, category: l.model.category },
    l.price,
    latest,
  );
  return market.status === "ok"
    ? { ...l, market, marketValue: market.median, deal: market.deal, savings: market.diff }
    : { ...l, market };
}

/**
 * Everything the public site lists, once per request: real dealer inventory only.
 * Generated sample inventory (invented dealers and prices) is for local development and only
 * shows with SAMPLE_LISTINGS=on.
 */
export const getInventory = cache(async (): Promise<Listing[]> => {
  const samplesAllowed = process.env.SAMPLE_LISTINGS === "on";
  if (!hasDb) return samplesAllowed ? sampleListings() : [];
  const rows = await prisma.listing.findMany({
    // Public pages: published, sale pending, and sold (whose page stays up, marked sold).
    where: { dealer: { active: true }, hidden: false, status: { in: PUBLIC_PAGE } },
    include: { dealer: true, placements: livePlacements() },
    orderBy: { listedAt: "desc" },
  });
  const live = rows.some((r) => isSearchable(r.status));
  if (!live && samplesAllowed) return sampleListings();
  const now = Date.now();
  const latest = latestPerListing(await recentObservations(), new Date(now));
  return rows.map((r) => withMarket(toListing(r, now), r, latest));
});

/** True when the site is showing generated sample inventory rather than real dealer listings. */
export async function showingSamples() {
  const inv = await getInventory();
  return inv.length > 0 && !inv[0].real;
}

export async function findListing(id: string) {
  return (await getInventory()).find((l) => l.id === id);
}

/** toListing plus the comparable-listing market position, for pages that load their own rows. */
export async function toListings(rows: Row[]) {
  const now = Date.now();
  const latest = latestPerListing(await recentObservations(), new Date(now));
  return rows.map((r) => withMarket(toListing(r, now), r, latest));
}

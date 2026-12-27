import "server-only";
import { cache } from "react";
import type { Dealer, Listing as DbListing } from "@prisma/client";
import { getModel, type Category, type VehicleModel } from "@/data/catalog";
import { hasDb, prisma } from "./db";
import { asListingFitment } from "./fitment/listing-fitment";
import { PUBLIC_PAGE, isSearchable } from "./listing-status";
import { asSpecs } from "./vehicle-specs";
import {
  CITIES,
  CURRENT_YEAR,
  estimateMarketValue,
  rateDeal,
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

export function dealerCity(d: Pick<Dealer, "city" | "province" | "postalCode" | "nearestCity">): City {
  const near = CITIES.find((c) => c.name === d.nearestCity) ?? CITIES[0];
  return { name: d.city, province: d.province, fsa: d.postalCode.slice(0, 3).toUpperCase(), lat: near.lat, lon: near.lon };
}

export function toListing(r: DbListing & { dealer: Dealer }, now = Date.now()): Listing {
  const catalog = r.modelSlug ? getModel(r.modelSlug) : undefined;
  const category = (catalog?.category ?? r.category) as Category;
  const model = catalog ?? placeholderModel(category, r.make, r.model);
  const condition = r.condition === "new" ? "new" : "used";
  // On sale: buyers pay the sale price, so that's what's rated and searched.
  const price = r.salePrice ?? r.price;
  const market = catalog ? estimateMarketValue(catalog, r.year, r.usage, condition) : price;
  const daysOnMarket = Math.max(0, Math.floor((now - r.listedAt.getTime()) / DAY));
  const points = (Array.isArray(r.priceHistory) ? (r.priceHistory as PricePoint[]) : []).filter((p) => p && typeof p.price === "number");
  const history = points.length
    ? points.map((p) => ({ daysAgo: Math.max(0, Math.floor((now - new Date(p.date).getTime()) / DAY)), price: p.price }))
    : [{ daysAgo: daysOnMarket, price }];
  const highest = Math.max(price, ...history.map((h) => h.price));

  return {
    id: r.id,
    modelSlug: catalog?.slug ?? "",
    model,
    year: r.year,
    condition,
    price,
    marketValue: market,
    deal: catalog ? rateDeal(price, market) : null,
    savings: market - price,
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
    featured: r.featured || undefined,
    dealerVerified: r.dealer.verification === "verified" || undefined,
    tradeIns: (r.tradeIns ?? r.dealer.tradeIns) || undefined,
    demo: r.condition === "demo" || undefined,
    wasPrice: r.salePrice !== null && r.salePrice < r.price ? r.price : undefined,
    specs: asSpecs(r.specs),
    location: r.location || undefined,
    serviceNotes: r.serviceNotes || undefined,
    accessories: r.accessories,
    modifications: r.modifications,
  };
}

/**
 * Everything the public site lists, once per request. Real dealer inventory as soon as any
 * active dealer has a live unit; the generated sample inventory until then, so the site
 * isn't empty while the first dealers sign up. Set SAMPLE_LISTINGS=off to never show samples.
 */
export const getInventory = cache(async (): Promise<Listing[]> => {
  const samplesAllowed = process.env.SAMPLE_LISTINGS !== "off";
  if (!hasDb) return samplesAllowed ? sampleListings() : [];
  const rows = await prisma.listing.findMany({
    // Public pages: published, sale pending, and sold (whose page stays up, marked sold).
    where: { dealer: { active: true }, hidden: false, status: { in: PUBLIC_PAGE } },
    include: { dealer: true },
    orderBy: { listedAt: "desc" },
  });
  const live = rows.some((r) => isSearchable(r.status));
  if (!live && samplesAllowed) return sampleListings();
  const now = Date.now();
  return rows.map((r) => toListing(r, now));
});

/** True when the site is showing generated sample inventory rather than real dealer listings. */
export async function showingSamples() {
  const inv = await getInventory();
  return inv.length > 0 && !inv[0].real;
}

export async function findListing(id: string) {
  return (await getInventory()).find((l) => l.id === id);
}

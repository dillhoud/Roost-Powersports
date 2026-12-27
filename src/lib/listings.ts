import type { ListingFitment } from "./fitment/listing-fitment";
import { CATALOG, type Category, type VehicleModel, getModel } from "@/data/catalog";
import { between, hash, mulberry32, pick } from "./random";
import type { MarketPosition } from "./price-intel";

export const CURRENT_YEAR = 2026;

export type DealRating = "great" | "good" | "fair" | "high" | "overpriced";

export const DEAL_RATINGS: { id: DealRating; label: string; maxRatio: number }[] = [
  { id: "great", label: "Great Deal", maxRatio: 0.9 },
  { id: "good", label: "Good Deal", maxRatio: 0.96 },
  { id: "fair", label: "Fair Deal", maxRatio: 1.04 },
  { id: "high", label: "High Price", maxRatio: 1.1 },
  { id: "overpriced", label: "Overpriced", maxRatio: Infinity },
];

export interface City {
  name: string;
  /** First half of the postal code (forward sortation area). */
  fsa: string;
  province: string;
  lat: number;
  lon: number;
}

/** Roost is Canada only. */
export const CITIES: City[] = [
  { name: "Vancouver", fsa: "V6B", province: "BC", lat: 49.28, lon: -123.12 },
  { name: "Kamloops", fsa: "V2C", province: "BC", lat: 50.67, lon: -120.33 },
  { name: "Kelowna", fsa: "V1Y", province: "BC", lat: 49.89, lon: -119.5 },
  { name: "Prince George", fsa: "V2L", province: "BC", lat: 53.92, lon: -122.75 },
  { name: "Calgary", fsa: "T2P", province: "AB", lat: 51.05, lon: -114.07 },
  { name: "Red Deer", fsa: "T4N", province: "AB", lat: 52.27, lon: -113.81 },
  { name: "Edmonton", fsa: "T5J", province: "AB", lat: 53.55, lon: -113.49 },
  { name: "Grande Prairie", fsa: "T8V", province: "AB", lat: 55.17, lon: -118.8 },
  { name: "Saskatoon", fsa: "S7K", province: "SK", lat: 52.13, lon: -106.67 },
  { name: "Regina", fsa: "S4P", province: "SK", lat: 50.45, lon: -104.61 },
  { name: "Winnipeg", fsa: "R3C", province: "MB", lat: 49.9, lon: -97.14 },
  { name: "Thunder Bay", fsa: "P7B", province: "ON", lat: 48.38, lon: -89.25 },
  { name: "Sudbury", fsa: "P3E", province: "ON", lat: 46.49, lon: -80.99 },
  { name: "Barrie", fsa: "L4M", province: "ON", lat: 44.39, lon: -79.69 },
  { name: "London", fsa: "N6A", province: "ON", lat: 42.98, lon: -81.25 },
  { name: "Ottawa", fsa: "K1P", province: "ON", lat: 45.42, lon: -75.7 },
  { name: "Montréal", fsa: "H3B", province: "QC", lat: 45.5, lon: -73.57 },
  { name: "Québec City", fsa: "G1R", province: "QC", lat: 46.81, lon: -71.21 },
  { name: "Saguenay", fsa: "G7H", province: "QC", lat: 48.43, lon: -71.07 },
  { name: "Moncton", fsa: "E1C", province: "NB", lat: 46.09, lon: -64.78 },
  { name: "Halifax", fsa: "B3J", province: "NS", lat: 44.65, lon: -63.58 },
  { name: "St. John's", fsa: "A1C", province: "NL", lat: 47.56, lon: -52.71 },
  { name: "Whitehorse", fsa: "Y1A", province: "YT", lat: 60.72, lon: -135.06 },
];

/** Where a dealer is, for distances: see the comments inside. */
export function dealerCity(d: { city: string; province: string; postalCode: string; nearestCity: string }): City {
  // Distances are measured from the dealer's own town when it's one of ours, else their chosen nearest
  // city, but never a "nearest city" in another province (a common settings slip).
  const own = CITIES.find((c) => c.name.toLowerCase() === d.city.trim().toLowerCase() && c.province === d.province);
  const chosen = CITIES.find((c) => c.name === d.nearestCity);
  const near = own ?? (chosen && chosen.province === d.province ? chosen : CITIES.find((c) => c.province === d.province) ?? chosen ?? CITIES[0]);
  return { name: d.city, province: d.province, fsa: d.postalCode.slice(0, 3).toUpperCase(), lat: near.lat, lon: near.lon };
}


/** Places with too little reliable snow to stock many sleds. */
const LOW_SNOW_CITIES = new Set(["Vancouver"]);

const DEALER_PREFIX = ["Summit", "Trailhead", "Northwoods", "Iron Horse", "Backcountry", "Rocky Ridge", "Big Sky", "Lakeside", "Redline", "Timberline"];
const DEALER_SUFFIX = ["Powersports", "Motorsports", "Outdoor", "Power & Sport", "Cycle & Sled"];
const COLORS = ["Black", "White", "Red", "Blue", "Gray", "Green", "Orange", "Camo", "Yellow"];
const FEATURE_POOL: Record<Category, string[]> = {
  atv: ["Winch", "Plow", "Heated grips", "Front & rear racks", "Upgraded tires", "Gun scabbard", "Windshield", "LED light bar", "Rear seat"],
  sxs: ["Full cab w/ heat", "Roof", "Doors", "Winch", "Stereo", "LED light bar", "Upgraded tires & wheels", "Clutch kit", "Spare belt", "Trailer included", "Harnesses"],
  snowmobile: ["Mountain bar", "Heated grips", "Tunnel bag", "Avalanche kit mount", "Studded track", "Ice scratchers", "GPS mount", "Cover", "Reverse"],
  motorcycle: ["Crash bars", "Panniers", "Skid plate", "Heated grips", "Windscreen", "Exhaust", "Steering damper", "Tank bag", "Comfort seat"],
};

export interface Listing {
  id: string;
  modelSlug: string;
  model: VehicleModel;
  year: number;
  condition: "new" | "used";
  price: number;
  /** Median asking price of comparable listings; equals the price when there aren't enough (deal is then null). */
  marketValue: number;
  /** null when there aren't enough comparable listings to place it. */
  deal: DealRating | null;
  savings: number; // marketValue - price (positive = below the median asking price)
  /** Comparable-listing check behind deal/marketValue (real listings). */
  market?: MarketPosition;
  usage: number;
  usageUnit: "hrs" | "km";
  city: City;
  /** Dealer name. Roost lists dealer inventory only. */
  seller: string;
  /** Dealer's full postal code. */
  postalCode: string;
  daysOnMarket: number;
  priceDrop: number;
  color: string;
  /** Modifications, aftermarket parts and included extras. */
  features: string[];
  titleStatus: "Clean" | "Rebuilt";
  trim: string;
  /** VIN or serial number; undefined when the dealer hasn't posted it. */
  vin?: string;
  priceType: "negotiable" | "fixed";
  /** Condition grade; "New" for new units. */
  grade: ConditionGrade;
  /** Previous owners (0 for new). */
  owners: number;
  serviceRecords: "full" | "partial" | "none";
  financing: boolean;
  delivery: boolean;
  status: ListingStatus;
  /** ISO dates. */
  listedAt: string;
  /** When it went live, in ms (real listings): saved-search alerts use it to find new matches. */
  listedAtTs?: number;
  updatedAt: string;
  history: { daysAgo: number; price: number }[];
  /** Photo URLs, cover first. Empty for sample listings. */
  photos: string[];
  description: string;
  /** True for real dealer inventory, false for generated sample listings. */
  real: boolean;
  /** Snowmobiles listed with the fitment picker: exact model and equipment by origin. */
  fitment?: ListingFitment;
  /** Real listings only. */
  dealerId?: string;
  dealerSlug?: string;
  dealerPhone?: string;
  stockNumber?: string;
  views?: number;
  /** Has a live "category" placement: shown in the labelled Featured Dealer Inventory row in search. */
  featured?: boolean;
  /** Placements this unit is featured in right now (only while it's for sale). */
  featuredIn?: ("home" | "category" | "showroom")[];
  /** Demo unit (shown as "Demo"; valued as used). */
  demo?: boolean;
  /** Regular price when the unit is on sale (price is then the sale price). */
  wasPrice?: number;
  /** Type-specific specs, see src/lib/vehicle-specs.ts */
  specs?: Record<string, string | number | boolean>;
  location?: string;
  serviceNotes?: string;
  accessories?: string[];
  modifications?: string[];
  /** The dealer has been verified by Roost. */
  dealerVerified?: boolean;
  /** The dealer takes trade-ins. */
  tradeIns?: boolean;
  /** Listing completeness score out of 100 (real listings). See listing-completeness.ts */
  completeness?: number;
  /** Every recommended detail is filled in. */
  detailsComplete?: boolean;
  /** Service history given: records flagged or service notes written. */
  serviceInfo?: boolean;
}

export type ConditionGrade = "New" | "Excellent" | "Very good" | "Good" | "Fair";
export type ListingStatus = "draft" | "pending_review" | "published" | "paused" | "pending_sale" | "sold" | "archived" | "rejected";

const TRIMS: Record<Category, string[]> = {
  atv: ["Base", "EPS", "Premium", "XT", "Limited"],
  sxs: ["Base", "Sport", "Premium", "Ultimate", "Trail"],
  snowmobile: ["Base", "SP", "LE", "X", "Expert"],
  motorcycle: ["Base", "ABS", "S", "Rally", "Special Edition"],
};
const VIN_CHARS = "ABCDEFGHJKLMNPRSTUVWXYZ0123456789";

const isoDaysAgo = (n: number) => new Date(Date.UTC(2026, 10, 17) - n * 86_400_000).toISOString().slice(0, 10);

export function usageUnit(c: Category): "hrs" | "km" {
  return c === "atv" || c === "sxs" ? "hrs" : "km";
}

export function expectedUsagePerYear(c: Category) {
  return { atv: 70, sxs: 90, snowmobile: 2000, motorcycle: 5600 }[c]; // hours or km
}

/** Estimated fair market value for a given model, year and usage. */
export function estimateMarketValue(m: VehicleModel, year: number, usage: number, condition: "new" | "used") {
  const age = CURRENT_YEAR - year;
  const msrpThatYear = m.msrp * Math.pow(0.975, age);
  if (condition === "new") return Math.round(msrpThatYear * (age === 0 ? 1.0 : 0.94));
  const base = msrpThatYear * 0.88 * Math.pow(1 - m.depreciation, Math.max(age, 0));
  const expected = expectedUsagePerYear(m.category) * Math.max(age, 0.5);
  const usageAdj = Math.min(1.08, Math.max(0.82, 1 - 0.14 * (usage / expected - 1)));
  return Math.round((base * usageAdj) / 50) * 50;
}

export function rateDeal(price: number, market: number): DealRating {
  const r = price / market;
  return DEAL_RATINGS.find((d) => r <= d.maxRatio)!.id;
}

function generateForModel(m: VehicleModel): Listing[] {
  const rand = mulberry32(hash(m.slug));
  const count = 7 + Math.floor(rand() * 8);
  const cities = m.category === "snowmobile" ? CITIES.filter((c) => !LOW_SNOW_CITIES.has(c.name)) : CITIES;
  const out: Listing[] = [];
  for (let i = 0; i < count; i++) {
    const isNew = rand() < 0.28;
    const year = isNew
      ? Math.max(m.years[0], CURRENT_YEAR - (rand() < 0.75 ? 0 : 1))
      : Math.round(between(rand, m.years[0], Math.min(m.years[1], CURRENT_YEAR - 1)));
    const age = CURRENT_YEAR - year;
    const unit = usageUnit(m.category);
    const usage = isNew
      ? Math.floor(rand() * (unit === "hrs" ? 3 : 15))
      : Math.round(expectedUsagePerYear(m.category) * Math.max(age, 0.5) * between(rand, 0.35, 1.8) / (unit === "hrs" ? 1 : 10)) * (unit === "hrs" ? 1 : 10);
    const market = estimateMarketValue(m, year, usage, isNew ? "new" : "used");
    const skew = isNew ? between(rand, 0.86, 1.08) : between(rand, 0.82, 1.2);
    const price = Math.round((market * skew) / 100) * 100 - (rand() < 0.5 ? 1 : 0);
    if (!isNew) rand(); // keeps the sample data stable (this used to pick dealer vs private)
    const priceDrop = rand() < 0.3 ? Math.round(between(rand, 200, 1800) / 50) * 50 : 0;
    const daysOnMarket = Math.floor(between(rand, 1, 95));
    const features = FEATURE_POOL[m.category].filter(() => rand() < (isNew ? 0.12 : 0.35));
    out.push({
      id: `${m.slug}-${i + 1}`,
      modelSlug: m.slug,
      model: m,
      year,
      condition: isNew ? "new" : "used",
      price,
      marketValue: market,
      deal: rateDeal(price, market),
      savings: market - price,
      usage,
      usageUnit: unit,
      city: pick(rand, cities),
      seller: `${pick(rand, DEALER_PREFIX)} ${pick(rand, DEALER_SUFFIX)}`,
      postalCode: "",
      daysOnMarket,
      priceDrop,
      color: pick(rand, COLORS),
      features,
      titleStatus: !isNew && rand() < 0.05 ? "Rebuilt" : "Clean",
      ...dealerDetails(m, `${m.slug}-${i + 1}`, isNew, isNew || rand() < 0.55, daysOnMarket, priceDrop),
      history: priceDrop
        ? [
            { daysAgo: daysOnMarket, price: price + priceDrop },
            { daysAgo: Math.floor(daysOnMarket / 2), price },
          ]
        : [{ daysAgo: daysOnMarket, price }],
      photos: [],
      description: "",
      real: false,
    });
    out[out.length - 1].postalCode = postalFor(out[out.length - 1]);
  }
  return out;
}

function postalFor(l: Listing) {
  const r = mulberry32(hash(`${l.id}:postal`));
  const d = () => Math.floor(r() * 10);
  const c = () => "ABCEGHJKLMNPRSTVXY"[Math.floor(r() * 18)];
  return `${l.city.fsa} ${d()}${c()}${d()}`;
}

/** Listing details dealers fill in. Uses its own seeded random stream so the rest of the sample data stays put. */
function dealerDetails(m: VehicleModel, id: string, isNew: boolean, oneOwner: boolean, daysOnMarket: number, priceDrop: number) {
  const r = mulberry32(hash(`${id}:dealer`));
  const vin = r() < 0.88 ? Array.from({ length: 17 }, () => VIN_CHARS[Math.floor(r() * VIN_CHARS.length)]).join("") : undefined;
  const grades: ConditionGrade[] = ["Excellent", "Very good", "Good", "Fair"];
  const roll = r();
  const status: ListingStatus = roll < 0.07 ? "pending_sale" : roll < 0.1 ? "sold" : roll < 0.12 ? "archived" : "published";
  const lastTouch = priceDrop ? Math.floor(daysOnMarket / 2) : Math.floor(r() * Math.min(daysOnMarket, 10));
  return {
    trim: pick(r, TRIMS[m.category]),
    vin,
    priceType: (r() < 0.22 ? "fixed" : "negotiable") as Listing["priceType"],
    grade: (isNew ? "New" : grades[Math.min(3, Math.floor(r() * r() * 4.5))]) as ConditionGrade,
    owners: isNew ? 0 : oneOwner ? 1 : 2 + Math.floor(r() * 2),
    serviceRecords: (isNew ? "full" : r() < 0.45 ? "full" : r() < 0.6 ? "partial" : "none") as Listing["serviceRecords"],
    financing: r() < 0.85,
    delivery: r() < 0.45,
    status,
    listedAt: isoDaysAgo(daysOnMarket),
    updatedAt: isoDaysAgo(lastTouch),
  };
}

let cache: Listing[] | null = null;
/** Generated sample inventory, used until real dealers have listings. */
export function sampleListings(): Listing[] {
  if (!cache) cache = CATALOG.flatMap(generateForModel);
  return cache;
}

/** Listings buyers can still act on: active, or pending sale. Sold and expired ones are hidden from search. */
export function liveListings(all: Listing[]): Listing[] {
  return all.filter((l) => l.status === "published" || l.status === "pending_sale");
}

export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

export interface ListingFilters {
  q?: string;
  category?: string;
  make?: string[];
  model?: string;
  condition?: string;
  deal?: string[];
  minPrice?: number;
  maxPrice?: number;
  minYear?: number;
  maxYear?: number;
  maxUsage?: number;
  near?: string;
  /** Search origin from the buyer's device ("Use my location"); wins over `near`. */
  origin?: { lat: number; lon: number };
  radius?: number;
  /** Province/territory code, e.g. "AB". */
  province?: string;
  /** Dealer slug. */
  dealer?: string;
  /** Type-specific spec filters (see src/lib/vehicle-specs.ts). */
  specs?: SpecFilter[];
  /** Only dealers that offer financing. */
  financing?: boolean;
  /** Only dealers that deliver. */
  delivery?: boolean;
  /** Only listings with full service records. */
  records?: boolean;
  /** Only listings that have dropped their price. */
  drop?: boolean;
  /** Listed at least this many days (older listings = more room to negotiate). */
  minDays?: number;
  /** Listed at most this many days. */
  maxDays?: number;
  sort?: string;
}

export type SpecFilter =
  | { key: string; kind: "is"; value: string }
  | { key: string; kind: "yes" }
  | { key: string; kind: "range"; min?: number; max?: number };

/** A listing's spec value, falling back to the research catalog (engine size, seats) when the dealer left it out. */
export function specValue(l: Listing, key: string): string | number | boolean | undefined {
  const v = l.specs?.[key];
  if (v !== undefined && v !== "") return v;
  if (key === "engineCc") {
    const cc = l.model.engine.match(/(\d{2,4})\s?cc/i);
    return cc ? Number(cc[1]) : undefined;
  }
  if (key === "seating" && l.model.seats) return String(l.model.seats);
  return undefined;
}

function matchesSpec(l: Listing, f: SpecFilter) {
  const v = specValue(l, f.key);
  if (f.kind === "yes") return v === true;
  if (f.kind === "is") return typeof v === "string" && v.toLowerCase() === f.value.toLowerCase();
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return false;
  return (f.min === undefined || n >= f.min) && (f.max === undefined || n <= f.max);
}

const DEAL_ORDER: Record<DealRating, number> = { great: 0, good: 1, fair: 2, high: 3, overpriced: 4 };
/** Unrated listings sort after fair deals, ahead of high prices. */
const dealOrder = (d: DealRating | null) => (d ? DEAL_ORDER[d] : 2.5);

export function filterListings(all: Listing[], f: ListingFilters) {
  const origin = f.origin ?? (f.near ? CITIES.find((c) => c.name === f.near) : undefined);
  const q = f.q?.trim().toLowerCase();
  let rows = liveListings(all)
    .map((l) => ({ ...l, distance: origin ? distanceKm(origin, l.city) : undefined }))
    .filter((l) => {
      if (q && !`${l.year} ${l.model.make} ${l.model.model} ${l.trim} ${l.model.segment} ${l.vin ?? ""} ${l.seller}`.toLowerCase().includes(q)) return false;
      if (f.category && l.model.category !== f.category) return false;
      if (f.make?.length && !f.make.includes(l.model.make)) return false;
      if (f.model && l.modelSlug !== f.model) return false;
      if (f.condition === "demo" ? !l.demo : f.condition === "used" ? l.condition !== "used" || l.demo : f.condition && l.condition !== f.condition) return false;
      if (f.province && l.city.province !== f.province) return false;
      if (f.dealer && l.dealerSlug !== f.dealer && l.seller !== f.dealer) return false;
      if (f.specs?.length && !f.specs.every((s) => matchesSpec(l, s))) return false;
      if (f.deal?.length && (!l.deal || !f.deal.includes(l.deal))) return false;
      if (f.minPrice && l.price < f.minPrice) return false;
      if (f.maxPrice && l.price > f.maxPrice) return false;
      if (f.minYear && l.year < f.minYear) return false;
      if (f.maxYear && l.year > f.maxYear) return false;
      if (f.maxUsage && l.usage > f.maxUsage) return false;
      if (f.financing && !l.financing) return false;
      if (f.delivery && !l.delivery) return false;
      if (f.records && l.serviceRecords !== "full") return false;
      if (f.drop && l.priceDrop <= 0) return false;
      if (f.minDays && l.daysOnMarket < f.minDays) return false;
      if (f.maxDays && l.daysOnMarket > f.maxDays) return false;
      if (origin && f.radius && (l.distance ?? 0) > f.radius) return false;
      return true;
    });
  const sorters: Record<string, (a: (typeof rows)[0], b: (typeof rows)[0]) => number> = {
    // Recommended: units with photos ahead of those without, then the best deals. Featured units
    // get their own labelled row above the results instead of jumping the organic order.
    best: (a, b) =>
      Number(b.real && b.photos.length > 0) - Number(a.real && a.photos.length > 0) ||
      dealOrder(a.deal) - dealOrder(b.deal) ||
      b.savings - a.savings,
    "price-asc": (a, b) => a.price - b.price,
    "price-desc": (a, b) => b.price - a.price,
    "year-desc": (a, b) => b.year - a.year,
    "usage-asc": (a, b) => a.usage - b.usage,
    newest: (a, b) => a.daysOnMarket - b.daysOnMarket,
    "dom-desc": (a, b) => b.daysOnMarket - a.daysOnMarket,
    "drop-desc": (a, b) => b.priceDrop - a.priceDrop || b.daysOnMarket - a.daysOnMarket,
    closest: (a, b) => (a.distance ?? 0) - (b.distance ?? 0),
  };
  rows = rows.sort(sorters[f.sort ?? "best"] ?? sorters.best);
  return rows;
}

export function marketStats(all: Listing[], slug: string) {
  const ls = liveListings(all).filter((l) => l.modelSlug === slug);
  const used = ls.filter((l) => l.condition === "used");
  const prices = used.map((l) => l.price).sort((a, b) => a - b);
  const avg = prices.length ? Math.round(prices.reduce((s, p) => s + p, 0) / prices.length) : 0;
  return {
    count: ls.length,
    usedCount: used.length,
    low: prices[0] ?? 0,
    high: prices[prices.length - 1] ?? 0,
    avg,
    greatDeals: ls.filter((l) => l.deal === "great" || l.deal === "good").length,
  };
}

/** Days since the most recent price drop, if there was one. */
export function lastDropDaysAgo(l: Listing) {
  return l.history.length > 1 ? l.history[l.history.length - 1].daysAgo : undefined;
}

export const JUST_LISTED_DAYS = 3;
export const STALE_DAYS = 60;

export type MarketTimeLevel = "fresh" | "typical" | "long";

/**
 * How long this listing has been up compared with others of the same type,
 * and what that means for a buyer.
 */
export function timeOnMarket(all: Listing[], l: Listing) {
  const peers = liveListings(all).filter((x) => x.model.category === l.model.category);
  const days = peers.map((x) => x.daysOnMarket).sort((a, b) => a - b);
  const median = days[Math.floor(days.length / 2)];
  const longerThanPct = Math.round((peers.filter((x) => x.daysOnMarket < l.daysOnMarket).length / peers.length) * 100);
  const level: MarketTimeLevel =
    l.daysOnMarket <= 7 ? "fresh" : l.daysOnMarket >= STALE_DAYS || longerThanPct >= 75 ? "long" : "typical";
  return { days: l.daysOnMarket, median, longerThanPct, level };
}

export { getModel };

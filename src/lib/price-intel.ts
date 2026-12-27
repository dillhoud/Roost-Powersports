import { expectedUsagePerYear, rateDeal, type DealRating } from "./listings";
import type { Category } from "@/data/catalog";

/**
 * Price intelligence from asking prices dealers actually posted on Roost. Nothing here is a
 * valuation: it says where a price sits among comparable asking prices, and only when there are
 * enough of them. See HOW_CALCULATED for the wording buyers see.
 */

/** Fewer comparable listings than this and we say "Not enough comparable listings yet". */
export const MIN_COMPARABLES = 5;
/** Asking prices older than this are ignored. */
export const WINDOW_DAYS = 180;
/** Model years either side that still count as comparable. */
export const YEAR_SPREAD = 1;

export const HOW_CALCULATED = [
  `We compare this listing with other dealer listings on Roost for the same model and condition (new, or used/demo), from model years within ${YEAR_SPREAD} year of it, with similar hours or km, listed in the last ${WINDOW_DAYS / 30} months.`,
  "Each listing counts once, at its most recent asking price. Units that have since sold still count, at their last asking price.",
  `We need at least ${MIN_COMPARABLES} comparable listings. With fewer, we don't show a market position.`,
  "These are asking prices, not sale prices, and they can't account for condition, options or accessories we can't see. It is not an appraisal.",
];

export interface Observation {
  listingId: string | null;
  observedAt: Date;
  price: number;
  year: number;
  usage: number;
  category: string;
  groupKey: string;
}

export interface Subject {
  /** Excluded from its own comparables. */
  listingId?: string;
  modelSlug?: string | null;
  make: string;
  model: string;
  condition: string;
  year: number;
  usage: number;
  category: string;
}

/** Comparable group: the catalog model (or make:model when it isn't in the catalog) plus new vs used. Demos count as used. */
export function groupKey(s: { modelSlug?: string | null; make: string; model: string; condition: string }) {
  const model = s.modelSlug || `${s.make.trim().toLowerCase()}:${s.model.trim().toLowerCase()}`;
  return `${model}|${s.condition === "new" ? "new" : "used"}`;
}

/** Most recent observation per listing within the window (observations without a listing each count once). */
export function latestPerListing(obs: Observation[], now = new Date()) {
  const since = now.getTime() - WINDOW_DAYS * 86_400_000;
  const byListing = new Map<string, Observation>();
  const loose: Observation[] = [];
  for (const o of obs) {
    if (o.observedAt.getTime() < since || o.price <= 0) continue;
    if (!o.listingId) loose.push(o);
    else {
      const prev = byListing.get(o.listingId);
      if (!prev || prev.observedAt < o.observedAt) byListing.set(o.listingId, o);
    }
  }
  return [...byListing.values(), ...loose];
}

function similarUsage(s: Subject, o: Observation) {
  if (s.condition === "new") return true;
  const band = Math.max(s.usage * 0.5, expectedUsagePerYear(s.category as Category) * 1.5);
  return Math.abs(o.usage - s.usage) <= band;
}

/** Comparable asking prices for a unit. `latest` should come from latestPerListing. */
export function comparables(s: Subject, latest: Observation[]) {
  const key = groupKey(s);
  return latest.filter((o) => o.groupKey === key && o.listingId !== s.listingId && Math.abs(o.year - s.year) <= YEAR_SPREAD && similarUsage(s, o));
}

const quantile = (sorted: number[], q: number) => {
  const i = (sorted.length - 1) * q;
  const lo = Math.floor(i);
  return Math.round(sorted[lo] + (sorted[Math.min(lo + 1, sorted.length - 1)] - sorted[lo]) * (i - lo));
};

export type PriceStats = { count: number; median: number; low: number; high: number };

/** Median and middle-half range of some asking prices, or null below MIN_COMPARABLES. */
export function priceStats(prices: number[]): PriceStats | null {
  if (prices.length < MIN_COMPARABLES) return null;
  const sorted = [...prices].sort((a, b) => a - b);
  return { count: sorted.length, median: quantile(sorted, 0.5), low: quantile(sorted, 0.25), high: quantile(sorted, 0.75) };
}

export type MarketPosition =
  | { status: "insufficient"; count: number }
  | { status: "ok"; count: number; median: number; low: number; high: number; deal: DealRating; diff: number; pct: number };

/** Where `price` sits among comparable asking prices. */
export function marketPosition(s: Subject, price: number, latest: Observation[]): MarketPosition {
  const comps = comparables(s, latest);
  const stats = priceStats(comps.map((c) => c.price));
  if (!stats) return { status: "insufficient", count: comps.length };
  const diff = stats.median - price;
  return { status: "ok", ...stats, deal: rateDeal(price, stats.median), diff, pct: Math.round((Math.abs(diff) / stats.median) * 100) };
}

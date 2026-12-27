import { categoryLabel, getModel, type Category } from "@/data/catalog";
import { filterListings, type Listing } from "./listings";
import { parseSearch } from "./search";
import { cad } from "./format";

type SP = Record<string, string | string[]>;

/** Query-string keys that describe where you are in results, not what you're looking for. */
const NOT_FILTERS = new Set(["page", "sort", "lat", "lon"]);
export const MAX_SAVED_SEARCHES = 25;

/** The part of a /listings query string worth saving, in a stable order. */
export function cleanQuery(raw: string) {
  const sp = new URLSearchParams(raw.replace(/^\?/, ""));
  const out = new URLSearchParams();
  for (const [k, v] of [...sp.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    if (!v || NOT_FILTERS.has(k) || !/^[\w]{1,40}$/.test(k)) continue;
    out.append(k, v.slice(0, 100));
  }
  return out.toString().slice(0, 1500);
}

export function toSP(query: string): SP {
  const sp: SP = {};
  for (const [k, v] of new URLSearchParams(query)) {
    const prev = sp[k];
    sp[k] = prev === undefined ? v : Array.isArray(prev) ? [...prev, v] : [prev, v];
  }
  return sp;
}

/** Live listings that match a saved search right now. */
export function matching(inventory: Listing[], query: string) {
  return filterListings(inventory, parseSearch(toSP(query)));
}

/** Matches that went live after `since`. */
export function newSince(matches: Listing[], since: Date) {
  return matches.filter((l) => l.real && (l.listedAtTs ?? 0) > since.getTime());
}

/** A plain-English name for a search, e.g. "Side-by-Sides · Polaris · Alberta · under $25,000". */
export function describeSearch(query: string) {
  const f = parseSearch(toSP(query));
  const parts: string[] = [];
  const model = f.model ? getModel(f.model) : undefined;
  if (model) parts.push(`${model.make} ${model.model}`);
  else {
    if (f.category) parts.push(categoryLabel(f.category as Category) + "s");
    if (f.make?.length) parts.push(f.make.join(", "));
  }
  if (f.q) parts.push(`"${f.q}"`);
  if (f.condition) parts.push(f.condition === "new" ? "New" : f.condition === "demo" ? "Demo" : "Used");
  if (f.near) parts.push(f.radius ? `within ${f.radius} km of ${f.near}` : `near ${f.near}`);
  else if (f.province) parts.push(f.province);
  if (f.minPrice && f.maxPrice) parts.push(`${cad(f.minPrice)}–${cad(f.maxPrice)}`);
  else if (f.maxPrice) parts.push(`under ${cad(f.maxPrice)}`);
  else if (f.minPrice) parts.push(`over ${cad(f.minPrice)}`);
  if (f.minYear) parts.push(`${f.minYear} or newer`);
  if (f.specs?.length) parts.push(`${f.specs.length} spec filter${f.specs.length > 1 ? "s" : ""}`);
  return parts.join(" · ") || "All machines";
}

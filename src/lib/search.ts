import { CITIES, type ListingFilters, type SpecFilter } from "./listings";
import { SPEC_FIELDS } from "./vehicle-specs";
import type { Category } from "@/data/catalog";

type SP = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const all = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []);

/** Distance slider stops, in km. The last stop means "any distance". */
export const RADIUS_STEPS = [25, 50, 100, 150, 250, 400, 600, 1000] as const;
export const DEFAULT_RADIUS = 250;

export const SORTS: [string, string][] = [
  ["best", "Recommended"],
  ["newest", "Newest listings"],
  ["price-asc", "Price: low to high"],
  ["price-desc", "Price: high to low"],
  ["usage-asc", "Lowest km / hours"],
  ["closest", "Closest"],
  ["year-desc", "Newest model year"],
  ["drop-desc", "Biggest price drop"],
  ["dom-desc", "Longest on market"],
];

/** Spec filter fields in the URL: sp_<key> (select / yes), sp_<key>_min and sp_<key>_max (numbers). */
export function specFilters(category: string | undefined, sp: SP): SpecFilter[] {
  const fields = SPEC_FIELDS[category as Category] ?? [];
  return fields.flatMap((f): SpecFilter[] => {
    if (f.type === "number") {
      const n = (k: string) => {
        const v = Number(first(sp[k]));
        return first(sp[k]) && Number.isFinite(v) ? v : undefined;
      };
      const min = n(`sp_${f.key}_min`), max = n(`sp_${f.key}_max`);
      return min !== undefined || max !== undefined ? [{ key: f.key, kind: "range", min, max }] : [];
    }
    const v = first(sp[`sp_${f.key}`]);
    if (!v) return [];
    return f.type === "yesno" ? [{ key: f.key, kind: "yes" }] : [{ key: f.key, kind: "is", value: v }];
  });
}

/** Reads the search page's URL parameters into filters. Unknown or malformed values are ignored. */
export function parseSearch(sp: SP): ListingFilters & { page: number } {
  const n = (k: string) => {
    const v = Number(first(sp[k]));
    return first(sp[k]) && Number.isFinite(v) ? v : undefined;
  };
  const category = first(sp.category) || undefined;
  const lat = n("lat"), lon = n("lon");
  const origin = lat !== undefined && lon !== undefined && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : undefined;
  const near = first(sp.near) && CITIES.some((c) => c.name === first(sp.near)) ? first(sp.near) : undefined;
  const radius = n("radius");
  const listed = first(sp.listed);
  return {
    q: first(sp.q),
    category,
    make: all(sp.make).filter(Boolean),
    model: first(sp.model) || undefined,
    condition: first(sp.condition) || undefined,
    deal: all(sp.deal).filter(Boolean),
    minPrice: n("minPrice"),
    maxPrice: n("maxPrice"),
    minYear: n("minYear"),
    maxYear: n("maxYear"),
    maxUsage: n("maxUsage"),
    province: first(sp.province) || undefined,
    near,
    origin,
    // Distance only applies with a starting point; no radius means any distance.
    radius: (near || origin) && radius && radius > 0 ? radius : undefined,
    dealer: first(sp.dealer) || undefined,
    financing: first(sp.financing) === "1",
    delivery: first(sp.delivery) === "1",
    records: first(sp.records) === "1",
    drop: first(sp.drop) === "1",
    maxDays: listed === "1" ? 1 : listed === "new" ? 7 : undefined,
    minDays: listed === "30" || listed === "60" ? Number(listed) : undefined,
    specs: specFilters(category, sp),
    sort: first(sp.sort),
    page: Math.max(1, Math.floor(n("page") ?? 1)),
  };
}

/** The filter names in use (for counting which filters buyers use). Sort and page aren't filters. */
export function activeFilters(sp: SP) {
  return Object.keys(sp)
    .filter((k) => !["sort", "page", "lat", "lon"].includes(k) && all(sp[k]).some(Boolean))
    .map((k) => (k.startsWith("sp_") ? k.replace(/_(min|max)$/, "") : k === "near" || k === "radius" ? "distance" : k))
    .filter((k, i, a) => a.indexOf(k) === i)
    .sort();
}

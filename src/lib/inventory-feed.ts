/**
 * The inventory feed foundation: one internal shape for a dealer's unit, whatever the source
 * (CSV today; a DMS export or feed later), plus saved column templates and the safety rules that
 * stop a bad or partial file from taking a dealer's inventory down.
 */
import { ALIASES } from "./listing-input";
import { normalizeHeader } from "./csv";

/** One unit as a feed describes it, before it becomes a Roost listing. */
export interface FeedRecord {
  dealerId: string;
  /** One of the dealer's Roost locations, or blank for the main address. */
  locationId?: string;
  stockNumber?: string;
  vin?: string;
  year: number;
  make: string;
  model: string;
  trim?: string;
  category: string;
  condition: "new" | "used" | "demo";
  price: number;
  /** km for motorcycles, hours or km for the rest; whichever the dealer tracks. */
  usage?: number;
  description?: string;
  photos: string[];
  /** "sold" marks a unit already on Roost as sold; anything else is ignored for safety. */
  status?: string;
  /** When the source system last changed the unit, if the feed says. */
  sourceUpdatedAt?: string;
}

/**
 * Fields a dealer can map their own column names to. `key` is the field in listing-input, whose
 * first alias is the name the importer reads.
 */
export const FEED_FIELDS: { key: string; label: string; hint?: string }[] = [
  { key: "stockNumber", label: "Stock #", hint: "Matches re-uploads to units already on Roost" },
  { key: "vin", label: "VIN / serial", hint: "Used to match when there's no Stock #" },
  { key: "category", label: "Type" },
  { key: "year", label: "Year" },
  { key: "make", label: "Make" },
  { key: "model", label: "Model" },
  { key: "trim", label: "Trim" },
  { key: "condition", label: "Condition (new/used/demo)" },
  { key: "price", label: "Price" },
  { key: "salePrice", label: "Sale price" },
  { key: "usage", label: "Hours / km" },
  { key: "colour", label: "Colour" },
  { key: "location", label: "Location" },
  { key: "description", label: "Description" },
  { key: "photos", label: "Photo links" },
  { key: "status", label: "Status (write \"sold\" to mark sold)" },
];

export type ColumnMapping = Record<string, string>;

/** Keeps only known fields with a column name, normalised the way the importer reads headers. */
export function cleanMapping(raw: Record<string, unknown>): ColumnMapping {
  const out: ColumnMapping = {};
  for (const f of FEED_FIELDS) {
    const v = raw[f.key];
    if (typeof v === "string" && normalizeHeader(v)) out[f.key] = v.trim().slice(0, 80);
  }
  return out;
}

/**
 * Renames a file's columns using a saved template, so "Unit No" can mean Stock # for one dealer.
 * A mapped column takes priority over a column that happens to share the field's usual name.
 */
export function applyMapping(headers: string[], records: Record<string, string>[], mapping: ColumnMapping) {
  const missing = Object.values(mapping).filter((c) => !headers.includes(normalizeHeader(c)));
  const renames = Object.entries(mapping)
    .map(([field, column]) => ({ from: normalizeHeader(column), aliases: ALIASES[field] ?? [] }))
    .filter((r) => r.aliases.length && headers.includes(r.from));
  const next = records.map((rec) => {
    const out = { ...rec };
    // Other columns the importer would also read for a mapped field are dropped, so the mapping wins.
    for (const r of renames) for (const a of r.aliases) if (a !== r.from) delete out[a];
    for (const r of renames) out[r.aliases[0]] = rec[r.from] ?? "";
    return out;
  });
  return { headers: [...new Set([...headers, ...renames.map((r) => r.aliases[0])])], records: next, missing };
}

/**
 * Whether "this file is my complete inventory" may mark missing units sold. It refuses when the
 * file has rows that couldn't be read (they may be the "missing" units), or when it would take down
 * more than half of what's live (usually a truncated or wrong file). The dealer can still mark units
 * sold by hand.
 */
export function missingSoldGuard({ received, rowErrors, live, missing }: { received: number; rowErrors: number; live: number; missing: number }): { ok: true } | { ok: false; reason: string } {
  if (missing === 0) return { ok: true };
  if (received === 0) return { ok: false, reason: "The file has no units, so nothing was marked sold." };
  if (rowErrors > 0) return { ok: false, reason: `${rowErrors} row${rowErrors === 1 ? " has" : "s have"} errors, so the file can't be treated as complete. Nothing was marked sold; fix the rows and upload again.` };
  if (missing > live / 2) return { ok: false, reason: `This would mark ${missing} of your ${live} live units sold. That's more than half, which usually means the file is incomplete, so nothing was marked sold. Mark them sold in Inventory if that's right.` };
  return { ok: true };
}

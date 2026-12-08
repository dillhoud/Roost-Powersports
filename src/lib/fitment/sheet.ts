/**
 * Read a spec "database" kept in a Google Sheet (two tabs, published or
 * shared as CSV) into catalog records. The sheet uses plain wording, e.g.
 * "Gauge / display" and "Factory option", so people can fill it in by hand.
 */
import { list, parseCsv, parseYears } from "./catalog-tools";
import type { Catalog, Confidence, Origin, Rule, TrimRecord } from "./types";

/** Records created by the sheet carry these id prefixes, so a re-sync replaces them cleanly. */
export const SHEET_TRIM_PREFIX = "sheet-";
export const SHEET_RULE_PREFIX = "sheet-";
export const SHEET_SOURCE = "google-sheet";

export const MODEL_COLUMNS = ["manufacturer", "family", "model", "years", "engine", "track_lengths", "track_width", "verified", "source_url", "notes"];
export const EQUIPMENT_COLUMNS = ["manufacturer", "model", "years", "track_length", "equipment", "value", "comes_as", "verified", "source_url", "notes"];

export const COMES_AS: Record<string, Exclude<Origin, "aftermarket" | "unknown">> = {
  "factory standard": "factory_standard",
  standard: "factory_standard",
  "factory option": "factory_option",
  option: "factory_option",
  optional: "factory_option",
  "factory package": "factory_package",
  package: "factory_package",
  "depends on package": "factory_package",
  "dealer accessory": "dealer_accessory",
  "dealer-installed accessory": "dealer_accessory",
};

export const slug = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

const yes = (s: string | undefined) => /^(y|yes|true|1|verified|x|✓)$/i.test((s ?? "").trim());

function makeKey(c: Catalog, raw: string) {
  const s = slug(raw);
  return c.manufacturers.find((m) => m.key === s || slug(m.label) === s)?.key ?? s;
}

function featureKey(c: Catalog, raw: string) {
  const s = slug(raw);
  return c.features.find((f) => f.key === s || slug(f.label) === s)?.key;
}

export interface SheetResult {
  catalog: Catalog;
  trims: number;
  rules: number;
  newValues: string[];
  replacedSeed: string[];
  errors: string[];
}

/**
 * Apply the sheet to a catalog: replaces earlier sheet records and, for every
 * manufacturer in the sheet, any unverified seed records. Rows with problems
 * are reported and skipped; the rest still apply.
 */
export function applySheet(base: Catalog, modelsCsv: string, equipmentCsv: string, sourceUrl?: string): SheetResult {
  const c: Catalog = JSON.parse(JSON.stringify(base));
  const errors: string[] = [];
  const status = (row: Record<string, string>): Confidence => (yes(row.verified) ? "admin_verified" : "unknown");

  // ── models ──
  const trims: TrimRecord[] = [];
  parseCsv(modelsCsv).forEach((r, i) => {
    const where = `Models row ${i + 2}`;
    if (!r.model && !r.manufacturer) return; // blank line
    try {
      const make = makeKey(c, r.manufacturer ?? "");
      if (!c.manufacturers.some((m) => m.key === make)) throw new Error(`unknown manufacturer "${r.manufacturer}"`);
      if (!r.family || !r.model) throw new Error("family and model are required");
      const years = parseYears(r.years ?? "");
      if (!years.length) throw new Error("years are required");
      const width = (r.track_width ?? "").replace(/[^\d.]/g, "");
      const lengths = list(r.track_lengths).map((x) => x.replace(/[^\d.x]/gi, ""));
      if (!lengths.length) throw new Error("track_lengths are required, e.g. 146, 155");
      const trim = slug(r.model);
      trims.push({
        id: `${SHEET_TRIM_PREFIX}${make}-${trim}-${years[0]}-${years[years.length - 1]}`,
        manufacturer: make,
        family: slug(r.family),
        familyLabel: r.family.trim(),
        trim,
        trimLabel: r.model.trim(),
        years,
        engine: (r.engine ?? "").trim(),
        packages: lengths.map((l) => ({ key: l, label: width ? `${l} x ${width} in. track` : `${l} in. track` })),
        market: ["CA"],
        source: SHEET_SOURCE,
        status: status(r),
      });
    } catch (e) {
      errors.push(`${where}: ${(e as Error).message}`);
    }
  });

  const makes = new Set(trims.map((t) => t.manufacturer));
  const replacedSeed = [...makes].filter((m) => c.trims.some((t) => t.manufacturer === m && t.status === "seed_unverified"));
  // Drop earlier sheet records and unverified seed records for the makes the sheet now covers.
  c.trims = c.trims.filter((t) => !t.id.startsWith(SHEET_TRIM_PREFIX) && !(makes.has(t.manufacturer) && t.status === "seed_unverified"));
  const keptTrims = new Set(c.trims.map((t) => t.trim));
  c.rules = c.rules.filter((r) => {
    if (r.id.startsWith(SHEET_RULE_PREFIX)) return false;
    const rm = r.when.manufacturer ?? [];
    if (r.status === "seed_unverified" && rm.some((m) => makes.has(m))) {
      const rest = rm.filter((m) => !makes.has(m));
      if (!rest.length) return false;
      r.when.manufacturer = rest;
    }
    return !(r.when.trim && r.when.trim.every((t) => !keptTrims.has(t) && !trims.some((x) => x.trim === t)));
  });
  c.trims.push(...trims);

  // ── equipment ──
  const newValues: string[] = [];
  const groups = new Map<string, Rule>();
  parseCsv(equipmentCsv).forEach((r, i) => {
    const where = `Equipment row ${i + 2}`;
    if (!r.model && !r.equipment && !r.value) return;
    try {
      const make = makeKey(c, r.manufacturer ?? "");
      const trimKey = slug(r.model ?? "");
      const t = trims.find((x) => x.manufacturer === make && x.trim === trimKey);
      if (!t) throw new Error(`model "${r.model}" isn't on the Models tab`);
      const fk = featureKey(c, r.equipment ?? "");
      if (!fk) throw new Error(`unknown equipment "${r.equipment}". Use one of: ${c.features.map((f) => f.label).join(", ")}`);
      const origin = COMES_AS[(r.comes_as ?? "").trim().toLowerCase()];
      if (!origin) throw new Error(`"comes as" must be Factory standard, Factory option, Factory package or Dealer accessory`);
      const label = (r.value ?? "").trim();
      if (!label) throw new Error("value is required");
      const f = c.features.find((x) => x.key === fk)!;
      let v = f.values.find((x) => x.value === slug(label) || slug(x.label) === slug(label));
      if (!v) {
        v = { value: slug(label), label };
        f.values.push(v);
        newValues.push(`${f.label}: ${label}`);
      }
      const years = r.years?.trim() ? parseYears(r.years) : t.years;
      const bad = years.filter((y) => !t.years.includes(y));
      if (bad.length) throw new Error(`${t.trimLabel} isn't listed for ${bad.join(", ")} on the Models tab`);
      const pkg = (r.track_length ?? "").replace(/[^\d.x]/gi, "");
      if (pkg && !t.packages.some((p) => p.key === pkg)) throw new Error(`${t.trimLabel} has no ${pkg} track on the Models tab`);
      const id = `${SHEET_RULE_PREFIX}${make}-${trimKey}-${fk}-${years.join("_")}${pkg ? `-${pkg}` : ""}`.replace(/_/g, "-");
      const rule = groups.get(id) ?? {
        id,
        feature: fk,
        when: { years, manufacturer: [make], family: [t.family], trim: [trimKey], ...(pkg ? { package: [pkg] } : {}) },
        allow: [],
        source: SHEET_SOURCE,
        status: "admin_verified" as Confidence,
        note: "",
      };
      if (!rule.allow!.some((a) => a.value === v!.value)) rule.allow!.push({ value: v.value, origin });
      if (!yes(r.verified)) rule.status = "unknown";
      const n = [r.source_url, r.notes].filter(Boolean).join(" | ");
      if (n && !rule.note!.includes(n)) rule.note = [rule.note, n].filter(Boolean).join(" · ").slice(0, 600);
      groups.set(id, rule);
    } catch (e) {
      errors.push(`${where}: ${(e as Error).message}`);
    }
  });
  c.rules.push(...[...groups.values()].map((r) => (r.note ? r : { ...r, note: undefined })));

  if (!c.sources.some((s) => s.id === SHEET_SOURCE)) {
    c.sources.push({ id: SHEET_SOURCE, label: "Roost spec sheet (Google Sheets)", status: "admin_verified", url: sourceUrl, note: "Entered by hand from manufacturer spec pages." });
  } else if (sourceUrl) {
    c.sources = c.sources.map((s) => (s.id === SHEET_SOURCE ? { ...s, url: sourceUrl } : s));
  }
  return { catalog: c, trims: trims.length, rules: groups.size, newValues, replacedSeed, errors };
}

/**
 * Turn a Google Sheets link into its CSV download address. Accepts a normal
 * sheet link (shared "Anyone with the link") with the tab's #gid, or a
 * "Publish to web" CSV link.
 */
export function sheetCsvUrl(link: string): string {
  const u = new URL(link.trim());
  if (u.protocol !== "https:" || u.hostname !== "docs.google.com" || !u.pathname.startsWith("/spreadsheets/")) {
    throw new Error("Use a docs.google.com/spreadsheets link.");
  }
  if (u.pathname.includes("/pub") || u.searchParams.get("output") === "csv" || u.pathname.endsWith("/export")) return u.toString();
  const id = u.pathname.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/)?.[1];
  if (!id) throw new Error("That doesn't look like a Google Sheets link.");
  const gid = u.hash.match(/gid=(\d+)/)?.[1] ?? u.searchParams.get("gid") ?? "0";
  return `https://docs.google.com/spreadsheets/d/${id}/export?format=csv&gid=${gid}`;
}

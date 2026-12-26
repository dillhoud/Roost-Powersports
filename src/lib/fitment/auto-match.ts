/**
 * Matches a spreadsheet row ("2025 Ski-Doo Summit X with Expert Package 850 E-TEC 165") to the
 * exact catalog model and track, so uploaded sleds get their factory equipment without the dealer
 * opening the guided form. Only confident matches are filled in; anything unclear is left for the
 * dealer to finish.
 */
import { OTHER_MANUFACTURER, optionsFor, validateConfig } from "./engine";
import type { ListingFitment } from "./listing-fitment";
import { UNKNOWN, type Catalog, type FitmentAnswers, type Selection, type TrimRecord } from "./types";

export interface SledText {
  year: number;
  make: string;
  model: string;
  trim?: string;
}

export type MatchLevel =
  /** Exact model and track: ready to show buyers. */
  | "exact"
  /** Exact model, but the track couldn't be told from the text. */
  | "model"
  /** The catalog has this year and make, but the model couldn't be pinned down. */
  | "unmatched"
  /** Older year or a make the catalog doesn't cover: nothing to finish. */
  | "not_covered";

export interface SledMatch {
  level: MatchLevel;
  /** As much of the selection as could be worked out (partial when unmatched). */
  selection?: Selection;
  answers?: FitmentAnswers;
}

/** Words that don't tell trims apart (engine technology, filler). */
const STOP = new Set(["patriot", "prostar", "with", "package", "pkg", "edition", "etec", "e", "tec", "ace", "efi", "rotax", "cc", "two", "four", "stroke", "twostroke", "fourstroke", "hp", "the", "and", "in"]);

/** Lowercase, accents and trademark signs removed, hyphenated words joined ("X-RS" → "xrs"). */
export function tokens(s: string): string[] {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[®™]/g, "")
    .replace(/\([^)]*\)/g, " ")
    .replace(/([a-z0-9])-(?=[a-z0-9])/g, "$1")
    .split(/[^a-z0-9+]+/)
    .filter(Boolean);
}

const core = (label: string) => new Set(tokens(label).filter((t) => !STOP.has(t)));
const norm = (s: string) => tokens(s).join(" ");

function manufacturerFor(catalog: Catalog, make: string) {
  const n = norm(make).replace(/ /g, "");
  return catalog.manufacturers.find((m) => norm(m.label).replace(/ /g, "") === n || m.key.replace(/_/g, "") === n);
}

/** Engine words only count to tell apart trims that are otherwise the same ("600 ACE" vs "600 EFI"). */
const ENGINE = new Set(["etec", "ace", "efi", "turbo"]);

const horsepower = (s: string) => s.match(/(\d{2,3})\s*hp\b/i)?.[1];

/** The most specific trim whose distinguishing words all appear in the text; undefined if two tie. */
function bestTrim(candidates: TrimRecord[], text: Set<string>, hp?: string): TrimRecord | undefined {
  const scored = candidates
    .map((t) => {
      const need = core(t.trimLabel);
      if (!need.size || ![...need].every((w) => text.has(w))) return null;
      const engine = tokens(t.trimLabel).filter((w) => ENGINE.has(w));
      // Engine words the text contradicts rule the trim out; ones it confirms rank it higher.
      const mentioned = [...ENGINE].filter((w) => text.has(w));
      if (mentioned.some((w) => w !== "turbo" && !engine.includes(w)) && engine.some((w) => w !== "turbo")) return null;
      // Horsepower ("Neo+ 600 EFI (55 hp)" vs "(85 hp)") only when the text gives it.
      const trimHp = horsepower(t.trimLabel);
      if (hp && trimHp && hp !== trimHp) return null;
      return { t, score: need.size * 10 + engine.filter((w) => text.has(w)).length + (hp && hp === trimHp ? 1 : 0) };
    })
    .filter((x): x is { t: TrimRecord; score: number } => !!x)
    .sort((a, b) => b.score - a.score);
  if (!scored.length || (scored[1] && scored[1].score === scored[0].score)) return undefined;
  return scored[0].t;
}

/** Track length and width for a package, from its key ("154x20") or label ("154 x 20 in. track"). */
function packageSize(p: { key: string; label: string }) {
  const [len, w] = p.key.split("x");
  return { len, width: w ?? p.label.match(/\d{2,3}\s*x\s*(\d{2})/)?.[1] };
}

/** Track length (and width if given) written in the text: "154", "154x16", "154 x 16 in", '154"'. */
function trackFrom(raw: string, packages: { key: string; label: string }[]): string | undefined {
  if (packages.length === 1) return packages[0].key;
  const sized = packages.map((p) => ({ key: p.key, ...packageSize(p) }));
  const s = raw.toLowerCase().replace(/[”"]/g, " in ");
  for (const m of s.matchAll(/\b(\d{2,3})\s*(?:in\.?|inch(?:es)?)?\s*x\s*(\d{2})\b/g)) {
    const hits = sized.filter((p) => p.len === m[1] && (!p.width || p.width === m[2]));
    const exact = hits.filter((p) => p.width === m[2]);
    if (exact.length === 1) return exact[0].key;
    if (hits.length === 1) return hits[0].key;
  }
  const lengths = new Set([...s.matchAll(/\b(\d{2,3})\b/g)].map((m) => m[1]));
  const byLength = sized.filter((p) => lengths.has(p.len));
  return byLength.length === 1 ? byLength[0].key : undefined;
}

/**
 * Finds the catalog model and track for a row. Factory equipment is filled in only where the
 * catalog lists a single, standard choice; everything else stays "unknown" for the dealer to confirm.
 */
export function matchSled(catalog: Catalog, row: SledText): SledMatch {
  const maker = manufacturerFor(catalog, row.make);
  const inYear = catalog.trims.filter((t) => t.years.includes(row.year) && (!catalog.market || t.market.includes(catalog.market)));
  if (!maker || !inYear.some((t) => t.manufacturer === maker.key)) return { level: "not_covered" };

  const text = `${row.model} ${row.trim ?? ""}`;
  const trim = bestTrim(
    inYear.filter((t) => t.manufacturer === maker.key),
    // Track sizes ("146 x 16") are removed first so their "x" can't look like the "X" trim.
    new Set(tokens(text.replace(/\b\d{2,3}\s*(?:"|”|in\.?|inch(?:es)?)?\s*x\s*\d{2}\b/gi, " "))),
    horsepower(text),
  );
  if (!trim) {
    // Start the dealer off as far as the text allows: the family if exactly one is named.
    const ofMake = inYear.filter((t) => t.manufacturer === maker.key);
    const words = new Set(tokens(text));
    // "MXZ" and "MXZ Neo" both appear in "MXZ Neo": keep the most specific family.
    const named = [...new Set(ofMake.map((t) => t.family))]
      .map((f) => ({ f, label: core(ofMake.find((t) => t.family === f)!.familyLabel) }))
      .filter(({ label }) => label.size > 0 && [...label].every((w) => words.has(w)))
      .sort((x, y) => y.label.size - x.label.size);
    const family = named[0] && (!named[1] || named[0].label.size > named[1].label.size) ? named[0].f : undefined;
    return { level: "unmatched", selection: { year: row.year, manufacturer: maker.key, ...(family ? { family } : {}) } };
  }

  const packages = trim.packages.filter((p) => !p.years || p.years.includes(row.year));
  const pkg = trackFrom(text, packages);
  const selection: Selection = { year: row.year, manufacturer: maker.key, family: trim.family, trim: trim.trim, package: pkg ?? UNKNOWN };
  const factory: Record<string, string> = {};
  if (pkg) {
    for (const f of optionsFor(catalog, selection).features) {
      if (f.options.length === 1 && f.options[0].origin === "factory_standard") factory[f.key] = f.options[0].value;
    }
  }
  return { level: pkg ? "exact" : "model", selection, answers: { selection, factory, factoryAftermarket: {}, aftermarket: [] } };
}

/** The fitment to store for an uploaded sled, or null when it couldn't be matched to a model. */
export function autoFitment(catalog: Catalog, row: SledText): { match: SledMatch; fitment: ListingFitment | null } {
  const match = matchSled(catalog, row);
  if (!match.answers) return { match, fitment: null };
  const r = validateConfig(catalog, match.answers);
  if (!r.ok) return { match: { level: "unmatched" }, fitment: null };
  return {
    match,
    fitment: {
      catalogVersion: r.catalogVersion,
      source: "upload",
      answers: { ...match.answers, selection: r.selection },
      identity: r.identity,
      equipment: r.equipment,
      aftermarket: r.aftermarket,
      verification: r.verification,
    },
  };
}

/**
 * Whether a configuration the dealer saved still fits what a spreadsheet row says, so a re-upload
 * keeps it. The row only has to not contradict it: "Summit" fits a saved Summit X 165.
 */
export function rowFitsSaved(catalog: Catalog, row: SledText, saved: Selection): boolean {
  if (saved.year !== row.year) return false;
  const m = matchSled(catalog, row);
  if (m.level === "not_covered" || !m.selection) return saved.manufacturer === OTHER_MANUFACTURER || !manufacturerFor(catalog, row.make);
  const a = m.selection;
  return (
    a.manufacturer === saved.manufacturer &&
    (!a.family || a.family === saved.family) &&
    (!a.trim || a.trim === saved.trim) &&
    (!a.package || a.package === UNKNOWN || a.package === saved.package)
  );
}

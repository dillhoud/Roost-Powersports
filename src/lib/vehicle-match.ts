import { CATALOG, type Category, type VehicleModel } from "@/data/catalog";

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Brand spellings dealers commonly use. */
const MAKE_ALIASES: Record<string, string> = {
  "can am": "Can-Am",
  canam: "Can-Am",
  brp: "Can-Am",
  skidoo: "Ski-Doo",
  "ski doo": "Ski-Doo",
  "cf moto": "CFMOTO",
  cfmoto: "CFMOTO",
  arctic: "Arctic Cat",
  arcticcat: "Arctic Cat",
};

export function canonicalMake(make: string) {
  const n = norm(make);
  if (MAKE_ALIASES[n]) return MAKE_ALIASES[n];
  const known = CATALOG.find((m) => norm(m.make) === n);
  return known ? known.make : make.trim();
}

/**
 * Finds the research-catalog model a dealer's listing is, if any. Matches on the make and the
 * full catalog model name appearing in the dealer's model + trim text, preferring the longest
 * (most specific) name. Returns undefined when nothing fits — the listing just won't get a
 * deal rating or research links.
 */
export function matchCatalogModel(make: string, model: string, trim = "", category?: Category): VehicleModel | undefined {
  const mk = norm(canonicalMake(make));
  const full = norm(`${model} ${trim}`);
  // Ski-Doo puts packages mid-name ("Summit X with Expert Package 850 E-TEC"); the base model
  // ("Summit X 850 E-TEC") should still match.
  const texts = [` ${full} `, ` ${full.replace(/\bwith( [a-z0-9]+){1,3}? package\b/g, " ").replace(/ +/g, " ")} `];
  let best: VehicleModel | undefined;
  let bestLen = 0;
  for (const m of CATALOG) {
    if (norm(m.make) !== mk) continue;
    if (category && m.category !== category) continue;
    // The whole catalog name must appear ("RZR XP 1000" in "RZR XP 1000 Premium"). Partial names
    // would rate an "RZR XP Turbo" against the XP 1000's price.
    const needle = norm(m.model);
    if (texts.some((t) => t.includes(` ${needle} `)) && needle.length > bestLen) {
      best = m;
      bestLen = needle.length;
    }
  }
  return best;
}

/** Category from the many ways dealers write it. */
export function parseCategory(raw: string): Category | undefined {
  const n = norm(raw);
  if (!n) return undefined;
  if (/(^| )(atv|quad|four wheeler)( |$)/.test(n)) return "atv";
  if (/(^| )(sxs|utv|side by side|sidebyside|rov)( |$)/.test(n)) return "sxs";
  if (/(snow|sled)/.test(n)) return "snowmobile";
  if (/(moto|bike|motorcycle|dirt|street|adventure|enduro|cruiser)/.test(n)) return "motorcycle";
  return undefined;
}

import type { Category } from "@/data/catalog";

/** Type-specific spec fields. Stored in Listing.specs as { key: value }. */
export interface SpecField {
  key: string;
  label: string;
  type: "select" | "number" | "yesno";
  options?: string[];
  unit?: string;
  /** Lowercase letters-only header names accepted in a CSV. */
  csv: string[];
}

const engine: SpecField = { key: "engineCc", label: "Engine size", type: "number", unit: "cc", csv: ["engine", "enginecc", "cc", "displacement", "enginesize"] };
const drivetrain: SpecField = { key: "drivetrain", label: "Drivetrain", type: "select", options: ["2WD", "4WD", "AWD", "2WD/4WD selectable"], csv: ["drivetrain", "drive", "drivetype"] };
const winch: SpecField = { key: "winch", label: "Winch", type: "yesno", csv: ["winch"] };

export const SPEC_FIELDS: Record<Category, SpecField[]> = {
  snowmobile: [
    { key: "ridingCategory", label: "Riding category", type: "select", options: ["Trail", "Crossover", "Mountain", "Utility", "Touring", "Performance", "Youth", "Race", "Electric"], csv: ["ridingcategory", "ridingstyle", "segment", "sledtype"] },
    engine,
    { key: "trackLength", label: "Track length", type: "number", unit: "in", csv: ["tracklength", "track"] },
    { key: "trackProfile", label: "Track profile (lug height)", type: "select", options: ["1.0 in", "1.25 in", "1.35 in", "1.5 in", "1.6 in", "1.75 in", "2.0 in", "2.25 in", "2.5 in", "2.6 in", "3.0 in", "3.25 in"], csv: ["trackprofile", "lugheight", "lug"] },
    { key: "electricStart", label: "Electric start", type: "yesno", csv: ["electricstart", "estart"] },
    { key: "reverse", label: "Reverse", type: "yesno", csv: ["reverse"] },
  ],
  atv: [
    { key: "useCategory", label: "Use", type: "select", options: ["Utility", "Sport", "Youth", "2-up", "Sport utility"], csv: ["usecategory", "use", "atvtype"] },
    engine,
    drivetrain,
    { key: "powerSteering", label: "Power steering", type: "yesno", csv: ["powersteering", "eps"] },
    winch,
  ],
  sxs: [
    { key: "useCategory", label: "Use", type: "select", options: ["Utility", "Recreation", "Sport", "Crossover", "Youth"], csv: ["usecategory", "use", "sxstype", "utvtype"] },
    { key: "seating", label: "Seats", type: "select", options: ["1", "2", "3", "4", "5", "6"], csv: ["seats", "seating", "seatingcapacity", "passengers"] },
    engine,
    drivetrain,
    { key: "cargo", label: "Bed / cargo", type: "select", options: ["Cargo box", "Dump bed", "Flat bed", "Rear rack", "None"], csv: ["cargo", "bed", "bedcargo", "cargobox"] },
    winch,
    { key: "doors", label: "Doors", type: "select", options: ["None", "Half doors", "Full doors"], csv: ["doors"] },
    { key: "roof", label: "Roof", type: "select", options: ["None", "Soft top", "Hard top", "Full cab"], csv: ["roof", "top"] },
    { key: "windshield", label: "Windshield", type: "select", options: ["None", "Half", "Full", "Vented", "Glass with wiper"], csv: ["windshield", "windscreen"] },
  ],
  motorcycle: [engine],
};

export type Specs = Record<string, string | number | boolean>;

const yes = (v: string) => /^(y|yes|true|1|on)$/i.test(v);
const no = (v: string) => /^(n|no|false|0|off)$/i.test(v);

/**
 * Reads specs from form fields (`spec_<key>`) or CSV columns (any alias). Unknown select values
 * are kept as typed (trimmed) so dealer wording isn't lost; numbers must be numbers.
 */
export function parseSpecs(category: Category, raw: Record<string, string | undefined>): { specs: Specs; errors: string[] } {
  const specs: Specs = {};
  const errors: string[] = [];
  for (const f of SPEC_FIELDS[category] ?? []) {
    const keys = [`spec${f.key.toLowerCase()}`, ...f.csv];
    const v = keys.map((k) => raw[k]).find((x) => x !== undefined && String(x).trim() !== "");
    if (v === undefined) continue;
    const t = String(v).trim();
    if (f.type === "number") {
      const n = Number(t.replace(/[^\d.]/g, ""));
      if (!Number.isFinite(n) || n <= 0 || n > 10_000) errors.push(`${f.label} must be a number.`);
      else specs[f.key] = Math.round(n * 10) / 10;
    } else if (f.type === "yesno") {
      if (yes(t)) specs[f.key] = true;
      else if (no(t)) specs[f.key] = false;
    } else {
      const match = f.options?.find((o) => o.toLowerCase() === t.toLowerCase() || o.toLowerCase().replace(/[^a-z0-9]/g, "") === t.toLowerCase().replace(/[^a-z0-9]/g, ""));
      specs[f.key] = (match ?? t).slice(0, 40);
    }
  }
  return { specs, errors };
}

export function asSpecs(raw: unknown): Specs {
  return raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Specs) : {};
}

/** Label/value pairs for display, in field order. */
export function specRows(category: Category, specs: Specs): { label: string; value: string }[] {
  return (SPEC_FIELDS[category] ?? []).flatMap((f) => {
    const v = specs[f.key];
    if (v === undefined || v === "") return [];
    const value = typeof v === "boolean" ? (v ? "Yes" : "No") : f.unit ? `${v} ${f.unit}` : String(v);
    return [{ label: f.label, value }];
  });
}

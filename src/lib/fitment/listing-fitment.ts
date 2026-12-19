/**
 * Fitment on a dealer listing: checks the picker's answers against the catalog and produces
 * what the listing stores. Saved listings keep their equipment even if the catalog changes later.
 */
import { validateConfig, type ValidationResult, type Verification } from "./engine";
import type { Catalog, EquipmentEntry, FitmentAnswers, Selection } from "./types";

export interface ListingFitment {
  catalogVersion: string;
  /** "upload": filled in automatically from a spreadsheet row and not yet checked by the dealer. */
  source?: "upload" | "dealer";
  /** The picker's answers, so the dealer can edit the listing later. */
  answers: FitmentAnswers;
  identity: ValidationResult["identity"];
  equipment: EquipmentEntry[];
  aftermarket: ValidationResult["aftermarket"];
  verification: Verification;
}

/** Reads the picker's hidden JSON field. Anything malformed counts as "not filled in". */
export function readAnswers(raw: string | null | undefined): FitmentAnswers | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<FitmentAnswers>;
    if (!v || typeof v !== "object" || typeof v.selection !== "object" || !v.selection) return null;
    const obj = (x: unknown) => (x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, string>) : {});
    return {
      selection: v.selection as Selection,
      factory: obj(v.factory),
      factoryAftermarket: obj(v.factoryAftermarket),
      aftermarket: Array.isArray(v.aftermarket) ? v.aftermarket.filter((a) => a && typeof a.key === "string").slice(0, 40) : [],
    };
  } catch {
    return null;
  }
}

/**
 * Validates a snowmobile listing's fitment. Returns the record to store, or readable errors.
 * No answers (e.g. a spreadsheet upload) means no fitment and no errors.
 */
export function checkListingFitment(catalog: Catalog, raw: string | null | undefined): { fitment: ListingFitment | null; errors: string[] } {
  const answers = readAnswers(raw);
  if (!answers || answers.selection.year === undefined) return { fitment: null, errors: [] };
  const r = validateConfig(catalog, answers);
  if (!r.ok) return { fitment: null, errors: r.errors.map((e) => e.message) };
  return {
    fitment: {
      catalogVersion: r.catalogVersion,
      source: "dealer",
      answers: { ...answers, selection: r.selection },
      identity: r.identity,
      equipment: r.equipment,
      aftermarket: r.aftermarket,
      verification: r.verification,
    },
    errors: [],
  };
}

/** Reads a stored fitment back from the database's JSON column. */
export function asListingFitment(v: unknown): ListingFitment | null {
  const f = v as ListingFitment | null;
  return f && typeof f === "object" && Array.isArray(f.equipment) && f.answers ? f : null;
}

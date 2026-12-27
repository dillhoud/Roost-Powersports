import { SPEC_FIELDS, asSpecs } from "./vehicle-specs";
import type { Category } from "@/data/catalog";

/** The listing fields completeness looks at (a saved listing or a parsed form/CSV row). */
export interface CompletenessInput {
  category: string;
  year: number;
  make: string;
  model: string;
  trim: string;
  condition: string;
  price: number;
  usage: number;
  stockNumber: string | null;
  vin: string | null;
  description: string;
  photos: string[];
  colour: string;
  specs: unknown;
  serviceRecords?: string;
  serviceNotes?: string;
}

export interface Check {
  label: string;
  ok: boolean;
}

export const MIN_DESCRIPTION = 40;

/**
 * Required checks must all pass before a listing can be published; recommended ones only raise
 * the score. The score is out of 100, required items weighted double.
 */
export function completeness(l: CompletenessInput) {
  const used = l.condition !== "new";
  const required: Check[] = [
    { label: "Type, year, make and model", ok: Boolean(l.category && l.year && l.make.trim() && l.model.trim()) },
    { label: "Price", ok: l.price >= 100 },
    { label: used ? "Kilometres or hours" : "Condition", ok: used ? l.usage > 0 : true },
    { label: "Stock #", ok: Boolean(l.stockNumber?.trim()) },
    { label: "At least one photo", ok: l.photos.length > 0 },
    { label: `A description (${MIN_DESCRIPTION}+ characters)`, ok: l.description.trim().length >= MIN_DESCRIPTION },
  ];
  const specs = asSpecs(l.specs);
  const fields = SPEC_FIELDS[l.category as Category] ?? [];
  const recommended: Check[] = [
    { label: "VIN / serial", ok: Boolean(l.vin) },
    { label: "6 or more photos", ok: l.photos.length >= 6 },
    { label: "Trim / package", ok: Boolean(l.trim.trim()) },
    { label: "Colour", ok: Boolean(l.colour.trim()) },
    ...(fields.length ? [{ label: "Vehicle specs", ok: fields.filter((f) => specs[f.key] !== undefined).length >= Math.min(3, fields.length) }] : []),
    ...(used ? [{ label: "Service history", ok: l.serviceRecords === "full" || l.serviceRecords === "partial" || Boolean(l.serviceNotes?.trim()) }] : []),
  ];
  const total = required.length * 2 + recommended.length;
  const got = required.filter((c) => c.ok).length * 2 + recommended.filter((c) => c.ok).length;
  return {
    required,
    recommended,
    score: Math.round((got / total) * 100),
    canPublish: required.every((c) => c.ok),
    missing: required.filter((c) => !c.ok).map((c) => c.label),
  };
}

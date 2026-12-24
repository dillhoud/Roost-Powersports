/**
 * Which uploaded snowmobiles still need the dealer: the catalog covers the year and make, but the
 * upload couldn't tell the exact model or track.
 */
import { asListingFitment } from "./listing-fitment";
import { UNKNOWN, type Catalog } from "./types";
import { matchSled } from "./auto-match";

export type FinishReason = "model" | "track";

export const FINISH_LABEL: Record<FinishReason, string> = {
  model: "Pick the exact model",
  track: "Pick the track",
};

export function finishReason(catalog: Catalog, l: { category: string; year: number; make: string; model: string; trim?: string | null; fitment?: unknown }): FinishReason | null {
  if (l.category !== "snowmobile") return null;
  const f = asListingFitment(l.fitment);
  if (f) return f.source === "upload" && f.answers.selection.package === UNKNOWN ? "track" : null;
  return matchSled(catalog, { year: l.year, make: l.make, model: l.model, trim: l.trim ?? "" }).level === "not_covered" ? null : "model";
}

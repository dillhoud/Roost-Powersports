/**
 * Plain-language ideas for a listing, from what Roost can actually see. They're suggestions, not
 * promises: nothing here claims a change will produce views or leads.
 */
export interface SuggestionInput {
  live: boolean;
  photos: number;
  /** 0–100 from listing-completeness */
  completeness: number;
  missing: string[];
  descriptionLength: number;
  views: number;
  leads: number;
  /** "high" | "overpriced" when the asking price is above similar listings; null when not rated */
  deal: string | null;
  daysSinceUpdate: number;
  daysActive: number;
}

export interface Suggestion {
  id: "photos" | "price" | "details" | "description" | "refresh";
  text: string;
}

/** Views with no enquiries before suggesting a price/description look. */
export const QUIET_VIEWS = 20;

export function suggestionsFor(s: SuggestionInput): Suggestion[] {
  if (!s.live) return [];
  const out: Suggestion[] = [];
  if (s.photos < 6) out.push({ id: "photos", text: s.photos === 0 ? "Add photos. Buyers often skip units without them." : `Add more photos (has ${s.photos}): sides, controls, tracks or tires, any wear.` });
  if (s.deal === "high" || s.deal === "overpriced") out.push({ id: "price", text: "Review the price: it's above the median of similar listings on Roost." });
  else if (s.views >= QUIET_VIEWS && s.leads === 0) out.push({ id: "price", text: `Review the price and details: ${s.views} views but no enquiries in this period.` });
  // Photos and description have their own ideas, so they're not repeated here.
  const missing = s.missing.filter((m) => !/photo|description/i.test(m));
  if (missing.length || (s.completeness < 80 && !s.missing.length)) out.push({ id: "details", text: missing.length ? `Add missing details: ${missing.slice(0, 3).join(", ").toLowerCase()}.` : "Add more details: specs, service history, accessories." });
  if (s.descriptionLength < 150) out.push({ id: "description", text: "Expand the description: work done, what's included, why it's a good buy." });
  if (s.daysSinceUpdate > 45 && s.daysActive > 45) out.push({ id: "refresh", text: `Check it's still accurate: last updated ${s.daysSinceUpdate} days ago.` });
  return out;
}

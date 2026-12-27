/**
 * Short notices shown around the site. Admins can reword them under Admin → Disclaimers; these
 * are the defaults. Plain-language drafts written for the beta, not legal advice and not
 * reviewed by a lawyer: have them reviewed before full launch.
 */
export const DISCLAIMER_KEYS = [
  { id: "marketplace", label: "Roost's role", where: "Site footer and disclaimers page" },
  { id: "listings", label: "Dealer responsibility for listings", where: "Site footer and every listing" },
  { id: "condition", label: "Vehicle condition", where: "Every listing" },
  { id: "price", label: "Price and availability", where: "Every listing" },
  { id: "financing", label: "Financing estimates", where: "Payment estimate on listings" },
  { id: "verification", label: "VIN, lien, ownership and recall checks", where: "Every listing" },
] as const;
export type DisclaimerKey = (typeof DISCLAIMER_KEYS)[number]["id"];
export type Disclaimers = Record<DisclaimerKey, string>;

export const DEFAULT_DISCLAIMERS: Disclaimers = {
  marketplace: "Roost is an advertising marketplace for Canadian dealers. Roost doesn't own, inspect or sell the vehicles listed and isn't part of any sale; every deal is between the buyer and the dealer.",
  listings: "Listings are written by dealers, who are responsible for their accuracy.",
  condition: "Roost doesn't inspect vehicles. Inspect the unit, or have a mechanic inspect it, before you buy.",
  price: "Prices and availability are set by the dealer and can change. Confirm the all-in price, including freight, PDI, fees and taxes, with the dealer before you commit.",
  financing: "Payment figures are estimates for comparison only, not an offer or approval of credit. Rates and terms come from the lender, on approved credit.",
  verification: "Before you buy, confirm the VIN on the unit matches the paperwork, check for liens and confirm ownership (for example through your province's registry), and check for open recalls with the manufacturer or Transport Canada.",
};

/** Saved values over the defaults; blank or missing entries fall back to the default. */
export function mergeDisclaimers(saved: unknown): Disclaimers {
  const out = { ...DEFAULT_DISCLAIMERS };
  if (saved && typeof saved === "object" && !Array.isArray(saved)) {
    for (const k of DISCLAIMER_KEYS) {
      const v = (saved as Record<string, unknown>)[k.id];
      if (typeof v === "string" && v.trim()) out[k.id] = v.trim().slice(0, 1000);
    }
  }
  return out;
}

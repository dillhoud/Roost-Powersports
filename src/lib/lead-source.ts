/** Where an enquiry started. Links add ?src=<id>; anything else counts as a normal listing visit. */
export const LEAD_SOURCES = [
  { id: "listing", label: "Search / listing page" },
  { id: "featured", label: "Featured placement" },
  { id: "alert", label: "Saved-search email" },
  { id: "saved", label: "Buyer's saved listings" },
  { id: "compare", label: "Compare page" },
] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number]["id"];
export const leadSource = (s: unknown): LeadSource => (LEAD_SOURCES.find((x) => x.id === s)?.id ?? "listing");
export const leadSourceLabel = (s: string) => LEAD_SOURCES.find((x) => x.id === s)?.label ?? "Search / listing page";

import { isSearchable } from "./listing-status";

/** Where a featured unit can appear. Every placement is labelled FEATURED_LABEL on the site. */
export const PLACEMENTS = [
  { id: "home", label: "Homepage" },
  { id: "category", label: "Search results for its type" },
  { id: "showroom", label: "The dealer's showroom" },
] as const;
export type PlacementId = (typeof PLACEMENTS)[number]["id"];
export const FEATURED_LABEL = "Featured Dealer Inventory";
export const isPlacement = (s: string): s is PlacementId => PLACEMENTS.some((p) => p.id === s);

export interface PlacementWindow {
  startsAt: Date;
  endsAt: Date | null;
  endedAt: Date | null;
}

/** Prisma filter for placements running at `now` (the listing's own status is checked separately). */
export const liveWhere = (now: Date) => ({ endedAt: null, startsAt: { lte: now }, OR: [{ endsAt: null }, { endsAt: { gt: now } }] });

export type PlacementState = "scheduled" | "live" | "ended" | "not_for_sale";

/** A placement only shows while it's inside its dates AND the unit is for sale and not hidden. */
export function placementState(p: PlacementWindow, listing: { status: string; hidden: boolean }, now = new Date()): PlacementState {
  if (p.endedAt || (p.endsAt && p.endsAt <= now)) return "ended";
  if (p.startsAt > now) return "scheduled";
  return isSearchable(listing.status) && !listing.hidden ? "live" : "not_for_sale";
}

/** Checks an admin's schedule. Returns an error message, or null when it's fine. */
export function scheduleError(s: { startsAt: Date; endsAt: Date | null; status: string; hidden: boolean }, now = new Date()): string | null {
  if (Number.isNaN(s.startsAt.getTime())) return "Pick a start date.";
  if (s.endsAt && Number.isNaN(s.endsAt.getTime())) return "The end date isn't a valid date.";
  if (s.endsAt && s.endsAt <= s.startsAt) return "The end date must be after the start date.";
  if (s.endsAt && s.endsAt <= now) return "The end date is already past.";
  if (!isSearchable(s.status) || s.hidden) return "Only units that are for sale (published or sale pending) and not hidden can be featured.";
  return null;
}

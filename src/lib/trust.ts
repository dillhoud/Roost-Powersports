import type { Listing } from "./listings";

/** Within this many days counts as "recently updated". */
export const RECENT_UPDATE_DAYS = 14;

export interface Indicator {
  id: string;
  /** Fixed name, for the explanations. */
  name: string;
  label: string;
  ok: boolean;
  /** What it means, and what it doesn't. Shown under "What these mean". */
  explain: string;
}

/**
 * Trust indicators for a listing. Each one is a plain fact from the listing or the dealer's account;
 * none of them means Roost inspected or verified the vehicle (we don't).
 */
export function trustIndicators(l: Listing, now = Date.now()): Indicator[] {
  const updatedDays = Math.floor((now - new Date(l.updatedAt).getTime()) / 86_400_000);
  const photos = l.photos.length;
  const out: Indicator[] = [
    {
      id: "dealer",
      name: "Verified dealer",
      label: l.dealerVerified ? "Verified dealer" : "Dealer not yet verified",
      ok: Boolean(l.dealerVerified),
      explain: "A verified dealer is a dealership whose business details Roost has checked. It's a check of the business, not of this vehicle.",
    },
    {
      id: "complete",
      name: "Listing details complete",
      label: l.detailsComplete ? "Listing details complete" : "Some details missing",
      ok: Boolean(l.detailsComplete),
      explain: "The dealer filled in every detail we ask for: VIN, trim, colour, specs, 6+ photos, description and (for used units) service history.",
    },
    {
      id: "vin",
      name: "VIN supplied",
      label: l.vin ? "VIN supplied" : "No VIN listed",
      ok: Boolean(l.vin),
      explain: "The dealer entered the VIN or serial number. We show only the last 6 characters, and Roost hasn't checked it. Ask the dealer for the full VIN to run a recall or history check.",
    },
    ...(l.condition === "used"
      ? [{
          id: "service",
      name: "Service records supplied",
          label: l.serviceInfo ? "Service records supplied" : "No service records listed",
          ok: Boolean(l.serviceInfo),
          explain: "The dealer says service records or history are available for this unit. Roost hasn't seen them, so ask for copies.",
        }]
      : []),
    {
      id: "photos",
      name: "Photo count",
      label: `${photos} photo${photos === 1 ? "" : "s"}`,
      ok: photos >= 6,
      explain: "How many photos the dealer posted. Six or more usually shows every side and the controls.",
    },
    {
      id: "updated",
      name: "Recently updated",
      label: updatedDays <= RECENT_UPDATE_DAYS ? `Updated ${updatedDays <= 0 ? "today" : `${updatedDays} day${updatedDays === 1 ? "" : "s"} ago`}` : `Last updated ${updatedDays} days ago`,
      ok: updatedDays <= RECENT_UPDATE_DAYS,
      explain: `When the dealer last changed this listing. Within ${RECENT_UPDATE_DAYS} days counts as recent.`,
    },
  ];
  if (l.completeness !== undefined) {
    out.push({
      id: "score",
      name: "Completeness score",
      label: `Completeness ${l.completeness}/100`,
      ok: l.completeness >= 80,
      explain: "How much of the listing is filled in. Required details count double. It measures the listing, not the vehicle's condition.",
    });
  }
  return out;
}

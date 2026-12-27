import "server-only";
import { prisma } from "./db";

/** Ends a listing's running and scheduled placements (it was sold, paused, hidden or removed). */
export async function endPlacements(listingIds: string[], reason: string) {
  if (!listingIds.length) return 0;
  const r = await prisma.featuredPlacement
    .updateMany({ where: { listingId: { in: listingIds }, endedAt: null }, data: { endedAt: new Date(), endedReason: reason.slice(0, 200) } })
    .catch((e) => (console.error("Ending featured placements failed", e), { count: 0 }));
  return r.count;
}

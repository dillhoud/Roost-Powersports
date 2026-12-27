import "server-only";
import { cache } from "react";
import { hasDb, prisma } from "./db";
import { isSearchable } from "./listing-status";
import { WINDOW_DAYS, groupKey, type Observation } from "./price-intel";

/**
 * Record the asking price of each listing that is public right now, if it's new or changed since
 * the last observation. Safe to call after any listing write: unchanged listings are skipped.
 */
export async function observePrices(ids: string[]) {
  if (!hasDb || !ids.length) return;
  try {
    const rows = await prisma.listing.findMany({
      where: { id: { in: ids }, hidden: false, dealer: { active: true } },
      include: { dealer: { select: { province: true, city: true } }, observations: { orderBy: { observedAt: "desc" }, take: 1, select: { price: true } } },
    });
    const data = rows
      .filter((r) => isSearchable(r.status) && (r.salePrice ?? r.price) > 0 && r.observations[0]?.price !== (r.salePrice ?? r.price))
      .map((r) => ({
        listingId: r.id,
        dealerId: r.dealerId,
        price: r.salePrice ?? r.price,
        year: r.year,
        make: r.make,
        model: r.model,
        trim: r.trim,
        modelSlug: r.modelSlug,
        category: r.category,
        condition: r.condition,
        usage: r.usage,
        province: r.dealer.province,
        city: r.dealer.city,
        groupKey: groupKey(r),
      }));
    if (data.length) await prisma.priceObservation.createMany({ data });
  } catch (e) {
    // Price intelligence must never block a dealer's save.
    console.error("observePrices failed", e);
  }
}

/** Observations inside the comparison window, once per request. */
export const recentObservations = cache(async (): Promise<Observation[]> => {
  if (!hasDb) return [];
  return prisma.priceObservation.findMany({
    where: { observedAt: { gte: new Date(Date.now() - WINDOW_DAYS * 86_400_000) } },
    select: { listingId: true, observedAt: true, price: true, year: true, usage: true, category: true, groupKey: true },
    orderBy: { observedAt: "desc" },
    take: 50_000,
  });
});

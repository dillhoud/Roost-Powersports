import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { toListings, livePlacements } from "./inventory";
import { completeness } from "./listing-completeness";
import { isSearchable } from "./listing-status";
import { suggestionsFor, QUIET_VIEWS, type Suggestion } from "./listing-suggestions";
import { averageResponseHours, rangeStart, type Range } from "./analytics-range";
import type { MarketPosition } from "./price-intel";

const DAY = 86_400_000;
const PER_LISTING = ["listing_view", "listing_save", "compare_add", "lead_submit", "phone_click", "email_click"] as const;

export interface ListingPerf {
  id: string;
  title: string;
  stockNumber: string | null;
  category: string;
  status: string;
  live: boolean;
  price: number;
  views: number;
  visitors: number;
  saves: number;
  compares: number;
  leads: number;
  phone: number;
  email: number;
  daysActive: number;
  priceChanges: number;
  reducedBy: number;
  market: MarketPosition | undefined;
  updatedAt: Date;
  listedAt: Date;
  featured: boolean;
  suggestions: Suggestion[];
}

export type Tally = [string, number][];
const tally = (xs: string[]): Tally => [...xs.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1]);

/**
 * Everything on the dealer analytics page, for one dealership and date range. Only that dealer's
 * own listings, leads and events are read (plus anonymous, platform-wide search counts).
 */
export async function dealerAnalytics(dealerId: string, range: Range, now = new Date()) {
  const since = rangeStart(range, now);
  const inRange = since ? { gte: since } : undefined;
  const [rows, events, visitorRows, leads, newLeads, searchEvents] = await Promise.all([
    prisma.listing.findMany({ where: { dealerId }, include: { dealer: true, placements: livePlacements(now) }, orderBy: { listedAt: "asc" } }),
    prisma.analyticsEvent.groupBy({ by: ["listingId", "name"], where: { dealerId, name: { in: [...PER_LISTING] }, listingId: { not: null }, ...(inRange ? { createdAt: inRange } : {}) }, _count: true }),
    prisma.$queryRaw<{ listingId: string | null; n: bigint }[]>`
      SELECT "listingId", COUNT(DISTINCT "session") AS n FROM "AnalyticsEvent"
      WHERE "dealerId" = ${dealerId} AND "name" = 'listing_view' AND "session" <> '' ${since ? Prisma.sql`AND "createdAt" >= ${since}` : Prisma.empty}
      GROUP BY ROLLUP("listingId")`,
    prisma.lead.findMany({ where: { dealerId, ...(inRange ? { createdAt: inRange } : {}) }, select: { id: true, listingId: true, status: true, source: true, createdAt: true, respondedAt: true, listing: { select: { category: true } } } }),
    prisma.lead.count({ where: { dealerId, status: "new" } }),
    // Platform-wide buyer searches (no personal data) for the makes and models this dealer sells.
    prisma.analyticsEvent.findMany({ where: { name: "search", ...(inRange ? { createdAt: inRange } : {}) }, select: { props: true }, orderBy: { createdAt: "desc" }, take: 20_000 }),
  ]);

  const count = new Map<string, Record<string, number>>();
  for (const e of events) {
    const m = count.get(e.listingId!) ?? {};
    m[e.name] = e._count;
    count.set(e.listingId!, m);
  }
  const visitors = new Map(visitorRows.filter((r) => r.listingId).map((r) => [r.listingId!, Number(r.n)]));
  const uniqueVisitors = Number(visitorRows.find((r) => r.listingId === null)?.n ?? 0);
  const leadsBy = new Map<string, number>();
  for (const l of leads) if (l.listingId) leadsBy.set(l.listingId, (leadsBy.get(l.listingId) ?? 0) + 1);

  const listings = await toListings(rows);
  const perf: ListingPerf[] = rows.map((r, i) => {
    const l = listings[i];
    const c = count.get(r.id) ?? {};
    const live = isSearchable(r.status) && !r.hidden;
    const hist = Array.isArray(r.priceHistory) ? (r.priceHistory as { price: number }[]) : [];
    const end = r.soldAt ?? now;
    const views = c.listing_view ?? 0;
    const leadCount = leadsBy.get(r.id) ?? 0;
    const done = completeness(r);
    const daysActive = live || r.soldAt ? Math.max(0, Math.round((end.getTime() - r.listedAt.getTime()) / DAY)) : 0;
    return {
      id: r.id,
      title: `${r.year} ${r.make} ${r.model} ${r.trim}`.trim(),
      stockNumber: r.stockNumber,
      category: r.category,
      status: r.status,
      live,
      price: r.salePrice ?? r.price,
      views,
      visitors: visitors.get(r.id) ?? 0,
      saves: c.listing_save ?? 0,
      compares: c.compare_add ?? 0,
      leads: leadCount,
      phone: c.phone_click ?? 0,
      email: c.email_click ?? 0,
      daysActive,
      priceChanges: Math.max(0, hist.length - 1),
      reducedBy: hist.length > 1 ? Math.max(0, hist[0].price - (r.salePrice ?? r.price)) : 0,
      market: l.market,
      updatedAt: r.updatedAt,
      listedAt: r.listedAt,
      featured: Boolean(l.featuredIn?.length),
      suggestions: suggestionsFor({
        live,
        photos: r.photos.length,
        completeness: done.score,
        missing: done.missing,
        descriptionLength: r.description.trim().length,
        views,
        leads: leadCount,
        deal: l.deal,
        daysSinceUpdate: Math.round((now.getTime() - r.updatedAt.getTime()) / DAY),
        daysActive,
      }),
    };
  });

  const live = perf.filter((p) => p.live);
  const sum = (k: keyof ListingPerf) => perf.reduce((s, p) => s + (p[k] as number), 0);
  const statusCount = (...s: string[]) => rows.filter((r) => s.includes(r.status)).length;

  // Most-searched makes/models, limited to the makes this dealer actually stocks.
  const stockedMakes = new Set(rows.map((r) => r.make.toLowerCase()));
  const searched = searchEvents.map((e) => (e.props ?? {}) as { makes?: string[]; models?: string[] });
  const searchedMakes = tally(searched.flatMap((p) => (Array.isArray(p.makes) ? p.makes : [])).filter((m) => stockedMakes.has(m.toLowerCase()))).slice(0, 8);
  const stockedModels = new Set(rows.flatMap((r) => (r.modelSlug ? [r.modelSlug] : [])));
  const searchedModels = tally(searched.flatMap((p) => (Array.isArray(p.models) ? p.models : [])).filter((m) => stockedModels.has(m))).slice(0, 8);

  const byCat = new Map<string, number>();
  for (const p of perf) byCat.set(p.category, (byCat.get(p.category) ?? 0) + p.views);
  const savedModels = new Map<string, number>();
  for (const p of perf) if (p.saves) { const k = p.title.replace(/^\d{4} /, ""); savedModels.set(k, (savedModels.get(k) ?? 0) + p.saves); }

  return {
    since,
    counts: {
      active: statusCount("published", "pending_sale"),
      published: statusCount("published"),
      drafts: statusCount("draft"),
      sold: since ? rows.filter((r) => r.status === "sold" && r.soldAt && r.soldAt >= since).length : statusCount("sold"),
      inReview: statusCount("pending_review"),
      views: sum("views"),
      uniqueVisitors,
      saves: sum("saves"),
      compares: sum("compares"),
      leads: leads.length,
      newLeads,
      phone: sum("phone"),
      email: sum("email"),
      noViews: live.filter((p) => p.views === 0).length,
      viewsNoLeads: live.filter((p) => p.views > 0 && p.leads === 0).length,
    },
    response: averageResponseHours(leads),
    perf,
    inventory: {
      oldest: [...live].sort((a, b) => a.listedAt.getTime() - b.listedAt.getTime()).slice(0, 5),
      noViews: live.filter((p) => p.views === 0).sort((a, b) => b.daysActive - a.daysActive).slice(0, 8),
      quiet: live.filter((p) => p.views >= QUIET_VIEWS && p.leads === 0).sort((a, b) => b.views - a.views).slice(0, 8),
      reduced: perf.filter((p) => p.reducedBy > 0 && p.live).sort((a, b) => b.reducedBy - a.reducedBy).slice(0, 8),
      categories: [...byCat].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]),
      savedModels: [...savedModels].sort((a, b) => b[1] - a[1]).slice(0, 8),
      searchedMakes,
      searchedModels,
      searchCount: searched.length,
    },
    leadStats: {
      byListing: perf.filter((p) => p.leads).sort((a, b) => b.leads - a.leads).slice(0, 10).map((p) => [p.title, p.leads] as [string, number]),
      byCategory: tally(leads.map((l) => l.listing?.category ?? "other")),
      byStatus: tally(leads.map((l) => l.status)),
      bySource: tally(leads.map((l) => l.source)),
    },
  };
}
export type DealerAnalytics = Awaited<ReturnType<typeof dealerAnalytics>>;

import { requireMember } from "@/lib/dealer-auth";
import { can } from "@/lib/dealer-roles";
import { prisma } from "@/lib/db";
import { dealerAnalytics } from "@/lib/dealer-analytics";
import { parseRange } from "@/lib/analytics-range";
import { DealerAnalyticsView } from "@/components/DealerAnalyticsView";

/** The signed-in dealership's own analytics (any role can look; nothing here changes data). */
export default async function DealerAnalyticsPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const m = await requireMember();
  const range = parseRange((await searchParams).range);
  const [a, placements] = await Promise.all([
    dealerAnalytics(m.dealer.id, range),
    prisma.featuredPlacement.findMany({ where: { dealerId: m.dealer.id }, include: { listing: { select: { id: true, year: true, make: true, model: true, trim: true, status: true, hidden: true } } }, orderBy: { startsAt: "desc" }, take: 20 }),
  ]);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Analytics</h1>
        <p className="mt-1 text-sm text-zinc-500">How {m.dealer.name}&apos;s units are doing on Roost. Only your own listings and leads.</p>
      </div>
      <DealerAnalyticsView a={a} range={range} base="/dealer/analytics" listingHref={(id) => `/dealer/inventory/${id}`} placements={placements} showLeadLinks={can(m.role, "view_leads")} />
    </div>
  );
}

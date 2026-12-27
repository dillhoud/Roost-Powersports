import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { hasDb, prisma } from "@/lib/db";
import { dealerAnalytics } from "@/lib/dealer-analytics";
import { parseRange } from "@/lib/analytics-range";
import { DealerAnalyticsView } from "@/components/DealerAnalyticsView";

/** Any dealership's analytics, for Roost admins (the same view the dealer sees). */
export default async function AdminDealerAnalytics({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ range?: string }> }) {
  if (!hasDb) redirect("/admin");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const dealer = await prisma.dealer.findUnique({ where: { id }, select: { id: true, name: true } });
  if (!dealer) notFound();
  const range = parseRange(sp.range);
  const [a, placements] = await Promise.all([
    dealerAnalytics(dealer.id, range),
    prisma.featuredPlacement.findMany({ where: { dealerId: dealer.id }, include: { listing: { select: { id: true, year: true, make: true, model: true, trim: true, status: true, hidden: true } } }, orderBy: { startsAt: "desc" }, take: 20 }),
  ]);
  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/analytics" className="text-xs font-bold uppercase tracking-wider text-zinc-500 hover:text-white">← Analytics</Link>
        <h1 className="font-display mt-2 text-4xl font-bold uppercase italic tracking-tight text-white">{dealer.name}</h1>
        <p className="mt-1 text-sm text-zinc-500">The dealer sees this same page in their portal. <Link href={`/admin/dealers/${dealer.id}`} className="text-brand-400 hover:underline">Dealer record</Link></p>
      </div>
      <DealerAnalyticsView a={a} range={range} base={`/admin/analytics/dealers/${dealer.id}`} listingHref={(lid) => `/admin/listings/${lid}`} placements={placements} showLeadLinks={false} />
    </div>
  );
}

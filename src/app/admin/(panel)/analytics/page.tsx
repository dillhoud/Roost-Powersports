import Link from "next/link";
import { redirect } from "next/navigation";
import { hasDb, prisma } from "@/lib/db";
import { EVENT_LABEL, type EventName } from "@/lib/analytics-events";
import { daysAgo, num } from "@/lib/format";

/** Usage counts from Roost's own event log (no third-party analytics). */
export default async function AdminAnalytics({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  if (!hasDb) redirect("/admin");
  const days = (await searchParams).days === "30" ? 30 : 7;
  const since = daysAgo(days);
  const prev = daysAgo(2 * days);
  const [now, before, sessions, topListings, topDealers, noResults, filterRows] = await Promise.all([
    prisma.analyticsEvent.groupBy({ by: ["name"], where: { createdAt: { gte: since } }, _count: true }),
    prisma.analyticsEvent.groupBy({ by: ["name"], where: { createdAt: { gte: prev, lt: since } }, _count: true }),
    prisma.analyticsEvent.findMany({ where: { createdAt: { gte: since }, session: { not: "" } }, distinct: ["session"], select: { session: true } }),
    prisma.analyticsEvent.groupBy({ by: ["listingId"], where: { name: "listing_view", createdAt: { gte: since }, listingId: { not: null } }, _count: true, orderBy: { _count: { listingId: "desc" } }, take: 10 }),
    prisma.analyticsEvent.groupBy({ by: ["dealerId"], where: { name: { in: ["lead_submit", "phone_click", "email_click"] }, createdAt: { gte: since }, dealerId: { not: null } }, _count: true, orderBy: { _count: { dealerId: "desc" } }, take: 10 }),
    prisma.analyticsEvent.findMany({ where: { name: "no_results", createdAt: { gte: since } }, orderBy: { createdAt: "desc" }, take: 15, select: { props: true, createdAt: true } }),
    prisma.analyticsEvent.findMany({ where: { name: "filter_use", createdAt: { gte: since } }, select: { props: true }, take: 5000 }),
  ]);
  const count = (rows: { name: string; _count: number }[], n: string) => rows.find((r) => r.name === n)?._count ?? 0;
  const [listings, dealers] = await Promise.all([
    prisma.listing.findMany({ where: { id: { in: topListings.flatMap((t) => (t.listingId ? [t.listingId] : [])) } }, select: { id: true, year: true, make: true, model: true } }),
    prisma.dealer.findMany({ where: { id: { in: topDealers.flatMap((t) => (t.dealerId ? [t.dealerId] : [])) } }, select: { id: true, name: true } }),
  ]);
  const filterCounts = new Map<string, number>();
  for (const r of filterRows) for (const k of ((r.props as { added?: string[] })?.added ?? [])) filterCounts.set(k, (filterCounts.get(k) ?? 0) + 1);
  const topFilters = [...filterCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);

  const allDealers = await prisma.dealer.findMany({ select: { id: true, name: true, city: true, province: true }, orderBy: { name: "asc" } });
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Analytics</h1>
          <p className="mt-1 text-sm text-zinc-500">Roost&apos;s own counts. No cookies or IP addresses. {num(sessions.length)} visits in the last {days} days.</p>
        </div>
        <div className="flex gap-2 text-sm">
          {[7, 30].map((d) => <Link key={d} href={`/admin/analytics?days=${d}`} className={`chip ${d === days ? "border-brand-500 text-white" : ""}`}>Last {d} days</Link>)}
        </div>
      </div>
      <details className="card p-4 text-sm">
        <summary className="cursor-pointer font-semibold text-white">Analytics for one dealer ({allDealers.length})</summary>
        <p className="mt-1 text-xs text-zinc-500">The same page each dealer sees in their portal.</p>
        <ul className="mt-3 grid gap-x-6 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-3">
          {allDealers.map((d) => <li key={d.id}><Link href={`/admin/analytics/dealers/${d.id}`} className="text-zinc-300 hover:text-brand-400">{d.name}</Link> <span className="text-xs text-zinc-600">{d.city}, {d.province}</span></li>)}
        </ul>
      </details>
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {(Object.keys(EVENT_LABEL) as EventName[]).map((n) => {
          const c = count(now, n), p = count(before, n);
          return (
            <div key={n} className="card p-4">
              <div className="text-xs text-zinc-500">{EVENT_LABEL[n]}</div>
              <div className="mt-1 font-display text-3xl font-bold italic tabular-nums text-white">{num(c)}</div>
              <div className={`text-xs ${c >= p ? "text-emerald-400" : "text-amber-300"}`}>{p ? `${c >= p ? "▲" : "▼"} from ${num(p)}` : "previous period: 0"}</div>
            </div>
          );
        })}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card p-5 text-sm">
          <h2 className="font-semibold text-white">Most-viewed listings</h2>
          <ol className="mt-3 space-y-1.5">
            {topListings.map((t) => {
              const l = listings.find((x) => x.id === t.listingId);
              return <li key={t.listingId} className="flex justify-between gap-3"><Link href={`/admin/listings/${t.listingId}`} className="truncate text-zinc-300 hover:text-brand-400">{l ? `${l.year} ${l.make} ${l.model}` : "Deleted listing"}</Link><span className="tabular-nums text-zinc-500">{t._count}</span></li>;
            })}
            {topListings.length === 0 && <li className="text-zinc-500">No views yet.</li>}
          </ol>
        </section>
        <section className="card p-5 text-sm">
          <h2 className="font-semibold text-white">Dealers buyers contacted</h2>
          <p className="text-xs text-zinc-500">Enquiries plus phone and email clicks</p>
          <ol className="mt-3 space-y-1.5">
            {topDealers.map((t) => <li key={t.dealerId} className="flex justify-between gap-3"><Link href={`/admin/dealers/${t.dealerId}`} className="truncate text-zinc-300 hover:text-brand-400">{dealers.find((d) => d.id === t.dealerId)?.name ?? "Deleted dealer"}</Link><span className="tabular-nums text-zinc-500">{t._count}</span></li>)}
            {topDealers.length === 0 && <li className="text-zinc-500">No contacts yet.</li>}
          </ol>
        </section>
        <section className="card p-5 text-sm">
          <h2 className="font-semibold text-white">Filters buyers use</h2>
          <ol className="mt-3 space-y-1.5">
            {topFilters.map(([k, c]) => <li key={k} className="flex justify-between gap-3"><span className="text-zinc-300">{k.replace(/^sp_/, "spec: ")}</span><span className="tabular-nums text-zinc-500">{c}</span></li>)}
            {topFilters.length === 0 && <li className="text-zinc-500">No filter use yet.</li>}
          </ol>
        </section>
      </div>
      <section className="card p-5 text-sm">
        <h2 className="font-semibold text-white">Recent searches with no results</h2>
        <p className="text-xs text-zinc-500">What buyers wanted but couldn&apos;t find: useful when talking to dealers.</p>
        <ul className="mt-3 space-y-1">
          {noResults.map((r, i) => {
            const p = r.props as { filters?: string[]; category?: string; q?: string };
            return <li key={i} className="text-zinc-300"><span className="text-zinc-500">{r.createdAt.toISOString().slice(0, 16).replace("T", " ")}</span> · {p.category ?? "any type"}{p.q ? ` · "${p.q}"` : ""} · filters: {p.filters?.join(", ") || "none"}</li>;
          })}
          {noResults.length === 0 && <li className="text-zinc-500">None. Every search found something.</li>}
        </ul>
      </section>
    </div>
  );
}

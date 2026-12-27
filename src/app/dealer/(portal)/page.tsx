import Link from "next/link";
import { requireDealer } from "@/lib/dealer-auth";
import { prisma } from "@/lib/db";
import { toListings } from "@/lib/inventory";
import { cad, daysAgo, num } from "@/lib/format";
import { DealBadge } from "@/components/DealBadge";
import { FINISH_LABEL, finishReason } from "@/lib/fitment/finish";
import { getLiveCatalog } from "@/lib/fitment/store";
import { ProfileCard } from "./ProfileCard";

export default async function DealerDashboard({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const dealer = await requireDealer();
  const sp = await searchParams;
  const since = daysAgo(30);
  const [rows, leads30, newLeads, recentLeads, leadCounts] = await Promise.all([
    prisma.listing.findMany({ where: { dealerId: dealer.id, status: { in: ["published", "pending_sale"] } }, include: { dealer: true } }),
    prisma.lead.count({ where: { dealerId: dealer.id, createdAt: { gte: since } } }),
    prisma.lead.count({ where: { dealerId: dealer.id, status: "new" } }),
    prisma.lead.findMany({ where: { dealerId: dealer.id }, orderBy: { createdAt: "desc" }, take: 5, include: { listing: true } }),
    prisma.lead.groupBy({ by: ["listingId"], where: { dealerId: dealer.id }, _count: true }),
  ]);
  const leadsBy = new Map(leadCounts.map((g) => [g.listingId, g._count]));
  const live = await toListings(rows);
  const views = rows.reduce((s, r) => s + r.views, 0);
  const highPriced = live.filter((l) => l.deal === "high" || l.deal === "overpriced").sort((a, b) => a.savings - b.savings);
  const noPhotos = live.filter((l) => l.photos.length === 0);
  const quiet = live.filter((l) => (l.views ?? 0) >= 25 && !leadsBy.get(l.id)).sort((a, b) => (b.views ?? 0) - (a.views ?? 0));
  const rated = live.filter((l) => l.deal);
  const sledRows = rows.filter((r) => r.category === "snowmobile");
  const catalog = sledRows.length ? await getLiveCatalog() : null;
  const toFinish = catalog ? sledRows.flatMap((r) => { const why = finishReason(catalog, r); return why ? [{ r, why }] : []; }) : [];
  const goodDeals = rated.filter((l) => l.deal === "great" || l.deal === "good").length;

  return (
    <div className="space-y-10">
      {sp.welcome && (
        <div className="card border-brand-500/40 p-5 text-sm text-zinc-300">
          <b className="text-white">Welcome to Roost.</b> Start by <Link href="/dealer/settings" className="text-brand-400 underline">changing your password</Link> and checking your dealership details, then{" "}
          <Link href="/dealer/inventory/new" className="text-brand-400 underline">add a unit</Link> or <Link href="/dealer/upload" className="text-brand-400 underline">upload your inventory</Link>.
        </div>
      )}
      <div>
        <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Dashboard</h1>
        <p className="mt-1 text-sm text-zinc-500">How your inventory is doing on Roost.</p>
      </div>

      <ProfileCard dealer={dealer} />

      <div className="grid gap-px overflow-hidden rounded-sm border border-carbon-800 bg-carbon-800 sm:grid-cols-2 lg:grid-cols-4">
        <Stat n={live.length} label="Units live" href="/dealer/inventory" />
        <Stat n={views} label="Listing views (all time)" href="/dealer/inventory?sort=views" />
        <Stat n={leads30} label="Leads, last 30 days" href="/dealer/leads" />
        <Stat n={newLeads} label="Leads to answer" href="/dealer/leads?status=new" highlight />
      </div>

      {live.length === 0 ? (
        <div className="card p-8 text-center">
          <p className="text-zinc-300">You don&apos;t have any units live yet.</p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <Link href="/dealer/inventory/new" className="btn-primary">Add a unit</Link>
            <Link href="/dealer/upload" className="btn-ghost">Upload a spreadsheet</Link>
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Recent leads" link={{ href: "/dealer/leads", label: "All leads" }} empty="No leads yet. Units with photos and a fair price get the most enquiries.">
            {recentLeads.map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span className="min-w-0">
                  <span className="block truncate font-medium text-zinc-200">{l.name} {l.status === "new" && <span className="ml-1 rounded-sm bg-brand-500 px-1.5 text-[10px] font-bold uppercase text-white">New</span>}</span>
                  <span className="block truncate text-xs text-zinc-500">{l.listing ? `${l.listing.year} ${l.listing.make} ${l.listing.model}` : "General enquiry"}</span>
                </span>
                <span className="shrink-0 text-xs text-zinc-500">{ago(l.createdAt)}</span>
              </li>
            ))}
          </Panel>

          <Panel title="Pricing vs. market" empty="">
            <li className="py-3 text-sm text-zinc-400">
              {rated.length ? (
                <>
                  <b className="text-white">{goodDeals}</b> of {rated.length} rated units show as a <b className="text-emerald-400">Good</b> or <b className="text-emerald-400">Great Deal</b>.
                  Buyers can filter by deal rating, so these get seen first.
                </>
              ) : (
                <>None of your units have enough comparable listings on Roost yet (at least 5 similar units), so they don&apos;t have deal ratings.</>
              )}
            </li>
            {highPriced.slice(0, 4).map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <Link href={`/dealer/inventory/${l.id}`} className="min-w-0 truncate text-zinc-200 hover:text-brand-400">{l.year} {l.model.make} {l.model.model} {l.trim}</Link>
                <span className="flex shrink-0 items-center gap-2">
                  <DealBadge deal={l.deal!} />
                  <span className="text-xs text-zinc-500">{cad(-l.savings)} over the median of {l.market?.status === "ok" ? l.market.count : ""} similar</span>
                </span>
              </li>
            ))}
          </Panel>

          {toFinish.length > 0 && (
            <Panel title={`Finish sled details (${toFinish.length})`} link={{ href: "/dealer/inventory?finish=1", label: "See all" }} empty="">
              <li className="py-2 text-xs text-zinc-500">We couldn&apos;t tell the exact model or track from your upload. Pick it so buyers see the right factory equipment.</li>
              {toFinish.slice(0, 6).map(({ r, why }) => (
                <li key={r.id} className="flex justify-between gap-3 py-2.5 text-sm">
                  <Link href={`/dealer/inventory/${r.id}`} className="min-w-0 truncate text-zinc-200 hover:text-brand-400">{r.year} {r.make} {r.model} {r.trim}{r.stockNumber && <span className="text-zinc-500"> · #{r.stockNumber}</span>}</Link>
                  <span className="shrink-0 text-xs text-brand-300">{FINISH_LABEL[why]}</span>
                </li>
              ))}
            </Panel>
          )}

          {noPhotos.length > 0 && (
            <Panel title={`No photos (${noPhotos.length})`} empty="">
              <li className="py-2 text-xs text-zinc-500">Listings with photos get far more clicks. Add a few to these.</li>
              {noPhotos.slice(0, 6).map((l) => (
                <li key={l.id} className="py-2.5 text-sm">
                  <Link href={`/dealer/inventory/${l.id}`} className="text-zinc-200 hover:text-brand-400">{l.year} {l.model.make} {l.model.model} {l.trim}{l.stockNumber && <span className="text-zinc-500"> · #{l.stockNumber}</span>}</Link>
                </li>
              ))}
            </Panel>
          )}

          {quiet.length > 0 && (
            <Panel title="Lots of views, no leads" empty="">
              <li className="py-2 text-xs text-zinc-500">People are looking but not asking. Check the price, photos and description.</li>
              {quiet.slice(0, 6).map((l) => (
                <li key={l.id} className="flex justify-between gap-3 py-2.5 text-sm">
                  <Link href={`/dealer/inventory/${l.id}`} className="min-w-0 truncate text-zinc-200 hover:text-brand-400">{l.year} {l.model.make} {l.model.model}</Link>
                  <span className="shrink-0 text-xs text-zinc-500">{num(l.views ?? 0)} views</span>
                </li>
              ))}
            </Panel>
          )}
        </div>
      )}
      <p className="text-xs text-zinc-600">Deal ratings compare your price with our estimate for that model, year and hours/km. They show only for models in our research catalog.</p>
    </div>
  );
}

function ago(d: Date) {
  const mins = Math.round((Date.now() - d.getTime()) / 60_000);
  if (mins < 60) return `${mins}m ago`;
  if (mins < 60 * 24) return `${Math.round(mins / 60)}h ago`;
  return `${Math.round(mins / 1440)}d ago`;
}

function Stat({ n, label, href, highlight }: { n: number; label: string; href: string; highlight?: boolean }) {
  return (
    <Link href={href} className="bg-carbon-900 p-5 transition hover:bg-carbon-850">
      <div className={`font-display text-4xl font-bold italic tabular-nums ${highlight && n > 0 ? "text-brand-400" : "text-white"}`}>{num(n)}</div>
      <div className="eyebrow mt-1 text-zinc-500">{label}</div>
    </Link>
  );
}

function Panel({ title, link, empty, children }: { title: string; link?: { href: string; label: string }; empty: string; children: React.ReactNode }) {
  const items = Array.isArray(children) ? children.flat().filter(Boolean) : children ? [children] : [];
  return (
    <section className="card min-w-0 p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-white">{title}</h2>
        {link && <Link href={link.href} className="text-xs font-bold uppercase tracking-wider text-zinc-500 hover:text-white">{link.label} →</Link>}
      </div>
      {items.length ? <ul className="mt-2 divide-y divide-carbon-800">{children}</ul> : <p className="mt-3 text-sm text-zinc-500">{empty}</p>}
    </section>
  );
}

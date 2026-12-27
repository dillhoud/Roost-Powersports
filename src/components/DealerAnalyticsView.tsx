import Link from "next/link";
import { getModel, categoryLabel, type Category } from "@/data/catalog";
import { DEAL_RATINGS } from "@/lib/listings";
import { RANGES, MIN_RESPONSES, formatHours, type Range } from "@/lib/analytics-range";
import type { DealerAnalytics, ListingPerf, Tally } from "@/lib/dealer-analytics";
import { leadSourceLabel } from "@/lib/lead-source";
import { STATUS_LABEL } from "@/lib/listing-status";
import { cad, num, shortDate } from "@/lib/format";
import { FeaturedPerformance } from "./FeaturedPerformance";

type Placements = Parameters<typeof FeaturedPerformance>[0]["rows"];
const LEAD_STATUS: Record<string, string> = { new: "New", contacted: "Contacted", in_progress: "In progress", sold: "Sold", closed: "Closed", spam: "Spam" };
const day = (d: Date) => shortDate(d.toISOString().slice(0, 10));

function market(p: ListingPerf) {
  if (!p.live) return <span className="text-zinc-600">—</span>;
  if (p.market?.status !== "ok") return <span className="text-zinc-500" title="Fewer than 5 comparable listings">Not enough comparables</span>;
  const label = DEAL_RATINGS.find((d) => d.id === (p.market as { deal: string }).deal)?.label;
  return <span title={`Median of ${p.market.count} similar: ${cad(p.market.median)}`}>{label}</span>;
}

/**
 * Dealer analytics for one dealership: overview, per-listing table, what isn't working, leads,
 * featured results and buyer demand. `base` is the page URL (dealer portal or admin).
 */
export function DealerAnalyticsView({ a, range, base, listingHref, placements, showLeadLinks }: { a: DealerAnalytics; range: Range; base: string; listingHref: (id: string) => string; placements: Placements; showLeadLinks: boolean }) {
  const c = a.counts;
  const sep = base.includes("?") ? "&" : "?";
  const tableRows = a.perf.filter((p) => p.live || p.views || p.leads || p.saves).sort((x, y) => y.views - x.views || y.leads - x.leads).slice(0, 200);
  // Ideas for promotion: for-sale units buyers are saving or comparing, or that compare well on price, but aren't getting many views.
  const medianViews = [...a.perf.filter((p) => p.live).map((p) => p.views)].sort((x, y) => x - y)[Math.floor(a.perf.filter((p) => p.live).length / 2)] ?? 0;
  const promote = a.perf
    .filter((p) => p.live && !p.featured && p.views <= medianViews)
    .map((p) => ({ p, why: [p.saves + p.compares >= 2 ? `${p.saves + p.compares} saves/compares` : "", p.market?.status === "ok" && p.market.diff > 0 ? "priced below similar listings" : ""].filter(Boolean) }))
    .filter((x) => x.why.length)
    .slice(0, 6);

  return (
    <div className="space-y-10">
      <nav className="flex flex-wrap gap-2 text-sm" aria-label="Date range">
        {RANGES.map((r) => (
          <Link key={r.id} href={`${base}${sep}range=${r.id}`} aria-current={r.id === range.id ? "page" : undefined} className={`chip ${r.id === range.id ? "border-brand-500 text-white" : ""}`}>{r.label}</Link>
        ))}
      </nav>

      <section>
        <h2 className="eyebrow mb-3 text-zinc-400">Overview · {range.label.toLowerCase()}</h2>
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-sm border border-carbon-800 bg-carbon-800 sm:grid-cols-3 lg:grid-cols-5">
          <Stat n={c.active} label="Active listings" note={`${c.published} published${c.inReview ? `, ${c.inReview} in review` : ""}`} />
          <Stat n={c.drafts} label="Drafts" />
          <Stat n={c.sold} label={range.days ? "Sold in period" : "Sold"} />
          <Stat n={c.views} label="Listing views" note={`${num(c.uniqueVisitors)} unique visitors`} />
          <Stat n={c.saves} label="Saves" note={`${num(c.compares)} compare adds`} />
          <Stat n={c.leads} label="Enquiries" note={`${num(c.newLeads)} still new (all time)`} highlight />
          <Stat n={c.phone} label="Phone clicks" note={`${num(c.email)} email clicks`} />
          <div className="bg-carbon-900 p-4">
            <div className="font-display text-3xl font-bold italic tabular-nums text-white">{a.response ? formatHours(a.response.hours) : "—"}</div>
            <div className="eyebrow mt-1 text-zinc-500">Avg. first response</div>
            <div className="mt-0.5 text-[11px] text-zinc-600">{a.response ? `over ${a.response.count} answered leads` : `Shown after ${MIN_RESPONSES} answered leads`}</div>
          </div>
          <Stat n={c.noViews} label="Live, no views" warn />
          <Stat n={c.viewsNoLeads} label="Views, no enquiries" warn />
        </div>
        <p className="mt-2 text-xs text-zinc-600">Counted by Roost from visits to your listings (no cookies; a visitor is one browser tab session). Counting started with search analytics, so older history isn&apos;t included.</p>
      </section>

      <section>
        <h2 className="font-display text-2xl font-bold uppercase italic tracking-tight text-white">Which listings are getting attention</h2>
        {tableRows.length ? (
          <div className="mt-3 overflow-x-auto rounded-sm border border-carbon-800">
            <table className="w-full min-w-[1320px] text-sm">
              <thead>
                <tr className="eyebrow border-b border-carbon-800 bg-carbon-900 text-left text-zinc-500">
                  <th className="sticky left-0 z-10 bg-carbon-900 p-2.5 font-semibold">Unit</th>
                  {["Views", "Visitors", "Saves", "Compare", "Enquiries", "Phone", "Email", "Days active", "Price changes"].map((h) => <th key={h} className="p-2.5 text-right font-semibold">{h}</th>)}
                  <th className="p-2.5 font-semibold">Market position</th>
                  <th className="p-2.5 font-semibold">Updated</th>
                  <th className="p-2.5 font-semibold">Ideas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-carbon-800 tabular-nums">
                {tableRows.map((p) => (
                  <tr key={p.id} className="align-top">
                    <td className="sticky left-0 z-10 w-[13rem] min-w-[11rem] bg-carbon-950 p-2.5">
                      <Link href={listingHref(p.id)} className="font-medium text-zinc-200 hover:text-brand-400">{p.title}</Link>
                      <div className="text-xs text-zinc-500">{p.stockNumber ? `#${p.stockNumber} · ` : ""}{STATUS_LABEL[p.status as keyof typeof STATUS_LABEL] ?? p.status}{p.featured ? " · Featured" : ""}</div>
                    </td>
                    {[p.views, p.visitors, p.saves, p.compares, p.leads, p.phone, p.email, p.daysActive, p.priceChanges].map((v, i) => <td key={i} className={`p-2.5 text-right ${v ? "text-zinc-200" : "text-zinc-600"}`}>{num(v)}</td>)}
                    <td className="p-2.5 text-xs text-zinc-300">{market(p)}</td>
                    <td className="p-2.5 text-xs text-zinc-500">{day(p.updatedAt)}</td>
                    <td className="w-[22rem] min-w-[22rem] p-2.5 text-xs text-zinc-400">{p.suggestions.length ? p.suggestions.map((s) => <div key={s.id}>• {s.text}</div>) : <span className="text-zinc-600">—</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="card mt-3 p-8 text-center text-sm text-zinc-500">No activity in this period yet.</p>
        )}
        <p className="mt-2 text-xs text-zinc-600">Ideas are based on what Roost can see (photos, details, price vs similar listings, views and enquiries). They&apos;re suggestions, not promises of results.</p>
      </section>

      <section>
        <h2 className="font-display text-2xl font-bold uppercase italic tracking-tight text-white">Which listings aren&apos;t working</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <ListPanel title="Live with no views" empty="Every live unit has had views." items={a.inventory.noViews.map((p) => ({ id: p.id, label: p.title, value: `${p.daysActive} days live` }))} href={listingHref} />
          <ListPanel title="Lots of views, no enquiries" empty="Nothing here: units with views are getting enquiries, or none have 20+ views yet." items={a.inventory.quiet.map((p) => ({ id: p.id, label: p.title, value: `${num(p.views)} views` }))} href={listingHref} />
          <ListPanel title="Oldest active listings" empty="No active listings." items={a.inventory.oldest.map((p) => ({ id: p.id, label: p.title, value: `listed ${day(p.listedAt)}` }))} href={listingHref} />
          <ListPanel title="Price reduced" empty="No live units have had a price drop." items={a.inventory.reduced.map((p) => ({ id: p.id, label: p.title, value: `−${cad(p.reducedBy)}` }))} href={listingHref} />
        </div>
      </section>

      <section>
        <h2 className="font-display text-2xl font-bold uppercase italic tracking-tight text-white">Leads</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <TallyPanel title="By listing" rows={a.leadStats.byListing} />
          <TallyPanel title="By type" rows={a.leadStats.byCategory.map(([k, n]) => [k === "other" ? "General" : categoryLabel(k as Category), n])} />
          <TallyPanel title="By status" rows={a.leadStats.byStatus.map(([k, n]) => [LEAD_STATUS[k] ?? k, n])} />
          <TallyPanel title="Where they came from" rows={a.leadStats.bySource.map(([k, n]) => [leadSourceLabel(k), n])} />
        </div>
        <p className="mt-2 text-xs text-zinc-500">
          {num(c.leads)} enquir{c.leads === 1 ? "y" : "ies"} {range.days ? `in the ${range.label.toLowerCase()}` : "in total"}.{" "}
          Response time is measured from the enquiry to the first time it&apos;s marked anything other than New or Spam.{" "}
          {showLeadLinks && <a href={`/dealer/leads/export?range=${range.id}`} className="font-semibold text-brand-400 hover:underline">Download these leads (CSV)</a>}
        </p>
      </section>

      <section>
        <h2 className="font-display text-2xl font-bold uppercase italic tracking-tight text-white">Worth promoting?</h2>
        <p className="mt-1 text-sm text-zinc-500">For-sale units buyers are saving or comparing, or that are priced below similar listings, but that are getting fewer views than your typical unit. Ideas only.</p>
        {promote.length ? (
          <ul className="card mt-3 divide-y divide-carbon-800 px-4 text-sm">
            {promote.map(({ p, why }) => (
              <li key={p.id} className="flex flex-wrap justify-between gap-2 py-2.5">
                <Link href={listingHref(p.id)} className="text-zinc-200 hover:text-brand-400">{p.title}</Link>
                <span className="text-xs text-zinc-500">{why.join(" · ")} · {num(p.views)} views</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="card mt-3 p-6 text-center text-sm text-zinc-500">Nothing stands out yet. This fills in as buyers save, compare and view your units.</p>
        )}
        <p className="mt-2 text-xs text-zinc-600">Featured placement is arranged with Roost. <Link href="/dealers/plans" className="underline">See plans</Link></p>
      </section>

      <section>
        <h2 className="font-display text-2xl font-bold uppercase italic tracking-tight text-white">What happened when it was featured</h2>
        {placements.length ? (
          <div className="mt-3"><FeaturedPerformance rows={placements} href={listingHref} /></div>
        ) : (
          <p className="card mt-3 p-6 text-center text-sm text-zinc-500">None of your units have been featured yet.</p>
        )}
      </section>

      <section>
        <h2 className="font-display text-2xl font-bold uppercase italic tracking-tight text-white">What buyers are looking at</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <TallyPanel title="Your most-viewed types" rows={a.inventory.categories.map(([k, n]) => [categoryLabel(k as Category), n])} />
          <TallyPanel title="Your most-saved models" rows={a.inventory.savedModels} />
          <TallyPanel title="Most-searched makes you stock" rows={a.inventory.searchedMakes} note="All Roost buyer searches" />
          <TallyPanel title="Most-searched models you stock" rows={a.inventory.searchedModels.map(([slug, n]) => { const m = getModel(slug); return [m ? `${m.make} ${m.model}` : slug, n]; })} note="All Roost buyer searches" />
        </div>
      </section>
    </div>
  );
}

function Stat({ n, label, note, highlight, warn }: { n: number; label: string; note?: string; highlight?: boolean; warn?: boolean }) {
  return (
    <div className="bg-carbon-900 p-4">
      <div className={`font-display text-3xl font-bold italic tabular-nums ${highlight && n ? "text-brand-400" : warn && n ? "text-amber-300" : "text-white"}`}>{num(n)}</div>
      <div className="eyebrow mt-1 text-zinc-500">{label}</div>
      {note && <div className="mt-0.5 text-[11px] text-zinc-600">{note}</div>}
    </div>
  );
}

function ListPanel({ title, items, empty, href }: { title: string; items: { id: string; label: string; value: string }[]; empty: string; href: (id: string) => string }) {
  return (
    <section className="card min-w-0 p-4 text-sm">
      <h3 className="font-semibold text-white">{title}</h3>
      {items.length ? (
        <ul className="mt-2 divide-y divide-carbon-800">
          {items.map((i) => (
            <li key={i.id} className="flex justify-between gap-3 py-2">
              <Link href={href(i.id)} className="min-w-0 truncate text-zinc-300 hover:text-brand-400">{i.label}</Link>
              <span className="shrink-0 text-xs text-zinc-500">{i.value}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-xs text-zinc-500">{empty}</p>
      )}
    </section>
  );
}

function TallyPanel({ title, rows, note }: { title: string; rows: Tally; note?: string }) {
  return (
    <section className="card min-w-0 p-4 text-sm">
      <h3 className="font-semibold text-white">{title}</h3>
      {note && <p className="text-[11px] text-zinc-600">{note}</p>}
      {rows.length ? (
        <ol className="mt-2 space-y-1.5">
          {rows.slice(0, 8).map(([k, n]) => <li key={k} className="flex justify-between gap-3"><span className="min-w-0 truncate text-zinc-300">{k}</span><span className="tabular-nums text-zinc-500">{num(n)}</span></li>)}
        </ol>
      ) : (
        <p className="mt-2 text-xs text-zinc-500">No data in this period.</p>
      )}
    </section>
  );
}

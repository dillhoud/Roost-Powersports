import type { Metadata } from "next";
import Link from "next/link";
import { CATALOG, CATEGORIES, MAKES, USE_CASES } from "@/data/catalog";
import { getIssues } from "@/lib/content";
import { liveListings } from "@/lib/listings";
import { getInventory } from "@/lib/inventory";
import { latestPerListing, priceStats } from "@/lib/price-intel";
import { recentObservations } from "@/lib/price-observe";
import { allResearch } from "@/lib/research";
import { first, cad } from "@/lib/format";
import { AutoSubmitForm } from "@/components/AutoSubmitForm";
import { compareHref, rivals } from "@/lib/compare";
import { CompareToggle } from "@/components/CompareTray";
import { VehicleArt } from "@/components/VehicleArt";

export const metadata: Metadata = { title: "Research models" };
type SP = Record<string, string | string[] | undefined>;

export default async function ResearchPage({ searchParams }: { searchParams: Promise<SP> }) {
  const inventory = await getInventory();
  const sp = await searchParams;
  const cat = first(sp.category);
  const make = first(sp.make);
  const use = first(sp.useCase);
  const maxMsrp = Number(first(sp.maxMsrp) ?? 0);
  const sort = first(sp.sort) ?? "forsale";

  const [allIssues, observations] = await Promise.all([getIssues(), recentObservations()]);
  const latest = latestPerListing(observations);
  const live = liveListings(inventory);
  const models = CATALOG.filter(
    (m) => (!cat || m.category === cat) && (!make || m.make === make) && (!use || m.useCases.includes(use as never)) && (!maxMsrp || m.msrp <= maxMsrp),
  );
  const research = await allResearch(models);
  const rows = research.map((r) => {
    const m = r.model;
    const issues = allIssues.filter((i) => i.modelSlug === m.slug);
    return {
      m,
      r,
      forSale: live.filter((l) => l.modelSlug === m.slug).length,
      used: priceStats(latest.filter((o) => o.groupKey === `${m.slug}|used`).map((o) => o.price)),
      recalls: issues.filter((i) => i.kind === "recall").length,
      majors: issues.filter((i) => i.severity === "major").length,
      issueCount: issues.length,
    };
  });
  const sorters: Record<string, (a: (typeof rows)[0], b: (typeof rows)[0]) => number> = {
    forsale: (a, b) => b.forSale - a.forSale || a.m.model.localeCompare(b.m.model),
    reviewed: (a, b) => (b.r.reviewedAt?.getTime() ?? 0) - (a.r.reviewedAt?.getTime() ?? 0),
    "price-asc": (a, b) => a.m.msrp - b.m.msrp,
    issues: (a, b) => a.majors - b.majors || a.issueCount - b.issueCount,
  };
  rows.sort(sorters[sort] ?? sorters.forsale);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Research &amp; compare</h1>
          <p className="mt-1 text-zinc-500">A buyer&apos;s checklist, recalls and real asking prices for every model. Tick <b className="text-zinc-300">Compare</b> on up to 3 to see them side by side.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/compare" className="btn-primary">Compare side by side</Link>
          <Link href="/issues" className="btn-ghost">Buyer&apos;s checklist →</Link>
        </div>
      </div>

      <AutoSubmitForm className="card mt-6 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <label className="label" htmlFor="c">Type</label>
          <select id="c" name="category" defaultValue={cat ?? ""} className="field">
            <option value="">All types</option>
            {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.plural}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="mk">Make</label>
          <select id="mk" name="make" defaultValue={make ?? ""} className="field">
            <option value="">All makes</option>
            {MAKES.map((m) => <option key={m}>{m}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="u">Best for</label>
          <select id="u" name="useCase" defaultValue={use ?? ""} className="field">
            <option value="">Any riding</option>
            {USE_CASES.map((u) => <option key={u}>{u}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="mx">New price up to</label>
          <select id="mx" name="maxMsrp" defaultValue={first(sp.maxMsrp) ?? ""} className="field">
            <option value="">Any</option>
            {[10000, 15000, 20000, 25000, 35000, 45000].map((v) => <option key={v} value={v}>{cad(v)}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="s">Sort by</label>
          <select id="s" name="sort" defaultValue={sort} className="field">
            <option value="forsale">Most for sale</option>
            <option value="reviewed">Recently reviewed</option>
            <option value="issues">Fewest serious issues on file</option>
            <option value="price-asc">Lowest MSRP</option>
          </select>
        </div>
      </AutoSubmitForm>

      <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {rows.map(({ m, r, forSale, used, recalls, majors, issueCount }) => (
          <div key={m.slug} className="card group flex flex-col overflow-hidden transition hover:shadow-md">
          <Link href={`/research/${m.slug}`} className="flex flex-1 flex-col">
            <VehicleArt category={m.category} className="h-36" />
            <div className="flex flex-1 flex-col p-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-zinc-500">{m.segment}</div>
              <h2 className="text-lg font-bold group-hover:text-brand-400">{m.make} {m.model}</h2>
              <div className="mt-1 text-xs">
                {r.reviewedAt ? <span className="text-emerald-400">Reviewed by Roost</span> : <span className="text-zinc-500">Not yet reviewed</span>}
                {r.insufficientData && <span className="text-amber-300"> · limited information</span>}
              </div>
              <dl className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-sm bg-carbon-850 p-2"><dt className="text-zinc-500">For sale</dt><dd className="text-base font-bold">{forSale}</dd></div>
                <div className={`rounded-sm p-2 ${recalls ? "bg-amber-500/10" : "bg-carbon-850"}`}><dt className="text-zinc-500">Recalls</dt><dd className="text-base font-bold">{recalls}</dd></div>
                <div className={`rounded-sm p-2 ${majors ? "bg-red-500/10" : "bg-carbon-850"}`}><dt className="text-zinc-500">To check</dt><dd className="text-base font-bold">{issueCount}{majors ? <span className="text-red-400"> ({majors}!)</span> : ""}</dd></div>
              </dl>
              <div className="mt-auto flex justify-between pt-3 text-sm">
                {!r.hidden.has("msrp") && m.msrp > 0 && <span className="text-zinc-500">New from ~<b className="text-zinc-100">{cad(m.msrp)}</b></span>}
                <span className="text-zinc-500">{used ? <>Used asking ~<b className="text-zinc-100">{cad(used.median)}</b></> : "Used: not enough listings"}</span>
              </div>
            </div>
          </Link>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-carbon-800 px-4 py-2.5 text-xs">
            <CompareToggle slug={m.slug} name={`${m.make} ${m.model}`} />
            <Link href={compareHref([m.slug, ...rivals(m, 1).map((r) => r.slug)])} className="font-semibold text-brand-400 hover:underline">
              vs {rivals(m, 1)[0]?.model ?? "others"} →
            </Link>
          </div>
          </div>
        ))}
      </div>
    </div>
  );
}

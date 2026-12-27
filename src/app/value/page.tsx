import type { Metadata } from "next";
import Link from "next/link";
import { CATALOG, CATEGORIES, categoryLabel, getModel, type VehicleModel } from "@/data/catalog";
import { getIssues } from "@/lib/content";
import { getInventory } from "@/lib/inventory";
import { CURRENT_YEAR, liveListings, expectedUsagePerYear, usageUnit } from "@/lib/listings";
import { MIN_COMPARABLES, YEAR_SPREAD, comparables, latestPerListing, marketPosition, priceStats } from "@/lib/price-intel";
import { recentObservations } from "@/lib/price-observe";
import { first, num, cad } from "@/lib/format";
import { AutoSubmitForm } from "@/components/AutoSubmitForm";
import { HowCalculated, MarketPanel } from "@/components/PriceIntel";
import { ListingCard } from "@/components/ListingCard";
import { yearInRange } from "@/components/IssueCard";

export const metadata: Metadata = {
  title: "What's my machine worth?",
  description: "What Canadian dealers are asking for ATVs, side-by-sides, snowmobiles and motorcycles like yours, from real listings.",
};

type SP = Record<string, string | string[] | undefined>;

const lastYear = (m: VehicleModel) => Math.min(m.years[1], CURRENT_YEAR);

export default async function ValuePage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const m = getModel(first(sp.model) ?? "");
  const yearIn = Number(first(sp.year));
  const year = m ? Math.min(Math.max(yearIn ? Math.round(yearIn) : lastYear(m) - 3, m.years[0]), lastYear(m)) : undefined;
  const age = year !== undefined ? Math.max(CURRENT_YEAR - year, 0.5) : 0;
  const typicalUsage = m ? Math.round(expectedUsagePerYear(m.category) * age) : 0;
  const usageIn = first(sp.usage);
  const usage = m ? (usageIn !== undefined && usageIn !== "" && Number(usageIn) >= 0 ? Math.round(Number(usageIn)) : typicalUsage) : 0;
  const askIn = Number(first(sp.price));
  const ask = askIn > 0 ? Math.round(askIn) : undefined;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="eyebrow text-brand-400">Free · no sign-up</div>
      <h1 className="display mt-3 text-5xl text-white md:text-6xl">What&apos;s my machine worth?</h1>
      <p className="mt-3 max-w-2xl text-zinc-400">
        Pick your model, year and {m ? (usageUnit(m.category) === "hrs" ? "hours" : "kilometres") : "hours or kilometres"}. We show what dealers on Roost are asking
        for comparable machines, when there are enough listings to say.
      </p>

      <AutoSubmitForm className="card mt-8 grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto] lg:items-end">
        <div>
          <label className="label" htmlFor="model">Model</label>
          <select id="model" name="model" defaultValue={m?.slug ?? ""} className="field" required>
            <option value="">Choose a model…</option>
            {CATEGORIES.map((c) => (
              <optgroup key={c.id} label={c.plural}>
                {CATALOG.filter((x) => x.category === c.id).map((x) => (
                  <option key={x.slug} value={x.slug}>{x.make} {x.model}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="year">Year</label>
          <input
            id="year" name="year" type="number"
            min={m?.years[0]} max={m ? lastYear(m) : CURRENT_YEAR}
            defaultValue={year} key={`y-${m?.slug}`}
            placeholder={m ? `${m.years[0]}–${lastYear(m)}` : "Year"}
            className="field"
          />
        </div>
        <div>
          <label className="label" htmlFor="usage">{m && usageUnit(m.category) === "km" ? "Kilometres" : "Hours / km"}</label>
          <input id="usage" name="usage" type="number" min={0} defaultValue={m ? usage : undefined} key={`u-${m?.slug}`} placeholder={m ? `Typical: ${num(typicalUsage)}` : ""} className="field" />
        </div>
        <div>
          <label className="label" htmlFor="price">Checking a price? <span className="normal-case tracking-normal text-zinc-600">(optional)</span></label>
          <input id="price" name="price" type="number" min={0} step={100} defaultValue={ask} placeholder="Asking or offer $" className="field" />
        </div>
        <button className="btn-primary h-[38px]">Show prices</button>
      </AutoSubmitForm>

      <div className="transition-opacity [[data-pending]_&]:opacity-50">
        {m && year !== undefined ? <Result m={m} year={year} usage={usage} ask={ask} /> : <Popular />}
      </div>
    </div>
  );
}

async function Result({ m, year, usage, ask }: { m: VehicleModel; year: number; usage: number; ask?: number }) {
  const unit = usageUnit(m.category);
  const subject = { modelSlug: m.slug, make: m.make, model: m.model, condition: "used", year, usage, category: m.category };
  const latest = latestPerListing(await recentObservations());
  const compsSeen = comparables(subject, latest);
  const stats = priceStats(compsSeen.map((c) => c.price));
  const position = ask !== undefined ? marketPosition(subject, ask, latest) : undefined;

  const comps = liveListings(await getInventory())
    .filter((l) => l.modelSlug === m.slug && l.condition === "used" && Math.abs(l.year - year) <= YEAR_SPREAD)
    .sort((a, b) => Math.abs(a.year - year) - Math.abs(b.year - year) || Math.abs(a.usage - usage) - Math.abs(b.usage - usage));

  const issues = (await getIssues(m.slug)).filter((i) => yearInRange(i.years, year));
  const majors = issues.filter((i) => i.severity === "major" || i.kind === "recall");

  return (
    <div className="mt-8 space-y-6">
      <section className="card overflow-hidden">
        <div className="border-b border-carbon-800 p-6">
          <div className="text-sm text-zinc-500">{categoryLabel(m.category)} · {m.segment}</div>
          <h2 className="font-display text-3xl font-bold uppercase italic tracking-tight text-white">
            {year} {m.make} {m.model} <span className="text-zinc-500">· {num(usage)} {unit}</span>
          </h2>
        </div>
        {stats ? (
          <div className="grid gap-px bg-carbon-800 sm:grid-cols-3">
            <ValueTile label="Lower asking prices" value={stats.low} note="A quarter of comparable dealer listings asked this or less." />
            <ValueTile label="Median asking price" value={stats.median} note={`Middle of ${stats.count} comparable dealer listings.`} highlight />
            <ValueTile label="Higher asking prices" value={stats.high} note="A quarter asked this or more." />
          </div>
        ) : (
          <div className="p-6">
            <div className="text-lg font-semibold text-zinc-200">Not enough comparable listings yet</div>
            <p className="mt-1 text-sm text-zinc-500">
              We&apos;ve seen {compsSeen.length} comparable dealer listing{compsSeen.length === 1 ? "" : "s"} for a {year} with about {num(usage)} {unit}; we need at least {MIN_COMPARABLES} to show a range.
              Roost doesn&apos;t estimate values from formulas.
            </p>
          </div>
        )}
        <div className="border-t border-carbon-800 px-6 py-3"><HowCalculated /></div>
      </section>

      {ask !== undefined && position && (
        <section className="card p-6">
          <h2 className="text-lg font-bold">Checking {cad(ask)}</h2>
          <MarketPanel price={ask} market={position} />
        </section>
      )}

      <section className="card p-6 text-sm">
        <h2 className="font-bold">What buyers will ask about</h2>
        {issues.length ? (
          <>
            <p className="mt-1 text-zinc-500">{issues.length} buyer&apos;s checklist item{issues.length > 1 ? "s" : ""} for {year}{majors.length ? `, ${majors.length} serious` : ""}. Receipts showing they&apos;re fixed help.</p>
            <ul className="mt-3 space-y-1.5">{issues.slice(0, 4).map((i) => <li key={i.id} className="text-zinc-300">• {i.title}</li>)}</ul>
          </>
        ) : (
          <p className="mt-3 text-zinc-500">Nothing on the buyer&apos;s checklist for this year.</p>
        )}
        <Link href={`/research/${m.slug}#checklist`} className="mt-4 inline-block font-semibold text-brand-400 hover:underline">Full model page →</Link>
      </section>

      <section>
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-3xl font-bold uppercase italic tracking-tight text-white">Similar ones for sale</h2>
          {comps.length > 0 && <span className="text-sm text-zinc-500">{comps.length} used {year - YEAR_SPREAD}–{year + YEAR_SPREAD} listings</span>}
        </div>
        {comps.length ? (
          <div className="space-y-3">{comps.slice(0, 4).map((l) => <ListingCard key={l.id} l={l} />)}</div>
        ) : (
          <div className="card p-8 text-center text-zinc-500">No similar used listings right now.</div>
        )}
        {comps.length > 4 && (
          <Link href={`/listings?model=${m.slug}&condition=used&minYear=${year - YEAR_SPREAD}&maxYear=${year + YEAR_SPREAD}`} className="btn-ghost mt-4">See all {comps.length}</Link>
        )}
      </section>

      <p className="text-xs leading-relaxed text-zinc-600">
        These are dealer asking prices on Roost, not appraisals or sale prices. They can&apos;t account for condition, accessories, title status or
        local demand. Get an inspection and compare local listings before you buy or sell.
      </p>
    </div>
  );
}

function ValueTile({ label, value, note, highlight }: { label: string; value: number; note: string; highlight?: boolean }) {
  return (
    <div className={`p-6 ${highlight ? "bg-carbon-850" : "bg-carbon-900"}`}>
      <div className={`eyebrow ${highlight ? "text-brand-400" : "text-zinc-500"}`}>{label}</div>
      <div className="mt-2 font-display text-5xl font-bold italic tabular-nums text-white">{cad(value)}</div>
      <p className="mt-2 text-sm text-zinc-500">{note}</p>
    </div>
  );
}

function Popular() {
  const picks = ["polaris-rzr-xp-1000", "canam-maverick-x3", "yamaha-grizzly-eps", "skidoo-summit-x", "polaris-sportsman-570", "yamaha-tenere-700"]
    .map((s) => getModel(s))
    .filter((x): x is VehicleModel => !!x);
  return (
    <section className="mt-10">
      <h2 className="eyebrow text-zinc-500">Popular lookups</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {picks.map((x) => (
          <Link key={x.slug} href={`/value?model=${x.slug}`} className="chip px-3 py-1.5 text-sm hover:border-brand-500 hover:text-white">
            {x.make} {x.model}
          </Link>
        ))}
      </div>
    </section>
  );
}

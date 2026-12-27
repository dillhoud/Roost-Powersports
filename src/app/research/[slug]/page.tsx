import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CATALOG, categoryLabel } from "@/data/catalog";
import { promoTypeLabel } from "@/data/promos";
import { getIssues, getPromos } from "@/lib/content";
import { liveListings } from "@/lib/listings";
import { getInventory } from "@/lib/inventory";
import { getResearch, typicalUsedAsking } from "@/lib/research";
import { CHECKLIST_DISCLAIMER, GENERAL_CHECKS } from "@/lib/checklist";
import { cad, shortDate } from "@/lib/format";
import { compareHref, rivals } from "@/lib/compare";
import { BuyerChecklist } from "@/components/BuyerChecklist";
import { CompareToggle } from "@/components/CompareTray";
import { IssueCard } from "@/components/IssueCard";
import { ListingCard } from "@/components/ListingCard";
import { HowCalculated } from "@/components/PriceIntel";
import { VehicleArt } from "@/components/VehicleArt";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return CATALOG.map((m) => ({ slug: m.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await getResearch((await params).slug);
  return r ? { title: `${r.model.make} ${r.model.model}: buyer's guide, checklist & prices`, description: `What to check on a used ${r.model.make} ${r.model.model}, recalls and service bulletins, and current Canadian dealer listings.` } : { title: "Model" };
}

const day = (d: Date) => shortDate(d.toISOString().slice(0, 10));

export default async function ModelPage({ params }: Props) {
  const { slug } = await params;
  const r = await getResearch(slug);
  if (!r) notFound();
  const m = r.model;
  const [issues, promos, inventory, used] = await Promise.all([getIssues(slug), getPromos(m.make), getInventory(), typicalUsedAsking(slug)]);
  const offers = promos.filter((p) => p.categories.includes(m.category));
  const forSale = liveListings(inventory).filter((l) => l.modelSlug === slug);
  const notices = issues.filter((i) => i.kind !== "owner-reported");
  const reported = issues.filter((i) => i.kind === "owner-reported");
  const comparable = rivals(m, 4);
  const show = (s: string) => !r.hidden.has(s);
  const issueSources = issues.flatMap((i) => (i.sourceUrls ?? []).map((url) => ({ url, label: i.title, date: i.lastVerified })));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <nav className="mb-4 text-sm text-zinc-500">
        <Link href="/research" className="hover:underline">Research</Link> /{" "}
        <Link href={`/research?category=${m.category}`} className="hover:underline">{categoryLabel(m.category)}</Link> / {m.make}
      </nav>

      <section className="card grid overflow-hidden md:grid-cols-[1fr_1.3fr]">
        <VehicleArt category={m.category} className="h-48 md:h-full" />
        <div className="p-6">
          <div className="text-xs font-semibold uppercase tracking-wide text-zinc-500">{categoryLabel(m.category)} · {m.segment} · {m.years[0]}–{m.years[1]}</div>
          <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">{m.make} {m.model}</h1>
          <div className="mt-2 flex flex-wrap gap-2 text-xs">
            {r.reviewedAt ? (
              <span className="chip border-emerald-500/30 text-emerald-300">Reviewed by Roost {day(r.reviewedAt)}</span>
            ) : (
              <span className="chip border-amber-500/30 text-amber-300" title="Starter text that hasn't been checked against sources yet">Not yet reviewed against sources</span>
            )}
            {r.updatedAt && <span className="chip">Updated {day(r.updatedAt)}</span>}
          </div>
          {r.insufficientData && (
            <p className="mt-3 rounded-sm border border-amber-500/20 bg-amber-500/5 p-3 text-sm text-amber-200/90">
              Limited information: Roost hasn&apos;t found enough reliable sources on this model yet, so this page says less than most.
            </p>
          )}
          {show("summary") && m.summary && <p className="mt-3 text-zinc-200">{m.summary}</p>}
          <p className="mt-3 text-sm text-zinc-400"><b className="text-zinc-200">Best use:</b> {r.bestUse || "Not stated yet"}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href={`/listings?model=${slug}`} className="btn-primary">See {forSale.length} for sale</Link>
            <Link href={compareHref([slug, ...rivals(m).map((x) => x.slug)])} className="btn-ghost">Compare with rivals</Link>
            <a href="#checklist" className="btn-ghost">Buyer&apos;s checklist</a>
            <CompareToggle slug={slug} name={`${m.make} ${m.model}`} className="rounded-sm border border-carbon-600 px-4 py-2.5 uppercase tracking-wider" />
          </div>
        </div>
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-3">
        <div className="card p-5 text-sm">
          <h2 className="font-bold">Strengths</h2>
          {show("strengths") && r.strengths.length ? (
            <ul className="mt-3 space-y-1">{r.strengths.map((p) => <li key={p}><span className="font-bold text-emerald-400">+</span> {p}</li>)}</ul>
          ) : <p className="mt-3 text-zinc-500">None recorded yet.</p>}
          <h2 className="mt-5 font-bold">Common weaknesses</h2>
          {show("weaknesses") && r.weaknesses.length ? (
            <ul className="mt-3 space-y-1">{r.weaknesses.map((p) => <li key={p}><span className="font-bold text-red-400">−</span> {p}</li>)}</ul>
          ) : <p className="mt-3 text-zinc-500">None recorded yet.</p>}
        </div>
        <div className="card p-5 text-sm">
          <h2 className="font-bold">Reliability overview</h2>
          {r.reliability ? <p className="mt-3 whitespace-pre-line text-zinc-300">{r.reliability}</p> : (
            <p className="mt-3 text-zinc-500">No reliability overview yet. Roost only publishes one when it&apos;s backed by the sources listed below. Check the recalls and buyer&apos;s checklist in the meantime.</p>
          )}
          <p className="mt-4 text-xs text-zinc-500">{notices.filter((i) => i.kind === "recall").length} recalls · {notices.filter((i) => i.kind === "service-bulletin").length} service bulletins · {reported.length} owner-reported issues on file</p>
        </div>
        <div className="card p-5 text-sm">
          <h2 className="font-bold">Prices</h2>
          <dl className="mt-3 space-y-2">
            {show("msrp") && m.msrp > 0 && (
              <div className="flex justify-between gap-3"><dt className="text-zinc-500">New, approx. base MSRP</dt><dd className="font-semibold">{cad(m.msrp)}</dd></div>
            )}
            <div className="flex justify-between gap-3">
              <dt className="text-zinc-500">Typical used asking price</dt>
              <dd className="text-right font-semibold">{used.stats ? cad(used.stats.median) : <span className="font-normal text-zinc-500">Not enough comparable listings yet</span>}</dd>
            </div>
            {used.stats && <div className="flex justify-between gap-3"><dt className="text-zinc-500">Middle half of asking prices</dt><dd className="font-semibold">{cad(used.stats.low)} – {cad(used.stats.high)}</dd></div>}
            <div className="flex justify-between gap-3"><dt className="text-zinc-500">Used listings counted</dt><dd className="font-semibold">{used.count}</dd></div>
            {m.engine && <div className="flex justify-between gap-3"><dt className="text-zinc-500">Engine</dt><dd className="font-semibold">{m.engine}{m.hp ? ` · ${m.hp} hp` : ""}</dd></div>}
          </dl>
          <HowCalculated className="mt-3" />
          {show("msrp") && m.msrp > 0 && <p className="mt-2 text-xs text-zinc-600">MSRP varies by trim and year; confirm with the manufacturer.</p>}
        </div>
      </section>

      <section className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-display text-3xl font-bold uppercase italic tracking-tight text-white">For sale now</h2>
          {forSale.length > 0 && <Link href={`/listings?model=${slug}`} className="text-sm font-semibold text-brand-400 hover:underline">All {forSale.length} →</Link>}
        </div>
        {forSale.length ? (
          <div className="mt-4 space-y-3">{forSale.slice(0, 4).map((l) => <ListingCard key={l.id} l={l} />)}</div>
        ) : (
          <p className="card mt-4 p-6 text-sm text-zinc-500">No dealer has one listed right now. <Link href={`/listings?category=${m.category}`} className="text-brand-400 hover:underline">See all {categoryLabel(m.category).toLowerCase()} listings</Link>.</p>
        )}
      </section>

      <section id="checklist" className="mt-10 scroll-mt-20">
        <h2 className="font-display text-3xl font-bold uppercase italic tracking-tight text-white">Buyer&apos;s checklist</h2>
        <p className="mt-1 text-sm text-zinc-500">Tick items off on your phone at the dealership. Ticks stay on this device.</p>
        <div className="card mt-4 max-w-3xl p-5">
          <BuyerChecklist
            storageKey={slug}
            disclaimer={CHECKLIST_DISCLAIMER}
            groups={[
              {
                title: `For the ${m.make} ${m.model}`,
                items: [
                  ...r.checklist.map((t, n) => ({ id: `m${n}`, text: t })),
                  ...issues.map((i) => ({ id: i.id, text: `${i.title}${i.years !== "All" ? ` (${i.years})` : ""}`, tag: i.kind === "recall" ? "Recall" : i.kind === "service-bulletin" ? "Bulletin" : "Owner-reported", href: i.sourceUrls?.[0] })),
                ],
              },
              { title: `Any ${categoryLabel(m.category).toLowerCase()}`, items: GENERAL_CHECKS[m.category].map((t, n) => ({ id: `g${n}`, text: t })) },
            ]}
          />
        </div>
      </section>

      <section id="recalls" className="mt-10 scroll-mt-20">
        <h2 className="font-display text-3xl font-bold uppercase italic tracking-tight text-white">Recalls &amp; service bulletins</h2>
        <p className="mt-1 text-sm text-zinc-500">Always check open recalls by VIN with the manufacturer or Transport Canada; this list may not be complete.</p>
        {notices.length ? (
          <div className="mt-4 grid gap-3 md:grid-cols-2">{notices.map((i) => <IssueCard key={i.id} issue={i} />)}</div>
        ) : <p className="card mt-4 p-6 text-sm text-zinc-500">No recalls or service bulletins on file for this model.</p>}
      </section>

      {reported.length > 0 && (
        <section id="issues" className="mt-10 scroll-mt-20">
          <h2 className="font-display text-3xl font-bold uppercase italic tracking-tight text-white">Problems owners report</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-2">{reported.map((i) => <IssueCard key={i.id} issue={i} />)}</div>
        </section>
      )}

      <section className="mt-10 grid gap-4 lg:grid-cols-2">
        <div className="card p-5 text-sm">
          <h2 className="font-bold">Comparable models</h2>
          <ul className="mt-3 divide-y divide-carbon-800">
            {comparable.map((x) => (
              <li key={x.slug} className="flex items-center justify-between gap-3 py-2.5">
                <Link href={`/research/${x.slug}`} className="font-medium text-zinc-200 hover:text-brand-400">{x.make} {x.model}</Link>
                <Link href={compareHref([slug, x.slug])} className="text-xs font-semibold text-brand-400 hover:underline">Compare →</Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="card p-5 text-sm">
          <h2 className="font-bold">Current {m.make} offers</h2>
          {offers.length ? (
            <ul className="mt-3 space-y-2">
              {offers.map((p) => (
                <li key={p.id} className="flex justify-between gap-2">
                  <span>{p.title} <span className="text-zinc-500">· {promoTypeLabel(p.type)}</span></span>
                  <span className="whitespace-nowrap font-semibold text-emerald-400">{p.amount}</span>
                </li>
              ))}
            </ul>
          ) : <p className="mt-3 text-zinc-500">No current offers found.</p>}
        </div>
      </section>

      <section id="sources" className="card mt-10 p-5 text-sm">
        <h2 className="font-bold">Sources</h2>
        {r.sources.length || issueSources.length ? (
          <ul className="mt-3 space-y-1.5">
            {r.sources.map((s) => (
              <li key={s.url} className="flex flex-wrap gap-x-2">
                <a href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="text-brand-400 hover:underline">{s.label || new URL(s.url).hostname} ↗</a>
                {s.date && <span className="text-zinc-500">· checked {shortDate(s.date)}</span>}
              </li>
            ))}
            {issueSources.map((s, n) => (
              <li key={`${s.url}-${n}`} className="flex flex-wrap gap-x-2">
                <a href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="text-brand-400 hover:underline">{s.label} ↗</a>
                {s.date && <span className="text-zinc-500">· checked {shortDate(s.date)}</span>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-zinc-500">No sources listed yet. Specs and starter text come from Roost&apos;s model catalog and haven&apos;t been reviewed against sources.</p>
        )}
      </section>
    </div>
  );
}

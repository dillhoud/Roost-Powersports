import Image from "next/image";
import Link from "next/link";
import { CATALOG, CATEGORIES, MAKES, getModel, type Category } from "@/data/catalog";
import { promoTypeLabel } from "@/data/promos";
import { getIssues, getPromos } from "@/lib/content";
import { liveListings, CITIES, DEAL_RATINGS, type Listing } from "@/lib/listings";
import { getInventory } from "@/lib/inventory";
import { allResearch } from "@/lib/research";
import { FeaturedStrip } from "@/components/FeaturedStrip";
import { daysUntil, num, shortDate, cad } from "@/lib/format";

const SHORT: Record<Category, string> = { atv: "ATV", sxs: "SXS", snowmobile: "Snow", motorcycle: "Moto" };

// Re-checked every few minutes; admin edits refresh it immediately.
export const revalidate = 300;

export default async function Home() {
  const [ISSUES, PROMOS] = await Promise.all([getIssues(), getPromos()]);
  const listings = liveListings(await getInventory());
  const cleanUsed = listings.filter((l) => l.condition === "used" && l.titleStatus === "Clean" && l.deal !== null && l.savings > 0);
  const bySavingsPct = [...cleanUsed].sort((a, b) => b.savings / b.marketValue - a.savings / a.marketValue);
  // Units in the homepage placement get their own labelled row; the hero spotlight stays organic.
  const homeFeatured = listings.filter((l) => l.featuredIn?.includes("home")).slice(0, 4);
  const featured = bySavingsPct[0];
  // One deal per category so the row isn't all side-by-sides.
  const deals = CATEGORIES.map((c) => bySavingsPct.find((l) => l.model.category === c.id && l.id !== featured?.id)).filter(Boolean) as Listing[];
  // Recalls and bulletins first, then the most serious owner-reported problems.
  const kindOrder = { recall: 0, "service-bulletin": 1, "owner-reported": 2 } as const;
  const sevOrder = { major: 0, moderate: 1, minor: 2 } as const;
  const issues = [...ISSUES].sort((a, b) => kindOrder[a.kind] - kindOrder[b.kind] || sevOrder[a.severity] - sevOrder[b.severity]).slice(0, 6);
  const offers = [...PROMOS].sort((a, b) => b.value - a.value).slice(0, 7);
  // Models with the most units for sale (reviewed research first), in place of ratings we don't have.
  const research = await allResearch(CATALOG);
  const ranked = research
    .map((r) => ({ r, n: listings.filter((l) => l.modelSlug === r.model.slug).length }))
    .sort((a, b) => Number(!!b.r.reviewedAt) - Number(!!a.r.reviewedAt) || b.n - a.n)
    .slice(0, 5);
  const underMarket = listings.filter((l) => l.deal === "great" || l.deal === "good").length;

  return (
    <div className="bg-carbon-950 text-zinc-100">
      {/* ── Hero ─────────────────────────────────────────── */}
      <section className="relative overflow-hidden border-b border-carbon-800">
        <Stripes />
        <div className="relative mx-auto grid max-w-7xl gap-12 px-4 pb-16 pt-14 md:pt-20 lg:grid-cols-[1.2fr_1fr] lg:items-center">
          <div className="min-w-0">
            <div className="eyebrow text-brand-400">Across Canada · ATV · Side-by-side · Snow · Moto</div>
            <h1 className="display mt-5 text-[64px] sm:text-[88px] lg:text-[112px]">
              Buy it right.
              <br />
              Ride it <span className="text-brand-500">hard.</span>
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-zinc-400">
              Dealer listings checked against similar asking prices. Every model&apos;s recalls and weak spots, with sources.
            </p>

            <form action="/listings" className="mt-10 max-w-2xl">
              <fieldset className="flex flex-wrap gap-x-6 gap-y-2" aria-label="Vehicle type">
                {[{ id: "", label: "All" }, ...CATEGORIES.map((c) => ({ id: c.id, label: c.plural }))].map((c) => (
                  <label key={c.id} className="cursor-pointer">
                    <input type="radio" name="category" value={c.id} defaultChecked={c.id === ""} className="peer sr-only" />
                    <span className="block border-b-2 border-transparent pb-1.5 text-sm font-semibold uppercase tracking-wider text-zinc-500 transition peer-checked:border-brand-500 peer-checked:text-white peer-focus-visible:text-white hover:text-zinc-300">
                      {c.label}
                    </span>
                  </label>
                ))}
              </fieldset>
              <div className="mt-4 grid gap-px overflow-hidden rounded-sm border border-carbon-700 bg-carbon-700 sm:grid-cols-[1.5fr_1fr_1fr_auto]">
                <input name="q" aria-label="Model or keyword" placeholder="Model or keyword — RZR, Grizzly, T7…" className="bg-carbon-900 px-4 py-3.5 text-sm text-white placeholder:text-zinc-500 focus:bg-carbon-850 focus:outline-none" />
                <select name="make" aria-label="Make" className="bg-carbon-900 px-3 py-3.5 text-sm text-zinc-300 focus:outline-none">
                  <option value="">Any make</option>
                  {MAKES.map((m) => <option key={m}>{m}</option>)}
                </select>
                <select name="near" aria-label="Near" className="bg-carbon-900 px-3 py-3.5 text-sm text-zinc-300 focus:outline-none">
                  <option value="">Anywhere</option>
                  {CITIES.map((c) => <option key={c.name} value={c.name}>{c.name}, {c.province}</option>)}
                </select>
                <input type="hidden" name="radius" value="500" />
                <button className="bg-brand-500 px-8 py-3.5 text-sm font-bold uppercase tracking-wider text-white transition hover:bg-brand-600">
                  Search
                </button>
              </div>
            </form>
          </div>

          <div className="min-w-0">
            <HeroMachine />
            {featured && <FeaturedDeal l={featured} />}
          </div>
        </div>
      </section>

      {/* ── Numbers ──────────────────────────────────────── */}
      <section className="border-b border-carbon-800">
        <dl className="mx-auto grid max-w-7xl grid-cols-2 px-4 md:grid-cols-4">
          {[
            [num(listings.length), "Machines for sale"],
            [num(underMarket), "Below similar listings"],
            [num(ISSUES.length), "Checklist items"],
            [num(PROMOS.length), "Factory offers live"],
          ].map(([n, label], i) => (
            <div key={label} className={`py-7 ${i % 2 ? "pl-6" : ""} ${i > 0 ? "md:border-l md:border-carbon-800 md:pl-8" : ""} ${i === 2 ? "max-md:pl-0" : ""}`}>
              <dt className="eyebrow order-2 mt-1 text-zinc-500">{label}</dt>
              <dd className="font-display text-5xl font-bold italic tabular-nums text-white">{n}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* ── Shop by type ─────────────────────────────────── */}
      <section className="mx-auto max-w-7xl px-4 pt-20">
        <SectionHead index="01" title="Shop by machine" />
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-sm border border-carbon-800 bg-carbon-800 md:grid-cols-4">
          {CATEGORIES.map((c) => {
            const ls = listings.filter((l) => l.model.category === c.id);
            const from = Math.min(...ls.map((l) => l.price));
            return (
              <Link key={c.id} href={`/listings?category=${c.id}`} className="group relative overflow-hidden bg-carbon-900 p-4 transition sm:p-6 hover:bg-carbon-850">
                <span className="display pointer-events-none absolute -bottom-3 -right-2 text-[72px] sm:text-[110px] text-carbon-800 transition group-hover:text-carbon-700">{SHORT[c.id]}</span>
                <div className="relative">
                  <div className="font-display text-2xl font-bold uppercase italic text-white sm:text-3xl">{c.plural}</div>
                  <div className="mt-1 text-sm text-zinc-500">{c.blurb}</div>
                  <div className="mt-10 flex flex-wrap items-baseline gap-x-3 text-sm">
                    <span className="font-semibold text-white">{ls.length} listed</span>
                    {ls.length > 0 && <span className="text-zinc-500">from {cad(from)}</span>}
                  </div>
                  <span className="mt-4 inline-block text-xs font-bold uppercase tracking-wider text-brand-400 transition group-hover:translate-x-1">Browse →</span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {homeFeatured.length > 0 && (
        <div className="mx-auto max-w-7xl px-4 pt-14">
          <FeaturedStrip listings={homeFeatured} placement="home" />
        </div>
      )}

      {/* ── Deals ────────────────────────────────────────── */}
      {deals.length > 0 && (
      <section className="mx-auto max-w-7xl px-4 pt-20">
        <SectionHead index="02" title="Below similar listings" href="/listings?condition=used&deal=great&deal=good" link="All good deals" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {deals.map((l) => <DealCard key={l.id} l={l} />)}
        </div>
      </section>
      )}

      {/* ── Buyer's checklist ────────────────────────────── */}
      <section className="mx-auto mt-20 max-w-7xl px-4">
        <div className="grid gap-10 rounded-sm border border-carbon-800 bg-carbon-900 p-6 md:p-10 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <div className="eyebrow text-brand-400">03 — Buyer&apos;s checklist</div>
            <h2 className="display mt-4 text-5xl md:text-6xl">Check it.<br />Then buy it.</h2>
            <p className="mt-5 max-w-sm leading-relaxed text-zinc-400">
              Recalls, service bulletins and the problems owners report on each model, with sources.
              What to look for, the usual fix, and the cost. Information only, not an inspection.
            </p>
            <Link href="/issues" className="mt-8 inline-block rounded-sm border border-carbon-600 px-5 py-3 text-xs font-bold uppercase tracking-wider text-white transition hover:border-white">
              Open the buyer&apos;s checklist
            </Link>
          </div>
          <ol className="divide-y divide-carbon-800 border-y border-carbon-800">
            {issues.map((i, n) => {
              const m = getModel(i.modelSlug)!;
              return (
                <li key={i.id}>
                  <Link href={`/research/${m.slug}#issues`} className="group grid grid-cols-[2.5rem_1fr_auto] items-baseline gap-4 py-4">
                    <span className="font-display text-xl font-bold italic tabular-nums text-zinc-600">{String(n + 1).padStart(2, "0")}</span>
                    <span>
                      <span className="eyebrow block text-zinc-500">{m.make} {m.model} · {i.years}</span>
                      <span className="mt-1 block font-semibold text-white group-hover:text-brand-400">{i.title}</span>
                    </span>
                    <span className="text-right text-xs text-zinc-500">
                      <span className={`mb-1 block font-bold uppercase ${i.severity === "major" ? "text-brand-400" : i.severity === "moderate" ? "text-amber-400" : "text-zinc-400"}`}>{i.severity}</span>
                      {i.kind === "recall" ? "Recall" : i.kind === "service-bulletin" ? "Bulletin" : "Owner-reported"}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* ── Offers + reliability ─────────────────────────── */}
      <section className="mx-auto grid max-w-7xl gap-14 px-4 py-20 lg:grid-cols-[1.5fr_1fr]">
        <div className="min-w-0">
          <SectionHead index="04" title="Factory offers" href="/deals" link="All offers" />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="eyebrow border-b border-carbon-700 text-left text-zinc-500">
                  <th className="pb-3 font-semibold">Brand</th>
                  <th className="pb-3 font-semibold">Program</th>
                  <th className="pb-3 text-right font-semibold">Value</th>
                  <th className="pb-3 text-right font-semibold">Ends</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-carbon-800">
                {offers.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3.5 pr-4 font-semibold text-white">{p.make}</td>
                    <td className="py-3.5 pr-4">
                      <div className="text-zinc-200">{p.title}</div>
                      <div className="text-xs text-zinc-500">{promoTypeLabel(p.type)}</div>
                    </td>
                    <td className="py-3.5 text-right font-semibold text-emerald-400">{p.amount}</td>
                    <td className={`py-3.5 pl-4 text-right tabular-nums ${daysUntil(p.ends) <= 31 ? "text-brand-400" : "text-zinc-500"}`}>{shortDate(p.ends).replace(/, \d{4}$/, "")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-xs font-bold uppercase tracking-wider">
            {[["Military", "military"], ["First responder", "first-responder"], ["Pro & industry", "pro"], ["Farm & ag", "ag"]].map(([label, t]) => (
              <Link key={t} href={`/deals?type=${t}`} className="text-zinc-400 transition hover:text-white">{label} →</Link>
            ))}
          </div>
        </div>

        <div>
          <SectionHead index="05" title="Research a model" href="/research" link="All models" />
          <ol className="divide-y divide-carbon-800 border-y border-carbon-800">
            {ranked.map(({ r: { model: m, reviewedAt }, n: count }, n) => (
              <li key={m.slug}>
                <Link href={`/research/${m.slug}`} className="group flex items-center gap-4 py-4">
                  <span className="font-display w-7 text-xl font-bold italic text-zinc-600">{n + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-white group-hover:text-brand-400">{m.make} {m.model}</span>
                    <span className="text-xs text-zinc-500">{m.segment}{reviewedAt ? " · reviewed" : ""}</span>
                  </span>
                  <span className="text-right">
                    <span className="font-display block text-2xl font-bold italic tabular-nums text-white">{count}</span>
                    <span className="eyebrow text-[9px] text-zinc-500">For sale</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
}

function SectionHead({ index, title, href, link }: { index: string; title: string; href?: string; link?: string }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4 border-b border-carbon-800 pb-4">
      <h2 className="flex items-baseline gap-3">
        <span className="font-display text-sm font-bold italic text-brand-500">{index}</span>
        <span className="font-display text-3xl font-bold uppercase italic tracking-tight text-white">{title}</span>
      </h2>
      {href && (
        <Link href={href} className="whitespace-nowrap text-xs font-bold uppercase tracking-wider text-zinc-400 transition hover:text-white">
          {link} →
        </Link>
      )}
    </div>
  );
}

function dealLabel(l: Listing) {
  return DEAL_RATINGS.find((d) => d.id === l.deal)?.label ?? "";
}

function HeroMachine() {
  return (
    <div className="relative -mx-4 mb-2 sm:mx-0">
      {/* studio spotlight + red rim glow so a black machine reads on a black page */}
      <div aria-hidden className="absolute inset-x-[10%] top-0 bottom-[35%] rounded-full bg-[radial-gradient(closest-side,rgba(255,255,255,0.07),transparent)] blur-2xl" />
      <div aria-hidden className="absolute inset-x-[20%] top-[10%] bottom-[30%] rounded-full bg-[radial-gradient(closest-side,rgba(225,18,31,0.3),transparent)] blur-3xl" />
      <div className="relative">
        {/* Snow the sled sits in: a ground surface behind it, then contact shadows. Coordinates match the 1400x796 image. */}
        <svg aria-hidden viewBox="0 0 1400 796" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
          <defs>
            <radialGradient id="snow-ground" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#dbe6f0" stopOpacity="0.22" />
              <stop offset="60%" stopColor="#c7d4e0" stopOpacity="0.07" />
              <stop offset="100%" stopColor="#c7d4e0" stopOpacity="0" />
            </radialGradient>
            <filter id="soft-12" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="12" /></filter>
            <filter id="soft-26" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="26" /></filter>
          </defs>
          <ellipse cx="720" cy="660" rx="820" ry="190" fill="url(#snow-ground)" />
          <g fill="#000" filter="url(#soft-26)" opacity="0.75">
            <ellipse cx="370" cy="612" rx="320" ry="34" />
            <ellipse cx="820" cy="706" rx="250" ry="26" />
            <ellipse cx="1130" cy="622" rx="230" ry="22" />
          </g>
          <g fill="#000" filter="url(#soft-12)" opacity="0.6">
            <ellipse cx="360" cy="604" rx="270" ry="14" />
            <ellipse cx="800" cy="700" rx="200" ry="10" />
            <ellipse cx="1120" cy="616" rx="190" ry="9" />
          </g>
        </svg>
        <Image
          src="/img/hero-sled.webp"
          alt="Black mountain snowmobile with orange suspension"
          width={1400}
          height={796}
          priority
          sizes="(min-width: 1024px) 560px, 100vw"
          className="relative w-full"
        />
        {/* Powder in front of the track lugs and skis, so it sits in the snow rather than on top of the page. */}
        <svg aria-hidden viewBox="0 0 1400 796" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
          <defs>
            <radialGradient id="powder" cx="50%" cy="40%" r="50%">
              <stop offset="0%" stopColor="#f1f5f9" stopOpacity="0.5" />
              <stop offset="60%" stopColor="#e2e8f0" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#e2e8f0" stopOpacity="0" />
            </radialGradient>
            <filter id="powder-blur" x="-20%" y="-100%" width="140%" height="300%"><feGaussianBlur stdDeviation="6" /></filter>
          </defs>
          <g fill="url(#powder)" filter="url(#powder-blur)">
            <ellipse cx="200" cy="604" rx="170" ry="26" />
            <ellipse cx="420" cy="612" rx="200" ry="28" />
            <ellipse cx="590" cy="618" rx="120" ry="22" />
            <ellipse cx="720" cy="712" rx="170" ry="20" />
            <ellipse cx="900" cy="716" rx="150" ry="18" />
            <ellipse cx="1060" cy="628" rx="160" ry="18" />
            <ellipse cx="1240" cy="624" rx="140" ry="16" />
          </g>
        </svg>
      </div>
    </div>
  );
}

function FeaturedDeal({ l }: { l: Listing }) {
  const pct = l.marketValue > 0 ? Math.round((l.savings / l.marketValue) * 100) : 0;
  return (
    <Link href={`/listings/${l.id}`} className="group relative grid grid-cols-[1fr_auto] items-center gap-4 rounded-sm border border-carbon-700 bg-carbon-900/90 p-5 backdrop-blur transition hover:border-carbon-600">
      <div className="min-w-0">
        <div className="flex items-center gap-3 whitespace-nowrap">
          <span className="eyebrow text-zinc-500">Lowest vs similar listings</span>
          <span className="hidden text-[11px] font-bold uppercase tracking-wider text-emerald-400 sm:inline">{dealLabel(l)}</span>
        </div>
        <div className="font-display mt-2 text-xl font-bold sm:truncate sm:text-2xl uppercase italic leading-none text-white">
          {l.year} {l.model.make} {l.model.model}
        </div>
        <div className="mt-1.5 text-xs text-zinc-500">
          {num(l.usage)} {l.usageUnit} · {l.city.name}, {l.city.province}
          {pct > 0 && (
            <>
              {" "}· <span className="whitespace-nowrap font-semibold text-emerald-400">{pct}% below similar listings</span>
            </>
          )}
        </div>
      </div>
      <div className="text-right">
        <div className="font-display text-3xl font-bold tabular-nums text-white">{cad(l.price)}</div>
        {pct > 0 && <div className="text-xs tabular-nums text-zinc-500">median {cad(l.marketValue)}</div>}
      </div>
    </Link>
  );
}

function DealCard({ l }: { l: Listing }) {
  return (
    <Link href={`/listings/${l.id}`} className="group flex flex-col rounded-sm border border-carbon-800 bg-carbon-900 p-5 transition hover:border-carbon-600">
      <div className="flex items-center justify-between">
        <span className="eyebrow text-zinc-500">{SHORT[l.model.category]} · {l.city.province}</span>
        <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">{dealLabel(l)}</span>
      </div>
      <div className="mt-4 font-semibold leading-snug text-white group-hover:text-brand-400">
        {l.year} {l.model.make} {l.model.model}
      </div>
      <div className="mt-1 text-xs text-zinc-500">{num(l.usage)} {l.usageUnit} · {l.seller}</div>
      <div className="mt-auto pt-6">
        <div className="font-display text-3xl font-bold tabular-nums text-white">{cad(l.price)}</div>
        <div className="mt-1 text-xs text-zinc-500">
          <span className="font-semibold text-emerald-400">{cad(l.savings)} below</span> the median of {l.market?.status === "ok" ? l.market.count : ""} similar
        </div>
      </div>
    </Link>
  );
}

/** Diagonal livery stripes echoing the logo. */
function Stripes() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(225,18,31,0.12),transparent_55%)]" />
      <svg className="absolute -right-24 top-0 hidden h-full lg:block" viewBox="0 0 400 600" preserveAspectRatio="xMaxYMid slice">
        <path d="M180 0 H230 L50 600 H0 Z" fill="#e1121f" opacity="0.55" />
        <path d="M290 0 H330 L150 600 H110 Z" fill="#ffffff" opacity="0.06" />
      </svg>
    </div>
  );
}

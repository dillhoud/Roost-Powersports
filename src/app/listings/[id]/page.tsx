import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { promoTypeLabel } from "@/data/promos";
import { getIssues, getPromos } from "@/lib/content";
import { liveListings, timeOnMarket, type Listing } from "@/lib/listings";
import { findListing, getInventory, toListing } from "@/lib/inventory";
import { currentDealer } from "@/lib/dealer-auth";
import { isAdmin } from "@/lib/auth";
import { STATUS_LABEL, isSearchable } from "@/lib/listing-status";
import { specRows } from "@/lib/vehicle-specs";
import { TrackView } from "@/components/Track";
import { StickyContact } from "@/components/StickyContact";

/** Buyers see only the end of the VIN; the dealer shares the full number on request. */
function maskVin(vin: string) {
  return vin.length <= 6 ? vin : `${"•".repeat(Math.min(11, vin.length - 6))}${vin.slice(-6)}`;
}
import { hasDb, prisma } from "@/lib/db";
import { ListingGallery } from "@/components/ListingGallery";
import { LeadForm } from "@/components/LeadForm";
import { ReportListing } from "@/components/ReportListing";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { bestPromoRate } from "@/lib/finance";
import { CATEGORIES } from "@/data/catalog";
import { PaymentCalculator } from "@/components/PaymentCalculator";
import { compareHref, rivals } from "@/lib/compare";
import { CompareToggle } from "@/components/CompareTray";
import { scoreFor } from "@/lib/reviews";
import { num, cad, shortDate } from "@/lib/format";
import { DealBadge, DealMeter } from "@/components/DealBadge";
import { VehicleArt } from "@/components/VehicleArt";
import { Stars } from "@/components/Stars";
import { IssueCard } from "@/components/IssueCard";
import { ListingCard } from "@/components/ListingCard";
import { FitmentEquipment } from "@/components/FitmentEquipment";
import { getCatalogByVersion } from "@/lib/fitment/store";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ preview?: string }> };

/**
 * Public listings come from the inventory. With ?preview=1 the owning dealer or a Roost admin can
 * also see a unit that isn't public (draft, in review, paused, archived, rejected or hidden).
 */
async function loadListing(id: string, preview: boolean): Promise<{ l: Listing; all: Listing[]; previewOf?: string } | null> {
  const all = await getInventory();
  const l = all.find((x) => x.id === id);
  if (l && !preview) return { l, all };
  if (!preview || !hasDb) return l ? { l, all } : null;
  const row = await prisma.listing.findUnique({ where: { id }, include: { dealer: true } });
  if (!row) return null;
  const [dealer, admin] = await Promise.all([currentDealer(), isAdmin()]);
  if (!admin && dealer?.id !== row.dealerId) return l ? { l, all } : null;
  return { l: toListing(row), all, previewOf: row.hidden ? "Hidden by Roost" : STATUS_LABEL[row.status] };
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  if ((await searchParams).preview) return { title: "Preview", robots: { index: false } };
  const l = await findListing((await params).id);
  return {
    title: l ? `${l.year} ${l.model.make} ${l.model.model} — ${cad(l.price)}` : "Listing",
    // Sample listings (shown before dealers join) shouldn't end up in search results.
    ...(l && !l.real ? { robots: { index: false } } : {}),
  };
}

export default async function ListingPage({ params, searchParams }: Props) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const found = await loadListing(id, Boolean(sp.preview));
  if (!found) notFound();
  const { l, all, previewOf } = found;
  // Count a view for real listings, after the page has been sent (not previews).
  if (l.real && hasDb && !previewOf) after(() => prisma.listing.update({ where: { id: l.id }, data: { views: { increment: 1 } } }).catch(() => {}));
  // Equipment labels come from the catalog version the listing was checked against.
  const fitmentCatalog = l.fitment ? await getCatalogByVersion(l.fitment.catalogVersion) : null;
  const m = l.model;
  /** In the research catalog: has ratings, a buyer's checklist and comparisons. */
  const inCatalog = Boolean(m.slug);
  const issues = inCatalog ? await getIssues(m.slug) : [];
  const score = inCatalog ? scoreFor(m.slug) : null;
  const promos = (await getPromos(m.make)).filter((p) => p.categories.includes(m.category));
  const sameModel = (x: typeof l) => (inCatalog ? x.modelSlug === m.slug : x.model.make === m.make && x.model.model === m.model);
  const similar = liveListings(all)
    .filter((x) => sameModel(x) && x.id !== l.id)
    .sort((a, b) => Math.abs(a.year - l.year) - Math.abs(b.year - l.year))
    .slice(0, 3);
  const pct = Math.round((Math.abs(l.savings) / l.marketValue) * 100);
  const tom = timeOnMarket(all, l);
  const gone = !isSearchable(l.status) && l.status !== "pending_sale";
  const plural = CATEGORIES.find((c) => c.id === m.category)!.plural;
  const peerPlural = plural === "ATVs" ? plural : plural.toLowerCase();
  const promoRate = bestPromoRate(promos, m.make, m.category);
  const original = l.history[0].price;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      {l.real && !previewOf && <TrackView name="listing_view" id={l.id} listingId={l.id} dealerId={l.dealerId} />}
      {l.real && !gone && !previewOf && (
        // Phones: the contact form is far down the page, so keep a way to it on screen.
        <StickyContact />
      )}
      {previewOf && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-sky-400/40 bg-sky-400/10 px-4 py-3 text-sm text-sky-200">
          <span><b>Preview.</b> Buyers can&apos;t see this unit. Status: {previewOf}.</span>
          <Link href={`/dealer/inventory/${l.id}`} className="font-semibold text-white hover:underline">Back to editing →</Link>
        </div>
      )}
      <nav className="mb-4 text-sm text-zinc-500">
        <Link href="/listings" className="hover:underline">Buy</Link> /{" "}
        <Link href={`/listings?category=${m.category}`} className="hover:underline">{m.category.toUpperCase()}</Link> /{" "}
        {inCatalog ? <Link href={`/listings?model=${m.slug}`} className="hover:underline">{m.make} {m.model}</Link> : <span>{m.make} {m.model}</span>}
      </nav>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          {l.photos.length > 0 ? (
            <ListingGallery photos={l.photos} alt={`${l.year} ${m.make} ${m.model} ${l.trim}`.trim()} />
          ) : (
            <div className="card overflow-hidden">
              <VehicleArt category={m.category} color={l.color} className="h-72 md:h-96" />
            </div>
          )}

          {l.description && (
            <div className="card p-6">
              <h2 className="text-lg font-bold">From the dealer</h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-zinc-300">{l.description}</p>
            </div>
          )}

          <div className="card p-6">
            <h2 className="text-lg font-bold">Overview</h2>
            <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
              {[
                ["Trim / package", l.trim],
                ["Condition", l.condition === "new" ? "New" : l.demo ? "Demo" : `Used · ${l.grade}`],
                [l.usageUnit === "hrs" ? "Hours" : "Kilometres", num(l.usage)],
                ...(inCatalog
                  ? [
                      ["Engine", m.engine],
                      ["Horsepower", m.hp ? `${m.hp} hp` : "—"],
                      ["Seats", m.seats ?? (m.category === "motorcycle" ? 2 : 1)],
                    ]
                  : []),
                ["Colour", l.color],
                ["Title", l.titleStatus],
                ["Owners", l.owners === 0 ? "None (new)" : l.owners === 1 ? "1 owner" : `${l.owners} owners`],
                ["Service records", l.condition === "new" ? "—" : { full: "Full history", partial: "Some records", none: "None provided" }[l.serviceRecords]],
                ["VIN / serial", l.vin ? <span className="font-mono text-xs" title="Ask the dealer for the full VIN">{maskVin(l.vin)}</span> : "Ask the dealer"],
                ...(l.stockNumber ? [["Stock #", l.stockNumber]] : []),
                ...(l.location ? [["Location", l.location]] : []),
                ...specRows(m.category, l.specs ?? {}).map((r) => [r.label, r.value]),
                ...(inCatalog ? [["Segment", m.segment]] : []),
              ].map(([k, v]) => (
                <div key={k as string}>
                  <dt className="text-zinc-500">{k}</dt>
                  <dd className="font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
            {(
              [
                [l.fitment ? "Other features" : "Factory features & options", l.features],
                ["Accessories", l.accessories ?? []],
                ["Modifications", l.modifications ?? []],
              ] as [string, string[]][]
            )
              .filter(([, list]) => list.length > 0)
              .map(([title, list]) => (
                <div key={title} className="mt-5">
                  <div className="text-sm font-semibold">{title}</div>
                  <div className="mt-2 flex flex-wrap gap-1.5">{list.map((f) => <span key={f} className="chip">{f}</span>)}</div>
                </div>
              ))}
            {l.serviceNotes && (
              <div className="mt-5">
                <div className="text-sm font-semibold">Service history</div>
                <p className="mt-1 whitespace-pre-line text-sm text-zinc-300">{l.serviceNotes}</p>
              </div>
            )}
          </div>

          {l.fitment && fitmentCatalog && (
            <div className="card p-6">
              <FitmentEquipment fitment={l.fitment} catalog={fitmentCatalog} />
            </div>
          )}

          {inCatalog && (
          <div className="card p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold">Buyer&apos;s checklist for the {m.make} {m.model}</h2>
              <div className="flex flex-wrap items-center gap-4">
                <CompareToggle slug={m.slug} name={`${m.make} ${m.model}`} />
                <Link href={compareHref([m.slug, ...rivals(m).map((r) => r.slug)])} className="text-sm font-semibold text-brand-400 hover:underline">Compare with rivals →</Link>
                <Link href={`/research/${m.slug}#issues`} className="text-sm font-semibold text-brand-400 hover:underline">Full model report →</Link>
              </div>
            </div>
            <p className="mt-1 text-sm text-zinc-500">What to look at, or ask the dealer about. Receipts showing the work is done are a good sign.</p>
            <div className="mt-4 space-y-3">
              {issues.map((i) => <IssueCard key={i.id} issue={i} highlightYear={l.year} />)}
            </div>
          </div>
          )}
        </div>

        {/* Sidebar */}
        <aside className="space-y-4 lg:sticky lg:top-20 lg:h-fit">
          <div className="card p-6">
            {(l.status === "pending_sale" || l.status === "sold") && !previewOf && (
              <div className={`-mx-6 -mt-6 mb-4 px-6 py-2.5 text-sm font-bold ${l.status === "pending_sale" ? "bg-amber-500/15 text-amber-300" : "bg-carbon-700 text-zinc-300"}`}>
                {l.status === "pending_sale" ? "Sale pending: the dealer has a deposit on this one" : "Sold"}
              </div>
            )}
            <h1 className="text-xl font-extrabold leading-tight">{l.year} {m.make} {m.model} <span className="text-zinc-400">{l.trim}</span></h1>
            <p className="text-sm text-zinc-500">{l.city.name}, {l.city.province} · listed {l.daysOnMarket} days ago</p>
            <div className="mt-4 flex flex-wrap items-baseline gap-x-3">
              <span className="text-3xl font-extrabold">{l.price > 0 ? cad(l.price) : "Price not set"}</span>
              {l.wasPrice && (
                <>
                  <span className="text-sm text-zinc-500 line-through">{cad(l.wasPrice)}</span>
                  <span className="rounded-sm bg-brand-500 px-1.5 py-0.5 text-[11px] font-bold uppercase text-white">Sale</span>
                </>
              )}
            </div>
            {l.priceDrop > 0 && <div className="text-sm font-semibold text-emerald-400">↓ Dropped {cad(l.priceDrop)}</div>}
            {l.deal ? (
            <>
            <div className="mt-4"><DealBadge deal={l.deal} size="lg" /></div>
            <p className="mt-3 text-sm text-zinc-400">
              {pct === 0 ? (
                <>This price is <b>right at</b> our estimated market value of </>
              ) : (
                <>This price is <b>{cad(Math.abs(l.savings))} ({pct}%) {l.savings >= 0 ? "below" : "above"}</b> our estimated market value of{" "}</>
              )}
              <b>{cad(l.marketValue)}</b> for a {l.year} with {num(l.usage)} {l.usageUnit}.
            </p>
            <div className="mt-4"><DealMeter price={l.price} market={l.marketValue} /></div>
            </>
            ) : (
              <p className="mt-4 text-xs text-zinc-500">No deal rating: we don&apos;t have enough market data for this model yet.</p>
            )}
            <div className="mt-5 grid gap-2">
              {gone ? (
                <a href={inCatalog ? `/listings?model=${m.slug}` : `/listings?q=${encodeURIComponent(m.model)}`} className="btn-primary">See similar {m.model} listings</a>
              ) : (
                <>
                  <a href="#contact" className="btn-primary">Contact dealer</a>
                  {l.dealerPhone && <a href={`tel:${l.dealerPhone.replace(/[^\d+]/g, "")}`} data-listing={l.id} data-dealer={l.dealerId} className="btn-ghost">Call {l.dealerPhone}</a>}
                </>
              )}
            </div>
            <ul className="mt-4 flex flex-wrap gap-1.5">
              <li className="chip">{l.priceType === "fixed" ? "No-haggle price" : "Price negotiable"}</li>
              <li className={l.financing ? "chip border-emerald-500/30 text-emerald-300" : "chip"}>{l.financing ? "Financing available" : "No dealer financing"}</li>
              <li className={l.delivery ? "chip border-emerald-500/30 text-emerald-300" : "chip"}>{l.delivery ? "Delivery available" : "Pickup only"}</li>
              {l.tradeIns && <li className="chip border-emerald-500/30 text-emerald-300">Trade-ins accepted</li>}
            </ul>
            <div className="mt-4 border-t border-carbon-800 pt-4 text-sm">
              {l.dealerSlug ? (
                <Link href={`/dealers/${l.dealerSlug}`} className="font-semibold hover:text-brand-400">{l.seller} →</Link>
              ) : (
                <div className="font-semibold">{l.seller}</div>
              )}
              {l.dealerVerified && <div className="my-1.5"><VerifiedBadge /></div>}
              <div className="text-zinc-500">Dealer · {l.city.name}, {l.city.province} {l.postalCode}</div>
              <div className="mt-1 text-xs text-zinc-600">Listed {shortDate(l.listedAt)} · updated {shortDate(l.updatedAt)}</div>
            </div>
          </div>

          {!gone && (
            <div id="contact" className="card scroll-mt-24 p-5">
              <h2 className="font-bold">Contact {l.seller}</h2>
              {l.real ? (
                <LeadForm listingId={l.id} dealerId={l.dealerId} dealerName={l.seller} tradeIns={l.tradeIns ?? false} listingTitle={`${l.year} ${m.make} ${m.model} ${l.trim}`.trim()} />
              ) : (
                <p className="mt-2 text-sm text-zinc-500">This is a sample listing, shown while dealers join Roost, so there&apos;s no dealer to contact yet.</p>
              )}
            </div>
          )}

          {l.real && (
            <div className="px-1">
              <ReportListing listingId={l.id} />
            </div>
          )}

          <div className="card p-5 text-sm">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-bold">Time on market</h2>
              <span className="text-xs text-zinc-500">similar listings: ~{tom.median} days</span>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="font-display text-3xl font-bold italic tabular-nums text-white">{tom.days}</span>
              <span className="text-zinc-500">days listed</span>
            </div>
            <div className="relative mt-2 h-2 rounded-full bg-carbon-800" aria-hidden>
              <div
                className={`absolute inset-y-0 left-0 rounded-full ${tom.level === "long" ? "bg-amber-400" : tom.level === "fresh" ? "bg-brand-500" : "bg-sky-400"}`}
                style={{ width: `${Math.max(4, tom.longerThanPct)}%` }}
              />
            </div>
            <p className="mt-3 text-zinc-400">
              {tom.level === "fresh" && <>Just listed. Well-priced machines can sell quickly, so ask about availability soon.</>}
              {tom.level === "typical" && <>About normal. Similar {peerPlural} are usually listed around {tom.median} days.</>}
              {tom.level === "long" && (
                <>Listed longer than <b className="text-amber-300">{tom.longerThanPct}%</b> of similar listings. The dealer may be open to an offer below asking.</>
              )}
            </p>
            {l.history.length > 1 && (
              <div className="mt-4 border-t border-carbon-800 pt-3">
                <div className="font-semibold">Price history</div>
                <ul className="mt-2 space-y-1">
                  {l.history.map((h, i) => (
                    <li key={h.daysAgo} className="flex justify-between">
                      <span className="text-zinc-500">{i === 0 ? `Listed ${h.daysAgo} days ago` : `Dropped ${h.daysAgo} days ago`}</span>
                      <span className="font-semibold">{cad(h.price)}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 font-semibold text-emerald-400">
                  {cad(original - l.price)} ({Math.round(((original - l.price) / original) * 100)}%) less than first listed
                </p>
              </div>
            )}
          </div>

          {!gone && <PaymentCalculator price={l.price} condition={l.condition} financing={l.financing} province={l.city.province} promo={promoRate} />}

          {inCatalog && (
          <Link
            href={`/value?model=${m.slug}&year=${l.year}&usage=${l.usage}`}
            className="card block p-5 text-sm transition hover:border-brand-500"
          >
            <div className="font-bold">Trading one in?</div>
            <div className="mt-1 text-zinc-500">See what your machine is worth →</div>
          </Link>

          )}

          {score && (
          <Link href={`/research/${m.slug}`} className="card block p-5 transition hover:border-brand-500">
            <div className="text-sm font-bold">Owner rating</div>
            <div className="mt-1 flex items-center gap-2">
              <Stars value={score.avg} />
              <span className="font-bold">{score.avg.toFixed(1)}</span>
              <span className="text-sm text-zinc-500">{score.count} reviews · {score.recommendPct}% recommend</span>
            </div>
          </Link>
          )}

          {promos.length > 0 && (
            <div className="card p-5">
              <div className="text-sm font-bold">{m.make} offers that may apply</div>
              <ul className="mt-2 space-y-2 text-sm">
                {promos.map((p) => (
                  <li key={p.id} className="flex justify-between gap-3">
                    <span><span className="font-medium">{p.title}</span> <span className="text-zinc-500">· {promoTypeLabel(p.type)}</span></span>
                    <span className="whitespace-nowrap font-semibold text-emerald-400">{p.amount}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-zinc-500">Factory offers usually apply to new units. Confirm with the dealer.</p>
            </div>
          )}
        </aside>
      </div>

      {similar.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-4 font-display text-3xl font-bold uppercase italic tracking-tight text-white">Similar {m.make} {m.model} listings</h2>
          <div className="space-y-3">{similar.map((s) => <ListingCard key={s.id} l={s} />)}</div>
        </section>
      )}
    </div>
  );
}

import Link from "next/link";
import { categoryLabel } from "@/data/catalog";
import { getInventory } from "@/lib/inventory";
import { DEAL_RATINGS, liveListings, type Listing } from "@/lib/listings";
import { SPEC_FIELDS } from "@/lib/vehicle-specs";
import { trustIndicators } from "@/lib/trust";
import { cad, num, shortDate } from "@/lib/format";
import { MIN_COMPARABLES } from "@/lib/price-intel";
import { Photo } from "@/components/Photo";
import { VehicleArt } from "@/components/VehicleArt";
import { HowCalculated } from "@/components/PriceIntel";

export const MAX_LISTINGS = 4;

type Cell = React.ReactNode;
interface Row {
  label: string;
  cells: Cell[];
  /** Numbers to pick the best cell; undefined = not compared for that column. */
  score?: (number | undefined)[];
  better?: "high" | "low";
}

const NONE = <span className="text-zinc-600">Not listed</span>;
const list = (xs?: string[]) => (xs && xs.length ? <ul className="space-y-0.5">{xs.map((x) => <li key={x}>• {x}</li>)}</ul> : NONE);

function spec(l: Listing, key: string): Cell {
  const v = l.specs?.[key];
  if (v === undefined || v === "") return NONE;
  const f = SPEC_FIELDS[l.model.category]?.find((x) => x.key === key);
  return typeof v === "boolean" ? (v ? "Yes" : "No") : f?.unit ? `${v} ${f.unit}` : String(v);
}

function sections(ls: Listing[]): { title: string; rows: Row[] }[] {
  const keysUsed = new Set(["engineCc", "trackLength", "drivetrain", "seating"]);
  // Any other specs these listings have, by label.
  const otherSpecs = [...new Map(ls.flatMap((l) => (SPEC_FIELDS[l.model.category] ?? []).filter((f) => !keysUsed.has(f.key)).map((f) => [f.key, f.label] as const))).entries()];
  return [
    {
      title: "Overview",
      rows: [
        { label: "Price", cells: ls.map((l) => <span key="p" className="font-bold text-white">{cad(l.price)}{l.wasPrice ? <span className="ml-1.5 text-xs font-normal text-zinc-500 line-through">{cad(l.wasPrice)}</span> : null}</span>), score: ls.map((l) => l.price), better: "low" },
        { label: "Year", cells: ls.map((l) => l.year), score: ls.map((l) => l.year), better: "high" },
        { label: "Make", cells: ls.map((l) => l.model.make) },
        { label: "Model", cells: ls.map((l) => l.model.model) },
        { label: "Trim", cells: ls.map((l) => l.trim || NONE) },
        { label: "Type", cells: ls.map((l) => categoryLabel(l.model.category)) },
        { label: "Condition", cells: ls.map((l) => (l.condition === "new" ? "New" : `${l.demo ? "Demo" : "Used"} · ${l.grade}`)) },
        {
          label: "Kilometres / hours",
          cells: ls.map((l) => `${num(l.usage)} ${l.usageUnit}`),
          // Only comparable when every unit uses the same measure.
          score: new Set(ls.map((l) => l.usageUnit)).size === 1 ? ls.map((l) => l.usage) : undefined,
          better: "low",
        },
      ],
    },
    {
      title: "Price & buying",
      rows: [
        {
          label: "Market position",
          cells: ls.map((l) =>
            l.market?.status === "ok" ? (
              <span key="m">
                <b>{DEAL_RATINGS.find((d) => d.id === l.deal)?.label}</b>
                <span className="block text-xs text-zinc-500">{l.savings >= 0 ? `${cad(l.savings)} below` : `${cad(-l.savings)} above`} median of {l.market.count}</span>
              </span>
            ) : (
              <span key="m" className="text-zinc-500">Not enough comparable listings yet</span>
            ),
          ),
          score: ls.map((l) => (l.market?.status === "ok" ? l.price / l.market.median : undefined)),
          better: "low",
        },
        {
          label: "Price changes",
          cells: ls.map((l) => {
            const first = l.history[0]?.price ?? l.price;
            const d = l.price - first;
            return l.history.length > 1 && d !== 0 ? <span key="h" className={d < 0 ? "text-emerald-300" : "text-amber-300"}>{d < 0 ? "Reduced" : "Raised"} {cad(Math.abs(d))} since listed</span> : "No changes";
          }),
        },
        { label: "Price type", cells: ls.map((l) => (l.priceType === "fixed" ? "No-haggle" : "Negotiable")) },
        { label: "Financing", cells: ls.map((l) => (l.financing ? "Available" : "Not offered")) },
        { label: "Trade-ins", cells: ls.map((l) => (l.tradeIns ? "Accepted" : "Not listed")) },
        { label: "Delivery", cells: ls.map((l) => (l.delivery ? "Available" : "Pickup only")) },
      ],
    },
    {
      title: "Specs",
      rows: [
        { label: "Engine", cells: ls.map((l) => (l.specs?.engineCc !== undefined ? spec(l, "engineCc") : l.model.engine || NONE)) },
        { label: "Track length", cells: ls.map((l) => (l.model.category === "snowmobile" ? spec(l, "trackLength") : <span key="t" className="text-zinc-600">n/a</span>)) },
        { label: "Drivetrain", cells: ls.map((l) => (l.model.category === "atv" || l.model.category === "sxs" ? spec(l, "drivetrain") : <span key="d" className="text-zinc-600">n/a</span>)) },
        { label: "Seating", cells: ls.map((l) => (l.specs?.seating !== undefined ? spec(l, "seating") : l.model.seats ? String(l.model.seats) : NONE)) },
        ...otherSpecs.map(([key, label]): Row => ({ label, cells: ls.map((l) => ((SPEC_FIELDS[l.model.category] ?? []).some((f) => f.key === key) ? spec(l, key) : <span key={key} className="text-zinc-600">n/a</span>)) })),
      ],
    },
    {
      title: "Equipment",
      rows: [
        { label: "Features & options", cells: ls.map((l) => list(l.features)) },
        { label: "Accessories", cells: ls.map((l) => list(l.accessories)) },
        { label: "Modifications", cells: ls.map((l) => list(l.modifications)) },
      ],
    },
    {
      title: "Listing details",
      rows: [
        { label: "Completeness", cells: ls.map((l) => (l.completeness !== undefined ? `${l.completeness}/100` : NONE)), score: ls.map((l) => l.completeness), better: "high" },
        ...["dealer", "vin", "service", "photos", "updated"].map((id): Row => ({
          label: { dealer: "Verified dealer", vin: "VIN supplied", service: "Service records", photos: "Photos", updated: "Last updated" }[id]!,
          cells: ls.map((l) => {
            const t = trustIndicators(l).find((x) => x.id === id);
            return t ? <span key={id} className={t.ok ? "text-emerald-300" : "text-zinc-500"}>{t.ok ? "✓ " : ""}{t.label}</span> : <span key={id} className="text-zinc-600">n/a (new)</span>;
          }),
        })),
      ],
    },
    {
      title: "Dealer & location",
      rows: [
        { label: "Dealer", cells: ls.map((l) => (l.dealerSlug ? <Link key="d" href={`/dealers/${l.dealerSlug}`} className="text-brand-400 hover:underline">{l.seller}</Link> : l.seller)) },
        { label: "Location", cells: ls.map((l) => l.location || `${l.city.name}, ${l.city.province}`) },
        { label: "Listed", cells: ls.map((l) => `${shortDate(l.listedAt)} (${l.daysOnMarket} days)`) },
        { label: "Stock #", cells: ls.map((l) => l.stockNumber || NONE) },
      ],
    },
  ];
}

function bestIndexes(r: Row) {
  const out = new Set<number>();
  if (!r.score || !r.better) return out;
  const vals = r.score.filter((v): v is number => v !== undefined);
  if (vals.length < 2) return out;
  const target = r.better === "high" ? Math.max(...vals) : Math.min(...vals);
  if (vals.every((v) => v === target)) return out;
  r.score.forEach((v, i) => v === target && out.add(i));
  return out;
}

/** Side-by-side comparison of up to four live listings, in sections. Scrolls sideways on phones. */
export async function ListingCompare({ ids }: { ids: string[] }) {
  const live = liveListings(await getInventory());
  const ls = [...new Set(ids)].map((id) => live.find((l) => l.id === id)).filter((l): l is Listing => !!l).slice(0, MAX_LISTINGS);
  const missing = ids.length - ls.length;
  const href = (keep: string[]) => (keep.length ? `/compare?${keep.map((k) => `l=${encodeURIComponent(k)}`).join("&")}` : "/listings");

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="display text-4xl text-white md:text-5xl">Compare listings</h1>
      <p className="mt-2 max-w-2xl text-sm text-zinc-400">
        Up to {MAX_LISTINGS} units for sale, side by side. Tick <b className="text-zinc-200">Compare</b> on listings to add them. The best in each comparable row is highlighted.
      </p>
      {missing > 0 && (
        <p className="mt-4 rounded-sm border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-sm text-amber-200">
          {missing === 1 ? "One listing is" : `${missing} listings are`} no longer for sale, so {missing === 1 ? "it's" : "they're"} not shown.
        </p>
      )}
      {ls.length === 0 ? (
        <div className="card mt-6 p-10 text-center text-zinc-500">
          None of these listings are for sale any more. <Link href="/listings" className="text-brand-400 hover:underline">Browse listings</Link>
        </div>
      ) : (
        <>
          {ls.length > 1 && <p className="mt-6 text-xs text-zinc-500 sm:hidden">Swipe the table sideways to see every unit →</p>}
          <div className="mt-2 overflow-x-auto rounded-sm border border-carbon-800 sm:mt-6">
            <table className="w-full table-fixed border-collapse text-sm" style={{ minWidth: `${120 + ls.length * 190}px` }}>
              <thead>
                <tr className="bg-carbon-900">
                  <th className="sticky left-0 z-10 w-[120px] bg-carbon-900 p-3 text-left align-bottom text-xs font-semibold uppercase tracking-wider text-zinc-500 sm:w-[180px]">
                    {ls.length === 1 ? <Link href="/listings" className="normal-case text-brand-400 hover:underline">Add another listing →</Link> : ""}
                  </th>
                  {ls.map((l) => (
                    <th key={l.id} className="border-l border-carbon-800 p-3 text-left align-top font-normal">
                      <div className="relative h-24 overflow-hidden rounded-sm bg-carbon-950">
                        {l.photos[0] ? <Photo src={l.photos[0]} alt="" sizes="200px" className="object-cover" /> : <VehicleArt category={l.model.category} className="h-24" />}
                      </div>
                      <Link href={`/listings/${l.id}?src=compare`} className="mt-2 block font-semibold leading-tight text-white hover:text-brand-400">{l.year} {l.model.make} {l.model.model} {l.trim}</Link>
                      <Link href={href(ls.filter((x) => x.id !== l.id).map((x) => x.id))} className="mt-1 inline-block text-xs text-zinc-500 hover:text-white">✕ Remove</Link>
                    </th>
                  ))}
                </tr>
              </thead>
              {sections(ls).map((sec) => (
                <tbody key={sec.title}>
                  <tr className="border-t border-carbon-700 bg-carbon-900">
                    <th scope="colgroup" colSpan={ls.length + 1} className="p-0 text-left">
                      <span className="sticky left-0 inline-block px-3 py-2 text-xs font-bold uppercase tracking-wider text-brand-400">{sec.title}</span>
                    </th>
                  </tr>
                  {sec.rows.map((r) => {
                    const best = bestIndexes(r);
                    return (
                      <tr key={r.label} className="border-t border-carbon-800 bg-carbon-950">
                        <th scope="row" className="sticky left-0 z-10 bg-carbon-950 p-3 text-left align-top text-xs font-semibold text-zinc-300">{r.label}</th>
                        {r.cells.map((c, i) => (
                          <td key={i} className={`border-l border-carbon-800 p-3 align-top ${best.has(i) ? "bg-emerald-500/10 text-emerald-200" : "text-zinc-300"}`}>{c}</td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              ))}
            </table>
          </div>
          <div className="mt-3 text-xs text-zinc-500">
            Market position needs at least {MIN_COMPARABLES} comparable listings. Roost doesn&apos;t inspect vehicles; details come from each dealer.
            <HowCalculated className="mt-2" />
          </div>
        </>
      )}
    </div>
  );
}

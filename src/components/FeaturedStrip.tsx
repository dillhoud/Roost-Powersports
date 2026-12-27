import Link from "next/link";
import type { Listing } from "@/lib/listings";
import { FEATURED_LABEL } from "@/lib/featured-rules";
import { cad, num } from "@/lib/format";
import { Photo } from "./Photo";
import { VehicleArt } from "./VehicleArt";
import { FeaturedImpressions } from "./FeaturedImpressions";

/**
 * A row of featured units, always labelled as featured. Links carry ?src=featured so enquiries
 * that start here are credited to the placement. Renders nothing when there's nothing featured.
 */
export function FeaturedStrip({ listings, placement, title = FEATURED_LABEL, note }: { listings: Listing[]; placement: "home" | "category" | "showroom"; title?: string; note?: string }) {
  if (!listings.length) return null;
  return (
    <section aria-label={FEATURED_LABEL} className="rounded-sm border border-brand-500/30 bg-brand-500/[0.04] p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="eyebrow text-brand-400">{title}</h2>
        <span className="text-[11px] text-zinc-500">{note ?? "Placement paid for or arranged by the dealer. It doesn't change deal ratings."}</span>
      </div>
      <FeaturedImpressions placement={placement} className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {listings.map((l) => (
          <Link key={l.id} href={`/listings/${l.id}?src=featured`} data-featured-id={l.id} className="group overflow-hidden rounded-sm border border-carbon-800 bg-carbon-900 transition hover:border-carbon-600">
            <div className="relative h-32 bg-carbon-950">
              {l.photos[0] ? <Photo src={l.photos[0]} alt={`${l.year} ${l.model.make} ${l.model.model}`} sizes="(max-width: 640px) 100vw, 300px" className="object-cover" /> : <VehicleArt category={l.model.category} className="h-32" />}
              <span className="absolute left-2 top-2 rounded-sm bg-brand-500 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">Featured</span>
            </div>
            <div className="p-3">
              <div className="truncate font-semibold text-white group-hover:text-brand-400">{l.year} {l.model.make} {l.model.model} {l.trim}</div>
              <div className="mt-0.5 truncate text-xs text-zinc-500">{l.condition === "new" ? "New" : `${num(l.usage)} ${l.usageUnit}`} · {l.city.name}, {l.city.province} · {l.seller}</div>
              <div className="mt-1.5 font-bold tabular-nums text-white">{cad(l.price)}</div>
            </div>
          </Link>
        ))}
      </FeaturedImpressions>
    </section>
  );
}

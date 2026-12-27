import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { hasDb, prisma } from "@/lib/db";
import { FeaturedStrip } from "@/components/FeaturedStrip";
import { livePlacements, toListings } from "@/lib/inventory";
import { ListingCard } from "@/components/ListingCard";
import { CATEGORIES } from "@/data/catalog";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { TrackView } from "@/components/Track";
import { hoursSummary, parseHours } from "@/lib/dealer-hours";

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  if (!hasDb) return null;
  return prisma.dealer.findFirst({
    where: { slug, active: true },
    include: { listings: { where: { status: { in: ["published", "pending_sale"] }, hidden: false }, orderBy: { listedAt: "desc" }, include: { placements: livePlacements() } } },
  });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = await load((await params).slug);
  return d
    ? { title: `${d.name} — inventory in ${d.city}, ${d.province}`, description: `${d.listings.length} machines for sale at ${d.name}, ${d.city}. Prices compared with similar listings where there are enough.` }
    : { title: "Dealer" };
}

export default async function DealerPage({ params }: Props) {
  const d = await load((await params).slug);
  if (!d) notFound();
  const units = await toListings(d.listings.map((l) => ({ ...l, dealer: d })));
  const counts = CATEGORIES.map((c) => ({ ...c, n: units.filter((u) => u.model.category === c.id).length })).filter((c) => c.n);
  const address = [d.street, d.city, `${d.province} ${d.postalCode}`].filter(Boolean).join(", ");
  const hours = hoursSummary(parseHours(d.hours));

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <TrackView name="showroom_view" id={d.id} dealerId={d.id} />
      <nav className="mb-4 text-sm text-zinc-500">
        <Link href="/dealers" className="hover:underline">Dealers</Link> / {d.province}
      </nav>
      <section className="card grid gap-6 p-6 md:grid-cols-[1.4fr_1fr] md:p-8">
        <div className="min-w-0">
          <div className="flex items-start gap-4">
            {d.logoUrl && (
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-sm bg-white p-1.5 sm:h-20 sm:w-20">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={d.logoUrl} alt={`${d.name} logo`} className="max-h-full max-w-full object-contain" />
              </div>
            )}
            <div className="min-w-0">
              <div className="eyebrow text-brand-400">Dealer · {d.city}, {d.province}</div>
              <h1 className="font-display mt-2 break-words text-4xl font-bold uppercase italic leading-none tracking-tight text-white sm:text-5xl">{d.name}</h1>
              {d.verification === "verified" && <div className="mt-3"><VerifiedBadge size="md" /></div>}
            </div>
          </div>
          {d.about && <p className="mt-4 whitespace-pre-line text-zinc-300">{d.about}</p>}
          <div className="mt-4 flex flex-wrap gap-1.5">
            {d.financing && <span className="chip border-emerald-500/30 text-emerald-300">Financing available</span>}
            {d.tradeIns && <span className="chip border-emerald-500/30 text-emerald-300">Trade-ins accepted</span>}
            {d.delivery && <span className="chip border-emerald-500/30 text-emerald-300">Delivers</span>}
            {counts.map((c) => <span key={c.id} className="chip">{c.n} {c.n === 1 ? c.label : c.plural}</span>)}
          </div>
        </div>
        <dl className="space-y-3 text-sm">
          <div><dt className="text-zinc-500">Address</dt><dd className="text-zinc-200">{address}</dd></div>
          {d.phone && <div><dt className="text-zinc-500">Phone</dt><dd><a href={`tel:${d.phone.replace(/[^\d+]/g, "")}`} data-dealer={d.id} className="font-semibold text-brand-400 hover:underline">{d.phone}</a></dd></div>}
          {d.publicEmail && <div><dt className="text-zinc-500">Email</dt><dd><a href={`mailto:${d.publicEmail}`} data-dealer={d.id} className="break-all text-brand-400 hover:underline">{d.publicEmail}</a></dd></div>}
          {d.website && <div><dt className="text-zinc-500">Website</dt><dd><a href={d.website} target="_blank" rel="noopener noreferrer" className="text-brand-400 hover:underline">{d.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")} ↗</a></dd></div>}
          {hours.length > 0 && (
            <div>
              <dt className="text-zinc-500">Hours</dt>
              <dd>
                <table className="mt-1 text-zinc-200">
                  <tbody>
                    {hours.map((h) => (
                      <tr key={h.label}>
                        <td className="py-0.5 pr-4 align-top text-zinc-400">{h.label}</td>
                        <td className={`py-0.5 tabular-nums ${h.hours === "Closed" ? "text-zinc-500" : ""}`}>{h.hours}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </dd>
            </div>
          )}
          <div>
            <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${d.name} ${address}`)}`} target="_blank" rel="noopener noreferrer" className="btn-ghost">Directions ↗</a>
          </div>
        </dl>
      </section>

      {units.some((u) => u.featuredIn?.includes("showroom")) && (
        <div className="mt-10"><FeaturedStrip listings={units.filter((u) => u.featuredIn?.includes("showroom")).slice(0, 4)} placement="showroom" /></div>
      )}
      <h2 className="font-display mt-10 mb-4 text-3xl font-bold uppercase italic tracking-tight text-white">
        {units.length} machine{units.length === 1 ? "" : "s"} for sale
      </h2>
      {units.length ? (
        <div className="space-y-3">{units.map((l) => <ListingCard key={l.id} l={l} />)}</div>
      ) : (
        <p className="card p-8 text-center text-sm text-zinc-500">No units listed right now. Call the dealer for current stock.</p>
      )}
    </div>
  );
}

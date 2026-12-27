import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { hasDb, prisma } from "@/lib/db";
import { toListing } from "@/lib/inventory";
import { ListingCard } from "@/components/ListingCard";
import { CATEGORIES } from "@/data/catalog";

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  if (!hasDb) return null;
  return prisma.dealer.findFirst({
    where: { slug, active: true },
    include: { listings: { where: { status: { in: ["active", "pending"] }, hidden: false }, orderBy: { listedAt: "desc" } } },
  });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = await load((await params).slug);
  return d
    ? { title: `${d.name} — inventory in ${d.city}, ${d.province}`, description: `${d.listings.length} machines for sale at ${d.name}, ${d.city}. Every unit priced against the market.` }
    : { title: "Dealer" };
}

export default async function DealerPage({ params }: Props) {
  const d = await load((await params).slug);
  if (!d) notFound();
  const units = d.listings.map((l) => toListing({ ...l, dealer: d }));
  const counts = CATEGORIES.map((c) => ({ ...c, n: units.filter((u) => u.model.category === c.id).length })).filter((c) => c.n);
  const address = [d.street, d.city, `${d.province} ${d.postalCode}`].filter(Boolean).join(", ");

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <nav className="mb-4 text-sm text-zinc-500">
        <Link href="/dealers" className="hover:underline">Dealers</Link> / {d.province}
      </nav>
      <section className="card grid gap-6 p-6 md:grid-cols-[1.4fr_1fr] md:p-8">
        <div>
          <div className="eyebrow text-brand-400">Dealer · {d.city}, {d.province}</div>
          <h1 className="font-display mt-2 text-5xl font-bold uppercase italic leading-none tracking-tight text-white">{d.name}</h1>
          {d.about && <p className="mt-4 whitespace-pre-line text-zinc-300">{d.about}</p>}
          <div className="mt-4 flex flex-wrap gap-1.5">
            {d.financing && <span className="chip border-emerald-500/30 text-emerald-300">Financing available</span>}
            {d.delivery && <span className="chip border-emerald-500/30 text-emerald-300">Delivers</span>}
            {counts.map((c) => <span key={c.id} className="chip">{c.n} {c.n === 1 ? c.label : c.plural}</span>)}
          </div>
        </div>
        <dl className="space-y-3 text-sm">
          <div><dt className="text-zinc-500">Address</dt><dd className="text-zinc-200">{address}</dd></div>
          {d.phone && <div><dt className="text-zinc-500">Phone</dt><dd><a href={`tel:${d.phone.replace(/[^\d+]/g, "")}`} className="font-semibold text-brand-400 hover:underline">{d.phone}</a></dd></div>}
          {d.website && <div><dt className="text-zinc-500">Website</dt><dd><a href={d.website} target="_blank" rel="noopener noreferrer" className="text-brand-400 hover:underline">{d.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")} ↗</a></dd></div>}
          <div>
            <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${d.name} ${address}`)}`} target="_blank" rel="noopener noreferrer" className="btn-ghost">Directions ↗</a>
          </div>
        </dl>
      </section>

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

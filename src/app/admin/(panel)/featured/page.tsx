import Link from "next/link";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { hasDb, prisma } from "@/lib/db";
import { cad } from "@/lib/format";
import { FEATURED_LABEL, PLACEMENTS, liveWhere } from "@/lib/featured-rules";
import { FeaturedPerformance } from "@/components/FeaturedPerformance";
import { removeFeature, scheduleFeature, setFeatureEnd } from "../../actions";
import { Flash } from "../ui";

const listingSelect = { id: true, year: true, make: true, model: true, trim: true, status: true, hidden: true } as const;
const iso = (d: Date) => d.toISOString().slice(0, 10);

export default async function AdminFeatured({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (!hasDb) redirect("/admin");
  const sp = await searchParams;
  const now = new Date();
  const q = (sp.q ?? "").trim();
  const forSale: Prisma.ListingWhereInput = { status: { in: ["published", "pending_sale"] }, hidden: false, dealer: { active: true } };
  const [picked, matches, live, scheduled, ended] = await Promise.all([
    sp.listing ? prisma.listing.findFirst({ where: { id: sp.listing }, include: { dealer: true } }) : null,
    q
      ? prisma.listing.findMany({
          where: { ...forSale, OR: [{ make: { contains: q, mode: "insensitive" } }, { model: { contains: q, mode: "insensitive" } }, { stockNumber: { contains: q, mode: "insensitive" } }, { dealer: { name: { contains: q, mode: "insensitive" } } }] },
          include: { dealer: true },
          take: 25,
          orderBy: { listedAt: "desc" },
        })
      : [],
    prisma.featuredPlacement.findMany({ where: liveWhere(now), include: { listing: { select: listingSelect }, dealer: { select: { name: true } } }, orderBy: { startsAt: "desc" } }),
    prisma.featuredPlacement.findMany({ where: { endedAt: null, startsAt: { gt: now } }, include: { listing: { select: listingSelect }, dealer: { select: { name: true } } }, orderBy: { startsAt: "asc" } }),
    prisma.featuredPlacement.findMany({ where: { OR: [{ endedAt: { not: null } }, { endsAt: { lte: now } }] }, include: { listing: { select: listingSelect }, dealer: { select: { name: true } } }, orderBy: { startsAt: "desc" }, take: 30 }),
  ]);
  const controls = (p: { id: string; startsAt: Date; endsAt: Date | null; endedAt: Date | null }) =>
    p.endedAt || (p.endsAt && p.endsAt <= now) ? null : (
      <div className="mt-3 flex flex-wrap items-end gap-2 border-t border-carbon-800 pt-3">
        <form action={setFeatureEnd} className="flex items-end gap-2">
          <input type="hidden" name="id" value={p.id} />
          <label className="text-xs text-zinc-500">End date<input type="date" name="endsAt" defaultValue={p.endsAt ? iso(p.endsAt) : ""} className="field mt-1 py-1.5" /></label>
          <button className="qbtn">Save end date</button>
        </form>
        <form action={removeFeature}>
          <input type="hidden" name="id" value={p.id} />
          <button className="qbtn border-red-500/40 text-red-300">{p.startsAt > now ? "Cancel" : "End now"}</button>
        </form>
      </div>
    );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Featured</h1>
        <p className="mt-1 max-w-2xl text-sm text-zinc-500">
          Schedule units into the homepage, search-results and showroom rows, all labelled &ldquo;{FEATURED_LABEL}&rdquo;. A placement stops showing as soon as the unit is sold,
          paused, hidden or its dealer is deactivated, and ends for good when the unit is sold or paused. No payment is taken here.
        </p>
        <Flash sp={sp} />
      </div>

      <section className="card p-5">
        <h2 className="font-semibold text-white">Feature a unit</h2>
        {picked ? (
          <form action={scheduleFeature} className="mt-3 space-y-4">
            <input type="hidden" name="listingId" value={picked.id} />
            <p className="text-sm text-zinc-300">
              <Link href={`/admin/listings/${picked.id}`} className="font-semibold text-white hover:text-brand-400">{picked.year} {picked.make} {picked.model} {picked.trim}</Link>{" "}
              · {picked.dealer.name} · {cad(picked.salePrice ?? picked.price)} · <span className="text-zinc-500">{picked.status.replace("_", " ")}{picked.hidden ? ", hidden" : ""}</span>{" "}
              <Link href="/admin/featured" className="text-xs text-zinc-500 underline">change</Link>
            </p>
            <fieldset className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-zinc-300">
              <legend className="label">Placements</legend>
              {PLACEMENTS.map((p) => <label key={p.id} className="flex items-center gap-2"><input type="checkbox" name="placement" value={p.id} defaultChecked={p.id !== "showroom"} className="accent-brand-500" /> {p.label}</label>)}
            </fieldset>
            <div className="grid max-w-md gap-3 sm:grid-cols-2">
              <label><span className="label">Start</span><input type="date" name="startsAt" defaultValue={iso(now)} className="field" /></label>
              <label><span className="label">End (optional)</span><input type="date" name="endsAt" defaultValue={iso(new Date(now.getTime() + 30 * 86_400_000))} className="field" /></label>
            </div>
            <button className="btn-primary">Schedule</button>
          </form>
        ) : (
          <>
            <form className="mt-3 flex max-w-md gap-2">
              <input name="q" defaultValue={q} placeholder="Make, model, stock # or dealer" className="field" />
              <button className="btn-ghost">Find</button>
            </form>
            {q && (
              <ul className="mt-3 divide-y divide-carbon-800 text-sm">
                {matches.map((l) => (
                  <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span className="min-w-0 text-zinc-300">{l.year} {l.make} {l.model} {l.trim} <span className="text-zinc-500">· {l.dealer.name}{l.stockNumber ? ` · #${l.stockNumber}` : ""}</span></span>
                    <Link href={`/admin/featured?listing=${l.id}`} className="qbtn">Feature</Link>
                  </li>
                ))}
                {matches.length === 0 && <li className="py-2 text-zinc-500">No units for sale match. Only published or sale-pending units can be featured.</li>}
              </ul>
            )}
          </>
        )}
      </section>

      {[["Live now", live], ["Scheduled", scheduled], ["Ended", ended]].map(([title, rows]) => (
        <section key={title as string}>
          <h2 className="eyebrow mb-3 text-zinc-400">{title as string} ({(rows as typeof live).length})</h2>
          {(rows as typeof live).length ? (
            <FeaturedPerformance rows={rows as typeof live} href={(id) => `/admin/listings/${id}`} actions={controls} showDealer />
          ) : (
            <p className="card p-6 text-center text-sm text-zinc-500">None.</p>
          )}
        </section>
      ))}
    </div>
  );
}

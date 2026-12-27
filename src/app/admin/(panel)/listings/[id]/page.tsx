import Link from "next/link";
import { liveWhere } from "@/lib/featured-rules";
import { notFound, redirect } from "next/navigation";
import { hasDb, prisma } from "@/lib/db";
import { cad, num } from "@/lib/format";
import { completeness } from "@/lib/listing-completeness";
import { duplicateWarnings } from "@/lib/listing-duplicates";
import { STATUSES, STATUS_LABEL, STATUS_TONE } from "@/lib/listing-status";
import { specRows, asSpecs } from "@/lib/vehicle-specs";
import { History } from "@/components/ListingHistory";
import { Photo } from "@/components/Photo";
import { VerificationTag } from "../../VerificationTag";
import { reviewListing, setListingFlag } from "../../../actions";
import { Flash } from "../../ui";
import type { Category } from "@/data/catalog";

/** One listing, for Roost admins: review it, override its status, hide/feature it, and see its history. */
export default async function AdminListing({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ msg?: string; error?: string }> }) {
  if (!hasDb) redirect("/admin");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const l = await prisma.listing.findUnique({
    where: { id },
    include: { dealer: true, events: { orderBy: { createdAt: "desc" }, take: 100 }, reports: { where: { status: { in: ["new", "under_review"] } } }, placements: { where: liveWhere(new Date()) } },
  });
  if (!l) notFound();
  const select = { id: true, dealerId: true, year: true, make: true, model: true, trim: true, price: true, usage: true, vin: true, stockNumber: true, status: true } as const;
  const others = await prisma.listing.findMany({
    where: { id: { not: l.id }, OR: [{ dealerId: l.dealerId }, ...(l.vin ? [{ vin: { equals: l.vin, mode: "insensitive" as const } }] : [])] },
    select,
  });
  const dups = duplicateWarnings(l, others);
  const c = completeness(l);
  const back = `/admin/listings/${l.id}`;
  const specs = specRows(l.category as Category, asSpecs(l.specs));

  return (
    <div className="max-w-5xl">
      <Link href="/admin/listings" className="text-xs font-bold uppercase tracking-wider text-zinc-500 hover:text-white">← Listings</Link>
      <h1 className="font-display mt-2 text-4xl font-bold uppercase italic tracking-tight text-white">
        {l.year} {l.make} {l.model} <span className="text-zinc-500">{l.trim}</span>
      </h1>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-zinc-400">
        <span className={`rounded-sm border px-1.5 py-0.5 text-[11px] font-bold uppercase ${STATUS_TONE[l.status]}`}>{STATUS_LABEL[l.status]}</span>
        {l.hidden && <span className="chip border-red-500/30 bg-red-500/10 text-red-400">Hidden</span>}
        {l.placements.length > 0 && <Link href="/admin/featured" className="chip border-brand-500 bg-brand-500 text-white">Featured</Link>}
        <span>
          by <Link href={`/admin/dealers/${l.dealerId}`} className="font-semibold text-zinc-200 hover:text-brand-400">{l.dealer.name}</Link> ({l.dealer.city}, {l.dealer.province})
        </span>
        <VerificationTag status={l.dealer.verification} />
        <Link href={`/listings/${l.id}?preview=1`} className="text-brand-400 hover:underline">Preview as buyers see it ↗</Link>
      </div>
      <Flash sp={sp} />
      {l.status === "rejected" && l.rejectionReason && <p className="mt-4 rounded-sm border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-zinc-200"><b>Rejected:</b> {l.rejectionReason}</p>}
      {l.reports.length > 0 && (
        <p className="mt-4 rounded-sm border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-zinc-200">
          {l.reports.length} open report{l.reports.length === 1 ? "" : "s"} from buyers. <Link href="/admin/reports" className="text-brand-400 hover:underline">See reports</Link>
        </p>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          {l.photos.length > 0 && (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {l.photos.slice(0, 8).map((p, i) => (
                <div key={p + i} className="relative aspect-[4/3] overflow-hidden rounded-sm bg-carbon-950"><Photo src={p} alt="" sizes="200px" /></div>
              ))}
            </div>
          )}
          <section className="card p-6 text-sm">
            <h2 className="font-semibold text-white">Details</h2>
            <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3">
              {[
                ["Type", l.category],
                ["Condition", l.condition],
                ["Price", l.price ? cad(l.price) : "—"],
                ["Sale price", l.salePrice ? cad(l.salePrice) : "—"],
                ["Usage", num(l.usage)],
                ["Stock #", l.stockNumber ?? "—"],
                ["VIN", l.vin ?? "—"],
                ["Location", l.location || "Main store"],
                ["Photos", String(l.photos.length)],
                ...specs.map((r) => [r.label, r.value]),
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-zinc-500">{k}</dt>
                  <dd className="break-words font-semibold text-zinc-200">{v}</dd>
                </div>
              ))}
            </dl>
            {l.description && <p className="mt-4 whitespace-pre-line text-zinc-300">{l.description}</p>}
          </section>
          <section className="card p-6">
            <h2 className="font-semibold text-white">History</h2>
            {l.events.length ? <History events={l.events} /> : <p className="mt-2 text-sm text-zinc-500">No history yet (units added before history was kept).</p>}
          </section>
        </div>

        <aside className="space-y-4">
          <section className="card p-5 text-sm">
            <h2 className="font-semibold text-white">Checks</h2>
            <p className={`mt-1 font-semibold ${c.canPublish ? "text-emerald-400" : "text-amber-300"}`}>{c.score}% complete{c.canPublish ? "" : `, missing ${c.missing.join(", ").toLowerCase()}`}</p>
            {dups.length > 0 ? (
              <ul className="mt-2 space-y-1 text-amber-300">{dups.map((d) => <li key={d.message}>⚠ {d.message}</li>)}</ul>
            ) : (
              <p className="mt-2 text-zinc-500">No duplicate VIN, stock # or look-alike units.</p>
            )}
          </section>

          {l.status === "pending_review" && (
            <section className="card space-y-3 border-sky-400/40 p-5">
              <h2 className="font-semibold text-white">Review</h2>
              <form action={reviewListing}>
                <input type="hidden" name="id" value={l.id} />
                <input type="hidden" name="op" value="approve" />
                <button disabled={!c.canPublish} className="btn-primary w-full disabled:opacity-50">Approve &amp; publish</button>
              </form>
              <form action={reviewListing} className="space-y-2">
                <input type="hidden" name="id" value={l.id} />
                <input type="hidden" name="op" value="reject" />
                <textarea name="reason" required rows={3} placeholder="Reason the dealer will see, e.g. Photos show a different unit" className="field" />
                <button className="btn-ghost w-full">Reject</button>
              </form>
            </section>
          )}

          <section className="card space-y-2 p-5">
            <h2 className="font-semibold text-white">Change status</h2>
            <form action={reviewListing} className="space-y-2">
              <input type="hidden" name="id" value={l.id} />
              <input type="hidden" name="op" value="status" />
              <select name="status" defaultValue={l.status} className="field">
                {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
              </select>
              <input name="note" placeholder="Note for the history (optional)" className="field" />
              <button className="btn-ghost w-full">Set status</button>
            </form>
          </section>

          <section className="card flex flex-wrap gap-2 p-5">
            <form action={setListingFlag}>
              <input type="hidden" name="id" value={l.id} />
              <input type="hidden" name="flag" value="hidden" />
              <input type="hidden" name="on" value={l.hidden ? "0" : "1"} />
              <input type="hidden" name="back" value={back} />
              <button className="btn-ghost !px-3 !py-1.5">{l.hidden ? "Unhide" : "Hide"}</button>
            </form>
            <Link href={`/admin/featured?listing=${l.id}`} className="btn-ghost !px-3 !py-1.5">Feature…</Link>
          </section>
        </aside>
      </div>
    </div>
  );
}

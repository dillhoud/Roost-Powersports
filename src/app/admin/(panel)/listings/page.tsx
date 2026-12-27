import Link from "next/link";
import { liveWhere } from "@/lib/featured-rules";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { hasDb, prisma } from "@/lib/db";
import { cad } from "@/lib/format";
import { setListingFlag } from "../../actions";
import { STATUS_LABEL, STATUS_TONE } from "@/lib/listing-status";
import { Flash } from "../ui";

const SHOW = [
  ["review", "In review"],
  ["live", "Live"],
  ["featured", "Featured"],
  ["hidden", "Hidden"],
  ["reported", "Reported"],
  ["rejected", "Rejected"],
  ["all", "All"],
] as const;

export default async function AdminListings({ searchParams }: { searchParams: Promise<{ q?: string; show?: string; msg?: string; error?: string }> }) {
  if (!hasDb) redirect("/admin");
  const sp = await searchParams;
  const inReview = await prisma.listing.count({ where: { status: "pending_review" } });
  const show = SHOW.some(([k]) => k === sp.show) ? sp.show! : inReview ? "review" : "live";
  const q = (sp.q ?? "").trim();
  const where: Prisma.ListingWhereInput = {
    ...(show === "live" ? { status: { in: ["published", "pending_sale"] }, hidden: false } : {}),
    ...(show === "review" ? { status: "pending_review" } : {}),
    ...(show === "rejected" ? { status: "rejected" } : {}),
    ...(show === "featured" ? { placements: { some: liveWhere(new Date()) } } : {}),
    ...(show === "hidden" ? { hidden: true } : {}),
    ...(show === "reported" ? { reports: { some: { status: { in: ["new", "under_review"] } } } } : {}),
    ...(q
      ? { OR: [{ make: { contains: q, mode: "insensitive" } }, { model: { contains: q, mode: "insensitive" } }, { stockNumber: { contains: q, mode: "insensitive" } }, { vin: { contains: q, mode: "insensitive" } }, { dealer: { name: { contains: q, mode: "insensitive" } } }] }
      : {}),
  };
  const rows = await prisma.listing.findMany({
    where,
    include: { dealer: true, _count: { select: { reports: { where: { status: { in: ["new", "under_review"] } } }, placements: { where: liveWhere(new Date()) } } } },
    orderBy: show === "review" ? [{ updatedAt: "asc" }] : [{ listedAt: "desc" }],
    take: 200,
  });
  const back = `/admin/listings?show=${show}${q ? `&q=${encodeURIComponent(q)}` : ""}`;
  const Flag = ({ id, flag, on, label, primary }: { id: string; flag: string; on: boolean; label: string; primary?: boolean }) => (
    <form action={setListingFlag}>
      <input type="hidden" name="id" value={id} /><input type="hidden" name="flag" value={flag} /><input type="hidden" name="on" value={on ? "1" : "0"} /><input type="hidden" name="back" value={back} />
      <button className={primary ? "btn-primary !px-3 !py-1.5 text-xs" : "btn-ghost !px-3 !py-1.5 text-xs"}>{label}</button>
    </form>
  );
  return (
    <div>
      <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Listings</h1>
      <p className="mt-1 text-sm text-zinc-500">
        Every dealer unit. Open one to approve or reject it, change its status or see its history. <b className="text-zinc-300">Hide</b> takes one off the public site (the dealer still sees it in their portal). <b className="text-zinc-300">Feature</b> puts it first in search, with a Featured tag, and in the home-page spotlight.
      </p>
      <Flash sp={sp} />
      <form className="mt-5 flex flex-wrap items-center gap-2">
        <input type="hidden" name="show" value={show} />
        <input name="q" defaultValue={q} placeholder="Make, model, stock #, VIN or dealer" className="field max-w-sm" />
        <button className="btn-ghost">Search</button>
      </form>
      <div className="mt-4 flex flex-wrap gap-2 text-sm">
        {SHOW.map(([k, label]) => (
          <Link key={k} href={`/admin/listings?show=${k}${q ? `&q=${encodeURIComponent(q)}` : ""}`} className={`chip ${k === show ? "border-brand-500 text-white" : ""}`}>{label}{k === "review" && inReview > 0 && <span className="ml-1.5 rounded-sm bg-sky-400/20 px-1 text-sky-300">{inReview}</span>}</Link>
        ))}
      </div>
      <div className="card mt-4 overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="eyebrow border-b border-carbon-800 text-left text-zinc-500">
              <th className="p-3 font-semibold">Unit</th>
              <th className="p-3 font-semibold">Dealer</th>
              <th className="p-3 font-semibold">Price</th>
              <th className="p-3 font-semibold">Status</th>
              <th className="p-3 font-semibold" />
            </tr>
          </thead>
          <tbody className="divide-y divide-carbon-800">
            {rows.length === 0 && <tr><td colSpan={5} className="p-4 text-zinc-500">No listings here.</td></tr>}
            {rows.map((l) => (
              <tr key={l.id}>
                <td className="p-3">
                  <Link href={`/admin/listings/${l.id}`} className="text-zinc-200 hover:text-brand-400">{l.year} {l.make} {l.model} <span className="text-zinc-500">{l.trim}</span></Link>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {l._count.placements > 0 && <Link href="/admin/featured" className="chip border-brand-500 bg-brand-500 text-white">Featured</Link>}
                    {l.hidden && <span className="chip border-red-500/30 bg-red-500/10 text-red-400">Hidden</span>}
                    {l._count.reports > 0 && <Link href="/admin/reports" className="chip border-amber-500/40 bg-amber-500/10 text-amber-300">{l._count.reports} report{l._count.reports > 1 ? "s" : ""}</Link>}
                  </div>
                </td>
                <td className="p-3"><Link href={`/admin/dealers/${l.dealerId}`} className="text-zinc-300 hover:text-brand-400">{l.dealer.name}</Link>{l.stockNumber && <div className="text-xs text-zinc-500">#{l.stockNumber}</div>}</td>
                <td className="p-3 tabular-nums text-zinc-300">{l.price ? cad(l.salePrice ?? l.price) : "—"}</td>
                <td className="p-3"><span className={`whitespace-nowrap rounded-sm border px-1.5 py-0.5 text-[10px] font-bold uppercase ${STATUS_TONE[l.status]}`}>{STATUS_LABEL[l.status]}</span></td>
                <td className="p-3">
                  <div className="flex justify-end gap-2">
                    {l.status === "pending_review" && <Link href={`/admin/listings/${l.id}`} className="btn-primary !px-3 !py-1.5 text-xs">Review</Link>}
                    <Link href={`/admin/featured?listing=${l.id}`} className="btn-ghost !px-3 !py-1.5 text-xs">Feature</Link>
                    <Flag id={l.id} flag="hidden" on={!l.hidden} label={l.hidden ? "Unhide" : "Hide"} primary={!l.hidden} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

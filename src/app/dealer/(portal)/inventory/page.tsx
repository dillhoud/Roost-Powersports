import { Photo } from "@/components/Photo";
import Link from "next/link";
import { requireDealer } from "@/lib/dealer-auth";
import { prisma } from "@/lib/db";
import { toListing } from "@/lib/inventory";
import { cad, num } from "@/lib/format";
import { AutoSubmitForm } from "@/components/AutoSubmitForm";
import { DealBadge } from "@/components/DealBadge";
import { VehicleArt } from "@/components/VehicleArt";
import { quickListing } from "../../actions";
import { photoCopyStatus } from "@/lib/photo-copy";
import { FINISH_LABEL, finishReason, type FinishReason } from "@/lib/fitment/finish";
import { getLiveCatalog } from "@/lib/fitment/store";

type SP = Record<string, string | undefined>;

export default async function DealerInventory({ searchParams }: { searchParams: Promise<SP> }) {
  const dealer = await requireDealer();
  const sp = await searchParams;
  const status = sp.status ?? "live";
  const q = sp.q?.trim().toLowerCase();

  const [rows, leadCounts, photoCopies] = await Promise.all([
    prisma.listing.findMany({
      where: {
        dealerId: dealer.id,
        ...(status === "live" ? { status: { in: ["active", "pending"] } } : status === "all" ? {} : { status: status as "sold" | "expired" }),
      },
      include: { dealer: true },
      orderBy: { listedAt: "desc" },
    }),
    prisma.lead.groupBy({ by: ["listingId"], where: { dealerId: dealer.id }, _count: true }),
    photoCopyStatus(dealer.id),
  ]);
  const leadsBy = new Map(leadCounts.map((g) => [g.listingId, g._count]));
  const sledRows = rows.filter((r) => r.category === "snowmobile");
  const catalog = sledRows.length ? await getLiveCatalog() : null;
  const finish = new Map<string, FinishReason>();
  for (const r of sledRows) {
    const why = catalog && finishReason(catalog, r);
    if (why) finish.set(r.id, why);
  }
  const hidden = new Set(rows.filter((r) => r.hidden).map((r) => r.id));
  let list = rows.map((r) => toListing(r));
  if (sp.finish) list = list.filter((l) => finish.has(l.id));
  if (q) list = list.filter((l) => `${l.year} ${l.model.make} ${l.model.model} ${l.trim} ${l.stockNumber ?? ""} ${l.vin ?? ""}`.toLowerCase().includes(q));
  if (sp.sort === "views") list.sort((a, b) => (b.views ?? 0) - (a.views ?? 0));
  if (sp.sort === "price") list.sort((a, b) => b.price - a.price);
  if (sp.sort === "days") list.sort((a, b) => b.daysOnMarket - a.daysOnMarket);
  const keep = new URLSearchParams(Object.entries(sp).filter(([k, v]) => v && k !== "saved") as [string, string][]);
  const back = `/dealer/inventory${keep.size ? `?${keep}` : ""}`;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Inventory</h1>
          <p className="mt-1 text-sm text-zinc-500">{list.length} shown</p>
        </div>
        <div className="flex gap-2">
          <Link href="/dealer/upload" className="btn-ghost">Upload CSV</Link>
          <Link href="/dealer/inventory/new" className="btn-primary">Add unit</Link>
        </div>
      </div>
      {(photoCopies.pending > 0 || photoCopies.failed > 0) && (
        <p className="mt-4 rounded-sm border border-carbon-700 bg-carbon-850 px-4 py-3 text-sm text-zinc-300">
          {photoCopies.pending > 0 && <>{photoCopies.pending} photo{photoCopies.pending === 1 ? " is" : "s are"} being copied into Roost. </>}
          {photoCopies.failed > 0 && (
            <span className="text-amber-300">
              {photoCopies.failed} photo link{photoCopies.failed === 1 ? "" : "s"} couldn&apos;t be copied (the website refused, or it isn&apos;t an image). Those listings still show the original link; check
              their photos or upload them instead.
            </span>
          )}
        </p>
      )}
      {finish.size > 0 && !sp.finish && (
        <p className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-brand-500/40 bg-brand-500/10 px-4 py-3 text-sm text-zinc-200">
          <span>
            <b className="text-white">{finish.size} snowmobile{finish.size === 1 ? "" : "s"}</b> from your upload need{finish.size === 1 ? "s" : ""} a quick check so buyers see the right factory equipment.
          </span>
          <Link href={`/dealer/inventory?finish=1${status !== "live" ? `&status=${status}` : ""}`} className="btn-primary">Finish details</Link>
        </p>
      )}
      {sp.finish && (
        <p className="mt-4 rounded-sm border border-carbon-700 bg-carbon-850 px-4 py-3 text-sm text-zinc-300">
          Showing sleds that need details. Open each one, pick the model or track, check the equipment and save.{" "}
          <Link href="/dealer/inventory" className="text-brand-400 hover:underline">Show everything</Link>
        </p>
      )}
      {sp.saved && <p className="mt-4 rounded-sm border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">Saved. It&apos;s live on Roost now.</p>}

      <AutoSubmitForm className="card mt-6 grid gap-3 p-4 sm:grid-cols-3">
        <input name="q" defaultValue={sp.q} placeholder="Search model, stock # or VIN" className="field" aria-label="Search" />
        <select name="status" defaultValue={status} className="field" aria-label="Status">
          <option value="live">For sale (active + pending)</option>
          <option value="sold">Sold</option>
          <option value="expired">Expired</option>
          <option value="all">Everything</option>
        </select>
        <select name="sort" defaultValue={sp.sort ?? ""} className="field" aria-label="Sort">
          <option value="">Newest first</option>
          <option value="views">Most viewed</option>
          <option value="price">Highest price</option>
          <option value="days">Longest listed</option>
        </select>
      </AutoSubmitForm>

      <div className="card mt-4 overflow-x-auto">
        <table className="w-full min-w-[900px] text-sm">
          <thead>
            <tr className="eyebrow border-b border-carbon-800 text-left text-zinc-500">
              <th className="p-3 font-semibold">Unit</th>
              <th className="p-3 font-semibold">Price</th>
              <th className="p-3 font-semibold">Deal rating</th>
              <th className="p-3 text-right font-semibold">Views</th>
              <th className="p-3 text-right font-semibold">Leads</th>
              <th className="p-3 text-right font-semibold">Days</th>
              <th className="p-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-carbon-800">
            {list.map((l) => (
              <tr key={l.id} className="hover:bg-carbon-850">
                <td className="p-3">
                  <div className="flex items-center gap-3">
                    <div className="relative h-12 w-16 shrink-0 overflow-hidden rounded-sm bg-carbon-950">
                      {l.photos[0] ? (
                        <Photo src={l.photos[0]} alt="" sizes="64px" />
                      ) : (
                        <VehicleArt category={l.model.category} className="h-full w-full" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <Link href={`/dealer/inventory/${l.id}`} className="font-semibold text-white hover:text-brand-400">
                        {l.year} {l.model.make} {l.model.model} <span className="font-normal text-zinc-400">{l.trim}</span>
                      </Link>
                      <div className="text-xs text-zinc-500">
                        {l.stockNumber ? `#${l.stockNumber} · ` : ""}{l.condition === "new" ? "New" : `${num(l.usage)} ${l.usageUnit}`} · {l.photos.length} photo{l.photos.length === 1 ? "" : "s"}
                        {l.status !== "active" && <span className={`ml-2 font-bold uppercase ${l.status === "pending" ? "text-amber-400" : "text-zinc-400"}`}>{l.status}</span>}
                        {hidden.has(l.id) && <span className="ml-2 font-bold uppercase text-red-400" title="Taken off the public site by Roost. Contact us if you think this is a mistake.">Hidden by Roost</span>}
                      </div>
                      {finish.has(l.id) && (
                        <Link href={`/dealer/inventory/${l.id}`} className="mt-1 inline-block rounded-sm bg-brand-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-brand-300 hover:bg-brand-500/25">
                          {FINISH_LABEL[finish.get(l.id)!]} →
                        </Link>
                      )}
                    </div>
                  </div>
                </td>
                <td className="p-3 font-semibold tabular-nums">{cad(l.price)}</td>
                <td className="p-3">{l.deal ? <DealBadge deal={l.deal} /> : <span className="text-xs text-zinc-600">Not rated</span>}</td>
                <td className="p-3 text-right tabular-nums text-zinc-300">{num(l.views ?? 0)}</td>
                <td className="p-3 text-right tabular-nums text-zinc-300">{leadsBy.get(l.id) ?? 0}</td>
                <td className="p-3 text-right tabular-nums text-zinc-400">{l.daysOnMarket}</td>
                <td className="p-3">
                  <div className="flex justify-end gap-2">
                    <Link href={`/listings/${l.id}`} className="whitespace-nowrap rounded-sm border border-carbon-700 px-2 py-1 text-[11px] font-semibold text-zinc-300 hover:border-zinc-400 hover:text-white">View</Link>
                    {l.status === "active" && <Quick id={l.id} back={back} op="pending" label="Pending" />}
                    {(l.status === "active" || l.status === "pending") && <Quick id={l.id} back={back} op="sold" label="Sold" />}
                    {(l.status === "sold" || l.status === "expired" || l.status === "pending") && <Quick id={l.id} back={back} op="active" label={l.status === "pending" ? "Back on sale" : "Relist"} />}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.length === 0 && (
          <p className="p-8 text-center text-sm text-zinc-500">
            Nothing here. <Link href="/dealer/inventory/new" className="text-brand-400 hover:underline">Add a unit</Link> or <Link href="/dealer/upload" className="text-brand-400 hover:underline">upload a spreadsheet</Link>.
          </p>
        )}
      </div>
    </div>
  );
}

function Quick({ id, back, op, label }: { id: string; back: string; op: string; label: string }) {
  return (
    <form action={quickListing}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="op" value={op} />
      <input type="hidden" name="back" value={back} />
      <button className="whitespace-nowrap rounded-sm border border-carbon-700 px-2 py-1 text-[11px] font-semibold text-zinc-300 hover:border-zinc-400 hover:text-white">{label}</button>
    </form>
  );
}

import { Photo } from "@/components/Photo";
import Link from "next/link";
import { requireMember } from "@/lib/dealer-auth";
import { can } from "@/lib/dealer-roles";
import { prisma } from "@/lib/db";
import { toListings } from "@/lib/inventory";
import { cad, num } from "@/lib/format";
import { AutoSubmitForm } from "@/components/AutoSubmitForm";
import { DealBadge } from "@/components/DealBadge";
import { VehicleArt } from "@/components/VehicleArt";
import { quickListing } from "../../actions";
import { photoCopyStatus } from "@/lib/photo-copy";
import { FINISH_LABEL, finishReason, type FinishReason } from "@/lib/fitment/finish";
import { getLiveCatalog } from "@/lib/fitment/store";
import { completeness } from "@/lib/listing-completeness";
import { OP_LABEL, PUBLIC_PAGE, STATUS_LABEL, STATUS_TONE, dealerOps, type ListingStatus } from "@/lib/listing-status";
import type { Listing as Row } from "@prisma/client";

type SP = Record<string, string | undefined>;

const TABS = [
  { id: "active", label: "Active", statuses: ["published", "paused"] },
  { id: "drafts", label: "Drafts", statuses: ["draft"] },
  { id: "review", label: "In review", statuses: ["pending_review"] },
  { id: "pending", label: "Sale pending", statuses: ["pending_sale"] },
  { id: "sold", label: "Sold", statuses: ["sold"] },
  { id: "attention", label: "Needs attention", statuses: [] },
  { id: "archived", label: "Archived", statuses: ["archived"] },
  { id: "all", label: "All", statuses: [] },
] as const satisfies { id: string; label: string; statuses: ListingStatus[] }[];
type Tab = (typeof TABS)[number]["id"];

export default async function DealerInventory({ searchParams }: { searchParams: Promise<SP> }) {
  const m = await requireMember();
  const dealer = m.dealer;
  const canEdit = can(m.role, "edit_listings");
  const sp = await searchParams;
  const q = sp.q?.trim().toLowerCase();

  const [rows, leadCounts, photoCopies] = await Promise.all([
    prisma.listing.findMany({ where: { dealerId: dealer.id }, include: { dealer: true }, orderBy: { updatedAt: "desc" } }),
    prisma.lead.groupBy({ by: ["listingId"], where: { dealerId: dealer.id }, _count: true }),
    photoCopyStatus(dealer.id),
  ]);
  const leadsBy = new Map(leadCounts.map((g) => [g.listingId, g._count]));
  const sledRows = rows.filter((r) => r.category === "snowmobile" && r.status !== "sold" && r.status !== "archived");
  const catalog = sledRows.length ? await getLiveCatalog() : null;
  const finish = new Map<string, FinishReason>();
  for (const r of sledRows) {
    const why = catalog && finishReason(catalog, r);
    if (why) finish.set(r.id, why);
  }
  const score = new Map(rows.map((r) => [r.id, completeness(r)]));
  /** Why a unit needs the dealer: rejected, hidden, live but incomplete, or a sled to finish. */
  const attention = (r: Row): string | null =>
    r.status === "rejected"
      ? `Rejected${r.rejectionReason ? `: ${r.rejectionReason}` : ""}`
      : r.hidden && r.status !== "archived"
        ? "Hidden by Roost"
        : (r.status === "published" || r.status === "pending_sale") && !score.get(r.id)!.canPublish
          ? `Missing ${score.get(r.id)!.missing.join(", ").toLowerCase()}`
          : finish.has(r.id)
            ? FINISH_LABEL[finish.get(r.id)!]
            : null;
  const inTab = (r: Row, t: Tab) => (t === "all" ? true : t === "attention" ? Boolean(attention(r)) : (TABS.find((x) => x.id === t)!.statuses as readonly string[]).includes(r.status));
  const counts = Object.fromEntries(TABS.map((t) => [t.id, rows.filter((r) => inTab(r, t.id)).length])) as Record<Tab, number>;
  const tab: Tab = TABS.some((t) => t.id === sp.tab) ? (sp.tab as Tab) : sp.finish ? "attention" : counts.active || !counts.drafts ? "active" : "drafts";

  let shown = rows.filter((r) => inTab(r, tab));
  if (q) shown = shown.filter((l) => `${l.year} ${l.make} ${l.model} ${l.trim} ${l.stockNumber ?? ""} ${l.vin ?? ""}`.toLowerCase().includes(q));
  if (sp.sort === "views") shown.sort((a, b) => b.views - a.views);
  if (sp.sort === "price") shown.sort((a, b) => (b.salePrice ?? b.price) - (a.salePrice ?? a.price));
  if (sp.sort === "days") shown.sort((a, b) => +a.listedAt - +b.listedAt);
  const rowsById = new Map(rows.map((r) => [r.id, r]));
  const list = await toListings(shown);
  const keep = new URLSearchParams(Object.entries({ tab, q: sp.q, sort: sp.sort }).filter(([, v]) => v) as [string, string][]);
  const back = `/dealer/inventory?${keep}`;
  const readyDrafts = rows.filter((r) => r.status === "draft" && score.get(r.id)!.canPublish).length;
  const verified = dealer.verification === "verified";
  const incomplete = sp.incomplete ? rowsById.get(sp.incomplete) : undefined;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Inventory</h1>
          <p className="mt-1 text-sm text-zinc-500">{rows.length} unit{rows.length === 1 ? "" : "s"} · {counts.active} active</p>
        </div>
        {canEdit && (
          <div className="flex gap-2">
            <Link href="/dealer/upload" className="btn-ghost">Upload CSV</Link>
            <Link href="/dealer/inventory/new" className="btn-primary">Add unit</Link>
          </div>
        )}
      </div>
      {!verified && (
        <p className="mt-4 rounded-sm border border-sky-400/40 bg-sky-400/10 px-4 py-3 text-sm text-zinc-200">
          Your dealership isn&apos;t verified yet, so units you publish go to Roost for a quick review first. Once you&apos;re verified, they go live straight away.
        </p>
      )}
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
      {sp.bulk !== undefined && (
        <Notice tone="ok">
          {sp.bulk === "0" ? "No drafts were ready to publish. Open a draft to see what it still needs." : `${sp.bulk} draft${sp.bulk === "1" ? "" : "s"} ${sp.to === "published" ? "published" : "sent to Roost for review"}.`}
        </Notice>
      )}
      {sp.done && <Notice tone="ok">{sp.done === "published" ? "Published. It's live on Roost now." : "Sent to Roost for review. We'll publish it once it's checked."}</Notice>}
      {sp.deleted && <Notice tone="ok">Unit deleted.</Notice>}
      {incomplete && (
        <Notice tone="warn">
          <b>{incomplete.year} {incomplete.make} {incomplete.model}</b> can&apos;t go live yet. It needs: {score.get(incomplete.id)!.missing.join(", ").toLowerCase()}.{" "}
          <Link href={`/dealer/inventory/${incomplete.id}`} className="font-semibold text-brand-400 hover:underline">Finish it</Link>
        </Notice>
      )}

      <nav className="-mx-4 mt-6 flex gap-1 overflow-x-auto border-b border-carbon-800 px-4 sm:mx-0 sm:px-0" aria-label="Inventory sections">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={`/dealer/inventory?tab=${t.id}`}
            aria-current={t.id === tab ? "page" : undefined}
            className={`-mb-px shrink-0 whitespace-nowrap border-b-2 px-3 py-2 text-sm font-semibold ${t.id === tab ? "border-brand-500 text-white" : "border-transparent text-zinc-500 hover:text-zinc-200"}`}
          >
            {t.label}
            <span className={`ml-1.5 rounded-sm px-1.5 text-[11px] tabular-nums ${t.id === "attention" && counts.attention ? "bg-amber-500/20 text-amber-300" : "bg-carbon-800 text-zinc-400"}`}>{counts[t.id]}</span>
          </Link>
        ))}
      </nav>

      {tab === "drafts" && counts.drafts > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-carbon-700 bg-carbon-850 px-4 py-3 text-sm text-zinc-300">
          <span>
            <b className="text-white">{readyDrafts}</b> of {counts.drafts} draft{counts.drafts === 1 ? " is" : "s are"} complete and ready to {verified ? "publish" : "send for review"}.
          </span>
          {readyDrafts > 0 && canEdit && (
            <form action={quickListing}>
              <input type="hidden" name="op" value="publishDrafts" />
              <input type="hidden" name="back" value={back} />
              <button className="btn-primary">{verified ? `Publish ${readyDrafts} ready` : `Send ${readyDrafts} for review`}</button>
            </form>
          )}
        </div>
      )}

      <AutoSubmitForm className="card mt-4 grid gap-3 p-4 sm:grid-cols-2">
        <input type="hidden" name="tab" value={tab} />
        <input name="q" defaultValue={sp.q} placeholder="Search model, stock # or VIN" className="field" aria-label="Search" />
        <select name="sort" defaultValue={sp.sort ?? ""} className="field" aria-label="Sort">
          <option value="">Recently changed</option>
          <option value="views">Most viewed</option>
          <option value="price">Highest price</option>
          <option value="days">Longest listed</option>
        </select>
      </AutoSubmitForm>

      <ul className="card mt-4 divide-y divide-carbon-800">
        {list.map((l) => {
          const r = rowsById.get(l.id)!;
          const c = score.get(l.id)!;
          const why = attention(r);
          const isPublic = (PUBLIC_PAGE as string[]).includes(r.status) && !r.hidden;
          return (
            <li key={l.id} className="grid gap-3 p-3 hover:bg-carbon-850 md:grid-cols-[minmax(0,1fr)_auto_auto] md:items-center md:gap-6">
              <div className="flex min-w-0 items-center gap-3">
                <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded-sm bg-carbon-950">
                  {l.photos[0] ? <Photo src={l.photos[0]} alt="" sizes="80px" /> : <VehicleArt category={l.model.category} className="h-full w-full" />}
                </div>
                <div className="min-w-0">
                  <Link href={`/dealer/inventory/${l.id}`} className="font-semibold text-white hover:text-brand-400">
                    {l.year} {l.model.make} {l.model.model} <span className="font-normal text-zinc-400">{l.trim}</span>
                  </Link>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-500">
                    <span className={`rounded-sm border px-1.5 py-px text-[10px] font-bold uppercase ${STATUS_TONE[r.status]}`}>{STATUS_LABEL[r.status]}</span>
                    {r.hidden && <span className="font-bold uppercase text-red-400" title="Taken off the public site by Roost. Contact us if you think this is a mistake.">Hidden by Roost</span>}
                    <span>
                      {l.stockNumber ? `#${l.stockNumber} · ` : ""}
                      {r.condition === "new" ? "New" : r.condition === "demo" ? "Demo" : `${num(l.usage)} ${l.usageUnit}`} · {l.photos.length} photo{l.photos.length === 1 ? "" : "s"}
                    </span>
                    <span title={c.missing.length ? `Needed to publish: ${c.missing.join(", ")}` : "Has everything needed to publish"} className={c.canPublish ? "text-emerald-400" : "text-amber-300"}>
                      {c.score}% complete
                    </span>
                  </div>
                  {why && (
                    <Link href={`/dealer/inventory/${l.id}`} className="mt-1 inline-block rounded-sm bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/25">
                      {why} →
                    </Link>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-4 text-sm md:justify-end">
                <div className="min-w-24">
                  <div className="font-semibold tabular-nums">{l.price > 0 ? cad(l.price) : <span className="text-zinc-500">No price</span>}</div>
                  {l.wasPrice && <div className="text-xs text-zinc-500 line-through">{cad(l.wasPrice)}</div>}
                </div>
                <div className="hidden lg:block">{l.deal && l.price > 0 && isPublic ? <DealBadge deal={l.deal} /> : null}</div>
                <div className="text-xs text-zinc-500 tabular-nums">
                  {num(l.views ?? 0)} views · {leadsBy.get(l.id) ?? 0} leads{isPublic ? ` · ${l.daysOnMarket}d` : ""}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 md:justify-end">
                <Link href={isPublic ? `/listings/${l.id}` : `/listings/${l.id}?preview=1`} className="qbtn">{isPublic ? "View" : "Preview"}</Link>
                <Link href={`/dealer/inventory/${l.id}`} className="qbtn">{canEdit ? "Edit" : "Details"}</Link>
                {canEdit && dealerOps(r.status).map((op) => (
                  <Quick key={op} id={l.id} back={back} op={op} label={op === "publish" && !verified ? "Submit" : OP_LABEL[op].replace("Mark sale pending", "Pending").replace("Mark sold", "Sold").replace("Withdraw from review", "Withdraw")} primary={op === "publish"} />
                ))}
              </div>
            </li>
          );
        })}
        {list.length === 0 && (
          <li className="p-8 text-center text-sm text-zinc-500">
            {rows.length === 0 ? (
              <>
                No units yet. <Link href="/dealer/inventory/new" className="text-brand-400 hover:underline">Add a unit</Link> or <Link href="/dealer/upload" className="text-brand-400 hover:underline">upload a spreadsheet</Link>.
              </>
            ) : (
              "Nothing in this section."
            )}
          </li>
        )}
      </ul>
    </div>
  );
}

function Notice({ tone, children }: { tone: "ok" | "warn"; children: React.ReactNode }) {
  return (
    <p className={`mt-4 rounded-sm border px-4 py-3 text-sm ${tone === "ok" ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300" : "border-amber-500/40 bg-amber-500/10 text-zinc-200"}`}>{children}</p>
  );
}

function Quick({ id, back, op, label, primary }: { id: string; back: string; op: string; label: string; primary?: boolean }) {
  return (
    <form action={quickListing}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="op" value={op} />
      <input type="hidden" name="back" value={back} />
      <button className={primary ? "inline-flex items-center whitespace-nowrap rounded-sm bg-brand-500 px-2 py-1 text-[11px] font-semibold text-white hover:bg-brand-600" : "qbtn"}>{label}</button>
    </form>
  );
}

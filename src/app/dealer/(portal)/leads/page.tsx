import Link from "next/link";
import type { LeadStatus, Prisma } from "@prisma/client";
import { requireMember } from "@/lib/dealer-auth";
import { can } from "@/lib/dealer-roles";
import { prisma } from "@/lib/db";
import { cad } from "@/lib/format";
import { setLeadStatus } from "../../actions";

const STATUSES: [LeadStatus, string, string][] = [
  ["new", "New", "bg-brand-500 text-white"],
  ["contacted", "Contacted", "bg-sky-500/15 text-sky-300"],
  ["in_progress", "In progress", "bg-amber-500/15 text-amber-300"],
  ["sold", "Sold", "bg-emerald-500/15 text-emerald-300"],
  ["closed", "Closed", "bg-carbon-700 text-zinc-400"],
  ["spam", "Spam", "bg-red-500/10 text-red-300"],
];
const LABEL = Object.fromEntries(STATUSES.map(([k, l]) => [k, l])) as Record<LeadStatus, string>;
const STYLE = Object.fromEntries(STATUSES.map(([k, , c]) => [k, c])) as Record<LeadStatus, string>;
const VIA: Record<string, string> = { email: "Email", phone: "Phone call", text: "Text message" };

export default async function DealerLeads({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const m = await requireMember("view_leads");
  const dealer = m.dealer;
  const canWork = can(m.role, "manage_leads");
  const sp = await searchParams;
  const status = STATUSES.find(([k]) => k === sp.status)?.[0];
  const q = (sp.q ?? "").trim();
  const where: Prisma.LeadWhereInput = {
    dealerId: dealer.id,
    // Spam stays out of "All" unless asked for.
    ...(status ? { status } : { status: { not: "spam" } }),
    ...(q
      ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }, { listing: { OR: [{ model: { contains: q, mode: "insensitive" } }, { stockNumber: { contains: q, mode: "insensitive" } }] } }] }
      : {}),
  };
  const [leads, counts] = await Promise.all([
    prisma.lead.findMany({ where, include: { listing: true }, orderBy: { createdAt: "desc" }, take: 200 }),
    prisma.lead.groupBy({ by: ["status"], where: { dealerId: dealer.id }, _count: true }),
  ]);
  // How many times each buyer has contacted this dealer (repeat buyers are warm leads).
  const buyerIds = [...new Set(leads.flatMap((l) => (l.buyerId ? [l.buyerId] : [])))];
  const repeat = buyerIds.length
    ? new Map((await prisma.lead.groupBy({ by: ["buyerId"], where: { dealerId: dealer.id, buyerId: { in: buyerIds } }, _count: true })).map((g) => [g.buyerId, g._count]))
    : new Map<string | null, number>();
  const count = (s?: LeadStatus) => counts.filter((c) => (s ? c.status === s : c.status !== "spam")).reduce((n, c) => n + c._count, 0);
  const back = `/dealer/leads${status || q ? `?${new URLSearchParams({ ...(status ? { status } : {}), ...(q ? { q } : {}) })}` : ""}`;
  const emailNote = process.env.RESEND_API_KEY
    ? `New leads are also emailed to ${[dealer.leadEmail || dealer.email, ...dealer.leadCc].join(", ")}.`
    : "Check here for new leads. Email alerts are being set up.";

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Leads</h1>
        <a href={`/dealer/leads/export${status ? `?status=${status}` : ""}`} className="btn-ghost !px-3 !py-2 text-xs">Download CSV</a>
      </div>
      <p className="mt-1 text-sm text-zinc-500">{emailNote} Reply quickly: most buyers contact two or three dealers.</p>

      <nav className="-mx-4 mt-6 flex gap-1 overflow-x-auto border-b border-carbon-800 px-4 sm:mx-0 sm:px-0" aria-label="Lead status">
        {[[undefined, "All"] as const, ...STATUSES.map(([k, l]) => [k, l] as const)].map(([k, l]) => (
          <Link
            key={l}
            href={`/dealer/leads${k ? `?status=${k}` : ""}`}
            aria-current={k === status ? "page" : undefined}
            className={`-mb-px shrink-0 whitespace-nowrap border-b-2 px-3 py-2 text-sm font-semibold ${k === status ? "border-brand-500 text-white" : "border-transparent text-zinc-500 hover:text-zinc-200"}`}
          >
            {l} <span className="ml-1 rounded-sm bg-carbon-800 px-1.5 text-[11px] tabular-nums text-zinc-400">{count(k)}</span>
          </Link>
        ))}
      </nav>
      <form className="mt-4 flex gap-2">
        {status && <input type="hidden" name="status" value={status} />}
        <input name="q" defaultValue={q} placeholder="Search name, email, phone, model or stock #" className="field max-w-md" aria-label="Search leads" />
        <button className="btn-ghost">Search</button>
      </form>

      <div className="mt-4 space-y-3">
        {leads.map((l) => {
          const times = l.buyerId ? repeat.get(l.buyerId) ?? 1 : 1;
          return (
            <article key={l.id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold text-white">{l.name}</h2>
                    <span className={`rounded-sm px-1.5 py-0.5 text-[10px] font-bold uppercase ${STYLE[l.status]}`}>{LABEL[l.status]}</span>
                    {times > 1 && <span className="rounded-sm bg-carbon-800 px-1.5 py-0.5 text-[10px] font-bold uppercase text-zinc-300" title="Enquiries this buyer has sent you">{times} enquiries</span>}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-4 text-sm">
                    <a href={`mailto:${l.email}?subject=${encodeURIComponent(l.listing ? `Your enquiry: ${l.listing.year} ${l.listing.make} ${l.listing.model}` : "Your enquiry")}`} className="break-all text-brand-400 hover:underline">{l.email}</a>
                    {l.phone && <a href={`tel:${l.phone.replace(/[^\d+]/g, "")}`} className="text-brand-400 hover:underline">{l.phone}</a>}
                  </div>
                  <div className="mt-1 text-xs text-zinc-500">
                    Prefers {(VIA[l.preferredContact] ?? "Email").toLowerCase()} · {l.bestTime || "Any time"}
                  </div>
                </div>
                <div className="text-left text-xs text-zinc-500 sm:text-right">
                  <time dateTime={l.createdAt.toISOString()}>{l.createdAt.toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Toronto" })}</time>
                  {l.listing ? (
                    <Link href={`/dealer/inventory/${l.listing.id}`} className="mt-1 block text-sm text-zinc-300 hover:text-brand-400">
                      {l.listing.year} {l.listing.make} {l.listing.model} {l.listing.trim} · {cad(l.listing.salePrice ?? l.listing.price)}
                      {l.listing.stockNumber && <span className="text-zinc-500"> · #{l.listing.stockNumber}</span>}
                    </Link>
                  ) : (
                    <span className="mt-1 block">Listing deleted</span>
                  )}
                </div>
              </div>
              {l.message && <p className="mt-3 whitespace-pre-line text-sm text-zinc-300">{l.message}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                {l.wantsFinancing && <span className="chip border-emerald-500/30 text-emerald-300">Wants financing</span>}
                {(l.wantsTradeIn || l.tradeIn) && <span className="chip">Trade-in{l.tradeIn ? `: ${l.tradeIn}` : ""}</span>}
              </div>
              {canWork && (
              <div className="mt-4 grid gap-3 border-t border-carbon-800 pt-3 md:grid-cols-[minmax(0,1fr)_auto]">
                <form action={setLeadStatus} className="flex flex-col gap-2 sm:flex-row sm:items-start">
                  <input type="hidden" name="id" value={l.id} />
                  <input type="hidden" name="back" value={back} />
                  <textarea name="notes" rows={1} defaultValue={l.notes} placeholder="Private notes (only your dealership sees these)" aria-label="Private notes" className="field min-h-9 flex-1 text-xs" />
                  <button className="qbtn self-start py-2">Save note</button>
                </form>
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-zinc-500">Mark:</span>
                  {STATUSES.filter(([k]) => k !== l.status).map(([k, label]) => (
                    <form key={k} action={setLeadStatus}>
                      <input type="hidden" name="id" value={l.id} />
                      <input type="hidden" name="status" value={k} />
                      <input type="hidden" name="back" value={back} />
                      <button className="qbtn">{label}</button>
                    </form>
                  ))}
                </div>
              </div>
              )}
            </article>
          );
        })}
        {leads.length === 0 && <p className="card p-8 text-center text-sm text-zinc-500">No leads {status ? `marked ${LABEL[status].toLowerCase()}` : q ? "match that search" : "yet"}.</p>}
      </div>
    </div>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { hasDb, prisma } from "@/lib/db";
import { supportLabel } from "@/lib/support";
import { INTEREST_KINDS } from "@/lib/interest";
import { updateRequest } from "../../support-actions";

export const metadata = { title: "Dealer requests" };

const when = (d: Date) => d.toISOString().slice(0, 16).replace("T", " ");

/** Dealer help/bug/feature/feedback/call requests, and pricing/demo/feed/sales enquiries from the plans page (kept apart from buyer leads). */
export default async function SupportInbox({ searchParams }: { searchParams: Promise<{ tab?: string; all?: string }> }) {
  if (!hasDb) redirect("/admin");
  const sp = await searchParams;
  const tab = sp.tab === "interest" ? "interest" : "support";
  const open = sp.all ? {} : { status: { not: "resolved" } };
  const [support, interest, nSupport, nInterest] = await Promise.all([
    tab === "support" ? prisma.supportRequest.findMany({ where: open, orderBy: { createdAt: "desc" }, take: 200, include: { dealer: { select: { id: true, name: true } } } }) : [],
    tab === "interest" ? prisma.interestRequest.findMany({ where: open, orderBy: { createdAt: "desc" }, take: 200 }) : [],
    prisma.supportRequest.count({ where: { status: { not: "resolved" } } }),
    prisma.interestRequest.count({ where: { status: { not: "resolved" } } }),
  ]);
  const rows = tab === "support"
    ? support.map((r) => ({ id: r.id, kind: supportLabel(r.kind), who: <><Link href={`/admin/dealers/${r.dealer.id}`} className="font-semibold text-white hover:text-brand-400">{r.dealer.name}</Link> <span className="text-zinc-500">· {r.actor}</span></>, body: r.message, extra: [r.phone && `Phone ${r.phone}`, r.preferredTime && `Best time: ${r.preferredTime}`, r.page && `Page: ${r.page}`].filter(Boolean).join(" · "), status: r.status, note: r.adminNote, at: r.createdAt }))
    : interest.map((r) => ({ id: r.id, kind: INTEREST_KINDS.find((k) => k.id === r.kind)?.label ?? r.kind, who: <><b className="text-white">{r.business}</b> <span className="text-zinc-500">· {r.name} · <a href={`mailto:${r.email}`} className="hover:text-white">{r.email}</a>{r.phone ? ` · ${r.phone}` : ""}</span></>, body: r.message, extra: [r.province, r.units && `${r.units} units`, r.dms && `DMS: ${r.dms}`].filter(Boolean).join(" · "), status: r.status, note: r.adminNote, at: r.createdAt }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Dealer requests</h1>
        <p className="mt-1 text-sm text-zinc-500">Kept separate from buyer leads. Nothing here involves payment.</p>
      </div>
      <nav className="flex flex-wrap gap-2 text-sm">
        <Link href="/admin/support" className={`chip ${tab === "support" ? "border-brand-500 text-white" : ""}`}>From dealers in the portal ({nSupport} open)</Link>
        <Link href="/admin/support?tab=interest" className={`chip ${tab === "interest" ? "border-brand-500 text-white" : ""}`}>Pricing, demo &amp; sales enquiries ({nInterest} open)</Link>
        <Link href={`/admin/support?tab=${tab}${sp.all ? "" : "&all=1"}`} className="chip">{sp.all ? "Open only" : "Include resolved"}</Link>
      </nav>
      {rows.length === 0 && <p className="card p-8 text-center text-sm text-zinc-500">Nothing open.</p>}
      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.id} id={r.id} className="card scroll-mt-24 p-4 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span><span className="chip mr-2">{r.kind}</span>{r.who}</span>
              <time className="text-xs text-zinc-500">{when(r.at)} UTC</time>
            </div>
            {r.extra && <p className="mt-1 text-xs text-zinc-400">{r.extra}</p>}
            {r.body && <p className="mt-2 whitespace-pre-wrap text-zinc-200">{r.body}</p>}
            <form action={updateRequest} className="mt-3 flex flex-wrap items-end gap-2">
              <input type="hidden" name="id" value={r.id} />
              <input type="hidden" name="type" value={tab} />
              <select name="status" defaultValue={r.status} className="field !w-auto">
                <option value="new">New</option>
                <option value="in_progress">In progress</option>
                <option value="resolved">Resolved</option>
              </select>
              <input name="adminNote" defaultValue={r.note} placeholder="Private note" className="field min-w-0 flex-1" />
              <button className="btn-ghost">Save</button>
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}

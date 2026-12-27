import Link from "next/link";
import { redirect } from "next/navigation";
import { hasDb, prisma } from "@/lib/db";
import { FEEDBACK_CATEGORIES, FEEDBACK_STATUSES, OPEN_STATUSES, PRIORITIES, SUPPORT_KINDS, categoryLabel, isCategory, isFeedbackStatus, isPriority, priorityRank, statusLabel, supportKind, supportLabel } from "@/lib/support";
import { INTEREST_KINDS } from "@/lib/interest";
import { mergeRequest, updateRequest } from "../../support-actions";

export const metadata = { title: "Dealer requests" };

const when = (d: Date) => d.toISOString().slice(0, 16).replace("T", " ");
const PRIORITY_STYLE: Record<string, string> = { urgent: "bg-red-500/20 text-red-300", high: "bg-amber-500/20 text-amber-200", normal: "bg-carbon-700 text-zinc-300", low: "bg-carbon-800 text-zinc-500" };

type SP = { tab?: string; status?: string; category?: string; priority?: string; kind?: string; merge?: string };

/** Issue triage for dealer feedback and help, plus pricing/demo enquiries (kept apart from buyer leads). */
export default async function SupportInbox({ searchParams }: { searchParams: Promise<SP> }) {
  if (!hasDb) redirect("/admin");
  const sp = await searchParams;
  return sp.tab === "interest" ? <Interest all={sp.status === "all"} /> : <Triage sp={sp} />;
}

function Tabs({ tab, nOpen, nInterest }: { tab: string; nOpen: number; nInterest: number }) {
  return (
    <div>
      <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Dealer requests</h1>
      <p className="mt-1 text-sm text-zinc-500">Feedback and help from beta dealers, sorted by priority. Kept separate from buyer leads.</p>
      <nav className="mt-4 flex flex-wrap gap-2 text-sm">
        <Link href="/admin/support" className={`chip ${tab === "support" ? "border-brand-500 text-white" : ""}`}>Triage ({nOpen} open)</Link>
        <Link href="/admin/support?tab=interest" className={`chip ${tab === "interest" ? "border-brand-500 text-white" : ""}`}>Pricing, demo &amp; sales enquiries ({nInterest} open)</Link>
      </nav>
    </div>
  );
}

async function Triage({ sp }: { sp: SP }) {
  const status = sp.status === "all" ? "all" : isFeedbackStatus(sp.status) ? sp.status : "open";
  const category = isCategory(sp.category) ? sp.category : null;
  const priority = isPriority(sp.priority) ? sp.priority : null;
  const kind = supportKind(sp.kind);
  const where = {
    mergedIntoId: null,
    ...(status === "open" ? { status: { in: OPEN_STATUSES } } : status === "all" ? {} : { status }),
    ...(category ? { category } : {}),
    ...(priority ? { priority } : {}),
    ...(kind ? { kind } : {}),
  };
  const [list, nOpen, nInterest, targets] = await Promise.all([
    prisma.supportRequest.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 300,
      include: { dealer: { select: { id: true, name: true } }, attachment: { select: { size: true } }, _count: { select: { votes: true, duplicates: true } } },
    }),
    prisma.supportRequest.count({ where: { mergedIntoId: null, status: { in: OPEN_STATUSES } } }),
    prisma.interestRequest.count({ where: { status: { not: "resolved" } } }),
    prisma.supportRequest.findMany({ where: { mergedIntoId: null, status: { in: OPEN_STATUSES } }, orderBy: { createdAt: "desc" }, take: 300, select: { id: true, publicTitle: true, message: true, dealer: { select: { name: true } } } }),
  ]);
  const rows = [...list].sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority) || +b.createdAt - +a.createdAt);
  const q = (patch: Partial<Record<keyof SP, string | null>>) => {
    const cur: Record<string, string | null> = { status: status === "open" ? null : status, category, priority, kind, ...patch };
    const s = new URLSearchParams(Object.entries(cur).filter((e): e is [string, string] => Boolean(e[1])));
    return s.size ? `?${s}` : "";
  };
  const back = q({});
  const chip = (on: boolean) => `chip ${on ? "border-brand-500 text-white" : ""}`;
  return (
    <div className="space-y-6">
      <Tabs tab="support" nOpen={nOpen} nInterest={nInterest} />
      {sp.merge === "bad" && <p role="alert" className="card border-red-500/40 p-3 text-sm text-red-300">That merge didn&apos;t work: pick a different, open request (not the same one).</p>}
      <div className="card space-y-2 p-4 text-xs">
        <div className="flex flex-wrap items-center gap-2"><span className="eyebrow w-16 text-zinc-500">Status</span>
          <Link href={`/admin/support${q({ status: null })}`} className={chip(status === "open")}>Open</Link>
          {FEEDBACK_STATUSES.map((s) => <Link key={s.id} href={`/admin/support${q({ status: s.id })}`} className={chip(status === s.id)}>{s.label}</Link>)}
          <Link href={`/admin/support${q({ status: "all" })}`} className={chip(status === "all")}>All</Link>
        </div>
        <div className="flex flex-wrap items-center gap-2"><span className="eyebrow w-16 text-zinc-500">Category</span>
          <Link href={`/admin/support${q({ category: null })}`} className={chip(!category)}>Any</Link>
          {FEEDBACK_CATEGORIES.map((c) => <Link key={c.id} href={`/admin/support${q({ category: c.id })}`} className={chip(category === c.id)}>{c.label}</Link>)}
        </div>
        <div className="flex flex-wrap items-center gap-2"><span className="eyebrow w-16 text-zinc-500">Priority</span>
          <Link href={`/admin/support${q({ priority: null })}`} className={chip(!priority)}>Any</Link>
          {PRIORITIES.map((p) => <Link key={p.id} href={`/admin/support${q({ priority: p.id })}`} className={chip(priority === p.id)}>{p.label}</Link>)}
        </div>
        <div className="flex flex-wrap items-center gap-2"><span className="eyebrow w-16 text-zinc-500">Type</span>
          <Link href={`/admin/support${q({ kind: null })}`} className={chip(!kind)}>Any</Link>
          {SUPPORT_KINDS.map((k) => <Link key={k.id} href={`/admin/support${q({ kind: k.id })}`} className={chip(kind === k.id)}>{k.label}</Link>)}
        </div>
      </div>
      <datalist id="merge-targets">
        {targets.map((t) => <option key={t.id} value={t.id}>{t.dealer.name}: {(t.publicTitle || t.message).slice(0, 60)}</option>)}
      </datalist>
      {rows.length === 0 && <p className="card p-8 text-center text-sm text-zinc-500">Nothing matches.</p>}
      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.id} id={r.id} className="card scroll-mt-24 p-4 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span>
                <span className={`mr-2 rounded-sm px-1.5 py-0.5 text-xs font-bold uppercase ${PRIORITY_STYLE[r.priority] ?? ""}`}>{r.priority}</span>
                <span className="chip mr-2">{supportLabel(r.kind)}</span>
                <span className="mr-2 text-xs text-zinc-400">{categoryLabel(r.category)}</span>
                <Link href={`/admin/dealers/${r.dealer.id}`} className="font-semibold text-white hover:text-brand-400">{r.dealer.name}</Link> <span className="text-zinc-500">· {r.actor}</span>
              </span>
              <span className="text-xs text-zinc-500">{statusLabel(r.status)} · <time>{when(r.createdAt)} UTC</time></span>
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              {[r.feature && `About: ${r.feature}`, r.page && `Page: ${r.page}`, r.phone && `Phone ${r.phone}`, r.preferredTime && `Best time: ${r.preferredTime}`, r._count.votes && `${r._count.votes} dealer vote${r._count.votes > 1 ? "s" : ""}`, r._count.duplicates && `${r._count.duplicates} merged in`, r.shared && "On voting board"].filter(Boolean).join(" · ")}
              {r.attachment && <> · <a href={`/api/feedback/${r.id}/screenshot`} target="_blank" className="text-brand-400 hover:underline">Screenshot ({Math.round(r.attachment.size / 1024)} KB)</a></>}
            </p>
            {r.message && <p className="mt-2 whitespace-pre-wrap text-zinc-200">{r.message}</p>}
            <form action={updateRequest} className="mt-3 grid gap-2 sm:grid-cols-[auto_auto_auto_1fr_auto]">
              <input type="hidden" name="id" value={r.id} />
              <input type="hidden" name="back" value={back} />
              <select name="status" defaultValue={r.status} aria-label="Status" className="field">{FEEDBACK_STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select>
              <select name="category" defaultValue={r.category} aria-label="Category" className="field">{!r.category && <option value="">Category…</option>}{FEEDBACK_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select>
              <select name="priority" defaultValue={r.priority} aria-label="Priority" className="field">{PRIORITIES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
              <input name="adminNote" defaultValue={r.adminNote} placeholder="Internal note (dealers never see this)" aria-label="Internal note" className="field min-w-0" />
              <button className="btn-ghost">Save</button>
              {(r.kind === "feature" || r.kind === "feedback" || r.category === "feature") && (
                <div className="flex flex-wrap items-center gap-2 sm:col-span-5">
                  <input name="publicTitle" defaultValue={r.publicTitle} maxLength={120} placeholder="Title for the dealer voting board (no dealer names)" aria-label="Voting board title" className="field min-w-0 flex-1" />
                  <label className="flex items-center gap-1.5 text-xs text-zinc-300"><input type="checkbox" name="shared" defaultChecked={r.shared} /> Show on voting board</label>
                </div>
              )}
            </form>
            <form action={mergeRequest} className="mt-2 flex flex-wrap items-center gap-2 text-xs">
              <input type="hidden" name="id" value={r.id} />
              <input type="hidden" name="back" value={back} />
              <label className="text-zinc-500" htmlFor={`m-${r.id}`}>Duplicate of</label>
              <input id={`m-${r.id}`} name="into" list="merge-targets" required placeholder="pick the original request" className="field !w-auto min-w-0 flex-1 !py-1 sm:max-w-xs" />
              <button className="qbtn">Merge</button>
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}

async function Interest({ all }: { all: boolean }) {
  const [rows, nOpen, nInterest] = await Promise.all([
    prisma.interestRequest.findMany({ where: all ? {} : { status: { not: "resolved" } }, orderBy: { createdAt: "desc" }, take: 200 }),
    prisma.supportRequest.count({ where: { mergedIntoId: null, status: { in: OPEN_STATUSES } } }),
    prisma.interestRequest.count({ where: { status: { not: "resolved" } } }),
  ]);
  return (
    <div className="space-y-6">
      <Tabs tab="interest" nOpen={nOpen} nInterest={nInterest} />
      <Link href={`/admin/support?tab=interest${all ? "" : "&status=all"}`} className="chip text-sm">{all ? "Open only" : "Include resolved"}</Link>
      {rows.length === 0 && <p className="card p-8 text-center text-sm text-zinc-500">Nothing open.</p>}
      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.id} id={r.id} className="card scroll-mt-24 p-4 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span><span className="chip mr-2">{INTEREST_KINDS.find((k) => k.id === r.kind)?.label ?? r.kind}</span><b className="text-white">{r.business}</b> <span className="text-zinc-500">· {r.name} · <a href={`mailto:${r.email}`} className="hover:text-white">{r.email}</a>{r.phone ? ` · ${r.phone}` : ""}</span></span>
              <time className="text-xs text-zinc-500">{when(r.createdAt)} UTC</time>
            </div>
            <p className="mt-1 text-xs text-zinc-400">{[r.province, r.units && `${r.units} units`, r.dms && `DMS: ${r.dms}`].filter(Boolean).join(" · ")}</p>
            {r.message && <p className="mt-2 whitespace-pre-wrap text-zinc-200">{r.message}</p>}
            <form action={updateRequest} className="mt-3 flex flex-wrap items-end gap-2">
              <input type="hidden" name="id" value={r.id} />
              <input type="hidden" name="type" value="interest" />
              <select name="status" defaultValue={r.status} aria-label="Status" className="field !w-auto">
                <option value="new">New</option>
                <option value="in_progress">In progress</option>
                <option value="resolved">Resolved</option>
              </select>
              <input name="adminNote" defaultValue={r.adminNote} placeholder="Private note" className="field min-w-0 flex-1" />
              <button className="btn-ghost">Save</button>
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { hasDb, prisma } from "@/lib/db";
import { OPEN_REPORT, REPORT_STATUSES, contactTopicLabel, reportReasonLabel, type ReportStatusId } from "@/lib/report-reasons";
import { resolveMessage, setListingFlag, updateReport } from "../../actions";

const when = (d: Date) => d.toISOString().slice(0, 16).replace("T", " ");

const STATUS_STYLE: Record<ReportStatusId, string> = {
  new: "bg-brand-500 text-white",
  under_review: "bg-amber-500/15 text-amber-300",
  resolved: "bg-emerald-500/15 text-emerald-300",
  dismissed: "bg-carbon-700 text-zinc-400",
};

export default async function AdminReports({ searchParams }: { searchParams: Promise<{ all?: string; status?: string }> }) {
  if (!hasDb) redirect("/admin");
  const sp = await searchParams;
  const all = sp.all === "1";
  const status = REPORT_STATUSES.find((s) => s.id === sp.status)?.id;
  const [reports, messages, counts] = await Promise.all([
    prisma.report.findMany({
      where: status ? { status } : all ? {} : { status: { in: [...OPEN_REPORT] } },
      include: { listing: { include: { dealer: true } } },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    prisma.contactMessage.findMany({ where: all ? {} : { resolved: false }, orderBy: { createdAt: "desc" }, take: 200 }),
    prisma.report.groupBy({ by: ["status"], _count: true }),
  ]);
  const count = (s: ReportStatusId) => counts.find((c) => c.status === s)?._count ?? 0;
  const back = `/admin/reports${status ? `?status=${status}` : all ? "?all=1" : ""}`;
  return (
    <div>
      <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Reports &amp; messages</h1>
      <p className="mt-1 text-sm text-zinc-500">
        Listings visitors reported, and messages from the contact page. {all ? "Showing everything." : "Showing open items."}{" "}
        <Link href={all ? "/admin/reports" : "/admin/reports?all=1"} className="text-brand-400 hover:underline">{all ? "Open only" : "Show handled too"}</Link>
      </p>

      <h2 className="eyebrow mt-8 text-zinc-400">Reported listings and correction requests</h2>
      <nav className="mt-3 flex flex-wrap gap-1.5 text-xs" aria-label="Report status">
        <Link href="/admin/reports" className={`chip ${!status && !all ? "border-brand-500 text-white" : ""}`}>Open ({count("new") + count("under_review")})</Link>
        {REPORT_STATUSES.map((s) => (
          <Link key={s.id} href={`/admin/reports?status=${s.id}`} className={`chip ${status === s.id ? "border-brand-500 text-white" : ""}`}>{s.label} ({count(s.id)})</Link>
        ))}
      </nav>
      <div className="mt-3 space-y-3">
        {reports.length === 0 && <p className="text-sm text-zinc-500">Nothing reported.</p>}
        {reports.map((r) => (
          <div key={r.id} className="card flex flex-wrap items-start justify-between gap-4 p-4 text-sm">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 font-semibold text-white">
                {reportReasonLabel(r.reason)}
                <span className={`rounded-sm px-1.5 py-0.5 text-[10px] font-bold uppercase ${STATUS_STYLE[r.status]}`}>{REPORT_STATUSES.find((s) => s.id === r.status)?.label}</span>
              </div>
              <Link href={`/listings/${r.listingId}`} className="text-zinc-300 hover:text-brand-400">
                {r.listing.year} {r.listing.make} {r.listing.model} {r.listing.trim}
              </Link>
              <span className="text-zinc-500"> · <Link href={`/admin/dealers/${r.listing.dealerId}`} className="hover:text-white">{r.listing.dealer.name}</Link></span>
              {r.listing.hidden && <span className="ml-2 chip border-red-500/30 bg-red-500/10 text-red-400">Hidden</span>}
              {r.details && <p className="mt-2 whitespace-pre-wrap text-zinc-400">{r.details}</p>}
              <p className="mt-1 text-xs text-zinc-600">{when(r.createdAt)}{r.email && <> · from <a href={`mailto:${r.email}`} className="hover:text-white">{r.email}</a></>}</p>
            </div>
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:items-end">
              <div className="flex flex-wrap gap-1.5">
                {REPORT_STATUSES.filter((s) => s.id !== r.status).map((s) => (
                  <form key={s.id} action={updateReport}>
                    <input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value={s.id} /><input type="hidden" name="back" value={back} />
                    <button className="qbtn">{s.label}</button>
                  </form>
                ))}
                {!r.listing.hidden && (OPEN_REPORT as readonly string[]).includes(r.status) && (
                  <form action={setListingFlag}>
                    <input type="hidden" name="id" value={r.listingId} /><input type="hidden" name="flag" value="hidden" /><input type="hidden" name="on" value="1" /><input type="hidden" name="back" value={back} />
                    <button className="qbtn border-red-500/40 text-red-300">Hide listing</button>
                  </form>
                )}
              </div>
              <form action={updateReport} className="flex w-full gap-1.5 sm:w-72">
                <input type="hidden" name="id" value={r.id} /><input type="hidden" name="back" value={back} />
                <input name="adminNote" defaultValue={r.adminNote} placeholder="Private note" aria-label="Private note" className="field py-1.5 text-xs" />
                <button className="qbtn">Save</button>
              </form>
            </div>
          </div>
        ))}
      </div>

      <h2 className="eyebrow mt-10 text-zinc-400">Contact messages ({messages.length})</h2>
      <div className="mt-3 space-y-3">
        {messages.length === 0 && <p className="text-sm text-zinc-500">No messages.</p>}
        {messages.map((m) => (
          <div key={m.id} className="card flex flex-wrap items-start justify-between gap-4 p-4 text-sm">
            <div className="min-w-0">
              <div className="font-semibold text-white">
                {m.name} <span className="font-normal text-zinc-500">· {contactTopicLabel(m.topic)}</span>
                {m.resolved && <span className="ml-2 text-xs text-zinc-500">handled</span>}
              </div>
              <a href={`mailto:${m.email}`} className="text-zinc-400 hover:text-white">{m.email}</a>
              <p className="mt-2 whitespace-pre-wrap text-zinc-300">{m.message}</p>
              <p className="mt-1 text-xs text-zinc-600">{when(m.createdAt)}{!m.emailed && " · not emailed to you (email isn't set up)"}</p>
            </div>
            {!m.resolved && (
              <form action={resolveMessage}>
                <input type="hidden" name="id" value={m.id} /><input type="hidden" name="back" value={back} />
                <button className="btn-ghost">Mark handled</button>
              </form>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

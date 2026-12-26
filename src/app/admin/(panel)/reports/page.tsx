import Link from "next/link";
import { redirect } from "next/navigation";
import { hasDb, prisma } from "@/lib/db";
import { contactTopicLabel, reportReasonLabel } from "@/lib/report-reasons";
import { resolveMessage, resolveReport, setListingFlag } from "../../actions";

const when = (d: Date) => d.toISOString().slice(0, 16).replace("T", " ");

export default async function AdminReports({ searchParams }: { searchParams: Promise<{ all?: string }> }) {
  if (!hasDb) redirect("/admin");
  const all = (await searchParams).all === "1";
  const where = all ? {} : { resolved: false };
  const [reports, messages] = await Promise.all([
    prisma.report.findMany({ where, include: { listing: { include: { dealer: true } } }, orderBy: { createdAt: "desc" }, take: 200 }),
    prisma.contactMessage.findMany({ where, orderBy: { createdAt: "desc" }, take: 200 }),
  ]);
  const back = `/admin/reports${all ? "?all=1" : ""}`;
  return (
    <div>
      <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Reports &amp; messages</h1>
      <p className="mt-1 text-sm text-zinc-500">
        Listings visitors reported, and messages from the contact page. {all ? "Showing everything." : "Showing open items."}{" "}
        <Link href={all ? "/admin/reports" : "/admin/reports?all=1"} className="text-brand-400 hover:underline">{all ? "Open only" : "Show handled too"}</Link>
      </p>

      <h2 className="eyebrow mt-8 text-zinc-400">Reported listings ({reports.length})</h2>
      <div className="mt-3 space-y-3">
        {reports.length === 0 && <p className="text-sm text-zinc-500">Nothing reported.</p>}
        {reports.map((r) => (
          <div key={r.id} className="card flex flex-wrap items-start justify-between gap-4 p-4 text-sm">
            <div className="min-w-0">
              <div className="font-semibold text-white">{reportReasonLabel(r.reason)}{r.resolved && <span className="ml-2 text-xs text-zinc-500">handled</span>}</div>
              <Link href={`/listings/${r.listingId}`} className="text-zinc-300 hover:text-brand-400">
                {r.listing.year} {r.listing.make} {r.listing.model} {r.listing.trim}
              </Link>
              <span className="text-zinc-500"> · <Link href={`/admin/dealers/${r.listing.dealerId}`} className="hover:text-white">{r.listing.dealer.name}</Link></span>
              {r.listing.hidden && <span className="ml-2 chip border-red-500/30 bg-red-500/10 text-red-400">Hidden</span>}
              {r.details && <p className="mt-2 whitespace-pre-wrap text-zinc-400">{r.details}</p>}
              <p className="mt-1 text-xs text-zinc-600">{when(r.createdAt)}{r.email && <> · from <a href={`mailto:${r.email}`} className="hover:text-white">{r.email}</a></>}</p>
            </div>
            {!r.resolved && (
              <div className="flex gap-2">
                {!r.listing.hidden && (
                  <form action={setListingFlag}>
                    <input type="hidden" name="id" value={r.listingId} /><input type="hidden" name="flag" value="hidden" /><input type="hidden" name="on" value="1" /><input type="hidden" name="back" value={back} />
                    <button className="btn-primary">Hide listing</button>
                  </form>
                )}
                <form action={resolveReport}>
                  <input type="hidden" name="id" value={r.id} /><input type="hidden" name="back" value={back} />
                  <button className="btn-ghost">Dismiss</button>
                </form>
              </div>
            )}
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

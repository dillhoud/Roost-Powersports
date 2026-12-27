import Link from "next/link";
import { redirect } from "next/navigation";
import { hasDb, prisma } from "@/lib/db";
import { setApplicationStatus } from "../../dealer-actions";

export default async function AdminApplications() {
  if (!hasDb) redirect("/admin");
  const apps = await prisma.dealerApplication.findMany({ orderBy: { createdAt: "desc" }, take: 300 });
  return (
    <div>
      <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Dealer applications</h1>
      <p className="mt-1 text-sm text-zinc-500">From the public “For dealers” page. Call them, then create their account.</p>
      <div className="mt-6 space-y-3">
        {apps.map((a) => (
          <article key={a.id} className="card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold text-white">{a.business} <span className="ml-1 text-[11px] font-bold uppercase text-zinc-500">{a.status}</span></h2>
                <div className="text-sm text-zinc-400">
                  {a.contact} · <a href={`mailto:${a.email}`} className="text-brand-400 hover:underline">{a.email}</a>
                  {a.phone && <> · <a href={`tel:${a.phone.replace(/[^\d+]/g, "")}`} className="text-brand-400 hover:underline">{a.phone}</a></>}
                </div>
                <div className="mt-1 text-xs text-zinc-500">
                  {[a.city && `${a.city}${a.province ? `, ${a.province}` : ""}`, a.brands && `Brands: ${a.brands}`, a.units && `~${a.units} units`, a.website].filter(Boolean).join(" · ")}
                </div>
              </div>
              <span className="text-xs text-zinc-500">{a.createdAt.toISOString().slice(0, 10)}</span>
            </div>
            {a.message && <p className="mt-3 whitespace-pre-line text-sm text-zinc-300">{a.message}</p>}
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-carbon-800 pt-3 text-xs">
              {a.status !== "approved" && <Link href={`/admin/dealers/new?from=${a.id}`} className="btn-primary">Approve and invite</Link>}
              {(["contacted", "declined", "new"] as const).filter((s) => s !== a.status).map((s) => (
                <form key={s} action={setApplicationStatus}>
                  <input type="hidden" name="id" value={a.id} />
                  <input type="hidden" name="status" value={s} />
                  <button className="rounded-sm border border-carbon-700 px-2 py-1 font-semibold capitalize text-zinc-300 hover:border-zinc-400 hover:text-white">{s === "declined" ? "Reject" : `Mark ${s}`}</button>
                </form>
              ))}
            </div>
          </article>
        ))}
        {apps.length === 0 && <p className="card p-8 text-center text-sm text-zinc-500">No applications yet. Share the link: /dealers/join</p>}
      </div>
    </div>
  );
}

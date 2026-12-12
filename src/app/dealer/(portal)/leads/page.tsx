import Link from "next/link";
import { requireDealer } from "@/lib/dealer-auth";
import { prisma } from "@/lib/db";
import { cad } from "@/lib/format";
import { AutoSubmitForm } from "@/components/AutoSubmitForm";
import { setLeadStatus } from "../../actions";

const STATUS_STYLE: Record<string, string> = {
  new: "bg-brand-500 text-white",
  contacted: "bg-sky-500/15 text-sky-300",
  won: "bg-emerald-500/15 text-emerald-300",
  lost: "bg-carbon-700 text-zinc-400",
};

export default async function DealerLeads({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const dealer = await requireDealer();
  const sp = await searchParams;
  const status = ["new", "contacted", "won", "lost"].includes(sp.status ?? "") ? (sp.status as "new") : undefined;
  const leads = await prisma.lead.findMany({
    where: { dealerId: dealer.id, ...(status ? { status } : {}) },
    include: { listing: true },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  const back = `/dealer/leads${status ? `?status=${status}` : ""}`;
  const emailNote = process.env.RESEND_API_KEY
    ? `New leads are also emailed to ${dealer.leadEmail || dealer.email}.`
    : "Check here for new leads. Email alerts are being set up.";

  return (
    <div>
      <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Leads</h1>
      <p className="mt-1 text-sm text-zinc-500">{emailNote} Reply quickly: most buyers contact two or three dealers.</p>

      <AutoSubmitForm className="mt-6 flex flex-wrap gap-2">
        {["", "new", "contacted", "won", "lost"].map((s) => (
          <label key={s} className="cursor-pointer">
            <input type="radio" name="status" value={s} defaultChecked={(status ?? "") === s} className="peer sr-only" />
            <span className="block rounded-full border border-carbon-700 px-3 py-1.5 text-sm capitalize text-zinc-400 peer-checked:border-brand-500 peer-checked:bg-brand-500/10 peer-checked:text-white">{s || "All"}</span>
          </label>
        ))}
      </AutoSubmitForm>

      <div className="mt-4 space-y-3">
        {leads.map((l) => (
          <article key={l.id} className="card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-semibold text-white">{l.name}</h2>
                  <span className={`rounded-sm px-1.5 py-0.5 text-[10px] font-bold uppercase ${STATUS_STYLE[l.status]}`}>{l.status}</span>
                </div>
                <div className="mt-1 flex flex-wrap gap-x-4 text-sm">
                  <a href={`mailto:${l.email}?subject=${encodeURIComponent(l.listing ? `Your enquiry: ${l.listing.year} ${l.listing.make} ${l.listing.model}` : "Your enquiry")}`} className="text-brand-400 hover:underline">{l.email}</a>
                  {l.phone && <a href={`tel:${l.phone.replace(/[^\d+]/g, "")}`} className="text-brand-400 hover:underline">{l.phone}</a>}
                </div>
              </div>
              <div className="text-right text-xs text-zinc-500">
                {l.createdAt.toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Toronto" })}
                {l.listing && (
                  <Link href={`/dealer/inventory/${l.listing.id}`} className="mt-1 block text-sm text-zinc-300 hover:text-brand-400">
                    {l.listing.year} {l.listing.make} {l.listing.model} {l.listing.trim} · {cad(l.listing.price)}
                    {l.listing.stockNumber && <span className="text-zinc-500"> · #{l.listing.stockNumber}</span>}
                  </Link>
                )}
              </div>
            </div>
            {l.message && <p className="mt-3 whitespace-pre-line text-sm text-zinc-300">{l.message}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              {l.wantsFinancing && <span className="chip border-emerald-500/30 text-emerald-300">Wants financing</span>}
              {l.tradeIn && <span className="chip">Trade-in: {l.tradeIn}</span>}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-carbon-800 pt-3 text-xs">
              <span className="text-zinc-500">Mark as:</span>
              {(["contacted", "won", "lost", "new"] as const).filter((s) => s !== l.status).map((s) => (
                <form key={s} action={setLeadStatus}>
                  <input type="hidden" name="id" value={l.id} />
                  <input type="hidden" name="status" value={s} />
                  <input type="hidden" name="back" value={back} />
                  <button className="rounded-sm border border-carbon-700 px-2 py-1 font-semibold capitalize text-zinc-300 hover:border-zinc-400 hover:text-white">{s}</button>
                </form>
              ))}
            </div>
          </article>
        ))}
        {leads.length === 0 && <p className="card p-8 text-center text-sm text-zinc-500">No leads {status ? `marked ${status}` : "yet"}.</p>}
      </div>
    </div>
  );
}

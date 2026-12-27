import Link from "next/link";
import { redirect } from "next/navigation";
import { hasDb, prisma } from "@/lib/db";

export default async function AdminLeads({ searchParams }: { searchParams: Promise<{ dealer?: string }> }) {
  if (!hasDb) redirect("/admin");
  const sp = await searchParams;
  const leads = await prisma.lead.findMany({
    where: sp.dealer ? { dealerId: sp.dealer } : {},
    include: { dealer: true, listing: true },
    orderBy: { createdAt: "desc" },
    take: 300,
  });
  return (
    <div>
      <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Leads</h1>
      <p className="mt-1 text-sm text-zinc-500">
        Every buyer enquiry, newest first{sp.dealer && leads[0] ? ` — ${leads[0].dealer.name} only` : ""}. The leads you send dealers are what they pay for.
        {sp.dealer && <> <Link href="/admin/leads" className="text-brand-400 hover:underline">Show all</Link></>}
      </p>
      <div className="card mt-6 overflow-x-auto">
        <table className="w-full min-w-[800px] text-sm">
          <thead>
            <tr className="eyebrow border-b border-carbon-800 text-left text-zinc-500">
              <th className="p-3 font-semibold">When</th>
              <th className="p-3 font-semibold">Buyer</th>
              <th className="p-3 font-semibold">Unit</th>
              <th className="p-3 font-semibold">Dealer</th>
              <th className="p-3 font-semibold">Status</th>
              <th className="p-3 font-semibold">Emailed</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-carbon-800">
            {leads.map((l) => (
              <tr key={l.id}>
                <td className="whitespace-nowrap p-3 text-xs text-zinc-500">{l.createdAt.toISOString().slice(0, 16).replace("T", " ")}</td>
                <td className="p-3"><div className="text-zinc-200">{l.name}</div><div className="text-xs text-zinc-500">{l.email}</div></td>
                <td className="p-3 text-zinc-300">{l.listing ? <Link href={`/listings/${l.listing.id}`} className="hover:text-brand-400">{l.listing.year} {l.listing.make} {l.listing.model}</Link> : "—"}</td>
                <td className="p-3"><Link href={`/admin/dealers/${l.dealerId}`} className="text-zinc-300 hover:text-brand-400">{l.dealer.name}</Link></td>
                <td className="p-3 text-xs font-bold uppercase text-zinc-400">{l.status.replace("_", " ")}</td>
                <td className="p-3 text-xs">{l.emailed ? <span className="text-emerald-400">Yes</span> : <span className="text-zinc-500">No</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {leads.length === 0 && <p className="p-8 text-center text-sm text-zinc-500">No leads yet.</p>}
      </div>
    </div>
  );
}

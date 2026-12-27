import Link from "next/link";
import { redirect } from "next/navigation";
import { hasDb, prisma } from "@/lib/db";
import { daysAgo } from "@/lib/format";
import { VerificationTag } from "../VerificationTag";
import { DEALER_STATUSES, dealerStatusLabel, isDealerStatus } from "@/lib/dealer-status";
import { onboardingFactsFor } from "@/lib/onboarding-server";
import { onboardingProgress } from "@/lib/onboarding";

const STATUS_TONE: Record<string, string> = { invited: "text-sky-300", pending: "text-amber-300", approved: "text-zinc-200", beta: "text-emerald-300", active: "text-emerald-300", inactive: "text-zinc-500", suspended: "text-red-300", rejected: "text-red-300" };

export default async function AdminDealers({ searchParams }: { searchParams: Promise<{ deleted?: string; status?: string }> }) {
  if (!hasDb) redirect("/admin");
  const sp = await searchParams;
  const status = isDealerStatus(sp.status) ? sp.status : undefined;
  const since = daysAgo(30);
  const [dealers, live, leads, apps] = await Promise.all([
    prisma.dealer.findMany({ where: status ? { status } : {}, orderBy: { createdAt: "desc" } }),
    prisma.listing.groupBy({ by: ["dealerId"], where: { status: { in: ["published", "pending_sale"] } }, _count: true }),
    prisma.lead.groupBy({ by: ["dealerId"], where: { createdAt: { gte: since } }, _count: true }),
    prisma.dealerApplication.count({ where: { status: "new" } }),
  ]);
  const liveBy = new Map(live.map((g) => [g.dealerId, g._count]));
  const leadsBy = new Map(leads.map((g) => [g.dealerId, g._count]));
  const facts = await onboardingFactsFor(dealers);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Dealers</h1>
          <p className="mt-1 text-sm text-zinc-500">
            {dealers.length} dealer{dealers.length === 1 ? "" : "s"}
            {apps > 0 && <> · <Link href="/admin/applications" className="text-brand-400 hover:underline">{apps} new application{apps === 1 ? "" : "s"}</Link></>}
          </p>
        </div>
        <Link href="/admin/dealers/new" className="btn-primary">Add dealer</Link>
      </div>
      <nav className="mt-4 flex flex-wrap gap-2 text-sm" aria-label="Filter by status">
        <Link href="/admin/dealers" className={`chip ${!status ? "border-brand-500 text-white" : ""}`}>All</Link>
        {DEALER_STATUSES.map((x) => <Link key={x.id} href={`/admin/dealers?status=${x.id}`} className={`chip ${status === x.id ? "border-brand-500 text-white" : ""}`}>{x.label}</Link>)}
      </nav>
      {sp.deleted && <p className="mt-4 rounded-sm border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">Dealer deleted.</p>}

      <div className="card mt-6 overflow-x-auto">
        <table className="w-full min-w-[900px] text-sm">
          <thead>
            <tr className="eyebrow border-b border-carbon-800 text-left text-zinc-500">
              <th className="p-3 font-semibold">Dealer</th>
              <th className="p-3 font-semibold">Status</th>
              <th className="p-3 font-semibold">Setup</th>
              <th className="p-3 font-semibold">Verification</th>
              <th className="p-3 font-semibold">Plan</th>
              <th className="p-3 text-right font-semibold">Units live</th>
              <th className="p-3 text-right font-semibold">Leads (30d)</th>
              <th className="p-3 font-semibold">Last seen</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-carbon-800">
            {dealers.map((d) => (
              <tr key={d.id} className="hover:bg-carbon-850">
                <td className="p-3">
                  <Link href={`/admin/dealers/${d.id}`} className="font-semibold text-white hover:text-brand-400">{d.name}</Link>
                  <div className="text-xs text-zinc-500">{d.city}, {d.province} · {d.email}</div>
                </td>
                <td className={`p-3 text-xs font-semibold ${STATUS_TONE[d.status] ?? ""}`}>{dealerStatusLabel(d.status)}</td>
                <td className="p-3 text-xs tabular-nums text-zinc-400">{onboardingProgress(facts.get(d.id)!).percent}%</td>
                <td className="p-3"><VerificationTag status={d.verification} /></td>
                <td className="p-3 capitalize text-zinc-400">{d.plan}</td>
                <td className="p-3 text-right tabular-nums">{liveBy.get(d.id) ?? 0}</td>
                <td className="p-3 text-right tabular-nums">{leadsBy.get(d.id) ?? 0}</td>
                <td className="p-3 text-xs text-zinc-500">{(d.lastSeenAt ?? d.lastLoginAt)?.toISOString().slice(0, 10) ?? "Never"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {dealers.length === 0 && <p className="p-8 text-center text-sm text-zinc-500">No dealers yet. Add your first one, or wait for applications from the “For dealers” page.</p>}
      </div>
    </div>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { hasDb, prisma } from "@/lib/db";
import { daysAgo } from "@/lib/format";
import { STEPS, onboardingProgress } from "@/lib/onboarding";
import { onboardingFactsFor } from "@/lib/onboarding-server";
import { humanDuration, median, pct } from "@/lib/beta-metrics";
import { dealerStatusLabel, statusHasAccess } from "@/lib/dealer-status";

export const metadata = { title: "Beta metrics" };

/** How the dealer beta is going: the eight numbers that say whether dealers get set up and get value. */
export default async function BetaMetrics() {
  if (!hasDb) redirect("/admin");
  const d30 = daysAgo(30);
  const d7 = daysAgo(7);
  const [dealers, firstLive, imports, leads, support, supportOpen] = await Promise.all([
    prisma.dealer.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.listingEvent.groupBy({ by: ["listingId"], where: { toStatus: "published" }, _min: { createdAt: true } }),
    prisma.importLog.findMany({ where: { createdAt: { gte: d30 } }, select: { status: true, created: true, updated: true, skipped: true, received: true } }),
    prisma.lead.findMany({ where: { createdAt: { gte: d30 } }, select: { createdAt: true, respondedAt: true, dealerId: true } }),
    prisma.supportRequest.count({ where: { createdAt: { gte: d30 } } }),
    prisma.supportRequest.count({ where: { status: { not: "resolved" } } }),
  ]);

  // Time from account creation to the dealer's first unit going live.
  const listingDealer = new Map((await prisma.listing.findMany({ where: { id: { in: firstLive.map((f) => f.listingId) } }, select: { id: true, dealerId: true } })).map((l) => [l.id, l.dealerId]));
  const firstByDealer = new Map<string, Date>();
  for (const f of firstLive) {
    const did = listingDealer.get(f.listingId);
    const at = f._min.createdAt;
    if (!did || !at) continue;
    const prev = firstByDealer.get(did);
    if (!prev || at < prev) firstByDealer.set(did, at);
  }
  const ttfl = dealers.filter((d) => firstByDealer.has(d.id)).map((d) => firstByDealer.get(d.id)!.getTime() - d.createdAt.getTime());

  const invited = dealers.filter((d) => d.invitedAt);
  const registered = invited.filter((d) => d.passwordHash);
  const withAccess = dealers.filter((d) => statusHasAccess(d.status));
  const weekly = withAccess.filter((d) => d.lastSeenAt && d.lastSeenAt >= d7);
  const okImports = imports.filter((i) => i.status !== "failed");
  const responded = leads.filter((l) => l.respondedAt).map((l) => l.respondedAt!.getTime() - l.createdAt.getTime());

  const facts = await onboardingFactsFor(withAccess);
  const progress = withAccess.map((d) => ({ d, p: onboardingProgress(facts.get(d.id)!) }));
  const complete = progress.filter((x) => x.p.complete);
  const stuck = new Map<string, number>();
  for (const x of progress) if (x.p.next) stuck.set(x.p.next.id, (stuck.get(x.p.next.id) ?? 0) + 1);

  const tiles: [string, string, string][] = [
    ["Registration completion", pct(registered.length, invited.length), `${registered.length} of ${invited.length} invited dealers set a password`],
    ["Time to first live listing", humanDuration(median(ttfl)), `median, from account created · ${ttfl.length} dealers have one`],
    ["Inventory upload success", pct(okImports.length, imports.length), `${okImports.length} of ${imports.length} spreadsheet imports saved units (30 days)`],
    ["Leads received", String(leads.length), "last 30 days, all dealers"],
    ["Dealer response time", humanDuration(median(responded)), `median to "contacted" · ${responded.length} of ${leads.length} leads marked (30 days)`],
    ["Weekly active dealers", String(weekly.length), `of ${withAccess.length} dealers with access used the portal in 7 days`],
    ["Support requests", String(support), `last 30 days · ${supportOpen} open`],
    ["Onboarding completion", pct(complete.length, withAccess.length), `${complete.length} of ${withAccess.length} finished every setup step`],
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Beta metrics</h1>
        <p className="mt-1 text-sm text-zinc-500">Are dealers getting set up, and getting value? Live from the database. Response time counts leads the dealer marked as contacted.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map(([label, value, sub]) => (
          <div key={label} className="card p-4">
            <div className="eyebrow text-zinc-500">{label}</div>
            <div className="mt-1 text-3xl font-bold tabular-nums text-white">{value}</div>
            <div className="mt-1 text-xs text-zinc-500">{sub}</div>
          </div>
        ))}
      </div>

      <section className="card p-5">
        <h2 className="font-semibold text-white">Where dealers stop in setup</h2>
        <p className="text-sm text-zinc-500">Each dealer with access, counted at the first step they haven&apos;t done. A big number on one step means that step needs work (or a phone call).</p>
        <table className="mt-3 w-full text-sm">
          <thead><tr className="eyebrow text-left text-zinc-500"><th className="py-1">Step</th><th className="py-1 text-right">Done it</th><th className="py-1 text-right">Stuck here</th></tr></thead>
          <tbody className="divide-y divide-carbon-800">
            {STEPS.map((s) => (
              <tr key={s.id}>
                <td className="py-1.5 text-zinc-300">{s.label}</td>
                <td className="py-1.5 text-right tabular-nums">{progress.filter((x) => x.p.steps.find((y) => y.id === s.id)?.done).length}</td>
                <td className={`py-1.5 text-right tabular-nums ${(stuck.get(s.id) ?? 0) > 0 ? "font-semibold text-amber-300" : "text-zinc-500"}`}>{stuck.get(s.id) ?? 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="card overflow-x-auto p-5">
        <h2 className="font-semibold text-white">Dealers in setup</h2>
        <table className="mt-3 w-full min-w-[640px] text-sm">
          <thead><tr className="eyebrow text-left text-zinc-500"><th className="py-1">Dealer</th><th className="py-1">Status</th><th className="py-1 text-right">Setup</th><th className="py-1">Next step</th><th className="py-1">Last seen</th></tr></thead>
          <tbody className="divide-y divide-carbon-800">
            {[...progress.filter((x) => !x.p.complete), ...dealers.filter((d) => !statusHasAccess(d.status) && ["invited", "pending", "approved"].includes(d.status)).map((d) => ({ d, p: null }))].map(({ d, p }) => (
              <tr key={d.id}>
                <td className="py-1.5"><Link href={`/admin/dealers/${d.id}`} className="font-semibold text-white hover:text-brand-400">{d.name}</Link></td>
                <td className="py-1.5 text-xs text-zinc-400">{dealerStatusLabel(d.status)}</td>
                <td className="py-1.5 text-right tabular-nums">{p ? `${p.percent}%` : "–"}</td>
                <td className="py-1.5 text-xs text-zinc-400">{p?.next?.label ?? (d.status === "invited" ? "Accept invitation" : "–")}</td>
                <td className="py-1.5 text-xs text-zinc-500">{(d.lastSeenAt ?? d.lastLoginAt)?.toISOString().slice(0, 10) ?? "Never"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

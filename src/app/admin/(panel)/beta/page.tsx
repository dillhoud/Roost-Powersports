import Link from "next/link";
import { redirect } from "next/navigation";
import { hasDb, prisma } from "@/lib/db";
import { daysAgo } from "@/lib/format";
import { STEPS } from "@/lib/onboarding";
import { humanDuration, median, pct } from "@/lib/beta-metrics";
import { loadBetaDealers } from "@/lib/beta-server";
import { BETA_STAGES, SEGMENTS, betaStageLabel, inSegment, isSegment } from "@/lib/beta-stage";
import { dealerStatusLabel } from "@/lib/dealer-status";
import { FEEDBACK_CATEGORIES, OPEN_STATUSES, categoryLabel, statusLabel } from "@/lib/support";

export const metadata = { title: "Beta dashboard" };

/** How the closed dealer beta is going, from real data only, with filters to find who needs a nudge. */
export default async function BetaDashboard({ searchParams }: { searchParams: Promise<{ segment?: string; stage?: string }> }) {
  if (!hasDb) redirect("/admin");
  const sp = await searchParams;
  const segment = isSegment(sp.segment) ? sp.segment : null;
  const stage = BETA_STAGES.some((s) => s.id === sp.stage) ? sp.stage! : null;
  const d30 = daysAgo(30);
  const d7 = daysAgo(7);
  const [rows, imports, failedImports, leads, unitChanges, requests, topics, bugs] = await Promise.all([
    loadBetaDealers(),
    prisma.importLog.findMany({ where: { createdAt: { gte: d30 } }, select: { status: true, created: true, updated: true } }),
    prisma.importLog.findMany({ where: { status: "failed", createdAt: { gte: d30 } }, orderBy: { createdAt: "desc" }, take: 8, include: { dealer: { select: { name: true } } } }),
    prisma.lead.findMany({ where: { createdAt: { gte: d30 } }, select: { createdAt: true, respondedAt: true } }),
    prisma.listingEvent.count({ where: { createdAt: { gte: d30 }, actor: { in: ["dealer", "import"] } } }),
    prisma.supportRequest.findMany({ where: { createdAt: { gte: d30 }, mergedIntoId: null }, select: { kind: true, status: true } }),
    prisma.supportRequest.groupBy({ by: ["category"], where: { mergedIntoId: null, status: { in: OPEN_STATUSES } }, _count: true }),
    prisma.supportRequest.findMany({ where: { category: "bug", mergedIntoId: null, status: { in: OPEN_STATUSES } }, orderBy: { createdAt: "desc" }, take: 8, include: { dealer: { select: { name: true } } } }),
  ]);
  const featureTopics = await prisma.supportRequest.groupBy({ by: ["feature"], where: { mergedIntoId: null, feature: { not: "" }, createdAt: { gte: daysAgo(90) } }, _count: true, orderBy: { _count: { feature: "desc" } }, take: 8 });

  const invited = rows.filter((r) => r.dealer.invitedAt);
  const inviteToReg = invited.filter((r) => r.dealer.registeredAt && r.dealer.invitedAt).map((r) => r.dealer.registeredAt!.getTime() - r.dealer.invitedAt!.getTime());
  const regToFirst = rows.filter((r) => r.firstPublishedAt && r.registeredAt && r.firstPublishedAt >= r.registeredAt).map((r) => r.firstPublishedAt!.getTime() - r.registeredAt!.getTime());
  const withAccess = rows.filter((r) => r.hasAccess);
  const weekly = withAccess.filter((r) => r.dealer.lastSeenAt && r.dealer.lastSeenAt >= d7);
  const responded = leads.filter((l) => l.respondedAt).map((l) => l.respondedAt!.getTime() - l.createdAt.getTime());
  const okImports = imports.filter((i) => i.status !== "failed");
  const support = requests.filter((r) => r.kind === "help" || r.kind === "call").length;
  const feedback = requests.length - support;
  const live = rows.reduce((n, r) => n + r.live, 0);

  const tiles: [string, string, string][] = [
    ["Invitation → registration", humanDuration(median(inviteToReg)), `median · ${inviteToReg.length} of ${invited.length} invited dealers registered`],
    ["Registration → first listing", humanDuration(median(regToFirst)), `median · ${regToFirst.length} dealers have published`],
    ["Published listings", String(live), `live now across ${rows.filter((r) => r.live > 0).length} dealers`],
    ["Inventory updates", String(unitChanges), `unit changes in 30 days · ${okImports.reduce((n, i) => n + i.created + i.updated, 0)} via ${imports.length} imports (${pct(okImports.length, imports.length)} OK)`],
    ["Buyer leads", String(leads.length), `last 30 days · ${rows.filter((r) => r.leads30 > 0).length} dealers received one`],
    ["Response time", humanDuration(median(responded)), `median to "contacted" · ${responded.length} of ${leads.length} leads marked`],
    ["Weekly active dealers", String(weekly.length), `of ${withAccess.length} with access used the portal in 7 days`],
    ["Support requests", String(support), "help and call requests, 30 days"],
    ["Feedback", String(feedback), `problems, ideas and improvements, 30 days · ${requests.filter((r) => OPEN_STATUSES.includes(r.status as never)).length} still open`],
  ];

  const segCount = (id: (typeof SEGMENTS)[number]["id"]) => rows.filter((r) => inSegment(r, id)).length;
  const shown = rows.filter((r) => (!segment || inSegment(r, segment)) && (!stage || r.stage === stage));
  const stuck = new Map<string, number>();
  for (const r of withAccess) if (r.nextStep) stuck.set(r.nextStep, (stuck.get(r.nextStep) ?? 0) + 1);
  const chip = (active: boolean) => `chip ${active ? "border-brand-500 text-white" : ""}`;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Beta dashboard</h1>
          <p className="mt-1 text-sm text-zinc-500">Live from the database; nothing here is estimated. Response time counts leads the dealer marked as contacted.</p>
        </div>
        <div className="flex gap-2 text-sm">
          <Link href="/admin/support" className="btn-ghost">Triage</Link>
          <Link href="/admin/announcements" className="btn-ghost">Announcements</Link>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map(([label, value, sub]) => (
          <div key={label} className="card p-4">
            <div className="eyebrow text-zinc-500">{label}</div>
            <div className="mt-1 text-3xl font-bold tabular-nums text-white">{value}</div>
            <div className="mt-1 text-xs text-zinc-500">{sub}</div>
          </div>
        ))}
      </div>

      <section className="card overflow-x-auto p-5" id="dealers">
        <h2 className="font-semibold text-white">Dealers</h2>
        <nav aria-label="Filter dealers" className="mt-3 flex flex-wrap gap-2 text-sm">
          <Link href="/admin/beta#dealers" className={chip(!segment && !stage)}>All {rows.length}</Link>
          {SEGMENTS.map((s) => (
            <Link key={s.id} href={`/admin/beta?segment=${s.id}#dealers`} className={chip(segment === s.id)}>{s.label} {segCount(s.id)}</Link>
          ))}
        </nav>
        <nav aria-label="Filter by beta stage" className="mt-2 flex flex-wrap gap-2 text-xs">
          {BETA_STAGES.map((s) => (
            <Link key={s.id} href={`/admin/beta?stage=${s.id}#dealers`} title={s.explain} className={chip(stage === s.id)}>{s.label} {rows.filter((r) => r.stage === s.id).length}</Link>
          ))}
        </nav>
        {shown.length === 0 ? (
          <p className="mt-4 text-sm text-zinc-500">No dealers match this filter.</p>
        ) : (
          <table className="mt-4 w-full min-w-[760px] text-sm">
            <thead><tr className="eyebrow text-left text-zinc-500"><th className="py-1">Dealer</th><th className="py-1">Beta stage</th><th className="py-1">Account</th><th className="py-1 text-right">Setup</th><th className="py-1 text-right">Units / live</th><th className="py-1 text-right">Leads 30 d</th><th className="py-1">Next step</th><th className="py-1">Last seen</th></tr></thead>
            <tbody className="divide-y divide-carbon-800">
              {shown.map((r) => (
                <tr key={r.id}>
                  <td className="py-1.5"><Link href={`/admin/dealers/${r.id}`} className="font-semibold text-white hover:text-brand-400">{r.dealer.name}</Link></td>
                  <td className="py-1.5 text-xs text-zinc-300">{betaStageLabel(r.stage)}</td>
                  <td className="py-1.5 text-xs text-zinc-500">{dealerStatusLabel(r.status)}</td>
                  <td className="py-1.5 text-right tabular-nums">{r.hasAccess ? `${r.percent}%` : "–"}</td>
                  <td className="py-1.5 text-right tabular-nums">{r.listings} / {r.live}</td>
                  <td className="py-1.5 text-right tabular-nums">{r.leads30}</td>
                  <td className="py-1.5 text-xs text-zinc-400">{r.hasAccess ? (r.nextStep ?? "Done") : r.stage === "invited" || r.stage === "opened" ? "Accept invitation" : "–"}{r.failedImports30 > 0 && <span className="ml-1 text-red-400">· {r.failedImports30} failed import{r.failedImports30 > 1 ? "s" : ""}</span>}</td>
                  <td className="py-1.5 text-xs text-zinc-500">{(r.dealer.lastSeenAt ?? r.dealer.lastLoginAt)?.toISOString().slice(0, 10) ?? "Never"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="font-semibold text-white">Open bugs</h2>
          {bugs.length === 0 ? <p className="mt-2 text-sm text-zinc-500">No open bug reports.</p> : (
            <ul className="mt-2 space-y-1.5 text-sm">
              {bugs.map((b) => (
                <li key={b.id}><Link href={`/admin/support?category=bug#${b.id}`} className="text-zinc-200 hover:text-brand-400"><span className="eyebrow mr-1 text-zinc-500">{b.priority}</span>{b.dealer.name}: {b.message.slice(0, 70)}</Link> <span className="text-xs text-zinc-500">· {statusLabel(b.status)}</span></li>
              ))}
            </ul>
          )}
        </section>
        <section className="card p-5">
          <h2 className="font-semibold text-white">Common feedback topics</h2>
          <p className="text-xs text-zinc-500">Open requests by category, and the pages or features dealers named most (90 days).</p>
          <ul className="mt-2 flex flex-wrap gap-2 text-sm">
            {FEEDBACK_CATEGORIES.map((c) => {
              const n = topics.find((t) => t.category === c.id)?._count ?? 0;
              return <li key={c.id}><Link href={`/admin/support?category=${c.id}`} className="chip">{c.label} {n}</Link></li>;
            })}
            {(topics.find((t) => t.category === "")?._count ?? 0) > 0 && <li className="chip">{categoryLabel("")} {topics.find((t) => t.category === "")!._count}</li>}
          </ul>
          {featureTopics.length > 0 && (
            <ul className="mt-3 space-y-1 text-sm text-zinc-300">{featureTopics.map((t) => <li key={t.feature}>{t.feature} <span className="text-zinc-500">· {t._count}</span></li>)}</ul>
          )}
        </section>
        <section className="card p-5">
          <h2 className="font-semibold text-white">Import failures (30 days)</h2>
          {failedImports.length === 0 ? <p className="mt-2 text-sm text-zinc-500">No failed imports.</p> : (
            <ul className="mt-2 space-y-1.5 text-sm">
              {failedImports.map((i) => (
                <li key={i.id}><Link href={`/admin/dealers/${i.dealerId}`} className="text-zinc-200 hover:text-brand-400">{i.dealer.name}</Link> <span className="text-zinc-500">· {i.fileName || "file"} · {i.note.slice(0, 80) || "nothing saved"} · {i.createdAt.toISOString().slice(0, 10)}</span></li>
              ))}
            </ul>
          )}
        </section>
        <section className="card p-5">
          <h2 className="font-semibold text-white">Where dealers stop in setup</h2>
          <p className="text-xs text-zinc-500">Dealers with access, counted at the first step they haven&apos;t done.</p>
          <table className="mt-2 w-full text-sm">
            <tbody className="divide-y divide-carbon-800">
              {STEPS.map((s) => (
                <tr key={s.id}>
                  <td className="py-1 text-zinc-300">{s.label}</td>
                  <td className={`py-1 text-right tabular-nums ${(stuck.get(s.label) ?? 0) > 0 ? "font-semibold text-amber-300" : "text-zinc-500"}`}>{stuck.get(s.label) ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}

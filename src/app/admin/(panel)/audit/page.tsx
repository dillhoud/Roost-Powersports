import Link from "next/link";
import { redirect } from "next/navigation";
import { hasDb, prisma } from "@/lib/db";

export const metadata = { title: "Audit log" };

/** Important account and moderation actions: who did what, when. Read-only. */
export default async function AuditLogPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  if (!hasDb) redirect("/admin");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 60);
  const page = Math.max(1, Number(sp.page) || 1);
  const where = q ? { OR: [{ action: { contains: q } }, { actor: { contains: q, mode: "insensitive" as const } }, { targetId: q }, { dealerId: q }] } : {};
  const [rows, total] = await Promise.all([
    prisma.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, take: 100, skip: (page - 1) * 100 }),
    prisma.auditLog.count({ where }),
  ]);
  const dealers = new Map((await prisma.dealer.findMany({ where: { id: { in: rows.map((r) => r.dealerId).filter((x): x is string => Boolean(x)) } }, select: { id: true, name: true } })).map((d) => [d.id, d.name]));
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Audit log</h1>
        <p className="mt-1 text-sm text-zinc-500">Account, status, moderation, featured and staff changes, plus sign-ins and password resets. Entries can&apos;t be edited.</p>
      </div>
      <form className="flex gap-2">
        <input name="q" defaultValue={q} placeholder="Action (e.g. dealer.status), email or id" className="field max-w-sm" />
        <button className="btn-ghost">Search</button>
      </form>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead><tr className="eyebrow border-b border-carbon-800 text-left text-zinc-500"><th className="p-3">When (UTC)</th><th className="p-3">Who</th><th className="p-3">Action</th><th className="p-3">Dealer</th><th className="p-3">Details</th></tr></thead>
          <tbody className="divide-y divide-carbon-800">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="p-3 text-xs tabular-nums text-zinc-400">{r.createdAt.toISOString().slice(0, 19).replace("T", " ")}</td>
                <td className="p-3 text-xs text-zinc-300">{r.actor}</td>
                <td className="p-3 font-mono text-xs text-white">{r.action}</td>
                <td className="p-3 text-xs">{r.dealerId ? <Link href={`/admin/dealers/${r.dealerId}`} className="text-brand-400 hover:underline">{dealers.get(r.dealerId) ?? "deleted"}</Link> : <span className="text-zinc-600">–</span>}</td>
                <td className="max-w-md truncate p-3 font-mono text-[11px] text-zinc-500" title={JSON.stringify(r.details)}>{r.targetType ? `${r.targetType} ${r.targetId} ` : ""}{JSON.stringify(r.details) === "{}" ? "" : JSON.stringify(r.details)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="p-8 text-center text-sm text-zinc-500">Nothing recorded{q ? " for that search" : " yet"}.</p>}
      </div>
      {total > page * 100 && <Link href={`/admin/audit?q=${encodeURIComponent(q)}&page=${page + 1}`} className="btn-ghost">Older →</Link>}
    </div>
  );
}

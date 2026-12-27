import Link from "next/link";
import { redirect } from "next/navigation";
import { CATALOG, CATEGORIES, categoryLabel } from "@/data/catalog";
import { hasDb, prisma } from "@/lib/db";
import { asSources } from "@/lib/research";

export default async function AdminResearch({ searchParams }: { searchParams: Promise<{ category?: string; show?: string }> }) {
  if (!hasDb) redirect("/admin");
  const sp = await searchParams;
  const [pages, issues] = await Promise.all([prisma.researchPage.findMany(), prisma.issue.groupBy({ by: ["modelSlug"], _count: true })]);
  const byslug = new Map(pages.map((p) => [p.slug, p]));
  const rows = CATALOG.filter((m) => !sp.category || m.category === sp.category)
    .map((m) => ({ m, p: byslug.get(m.slug), issues: issues.find((i) => i.modelSlug === m.slug)?._count ?? 0 }))
    .filter(({ p }) => sp.show === "unreviewed" ? !p?.reviewedAt : sp.show === "insufficient" ? p?.insufficientData : true);
  const reviewed = pages.filter((p) => p.reviewedAt).length;
  return (
    <div>
      <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Model research</h1>
      <p className="mt-1 text-sm text-zinc-500">
        {reviewed} of {CATALOG.length} models reviewed. Until a page is reviewed, buyers see the catalog&apos;s starter text labelled &ldquo;Not yet reviewed against sources&rdquo;.
      </p>
      <nav className="mt-4 flex flex-wrap gap-1.5 text-xs">
        {[["", "All"], ["unreviewed", "Not reviewed"], ["insufficient", "Insufficient data"]].map(([k, l]) => (
          <Link key={k} href={`/admin/research${k ? `?show=${k}` : ""}`} className={`chip ${(sp.show ?? "") === k ? "border-brand-500 text-white" : ""}`}>{l}</Link>
        ))}
        {CATEGORIES.map((c) => <Link key={c.id} href={`/admin/research?category=${c.id}`} className={`chip ${sp.category === c.id ? "border-brand-500 text-white" : ""}`}>{c.plural}</Link>)}
      </nav>
      <div className="card mt-4 overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="eyebrow border-b border-carbon-800 text-left text-zinc-500">
              <th className="p-3 font-semibold">Model</th>
              <th className="p-3 font-semibold">Status</th>
              <th className="p-3 font-semibold">Sources</th>
              <th className="p-3 font-semibold">Checklist entries</th>
              <th className="p-3 font-semibold">Updated</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-carbon-800">
            {rows.map(({ m, p, issues }) => (
              <tr key={m.slug}>
                <td className="p-3"><Link href={`/admin/research/${m.slug}`} className="font-semibold text-zinc-200 hover:text-brand-400">{m.make} {m.model}</Link><div className="text-xs text-zinc-500">{categoryLabel(m.category)}</div></td>
                <td className="p-3 text-xs">
                  {p?.reviewedAt ? <span className="text-emerald-400">Reviewed {p.reviewedAt.toISOString().slice(0, 10)}</span> : p ? <span className="text-amber-300">Edited, not reviewed</span> : <span className="text-zinc-500">Starter text</span>}
                  {p?.insufficientData && <div className="text-amber-300">Insufficient data</div>}
                  {p && p.hiddenSections.length > 0 && <div className="text-zinc-500">Hidden: {p.hiddenSections.join(", ")}</div>}
                </td>
                <td className="p-3 tabular-nums">{asSources(p?.sources).length}</td>
                <td className="p-3 tabular-nums">{issues + (p?.checklist.length ?? 0)}</td>
                <td className="p-3 text-xs text-zinc-500">{p?.contentUpdatedAt?.toISOString().slice(0, 10) ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

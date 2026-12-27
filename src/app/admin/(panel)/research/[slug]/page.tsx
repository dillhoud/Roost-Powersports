import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { categoryLabel } from "@/data/catalog";
import { hasDb, prisma } from "@/lib/db";
import { RESEARCH_SECTIONS, getResearch } from "@/lib/research";
import { toKind } from "@/lib/content";
import { saveResearch } from "../../../actions";
import { Field, Flash } from "../../ui";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> };
const KIND_LABEL: Record<string, string> = { recall: "Recall", "service-bulletin": "Service bulletin", "owner-reported": "Owner-reported" };

export default async function EditResearch({ params, searchParams }: Props) {
  if (!hasDb) redirect("/admin");
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const r = await getResearch(slug);
  if (!r) notFound();
  const m = r.model;
  const issues = await prisma.issue.findMany({ where: { modelSlug: slug }, orderBy: [{ kind: "asc" }, { severity: "asc" }] });
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="max-w-3xl">
      <Link href="/admin/research" className="text-xs font-bold uppercase tracking-wider text-zinc-500 hover:text-white">← All models</Link>
      <h1 className="font-display mt-2 text-4xl font-bold uppercase italic tracking-tight text-white">{m.make} {m.model}</h1>
      <p className="mt-1 text-sm text-zinc-500">
        {categoryLabel(m.category)} · {m.years[0]}–{m.years[1]} ·{" "}
        {r.reviewedAt ? <span className="text-emerald-400">Reviewed {r.reviewedAt.toISOString().slice(0, 10)}</span> : <span className="text-amber-300">Not reviewed</span>} ·{" "}
        <Link href={`/research/${slug}`} className="text-brand-400 hover:underline">View public page</Link>
      </p>
      {!r.edited && <p className="mt-3 text-sm text-zinc-400">Strengths and weaknesses below are the catalog&apos;s starter text. Check each one against a source; delete anything you can&apos;t support.</p>}
      <Flash sp={sp} />

      <form action={saveResearch} className="card mt-6 space-y-5 p-6">
        <input type="hidden" name="slug" value={slug} />
        <Field label="Best use" hint="Short, e.g. trail riding, farm work, deep snow">
          <input name="bestUse" defaultValue={r.bestUse} className="field" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Strengths" hint="One per line">
            <textarea name="strengths" rows={5} defaultValue={r.strengths.join("\n")} className="field" />
          </Field>
          <Field label="Common weaknesses" hint="One per line">
            <textarea name="weaknesses" rows={5} defaultValue={r.weaknesses.join("\n")} className="field" />
          </Field>
        </div>
        <Field label="Reliability overview" hint="Only what the sources below support. Leave blank to show 'No reliability overview yet'.">
          <textarea name="reliability" rows={4} defaultValue={r.reliability} className="field" />
        </Field>
        <Field label="Sources" hint="One per line: Label | https://link | date you checked it (YYYY-MM-DD). Shown to buyers.">
          <textarea name="sources" rows={4} defaultValue={r.sources.map((s) => `${s.label} | ${s.url} | ${s.date}`).join("\n")} placeholder={`Owner's manual | https://example.com/manual.pdf | ${today}`} className="field font-mono text-xs" />
        </Field>
        <Field label="Model-specific checklist lines" hint="One per line, e.g. 'Ask when the drive belt was last replaced'. Recalls and known problems go in the buyer's checklist entries below.">
          <textarea name="checklist" rows={4} defaultValue={r.checklist.join("\n")} className="field" />
        </Field>
        <fieldset>
          <legend className="label">Hide unsupported claims</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-zinc-300">
            {RESEARCH_SECTIONS.map((s) => (
              <label key={s.id} className="flex items-center gap-2"><input type="checkbox" name={`hide_${s.id}`} defaultChecked={r.hidden.has(s.id)} className="accent-brand-500" /> {s.label}</label>
            ))}
          </div>
        </fieldset>
        <label className="flex items-center gap-2 text-sm text-zinc-300">
          <input type="checkbox" name="insufficientData" defaultChecked={r.insufficientData} className="accent-brand-500" /> Flag as insufficient data (shows a &ldquo;limited information&rdquo; notice)
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Update date shown to buyers">
            <input type="date" name="contentUpdatedAt" defaultValue={(r.updatedAt ?? new Date()).toISOString().slice(0, 10)} className="field" />
          </Field>
          <Field label="Review status">
            <select name="review" defaultValue="keep" className="field">
              <option value="keep">Keep as is ({r.reviewedAt ? "reviewed" : "not reviewed"})</option>
              <option value="reviewed">Mark reviewed today</option>
              <option value="unreviewed">Mark not reviewed</option>
            </select>
          </Field>
        </div>
        <button className="btn-primary">Save research</button>
      </form>

      <section className="card mt-6 p-6 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-bold">Recalls, bulletins and known problems ({issues.length})</h2>
          <Link href={`/admin/issues/new?model=${slug}`} className="btn-ghost !px-3 !py-2 text-xs">+ Add entry</Link>
        </div>
        <p className="mt-1 text-xs text-zinc-500">These appear in the model&apos;s buyer&apos;s checklist. For a recall, choose the source type &ldquo;Recall&rdquo; and add the notice&apos;s link.</p>
        <ul className="mt-3 divide-y divide-carbon-800">
          {issues.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <Link href={`/admin/issues/${i.id}`} className="text-zinc-200 hover:text-brand-400">{i.title}</Link>
              <span className="text-xs text-zinc-500">
                {KIND_LABEL[toKind(i.kind)]} · {i.sourceUrls.length} link{i.sourceUrls.length === 1 ? "" : "s"} · {i.published ? "live" : "draft"}
                {i.lastVerified ? ` · checked ${i.lastVerified.toISOString().slice(0, 10)}` : " · not checked"}
              </span>
            </li>
          ))}
          {issues.length === 0 && <li className="py-2 text-zinc-500">None yet.</li>}
        </ul>
      </section>
    </div>
  );
}

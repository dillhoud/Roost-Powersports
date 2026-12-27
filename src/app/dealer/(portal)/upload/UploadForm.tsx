"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { keepForm } from "@/lib/keep-form";
import { cad } from "@/lib/format";
import { importInventory, type ImportRow, type ImportState } from "../../actions";

const ACTION_LABEL: Record<ImportRow["action"], string> = { new: "New draft", update: "Update", unchanged: "No change", skip: "Skipped" };
const ACTION_TONE: Record<ImportRow["action"], string> = {
  new: "text-emerald-300",
  update: "text-sky-300",
  unchanged: "text-zinc-500",
  skip: "text-red-300",
};

/**
 * Two steps with the same file: Check (nothing saved, shows every row's errors and warnings),
 * then Import. keepForm stops React clearing the form, so the chosen file stays for step two.
 */
export function UploadForm({ templates }: { templates: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState<ImportState, FormData>(importInventory, {});
  // Picking another file (or changing the option) means the preview no longer matches.
  const [stale, setStale] = useState(false);
  const [filter, setFilter] = useState<"all" | "problems">("all");
  const preview = state.stage === "preview" && !stale;
  const rows = (state.rows ?? []).filter((r) => filter === "all" || r.errors.length || r.warnings.length);
  const problems = (state.rows ?? []).filter((r) => r.errors.length || r.warnings.length).length;

  return (
    <div className="space-y-4">
      <form action={action} onSubmit={(e) => { setStale(false); keepForm(action)(e); }} className="card space-y-4 p-6">
        <label className="block">
          <span className="label">CSV file</span>
          <input name="file" type="file" accept=".csv,text/csv" required onChange={() => setStale(true)} className="field file:mr-3 file:rounded-sm file:border-0 file:bg-carbon-700 file:px-3 file:py-1 file:text-zinc-200" />
        </label>
        {templates.length > 0 && (
          <label className="block">
            <span className="label">Column template</span>
            <select name="templateId" defaultValue="" onChange={() => setStale(true)} className="field sm:max-w-sm">
              <option value="">No template (standard column names)</option>
              {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </label>
        )}
        <label className="flex items-start gap-2 text-sm text-zinc-300">
          <input type="checkbox" name="markMissingSold" onChange={() => setStale(true)} className="mt-1 accent-brand-500" />
          <span>
            This file is my <b>complete</b> current inventory: mark any live unit that&apos;s on Roost but not in the file as sold.
            <span className="block text-xs text-zinc-500">Skipped if any row has errors or if it would affect more than half your live units. Units are never deleted or archived.</span>
          </span>
        </label>
        <p className="text-xs text-zinc-500">New units are added as <b className="text-zinc-300">drafts</b>; nothing goes live until you publish it. Units already on Roost are updated and keep their status.</p>
        <div className="flex flex-wrap gap-2">
          <button name="intent" value="preview" disabled={pending} className={`${preview ? "btn-ghost" : "btn-primary"} disabled:opacity-60`}>
            {pending ? "Working…" : preview ? "Check again" : "Check file"}
          </button>
          {preview && (
            <button name="intent" value="import" disabled={pending || !(state.created || state.updated || state.missing)} className="btn-primary disabled:opacity-60">
              {importLabel(state)}
            </button>
          )}
        </div>
      </form>

      {state.error && <p className="rounded-sm border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{state.error}</p>}

      {state.stage && !(state.stage === "preview" && stale) && (
        <div className="card p-4 text-sm sm:p-6">
          <h2 className="font-semibold text-white">{state.stage === "preview" ? "Check before importing (nothing saved yet)" : "Import finished"}</h2>
          <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-zinc-300">
            <li><b className="text-emerald-400">{state.created}</b> new draft{state.created === 1 ? "" : "s"}</li>
            <li><b className="text-sky-300">{state.updated}</b> updated</li>
            <li><b className="text-zinc-400">{state.unchanged}</b> unchanged</li>
            {state.missing !== undefined && <li><b className="text-amber-400">{state.missing}</b> {state.stage === "preview" ? "would be" : ""} marked sold</li>}
            <li><b className={state.skipped?.length ? "text-red-400" : "text-zinc-400"}>{state.skipped?.length ?? 0}</b> skipped</li>
          </ul>
          {state.missingRefused && <p role="alert" className="mt-3 rounded-sm border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-amber-200">{state.missingRefused}</p>}
          {!!state.templateMissing?.length && <p className="mt-3 text-amber-300">The template expects column{state.templateMissing.length === 1 ? "" : "s"} this file doesn&apos;t have: {state.templateMissing.join(", ")}.</p>}
          {!!(state.sledsMatched || state.sledsToCheck) && (
            <p className="mt-3 text-zinc-300">
              <b className="text-emerald-400">{state.sledsMatched}</b> snowmobile{state.sledsMatched === 1 ? "" : "s"} matched to the manufacturer&apos;s catalog, with factory equipment filled in.
              {!!state.sledsToCheck && (
                <> <b className="text-amber-400">{state.sledsToCheck}</b> need{state.sledsToCheck === 1 ? "s" : ""} a quick check after import (we couldn&apos;t tell the exact model or track).</>
              )}
            </p>
          )}
          {!!state.photosQueued && (
            <p className="mt-3 text-zinc-400">
              {state.photosQueued} photo link{state.photosQueued === 1 ? " is" : "s are"} being copied into Roost so they keep working if your website changes.
            </p>
          )}

          {!!state.rows?.length && (
            <>
              <div className="mt-4 flex items-center gap-2 text-xs">
                <button type="button" onClick={() => setFilter("all")} className={filter === "all" ? "qbtn bg-carbon-800" : "qbtn"}>All rows ({state.rows.length})</button>
                <button type="button" onClick={() => setFilter("problems")} className={filter === "problems" ? "qbtn bg-carbon-800" : "qbtn"}>Errors &amp; warnings ({problems})</button>
              </div>
              <ul className="mt-2 max-h-[28rem] divide-y divide-carbon-800 overflow-auto rounded-sm border border-carbon-800 text-xs">
                {rows.slice(0, 500).map((r) => (
                  <li key={r.row} className={`grid gap-1 px-3 py-2 sm:grid-cols-[3.5rem_minmax(0,1fr)_6rem_6rem] sm:items-start sm:gap-3 ${r.action === "skip" ? "bg-red-500/5" : ""}`}>
                    <span className="text-zinc-500">Row {r.row}</span>
                    <div className="min-w-0">
                      <div className="truncate text-zinc-200">{r.title}{r.stock && <span className="text-zinc-500"> · #{r.stock}</span>}</div>
                      {r.errors.map((e) => <div key={e} className="text-red-300">✕ {e}</div>)}
                      {r.warnings.map((w) => <div key={w} className="text-amber-300">⚠ {w}</div>)}
                      {r.action === "new" && r.ready === false && <div className="text-zinc-500">Draft needs more before it can be published (open it after import).</div>}
                    </div>
                    <span className="tabular-nums text-zinc-400 sm:text-right">{r.price ? cad(r.price) : "—"}</span>
                    <span className={`font-semibold sm:text-right ${ACTION_TONE[r.action]}`}>{ACTION_LABEL[r.action]}</span>
                  </li>
                ))}
              </ul>
              {rows.length > 500 && <p className="mt-1 text-xs text-zinc-500">Showing the first 500 rows.</p>}
            </>
          )}
          {state.stage === "done" && (
            <div className="mt-4 flex flex-wrap gap-3">
              {!!state.created && <Link href="/dealer/inventory?tab=drafts" className="btn-primary">Review drafts</Link>}
              <Link href="/dealer/inventory" className="btn-ghost">Go to inventory</Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function importLabel(s: ImportState) {
  const parts = [
    s.created ? `${s.created} as draft${s.created === 1 ? "" : "s"}` : "",
    s.updated ? `${s.updated} update${s.updated === 1 ? "" : "s"}` : "",
    s.missing ? `${s.missing} sold` : "",
  ].filter(Boolean);
  return parts.length ? `Import ${parts.join(" + ")}` : "Nothing to import";
}

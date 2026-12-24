"use client";

import Link from "next/link";
import { useActionState } from "react";
import { importInventory, type ImportState } from "../../actions";

export function UploadForm() {
  const [state, action, pending] = useActionState<ImportState, FormData>(importInventory, {});
  return (
    <div className="space-y-4">
      <form action={action} className="card space-y-4 p-6">
        <label className="block">
          <span className="label">CSV file</span>
          <input name="file" type="file" accept=".csv,text/csv" required className="field file:mr-3 file:rounded-sm file:border-0 file:bg-carbon-700 file:px-3 file:py-1 file:text-zinc-200" />
        </label>
        <label className="flex items-start gap-2 text-sm text-zinc-300">
          <input type="checkbox" name="markMissingSold" className="mt-1 accent-brand-500" />
          <span>
            This file is my <b>complete</b> current inventory: mark any unit that&apos;s on Roost but not in the file as sold.
          </span>
        </label>
        <button disabled={pending} className="btn-primary disabled:opacity-60">{pending ? "Uploading…" : "Upload"}</button>
      </form>

      {state.error && <p className="rounded-sm border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{state.error}</p>}
      {state.done && (
        <div className="card p-6 text-sm">
          <h2 className="font-semibold text-white">Upload finished</h2>
          <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-zinc-300">
            <li><b className="text-emerald-400">{state.created}</b> added</li>
            <li><b className="text-white">{state.updated}</b> updated</li>
            <li><b className="text-zinc-400">{state.unchanged}</b> unchanged</li>
            {!!state.markedSold && <li><b className="text-amber-400">{state.markedSold}</b> marked sold</li>}
            <li><b className={state.skipped?.length ? "text-red-400" : "text-zinc-400"}>{state.skipped?.length ?? 0}</b> skipped</li>
          </ul>
          {!!(state.sledsMatched || state.sledsToCheck) && (
            <p className="mt-3 text-zinc-300">
              <b className="text-emerald-400">{state.sledsMatched}</b> snowmobile{state.sledsMatched === 1 ? "" : "s"} matched to the manufacturer&apos;s catalog, with factory equipment filled in.
              {!!state.sledsToCheck && (
                <>
                  {" "}<b className="text-amber-400">{state.sledsToCheck}</b> need{state.sledsToCheck === 1 ? "s" : ""} a quick check (we couldn&apos;t tell the exact model or track).{" "}
                  <Link href="/dealer/inventory?finish=1" className="font-semibold text-brand-400 underline">Finish details</Link>
                </>
              )}
            </p>
          )}
          {!!state.photosQueued && (
            <p className="mt-3 text-zinc-400">
              {state.photosQueued} photo link{state.photosQueued === 1 ? " is" : "s are"} being copied into Roost so they keep working if your website changes. Your listings show
              the original links until each copy is ready (usually a few minutes).
            </p>
          )}
          {!!state.skipped?.length && (
            <div className="mt-4">
              <p className="text-zinc-400">Fix these rows and upload again (rows that worked won&apos;t be duplicated):</p>
              <ul className="mt-2 max-h-72 space-y-1 overflow-auto text-xs">
                {state.skipped.map((s) => (
                  <li key={s.row} className="rounded-sm bg-carbon-850 px-3 py-2"><b className="text-zinc-200">Row {s.row}:</b> <span className="text-red-300">{s.reasons.join(" ")}</span></li>
                ))}
              </ul>
            </div>
          )}
          <Link href="/dealer/inventory" className="mt-4 inline-block text-sm font-semibold text-brand-400 hover:underline">Go to inventory →</Link>
        </div>
      )}
    </div>
  );
}

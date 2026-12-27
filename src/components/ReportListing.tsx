"use client";

import { keepForm } from "@/lib/keep-form";
import { useActionState } from "react";
import { submitReport, type FormState } from "@/app/feedback/actions";
import { REPORT_REASONS } from "@/lib/report-reasons";

/** A small "Report this listing" link that opens a short form. */
export function ReportListing({ listingId }: { listingId: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(submitReport, {});
  if (state.ok) return <p className="text-xs text-zinc-500">Thanks. Roost will review this and follow up with the dealer if needed.</p>;
  return (
    <details className="text-xs text-zinc-500">
      <summary className="cursor-pointer list-none hover:text-zinc-300">⚑ Report this listing or request a correction</summary>
      <form action={action} onSubmit={keepForm(action)} className="mt-3 space-y-3">
        <input type="hidden" name="listingId" value={listingId} />
        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
        <fieldset className="space-y-1.5">
          <legend className="label">What&apos;s wrong?</legend>
          {REPORT_REASONS.map((r) => (
            <label key={r.id} className="flex items-center gap-2 text-sm text-zinc-300">
              <input type="radio" name="reason" value={r.id} required className="accent-brand-500" /> {r.label}
            </label>
          ))}
        </fieldset>
        <label className="block"><span className="label">Details (needed for inaccurate, correction and other)</span><textarea name="details" rows={2} className="field" /></label>
        <label className="block"><span className="label">Your email (optional, if you&apos;d like a reply)</span><input name="email" type="email" className="field" /></label>
        {state.error && <p className="text-sm text-red-400">{state.error}</p>}
        <button disabled={pending} className="btn-ghost disabled:opacity-60">{pending ? "Sending…" : "Send report"}</button>
      </form>
    </details>
  );
}

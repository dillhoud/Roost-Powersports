"use client";

import { useActionState, useState } from "react";
import { keepForm } from "@/lib/keep-form";
import { SUPPORT_KINDS, type SupportKind } from "@/lib/support";
import { sendSupport, type SupportState } from "../../onboarding-actions";

export function SupportForm({ initial, page }: { initial: SupportKind; page: string }) {
  const [s, action, pending] = useActionState<SupportState, FormData>(sendSupport, {});
  const [kind, setKind] = useState<SupportKind>(initial);
  const k = SUPPORT_KINDS.find((x) => x.id === kind)!;
  if (s.ok) {
    return (
      <div role="status" className="card border-emerald-500/40 p-5 text-sm text-emerald-300">
        <b>Thanks, it&apos;s with the Roost team.</b> We reply by email, usually within one business day{kind === "call" ? ", to set a time for the call" : ""}.
      </div>
    );
  }
  return (
    <form action={action} onSubmit={keepForm(action)} className="card space-y-4 p-5">
      <input type="hidden" name="page" value={page} />
      <fieldset>
        <legend className="label">What&apos;s this about?</legend>
        <div className="flex flex-wrap gap-2">
          {SUPPORT_KINDS.map((x) => (
            <label key={x.id} className={`chip cursor-pointer ${kind === x.id ? "border-brand-500 text-white" : ""}`}>
              <input type="radio" name="kind" value={x.id} checked={kind === x.id} onChange={() => setKind(x.id)} className="sr-only" />
              {x.label}
            </label>
          ))}
        </div>
      </fieldset>
      {kind === "call" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block"><span className="label">Phone</span><input name="phone" type="tel" required className="field" /></label>
          <label className="block"><span className="label">Best time</span><input name="preferredTime" placeholder="e.g. weekday mornings, Mountain time" className="field" /></label>
        </div>
      )}
      <label className="block">
        <span className="label">Message</span>
        <textarea name="message" rows={5} required={kind !== "call"} maxLength={5000} placeholder={k.placeholder} className="field" />
      </label>
      {s.error && <p role="alert" className="text-sm text-red-400">{s.error}</p>}
      <button disabled={pending} className="btn-primary disabled:opacity-60">{pending ? "Sending…" : "Send to Roost"}</button>
    </form>
  );
}

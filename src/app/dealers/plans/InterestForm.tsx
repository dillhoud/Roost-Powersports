"use client";

import { useActionState } from "react";
import Link from "next/link";
import { keepForm } from "@/lib/keep-form";
import { INTEREST_KINDS } from "@/lib/interest";
import { PROVINCES } from "@/lib/provinces";
import { requestInfo, type InterestState } from "./actions";

export function InterestForm() {
  const [s, action, pending] = useActionState<InterestState, FormData>(requestInfo, {});
  if (s.ok) {
    return (
      <div role="status" className="card border-emerald-500/40 p-6 text-sm text-emerald-300">
        <b>Thanks, we&apos;ve got it.</b> Someone from Roost will reply by email within one business day. Nothing has been charged and no payment details are needed.
      </div>
    );
  }
  return (
    <form action={action} onSubmit={keepForm(action)} className="card space-y-4 p-6">
      <input type="text" name="website_url" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      <fieldset>
        <legend className="label">I&apos;d like to</legend>
        <div className="flex flex-wrap gap-2">
          {INTEREST_KINDS.map((k, i) => (
            <label key={k.id} className="chip cursor-pointer has-[:checked]:border-brand-500 has-[:checked]:text-white">
              <input type="radio" name="kind" value={k.id} defaultChecked={i === 0} className="sr-only" />
              {k.label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block"><span className="label">Dealership</span><input name="business" required maxLength={120} autoComplete="organization" className="field" /></label>
        <label className="block"><span className="label">Your name</span><input name="name" required maxLength={80} autoComplete="name" className="field" /></label>
        <label className="block"><span className="label">Email</span><input name="email" type="email" required autoComplete="email" className="field" /></label>
        <label className="block"><span className="label">Phone (optional)</span><input name="phone" type="tel" maxLength={40} autoComplete="tel" className="field" /></label>
        <label className="block">
          <span className="label">Province</span>
          <select name="province" defaultValue="" className="field">
            <option value="">Choose…</option>
            {PROVINCES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
          </select>
        </label>
        <label className="block"><span className="label">Units in stock (roughly)</span><input name="units" inputMode="numeric" maxLength={20} className="field" /></label>
        <label className="block sm:col-span-2"><span className="label">Dealer management system (for feed questions)</span><input name="dms" maxLength={80} placeholder="e.g. Lightspeed, PBS, CDK, spreadsheet" className="field" /></label>
      </div>
      <label className="block"><span className="label">Anything else? (optional)</span><textarea name="message" rows={3} maxLength={3000} className="field" /></label>
      {s.error && <p role="alert" className="text-sm text-red-400">{s.error}</p>}
      <div className="flex flex-wrap items-center gap-4">
        <button disabled={pending} className="btn-primary disabled:opacity-60">{pending ? "Sending…" : "Send"}</button>
        <span className="text-xs text-zinc-500">No payment or card details. Want an account now? <Link href="/dealers/join#get-started" className="text-brand-400 hover:underline">Join the beta</Link>.</span>
      </div>
    </form>
  );
}

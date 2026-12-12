"use client";

import { keepForm } from "@/lib/keep-form";
import { useActionState } from "react";
import { PROVINCES } from "@/lib/provinces";
import { applyAsDealer, type JoinState } from "./actions";

export function JoinForm() {
  const [state, action, pending] = useActionState<JoinState, FormData>(applyAsDealer, {});
  if (state.ok) {
    return (
      <div className="card border-emerald-500/40 p-6">
        <h2 className="font-display text-2xl font-bold uppercase italic text-white">Thanks, we&apos;ll be in touch</h2>
        <p className="mt-2 text-zinc-400">We&apos;ll contact you to set up your account and get your inventory loaded.</p>
      </div>
    );
  }
  return (
    <form action={action} onSubmit={keepForm(action)} className="card space-y-4 p-6">
      <input type="text" name="website_url" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      <div className="grid gap-4 sm:grid-cols-2">
        <L label="Dealership"><input name="business" required autoComplete="organization" className="field" /></L>
        <L label="Your name"><input name="contact" required autoComplete="name" className="field" /></L>
        <L label="Email"><input name="email" type="email" required autoComplete="email" className="field" /></L>
        <L label="Phone"><input name="phone" type="tel" required autoComplete="tel" className="field" /></L>
        <L label="City / town"><input name="city" className="field" /></L>
        <L label="Province">
          <select name="province" defaultValue="" className="field">
            <option value="">Choose…</option>
            {PROVINCES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
          </select>
        </L>
        <L label="Brands you sell"><input name="brands" placeholder="Polaris, Ski-Doo, Can-Am…" className="field" /></L>
        <L label="Units in stock (approx.)">
          <select name="units" defaultValue="" className="field">
            <option value="">Choose…</option>
            {["Under 25", "25–75", "75–200", "200+"].map((u) => <option key={u}>{u}</option>)}
          </select>
        </L>
      </div>
      <L label="Website (optional)"><input name="website" type="url" placeholder="https://" className="field" /></L>
      <L label="Anything we should know? (optional)"><textarea name="message" rows={3} placeholder="Your dealer system (e.g. Lightspeed, DealerSpike), questions…" className="field" /></L>
      {state.error && <p className="text-sm text-red-400">{state.error}</p>}
      <button disabled={pending} className="btn-primary w-full disabled:opacity-60 sm:w-auto">{pending ? "Sending…" : "Get started"}</button>
    </form>
  );
}

function L({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

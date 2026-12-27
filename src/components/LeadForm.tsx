"use client";

import Link from "next/link";
import { keepForm } from "@/lib/keep-form";
import { useActionState } from "react";
import { submitLead, type LeadState } from "@/app/leads/actions";

export function LeadForm({ listingId, dealerName, listingTitle }: { listingId: string; dealerName: string; listingTitle: string }) {
  const [state, action, pending] = useActionState<LeadState, FormData>(submitLead, {});
  if (state.ok) {
    return (
      <div className="mt-3 rounded-sm border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300">
        <b>Sent.</b> {dealerName} has your message and will reply by email{" "}
        or phone. Most dealers answer within a business day.
      </div>
    );
  }
  return (
    <form action={action} onSubmit={keepForm(action)} className="mt-3 space-y-3">
      <input type="hidden" name="listingId" value={listingId} />
      {/* Honeypot — hidden from people, tempting to bots */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
        <label className="block"><span className="label">Name</span><input name="name" required autoComplete="name" className="field" /></label>
        <label className="block"><span className="label">Phone (optional)</span><input name="phone" type="tel" autoComplete="tel" className="field" /></label>
      </div>
      <label className="block"><span className="label">Email</span><input name="email" type="email" required autoComplete="email" className="field" /></label>
      <label className="block">
        <span className="label">Message</span>
        <textarea name="message" rows={3} defaultValue={`Hi, is the ${listingTitle} still available?`} className="field" />
      </label>
      <label className="block"><span className="label">Trade-in (optional)</span><input name="tradeIn" placeholder="e.g. 2018 Polaris RMK, 6,000 km" className="field" /></label>
      <label className="flex items-center gap-2 text-sm text-zinc-300">
        <input type="checkbox" name="financing" className="accent-brand-500" /> I&apos;m interested in financing
      </label>
      {state.error && <p className="text-sm text-red-400">{state.error}</p>}
      <button disabled={pending} className="btn-primary w-full disabled:opacity-60">{pending ? "Sending…" : "Send to dealer"}</button>
      <p className="text-xs text-zinc-600">
        Your details go only to {dealerName}. <Link href="/privacy" className="underline hover:text-zinc-400">Privacy</Link>
      </p>
    </form>
  );
}

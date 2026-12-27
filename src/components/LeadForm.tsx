"use client";

import Link from "next/link";
import { keepForm } from "@/lib/keep-form";
import { useActionState, useEffect, useRef, useState } from "react";
import { submitLead, type LeadState } from "@/app/leads/actions";
import { BEST_TIMES, CONTACT_METHODS } from "@/lib/lead-input";
import { track } from "./Track";

export function LeadForm({
  listingId,
  dealerId,
  dealerName,
  listingTitle,
  tradeIns,
}: {
  listingId: string;
  dealerId?: string;
  dealerName: string;
  listingTitle: string;
  tradeIns?: boolean;
}) {
  const [state, action, pending] = useActionState<LeadState, FormData>(submitLead, {});
  // One code per form: a double click or a resubmit can only ever save one lead.
  const [key] = useState(() => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Math.random()).slice(2)));
  const [method, setMethod] = useState("email");
  const [trade, setTrade] = useState(false);
  const opened = useRef(false);
  const tRef = useRef<HTMLInputElement>(null);
  const srcRef = useRef<HTMLInputElement>(null);
  // When the form appeared, so the server can spot forms filled in faster than a person could.
  // Also where the buyer came from (?src=featured etc.), remembered for this tab and listing.
  useEffect(() => {
    if (tRef.current) tRef.current.value = String(Date.now());
    try {
      const key = `roost_src_${listingId}`;
      const fromUrl = new URLSearchParams(location.search).get("src");
      if (fromUrl) sessionStorage.setItem(key, fromUrl.slice(0, 20));
      if (srcRef.current) srcRef.current.value = sessionStorage.getItem(key) ?? "";
    } catch {
      /* no storage: counted as a normal listing visit */
    }
  }, [listingId]);

  if (state.ok) {
    return (
      <div className="mt-3 rounded-sm border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300" role="status">
        <b>{state.duplicate ? "Already sent." : "Sent."}</b>{" "}
        {state.duplicate
          ? `${dealerName} already has your message about this unit. They'll be in touch.`
          : `${dealerName} has your message and will contact you${state.via ? ` by ${state.via}` : ""}. Most dealers answer within a business day.${state.copied ? " We've emailed you a copy." : ""}`}
      </div>
    );
  }
  return (
    <form
      action={action}
      onSubmit={keepForm(action)}
      onFocus={() => {
        if (!opened.current) {
          opened.current = true;
          track("contact_open", { listingId, dealerId });
        }
      }}
      className="mt-3 space-y-3"
    >
      <input type="hidden" name="listingId" value={listingId} />
      <input type="hidden" name="key" value={key} />
      <input type="hidden" name="t" ref={tRef} defaultValue="" />
      <input type="hidden" name="src" ref={srcRef} defaultValue="" />
      {/* Honeypot — hidden from people, tempting to bots */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
        <label className="block"><span className="label">Name</span><input name="name" required autoComplete="name" className="field" /></label>
        <label className="block"><span className="label">Email</span><input name="email" type="email" required autoComplete="email" className="field" /></label>
      </div>
      <label className="block">
        <span className="label">Phone {method === "email" ? "(optional)" : ""}</span>
        <input name="phone" type="tel" autoComplete="tel" required={method !== "email"} className="field" />
      </label>
      <label className="block">
        <span className="label">Message</span>
        <textarea name="message" rows={3} defaultValue={`Hi, is the ${listingTitle} still available?`} className="field" />
      </label>
      <fieldset>
        <legend className="label">Best way to reach you</legend>
        <div className="grid grid-cols-3 gap-1.5">
          {CONTACT_METHODS.map(([k, label]) => (
            <label key={k} className="cursor-pointer">
              <input type="radio" name="preferredContact" value={k} checked={method === k} onChange={() => setMethod(k)} className="peer sr-only" />
              <span className="block rounded-sm border border-carbon-800 px-2 py-1.5 text-center text-xs font-medium text-zinc-400 peer-checked:border-brand-500 peer-checked:bg-brand-500/10 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-brand-100">
                {label.replace(" message", "").replace(" call", "")}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block">
        <span className="label">Best time</span>
        <select name="bestTime" defaultValue="Any time" className="field">
          {BEST_TIMES.map((t) => <option key={t}>{t}</option>)}
        </select>
      </label>
      <div className="space-y-1.5 text-sm text-zinc-300">
        <label className="flex items-center gap-2"><input type="checkbox" name="financing" className="accent-brand-500" /> I&apos;m interested in financing</label>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="wantsTradeIn" checked={trade} onChange={(e) => setTrade(e.target.checked)} className="accent-brand-500" /> I have a trade-in
          {tradeIns === false && <span className="text-xs text-zinc-500">(ask the dealer)</span>}
        </label>
      </div>
      {trade && <label className="block"><span className="label">Trade-in details</span><input name="tradeIn" placeholder="e.g. 2018 Polaris RMK, 6,000 km" className="field" /></label>}
      <label className="flex items-start gap-2 text-xs text-zinc-400">
        <input type="checkbox" name="consent" required className="mt-0.5 accent-brand-500" />
        <span>Share my name, contact details and message with {dealerName} so they can reply about this unit. <Link href="/privacy" className="underline hover:text-zinc-200">Privacy</Link></span>
      </label>
      {state.error && <p className="text-sm text-red-400" role="alert">{state.error}</p>}
      <button disabled={pending} className="btn-primary w-full disabled:opacity-60">{pending ? "Sending…" : "Send to dealer"}</button>
      <p className="text-xs text-zinc-600">Your details go only to {dealerName}, never shown publicly.</p>
    </form>
  );
}

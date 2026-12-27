"use client";

import { useActionState } from "react";
import { submitContact, type FormState } from "@/app/feedback/actions";
import { CONTACT_TOPICS } from "@/lib/report-reasons";

export function ContactForm({ topic = "buyer" }: { topic?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(submitContact, {});
  if (state.ok) {
    return (
      <div className="rounded-sm border border-emerald-500/30 bg-emerald-500/10 p-5 text-sm text-emerald-300">
        <b>Thanks, your message is in.</b> We usually reply within one business day.
      </div>
    );
  }
  return (
    <form action={action} className="card space-y-4 p-5">
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block"><span className="label">Name</span><input name="name" required autoComplete="name" className="field" /></label>
        <label className="block"><span className="label">Email</span><input name="email" type="email" required autoComplete="email" className="field" /></label>
      </div>
      <label className="block">
        <span className="label">About</span>
        <select name="topic" className="field" defaultValue={topic}>
          {CONTACT_TOPICS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
      </label>
      <label className="block"><span className="label">Message</span><textarea name="message" required rows={5} className="field" /></label>
      {state.error && <p className="text-sm text-red-400">{state.error}</p>}
      <button disabled={pending} className="btn-primary disabled:opacity-60">{pending ? "Sending…" : "Send message"}</button>
    </form>
  );
}

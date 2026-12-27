"use client";

import { keepForm } from "@/lib/keep-form";
import { useActionState } from "react";
import { requestLogin, type LoginState } from "../actions";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(requestLogin, {});
  if (state.sent) {
    return (
      <div role="status" className="rounded-sm border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">
        <b>Check your email.</b> If {state.sent} can receive mail, a sign-in link is on its way. It works once and expires in 30 minutes.
      </div>
    );
  }
  return (
    <form action={action} onSubmit={keepForm(action)} className="space-y-3">
      <input type="hidden" name="next" value={next} />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      <label className="block"><span className="label">Email</span><input name="email" type="email" required autoComplete="email" className="field" /></label>
      {state.error && <p role="alert" className="text-sm text-red-400">{state.error}</p>}
      <button disabled={pending} className="btn-primary w-full disabled:opacity-60">{pending ? "Sending…" : "Email me a sign-in link"}</button>
      <p className="text-xs text-zinc-500">No password. We&apos;ll use your email only for sign-in links and alerts you turn on. Dealers don&apos;t see it unless you contact them.</p>
    </form>
  );
}

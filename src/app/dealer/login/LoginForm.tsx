"use client";

import { keepForm } from "@/lib/keep-form";
import { useActionState } from "react";
import { dealerLogin } from "../actions";

export function LoginForm({ next = "" }: { next?: string }) {
  const [state, action, pending] = useActionState(dealerLogin, {});
  return (
    <form action={action} onSubmit={keepForm(action)} className="card mt-6 space-y-4 p-6">
      <input type="hidden" name="next" value={next} />
      <label className="block">
        <span className="label">Email</span>
        <input name="email" type="email" required autoFocus autoComplete="username" className="field" />
      </label>
      <label className="block">
        <span className="label">Password</span>
        <input name="password" type="password" required autoComplete="current-password" className="field" />
      </label>
      {state.error && <p className="text-sm text-red-400">{state.error}</p>}
      <button disabled={pending} className="btn-primary w-full disabled:opacity-60">{pending ? "Logging in…" : "Log in"}</button>
    </form>
  );
}

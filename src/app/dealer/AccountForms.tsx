"use client";

import Link from "next/link";
import { useActionState } from "react";
import { keepForm } from "@/lib/keep-form";
import { acceptInvite, requestPasswordReset, resetPassword, type AccountState } from "./account-actions";

const MIN = 10;

function Msg({ s }: { s: AccountState }) {
  if (s.error) return <p role="alert" className="text-sm text-red-400">{s.error}</p>;
  if (s.ok) return <p role="status" className="rounded-sm border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">{s.ok}</p>;
  return null;
}

function NewPassword() {
  return (
    <>
      <label className="block">
        <span className="label">New password</span>
        <input name="password" type="password" required minLength={MIN} maxLength={200} autoComplete="new-password" className="field" />
        <span className="mt-1 block text-xs text-zinc-500">At least {MIN} characters. A short phrase is easiest to remember.</span>
      </label>
      <label className="block">
        <span className="label">Type it again</span>
        <input name="confirm" type="password" required minLength={MIN} maxLength={200} autoComplete="new-password" className="field" />
      </label>
    </>
  );
}

export function ForgotForm() {
  const [s, action, pending] = useActionState<AccountState, FormData>(requestPasswordReset, {});
  if (s.ok) return <div className="mt-6"><Msg s={s} /></div>;
  return (
    <form action={action} onSubmit={keepForm(action)} className="card mt-6 space-y-4 p-6">
      <label className="block">
        <span className="label">Email you log in with</span>
        <input name="email" type="email" required autoFocus autoComplete="username" className="field" />
      </label>
      <Msg s={s} />
      <button disabled={pending} className="btn-primary w-full disabled:opacity-60">{pending ? "Sending…" : "Email me a reset link"}</button>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const [s, action, pending] = useActionState<AccountState, FormData>(resetPassword, {});
  return (
    <form action={action} onSubmit={keepForm(action)} className="card mt-6 space-y-4 p-6">
      <input type="hidden" name="token" value={token} />
      <NewPassword />
      <Msg s={s} />
      <button disabled={pending} className="btn-primary w-full disabled:opacity-60">{pending ? "Saving…" : "Set new password"}</button>
    </form>
  );
}

export function InviteForm({ token, email }: { token: string; email: string }) {
  const [s, action, pending] = useActionState<AccountState, FormData>(acceptInvite, {});
  return (
    <form action={action} onSubmit={keepForm(action)} className="card mt-6 space-y-4 p-6">
      <input type="hidden" name="token" value={token} />
      <p className="text-sm text-zinc-400">You&apos;ll log in as <b className="text-zinc-200">{email}</b>.</p>
      <NewPassword />
      <label className="flex items-start gap-2 text-sm text-zinc-300">
        <input type="checkbox" name="agree" required className="mt-1 accent-brand-500" />
        <span>
          I&apos;ve read the <Link href="/legal/dealer-agreement" target="_blank" className="text-brand-400 underline">dealer agreement</Link>,{" "}
          <Link href="/legal/acceptable-use" target="_blank" className="text-brand-400 underline">acceptable use policy</Link> and{" "}
          <Link href="/legal/listing-rules" target="_blank" className="text-brand-400 underline">listing rules</Link>, and agree to them for my dealership.
        </span>
      </label>
      <Msg s={s} />
      <button disabled={pending} className="btn-primary w-full disabled:opacity-60">{pending ? "Setting up…" : "Set password and continue"}</button>
    </form>
  );
}

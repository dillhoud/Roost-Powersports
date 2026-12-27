"use client";

import { keepForm } from "@/lib/keep-form";
import Link from "next/link";
import { useActionState } from "react";
import { CITIES } from "@/lib/listings";
import { PROVINCES } from "@/lib/provinces";
import { ConfirmButton } from "@/components/ConfirmButton";
import { createDealer, resendInvite, resetDealerPassword, sendResetLink, updateDealer, type DealerFormState } from "../../dealer-actions";

export interface DealerValues {
  id?: string;
  slug?: string;
  name?: string;
  email?: string;
  phone?: string;
  website?: string;
  street?: string;
  city?: string;
  province?: string;
  postalCode?: string;
  nearestCity?: string;
  leadEmail?: string;
  about?: string;
  plan?: string;
  financing?: boolean;
  delivery?: boolean;
  active?: boolean;
  applicationId?: string;
}

export function DealerForm({ v }: { v: DealerValues }) {
  const editing = Boolean(v.id);
  const [state, action, pending] = useActionState<DealerFormState, FormData>(editing ? updateDealer : createDealer, {});

  if (!editing && (state.password || state.link)) return <Credentials s={state} created />;

  return (
    <form action={action} onSubmit={keepForm(action)} className="card space-y-4 p-6">
      {v.id && <input type="hidden" name="id" value={v.id} />}
      {v.applicationId && <input type="hidden" name="applicationId" value={v.applicationId} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <L label="Dealership name"><input name="name" required defaultValue={v.name} className="field" /></L>
        <L label="Login email"><input name="email" type="email" required defaultValue={v.email} className="field" /></L>
        <L label="Phone"><input name="phone" defaultValue={v.phone} className="field" /></L>
        <L label="Website"><input name="website" type="url" defaultValue={v.website} placeholder="https://" className="field" /></L>
        <L label="Street address"><input name="street" defaultValue={v.street} className="field" /></L>
        <L label="City / town"><input name="city" required defaultValue={v.city} className="field" /></L>
        <L label="Province">
          <select name="province" required defaultValue={v.province ?? ""} className="field">
            <option value="" disabled>Choose…</option>
            {PROVINCES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
          </select>
        </L>
        <L label="Postal code"><input name="postalCode" required defaultValue={v.postalCode} className="field uppercase" /></L>
        <L label="Nearest larger city" hint="For “near me” search.">
          <select name="nearestCity" required defaultValue={v.nearestCity ?? ""} className="field">
            <option value="" disabled>Choose…</option>
            {CITIES.map((c) => <option key={c.name} value={c.name}>{c.name}, {c.province}</option>)}
          </select>
        </L>
        <L label="Send leads to" hint="Blank = login email."><input name="leadEmail" type="email" defaultValue={v.leadEmail} className="field" /></L>
        <L label="Plan">
          <select name="plan" defaultValue={v.plan ?? "trial"} className="field">
            <option value="trial">Free trial</option>
            <option value="founding">Founding dealer</option>
            <option value="standard">Standard</option>
            <option value="premium">Premium</option>
          </select>
        </L>
        {editing ? (
          <L label="Public page address" hint={`/dealers/${v.slug}`}><input name="slug" defaultValue={v.slug} className="field" /></L>
        ) : (
          <div className="space-y-2 sm:col-span-2">
            <label className="flex items-start gap-2 text-sm text-zinc-300">
              <input type="checkbox" name="invite" defaultChecked className="mt-1 accent-brand-500" />
              <span><b className="text-white">Email them an invitation</b> (recommended). They choose their own password and agree to the dealer agreement. Status starts as Invited.</span>
            </label>
            <L label="Or set a password to pass on" hint="Only used if the box above is unticked. Blank = generate one. Status starts as Beta."><input name="password" autoComplete="new-password" className="field sm:max-w-sm" /></L>
          </div>
        )}
      </div>
      {editing && <L label="About"><textarea name="about" rows={3} defaultValue={v.about} className="field" /></L>}
      <div className="flex flex-wrap gap-6 text-sm text-zinc-300">
        <label className="flex items-center gap-2"><input type="checkbox" name="financing" defaultChecked={v.financing ?? true} className="accent-brand-500" /> Offers financing</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="delivery" defaultChecked={v.delivery ?? false} className="accent-brand-500" /> Delivers</label>

      </div>
      {state.error && <p className="text-sm text-red-400">{state.error}</p>}
      {state.ok && <p className="text-sm text-emerald-400">{state.ok}</p>}
      <button disabled={pending} className="btn-primary disabled:opacity-60">{editing ? "Save" : "Create dealer account"}</button>
    </form>
  );
}

export function ResetPassword({ id }: { id: string }) {
  const [state, action, pending] = useActionState<DealerFormState, FormData>(resetDealerPassword, {});
  if (state.password) return <Credentials s={state} />;
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      {state.error && <p className="mb-2 text-sm text-red-400">{state.error}</p>}
      <ConfirmButton disabled={pending} message="Make a new password? The dealer's current one stops working and they're logged out." confirmLabel="Yes, reset" className="btn-ghost disabled:opacity-60">
        Reset password
      </ConfirmButton>
    </form>
  );
}

/** One-off link actions for a dealer: resend the invitation, or email a reset link. */
export function LinkAction({ id, kind }: { id: string; kind: "invite" | "reset" }) {
  const [state, action, pending] = useActionState<DealerFormState, FormData>(kind === "invite" ? resendInvite : sendResetLink, {});
  if (state.link) return <LinkResult s={state} kind={kind} />;
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      {state.error && <p className="mb-2 text-sm text-red-400">{state.error}</p>}
      <button disabled={pending} className="btn-ghost disabled:opacity-60">{kind === "invite" ? "Resend invitation" : "Email a reset link"}</button>
    </form>
  );
}

function LinkResult({ s, kind }: { s: DealerFormState; kind: "invite" | "reset" }) {
  return (
    <div className="rounded-sm border border-emerald-500/40 bg-carbon-950 p-4 text-sm">
      <p className={s.emailed ? "text-emerald-300" : "text-amber-300"}>
        {s.emailed ? `${kind === "invite" ? "Invitation" : "Reset link"} emailed to ${s.email}.` : `Email isn't working right now, so send ${s.email} this link yourself:`}
      </p>
      <p className="mt-2 break-all font-mono text-xs text-zinc-300 select-all">{s.link}</p>
      <p className="mt-1 text-xs text-zinc-500">Works once, for {kind === "invite" ? "7 days" : "one hour"}. Don&apos;t post it anywhere public.</p>
    </div>
  );
}

function Credentials({ s, created }: { s: DealerFormState; created?: boolean }) {
  if (s.link) {
    return (
      <div className="card border-emerald-500/40 p-6">
        <h2 className="font-semibold text-white">Dealer invited</h2>
        <div className="mt-3"><LinkResult s={s} kind="invite" /></div>
        {s.dealerId && <Link href={`/admin/dealers/${s.dealerId}`} className="mt-4 inline-block text-sm font-semibold text-brand-400 hover:underline">Go to the dealer →</Link>}
      </div>
    );
  }
  return (
    <div className="card border-emerald-500/40 p-6">
      <h2 className="font-semibold text-white">{created ? "Dealer account created" : "New password set"}</h2>
      <p className="mt-1 text-sm text-zinc-400">Send these to the dealer. The password is shown only this once; they can change it under Settings.</p>
      <dl className="mt-4 grid gap-2 rounded-sm bg-carbon-950 p-4 font-mono text-sm">
        <div><dt className="inline text-zinc-500">Log in at: </dt><dd className="inline text-zinc-100">{typeof window !== "undefined" ? window.location.origin : ""}/dealer/login</dd></div>
        <div><dt className="inline text-zinc-500">Email: </dt><dd className="inline text-zinc-100">{s.email}</dd></div>
        <div><dt className="inline text-zinc-500">Password: </dt><dd className="inline select-all text-emerald-300">{s.password}</dd></div>
      </dl>
      {created && s.dealerId && (
        <Link href={`/admin/dealers/${s.dealerId}`} className="mt-4 inline-block text-sm font-semibold text-brand-400 hover:underline">Go to the dealer →</Link>
      )}
    </div>
  );
}

function L({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-zinc-600">{hint}</span>}
    </label>
  );
}

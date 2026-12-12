"use client";

import { keepForm } from "@/lib/keep-form";
import { useActionState } from "react";
import { CITIES } from "@/lib/listings";
import { PROVINCES } from "@/lib/provinces";
import { changeDealerPassword, saveDealerProfile, type SettingsState } from "../../actions";

interface Profile {
  name: string;
  phone: string;
  website: string;
  street: string;
  city: string;
  province: string;
  postalCode: string;
  nearestCity: string;
  leadEmail: string;
  about: string;
  financing: boolean;
  delivery: boolean;
}

export function SettingsForms({ d }: { d: Profile }) {
  const [p, saveProfile, savingP] = useActionState<SettingsState, FormData>(saveDealerProfile, {});
  const [w, savePassword, savingW] = useActionState<SettingsState, FormData>(changeDealerPassword, {});
  return (
    <>
      <form action={saveProfile} onSubmit={keepForm(saveProfile)} className="card space-y-4 p-6">
        <h2 className="font-semibold text-white">Dealership</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <L label="Dealership name"><input name="name" required defaultValue={d.name} className="field" /></L>
          <L label="Phone"><input name="phone" type="tel" defaultValue={d.phone} className="field" /></L>
          <L label="Website"><input name="website" type="url" defaultValue={d.website} placeholder="https://" className="field" /></L>
          <L label="Send leads to" hint="Leave blank to use your login email."><input name="leadEmail" type="email" defaultValue={d.leadEmail} className="field" /></L>
          <L label="Street address"><input name="street" defaultValue={d.street} className="field" /></L>
          <L label="City / town"><input name="city" required defaultValue={d.city} className="field" /></L>
          <L label="Province / territory">
            <select name="province" defaultValue={d.province} className="field">{PROVINCES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select>
          </L>
          <L label="Postal code"><input name="postalCode" required defaultValue={d.postalCode} className="field uppercase" /></L>
          <L label="Nearest larger city" hint="Used for “near me” distance search.">
            <select name="nearestCity" defaultValue={d.nearestCity} className="field">{CITIES.map((c) => <option key={c.name} value={c.name}>{c.name}, {c.province}</option>)}</select>
          </L>
        </div>
        <L label="About your dealership"><textarea name="about" rows={4} defaultValue={d.about} className="field" /></L>
        <div className="flex flex-wrap gap-6 text-sm text-zinc-300">
          <label className="flex items-center gap-2"><input type="checkbox" name="financing" defaultChecked={d.financing} className="accent-brand-500" /> We offer financing</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="delivery" defaultChecked={d.delivery} className="accent-brand-500" /> We deliver</label>
        </div>
        <Msg s={p} />
        <button disabled={savingP} className="btn-primary disabled:opacity-60">Save</button>
      </form>

      <form action={savePassword} className="card space-y-4 p-6">
        <h2 className="font-semibold text-white">Change password</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <L label="Current password"><input name="current" type="password" required autoComplete="current-password" className="field" /></L>
          <L label="New password"><input name="next" type="password" required minLength={10} autoComplete="new-password" className="field" /></L>
          <L label="Repeat new password"><input name="confirm" type="password" required minLength={10} autoComplete="new-password" className="field" /></L>
        </div>
        <Msg s={w} />
        <button disabled={savingW} className="btn-ghost disabled:opacity-60">Change password</button>
      </form>
    </>
  );
}

function Msg({ s }: { s: SettingsState }) {
  if (s.error) return <p className="text-sm text-red-400">{s.error}</p>;
  if (s.ok) return <p className="text-sm text-emerald-400">{s.ok}</p>;
  return null;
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

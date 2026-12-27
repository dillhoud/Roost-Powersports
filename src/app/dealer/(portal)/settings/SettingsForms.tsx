"use client";

import { keepForm } from "@/lib/keep-form";
import { useActionState } from "react";
import { CITIES } from "@/lib/listings";
import { PROVINCES } from "@/lib/provinces";
import type { WeekHours } from "@/lib/dealer-hours";
import { HoursField } from "./HoursField";
import { LogoField } from "./LogoField";
import { addLocation, changeDealerPassword, saveDealerPreferences, saveDealerProfile, type SettingsState } from "../../actions";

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
  publicEmail: string;
  logoUrl: string;
  hours: WeekHours;
  tradeIns: boolean;
  leadCc: string[];
  defaultPriceType: string;
}

export function SettingsForms({ d, dealerId, uploadsEnabled, canBusiness, canPrefs, loginEmail }: { d: Profile; dealerId: string; uploadsEnabled: boolean; canBusiness: boolean; canPrefs: boolean; loginEmail: string }) {
  const [p, saveProfile, savingP] = useActionState<SettingsState, FormData>(saveDealerProfile, {});
  const [f, savePrefs, savingF] = useActionState<SettingsState, FormData>(saveDealerPreferences, {});
  const [w, savePassword, savingW] = useActionState<SettingsState, FormData>(changeDealerPassword, {});
  return (
    <>
      {canPrefs && (
        <form action={savePrefs} onSubmit={keepForm(savePrefs)} className="card space-y-4 p-6">
          <h2 className="font-semibold text-white">Lead emails &amp; listing defaults</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <L label="Send leads to" hint={`Private. Leave blank to use ${loginEmail}.`}><input name="leadEmail" type="email" defaultValue={d.leadEmail} className="field" /></L>
            <L label="Also send every lead to" hint="Up to 5 addresses, one per line (e.g. your sales manager)."><textarea name="leadCc" rows={2} defaultValue={d.leadCc.join("\n")} className="field" /></L>
            <L label="New listings default to">
              <select name="defaultPriceType" defaultValue={d.defaultPriceType} className="field">
                <option value="negotiable">Price negotiable</option>
                <option value="fixed">No-haggle price</option>
              </select>
            </L>
          </div>
          <div>
            <span className="label">Shown on every listing unless the listing says otherwise</span>
            <div className="flex flex-wrap gap-6 text-sm text-zinc-300">
              <label className="flex items-center gap-2"><input type="checkbox" name="financing" defaultChecked={d.financing} className="accent-brand-500" /> We offer financing</label>
              <label className="flex items-center gap-2"><input type="checkbox" name="tradeIns" defaultChecked={d.tradeIns} className="accent-brand-500" /> We take trade-ins</label>
              <label className="flex items-center gap-2"><input type="checkbox" name="delivery" defaultChecked={d.delivery} className="accent-brand-500" /> We deliver</label>
            </div>
          </div>
          <Msg s={f} />
          <button disabled={savingF} className="btn-primary disabled:opacity-60">{savingF ? "Saving…" : "Save"}</button>
        </form>
      )}

      {canBusiness && (
      <form action={saveProfile} onSubmit={keepForm(saveProfile)} className="card space-y-4 p-6">
        <h2 className="font-semibold text-white">Dealership</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <L label="Dealership name"><input name="name" required defaultValue={d.name} className="field" /></L>
          <L label="Phone"><input name="phone" type="tel" defaultValue={d.phone} className="field" /></L>
          <L label="Website"><input name="website" type="url" defaultValue={d.website} placeholder="https://" className="field" /></L>
          <L label="Public email" hint="Shown to buyers on your dealer page. Leave blank to hide."><input name="publicEmail" type="email" defaultValue={d.publicEmail} className="field" /></L>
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
        <LogoField initial={d.logoUrl} dealerId={dealerId} uploadsEnabled={uploadsEnabled} />
        <L label="About your dealership" hint="What you sell, how long you've been around, what makes you different."><textarea name="about" rows={4} defaultValue={d.about} className="field" /></L>
        <HoursField initial={d.hours} />
        <Msg s={p} />
        <button disabled={savingP} className="btn-primary disabled:opacity-60">{savingP ? "Saving…" : "Save"}</button>
      </form>
      )}

      <form action={savePassword} className="card space-y-4 p-6">
        <h2 className="font-semibold text-white">Change your password</h2>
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

export function AddLocation() {
  const [s, action, pending] = useActionState<SettingsState, FormData>(addLocation, {});
  return (
    <form action={action} onSubmit={keepForm(action)} className="mt-4 space-y-3 border-t border-carbon-800 pt-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <L label="Name"><input name="name" required placeholder="e.g. Red Deer lot" className="field" /></L>
        <L label="Street"><input name="street" className="field" /></L>
        <L label="City / town"><input name="city" required className="field" /></L>
        <L label="Province"><select name="province" defaultValue="" required className="field"><option value="" disabled>Choose…</option>{PROVINCES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></L>
        <L label="Postal code"><input name="postalCode" className="field uppercase" /></L>
        <L label="Phone"><input name="phone" type="tel" className="field" /></L>
      </div>
      <Msg s={s} />
      <button disabled={pending} className="btn-ghost disabled:opacity-60">{pending ? "Adding…" : "Add location"}</button>
    </form>
  );
}

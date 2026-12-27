"use client";

import { useActionState, useState } from "react";
import { keepForm } from "@/lib/keep-form";
import { FEATURE_AREAS, SUPPORT_KINDS, type SupportKind } from "@/lib/support";
import { shrinkImage } from "@/lib/shrink-image";
import { sendSupport, type SupportState } from "../../onboarding-actions";

const MAX = 2 * 1024 * 1024;

export function SupportForm({ initial, page }: { initial: SupportKind; page: string }) {
  const [s, action, pending] = useActionState<SupportState, FormData>(sendSupport, {});
  const [kind, setKind] = useState<SupportKind>(initial);
  const [shotNote, setShotNote] = useState<string | null>(null);
  const k = SUPPORT_KINDS.find((x) => x.id === kind)!;

  // Big phone screenshots are shrunk in the browser so they fit the 2 MB limit.
  async function onShot(input: HTMLInputElement) {
    const f = input.files?.[0];
    setShotNote(null);
    if (!f) return;
    if (!/^image\/(png|jpe?g|webp)$/.test(f.type)) {
      input.value = "";
      return setShotNote("Use a PNG, JPG or WebP screenshot.");
    }
    if (f.size <= MAX) return;
    const small = await shrinkImage(f, 1800, MAX);
    if (small.size > MAX) {
      input.value = "";
      return setShotNote("That image is too large even after shrinking. Crop it and try again.");
    }
    const dt = new DataTransfer();
    dt.items.add(new File([small], f.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }));
    input.files = dt.files;
    setShotNote("Shrunk to fit. It will still be readable.");
  }

  if (s.ok) {
    return (
      <div role="status" className="card border-emerald-500/40 p-5 text-sm text-emerald-300">
        <b>Thanks, it&apos;s with the Roost team.</b> We reply by email, usually within one business day{kind === "call" ? ", to set a time for the call" : ""}. You can follow it below.
      </div>
    );
  }
  return (
    <form action={action} onSubmit={keepForm(action)} className="card space-y-4 p-5">
      <input type="hidden" name="page" value={page} />
      <fieldset>
        <legend className="label">What&apos;s this about?</legend>
        <div className="flex flex-wrap gap-2">
          {SUPPORT_KINDS.map((x) => (
            <label key={x.id} className={`chip cursor-pointer ${kind === x.id ? "border-brand-500 text-white" : ""}`}>
              <input type="radio" name="kind" value={x.id} checked={kind === x.id} onChange={() => setKind(x.id)} className="sr-only" />
              {x.label}
            </label>
          ))}
        </div>
      </fieldset>
      {kind === "call" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block"><span className="label">Phone</span><input name="phone" type="tel" required className="field" /></label>
          <label className="block"><span className="label">Best time</span><input name="preferredTime" placeholder="e.g. weekday mornings, Mountain time" className="field" /></label>
        </div>
      ) : (
        <label className="block">
          <span className="label">Which page or feature? (optional)</span>
          <input name="feature" list="feature-areas" maxLength={120} placeholder="e.g. CSV upload" className="field sm:max-w-sm" />
          <datalist id="feature-areas">{FEATURE_AREAS.map((a) => <option key={a} value={a} />)}</datalist>
        </label>
      )}
      <label className="block">
        <span className="label">Message</span>
        <textarea name="message" rows={5} required={kind !== "call"} maxLength={5000} placeholder={k.placeholder} className="field" />
      </label>
      {kind !== "call" && (
        <label className="block">
          <span className="label">Screenshot (optional)</span>
          <input name="screenshot" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => onShot(e.currentTarget)} className="field file:mr-3 file:rounded-sm file:border-0 file:bg-carbon-700 file:px-3 file:py-1 file:text-zinc-200" />
          <span className="mt-1 block text-xs text-zinc-500">Only Roost staff and your dealership&apos;s owner and managers can see it. Up to 2 MB.</span>
          {shotNote && <span className="mt-1 block text-xs text-amber-300">{shotNote}</span>}
        </label>
      )}
      {s.error && <p role="alert" className="text-sm text-red-400">{s.error}</p>}
      <button disabled={pending} className="btn-primary disabled:opacity-60">{pending ? "Sending…" : "Send to Roost"}</button>
    </form>
  );
}

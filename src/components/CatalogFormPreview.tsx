"use client";

import { useActionState } from "react";
import { previewFitment, type PreviewState } from "@/app/admin/catalog-actions";
import type { OptionsResult } from "@/lib/fitment/engine";
import { keepForm } from "@/lib/keep-form";
import { ORIGIN_LABEL, SledFitmentPicker, VERIFICATION_LABEL } from "./SledFitmentPicker";

/** Admin: the dealer's snowmobile picker running against the draft or live catalog, with "how it would be saved". */
export function CatalogFormPreview({ initial, catalog }: { initial: OptionsResult; catalog?: "draft" }) {
  const [state, action, pending] = useActionState<PreviewState, FormData>(previewFitment, {});
  const r = state.result;
  return (
    <form action={action} onSubmit={keepForm(action)} className="space-y-6">
      <input type="hidden" name="catalog" value={catalog ?? "live"} />
      <section className="card p-5">
        <SledFitmentPicker initial={initial} catalog={catalog} />
      </section>
      <section className="card p-5">
        <button disabled={pending} className="btn-primary">{pending ? "Checking…" : "Preview listing output"}</button>
        {r && (
          <div className="mt-4 space-y-3 text-sm">
            <div className="font-display text-xl font-bold uppercase italic text-white">{r.identity.title}</div>
            <div className="text-zinc-400">{[r.identity.engine, r.identity.package].filter(Boolean).join(" · ")}</div>
            <div>
              Would be saved as: <b className={r.verification === "verified" ? "text-emerald-300" : "text-amber-300"}>{VERIFICATION_LABEL[r.verification]}</b>
              {!r.ok && <span className="text-red-300"> (blocked: {r.errors.map((e) => e.message).join(" ")})</span>}
            </div>
            <table className="w-full text-left">
              <thead className="text-xs uppercase tracking-wider text-zinc-500"><tr><th className="py-1">Feature</th><th>Value</th><th>Origin</th><th>Status</th></tr></thead>
              <tbody>
                {r.equipment.map((e) => (
                  <tr key={e.feature} className="border-t border-carbon-800"><td className="py-1.5 text-zinc-400">{e.feature}</td><td>{e.value}</td><td>{ORIGIN_LABEL[e.origin]}</td><td className="text-zinc-500">{e.catalog_status}</td></tr>
                ))}
                {r.aftermarket.map((a) => (
                  <tr key={a.key} className="border-t border-carbon-800"><td className="py-1.5 text-zinc-400">{a.label}</td><td>{a.note ?? ""}</td><td>Aftermarket</td><td className="text-zinc-500">{a.catalog_status}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </form>
  );
}

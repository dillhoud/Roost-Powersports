import { redirect } from "next/navigation";
import { hasDb } from "@/lib/db";
import { DEFAULT_DISCLAIMERS, DISCLAIMER_KEYS } from "@/lib/disclaimers";
import { getDisclaimers } from "@/lib/disclaimers-server";
import { saveDisclaimers } from "../../disclaimer-actions";

export const metadata = { title: "Disclaimers" };

export default async function DisclaimersAdmin({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  if (!hasDb) redirect("/admin");
  const [d, sp] = await Promise.all([getDisclaimers(), searchParams]);
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Disclaimers</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Short notices shown on listings and in the footer. The defaults are plain-language drafts, not legal advice, and haven&apos;t been reviewed by a lawyer.
          Have a lawyer review the wording (and the legal pages) before full launch. Clear a box to go back to the default.
        </p>
      </div>
      {sp.saved && <p className="rounded-sm border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-300">Saved. The site shows the new wording now.</p>}
      <form action={saveDisclaimers} className="card space-y-5 p-6">
        {DISCLAIMER_KEYS.map((k) => (
          <label key={k.id} className="block">
            <span className="label">{k.label} <span className="font-normal normal-case text-zinc-500">· {k.where}</span></span>
            <textarea name={k.id} rows={3} maxLength={1000} defaultValue={d[k.id] === DEFAULT_DISCLAIMERS[k.id] ? "" : d[k.id]} placeholder={DEFAULT_DISCLAIMERS[k.id]} className="field" />
          </label>
        ))}
        <button className="btn-primary">Save</button>
      </form>
    </div>
  );
}

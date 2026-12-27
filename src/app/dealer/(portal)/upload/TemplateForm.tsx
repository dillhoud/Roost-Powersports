"use client";

import { useActionState } from "react";
import { keepForm } from "@/lib/keep-form";
import { FEED_FIELDS } from "@/lib/inventory-feed";
import { saveImportTemplate, type SettingsState } from "../../actions";

/** Name a template and type your system's column name next to each Roost field that differs. */
export function TemplateForm({ initial }: { initial?: { name: string; mapping: Record<string, string> } }) {
  const [s, action, pending] = useActionState<SettingsState, FormData>(saveImportTemplate, {});
  return (
    <form action={action} onSubmit={keepForm(action)} className="space-y-3">
      <label className="block sm:max-w-sm">
        <span className="label">Template name</span>
        <input name="name" required defaultValue={initial?.name} placeholder="e.g. Lightspeed export" className="field" />
      </label>
      <p className="text-xs text-zinc-500">Only fill in the columns your file names differently. Leave the rest blank.</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {FEED_FIELDS.map((f) => (
          <label key={f.key} className="block">
            <span className="label">{f.label}</span>
            <input name={`map_${f.key}`} defaultValue={initial?.mapping[f.key] ?? ""} placeholder="Your column name" title={f.hint} className="field" />
          </label>
        ))}
      </div>
      {s.error && <p role="alert" className="text-sm text-red-400">{s.error}</p>}
      {s.ok && <p role="status" className="text-sm text-emerald-300">{s.ok}</p>}
      <button disabled={pending} className="btn-ghost disabled:opacity-60">{pending ? "Saving…" : "Save template"}</button>
    </form>
  );
}

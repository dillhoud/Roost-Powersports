"use client";

import { useActionState, useMemo, useState } from "react";
import { keepForm } from "@/lib/keep-form";
import { AUDIENCES, inAudience, type Audience, type BetaRow } from "@/lib/beta-stage";
import { CHANNELS, type Channel } from "@/lib/announcements";
import { sendAnnouncement, type AnnounceState } from "../../announcement-actions";

export type PickRow = Pick<BetaRow, "id" | "hasAccess" | "listings" | "everPublished"> & { name: string; registeredAt: string | null };

export function AnnounceForm({ dealers, now }: { dealers: PickRow[]; now: string }) {
  const [s, action, pending] = useActionState<AnnounceState, FormData>(sendAnnouncement, {});
  const [key] = useState(() => crypto.randomUUID());
  const [audience, setAudience] = useState<Audience>("all");
  const [channel, setChannel] = useState<Channel>("both");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const recipients = useMemo(() => {
    const at = new Date(now);
    return dealers.filter((d) => inAudience({ ...(d as unknown as BetaRow), registeredAt: d.registeredAt ? new Date(d.registeredAt) : null }, audience, picked, at));
  }, [dealers, audience, picked, now]);
  const eligible = dealers.filter((d) => d.hasAccess);

  return (
    <form action={action} onSubmit={keepForm(action)} className="card space-y-4 p-5">
      <input type="hidden" name="key" value={key} />
      <label className="block"><span className="label">Title</span><input name="title" required minLength={4} maxLength={120} className="field" placeholder="e.g. Photo uploads from iPhone are fixed" /></label>
      <label className="block"><span className="label">Message</span><textarea name="body" required minLength={10} maxLength={4000} rows={5} className="field" /></label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block"><span className="label">Link (optional)</span><input name="link" className="field" placeholder="/dealer/upload or https://…" /></label>
        <label className="block"><span className="label">Show the banner for (days)</span><input name="showDays" type="number" min={1} max={60} defaultValue={14} className="field" /></label>
      </div>
      <fieldset>
        <legend className="label">Send to</legend>
        <div className="flex flex-wrap gap-2">
          {AUDIENCES.map((a) => (
            <label key={a.id} title={a.explain} className={`chip cursor-pointer ${audience === a.id ? "border-brand-500 text-white" : ""}`}>
              <input type="radio" name="audience" value={a.id} checked={audience === a.id} onChange={() => setAudience(a.id)} className="sr-only" />
              {a.label}
            </label>
          ))}
        </div>
        <p className="mt-1 text-xs text-zinc-500">{AUDIENCES.find((a) => a.id === audience)?.explain}. Only dealerships that can log in are included.</p>
        {audience === "selected" && (
          <div className="mt-2 grid max-h-60 gap-1 overflow-y-auto rounded-sm border border-carbon-700 p-2 text-sm sm:grid-cols-2">
            {eligible.length === 0 && <span className="text-zinc-500">No dealers have access yet.</span>}
            {eligible.map((d) => (
              <label key={d.id} className="flex items-center gap-2 text-zinc-300">
                <input type="checkbox" name="dealer" value={d.id} checked={picked.has(d.id)} onChange={(e) => setPicked((p) => { const n = new Set(p); if (e.target.checked) n.add(d.id); else n.delete(d.id); return n; })} />
                {d.name}
              </label>
            ))}
          </div>
        )}
      </fieldset>
      <fieldset>
        <legend className="label">How</legend>
        <div className="flex flex-wrap gap-2">
          {CHANNELS.map((c) => (
            <label key={c.id} className={`chip cursor-pointer ${channel === c.id ? "border-brand-500 text-white" : ""}`}>
              <input type="radio" name="channel" value={c.id} checked={channel === c.id} onChange={() => setChannel(c.id)} className="sr-only" />
              {c.label}
            </label>
          ))}
        </div>
        <p className="mt-1 text-xs text-zinc-500">Email goes to each dealership&apos;s login email. The banner shows to everyone at the dealership until they close it.</p>
      </fieldset>
      <div role="status" className="rounded-sm border border-carbon-700 p-3 text-sm">
        <b className="text-white">Reaches {recipients.length} dealership{recipients.length === 1 ? "" : "s"}</b>
        {recipients.length > 0 && <span className="text-zinc-400">: {recipients.slice(0, 12).map((d) => d.name).join(", ")}{recipients.length > 12 ? ` and ${recipients.length - 12} more` : ""}</span>}
      </div>
      {channel !== "app" && (
        <label className="flex items-center gap-2 text-sm text-zinc-300"><input type="checkbox" name="confirm" required /> I&apos;ve checked it. Email {recipients.length} dealership{recipients.length === 1 ? "" : "s"} now.</label>
      )}
      {s.error && <p role="alert" className="text-sm text-red-400">{s.error}</p>}
      <button disabled={pending || recipients.length === 0} className="btn-primary disabled:opacity-60">{pending ? "Sending…" : "Send announcement"}</button>
    </form>
  );
}

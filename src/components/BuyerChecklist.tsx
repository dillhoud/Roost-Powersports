"use client";

import { useEffect, useState } from "react";

export type CheckItem = { id: string; text: string; tag?: string; href?: string };

/** A tick-off checklist for the showroom floor. Ticks are kept on this device only. */
export function BuyerChecklist({ storageKey, groups, disclaimer }: { storageKey: string; groups: { title: string; items: CheckItem[] }[]; disclaimer: string }) {
  const [done, setDone] = useState<Record<string, boolean>>({});
  useEffect(() => {
    try {
      // Restoring ticks saved in this browser after the first render (localStorage isn't available on the server).
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDone(JSON.parse(localStorage.getItem(`roost_check_${storageKey}`) ?? "{}"));
    } catch {}
  }, [storageKey]);
  const toggle = (id: string) => {
    const next = { ...done, [id]: !done[id] };
    setDone(next);
    try {
      localStorage.setItem(`roost_check_${storageKey}`, JSON.stringify(next));
    } catch {}
  };
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  const ticked = groups.reduce((n, g) => n + g.items.filter((i) => done[i.id]).length, 0);
  return (
    <div>
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="text-zinc-400"><b className="text-white">{ticked}</b> of {total} checked</span>
        {ticked > 0 && <button type="button" onClick={() => { setDone({}); try { localStorage.removeItem(`roost_check_${storageKey}`); } catch {} }} className="text-xs text-zinc-500 underline hover:text-zinc-300">Clear ticks</button>}
      </div>
      {groups.filter((g) => g.items.length).map((g) => (
        <section key={g.title} className="mt-4">
          <h3 className="eyebrow text-zinc-500">{g.title}</h3>
          <ul className="mt-2 divide-y divide-carbon-800 rounded-sm border border-carbon-800">
            {g.items.map((i) => (
              <li key={i.id}>
                <label className="flex cursor-pointer items-start gap-3 p-3 text-sm hover:bg-carbon-850">
                  <input type="checkbox" checked={!!done[i.id]} onChange={() => toggle(i.id)} className="mt-0.5 size-5 shrink-0 accent-brand-500" />
                  <span className={done[i.id] ? "text-zinc-500 line-through" : "text-zinc-200"}>
                    {i.tag && <span className="mr-1.5 rounded-sm bg-carbon-800 px-1.5 py-0.5 text-[10px] font-bold uppercase text-zinc-400">{i.tag}</span>}
                    {i.text}
                    {i.href && <> <a href={i.href} target="_blank" rel="noopener noreferrer nofollow" className="text-brand-400 hover:underline" onClick={(e) => e.stopPropagation()}>Source ↗</a></>}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="mt-4 rounded-sm border border-amber-500/20 bg-amber-500/5 p-3 text-xs text-amber-200/80">{disclaimer}</p>
    </div>
  );
}

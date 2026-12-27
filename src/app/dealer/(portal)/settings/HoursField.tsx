"use client";

import { useState } from "react";
import { DAYS, type WeekHours } from "@/lib/dealer-hours";

/** Opening hours, one row per day. Blank everywhere = hours not shown. */
export function HoursField({ initial }: { initial: WeekHours }) {
  const set = initial.length === 7;
  const [closed, setClosed] = useState<boolean[]>(DAYS.map((_, i) => set && initial[i] === null));
  const [rows, setRows] = useState(DAYS.map((_, i) => ({ open: initial[i]?.open ?? "", close: initial[i]?.close ?? "" })));

  // Copy Monday's hours to the other weekdays.
  function copyWeekdays() {
    setRows((r) => r.map((x, i) => (i > 0 && i < 5 ? { ...r[0] } : x)));
    setClosed((c) => c.map((x, i) => (i > 0 && i < 5 ? c[0] : x)));
  }

  return (
    <fieldset>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <legend className="label">Business hours</legend>
        <button type="button" onClick={copyWeekdays} className="text-xs font-semibold text-brand-400 hover:underline">Copy Monday to Tue–Fri</button>
      </div>
      <div className="mt-1 divide-y divide-carbon-800 rounded-sm border border-carbon-800">
        {DAYS.map((day, i) => (
          <div key={day} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 px-3 py-2.5 sm:grid-cols-[7rem_1fr_auto]">
            <span className="text-sm font-semibold text-zinc-200">{day}</span>
            <div className={`col-span-2 row-start-2 flex min-w-0 items-center gap-2 sm:col-span-1 sm:col-start-2 sm:row-start-1 ${closed[i] ? "opacity-40" : ""}`}>
              <input type="time" name={`open-${i}`} aria-label={`${day} opening time`} disabled={closed[i]} value={rows[i].open} onChange={(e) => setRows((r) => r.map((x, j) => (j === i ? { ...x, open: e.target.value } : x)))} className="field min-w-0 flex-1 !py-1.5" />
              <span className="text-zinc-500">–</span>
              <input type="time" name={`close-${i}`} aria-label={`${day} closing time`} disabled={closed[i]} value={rows[i].close} onChange={(e) => setRows((r) => r.map((x, j) => (j === i ? { ...x, close: e.target.value } : x)))} className="field min-w-0 flex-1 !py-1.5" />
            </div>
            <label className="col-start-2 row-start-1 flex items-center gap-2 text-sm text-zinc-400 sm:col-start-3">
              <input type="checkbox" name={`closed-${i}`} checked={closed[i]} onChange={(e) => setClosed((c) => c.map((x, j) => (j === i ? e.target.checked : x)))} className="accent-brand-500" /> Closed
            </label>
          </div>
        ))}
      </div>
      <span className="mt-1 block text-xs text-zinc-600">Leave every day blank to hide hours on your dealer page.</span>
    </fieldset>
  );
}

/** Dealer opening hours: seven entries, Monday first; null = closed that day. */
export type DayHours = { open: string; close: string } | null;
export type WeekHours = DayHours[];

export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Reads stored hours. Anything malformed means "not set" (an empty list), never a crash. */
export function parseHours(raw: unknown): WeekHours {
  if (!Array.isArray(raw) || raw.length !== 7) return [];
  const out: WeekHours = [];
  for (const d of raw) {
    if (d === null) out.push(null);
    else if (d && typeof d === "object" && TIME.test((d as { open?: string }).open ?? "") && TIME.test((d as { close?: string }).close ?? "")) {
      out.push({ open: (d as { open: string }).open, close: (d as { close: string }).close });
    } else return [];
  }
  return out;
}

/**
 * Reads the hours section of the settings form (fields `open-0`, `close-0`, `closed-0` … for each
 * day). Returns the hours, [] if every day was left blank, or an error message.
 */
export function hoursFromForm(get: (k: string) => string | null): { hours: WeekHours } | { error: string } {
  const week: WeekHours = [];
  let anySet = false;
  for (let i = 0; i < 7; i++) {
    const open = (get(`open-${i}`) ?? "").trim();
    const close = (get(`close-${i}`) ?? "").trim();
    if (get(`closed-${i}`) === "on") {
      week.push(null);
      anySet = true;
      continue;
    }
    if (!open && !close) {
      week.push(null);
      continue;
    }
    if (!TIME.test(open) || !TIME.test(close)) return { error: `Enter both an opening and closing time for ${DAYS[i]}, or tick Closed.` };
    if (close <= open) return { error: `${DAYS[i]}: closing time must be after opening time.` };
    week.push({ open, close });
    anySet = true;
  }
  return { hours: anySet ? week : [] };
}

/** "09:00" → "9 am", "17:30" → "5:30 pm" */
export function formatTime(t: string) {
  const [h, m] = t.split(":").map(Number);
  const suffix = h < 12 ? "am" : "pm";
  const h12 = h % 12 || 12;
  return m ? `${h12}:${String(m).padStart(2, "0")} ${suffix}` : `${h12} ${suffix}`;
}

/** Groups days with the same hours: [{ label: "Monday – Friday", hours: "9 am – 6 pm" }, …] */
export function hoursSummary(week: WeekHours): { label: string; hours: string }[] {
  if (week.length !== 7) return [];
  const text = (d: DayHours) => (d ? `${formatTime(d.open)} – ${formatTime(d.close)}` : "Closed");
  const rows: { from: number; to: number; hours: string }[] = [];
  week.forEach((d, i) => {
    const h = text(d);
    const last = rows[rows.length - 1];
    if (last && last.hours === h && last.to === i - 1) last.to = i;
    else rows.push({ from: i, to: i, hours: h });
  });
  return rows.map((r) => ({ label: r.from === r.to ? DAYS[r.from] : `${DAYS[r.from]} – ${DAYS[r.to]}`, hours: r.hours }));
}

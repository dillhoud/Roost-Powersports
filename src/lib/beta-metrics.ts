/** Small pure helpers for the admin beta dashboard (tested). */

export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** "3.5 h", "2 d", "25 min" */
export function humanDuration(ms: number | null): string {
  if (ms === null) return "–";
  const min = ms / 60_000;
  if (min < 90) return `${Math.max(1, Math.round(min))} min`;
  const h = min / 60;
  if (h < 48) return `${Math.round(h * 10) / 10} h`;
  return `${Math.round((h / 24) * 10) / 10} d`;
}

export const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : "–");

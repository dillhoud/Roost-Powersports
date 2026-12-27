/** Date ranges for dealer and admin analytics. */
export const RANGES = [
  { id: "7", label: "Last 7 days", days: 7 },
  { id: "30", label: "Last 30 days", days: 30 },
  { id: "90", label: "Last 90 days", days: 90 },
  { id: "all", label: "All time", days: null },
] as const;
export type RangeId = (typeof RANGES)[number]["id"];
export type Range = (typeof RANGES)[number];

export function parseRange(v: string | string[] | undefined): Range {
  const s = Array.isArray(v) ? v[0] : v;
  return RANGES.find((r) => r.id === s) ?? RANGES[1];
}

/** Start of the range (null = all time). */
export const rangeStart = (r: Range, now = new Date()) => (r.days === null ? null : new Date(now.getTime() - r.days * 86_400_000));

/** Average response time is only shown once this many answered leads exist in the range. */
export const MIN_RESPONSES = 5;

/** Mean hours from enquiry to first response, or null without enough answered leads. */
export function averageResponseHours(leads: { createdAt: Date; respondedAt: Date | null }[]): { hours: number; count: number } | null {
  const answered = leads.filter((l) => l.respondedAt && l.respondedAt >= l.createdAt);
  if (answered.length < MIN_RESPONSES) return null;
  const total = answered.reduce((s, l) => s + (l.respondedAt!.getTime() - l.createdAt.getTime()), 0);
  return { hours: Math.round((total / answered.length / 3_600_000) * 10) / 10, count: answered.length };
}

export function formatHours(h: number) {
  if (h < 1) return `${Math.max(1, Math.round(h * 60))} min`;
  if (h < 48) return `${Math.round(h * 10) / 10} h`;
  return `${Math.round(h / 24)} days`;
}

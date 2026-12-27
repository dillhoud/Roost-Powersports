import Link from "next/link";
import type { FeaturedPlacement } from "@prisma/client";
import { FEATURE_METRICS, placementStats } from "@/lib/featured-stats";
import { PLACEMENTS, placementState } from "@/lib/featured-rules";
import { num, shortDate } from "@/lib/format";

type Row = FeaturedPlacement & { listing: { id: string; year: number; make: string; model: string; trim: string; status: string; hidden: boolean }; dealer?: { name: string } };
const day = (d: Date) => shortDate(d.toISOString().slice(0, 10));
const STATE_LABEL = { scheduled: ["Scheduled", "text-sky-300"], live: ["Live", "text-emerald-400"], ended: ["Ended", "text-zinc-500"], not_for_sale: ["Paused: unit not for sale", "text-amber-300"] } as const;

/**
 * How each placement did: counts while it ran next to the same number of days just before.
 * `href` builds the link for a listing (admin vs dealer portal). `actions` adds admin controls.
 */
export async function FeaturedPerformance({ rows, href, actions, showDealer }: { rows: Row[]; href: (id: string) => string; actions?: (p: Row) => React.ReactNode; showDealer?: boolean }) {
  const now = new Date();
  const stats = await Promise.all(rows.map((p) => placementStats(p, now)));
  return (
    <div className="space-y-3">
      {rows.map((p, i) => {
        const s = stats[i];
        const state = placementState(p, p.listing, now);
        const [label, tone] = STATE_LABEL[state];
        return (
          <article key={p.id} className="card p-4 text-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <Link href={href(p.listing.id)} className="font-semibold text-white hover:text-brand-400">{p.listing.year} {p.listing.make} {p.listing.model} {p.listing.trim}</Link>
                <div className="text-xs text-zinc-500">
                  {showDealer && p.dealer ? `${p.dealer.name} · ` : ""}{PLACEMENTS.find((x) => x.id === p.placement)?.label ?? p.placement} · {day(p.startsAt)} → {p.endedAt ? `${day(p.endedAt)} (ended early${p.endedReason ? `: ${p.endedReason}` : ""})` : p.endsAt ? day(p.endsAt) : "no end date"}
                </div>
              </div>
              <span className={`text-xs font-bold uppercase tracking-wider ${tone}`}>{label}</span>
            </div>
            {s ? (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[520px] text-xs">
                  <thead>
                    <tr className="text-left text-zinc-500">
                      <th className="py-1 pr-3 font-semibold" />
                      {FEATURE_METRICS.map(([k, l]) => <th key={k} className="py-1 pr-3 text-right font-semibold">{l}</th>)}
                    </tr>
                  </thead>
                  <tbody className="tabular-nums">
                    <tr className="border-t border-carbon-800">
                      <td className="py-1.5 pr-3 text-zinc-300">While featured ({s.days} day{s.days === 1 ? "" : "s"})</td>
                      {FEATURE_METRICS.map(([k]) => <td key={k} className="py-1.5 pr-3 text-right font-semibold text-white">{num(s.during[k])}</td>)}
                    </tr>
                    <tr className="border-t border-carbon-800">
                      <td className="py-1.5 pr-3 text-zinc-500">{s.days} days before</td>
                      {FEATURE_METRICS.map(([k]) => <td key={k} className="py-1.5 pr-3 text-right text-zinc-500">{k === "impressions" ? "—" : num(s.before[k])}</td>)}
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-2 text-xs text-zinc-500">Starts {day(p.startsAt)}. Numbers appear once it&apos;s running.</p>
            )}
            {actions?.(p)}
          </article>
        );
      })}
      {rows.length > 0 && (
        <p className="text-xs text-zinc-600">
          Impressions count each time the featured card was at least half on screen, once per visit. The other numbers are all activity on the unit in that
          period, so other things (price changes, season, other marketing) affect them too. A comparison, not a promise of results.
        </p>
      )}
    </div>
  );
}

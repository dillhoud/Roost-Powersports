import { cad } from "@/lib/format";
import { HOW_CALCULATED, MIN_COMPARABLES, type MarketPosition } from "@/lib/price-intel";
import { DealBadge } from "./DealBadge";

/** "How this is calculated", shown wherever a market position (or its absence) is. */
export function HowCalculated({ className = "" }: { className?: string }) {
  return (
    <details className={`text-xs text-zinc-500 ${className}`}>
      <summary className="cursor-pointer font-semibold text-zinc-400 hover:text-zinc-200">How this is calculated</summary>
      <ul className="mt-2 list-disc space-y-1 pl-4">{HOW_CALCULATED.map((t) => <li key={t}>{t}</li>)}</ul>
    </details>
  );
}

/** Where a listing's price sits among comparable asking prices, or an honest "not enough data". */
export function MarketPanel({ price, market, compact = false }: { price: number; market?: MarketPosition; compact?: boolean }) {
  if (!market || market.status === "insufficient" || price <= 0) {
    return (
      <div className="mt-4 rounded-sm border border-carbon-800 bg-carbon-950/40 p-3">
        <div className="text-sm font-semibold text-zinc-300">Not enough comparable listings yet</div>
        {!compact && (
          <p className="mt-1 text-xs text-zinc-500">
            We show a market position once there are at least {MIN_COMPARABLES} similar listings to compare with
            {market && market.count > 0 ? ` (there are ${market.count} so far)` : ""}. We don&apos;t estimate values.
          </p>
        )}
        <HowCalculated className="mt-2" />
      </div>
    );
  }
  const { median, low, high, count, diff, pct, deal } = market;
  // Position of the price on a bar from 25% below to 25% above the median.
  const at = (v: number) => Math.max(0, Math.min(100, ((v / median - 0.75) / 0.5) * 100));
  return (
    <div className="mt-4">
      <DealBadge deal={deal} size={compact ? "sm" : "lg"} />
      <p className="mt-3 text-sm text-zinc-400">
        {pct === 0 ? <>Right at</> : <><b className={diff > 0 ? "text-emerald-300" : "text-amber-300"}>{cad(Math.abs(diff))} ({pct}%) {diff > 0 ? "below" : "above"}</b></>} the median asking price of{" "}
        <b className="text-zinc-200">{cad(median)}</b> across {count} comparable listings.
      </p>
      {!compact && (
        <div className="mt-4" aria-hidden>
          <div className="relative h-2.5 rounded-full bg-carbon-800">
            <div className="absolute inset-y-0 rounded-full bg-sky-500/30" style={{ left: `${at(low)}%`, right: `${100 - at(high)}%` }} />
            <div className="absolute -top-1.5 h-5.5 w-1.5 -translate-x-1/2 rounded bg-white ring-2 ring-carbon-900" style={{ left: `${at(price)}%` }} />
          </div>
          <div className="mt-1.5 flex justify-between text-[11px] text-zinc-500">
            <span>Lower</span><span>Middle half: {cad(low)}–{cad(high)}</span><span>Higher</span>
          </div>
        </div>
      )}
      <HowCalculated className="mt-3" />
    </div>
  );
}

export type HistoryPoint = { when: string; price: number };

/** Listed price, each change, and the current price. */
export function PriceHistory({ points, current }: { points: HistoryPoint[]; current: number }) {
  const rows = points.length ? points : [{ when: "", price: current }];
  const first = rows[0].price;
  const change = current - first;
  return (
    <div>
      <ul className="space-y-1 text-sm">
        {rows.map((p, i) => {
          const d = i === 0 ? 0 : p.price - rows[i - 1].price;
          return (
            <li key={i} className="flex justify-between gap-3">
              <span className="text-zinc-500">
                {i === 0 ? "Listed" : d < 0 ? `Reduced ${cad(-d)}` : `Raised ${cad(d)}`}
                {p.when && <span className="text-zinc-600"> · {p.when}</span>}
              </span>
              <span className="font-semibold tabular-nums">{cad(p.price)}</span>
            </li>
          );
        })}
        <li className="flex justify-between gap-3 border-t border-carbon-800 pt-1">
          <span className="text-zinc-400">Current price</span>
          <span className="font-bold tabular-nums text-white">{cad(current)}</span>
        </li>
      </ul>
      {change !== 0 && (
        <p className={`mt-2 text-sm font-semibold ${change < 0 ? "text-emerald-400" : "text-amber-300"}`}>
          {cad(Math.abs(change))} ({Math.round((Math.abs(change) / first) * 100)}%) {change < 0 ? "less" : "more"} than first listed
        </p>
      )}
    </div>
  );
}

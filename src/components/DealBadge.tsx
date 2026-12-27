import clsx from "clsx";
import { DEAL_RATINGS, type DealRating } from "@/lib/listings";

const STYLE: Record<DealRating, string> = {
  great: "bg-emerald-600 text-white",
  good: "bg-emerald-500/15 text-emerald-300",
  fair: "bg-sky-500/15 text-sky-300",
  high: "bg-amber-500/15 text-amber-300",
  overpriced: "bg-red-500/15 text-red-300",
};

const ICON: Record<DealRating, string> = { great: "▲▲", good: "▲", fair: "●", high: "▼", overpriced: "▼▼" };

export function DealBadge({ deal, size = "sm" }: { deal: DealRating; size?: "sm" | "lg" }) {
  const label = DEAL_RATINGS.find((d) => d.id === deal)!.label;
  return (
    <span className={clsx("inline-flex items-center gap-1.5 rounded-sm font-bold", STYLE[deal], size === "lg" ? "px-3 py-1.5 text-base" : "px-2 py-0.5 text-xs")}>
      <span className="text-[0.7em]">{ICON[deal]}</span>
      {label}
    </span>
  );
}

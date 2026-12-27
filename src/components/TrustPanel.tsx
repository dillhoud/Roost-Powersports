import { trustIndicators } from "@/lib/trust";
import type { Listing } from "@/lib/listings";

/** Listing trust indicators with an explanation of what each one means (and doesn't). */
export function TrustPanel({ l }: { l: Listing }) {
  const items = trustIndicators(l);
  return (
    <div className="card p-5 text-sm">
      <h2 className="font-bold">About this listing</h2>
      <ul className="mt-3 space-y-1.5">
        {items.map((i) => (
          <li key={i.id} className="flex items-center gap-2">
            <span aria-hidden className={`flex size-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${i.ok ? "bg-emerald-500/20 text-emerald-300" : "bg-carbon-800 text-zinc-500"}`}>{i.ok ? "✓" : "–"}</span>
            <span className={i.ok ? "text-zinc-200" : "text-zinc-500"}>{i.label}</span>
          </li>
        ))}
      </ul>
      <details className="mt-3 text-xs text-zinc-500">
        <summary className="cursor-pointer font-semibold text-zinc-400 hover:text-zinc-200">What these mean</summary>
        <dl className="mt-2 space-y-2">
          {items.map((i) => (
            <div key={i.id}><dt className="font-semibold text-zinc-300">{i.name}</dt><dd>{i.explain}</dd></div>
          ))}
        </dl>
        <p className="mt-3 text-zinc-400">Roost doesn&apos;t inspect vehicles. Have the unit inspected and check open recalls by VIN before you buy.</p>
      </details>
    </div>
  );
}

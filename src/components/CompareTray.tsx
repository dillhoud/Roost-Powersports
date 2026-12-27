"use client";

import { track } from "./Track";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo, useSyncExternalStore } from "react";

/**
 * "Pick models to compare": a toggle on model cards plus a tray at the bottom
 * of the screen. The picks are remembered in this browser only.
 */

const EVENT = "roost:compare";

/** Models (research) and listings (units for sale) are compared separately. */
const KINDS = {
  model: { key: "roost.compare", max: 3, param: "m", noun: "models" },
  listing: { key: "roost.compareListings", max: 4, param: "l", noun: "listings" },
} as const;
export type CompareKind = keyof typeof KINDS;

type Pick = { slug: string; name: string };

function read(kind: CompareKind): string {
  try {
    return localStorage.getItem(KINDS[kind].key) ?? "[]";
  } catch {
    return "[]";
  }
}

function write(kind: CompareKind, picks: Pick[]) {
  try {
    localStorage.setItem(KINDS[kind].key, JSON.stringify(picks));
  } catch {
    // Storage blocked (private window etc.): picks just won't persist.
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

function parse(raw: string, max: number): Pick[] {
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((p) => p && typeof p.slug === "string" && typeof p.name === "string").slice(0, max) : [];
  } catch {
    return [];
  }
}

function usePicks(kind: CompareKind) {
  const raw = useSyncExternalStore(subscribe, () => read(kind), () => "[]");
  return useMemo(() => parse(raw, KINDS[kind].max), [raw, kind]);
}

const hrefFor = (kind: CompareKind, picks: Pick[]) => `/compare?${picks.map((p) => `${KINDS[kind].param}=${encodeURIComponent(p.slug)}`).join("&")}`;

/** Tick-box style button for a model. Without JavaScript it's a plain link to compare that model. */
export function CompareToggle({ slug, name, className = "", kind = "model" }: { slug: string; name: string; className?: string; kind?: CompareKind }) {
  const picks = usePicks(kind);
  const MAX = KINDS[kind].max;
  const on = picks.some((p) => p.slug === slug);
  const full = !on && picks.length >= MAX;
  return (
    <a
      href={`/compare?${KINDS[kind].param}=${encodeURIComponent(slug)}`}
      role="checkbox"
      aria-checked={on}
      aria-disabled={full || undefined}
      title={full ? `You can compare up to ${MAX} ${KINDS[kind].noun}` : undefined}
      onClick={(e) => {
        e.preventDefault();
        if (on) write(kind, picks.filter((p) => p.slug !== slug));
        else if (!full) {
          write(kind, [...picks, { slug, name }]);
          if (kind === "listing") track("compare_add", { listingId: slug });
        }
      }}
      className={`inline-flex cursor-pointer select-none items-center gap-2 text-xs font-semibold ${full ? "cursor-not-allowed text-zinc-600" : on ? "text-emerald-300" : "text-zinc-300 hover:text-white"} ${className}`}
    >
      <span
        aria-hidden
        className={`flex h-4 w-4 items-center justify-center rounded-sm border text-[10px] ${on ? "border-emerald-400 bg-emerald-500 text-carbon-950" : "border-carbon-600"}`}
      >
        {on ? "✓" : ""}
      </span>
      {on ? "Added to compare" : full ? "Compare is full" : "Compare"}
    </a>
  );
}

/** Bar fixed to the bottom of the screen once something is picked. */
export function CompareTray() {
  const listings = usePicks("listing");
  const models = usePicks("model");
  const pathname = usePathname();
  // Units for sale take the tray when both have picks; the other set is kept for later.
  const kind: CompareKind = listings.length ? "listing" : "model";
  const picks = kind === "listing" ? listings : models;
  const MAX = KINDS[kind].max;
  if (!picks.length || pathname.startsWith("/compare") || pathname.startsWith("/admin") || pathname.startsWith("/dealer")) return null;
  const ready = picks.length >= 2;

  return (
    <>
      {/* Keeps the footer from hiding behind the bar. */}
      <div aria-hidden className="h-32 sm:h-20" />
      <div role="region" aria-label={`${KINDS[kind].noun} to compare`} className="fixed inset-x-0 bottom-0 z-50 border-t border-carbon-700 bg-carbon-900/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-4">
          <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="eyebrow shrink-0 text-zinc-500">Compare {KINDS[kind].noun} {picks.length}/{MAX}</span>
          <ul className="flex min-w-0 flex-1 gap-2 overflow-x-auto">
            {picks.map((p) => (
              <li key={p.slug} className="chip shrink-0 gap-2 whitespace-nowrap py-1 text-zinc-200">
                {p.name}
                <button
                  type="button"
                  aria-label={`Remove ${p.name}`}
                  onClick={() => write(kind, picks.filter((x) => x.slug !== p.slug))}
                  className="text-zinc-500 hover:text-white"
                >
                  ✕
                </button>
              </li>
            ))}
            {!ready && <li className="shrink-0 self-center whitespace-nowrap text-xs text-zinc-500">Pick at least one more</li>}
          </ul>
          </div>
          <div className="flex items-center justify-end gap-4">
            <button type="button" onClick={() => write(kind, [])} className="text-xs font-semibold text-zinc-500 hover:text-white">Clear</button>
            {ready ? (
              <Link href={hrefFor(kind, picks)} className="btn-primary">Compare now</Link>
            ) : (
              <span className="btn-primary cursor-not-allowed opacity-40" aria-disabled>Compare now</span>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

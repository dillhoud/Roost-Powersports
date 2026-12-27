"use client";

import { useEffect } from "react";
import { track } from "./Track";

/**
 * Counts a search each time the results change, which filters were newly added since the
 * buyer's last search in this tab, and searches that found nothing.
 */
export function SearchTracker({ filters, results, category, q, makes = [], models = [] }: { filters: string[]; results: number; category?: string; q?: string; makes?: string[]; models?: string[] }) {
  useEffect(() => {
    // Makes and catalog models searched for feed the "most-searched" lists dealers see (no personal data).
    const props = { filters, results, ...(category ? { category } : {}), ...(q ? { q: q.slice(0, 60) } : {}), ...(makes.length ? { makes: makes.slice(0, 5) } : {}), ...(models.length ? { models: models.slice(0, 5) } : {}) };
    track("search", { props });
    let before: string[] = [];
    try {
      before = JSON.parse(sessionStorage.getItem("roost_f") ?? "[]");
      sessionStorage.setItem("roost_f", JSON.stringify(filters));
    } catch {}
    const added = filters.filter((k) => !before.includes(k));
    if (added.length) track("filter_use", { props: { added, filters } });
    if (results === 0) track("no_results", { props });
    // One run per search: the parent remounts this with a new key when the URL changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

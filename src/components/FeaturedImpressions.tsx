"use client";

import { useEffect, useRef } from "react";
import { track } from "./Track";

/**
 * Counts one impression per featured unit per placement per browser tab, when at least half of
 * the card has been on screen. Wraps the featured cards it measures.
 */
export function FeaturedImpressions({ placement, children, className }: { placement: "home" | "category" | "showroom"; children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    const seen = (id: string) => {
      const key = `roost_fi_${placement}_${id}`;
      try {
        if (sessionStorage.getItem(key)) return true;
        sessionStorage.setItem(key, "1");
      } catch {
        /* private mode: count anyway */
      }
      return false;
    };
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const id = (e.target as HTMLElement).dataset.featuredId;
          if (!e.isIntersecting || !id) continue;
          io.unobserve(e.target);
          if (!seen(id)) track("featured_impression", { listingId: id, props: { placement } });
        }
      },
      { threshold: 0.5 },
    );
    root.querySelectorAll<HTMLElement>("[data-featured-id]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [placement]);
  return <div ref={ref} className={className}>{children}</div>;
}

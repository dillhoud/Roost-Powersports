"use client";

import { useEffect } from "react";
import type { EventName } from "@/lib/analytics-events";

type Props = Record<string, string | number | boolean | string[]>;

/** One random id per browser tab, so counts can tell repeat views apart. Not a cookie; not shared. */
function session() {
  try {
    let s = sessionStorage.getItem("roost_s");
    if (!s) sessionStorage.setItem("roost_s", (s = Math.random().toString(36).slice(2, 12)));
    return s;
  } catch {
    return "";
  }
}

/** Sends a usage event in the background. Safe to call anywhere in the browser. */
export function track(name: EventName, data: { listingId?: string; dealerId?: string; props?: Props } = {}) {
  try {
    const body = JSON.stringify({ name, path: location.pathname, session: session(), ...data });
    if (!navigator.sendBeacon?.("/api/events", new Blob([body], { type: "application/json" }))) {
      fetch("/api/events", { method: "POST", body, keepalive: true }).catch(() => {});
    }
  } catch {
    /* counting never breaks the page */
  }
}

/** Fires an event once when it renders (e.g. a listing or showroom view). `id` changes fire it again. */
export function TrackView({ name, id, listingId, dealerId, props }: { name: EventName; id: string; listingId?: string; dealerId?: string; props?: Props }) {
  useEffect(() => {
    track(name, { listingId, dealerId, props });
    // Only `id` decides when this is a new view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  return null;
}

/**
 * Counts phone and email clicks anywhere on the site. Links can carry data-listing and
 * data-dealer to say which listing or dealer the click was for.
 */
export function TrackClicks() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest?.("a[href^='tel:'], a[href^='mailto:']") as HTMLAnchorElement | null;
      // Only buyer-facing pages: a dealer emailing a lead from the portal isn't a buyer contact.
      if (!a || a.closest("[data-no-track]") || /^\/(dealer|admin)(\/|$)/.test(location.pathname)) return;
      track(a.href.startsWith("tel:") ? "phone_click" : "email_click", { listingId: a.dataset.listing, dealerId: a.dataset.dealer });
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  return null;
}

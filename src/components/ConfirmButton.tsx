"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Submit button for something destructive. The first tap asks on the page itself ("Are you
 * sure?" with Yes / Cancel). It doesn't use the browser's confirm() popup, which some phone
 * and in-app browsers silently block, leaving the button doing nothing.
 */
export function ConfirmButton({ message, children, className, confirmLabel = "Yes, do it", disabled }: { message: string; children: React.ReactNode; className?: string; confirmLabel?: string; disabled?: boolean }) {
  const [asking, setAsking] = useState(false);
  const yes = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (asking) yes.current?.focus();
  }, [asking]);
  if (!asking) {
    return (
      <button type="button" disabled={disabled} className={className} onClick={() => setAsking(true)}>
        {children}
      </button>
    );
  }
  return (
    <span role="alertdialog" aria-label="Please confirm" className="inline-flex max-w-full flex-wrap items-center gap-2 rounded-sm border border-red-500/40 bg-red-500/10 p-2 align-middle text-sm normal-case tracking-normal text-zinc-200">
      <span className="min-w-0">{message}</span>
      <button ref={yes} type="submit" disabled={disabled} className="rounded-sm bg-red-600 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-red-500 disabled:opacity-60">
        {confirmLabel}
      </button>
      <button type="button" onClick={() => setAsking(false)} className="rounded-sm border border-carbon-600 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-zinc-300 hover:text-white">
        Cancel
      </button>
    </span>
  );
}

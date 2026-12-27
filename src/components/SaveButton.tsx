"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setSaved } from "@/app/account/actions";

/** ♥ Save / Saved toggle. Signed-out buyers go to sign-in and come back to this page. */
export function SaveButton({ listingId, saved: initial = false, big = false }: { listingId: string; saved?: boolean; big?: boolean }) {
  const [saved, setSavedState] = useState(initial);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  const path = usePathname();
  const click = () =>
    start(async () => {
      setError("");
      const r = await setSaved(listingId, !saved);
      if (r.login) router.push(`/account/login?next=${encodeURIComponent(path)}`);
      else if (r.error) setError(r.error);
      else setSavedState(Boolean(r.saved));
    });
  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={click}
        disabled={pending}
        aria-pressed={saved}
        className={
          big
            ? `btn-ghost w-full gap-2 ${saved ? "border-brand-500 text-white" : ""}`
            : `inline-flex items-center gap-1.5 text-xs font-semibold ${saved ? "text-brand-400" : "text-zinc-300 hover:text-white"}`
        }
      >
        <span aria-hidden className={saved ? "text-brand-500" : ""}>{saved ? "♥" : "♡"}</span>
        {pending ? "…" : saved ? "Saved" : "Save"}
      </button>
      {error && <span role="alert" className="text-xs text-red-400">{error}</span>}
    </span>
  );
}

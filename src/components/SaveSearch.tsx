"use client";

import { keepForm } from "@/lib/keep-form";
import Link from "next/link";
import { useActionState } from "react";
import { saveSearch, type SearchState } from "@/app/account/actions";

/** "Save this search" on the results page. Signed-out buyers get a sign-in link that returns here. */
export function SaveSearch({ query, suggestedName, signedIn }: { query: string; suggestedName: string; signedIn: boolean }) {
  const [state, action, pending] = useActionState<SearchState, FormData>(saveSearch, {});
  if (!signedIn) {
    return (
      <Link href={`/account/login?next=${encodeURIComponent(`/listings${query ? `?${query}` : ""}`)}`} className="btn-ghost !px-3 !py-2 text-xs">
        ♡ Save search
      </Link>
    );
  }
  if (state.ok) return <Link href="/account#searches" className="text-xs font-semibold text-emerald-400 hover:underline">✓ Search saved · manage</Link>;
  return (
    <details className="relative">
      <summary className="btn-ghost cursor-pointer list-none !px-3 !py-2 text-xs">♡ Save search</summary>
      <form action={action} onSubmit={keepForm(action)} className="absolute right-0 z-30 mt-2 w-72 space-y-3 rounded-sm border border-carbon-700 bg-carbon-900 p-4 shadow-xl">
        <input type="hidden" name="query" value={query} />
        <label className="block"><span className="label">Name</span><input name="name" defaultValue={suggestedName} maxLength={80} className="field" /></label>
        <label className="flex items-start gap-2 text-xs text-zinc-300">
          <input type="checkbox" name="alerts" defaultChecked className="mt-0.5 accent-brand-500" />
          <span>Email me when new listings match (at most once a day). You can pause or stop anytime.</span>
        </label>
        {state.error && <p role="alert" className="text-xs text-red-400">{state.error}</p>}
        <button disabled={pending} className="btn-primary w-full disabled:opacity-60">{pending ? "Saving…" : "Save search"}</button>
      </form>
    </details>
  );
}

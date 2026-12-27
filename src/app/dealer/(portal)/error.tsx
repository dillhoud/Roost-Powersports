"use client";

import Link from "next/link";

/** Anything in the dealer portal that fails to load. Never shows the raw server error. */
export default function PortalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <div className="mx-auto max-w-xl py-16 text-center">
      <h1 className="font-display text-3xl font-bold uppercase italic text-white">That didn&apos;t load</h1>
      <p className="mt-2 text-zinc-400">Something went wrong on our side, and nothing you entered was lost unless you&apos;d just pressed save. Try again in a moment.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <button onClick={() => retry()} className="btn-primary">Try again</button>
        <Link href="/dealer" className="btn-ghost">Dashboard</Link>
        <Link href={`/dealer/help?kind=bug${error.digest ? `&from=${encodeURIComponent(`error ${error.digest}`)}` : ""}`} className="btn-ghost">Report it</Link>
      </div>
      {error.digest && <p className="mt-4 text-xs text-zinc-600">Reference: {error.digest}</p>}
    </div>
  );
}

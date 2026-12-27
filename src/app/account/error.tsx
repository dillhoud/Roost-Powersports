"use client";

import Link from "next/link";

/** Your saved listings failed to load (e.g. the database didn't answer). */
export default function PageError({ retry }: { error: Error; retry: () => void }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <h1 className="font-display text-3xl font-bold uppercase italic text-white">Couldn&apos;t load your saved listings</h1>
      <p className="mt-2 text-zinc-400">Something went wrong on our side. Try again in a moment.</p>
      <div className="mt-6 flex justify-center gap-2">
        <button onClick={() => retry()} className="btn-primary">Try again</button>
        <Link href="/listings" className="btn-ghost">Browse listings</Link>
      </div>
    </div>
  );
}

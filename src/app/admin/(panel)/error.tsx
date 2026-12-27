"use client";

import Link from "next/link";

export default function AdminError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <div className="mx-auto max-w-xl py-16 text-center">
      <h1 className="font-display text-3xl font-bold uppercase italic text-white">That didn&apos;t load</h1>
      <p className="mt-2 text-zinc-400">The error is recorded under System (and in Vercel&apos;s logs).</p>
      <div className="mt-6 flex justify-center gap-2">
        <button onClick={() => retry()} className="btn-primary">Try again</button>
        <Link href="/admin/system" className="btn-ghost">System health</Link>
      </div>
      {error.digest && <p className="mt-4 text-xs text-zinc-600">Reference: {error.digest}</p>}
    </div>
  );
}

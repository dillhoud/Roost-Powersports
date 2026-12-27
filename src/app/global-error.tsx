"use client";

import Link from "next/link";
import "./globals.css";

/** Last resort when the whole layout fails. Must render its own <html> and <body>. */
export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <html lang="en-CA">
      <body className="bg-carbon-950 text-zinc-200">
        <main className="mx-auto max-w-xl px-4 py-24 text-center">
          <h1 className="text-3xl font-bold text-white">Roost is having trouble</h1>
          <p className="mt-2 text-zinc-400">Something went wrong on our side. Please try again in a minute.</p>
          <div className="mt-6 flex justify-center gap-2">
            <button onClick={() => retry()} className="btn-primary">Try again</button>
            <Link href="/" className="btn-ghost">Home</Link>
          </div>
          {error.digest && <p className="mt-4 text-xs text-zinc-600">Reference: {error.digest}</p>}
        </main>
      </body>
    </html>
  );
}

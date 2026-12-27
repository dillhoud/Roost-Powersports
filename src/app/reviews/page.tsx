import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Owner reviews", robots: { index: false } };

/** Owner reviews aren't open yet. Roost doesn't show generated or unverified reviews. */
export default function ReviewsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 text-center">
      <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Owner reviews</h1>
      <p className="mt-4 text-zinc-400">
        Owner reviews aren&apos;t open yet. When they are, they&apos;ll come from real owners. Until then, Roost doesn&apos;t show ratings or reviews.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-2">
        <Link href="/research" className="btn-primary">Research models</Link>
        <Link href="/issues" className="btn-ghost">Buyer&apos;s checklist</Link>
      </div>
    </div>
  );
}

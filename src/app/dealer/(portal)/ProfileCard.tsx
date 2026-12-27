import Link from "next/link";
import type { Dealer } from "@prisma/client";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { parseHours } from "@/lib/dealer-hours";

const STATUS = {
  verified: { title: "Your dealership is verified", body: "Buyers see a Verified dealer badge on your dealer page, in the dealer directory and on every listing.", tone: "border-sky-400/40" },
  pending: { title: "We're checking your dealership", body: "Roost is confirming your business details. Your listings stay live meanwhile; the Verified badge appears once we're done.", tone: "border-amber-500/40" },
  unverified: { title: "Not verified yet", body: "Your listings are live. Verified dealers get a badge buyers trust. Complete your profile, then contact us to be verified.", tone: "border-carbon-700" },
} as const;

/** Verification status plus what's missing from the public dealer page. */
export function ProfileCard({ dealer: d, todo: showTodo = true }: { dealer: Dealer; todo?: boolean }) {
  const s = STATUS[d.verification];
  const todo = !showTodo ? [] : [
    !d.logoUrl && "Add your logo",
    d.about.trim().length < 40 && "Write a short description",
    !d.phone && "Add a phone number",
    !d.street && "Add your street address",
    parseHours(d.hours).length === 0 && "Add your business hours",
    !d.website && "Add your website",
  ].filter(Boolean) as string[];
  return (
    <section className={`card grid gap-5 p-5 md:grid-cols-[1.2fr_1fr] ${s.tone}`}>
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-semibold text-white">{s.title}</h2>
          {d.verification === "verified" && <VerifiedBadge />}
        </div>
        <p className="mt-1 text-sm text-zinc-400">{s.body}</p>
        {d.verification === "unverified" && (
          <Link href="/contact" className="mt-3 inline-block text-sm font-semibold text-brand-400 hover:underline">Ask to be verified →</Link>
        )}
      </div>
      <div className="text-sm">
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-semibold text-white">Your dealer page</span>
          <Link href={`/dealers/${d.slug}`} className="text-xs font-bold uppercase tracking-wider text-zinc-500 hover:text-white">View ↗</Link>
        </div>
        {!showTodo ? (
          <p className="mt-1 text-zinc-400">See the setup checklist above for what&apos;s missing.</p>
        ) : todo.length === 0 ? (
          <p className="mt-1 text-emerald-400">Complete. Nice work.</p>
        ) : (
          <ul className="mt-2 space-y-1">
            {todo.map((t) => (
              <li key={t}>
                <Link href="/dealer/settings" className="text-zinc-300 hover:text-brand-400">○ {t}</Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

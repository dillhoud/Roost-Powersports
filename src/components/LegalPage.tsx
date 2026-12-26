import Link from "next/link";
import { LEGAL } from "@/lib/legal";

/** Shared layout for plain-text pages: about, terms, privacy. */
export function LegalPage({ eyebrow, title, intro, updated = true, children }: { eyebrow: string; title: string; intro?: React.ReactNode; updated?: boolean; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <div className="eyebrow text-brand-400">{eyebrow}</div>
      <h1 className="display mt-3 text-5xl text-white">{title}</h1>
      {updated && <p className="mt-2 text-xs text-zinc-500">Last updated {LEGAL.updated}</p>}
      {intro && <p className="mt-6 text-lg leading-relaxed text-zinc-300">{intro}</p>}
      <div className="mt-8 space-y-8 text-sm leading-relaxed text-zinc-400 [&_a]:text-brand-400 [&_a:hover]:underline [&_h2]:mb-2 [&_h2]:font-semibold [&_h2]:text-base [&_h2]:text-white [&_li]:ml-5 [&_li]:list-disc [&_p+p]:mt-3 [&_ul]:mt-2 [&_ul]:space-y-1">
        {children}
      </div>
      <p className="mt-12 border-t border-carbon-800 pt-6 text-xs text-zinc-500">
        Questions? <Link href="/contact" className="text-brand-400 hover:underline">Contact us</Link>.
      </p>
    </div>
  );
}

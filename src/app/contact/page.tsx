import type { Metadata } from "next";
import Link from "next/link";
import { ContactForm } from "./ContactForm";
import { CONTACT_TOPICS } from "@/lib/report-reasons";

export const metadata: Metadata = { title: "Contact Roost", description: "Get in touch with the Roost team." };

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
  const t = (await searchParams).topic;
  const topic = t === "sales" ? "dealer" : CONTACT_TOPICS.find((x) => x.id === t)?.id;
  return (
    <div className="mx-auto grid max-w-5xl gap-10 px-4 py-12 lg:grid-cols-[1fr_1.3fr]">
      <div>
        <div className="eyebrow text-brand-400">Contact</div>
        <h1 className="display mt-3 text-5xl text-white">Get in touch</h1>
        <p className="mt-4 leading-relaxed text-zinc-400">Questions, feedback or a problem with the site? Send us a message and we&apos;ll reply by email.</p>
        <ul className="mt-6 space-y-3 text-sm text-zinc-400">
          <li><b className="text-zinc-200">About a specific unit?</b> Use the contact form on the listing: it goes straight to the dealer, who can answer fastest.</li>
          <li><b className="text-zinc-200">Something wrong with a listing?</b> Use &ldquo;Report this listing&rdquo; on its page.</li>
          <li><b className="text-zinc-200">A dealer?</b> <Link href="/dealers/join" className="text-brand-400 hover:underline">List your inventory</Link> or <Link href="/dealer/login" className="text-brand-400 hover:underline">log in</Link>.</li>
          <li><b className="text-zinc-200">Your personal information?</b> Choose &ldquo;Privacy or my data&rdquo;. See our <Link href="/privacy" className="text-brand-400 hover:underline">privacy policy</Link>.</li>
        </ul>
      </div>
      <ContactForm topic={topic} />
    </div>
  );
}

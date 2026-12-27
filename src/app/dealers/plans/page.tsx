import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Dealer plans",
  description: "Roost plans for Canadian powersports dealers. Free during the dealer beta; no card, no contract.",
};

/**
 * Placeholder tiers. Nothing here charges anyone: there's no billing on Roost yet. Edit the lists
 * when pricing is decided, and keep features to ones Roost actually has.
 */
const PLANS: { name: string; for: string; features: string[]; highlight?: boolean }[] = [
  {
    name: "Starter",
    for: "Smaller dealers and single stores",
    features: ["List your whole inventory", "Lead emails and a lead inbox", "Your own dealer page", "Deal ratings vs similar listings", "Spreadsheet (CSV) uploads"],
  },
  {
    name: "Dealer",
    for: "Busy stores with a sales team",
    highlight: true,
    features: ["Everything in Starter", "Staff logins with roles", "Analytics for every unit and lead", "Lead CSV export and extra lead recipients", "Saved column templates and import history"],
  },
  {
    name: "Enterprise",
    for: "Groups with several locations",
    features: ["Everything in Dealer", "Multiple locations", "Featured Dealer Inventory placements, arranged with Roost", "Help setting up your inventory file", "A direct contact at Roost"],
  },
];

export default function DealerPlans() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 md:py-16">
      <div className="max-w-2xl">
        <div className="eyebrow text-brand-400">Dealer plans</div>
        <h1 className="display mt-3 text-4xl text-white md:text-5xl">Free during the dealer beta</h1>
        <p className="mt-4 leading-relaxed text-zinc-300">
          Every plan is free while Roost is in beta, with no card and no contract. Pricing hasn&apos;t been set; before any starts we&apos;ll give at least 60 days&apos; notice, and you can leave any time.
        </p>
      </div>

      <div className="mt-10 grid gap-4 lg:grid-cols-3">
        {PLANS.map((p) => (
          <section key={p.name} className={`card flex flex-col p-6 ${p.highlight ? "border-brand-500/50" : ""}`}>
            <h2 className="font-display text-3xl font-bold uppercase italic text-white">{p.name}</h2>
            <p className="mt-1 text-sm text-zinc-500">{p.for}</p>
            <div className="mt-5 flex items-baseline gap-2">
              <span className="font-display text-4xl font-bold italic text-white">$0</span>
              <span className="text-sm text-zinc-500">during beta · pricing to be announced</span>
            </div>
            <ul className="mt-5 flex-1 space-y-2 text-sm text-zinc-300">
              {p.features.map((f) => (
                <li key={f} className="flex gap-2"><span aria-hidden className="text-emerald-400">✓</span>{f}</li>
              ))}
            </ul>
            {p.name === "Enterprise" ? (
              <Link href="/contact?topic=sales" className="btn-ghost mt-6 text-center">Contact sales</Link>
            ) : (
              <Link href="/dealers/join#get-started" className={`${p.highlight ? "btn-primary" : "btn-ghost"} mt-6 text-center`}>Join the dealer beta</Link>
            )}
          </section>
        ))}
      </div>

      <p className="mt-8 max-w-2xl text-sm text-zinc-500">
        Roost doesn&apos;t take payments, run subscriptions or send invoices yet. Joining the beta only creates your dealer account. Questions?{" "}
        <Link href="/contact?topic=sales" className="text-brand-400 hover:underline">Talk to us</Link>.
      </p>
    </div>
  );
}

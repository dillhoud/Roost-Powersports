import type { Metadata } from "next";
import Link from "next/link";
import { DealBadge } from "@/components/DealBadge";
import { JoinForm } from "./JoinForm";

export const metadata: Metadata = {
  title: "List your inventory on Roost",
  description:
    "Canadian powersports dealers: upload your inventory spreadsheet, get your sleds matched to the manufacturer's catalog automatically, and get leads emailed from buyers who've done their homework.",
};

const STEPS: [string, string][] = [
  ["Upload your spreadsheet", "Export your inventory from your dealer system (or use our template) and upload it. Units update by stock number every time you re-upload, so nothing gets duplicated."],
  ["We fill in the details", "Snowmobiles are matched to the manufacturer's Canadian catalog by model and track, and their factory equipment is filled in for you. Anything we can't tell gets a one-click check."],
  ["Leads land in your inbox", "Buyers enquire from your listing. You get an email straight away with their phone number, trade-in and whether they want financing. Every lead is also kept in your dashboard."],
];

const FEATURES: [string, string][] = [
  ["Deal ratings buyers trust", "Every unit is compared with the asking prices of similar machines on Roost. Well-priced units earn a Great or Good Deal badge, and buyers can filter by it."],
  ["A dashboard that tells you what to fix", "See views and leads per unit, which units are priced above market, which have no photos, and which get looks but no enquiries."],
  ["Photos that keep working", "Photo links from your website are copied into Roost, so listings don't break when your site changes. Or upload photos straight from your phone."],
  ["Sold units come off on their own", "Mark a unit sold in one click, or tick “mark missing units as sold” when you re-upload your spreadsheet."],
  ["Your own dealer page", "Your dealership gets a public page with your full inventory, address and contact details, which you can link to from anywhere."],
  ["Built for Canada", "Prices in Canadian dollars, Canadian model catalogs, and payment estimates with your buyer's provincial sales tax."],
];

const BUYERS: [string, string][] = [
  ["Research", "Specs and market value for each model"],
  ["Buyer's checklist", "What to look at on that model before buying"],
  ["Payments", "Monthly cost with provincial tax"],
  ["Compare", "Side-by-side models and listings"],
];

/** Launch pricing. Change the wording here when pricing changes. */
const PRICING = {
  headline: "Free for founding dealers",
  detail: "List your whole inventory and get every lead free during launch. No contract and no credit card.",
  promise: "Before any pricing starts, we'll give you at least 60 days' notice, and you can leave any time.",
  included: ["Unlimited units and photos", "Spreadsheet uploads and automatic sled matching", "Lead emails and your dealer dashboard", "Your own dealer page"],
};

const FAQ: [string, string][] = [
  ["What does it cost?", `Nothing during launch. ${PRICING.promise}`],
  ["Does it work with my dealer system?", "If your system can export a spreadsheet (CSV), it works today. Columns are recognised by their usual names, such as Stock #, VIN, Year, Make, Model and Price, and there's a template to download if you'd rather start from ours."],
  ["Who sets the price?", "You do. Roost only shows how your price compares with the market, so buyers can see when a unit is a good deal."],
  ["Do I have to list every unit?", "No. Upload what you want on Roost, and add, edit or remove units whenever you like."],
  ["What happens when something sells?", "Mark it sold in your dashboard and it leaves search right away. Re-uploads can also mark anything missing from your file as sold."],
  ["Which brands and types can I list?", "ATVs, side-by-sides, snowmobiles and motorcycles from any brand. Automatic equipment matching currently covers Ski-Doo, Arctic Cat and Polaris snowmobiles, and more are being added."],
];

export default function JoinPage() {
  return (
    <div>
      {/* hero */}
      <section className="relative overflow-hidden border-b border-carbon-800">
        <div aria-hidden className="absolute -right-40 top-0 h-full w-[60%] bg-[radial-gradient(closest-side,rgba(225,18,31,0.18),transparent)] blur-3xl" />
        <div className="relative mx-auto grid max-w-7xl gap-12 px-4 py-14 lg:grid-cols-[1.1fr_1fr] lg:py-20">
          <div>
            <div className="eyebrow text-brand-400">For dealers</div>
            <h1 className="display mt-4 text-5xl text-white sm:text-6xl md:text-7xl">
              Upload once.
              <br />
              <span className="text-brand-500">Get better leads.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-zinc-400">
              Roost is a Canadian marketplace for dealer powersports inventory. Upload your spreadsheet, we fill in the details buyers look for, and enquiries come straight to your inbox.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#get-started" className="btn-primary">Get started</a>
              <a href="#how-it-works" className="btn-ghost">How it works</a>
            </div>
            <p className="mt-6 text-sm text-zinc-500">
              <b className="text-emerald-400">{PRICING.headline}.</b> No contract, no card. Already on Roost? <Link href="/dealer/login" className="font-semibold text-brand-400 hover:underline">Log in</Link>
            </p>
          </div>

          {/* example of what the dealer sees, built from the real components */}
          <div className="space-y-4 lg:pt-6" aria-label="Example of the dealer portal">
            <div className="card p-5 text-sm">
              <div className="eyebrow text-zinc-500">Example · after an upload</div>
              <div className="mt-2 font-semibold text-white">Upload finished</div>
              <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-zinc-300">
                <li><b className="text-emerald-400">38</b> added</li>
                <li><b className="text-white">4</b> updated</li>
                <li><b className="text-amber-400">2</b> marked sold</li>
              </ul>
              <p className="mt-3 text-zinc-300">
                <b className="text-emerald-400">14</b> snowmobiles matched to the manufacturer&apos;s catalog, with factory equipment filled in. <b className="text-amber-400">2</b> need a quick check.
              </p>
            </div>
            <div className="card flex items-center justify-between gap-4 p-5 text-sm">
              <div className="min-w-0">
                <div className="eyebrow text-zinc-500">Example · your listing</div>
                <div className="mt-2 font-semibold text-white">2025 Ski-Doo Summit X 850 E-TEC</div>
                <div className="text-xs text-zinc-500">165 x 16 in. track · 1,200 km</div>
                <div className="mt-2"><DealBadge deal="good" /></div>
              </div>
              <div className="shrink-0 text-right">
                <div className="font-display text-2xl font-bold italic text-white">$18,999</div>
                <div className="text-xs text-emerald-400">6% under market</div>
              </div>
            </div>
            <div className="card p-5 text-sm">
              <div className="eyebrow text-zinc-500">Example · lead email</div>
              <p className="mt-2 text-zinc-300">
                <b className="text-white">New lead:</b> 2025 Ski-Doo Summit X 850 E-TEC
              </p>
              <p className="mt-1 text-xs leading-relaxed text-zinc-500">Name, phone and message · Trade-in: 2019 MXZ X 850 · Wants financing: yes</p>
            </div>
          </div>
        </div>
      </section>

      {/* how it works */}
      <section id="how-it-works" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16">
        <div className="eyebrow text-brand-400">How it works</div>
        <h2 className="display mt-3 text-4xl text-white md:text-5xl">Three steps. About ten minutes.</h2>
        <ol className="mt-10 grid gap-6 md:grid-cols-3">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="card p-6">
              <span className="font-display text-4xl font-bold italic text-brand-500">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="mt-3 font-semibold text-white">{t}</h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* features */}
      <section className="border-y border-carbon-800 bg-carbon-900/40">
        <div className="mx-auto max-w-7xl px-4 py-16">
          <div className="eyebrow text-brand-400">What you get</div>
          <h2 className="display mt-3 text-4xl text-white md:text-5xl">Less typing. More selling.</h2>
          <div className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(([t, d]) => (
              <div key={t}>
                <div className="h-0.5 w-8 bg-brand-500" />
                <h3 className="mt-3 font-semibold text-white">{t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* buyers */}
      <section className="mx-auto max-w-7xl px-4 py-16">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:items-center">
          <div>
            <div className="eyebrow text-brand-400">Who contacts you</div>
            <h2 className="display mt-3 text-4xl text-white md:text-5xl">Buyers who&apos;ve done their homework</h2>
            <p className="mt-4 max-w-lg leading-relaxed text-zinc-400">
              Roost shoppers research the model, check what to look for, and work out their monthly payment before they enquire. By the time they reach you, they know what they want.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-sm border border-carbon-800 bg-carbon-800">
            {BUYERS.map(([t, d]) => (
              <div key={t} className="bg-carbon-900 p-5">
                <div className="font-display text-xl font-bold uppercase italic text-white">{t}</div>
                <p className="mt-1 text-sm text-zinc-500">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* pricing */}
      <section id="pricing" className="border-t border-carbon-800 bg-carbon-900/40">
        <div className="mx-auto grid max-w-7xl scroll-mt-20 gap-10 px-4 py-16 lg:grid-cols-[1fr_1fr] lg:items-center">
          <div>
            <div className="eyebrow text-brand-400">Pricing</div>
            <h2 className="display mt-3 text-4xl text-white md:text-5xl">{PRICING.headline}</h2>
            <p className="mt-4 max-w-lg leading-relaxed text-zinc-300">{PRICING.detail}</p>
            <p className="mt-3 max-w-lg text-sm leading-relaxed text-zinc-500">{PRICING.promise}</p>
          </div>
          <div className="card border-emerald-500/30 p-6">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-5xl font-bold italic text-white">$0</span>
              <span className="text-sm text-zinc-500">during launch</span>
            </div>
            <ul className="mt-5 space-y-2 text-sm text-zinc-300">
              {PRICING.included.map((x) => (
                <li key={x} className="flex gap-2">
                  <span aria-hidden className="text-emerald-400">✓</span>
                  {x}
                </li>
              ))}
            </ul>
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <a href="#get-started" className="btn-primary inline-block">Become a founding dealer</a>
              <Link href="/dealers/plans" className="text-sm font-semibold text-brand-400 hover:underline">Compare plans</Link>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ + form */}
      <section id="get-started" className="border-t border-carbon-800">
        <div className="mx-auto grid max-w-7xl scroll-mt-20 gap-12 px-4 py-16 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <div className="eyebrow text-brand-400">Questions</div>
            <h2 className="display mt-3 text-4xl text-white">Good to know</h2>
            <div className="mt-6 divide-y divide-carbon-800 border-y border-carbon-800">
              {FAQ.map(([q, a]) => (
                <details key={q} className="group py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-zinc-100">
                    {q}
                    <span aria-hidden className="text-brand-400 transition group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-400">{a}</p>
                </details>
              ))}
            </div>
          </div>
          <div>
            <h2 className="font-display text-2xl font-bold uppercase italic text-white">Get started</h2>
            <p className="mb-4 mt-1 text-sm text-zinc-500">Tell us about your dealership and we&apos;ll set up your account.</p>
            <JoinForm />
            <p className="mt-4 text-sm text-zinc-500">
              Already a Roost dealer? <Link href="/dealer/login" className="font-semibold text-brand-400 hover:underline">Log in</Link>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

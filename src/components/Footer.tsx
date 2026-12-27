import Link from "next/link";
import { Wordmark } from "./Header";
import { getDisclaimers } from "@/lib/disclaimers-server";

const COLS = [
  { title: "Shop", links: [["ATVs", "/listings?category=atv"], ["Side-by-sides", "/listings?category=sxs"], ["Snowmobiles", "/listings?category=snowmobile"], ["Motorcycles", "/listings?category=motorcycle"]] },
  { title: "Research", links: [["Research models", "/research"], ["Compare side by side", "/compare"], ["Buyer's checklist", "/issues"], ["What's my machine worth?", "/value"]] },
  { title: "Save", links: [["All offers", "/deals"], ["Military & first responder", "/deals?type=military&type=first-responder"], ["Pro & industry", "/deals?type=pro"], ["Farm & ag", "/deals?type=ag"]] },
  { title: "Dealers", links: [["List your inventory", "/dealers/join"], ["Dealer login", "/dealer/login"], ["Find a dealer", "/dealers"]] },
];

const LEGAL_LINKS = [
  ["About", "/about"],
  ["Contact", "/contact"],
  ["Terms", "/terms"],
  ["Privacy", "/privacy"],
  ["Dealer agreement", "/legal/dealer-agreement"],
  ["Acceptable use", "/legal/acceptable-use"],
  ["Listing rules", "/legal/listing-rules"],
  ["Disclaimers", "/legal/disclaimers"],
];

export async function Footer() {
  const d = await getDisclaimers();
  return (
    <footer className="border-t border-carbon-800 bg-carbon-950 text-zinc-400">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 text-sm sm:grid-cols-2 md:grid-cols-[1.4fr_1fr_1fr_1fr_1fr]">
        <div>
          <Wordmark className="text-white" />
          <p className="mt-4 max-w-xs leading-relaxed">Canada&apos;s powersports marketplace and research. Asking prices compared with similar listings, recalls and known problems by model. All prices in Canadian dollars.</p>
        </div>
        {COLS.map((c) => (
          <div key={c.title}>
            <div className="eyebrow text-zinc-500">{c.title}</div>
            <ul className="mt-4 space-y-2.5">
              {c.links.map(([label, href]) => (
                <li key={href}><Link href={href} className="transition hover:text-white">{label}</Link></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-carbon-800">
        <nav className="mx-auto flex max-w-7xl flex-wrap gap-x-6 gap-y-2 px-4 pt-6 text-xs font-semibold text-zinc-400">
          {LEGAL_LINKS.map(([label, href]) => (
            <Link key={href} href={href} className="hover:text-white">{label}</Link>
          ))}
        </nav>
        <p className="mx-auto max-w-7xl px-4 py-6 text-xs leading-relaxed text-zinc-600">
          Canada only; prices in CAD. {d.marketplace} {d.listings} Deal ratings compare asking prices with similar listings on Roost and are not appraisals.
          Buyer&apos;s checklist entries are information only and are not a substitute for an inspection or a VIN recall check. Confirm offers and eligibility with the manufacturer or dealer.
        </p>
      </div>
    </footer>
  );
}

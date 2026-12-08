import type { Metadata } from "next";
import Link from "next/link";
import { JoinForm } from "./JoinForm";

export const metadata: Metadata = {
  title: "List your inventory on Roost",
  description: "Canadian powersports dealers: list ATVs, side-by-sides, snowmobiles and motorcycles on Roost and get leads from buyers who've done their homework.",
};

const POINTS: [string, string][] = [
  ["Leads straight to your inbox", "Every enquiry is emailed to you instantly with the buyer's phone, trade-in and financing interest, and kept in your dealer dashboard."],
  ["Upload in minutes", "Export a spreadsheet from your dealer system and upload it. Re-upload any time and units update by stock number. Or add units one at a time with photos."],
  ["Deal ratings that sell", "Units priced well get a Great or Good Deal badge, and buyers filter by them. Your dashboard shows which units are priced above market."],
  ["Buyers who are ready", "Roost shoppers compare models, check known issues and calculate payments with provincial tax before they contact you."],
];

export default function JoinPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12">
      <div className="grid gap-12 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <div className="eyebrow text-brand-400">For dealers</div>
          <h1 className="display mt-4 text-6xl text-white md:text-7xl">
            Sell more units.
            <br />
            <span className="text-brand-500">Get better leads.</span>
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-zinc-400">
            Roost is a Canadian marketplace for dealer powersports inventory: ATVs, side-by-sides, snowmobiles and motorcycles.
          </p>
          <ul className="mt-8 space-y-6">
            {POINTS.map(([t, d], i) => (
              <li key={t} className="grid grid-cols-[2.5rem_1fr] gap-3">
                <span className="font-display text-2xl font-bold italic text-zinc-600">{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <div className="font-semibold text-white">{t}</div>
                  <p className="mt-1 text-sm leading-relaxed text-zinc-400">{d}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="font-display text-2xl font-bold uppercase italic text-white">Get started</h2>
          <p className="mb-4 mt-1 text-sm text-zinc-500">Tell us about your dealership and we&apos;ll set you up.</p>
          <JoinForm />
          <p className="mt-4 text-sm text-zinc-500">
            Already a Roost dealer? <Link href="/dealer/login" className="font-semibold text-brand-400 hover:underline">Log in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

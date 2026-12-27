import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { currentBuyer } from "@/lib/buyer-auth";
import { getInventory } from "@/lib/inventory";
import { cad, shortDate } from "@/lib/format";
import { describeSearch, matching } from "@/lib/saved-search";
import { Photo } from "@/components/Photo";
import { PriceHistory } from "@/components/PriceIntel";
import { buyerLogout, removeSaved, updateSearch } from "./actions";

export const metadata: Metadata = { title: "Your saved listings and searches", robots: { index: false } };

type Avail = { label: string; tone: string; link: boolean };

function availability(l: { status: string; hidden: boolean; dealer: { active: boolean } } | null): Avail {
  if (!l) return { label: "No longer listed", tone: "bg-carbon-700 text-zinc-400", link: false };
  if (l.hidden || !l.dealer.active) return { label: "Unavailable", tone: "bg-carbon-700 text-zinc-400", link: false };
  switch (l.status) {
    case "published": return { label: "Available", tone: "bg-emerald-500/15 text-emerald-300", link: true };
    case "pending_sale": return { label: "Sale pending", tone: "bg-amber-500/15 text-amber-300", link: true };
    case "sold": return { label: "Sold", tone: "bg-carbon-700 text-zinc-300", link: true };
    case "paused": return { label: "Paused by the dealer", tone: "bg-sky-500/15 text-sky-300", link: false };
    default: return { label: "Unavailable", tone: "bg-carbon-700 text-zinc-400", link: false };
  }
}

const points = (v: unknown) =>
  (Array.isArray(v) ? v : []).filter((p): p is { date: string; price: number } => !!p && typeof p.price === "number" && typeof p.date === "string");

export default async function Account() {
  const buyer = await currentBuyer();
  if (!buyer) redirect("/account/login?next=/account");
  const [saved, searches, inventory] = await Promise.all([
    prisma.savedListing.findMany({ where: { buyerId: buyer.id }, include: { listing: { include: { dealer: { select: { name: true, city: true, province: true, active: true } } } } }, orderBy: { createdAt: "desc" } }),
    prisma.savedSearch.findMany({ where: { buyerId: buyer.id }, orderBy: { createdAt: "desc" } }),
    getInventory(),
  ]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Saved</h1>
          <p className="mt-1 text-sm text-zinc-500">Signed in as {buyer.email}</p>
        </div>
        <form action={buyerLogout}><button className="btn-ghost !px-3 !py-2 text-xs">Sign out</button></form>
      </div>

      <section className="mt-8">
        <h2 className="eyebrow text-zinc-400">Saved listings ({saved.length})</h2>
        {saved.length === 0 && (
          <p className="card mt-3 p-8 text-center text-sm text-zinc-500">Nothing saved yet. Tap <b className="text-zinc-300">♡ Save</b> on any listing to keep an eye on its price. <Link href="/listings" className="text-brand-400 hover:underline">Browse listings</Link></p>
        )}
        <div className="mt-3 space-y-3">
          {saved.map((s) => {
            const l = s.listing;
            const a = availability(l);
            const current = l ? l.salePrice ?? l.price : null;
            const change = current !== null ? current - s.savedPrice : 0;
            const history = l ? points(l.priceHistory) : [];
            const title = l ? `${l.year} ${l.make} ${l.model} ${l.trim}`.trim() : s.title;
            return (
              <article key={s.id} className="card grid gap-4 p-4 sm:grid-cols-[9rem_1fr_auto]">
                <div className="relative h-28 overflow-hidden rounded-sm bg-carbon-950 sm:h-24">
                  {l?.photos[0] ? <Photo src={l.photos[0]} alt={title} sizes="144px" className="object-cover" /> : <div className="flex h-full items-center justify-center text-xs text-zinc-600">No photo</div>}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {a.link ? <Link href={`/listings/${l!.id}?src=saved`} className="font-semibold text-white hover:text-brand-400">{title}</Link> : <span className="font-semibold text-zinc-300">{title}</span>}
                    <span className={`rounded-sm px-1.5 py-0.5 text-[10px] font-bold uppercase ${a.tone}`}>{a.label}</span>
                  </div>
                  {l && <div className="text-xs text-zinc-500">{l.dealer.name} · {l.dealer.city}, {l.dealer.province}</div>}
                  <div className="mt-1 text-xs text-zinc-500">Saved {shortDate(s.createdAt.toISOString().slice(0, 10))} at {cad(s.savedPrice)}</div>
                  {history.length > 1 && (
                    <details className="mt-2 text-xs">
                      <summary className="cursor-pointer font-semibold text-zinc-400 hover:text-zinc-200">Price history</summary>
                      <div className="mt-2 max-w-sm"><PriceHistory points={history.map((p) => ({ when: shortDate(p.date), price: p.price }))} current={current ?? s.savedPrice} /></div>
                    </details>
                  )}
                </div>
                <div className="flex flex-row items-center justify-between gap-3 sm:flex-col sm:items-end">
                  <div className="text-right">
                    <div className="text-xl font-extrabold">{current !== null ? cad(current) : "—"}</div>
                    {change !== 0 && (
                      <div className={`text-xs font-semibold ${change < 0 ? "text-emerald-400" : "text-amber-300"}`}>
                        {change < 0 ? "↓" : "↑"} {cad(Math.abs(change))} since you saved
                      </div>
                    )}
                    {change === 0 && current !== null && <div className="text-xs text-zinc-500">No change since you saved</div>}
                  </div>
                  <form action={removeSaved}>
                    <input type="hidden" name="id" value={s.id} />
                    <button className="text-xs text-zinc-500 underline hover:text-white">Remove</button>
                  </form>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section id="searches" className="mt-10 scroll-mt-20">
        <h2 className="eyebrow text-zinc-400">Saved searches ({searches.length})</h2>
        {searches.length === 0 && (
          <p className="card mt-3 p-8 text-center text-sm text-zinc-500">No saved searches. Set your filters on <Link href="/listings" className="text-brand-400 hover:underline">the listings page</Link> and tap <b className="text-zinc-300">♡ Save search</b>.</p>
        )}
        <div className="mt-3 space-y-3">
          {searches.map((s) => {
            const count = matching(inventory, s.query).length;
            const alerts = !s.alertsConsentAt ? "Email alerts off" : s.paused ? "Email alerts paused" : "Email alerts on (daily)";
            return (
              <article key={s.id} className="card p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <form action={updateSearch} className="flex gap-1.5">
                      <input type="hidden" name="id" value={s.id} />
                      <input type="hidden" name="op" value="rename" />
                      <input name="name" defaultValue={s.name} maxLength={80} aria-label="Search name" className="field max-w-xs py-1.5 font-semibold" />
                      <button className="qbtn">Rename</button>
                    </form>
                    <p className="mt-1 text-xs text-zinc-500">{describeSearch(s.query)}</p>
                    <p className={`mt-1 text-xs ${!s.paused && s.alertsConsentAt ? "text-emerald-400" : "text-zinc-500"}`}>
                      {alerts}{s.lastNotifiedAt ? ` · last email ${shortDate(s.lastNotifiedAt.toISOString().slice(0, 10))}` : ""}
                    </p>
                  </div>
                  <Link href={`/listings${s.query ? `?${s.query}` : ""}`} className="btn-primary !px-3 !py-2 text-xs">{count} {count === 1 ? "match" : "matches"} now →</Link>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5 border-t border-carbon-800 pt-3">
                  <form action={updateSearch}>
                    <input type="hidden" name="id" value={s.id} />
                    <input type="hidden" name="op" value={s.paused ? "resume" : "pause"} />
                    <button className="qbtn">{s.paused ? (s.alertsConsentAt ? "Resume alerts" : "Turn on email alerts") : "Pause alerts"}</button>
                  </form>
                  <form action={updateSearch}>
                    <input type="hidden" name="id" value={s.id} />
                    <input type="hidden" name="op" value="delete" />
                    <button className="qbtn border-red-500/40 text-red-300">Delete</button>
                  </form>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

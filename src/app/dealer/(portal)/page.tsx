import Link from "next/link";
import { requireMember } from "@/lib/dealer-auth";
import { can } from "@/lib/dealer-roles";
import { prisma } from "@/lib/db";
import { toListings } from "@/lib/inventory";
import { cad, daysAgo, num } from "@/lib/format";
import { DealBadge } from "@/components/DealBadge";
import { FINISH_LABEL, finishReason } from "@/lib/fitment/finish";
import { getLiveCatalog } from "@/lib/fitment/store";
import { ProfileCard } from "./ProfileCard";
import { OnboardingChecklist } from "./OnboardingChecklist";
import { loadOnboarding } from "@/lib/onboarding-server";
import { NEXT_WHY } from "@/lib/onboarding";

const DENIED: Record<string, string> = {
  edit_listings: "Your role can't add or change listings.",
  view_leads: "Your role can't see leads.",
  manage_leads: "Your role can't change leads.",
  manage_staff: "Only owners and managers can manage the team.",
  preferences: "Only owners and managers can change lead emails and listing defaults.",
  business: "Only the owner can change business details, locations and the plan.",
};

export default async function DealerDashboard({ searchParams }: { searchParams: Promise<{ welcome?: string; denied?: string; leadtest?: string }> }) {
  const m = await requireMember();
  const dealer = m.dealer;
  const seesLeads = can(m.role, "view_leads");
  // Setup checklist for owners and managers (staff with narrower roles skip it).
  const onboarding = can(m.role, "preferences") ? await loadOnboarding(dealer) : null;
  // Leads whose notification email didn't go out (they're still in the inbox).
  const unsent = seesLeads && process.env.RESEND_API_KEY ? await prisma.lead.count({ where: { dealerId: dealer.id, emailed: false, createdAt: { gte: daysAgo(7) } } }) : 0;
  const sp = await searchParams;
  const since = daysAgo(30);
  const [rows, leads30, newLeads, recentLeads, leadCounts] = await Promise.all([
    prisma.listing.findMany({ where: { dealerId: dealer.id, status: { in: ["published", "pending_sale"] } }, include: { dealer: true } }),
    prisma.lead.count({ where: { dealerId: dealer.id, createdAt: { gte: since } } }),
    prisma.lead.count({ where: { dealerId: dealer.id, status: "new" } }),
    prisma.lead.findMany({ where: { dealerId: dealer.id }, orderBy: { createdAt: "desc" }, take: 5, include: { listing: true } }),
    prisma.lead.groupBy({ by: ["listingId"], where: { dealerId: dealer.id }, _count: true }),
  ]);
  const leadsBy = new Map(leadCounts.map((g) => [g.listingId, g._count]));
  const live = await toListings(rows);
  const views = rows.reduce((s, r) => s + r.views, 0);
  const highPriced = live.filter((l) => l.deal === "high" || l.deal === "overpriced").sort((a, b) => a.savings - b.savings);
  const noPhotos = live.filter((l) => l.photos.length === 0);
  const quiet = live.filter((l) => (l.views ?? 0) >= 25 && !leadsBy.get(l.id)).sort((a, b) => (b.views ?? 0) - (a.views ?? 0));
  const rated = live.filter((l) => l.deal);
  const sledRows = rows.filter((r) => r.category === "snowmobile");
  const catalog = sledRows.length ? await getLiveCatalog() : null;
  const toFinish = catalog ? sledRows.flatMap((r) => { const why = finishReason(catalog, r); return why ? [{ r, why }] : []; }) : [];
  const goodDeals = rated.filter((l) => l.deal === "great" || l.deal === "good").length;

  return (
    <div className="space-y-10">
      {sp.denied && DENIED[sp.denied] && <p role="alert" className="rounded-sm border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">{DENIED[sp.denied]} Ask your dealership&apos;s owner or manager if you need it.</p>}
      {sp.leadtest && (
        <p role="status" className={`card p-4 text-sm ${sp.leadtest === "ok" ? "border-emerald-500/40 text-emerald-300" : "border-amber-500/40 text-amber-200"}`}>
          {sp.leadtest === "ok"
            ? "Test lead sent. Check the inbox (and spam folder) of everyone who gets your lead emails."
            : sp.leadtest === "wait"
              ? "You've sent several test leads this hour. Please wait a bit."
              : "The test lead couldn't be sent. Check the addresses under Settings, or ask Roost for help."}
        </p>
      )}
      {sp.welcome && (
        <div className="card border-brand-500/40 p-5 text-sm text-zinc-300">
          <b className="text-white">Welcome to Roost.</b> The checklist below walks you through setup. You can come back to it any time.
        </div>
      )}
      {unsent > 0 && (
        <div role="alert" className="card border-amber-500/40 p-4 text-sm text-amber-200">
          <b>{unsent} lead{unsent === 1 ? "" : "s"} from the past week couldn&apos;t be emailed to you.</b> {unsent === 1 ? "It's" : "They're"} safe under{" "}
          <Link href="/dealer/leads" className="underline">Leads</Link>. If this keeps happening, check the lead email under <Link href="/dealer/settings" className="underline">Settings</Link>.
        </div>
      )}
      {onboarding && !onboarding.complete && <OnboardingChecklist p={onboarding} role={m.role} recipients={[...new Set([dealer.leadEmail || dealer.email, ...dealer.leadCc])]} why={onboarding.next ? NEXT_WHY[onboarding.next.id] : undefined} />}
      <div>
        <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Dashboard</h1>
        <p className="mt-1 text-sm text-zinc-500">How your inventory is doing on Roost.</p>
      </div>

      {can(m.role, "business") && <ProfileCard dealer={dealer} todo={!onboarding || onboarding.complete || onboarding.dismissed} />}

      <div className="grid gap-px overflow-hidden rounded-sm border border-carbon-800 bg-carbon-800 sm:grid-cols-2 lg:grid-cols-4">
        <Stat n={live.length} label="Units live" href="/dealer/inventory" />
        <Stat n={views} label="Listing views (all time)" href="/dealer/inventory?sort=views" />
        <Stat n={leads30} label="Leads, last 30 days" href={seesLeads ? "/dealer/leads" : "/dealer/analytics"} />
        <Stat n={newLeads} label="Leads to answer" href={seesLeads ? "/dealer/leads?status=new" : "/dealer/analytics"} highlight />
      </div>

      {live.length === 0 ? (
        <div className="card p-8 text-center">
          <p className="text-zinc-300">You don&apos;t have any units live yet.</p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <Link href="/dealer/inventory/new" className="btn-primary">Add a unit</Link>
            <Link href="/dealer/upload" className="btn-ghost">Upload a spreadsheet</Link>
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {seesLeads && <Panel title="Recent leads" link={{ href: "/dealer/leads", label: "All leads" }} empty="No leads yet. Units with photos and a fair price get the most enquiries.">
            {recentLeads.map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span className="min-w-0">
                  <span className="block truncate font-medium text-zinc-200">{l.name} {l.status === "new" && <span className="ml-1 rounded-sm bg-brand-500 px-1.5 text-[10px] font-bold uppercase text-white">New</span>}</span>
                  <span className="block truncate text-xs text-zinc-500">{l.listing ? `${l.listing.year} ${l.listing.make} ${l.listing.model}` : "General enquiry"}</span>
                </span>
                <span className="shrink-0 text-xs text-zinc-500">{ago(l.createdAt)}</span>
              </li>
            ))}
          </Panel>}

          <Panel title="Pricing vs. market" empty="">
            <li className="py-3 text-sm text-zinc-400">
              {rated.length ? (
                <>
                  <b className="text-white">{goodDeals}</b> of {rated.length} rated units show as a <b className="text-emerald-400">Good</b> or <b className="text-emerald-400">Great Deal</b>.
                  Buyers can filter by deal rating, so these get seen first.
                </>
              ) : (
                <>None of your units have enough comparable listings on Roost yet (at least 5 similar units), so they don&apos;t have deal ratings.</>
              )}
            </li>
            {highPriced.slice(0, 4).map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <Link href={`/dealer/inventory/${l.id}`} className="min-w-0 truncate text-zinc-200 hover:text-brand-400">{l.year} {l.model.make} {l.model.model} {l.trim}</Link>
                <span className="flex shrink-0 items-center gap-2">
                  <DealBadge deal={l.deal!} />
                  <span className="text-xs text-zinc-500">{cad(-l.savings)} over the median of {l.market?.status === "ok" ? l.market.count : ""} similar</span>
                </span>
              </li>
            ))}
          </Panel>

          {toFinish.length > 0 && (
            <Panel title={`Finish sled details (${toFinish.length})`} link={{ href: "/dealer/inventory?finish=1", label: "See all" }} empty="">
              <li className="py-2 text-xs text-zinc-500">We couldn&apos;t tell the exact model or track from your upload. Pick it so buyers see the right factory equipment.</li>
              {toFinish.slice(0, 6).map(({ r, why }) => (
                <li key={r.id} className="flex justify-between gap-3 py-2.5 text-sm">
                  <Link href={`/dealer/inventory/${r.id}`} className="min-w-0 truncate text-zinc-200 hover:text-brand-400">{r.year} {r.make} {r.model} {r.trim}{r.stockNumber && <span className="text-zinc-500"> · #{r.stockNumber}</span>}</Link>
                  <span className="shrink-0 text-xs text-brand-300">{FINISH_LABEL[why]}</span>
                </li>
              ))}
            </Panel>
          )}

          {noPhotos.length > 0 && (
            <Panel title={`No photos (${noPhotos.length})`} empty="">
              <li className="py-2 text-xs text-zinc-500">Listings with photos get far more clicks. Add a few to these.</li>
              {noPhotos.slice(0, 6).map((l) => (
                <li key={l.id} className="py-2.5 text-sm">
                  <Link href={`/dealer/inventory/${l.id}`} className="text-zinc-200 hover:text-brand-400">{l.year} {l.model.make} {l.model.model} {l.trim}{l.stockNumber && <span className="text-zinc-500"> · #{l.stockNumber}</span>}</Link>
                </li>
              ))}
            </Panel>
          )}

          {quiet.length > 0 && (
            <Panel title="Lots of views, no leads" empty="">
              <li className="py-2 text-xs text-zinc-500">People are looking but not asking. Check the price, photos and description.</li>
              {quiet.slice(0, 6).map((l) => (
                <li key={l.id} className="flex justify-between gap-3 py-2.5 text-sm">
                  <Link href={`/dealer/inventory/${l.id}`} className="min-w-0 truncate text-zinc-200 hover:text-brand-400">{l.year} {l.model.make} {l.model.model}</Link>
                  <span className="shrink-0 text-xs text-zinc-500">{num(l.views ?? 0)} views</span>
                </li>
              ))}
            </Panel>
          )}
        </div>
      )}
      <p className="text-xs text-zinc-600">
        Deal ratings compare your asking price with at least 5 similar listings on Roost (same model, year within one, similar hours/km). Units without enough comparables aren&apos;t rated.{" "}
        <Link href="/dealer/analytics" className="text-zinc-400 underline">See full analytics</Link>
      </p>
    </div>
  );
}

function ago(d: Date) {
  const mins = Math.round((Date.now() - d.getTime()) / 60_000);
  if (mins < 60) return `${mins}m ago`;
  if (mins < 60 * 24) return `${Math.round(mins / 60)}h ago`;
  return `${Math.round(mins / 1440)}d ago`;
}

function Stat({ n, label, href, highlight }: { n: number; label: string; href: string; highlight?: boolean }) {
  return (
    <Link href={href} className="bg-carbon-900 p-5 transition hover:bg-carbon-850">
      <div className={`font-display text-4xl font-bold italic tabular-nums ${highlight && n > 0 ? "text-brand-400" : "text-white"}`}>{num(n)}</div>
      <div className="eyebrow mt-1 text-zinc-500">{label}</div>
    </Link>
  );
}

function Panel({ title, link, empty, children }: { title: string; link?: { href: string; label: string }; empty: string; children: React.ReactNode }) {
  const items = Array.isArray(children) ? children.flat().filter(Boolean) : children ? [children] : [];
  return (
    <section className="card min-w-0 p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-white">{title}</h2>
        {link && <Link href={link.href} className="text-xs font-bold uppercase tracking-wider text-zinc-500 hover:text-white">{link.label} →</Link>}
      </div>
      {items.length ? <ul className="mt-2 divide-y divide-carbon-800">{children}</ul> : <p className="mt-3 text-sm text-zinc-500">{empty}</p>}
    </section>
  );
}

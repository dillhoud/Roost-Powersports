import Link from "next/link";
import { after } from "next/server";
import { copyPendingPhotos, photoCopyStatus } from "@/lib/photo-copy";
import { requireMember } from "@/lib/dealer-auth";
import { can, roleLabel } from "@/lib/dealer-roles";
import { prisma } from "@/lib/db";
import { dealerLogout } from "../actions";
import { dismissAnnouncement } from "../onboarding-actions";

// Gives background photo copying (started after saves and uploads) room to finish.
export const maxDuration = 60;

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const m = await requireMember();
  const dealer = m.dealer;
  const seesLeads = can(m.role, "view_leads");
  const who = m.user?.id ?? "owner";
  const [newLeads, photos, notices] = await Promise.all([
    seesLeads ? prisma.lead.count({ where: { dealerId: dealer.id, status: "new" } }) : 0,
    photoCopyStatus(dealer.id),
    // Announcements from Roost for this dealership that this person hasn't closed.
    prisma.announcementRecipient.findMany({
      where: { dealerId: dealer.id, NOT: { dismissedBy: { has: who } }, announcement: { channel: { in: ["app", "both"] }, showUntil: { gt: new Date() } } },
      orderBy: { createdAt: "desc" },
      take: 3,
      include: { announcement: { select: { id: true, title: true, body: true, link: true } } },
    }),
  ]);
  // Pick up any photo copying an earlier request didn't finish.
  if (photos.pending) after(() => copyPendingPhotos({ dealerId: dealer.id, budgetMs: 40_000 }).catch(() => {}));
  const nav = [
    { href: "/dealer", label: "Dashboard" },
    { href: "/dealer/analytics", label: "Analytics" },
    { href: "/dealer/inventory", label: "Inventory" },
    ...(can(m.role, "edit_listings") ? [{ href: "/dealer/inventory/new", label: "Add unit" }, { href: "/dealer/upload", label: "Upload CSV" }] : []),
    ...(seesLeads ? [{ href: "/dealer/leads", label: newLeads ? `Leads (${newLeads} new)` : "Leads" }] : []),
    ...(can(m.role, "manage_staff") ? [{ href: "/dealer/team", label: "Team" }] : []),
    { href: "/dealer/settings", label: "Settings" },
    { href: "/dealer/help", label: "Help" },
  ];
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-carbon-800 pb-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <span className="eyebrow rounded-sm bg-carbon-700 px-2 py-1 text-white" title={`Signed in as ${m.email}`}>
            {dealer.name}{m.user ? <span className="ml-1.5 text-zinc-400">· {m.name} ({roleLabel(m.role)})</span> : null}
          </span>
          <nav aria-label="Dealer portal" className="flex flex-wrap gap-x-5 gap-y-2">
            {nav.map((n) => (
              <Link key={n.href} href={n.href} className={`text-sm font-semibold uppercase tracking-wider hover:text-white ${n.label.includes("new)") ? "text-brand-400" : "text-zinc-400"}`}>
                {n.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-5">
          <Link href={`/dealers/${dealer.slug}`} className="text-xs font-bold uppercase tracking-wider text-zinc-500 hover:text-white">My public page ↗</Link>
          <form action={dealerLogout}>
            <button className="text-xs font-bold uppercase tracking-wider text-zinc-500 hover:text-white">Log out</button>
          </form>
        </div>
      </div>
      {notices.length > 0 && (
        <div className="mb-6 space-y-2">
          {notices.map(({ announcement: a }) => (
            <section key={a.id} aria-label="Message from Roost" className="card flex items-start gap-3 border-brand-500/40 p-4 text-sm">
              <div className="min-w-0 flex-1">
                <div className="eyebrow text-brand-400">From Roost</div>
                <h2 className="font-semibold text-white">{a.title}</h2>
                <p className="mt-1 whitespace-pre-wrap text-zinc-300">{a.body}</p>
                {a.link && (a.link.startsWith("/")
                  ? <Link href={a.link} className="mt-1 inline-block font-semibold text-brand-400 hover:underline">Open →</Link>
                  : <a href={a.link} rel="noopener noreferrer" target="_blank" className="mt-1 inline-block font-semibold text-brand-400 hover:underline">Open ↗</a>)}
              </div>
              <form action={dismissAnnouncement}>
                <input type="hidden" name="id" value={a.id} />
                <button aria-label={`Close: ${a.title}`} className="px-1 text-lg leading-none text-zinc-500 hover:text-white">×</button>
              </form>
            </section>
          ))}
        </div>
      )}
      {children}
    </div>
  );
}

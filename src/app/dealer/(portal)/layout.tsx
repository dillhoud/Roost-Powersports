import Link from "next/link";
import { after } from "next/server";
import { copyPendingPhotos, photoCopyStatus } from "@/lib/photo-copy";
import { requireMember } from "@/lib/dealer-auth";
import { can, roleLabel } from "@/lib/dealer-roles";
import { prisma } from "@/lib/db";
import { dealerLogout } from "../actions";

// Gives background photo copying (started after saves and uploads) room to finish.
export const maxDuration = 60;

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const m = await requireMember();
  const dealer = m.dealer;
  const seesLeads = can(m.role, "view_leads");
  const [newLeads, photos] = await Promise.all([seesLeads ? prisma.lead.count({ where: { dealerId: dealer.id, status: "new" } }) : 0, photoCopyStatus(dealer.id)]);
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
      {children}
    </div>
  );
}

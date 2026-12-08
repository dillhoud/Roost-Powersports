import Link from "next/link";
import { after } from "next/server";
import { copyPendingPhotos, photoCopyStatus } from "@/lib/photo-copy";
import { requireDealer } from "@/lib/dealer-auth";
import { prisma } from "@/lib/db";
import { dealerLogout } from "../actions";

// Gives background photo copying (started after saves and uploads) room to finish.
export const maxDuration = 60;

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const dealer = await requireDealer();
  const [newLeads, photos] = await Promise.all([prisma.lead.count({ where: { dealerId: dealer.id, status: "new" } }), photoCopyStatus(dealer.id)]);
  // Pick up any photo copying an earlier request didn't finish.
  if (photos.pending) after(() => copyPendingPhotos({ dealerId: dealer.id, budgetMs: 40_000 }).catch(() => {}));
  const nav = [
    { href: "/dealer", label: "Dashboard" },
    { href: "/dealer/inventory", label: "Inventory" },
    { href: "/dealer/inventory/new", label: "Add unit" },
    { href: "/dealer/upload", label: "Upload CSV" },
    { href: "/dealer/leads", label: newLeads ? `Leads (${newLeads} new)` : "Leads" },
    { href: "/dealer/settings", label: "Settings" },
  ];
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-carbon-800 pb-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <span className="eyebrow rounded-sm bg-carbon-700 px-2 py-1 text-white">{dealer.name}</span>
          <nav className="flex flex-wrap gap-x-5 gap-y-2">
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

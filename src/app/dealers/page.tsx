import type { Metadata } from "next";
import Link from "next/link";
import { hasDb, prisma } from "@/lib/db";
import { PROVINCES } from "@/lib/provinces";
import { VerifiedBadge } from "@/components/VerifiedBadge";

// Always current: dealers are added from the admin.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Powersports dealers", description: "Canadian powersports dealers on Roost and the inventory they have for sale." };

export default async function DealersIndex() {
  const dealers = hasDb
    ? await prisma.dealer.findMany({
        where: { active: true },
        orderBy: [{ province: "asc" }, { name: "asc" }],
        include: { _count: { select: { listings: { where: { status: { in: ["published", "pending_sale"] }, hidden: false } } } } },
      })
    : [];
  const byProvince = PROVINCES.map(([code, name]) => ({ code, name, list: dealers.filter((d) => d.province === code) })).filter((p) => p.list.length);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-5xl font-bold uppercase italic tracking-tight text-white">Dealers</h1>
          <p className="mt-1 text-zinc-500">Every machine on Roost is sold by a dealer.</p>
        </div>
        <Link href="/dealers/join" className="btn-ghost">Are you a dealer? List with us</Link>
      </div>
      {byProvince.length === 0 && <p className="card mt-8 p-8 text-center text-zinc-500">Dealers are joining now. Check back soon.</p>}
      {byProvince.map((p) => (
        <section key={p.code} className="mt-10">
          <h2 className="eyebrow mb-3 text-zinc-500">{p.name}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {p.list.map((d) => (
              <Link key={d.id} href={`/dealers/${d.slug}`} className="card p-5 transition hover:border-carbon-600">
                <div className="flex items-start gap-3">
                  {d.logoUrl && (
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-sm bg-white p-1">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={d.logoUrl} alt="" className="max-h-full max-w-full object-contain" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="font-semibold text-white">{d.name}</div>
                    <div className="text-sm text-zinc-500">{d.city}, {d.province}</div>
                  </div>
                </div>
                {d.verification === "verified" && <div className="mt-2"><VerifiedBadge /></div>}
                <div className="mt-3 text-xs font-bold uppercase tracking-wider text-brand-400">{d._count.listings} for sale →</div>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

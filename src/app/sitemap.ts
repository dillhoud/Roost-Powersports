import type { MetadataRoute } from "next";
import { CATALOG } from "@/data/catalog";
import { hasDb, prisma } from "@/lib/db";
import { siteUrl } from "@/lib/email";

// Rebuilt at most hourly.
export const revalidate = 3600;

const PAGES: [string, MetadataRoute.Sitemap[number]["changeFrequency"], number][] = [
  ["", "daily", 1],
  ["/listings", "hourly", 0.9],
  ["/listings?category=atv", "daily", 0.8],
  ["/listings?category=sxs", "daily", 0.8],
  ["/listings?category=snowmobile", "daily", 0.8],
  ["/listings?category=motorcycle", "daily", 0.8],
  ["/research", "weekly", 0.7],
  ["/compare", "monthly", 0.5],
  ["/issues", "weekly", 0.6],
  ["/deals", "daily", 0.6],
  ["/value", "monthly", 0.6],
  ["/dealers", "weekly", 0.6],
  ["/dealers/join", "monthly", 0.5],
  ["/dealers/plans", "monthly", 0.4],
  ["/about", "yearly", 0.3],
  ["/contact", "yearly", 0.3],
  ["/terms", "yearly", 0.2],
  ["/legal/dealer-agreement", "yearly", 0.2],
  ["/legal/acceptable-use", "yearly", 0.2],
  ["/legal/listing-rules", "yearly", 0.2],
  ["/legal/disclaimers", "yearly", 0.2],
  ["/privacy", "yearly", 0.2],
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const entries: MetadataRoute.Sitemap = [
    ...PAGES.map(([path, changeFrequency, priority]) => ({ url: `${base}${path}`, changeFrequency, priority })),
    ...CATALOG.map((m) => ({ url: `${base}/research/${m.slug}`, changeFrequency: "monthly" as const, priority: 0.6 })),
  ];
  if (!hasDb) return entries;
  try {
    // Real, visible dealer inventory only; sample listings aren't indexed.
    const [listings, dealers] = await Promise.all([
      prisma.listing.findMany({
        where: { status: { in: ["published", "pending_sale"] }, hidden: false, dealer: { active: true } },
        select: { id: true, updatedAt: true },
        orderBy: { updatedAt: "desc" },
        take: 45000,
      }),
      prisma.dealer.findMany({ where: { active: true }, select: { slug: true, updatedAt: true } }),
    ]);
    entries.push(
      ...listings.map((l) => ({ url: `${base}/listings/${l.id}`, lastModified: l.updatedAt, changeFrequency: "daily" as const, priority: 0.7 })),
      ...dealers.map((d) => ({ url: `${base}/dealers/${d.slug}`, lastModified: d.updatedAt, changeFrequency: "weekly" as const, priority: 0.5 })),
    );
  } catch {
    // Database unreachable: still serve the static part.
  }
  return entries;
}

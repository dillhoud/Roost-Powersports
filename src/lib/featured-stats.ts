import "server-only";
import type { FeaturedPlacement } from "@prisma/client";
import { prisma } from "./db";

export const FEATURE_METRICS = [
  ["impressions", "Impressions"],
  ["views", "Views"],
  ["saves", "Saves"],
  ["compares", "Compare adds"],
  ["leads", "Enquiries"],
  ["phone", "Phone clicks"],
  ["email", "Email clicks"],
] as const;
export type FeatureMetric = (typeof FEATURE_METRICS)[number][0];
export type Counts = Record<FeatureMetric, number>;

const EVENT_FOR: Record<string, FeatureMetric> = { listing_view: "views", listing_save: "saves", compare_add: "compares", lead_submit: "leads", phone_click: "phone", email_click: "email" };

async function countsFor(listingId: string, placement: string, from: Date, to: Date, withImpressions: boolean): Promise<Counts> {
  const out: Counts = { impressions: 0, views: 0, saves: 0, compares: 0, leads: 0, phone: 0, email: 0 };
  if (to <= from) return out;
  const [rows, impressions] = await Promise.all([
    prisma.analyticsEvent.groupBy({ by: ["name"], where: { listingId, name: { in: Object.keys(EVENT_FOR) }, createdAt: { gte: from, lt: to } }, _count: true }),
    withImpressions
      ? prisma.analyticsEvent.count({ where: { listingId, name: "featured_impression", props: { path: ["placement"], equals: placement }, createdAt: { gte: from, lt: to } } })
      : 0,
  ]);
  for (const r of rows) out[EVENT_FOR[r.name]] += r._count;
  out.impressions = impressions;
  return out;
}

export interface PlacementStats {
  from: Date;
  to: Date;
  days: number;
  during: Counts;
  /** The same number of days just before it started (no impressions: it wasn't featured). */
  before: Counts;
}

/**
 * What happened while a placement ran, next to the same length of time just before. All of the
 * unit's activity counts (not only clicks from the placement), so it's a comparison, not proof.
 */
export async function placementStats(p: Pick<FeaturedPlacement, "listingId" | "placement" | "startsAt" | "endsAt" | "endedAt">, now = new Date()): Promise<PlacementStats | null> {
  if (p.startsAt > now) return null;
  const ends = [p.endsAt, p.endedAt, now].filter((d): d is Date => !!d);
  const to = new Date(Math.min(...ends.map((d) => d.getTime())));
  const length = Math.max(0, to.getTime() - p.startsAt.getTime());
  const beforeFrom = new Date(p.startsAt.getTime() - length);
  const [during, before] = await Promise.all([countsFor(p.listingId, p.placement, p.startsAt, to, true), countsFor(p.listingId, p.placement, beforeFrom, p.startsAt, false)]);
  return { from: p.startsAt, to, days: Math.max(1, Math.round(length / 86_400_000)), during, before };
}

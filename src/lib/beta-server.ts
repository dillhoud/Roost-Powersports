import "server-only";
import type { Dealer } from "@prisma/client";
import { prisma } from "./db";
import { betaStage, type BetaRow } from "./beta-stage";
import { statusHasAccess } from "./dealer-status";
import { onboardingProgress, STEPS, type OnboardingFacts } from "./onboarding";
import { onboardingFactsFor } from "./onboarding-server";
import { daysAgo } from "./format";

const PROFILE_STEPS = new Set(["profile", "logo", "contact"]);
const LIVE = ["published", "pending_sale"] as const;

export interface BetaDealer extends BetaRow {
  dealer: Dealer;
  facts: OnboardingFacts;
  percent: number;
  nextStep: string | null;
  firstPublishedAt: Date | null;
  inviteOpened: boolean;
}

/** Every dealer's beta facts from real data: stage, setup, inventory, leads and imports. */
export async function loadBetaDealers(): Promise<BetaDealer[]> {
  const now = new Date();
  const [dealers, live, firstLive, leads, failed, openedInvites] = await Promise.all([
    prisma.dealer.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.listing.groupBy({ by: ["dealerId"], where: { status: { in: [...LIVE] } }, _count: true }),
    prisma.$queryRaw<{ dealerId: string; at: Date }[]>`SELECT l."dealerId", MIN(e."createdAt") AS at FROM "ListingEvent" e JOIN "Listing" l ON l.id = e."listingId" WHERE e."toStatus" = 'published' GROUP BY l."dealerId"`,
    prisma.lead.findMany({ where: { createdAt: { gte: daysAgo(30) } }, select: { dealerId: true, createdAt: true } }),
    prisma.importLog.groupBy({ by: ["dealerId"], where: { status: "failed", createdAt: { gte: daysAgo(30) } }, _count: true }),
    prisma.authToken.findMany({ where: { kind: "invite", openedAt: { not: null } }, select: { dealerId: true }, distinct: ["dealerId"] }),
  ]);
  const facts = await onboardingFactsFor(dealers);
  const liveBy = new Map(live.map((r) => [r.dealerId, r._count]));
  const firstBy = new Map(firstLive.map((r) => [r.dealerId, r.at]));
  const failedBy = new Map(failed.map((r) => [r.dealerId, r._count]));
  const opened = new Set(openedInvites.map((t) => t.dealerId));
  const d7 = daysAgo(7);
  const leads7 = new Map<string, number>();
  const leads30 = new Map<string, number>();
  for (const l of leads) {
    leads30.set(l.dealerId, (leads30.get(l.dealerId) ?? 0) + 1);
    if (l.createdAt >= d7) leads7.set(l.dealerId, (leads7.get(l.dealerId) ?? 0) + 1);
  }
  return dealers.map((d) => {
    const f = facts.get(d.id)!;
    const p = onboardingProgress(f);
    const registered = Boolean(d.passwordHash);
    const row: Omit<BetaRow, "stage"> = {
      id: d.id,
      status: d.status,
      hasAccess: statusHasAccess(d.status),
      registeredAt: d.registeredAt ?? (registered ? d.createdAt : null),
      listings: f.listings,
      everPublished: f.published,
      live: liveBy.get(d.id) ?? 0,
      leads7: leads7.get(d.id) ?? 0,
      leads30: leads30.get(d.id) ?? 0,
      failedImports30: failedBy.get(d.id) ?? 0,
      setupComplete: p.complete,
    };
    const stage = betaStage({
      status: d.status,
      registered,
      inviteOpened: opened.has(d.id),
      profileDone: p.steps.filter((s) => PROFILE_STEPS.has(s.id)).every((s) => s.done),
      setupComplete: p.complete,
      listings: row.listings,
      everPublished: row.everPublished,
      live: row.live,
      lastSeenAt: d.lastSeenAt ?? d.lastLoginAt,
      now,
    });
    return { ...row, stage, dealer: d, facts: f, percent: p.percent, nextStep: p.next?.label ?? null, firstPublishedAt: firstBy.get(d.id) ?? null, inviteOpened: opened.has(d.id) };
  });
}

export { STEPS };

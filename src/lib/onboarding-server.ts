import "server-only";
import { after } from "next/server";
import type { Dealer, Prisma } from "@prisma/client";
import { prisma } from "./db";
import { asOnboarding, newlyDone, onboardingProgress, type OnboardingFacts } from "./onboarding";

const PUBLISHED = ["published", "pending_sale", "sold"] as const;

/** Onboarding facts for many dealers in four queries (admin beta metrics). */
export async function onboardingFactsFor(dealers: Dealer[]): Promise<Map<string, OnboardingFacts>> {
  const ids = dealers.map((d) => d.id);
  const [staff, listings, published, everLive, emailed] = await Promise.all([
    prisma.dealerUser.groupBy({ by: ["dealerId"], where: { dealerId: { in: ids } }, _count: true }),
    prisma.listing.groupBy({ by: ["dealerId"], where: { dealerId: { in: ids } }, _count: true }),
    prisma.listing.groupBy({ by: ["dealerId"], where: { dealerId: { in: ids }, status: { in: [...PUBLISHED] } }, _count: true }),
    // Units that were live once but have since been archived still count as "published".
    prisma.listingEvent.findMany({ where: { toStatus: "published", listing: { dealerId: { in: ids } } }, select: { listing: { select: { dealerId: true } } }, distinct: ["listingId"] }),
    prisma.lead.findMany({ where: { dealerId: { in: ids }, emailed: true }, select: { dealerId: true }, distinct: ["dealerId"] }),
  ]);
  const leadEmailed = new Set(emailed.map((e) => e.dealerId));
  const n = (rows: { dealerId: string; _count: number }[]) => new Map(rows.map((r) => [r.dealerId, r._count]));
  const [s, l, p] = [n(staff), n(listings), n(published)];
  const ever = new Map<string, number>();
  for (const e of everLive) ever.set(e.listing.dealerId, (ever.get(e.listing.dealerId) ?? 0) + 1);
  return new Map(
    dealers.map((d) => [
      d.id,
      {
        about: d.about, hours: d.hours, website: d.website, publicEmail: d.publicEmail, logoUrl: d.logoUrl, phone: d.phone, street: d.street,
        postalCode: d.postalCode, leadEmail: d.leadEmail, leadCc: d.leadCc, staff: s.get(d.id) ?? 0, listings: l.get(d.id) ?? 0,
        published: Math.max(p.get(d.id) ?? 0, ever.get(d.id) ?? 0), leadEmailed: leadEmailed.has(d.id), state: asOnboarding(d.onboarding),
      },
    ]),
  );
}

/** One dealer's checklist. Also notes, after the response, any steps that just became complete. */
export async function loadOnboarding(dealer: Dealer) {
  const facts = (await onboardingFactsFor([dealer])).get(dealer.id)!;
  const done = newlyDone(facts, new Date());
  if (done) {
    try {
      after(() => prisma.dealer.update({ where: { id: dealer.id }, data: { onboarding: { ...facts.state, done } as Prisma.InputJsonValue } }).then(() => undefined, () => undefined));
    } catch {
      // not in a request
    }
  }
  return onboardingProgress(facts);
}

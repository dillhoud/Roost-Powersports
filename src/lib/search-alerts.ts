import "server-only";
import { prisma } from "./db";
import { sendEmail, siteUrl } from "./email";
import { cad, num } from "./format";
import { getInventory } from "./inventory";
import { matching, newSince } from "./saved-search";
import { alertSig } from "./alert-links";
import type { Listing } from "./listings";

const MAX_IN_EMAIL = 10;

export function alertEmail(name: string, query: string, fresh: Listing[], searchId: string) {
  const base = siteUrl();
  const lines = fresh.slice(0, MAX_IN_EMAIL).map(
    (l) => `• ${l.year} ${l.model.make} ${l.model.model} ${l.trim}`.trimEnd() +
      ` — ${cad(l.price)}${l.condition === "new" ? "" : `, ${num(l.usage)} ${l.usageUnit}`}, ${l.seller} (${l.city.name}, ${l.city.province})\n  ${base}/listings/${l.id}?src=alert`,
  );
  return {
    subject: `${fresh.length} new match${fresh.length > 1 ? "es" : ""} for "${name}" on Roost`,
    text: [
      `New dealer listings match your saved search "${name}":`,
      "",
      ...lines,
      fresh.length > MAX_IN_EMAIL ? `\n…and ${fresh.length - MAX_IN_EMAIL} more.` : "",
      "",
      `See every match: ${base}/listings?${query}`,
      "",
      `You're getting this because you saved this search with email alerts on Roost.`,
      `Pause these alerts: ${base}/account/alerts?s=${searchId}&sig=${alertSig(searchId)}`,
      `Manage all saved searches: ${base}/account`,
    ].join("\n"),
  };
}

/**
 * Emails each active saved search about listings that went live since its last check.
 * A search is only marked checked once its email is sent (or there was nothing new),
 * so a failed send is retried next run.
 */
export async function runSearchAlerts(now = new Date()) {
  const inventory = await getInventory();
  const searches = await prisma.savedSearch.findMany({
    where: { paused: false, alertsConsentAt: { not: null }, buyer: { verifiedAt: { not: null } } },
    include: { buyer: { select: { email: true } } },
  });
  let emailed = 0, failed = 0;
  for (const s of searches) {
    const fresh = newSince(matching(inventory, s.query), s.lastCheckedAt);
    if (!fresh.length) {
      await prisma.savedSearch.update({ where: { id: s.id }, data: { lastCheckedAt: now } });
      continue;
    }
    const mail = alertEmail(s.name, s.query, fresh, s.id);
    if (await sendEmail({ kind: "alert", to: s.buyer.email, ...mail })) {
      emailed++;
      await prisma.savedSearch.update({ where: { id: s.id }, data: { lastCheckedAt: now, lastNotifiedAt: now } });
    } else failed++;
  }
  return { searches: searches.length, emailed, failed };
}

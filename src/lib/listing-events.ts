import { prisma } from "./db";
import { observePrices } from "./price-observe";

export type Actor = "dealer" | "admin" | "import";

/** Adds a line to a listing's history. Never fails the caller's request. */
export async function logEvent(listingId: string, actor: Actor, action: string, from = "", to = "", note = "") {
  await prisma.listingEvent.create({ data: { listingId, actor, action, fromStatus: from, toStatus: to, note: note.slice(0, 500) } }).catch((e) => console.error("Listing history write failed", e));
  // Every listing write logs an event, so this is where asking prices get recorded for price intelligence.
  await observePrices([listingId]);
}

export async function logEvents(rows: { listingId: string; actor: Actor; action: string; fromStatus?: string; toStatus?: string; note?: string }[]) {
  if (!rows.length) return;
  await prisma.listingEvent.createMany({ data: rows }).catch((e) => console.error("Listing history write failed", e));
  await observePrices([...new Set(rows.map((r) => r.listingId))]);
}

import { prisma } from "./db";
import { observePrices } from "./price-observe";
import { endPlacements } from "./featured";
import { isSearchable } from "./listing-status";

const STATUS_WORD: Record<string, string> = { sold: "sold", paused: "paused by the dealer", archived: "archived", draft: "moved to drafts", rejected: "rejected", pending_review: "sent back to review" };
/** A unit that stops being for sale can't stay featured. */
async function endIfOffSale(rows: { listingId: string; toStatus?: string }[]) {
  const off = rows.filter((r) => r.toStatus && !isSearchable(r.toStatus));
  for (const to of new Set(off.map((r) => r.toStatus!))) await endPlacements(off.filter((r) => r.toStatus === to).map((r) => r.listingId), `Unit ${STATUS_WORD[to] ?? to}`);
}

export type Actor = "dealer" | "admin" | "import";

/** Adds a line to a listing's history. Never fails the caller's request. */
export async function logEvent(listingId: string, actor: Actor, action: string, from = "", to = "", note = "") {
  await prisma.listingEvent.create({ data: { listingId, actor, action, fromStatus: from, toStatus: to, note: note.slice(0, 500) } }).catch((e) => console.error("Listing history write failed", e));
  // Every listing write logs an event, so this is where asking prices get recorded for price intelligence.
  await observePrices([listingId]);
  await endIfOffSale([{ listingId, toStatus: to }]);
}

export async function logEvents(rows: { listingId: string; actor: Actor; action: string; fromStatus?: string; toStatus?: string; note?: string }[]) {
  if (!rows.length) return;
  await prisma.listingEvent.createMany({ data: rows }).catch((e) => console.error("Listing history write failed", e));
  await observePrices([...new Set(rows.map((r) => r.listingId))]);
  await endIfOffSale(rows);
}

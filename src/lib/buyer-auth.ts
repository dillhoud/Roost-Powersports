import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import type { Buyer } from "@prisma/client";
import { hasDb, prisma } from "./db";
import { sessionSignature, signaturesMatch } from "./passwords";

/**
 * Buyer accounts: no passwords. A buyer types their email, gets a one-time link, and the link signs
 * them in on this browser. Separate cookie and signing context from dealer and admin sessions.
 */
const COOKIE = "roost_buyer";
const MAX_AGE = 60 * 60 * 24 * 90; // 90 days
export const LINK_MINUTES = 30;

export function buyerLoginEnabled() {
  return Boolean(process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD) && hasDb;
}

const key = () => `roost-buyer:${process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD}`;
export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

/** Only same-site paths are allowed as the place to land after signing in. */
export function safeNext(next: string | null | undefined) {
  const n = String(next ?? "");
  return /^\/(?!\/)[\w\-/?=&%.#]*$/.test(n) && !n.startsWith("/account/verify") ? n.slice(0, 300) : "/account";
}

/** Creates a one-time sign-in token for an email; returns the raw token (only its hash is stored). */
export async function createLoginToken(email: string, next: string) {
  const token = randomBytes(32).toString("base64url");
  await prisma.buyerLoginToken.create({
    data: { email, tokenHash: hashToken(token), next: safeNext(next), expiresAt: new Date(Date.now() + LINK_MINUTES * 60_000) },
  });
  return token;
}

/** Uses a token once. Returns the buyer (created on first sign-in) and where to go, or null. */
export async function redeemLoginToken(token: string) {
  const row = await prisma.buyerLoginToken.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!row || row.usedAt || row.expiresAt < new Date()) return null;
  // Mark used first; a second click on the same link fails.
  const claimed = await prisma.buyerLoginToken.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } });
  if (claimed.count !== 1) return null;
  const now = new Date();
  const buyer = await prisma.buyer.upsert({
    where: { email: row.email },
    create: { email: row.email, verifiedAt: now, lastLoginAt: now },
    update: { lastLoginAt: now, verifiedAt: undefined },
  });
  if (!buyer.verifiedAt) await prisma.buyer.update({ where: { id: buyer.id }, data: { verifiedAt: now } });
  return { buyer, next: row.next };
}

export async function startBuyerSession(b: Pick<Buyer, "id" | "sessionSalt">) {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE;
  (await cookies()).set(COOKIE, `${b.id}.${exp}.${sessionSignature(key(), b.id, exp, b.sessionSalt)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function endBuyerSession() {
  (await cookies()).delete(COOKIE);
}

/** The signed-in buyer, or null. Cached per request. */
export const currentBuyer = cache(async (): Promise<Buyer | null> => {
  // Read cookies first, even when sign-in is off, so pages using this are always rendered per
  // request (otherwise a build without SESSION_SECRET pre-renders them as static).
  const jar = await cookies();
  if (!buyerLoginEnabled()) return null;
  const raw = jar.get(COOKIE)?.value;
  if (!raw) return null;
  const [id, expStr, sig] = raw.split(".");
  const exp = Number(expStr);
  if (!id || !sig || !(exp > Date.now() / 1000)) return null;
  const buyer = await prisma.buyer.findUnique({ where: { id } });
  if (!buyer || !buyer.verifiedAt) return null;
  return signaturesMatch(sessionSignature(key(), id, exp, buyer.sessionSalt), sig) ? buyer : null;
});

/** Listing ids the signed-in buyer has saved (empty when signed out). */
export async function savedIds(): Promise<Set<string>> {
  const b = await currentBuyer();
  if (!b) return new Set();
  const rows = await prisma.savedListing.findMany({ where: { buyerId: b.id, listingId: { not: null } }, select: { listingId: true } });
  return new Set(rows.map((r) => r.listingId!));
}

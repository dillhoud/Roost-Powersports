import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "./db";

export type TokenKind = "invite" | "reset";
export const TOKEN_TTL: Record<TokenKind, number> = { invite: 7 * 86_400_000, reset: 60 * 60_000 };

const hash = (t: string) => createHash("sha256").update(t).digest("hex");

/** A new single-use link token for a dealership login or a staff account. Older unused ones of the same kind stop working. */
export async function issueToken(kind: TokenKind, who: { dealerId?: string; userId?: string }) {
  const where = who.userId ? { userId: who.userId } : { dealerId: who.dealerId };
  await prisma.authToken.updateMany({ where: { ...where, kind, usedAt: null, supersededAt: null }, data: { supersededAt: new Date() } });
  const token = randomBytes(32).toString("base64url");
  await prisma.authToken.create({ data: { kind, tokenHash: hash(token), dealerId: who.userId ? null : (who.dealerId ?? null), userId: who.userId ?? null, expiresAt: new Date(Date.now() + TOKEN_TTL[kind]) } });
  return token;
}

/** The token's record if it's valid right now (doesn't use it up). For showing the form. */
export async function peekToken(kind: TokenKind, token: string) {
  if (!token || token.length > 100) return null;
  const t = await prisma.authToken.findUnique({ where: { tokenHash: hash(token) } });
  return t && t.kind === kind && !t.usedAt && !t.supersededAt && t.expiresAt > new Date() ? t : null;
}

/** Notes the first time a still-valid invitation link is opened. */
export async function markOpened(id: string) {
  await prisma.authToken.updateMany({ where: { id, openedAt: null }, data: { openedAt: new Date() } }).catch(() => undefined);
}

/** Uses the token up. Returns its record only for the one request that got there first. */
export async function consumeToken(kind: TokenKind, token: string) {
  const t = await peekToken(kind, token);
  if (!t) return null;
  const { count } = await prisma.authToken.updateMany({ where: { id: t.id, usedAt: null, supersededAt: null }, data: { usedAt: new Date() } });
  return count === 1 ? t : null;
}

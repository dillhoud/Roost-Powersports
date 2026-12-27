import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Dealer } from "@prisma/client";
import { hasDb, prisma } from "./db";
import { sessionSignature, signaturesMatch } from "./passwords";

export { hashPassword, verifyPassword, tempPassword, MIN_PASSWORD } from "./passwords";

const COOKIE = "roost_dealer";
/**
 * A harmless, readable "a dealer is logged in on this browser" flag, so the public header can
 * show a dashboard link without making every page read the session. Grants nothing by itself:
 * every dealer page and action still checks the signed session.
 */
export const DEALER_HINT_COOKIE = "roost_dealer_ui";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

/** Dealer login needs a signing key: SESSION_SECRET, or one derived from ADMIN_PASSWORD. */
export function dealerLoginEnabled() {
  return Boolean(process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD) && hasDb;
}

function key() {
  return process.env.SESSION_SECRET || `roost-dealer:${process.env.ADMIN_PASSWORD}`;
}

export async function startDealerSession(d: Pick<Dealer, "id" | "passwordHash">) {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE;
  (await cookies()).set(COOKIE, `${d.id}.${exp}.${sessionSignature(key(), d.id, exp, d.passwordHash ?? "")}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
  (await cookies()).set(DEALER_HINT_COOKIE, "1", { httpOnly: false, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: MAX_AGE });
}

export async function endDealerSession() {
  const jar = await cookies();
  jar.delete(COOKIE);
  jar.delete(DEALER_HINT_COOKIE);
}

/** The logged-in dealer, or null. Cached per request. */
export const currentDealer = cache(async (): Promise<Dealer | null> => {
  if (!dealerLoginEnabled()) return null;
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const [id, expStr, sig] = raw.split(".");
  const exp = Number(expStr);
  if (!id || !sig || !(exp > Date.now() / 1000)) return null;
  const dealer = await prisma.dealer.findUnique({ where: { id } });
  if (!dealer || !dealer.active || !dealer.passwordHash) return null;
  return signaturesMatch(sessionSignature(key(), id, exp, dealer.passwordHash), sig) ? dealer : null;
});

/** Call at the top of every dealer page AND every dealer server action. */
export async function requireDealer(): Promise<Dealer> {
  const d = await currentDealer();
  if (!d) redirect("/dealer/login");
  return d;
}

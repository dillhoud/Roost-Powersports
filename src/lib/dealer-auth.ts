import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { statusHasAccess } from "./dealer-status";
import type { Dealer, DealerUser } from "@prisma/client";
import { can, type Permission, type Role } from "./dealer-roles";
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
/** Sessions end after 14 days; changing the password, or Roost suspending the dealer, ends them sooner. */
const MAX_AGE = 60 * 60 * 24 * 14;

/** Dealer login needs a signing key: SESSION_SECRET, or one derived from ADMIN_PASSWORD. */
export function dealerLoginEnabled() {
  return Boolean(process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD) && hasDb;
}

function key() {
  return process.env.SESSION_SECRET || `roost-dealer:${process.env.ADMIN_PASSWORD}`;
}

/** Staff sessions use "u-<userId>" where the owner's session uses the dealer id. */
const STAFF = "u-";

export async function startDealerSession(d: Pick<Dealer, "id" | "passwordHash">) {
  await setSession(d.id, d.passwordHash);
}

export async function startStaffSession(u: Pick<DealerUser, "id" | "passwordHash">) {
  await setSession(`${STAFF}${u.id}`, u.passwordHash);
}

async function setSession(id: string, hash: string | null) {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE;
  (await cookies()).set(COOKIE, `${id}.${exp}.${sessionSignature(key(), id, exp, hash ?? "")}`, {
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

/** Who is signed in to the dealer portal: the dealership, their role, and (for staff) their account. */
export interface Member {
  dealer: Dealer;
  role: Role;
  /** null for the dealership's own (owner) login */
  user: DealerUser | null;
  name: string;
  email: string;
}

/** The signed-in dealer portal user, or null. Cached per request. */
export const currentMember = cache(async (): Promise<Member | null> => {
  const jar = await cookies(); // first, so callers always render per request
  if (!dealerLoginEnabled()) return null;
  const raw = jar.get(COOKIE)?.value;
  if (!raw) return null;
  const [id, expStr, sig] = raw.split(".");
  const exp = Number(expStr);
  if (!id || !sig || !(exp > Date.now() / 1000)) return null;
  if (id.startsWith(STAFF)) {
    const user = await prisma.dealerUser.findUnique({ where: { id: id.slice(STAFF.length) }, include: { dealer: true } });
    if (!user || !user.active || !user.passwordHash || !user.dealer.active || !statusHasAccess(user.dealer.status)) return null;
    if (!signaturesMatch(sessionSignature(key(), id, exp, user.passwordHash), sig)) return null;
    const { dealer, ...rest } = user;
    return { dealer, role: user.role, user: rest, name: user.name || user.email, email: user.email };
  }
  const dealer = await prisma.dealer.findUnique({ where: { id } });
  if (!dealer || !dealer.active || !statusHasAccess(dealer.status) || !dealer.passwordHash) return null;
  if (!signaturesMatch(sessionSignature(key(), id, exp, dealer.passwordHash), sig)) return null;
  return { dealer, role: "owner", user: null, name: dealer.name, email: dealer.email };
});

/** The signed-in dealership (any role), or null. */
export const currentDealer = cache(async (): Promise<Dealer | null> => (await currentMember())?.dealer ?? null);

/** Call at the top of every dealer page AND every dealer server action. Any role. */
export async function requireDealer(): Promise<Dealer> {
  return (await requireMember()).dealer;
}

/**
 * Signed-in portal user who has `perm` (if given). Pages and actions without the permission are
 * sent to the dashboard with a notice; the server check is what protects the data.
 */
export async function requireMember(perm?: Permission): Promise<Member> {
  const m = await currentMember();
  if (!m) {
    // A cookie that no longer works means the session ended (expired, password changed, account switched off).
    redirect((await cookies()).has(COOKIE) ? "/dealer/login?expired=1" : "/dealer/login");
  }
  if (perm && !can(m.role, perm)) redirect(`/dealer?denied=${perm}`);
  markSeen(m.dealer);
  return m;
}

/** Weekly-active-dealer counts: note portal use at most once an hour, after the response. */
function markSeen(d: Dealer) {
  if (d.lastSeenAt && Date.now() - d.lastSeenAt.getTime() < 3_600_000) return;
  try {
    after(() => prisma.dealer.update({ where: { id: d.id }, data: { lastSeenAt: new Date() } }).then(() => undefined, () => undefined));
  } catch {
    // Outside a request (tests, scripts): nothing to record.
  }
}

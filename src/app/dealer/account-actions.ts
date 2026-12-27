"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { dealerLoginEnabled, hashPassword, MIN_PASSWORD, startDealerSession } from "@/lib/dealer-auth";
import { consumeToken, issueToken, peekToken } from "@/lib/auth-tokens";
import { sendEmail, siteUrl } from "@/lib/email";
import { clientIp, overLimit } from "@/lib/rate-limit";
import { audit } from "@/lib/audit";
import { statusHasAccess } from "@/lib/dealer-status";

export interface AccountState {
  error?: string;
  ok?: string;
}

const SENT = "If that email belongs to a Roost dealer login, we've sent a link to reset the password. It works for one hour.";

/**
 * "Forgot password": emails a one-hour, single-use link. The answer is the same whether or not
 * the email has an account, so the form can't be used to find out who's on Roost.
 */
export async function requestPasswordReset(_prev: AccountState, fd: FormData): Promise<AccountState> {
  if (!dealerLoginEnabled()) return { error: "Dealer login isn't switched on yet." };
  const email = String(fd.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter the email you log in with." };
  if ((await overLimit(`reset:ip:${await clientIp()}`, 10, 3600)) || (await overLimit(`reset:email:${email}`, 3, 3600))) {
    return { ok: SENT };
  }
  const dealer = await prisma.dealer.findUnique({ where: { email } });
  const staff = dealer ? null : await prisma.dealerUser.findUnique({ where: { email }, include: { dealer: true } });
  const d = dealer ?? staff?.dealer;
  // Only accounts that could log in get a link (not paused staff or switched-off dealers).
  if (d && d.active && statusHasAccess(d.status) && (!staff || staff.active)) {
    const token = await issueToken("reset", dealer ? { dealerId: dealer.id } : { userId: staff!.id });
    await sendEmail({
      kind: "reset",
      to: email,
      subject: "Reset your Roost dealer password",
      text: `Someone (hopefully you) asked to reset the password for ${email} on Roost.\n\nChoose a new password here (the link works once, for one hour):\n${siteUrl()}/dealer/reset?token=${token}\n\nIf you didn't ask, ignore this email: your password hasn't changed.`,
    });
    await audit(email, "password.reset_requested", { type: dealer ? "dealer" : "staff", id: dealer?.id ?? staff!.id, dealerId: d.id });
  }
  return { ok: SENT };
}

function checkNewPassword(fd: FormData): string | { error: string } {
  const pw = String(fd.get("password") ?? "");
  if (pw.length < MIN_PASSWORD) return { error: `Use at least ${MIN_PASSWORD} characters.` };
  if (pw.length > 200) return { error: "That password is too long." };
  if (pw !== String(fd.get("confirm") ?? "")) return { error: "The two passwords don't match." };
  return pw;
}

/** Sets a new password from a reset link. The new hash ends every other session for the account. */
export async function resetPassword(_prev: AccountState, fd: FormData): Promise<AccountState> {
  if (await overLimit(`reset-use:ip:${await clientIp()}`, 20, 3600)) return { error: "Too many attempts. Try again later." };
  const pw = checkNewPassword(fd);
  if (typeof pw !== "string") return pw;
  const t = await consumeToken("reset", String(fd.get("token") ?? ""));
  if (!t) return { error: "This link has expired or was already used. Ask for a new one." };
  const passwordHash = await hashPassword(pw);
  if (t.userId) {
    const u = await prisma.dealerUser.update({ where: { id: t.userId }, data: { passwordHash } });
    await audit(u.email, "password.reset", { type: "staff", id: u.id, dealerId: u.dealerId });
  } else if (t.dealerId) {
    const d = await prisma.dealer.update({ where: { id: t.dealerId }, data: { passwordHash } });
    await audit(d.email, "password.reset", { type: "dealer", id: d.id, dealerId: d.id });
  }
  redirect("/dealer/login?reset=1");
}

/**
 * Accepting an invitation: the dealer sets their password, agrees to the dealer agreement, and
 * their account moves from "invited" to "beta". Admins can change the status later.
 */
export async function acceptInvite(_prev: AccountState, fd: FormData): Promise<AccountState> {
  if (await overLimit(`invite:ip:${await clientIp()}`, 20, 3600)) return { error: "Too many attempts. Try again later." };
  if (fd.get("agree") !== "on") return { error: "Please confirm you've read the dealer agreement and listing rules." };
  const pw = checkNewPassword(fd);
  if (typeof pw !== "string") return pw;
  const token = String(fd.get("token") ?? "");
  const peek = await peekToken("invite", token);
  const dealer = peek?.dealerId ? await prisma.dealer.findUnique({ where: { id: peek.dealerId } }) : null;
  if (!peek || !dealer || !["invited", "approved", "beta", "active"].includes(dealer.status)) {
    return { error: "This invitation has expired or was already used. Ask Roost for a new one." };
  }
  const t = await consumeToken("invite", token);
  if (!t) return { error: "This invitation has expired or was already used. Ask Roost for a new one." };
  const updated = await prisma.dealer.update({
    where: { id: dealer.id },
    data: { passwordHash: await hashPassword(pw), status: dealer.status === "invited" ? "beta" : dealer.status, active: true, lastLoginAt: new Date(), lastSeenAt: new Date(), registeredAt: dealer.registeredAt ?? new Date() },
  });
  await audit(dealer.email, "dealer.invite_accepted", { type: "dealer", id: dealer.id, dealerId: dealer.id, details: { agreed: "dealer agreement, acceptable use, listing rules" } });
  await startDealerSession(updated);
  redirect("/dealer?welcome=1");
}


"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { recordEvent } from "@/lib/analytics";
import { hasDb, prisma } from "@/lib/db";
import { sendEmail, siteUrl } from "@/lib/email";
import { isEmail } from "@/lib/lead-input";
import { throttled } from "@/lib/throttle";
import { PUBLIC_PAGE } from "@/lib/listing-status";
import { LINK_MINUTES, buyerLoginEnabled, createLoginToken, currentBuyer, endBuyerSession, redeemLoginToken, safeNext, startBuyerSession } from "@/lib/buyer-auth";
import { MAX_SAVED_SEARCHES, cleanQuery, describeSearch } from "@/lib/saved-search";
import { verifyAlertLink } from "@/lib/alert-links";

export interface LoginState {
  sent?: string;
  error?: string;
}

/** Step 1: email a one-time sign-in link. The answer is the same whether or not the email has an account. */
export async function requestLogin(_prev: LoginState, fd: FormData): Promise<LoginState> {
  if (String(fd.get("website") ?? "")) return { sent: "your inbox" }; // honeypot
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  if (!isEmail(email)) return { error: "Please enter a valid email address." };
  if (!buyerLoginEnabled()) return { error: "Sign-in isn't available right now." };
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) return { error: "Sign-in emails aren't set up yet. Please try again soon." };
  if (await throttled("buyer-login", 5)) return { error: "Too many sign-in requests. Please wait a few minutes." };
  const recent = await prisma.buyerLoginToken.count({ where: { email, createdAt: { gte: new Date(Date.now() - 10 * 60_000) } } });
  if (recent >= 3) return { sent: email }; // already sent several; don't flood their inbox
  const token = await createLoginToken(email, String(fd.get("next") ?? ""));
  const link = `${siteUrl()}/account/verify?token=${token}`;
  const ok = await sendEmail({ kind: "login",
    to: email,
    subject: "Your Roost sign-in link",
    text: [
      "Use this link to sign in to Roost and see your saved listings and searches:",
      "",
      link,
      "",
      `It works once and expires in ${LINK_MINUTES} minutes. If you didn't ask for it, ignore this email: nothing happens unless the link is used.`,
    ].join("\n"),
  });
  if (!ok) return { error: "We couldn't send the email. Please try again in a few minutes." };
  return { sent: email };
}

/** Step 2: the button on the link's page (a click, so email scanners that open links can't use it up). */
export async function confirmLogin(fd: FormData) {
  const r = hasDb ? await redeemLoginToken(String(fd.get("token") ?? "")) : null;
  if (!r) redirect("/account/login?expired=1");
  await startBuyerSession(r.buyer);
  redirect(safeNext(r.next));
}

export async function buyerLogout() {
  await endBuyerSession();
  redirect("/");
}

/** Save or unsave a listing. Signed-out buyers are told to sign in. */
export async function setSaved(listingId: string, save: boolean): Promise<{ saved?: boolean; login?: boolean; error?: string }> {
  const buyer = await currentBuyer();
  if (!buyer) return { login: true };
  if (!save) {
    await prisma.savedListing.deleteMany({ where: { buyerId: buyer.id, listingId } });
    revalidatePath("/account");
    return { saved: false };
  }
  const l = await prisma.listing.findFirst({ where: { id: listingId, hidden: false, status: { in: PUBLIC_PAGE }, dealer: { active: true } } });
  if (!l) return { error: "This listing isn't available to save." };
  if ((await prisma.savedListing.count({ where: { buyerId: buyer.id } })) >= 200) return { error: "You've saved 200 listings. Remove some to save more." };
  const already = await prisma.savedListing.findUnique({ where: { buyerId_listingId: { buyerId: buyer.id, listingId } }, select: { id: true } });
  if (!already) {
    await prisma.savedListing.create({ data: { buyerId: buyer.id, listingId, title: `${l.year} ${l.make} ${l.model} ${l.trim}`.trim(), savedPrice: l.salePrice ?? l.price } }).catch(() => null);
    // Counted for the dealer's analytics (one per buyer per listing; re-saving later counts again).
    await recordEvent("listing_save", { listingId, dealerId: l.dealerId, path: `/listings/${listingId}` });
  }
  revalidatePath("/account");
  return { saved: true };
}

/** Remove from the saved page (works for listings the dealer has since deleted, too). */
export async function removeSaved(fd: FormData) {
  const buyer = await currentBuyer();
  if (!buyer) redirect("/account/login");
  await prisma.savedListing.deleteMany({ where: { id: String(fd.get("id") ?? ""), buyerId: buyer.id } });
  revalidatePath("/account");
}

export interface SearchState {
  ok?: boolean;
  error?: string;
}

export async function saveSearch(_prev: SearchState, fd: FormData): Promise<SearchState> {
  const buyer = await currentBuyer();
  if (!buyer) return { error: "Please sign in to save searches." };
  const query = cleanQuery(String(fd.get("query") ?? ""));
  const name = (String(fd.get("name") ?? "").trim() || describeSearch(query)).slice(0, 80);
  if ((await prisma.savedSearch.count({ where: { buyerId: buyer.id } })) >= MAX_SAVED_SEARCHES) {
    return { error: `You can save up to ${MAX_SAVED_SEARCHES} searches. Delete one on your account page first.` };
  }
  if (await prisma.savedSearch.findFirst({ where: { buyerId: buyer.id, query } })) return { error: "You've already saved this search." };
  const alerts = fd.get("alerts") === "on";
  await prisma.savedSearch.create({ data: { buyerId: buyer.id, name, query, paused: !alerts, alertsConsentAt: alerts ? new Date() : null } });
  revalidatePath("/account");
  return { ok: true };
}

/** Pause/resume, rename or delete a saved search. Only the owner's own searches. */
export async function updateSearch(fd: FormData) {
  const buyer = await currentBuyer();
  if (!buyer) redirect("/account/login");
  const id = String(fd.get("id") ?? "");
  const op = String(fd.get("op") ?? "");
  if (op === "delete") await prisma.savedSearch.deleteMany({ where: { id, buyerId: buyer.id } });
  if (op === "pause") await prisma.savedSearch.updateMany({ where: { id, buyerId: buyer.id }, data: { paused: true } });
  if (op === "resume") {
    // Resuming starts from now: no flood of everything listed while it was paused.
    await prisma.savedSearch.updateMany({ where: { id, buyerId: buyer.id }, data: { paused: false, lastCheckedAt: new Date(), alertsConsentAt: new Date() } });
  }
  if (op === "rename") {
    const name = String(fd.get("name") ?? "").trim().slice(0, 80);
    if (name) await prisma.savedSearch.updateMany({ where: { id, buyerId: buyer.id }, data: { name } });
  }
  revalidatePath("/account");
}

/** One-click pause from an alert email, without signing in (the link is signed for that one search). */
export async function pauseFromEmail(fd: FormData) {
  const id = String(fd.get("s") ?? "");
  if (!verifyAlertLink(id, String(fd.get("sig") ?? ""))) redirect("/account/alerts?bad=1");
  await prisma.savedSearch.updateMany({ where: { id }, data: { paused: true } });
  redirect(`/account/alerts?s=${encodeURIComponent(id)}&sig=${encodeURIComponent(String(fd.get("sig")))}&done=1`);
}

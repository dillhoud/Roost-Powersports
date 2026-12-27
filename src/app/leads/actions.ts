"use server";

import { headers } from "next/headers";
import { hasDb, prisma } from "@/lib/db";
import { sendEmail, siteUrl } from "@/lib/email";
import { cad } from "@/lib/format";

export interface LeadState {
  ok?: boolean;
  error?: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Very small in-memory throttle per IP; enough to blunt a burst from one form-spammer.
const recent = new Map<string, number[]>();
function throttled(ip: string) {
  const now = Date.now();
  const hits = (recent.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  hits.push(now);
  recent.set(ip, hits);
  return hits.length > 5;
}

export async function submitLead(_prev: LeadState, fd: FormData): Promise<LeadState> {
  const s = (k: string) => String(fd.get(k) ?? "").trim();
  // Honeypot: people never see this field, bots fill it in. Pretend it worked.
  if (s("website")) return { ok: true };
  if (!hasDb) return { error: "Messages can't be sent right now. Please call the dealer." };

  const name = s("name").slice(0, 120);
  const email = s("email").slice(0, 200);
  const phone = s("phone").slice(0, 40);
  const message = s("message").slice(0, 3000);
  const tradeIn = s("tradeIn").slice(0, 300);
  if (!name) return { error: "Please enter your name." };
  if (!EMAIL.test(email)) return { error: "Please enter a valid email so the dealer can reply." };

  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (throttled(ip)) return { error: "You've sent several messages in a few minutes. Please wait a bit and try again." };

  const listing = await prisma.listing.findUnique({ where: { id: s("listingId") }, include: { dealer: true } });
  if (!listing || !listing.dealer.active || !(listing.status === "published" || listing.status === "pending_sale") || listing.hidden) {
    return { error: "This listing is no longer available." };
  }

  const lead = await prisma.lead.create({
    data: {
      dealerId: listing.dealerId,
      listingId: listing.id,
      name,
      email,
      phone,
      message,
      tradeIn,
      wantsFinancing: fd.get("financing") === "on",
    },
  });

  const title = `${listing.year} ${listing.make} ${listing.model} ${listing.trim}`.trim();
  const emailed = await sendEmail({
    to: listing.dealer.leadEmail || listing.dealer.email,
    replyTo: email,
    subject: `New lead: ${title} — ${name}`,
    text: [
      `${name} is interested in your ${title}${listing.stockNumber ? ` (stock #${listing.stockNumber})` : ""}, listed at ${cad(listing.price)}.`,
      "",
      `Email: ${email}`,
      phone && `Phone: ${phone}`,
      lead.wantsFinancing && "Wants financing: yes",
      tradeIn && `Trade-in: ${tradeIn}`,
      "",
      message && `Message:\n${message}`,
      "",
      `Reply to this email to answer ${name.split(" ")[0]} directly.`,
      `All your leads: ${siteUrl()}/dealer/leads`,
      `The listing: ${siteUrl()}/listings/${listing.id}`,
    ]
      .filter((x) => x !== false && x !== "")
      .join("\n"),
  });
  if (emailed) await prisma.lead.update({ where: { id: lead.id }, data: { emailed: true } });
  return { ok: true };
}

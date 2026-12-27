"use server";

import { Prisma } from "@prisma/client";
import { hasDb, prisma } from "@/lib/db";
import { sendEmail, siteUrl } from "@/lib/email";
import { cad } from "@/lib/format";
import { parseLead, CONTACT_METHODS } from "@/lib/lead-input";
import { throttled } from "@/lib/throttle";
import { recordEvent } from "@/lib/analytics";
import { leadSource } from "@/lib/lead-source";
import { buyerConfirmation } from "@/lib/lead-confirm";

export interface LeadState {
  ok?: boolean;
  /** The same enquiry was already sent (double click, resubmit, or sent again within minutes). */
  duplicate?: boolean;
  /** The buyer's copy of the enquiry was emailed to them. */
  copied?: boolean;
  /** How the dealer will reach the buyer, for the confirmation. */
  via?: string;
  error?: string;
}

/** The same buyer asking about the same unit within this window counts as one enquiry. */
const DUPLICATE_MINUTES = 10;

export async function submitLead(_prev: LeadState, fd: FormData): Promise<LeadState> {
  const parsed = parseLead((k) => (fd.get(k) === null ? null : String(fd.get(k))));
  // Bots get a normal-looking success so they don't learn what tripped them.
  if (parsed.spam) return { ok: true };
  if (parsed.error || !parsed.data) return { error: parsed.error };
  if (!hasDb) return { error: "Messages can't be sent right now. Please call the dealer." };
  const d = parsed.data;
  const via = CONTACT_METHODS.find(([k]) => k === d.preferredContact)![1].toLowerCase();

  // A double click or a retry sends the same one-time key: answer as if it just went through.
  const key = String(fd.get("key") ?? "").slice(0, 64) || null;
  if (key && (await prisma.lead.findUnique({ where: { submissionKey: key }, select: { id: true } }))) return { ok: true, duplicate: true, via };

  if (await throttled("lead", 5)) return { error: "You've sent several messages in a few minutes. Please wait a bit and try again." };

  const listing = await prisma.listing.findUnique({ where: { id: String(fd.get("listingId") ?? "") }, include: { dealer: true } });
  if (!listing || !listing.dealer.active || !(listing.status === "published" || listing.status === "pending_sale") || listing.hidden) {
    return { error: "This listing is no longer available." };
  }

  const recent = await prisma.lead.findFirst({
    where: { listingId: listing.id, email: d.email, createdAt: { gte: new Date(Date.now() - DUPLICATE_MINUTES * 60_000) } },
    select: { id: true },
  });
  if (recent) return { ok: true, duplicate: true, via };

  const buyer = await prisma.buyer.upsert({
    where: { email: d.email },
    create: { email: d.email, name: d.name, phone: d.phone },
    update: { name: d.name, ...(d.phone ? { phone: d.phone } : {}) },
  });
  let lead;
  try {
    lead = await prisma.lead.create({
      data: {
        dealerId: listing.dealerId,
        listingId: listing.id,
        buyerId: buyer.id,
        name: d.name,
        email: d.email,
        phone: d.phone,
        message: d.message,
        preferredContact: d.preferredContact,
        bestTime: d.bestTime,
        wantsFinancing: d.wantsFinancing,
        wantsTradeIn: d.wantsTradeIn,
        tradeIn: d.tradeIn,
        consentAt: new Date(),
        submissionKey: key,
        source: leadSource(fd.get("src")),
      },
    });
  } catch (e) {
    // Two identical submissions raced each other: the other one was saved.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { ok: true, duplicate: true, via };
    throw e;
  }
  await recordEvent("lead_submit", { listingId: listing.id, dealerId: listing.dealerId, path: `/listings/${listing.id}`, props: { source: leadSource(fd.get("src")) } });

  const title = `${listing.year} ${listing.make} ${listing.model} ${listing.trim}`.trim();
  const price = listing.salePrice ?? listing.price;
  // The dealer's lead email and the buyer's copy go out together.
  const dealerTo = [...new Set([listing.dealer.leadEmail || listing.dealer.email, ...listing.dealer.leadCc])];
  const copy = buyerConfirmation({
    buyerName: d.name,
    title,
    price: cad(price),
    stockNumber: listing.stockNumber ?? "",
    dealerName: listing.dealer.name,
    dealerPhone: listing.dealer.phone,
    dealerAddress: [listing.dealer.street, listing.dealer.city, listing.dealer.province].filter(Boolean).join(", "),
    via,
    bestTime: d.bestTime,
    message: d.message,
    listingUrl: `${siteUrl()}/listings/${listing.id}`,
  });
  const [emailed, copied] = await Promise.all([sendEmail({ kind: "lead",
    // The lead email (or login email) plus any extra recipients the dealer set in Settings.
    to: dealerTo,
    replyTo: d.email,
    subject: `New lead: ${title} — ${d.name}`,
    text: [
      `${d.name} is interested in your ${title}${listing.stockNumber ? ` (stock #${listing.stockNumber})` : ""}, listed at ${cad(price)}.`,
      "",
      `Email: ${d.email}`,
      d.phone && `Phone: ${d.phone}`,
      `Prefers: ${via}, ${d.bestTime.toLowerCase()}`,
      d.wantsFinancing && "Interested in financing: yes",
      d.wantsTradeIn && `Has a trade-in: ${d.tradeIn || "yes (no details given)"}`,
      "",
      d.message && `Message:\n${d.message}`,
      "",
      `Reply to this email to answer ${d.name.split(" ")[0]} directly.`,
      `All your leads: ${siteUrl()}/dealer/leads`,
      `The listing: ${siteUrl()}/listings/${listing.id}`,
    ]
      .filter((x) => x !== false && x !== "")
      .join("\n"),
  }),
    // Replies go straight to the dealer.
    sendEmail({ kind: "lead_confirm", to: d.email, replyTo: dealerTo[0], subject: copy.subject, text: copy.text }),
  ]);
  if (emailed) await prisma.lead.update({ where: { id: lead.id }, data: { emailed: true } });
  return { ok: true, via, copied };
}

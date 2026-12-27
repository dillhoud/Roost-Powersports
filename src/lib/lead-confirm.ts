/** The copy a buyer gets after sending an enquiry. Pure: tested directly. */

export interface ConfirmInput {
  buyerName: string;
  title: string;
  price: string;
  stockNumber: string;
  dealerName: string;
  dealerPhone: string;
  dealerAddress: string;
  via: string;
  bestTime: string;
  message: string;
  listingUrl: string;
}

/** A transactional receipt only: no marketing, no other listings. */
export function buyerConfirmation(c: ConfirmInput): { subject: string; text: string } {
  const first = c.buyerName.trim().split(/\s+/)[0] || "there";
  return {
    subject: `Your enquiry about the ${c.title} was sent to ${c.dealerName}`,
    text: [
      `Hi ${first},`,
      "",
      `${c.dealerName} has your enquiry about the ${c.title}${c.stockNumber ? ` (stock #${c.stockNumber})` : ""}, listed at ${c.price}.`,
      `They'll contact you by ${c.via}, ${c.bestTime.toLowerCase()}. Most dealers answer within a business day.`,
      "",
      c.message && `Your message:\n${c.message}\n`,
      `The listing: ${c.listingUrl}`,
      c.dealerPhone && `${c.dealerName}: ${c.dealerPhone}${c.dealerAddress ? `, ${c.dealerAddress}` : ""}`,
      "",
      "Reply to this email to write to the dealer directly.",
      "Before you pay: see the unit in person, check the VIN, and never send a deposit to someone you haven't verified.",
      "",
      "—",
      "Roost is an advertising marketplace for Canadian dealers. The sale is between you and the dealer.",
      "You're getting this one email because you sent an enquiry on Roost. We don't add you to any mailing list.",
    ]
      .filter((x): x is string => typeof x === "string")
      .join("\n")
      .replace(/\n{3,}/g, "\n\n"),
  };
}

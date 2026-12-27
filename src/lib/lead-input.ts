/** Checks for the buyer enquiry form. Pure, so it can be unit-tested. */

export const CONTACT_METHODS = [
  ["email", "Email"],
  ["phone", "Phone call"],
  ["text", "Text message"],
] as const;
export const BEST_TIMES = ["Any time", "Weekday mornings", "Weekday afternoons", "Weekday evenings", "Weekends"] as const;

/** Stricter than "has an @": a dotted domain with a 2+ letter ending, no spaces or double dots. */
export const isEmail = (e: string) => e.length <= 200 && /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[a-z]{2,}$/i.test(e) && !e.includes("..");

export interface LeadInput {
  name: string;
  email: string;
  phone: string;
  message: string;
  preferredContact: "email" | "phone" | "text";
  bestTime: string;
  wantsFinancing: boolean;
  wantsTradeIn: boolean;
  tradeIn: string;
}

/** Seconds a person needs at least to fill the form; faster than this is a bot. */
export const MIN_FILL_SECONDS = 3;

export function parseLead(get: (k: string) => string | null, now = Date.now()): { data?: LeadInput; error?: string; spam?: boolean } {
  const s = (k: string) => String(get(k) ?? "").trim();
  // Honeypot (hidden from people) or filled in faster than a person could: quietly drop.
  if (s("website")) return { spam: true };
  const t = Number(s("t"));
  if (t && now - t < MIN_FILL_SECONDS * 1000) return { spam: true };

  const name = s("name").slice(0, 120);
  const email = s("email").toLowerCase().slice(0, 200);
  const phone = s("phone").slice(0, 40);
  const message = s("message").slice(0, 3000);
  const method = CONTACT_METHODS.find(([k]) => k === s("preferredContact"))?.[0] ?? "email";
  if (!name) return { error: "Please enter your name." };
  if (!isEmail(email)) return { error: "Please enter a valid email so the dealer can reply." };
  if (phone && phone.replace(/\D/g, "").length < 10) return { error: "That phone number looks too short. Include the area code." };
  if ((method === "phone" || method === "text") && !phone) return { error: "Add a phone number so the dealer can call or text you." };
  if ((message.match(/https?:\/\/|www\./gi) ?? []).length > 2) return { error: "Please remove the links from your message." };
  if (s("consent") !== "on") return { error: "Please tick the box to let us share your details with this dealer." };
  const wantsTradeIn = s("wantsTradeIn") === "on";
  return {
    data: {
      name,
      email,
      phone,
      message,
      preferredContact: method,
      bestTime: (BEST_TIMES as readonly string[]).includes(s("bestTime")) ? s("bestTime") : "Any time",
      wantsFinancing: s("financing") === "on",
      wantsTradeIn,
      tradeIn: wantsTradeIn ? s("tradeIn").slice(0, 300) : "",
    },
  };
}

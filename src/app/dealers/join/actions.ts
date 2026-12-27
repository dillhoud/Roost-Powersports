"use server";

import { hasDb, prisma } from "@/lib/db";
import { sendEmail, siteUrl } from "@/lib/email";
import { throttled } from "@/lib/throttle";

export interface JoinState {
  ok?: boolean;
  error?: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function applyAsDealer(_prev: JoinState, fd: FormData): Promise<JoinState> {
  const s = (k: string, max = 200) => String(fd.get(k) ?? "").trim().slice(0, max);
  if (s("website_url")) return { ok: true }; // honeypot
  if (!hasDb) return { error: "Applications aren't open yet. Please email us instead." };
  if (!s("business")) return { error: "Enter your dealership's name." };
  if (!s("contact")) return { error: "Enter your name." };
  if (!EMAIL.test(s("email"))) return { error: "Enter a valid email." };
  if (!s("phone")) return { error: "Enter a phone number so we can call you." };
  if (await throttled("join", 5)) return { error: "Several applications came from your network just now. Please wait a few minutes." };
  // Same email again within a day (double-click, back button): treat as already received.
  if (await prisma.dealerApplication.findFirst({ where: { email: s("email").toLowerCase(), createdAt: { gte: new Date(Date.now() - 86_400_000) } } })) return { ok: true };

  const app = await prisma.dealerApplication.create({
    data: {
      business: s("business", 120),
      contact: s("contact", 120),
      email: s("email").toLowerCase(),
      phone: s("phone", 40),
      city: s("city", 80),
      province: s("province", 2),
      website: s("website"),
      brands: s("brands"),
      units: s("units", 20),
      message: s("message", 3000),
    },
  });

  // Let the site owner know, if email is set up.
  if (process.env.ADMIN_EMAIL) {
    await sendEmail({ kind: "ops",
      to: process.env.ADMIN_EMAIL,
      replyTo: app.email,
      subject: `Dealer application: ${app.business} (${app.city || "?"}, ${app.province || "?"})`,
      text: [
        `${app.contact} from ${app.business} wants to list on Roost.`,
        `Email: ${app.email}`,
        `Phone: ${app.phone}`,
        app.brands && `Brands: ${app.brands}`,
        app.units && `Units in stock: ~${app.units}`,
        app.website && `Website: ${app.website}`,
        app.message && `\n${app.message}`,
        `\nReview it: ${siteUrl()}/admin/applications`,
      ]
        .filter(Boolean)
        .join("\n"),
    });
  }
  return { ok: true };
}

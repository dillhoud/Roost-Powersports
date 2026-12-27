"use server";

import { hasDb, prisma } from "@/lib/db";
import { sendEmail, siteUrl } from "@/lib/email";
import { CONTACT_TOPICS, REASONS_NEEDING_DETAILS, REPORT_REASONS, contactTopicLabel, reportReasonLabel } from "@/lib/report-reasons";
import { throttled } from "@/lib/throttle";

export interface FormState {
  ok?: boolean;
  error?: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export async function submitReport(_prev: FormState, fd: FormData): Promise<FormState> {
  if (str(fd, "website")) return { ok: true }; // honeypot
  if (!hasDb) return { error: "Reports can't be sent right now. Please use the contact page." };
  const reason = str(fd, "reason");
  if (!REPORT_REASONS.some((r) => r.id === reason)) return { error: "Please choose what's wrong." };
  const details = str(fd, "details").slice(0, 2000);
  if (REASONS_NEEDING_DETAILS.has(reason) && details.length < 5) return { error: "Please tell us what's wrong or what should be corrected." };
  const email = str(fd, "email").slice(0, 200);
  if (email && !EMAIL.test(email)) return { error: "That email doesn't look right. Leave it blank if you'd rather not say." };
  if (await throttled("report")) return { error: "You've sent several reports in a few minutes. Please wait a bit and try again." };

  const listing = await prisma.listing.findUnique({ where: { id: str(fd, "listingId") }, include: { dealer: true } });
  if (!listing) return { error: "This listing no longer exists." };
  await prisma.report.create({ data: { listingId: listing.id, dealerId: listing.dealerId, reason, details, email } });

  if (process.env.ADMIN_EMAIL) {
    const title = `${listing.year} ${listing.make} ${listing.model} ${listing.trim}`.trim();
    await sendEmail({ kind: "ops",
      to: process.env.ADMIN_EMAIL,
      replyTo: email || undefined,
      subject: `Listing reported: ${title} (${reportReasonLabel(reason)})`,
      text: [
        `${title} from ${listing.dealer.name} was reported.`,
        `Reason: ${reportReasonLabel(reason)}`,
        details && `Details: ${details}`,
        email && `Reporter's email: ${email}`,
        "",
        `The listing: ${siteUrl()}/listings/${listing.id}`,
        `Review reports: ${siteUrl()}/admin/reports`,
      ]
        .filter((x) => x !== "")
        .join("\n"),
    });
  }
  return { ok: true };
}

export async function submitContact(_prev: FormState, fd: FormData): Promise<FormState> {
  if (str(fd, "website")) return { ok: true }; // honeypot
  if (!hasDb) return { error: "Messages can't be sent right now. Please try again later." };
  const name = str(fd, "name").slice(0, 120);
  const email = str(fd, "email").slice(0, 200);
  const topicRaw = str(fd, "topic");
  const topic = CONTACT_TOPICS.some((t) => t.id === topicRaw) ? topicRaw : "other";
  const message = str(fd, "message").slice(0, 5000);
  if (!name) return { error: "Please enter your name." };
  if (!EMAIL.test(email)) return { error: "Please enter a valid email so we can reply." };
  if (message.length < 5) return { error: "Please write a message." };
  if (await throttled("contact", 3)) return { error: "You've sent several messages in a few minutes. Please wait a bit and try again." };

  const msg = await prisma.contactMessage.create({ data: { name, email, topic, message } });
  if (process.env.ADMIN_EMAIL) {
    const sent = await sendEmail({ kind: "ops",
      to: process.env.ADMIN_EMAIL,
      replyTo: email,
      subject: `Contact form: ${contactTopicLabel(topic)} from ${name}`,
      text: `${name} <${email}> wrote (${contactTopicLabel(topic)}):\n\n${message}\n\nReply to this email to answer them.\nAll messages: ${siteUrl()}/admin/reports`,
    });
    if (sent) await prisma.contactMessage.update({ where: { id: msg.id }, data: { emailed: true } });
  }
  return { ok: true };
}

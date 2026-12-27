import "server-only";
/**
 * The go-live checklist: which settings and content are in place, read from the running site.
 * Reports only whether each setting is present, never its value.
 */
import { hasDb, prisma } from "@/lib/db";
import { siteUrl } from "@/lib/email";

export type CheckState = "done" | "todo" | "optional";

export interface Check {
  id: string;
  title: string;
  state: CheckState;
  /** What's true right now, in plain words. */
  status: string;
  /** What to do, step by step, when it isn't done. */
  steps?: string[];
  /** Why it matters. */
  why: string;
}

const set = (k: string) => Boolean(process.env[k]?.trim());
const VARS = "Vercel → your project → Settings → Environment Variables";
const REDEPLOY = "Vercel → Deployments → the top one → ⋯ → Redeploy (settings only take effect after a redeploy).";

export async function goLiveChecks(): Promise<{ settings: Check[]; content: Check[] }> {
  const url = siteUrl();
  const settings: Check[] = [
    {
      id: "database",
      title: "Database",
      state: hasDb ? "done" : "todo",
      status: hasDb ? "Connected." : "Not connected — dealers, listings and leads can't be saved.",
      why: "Everything dealers and buyers do is stored here.",
      steps: [`Vercel → your project → Storage → Create Database → Neon (Postgres) → free plan → connect it to this project.`, REDEPLOY],
    },
    {
      id: "session",
      title: "Dealer login key",
      state: set("SESSION_SECRET") ? "done" : "todo",
      status: set("SESSION_SECRET") ? "Set." : "Not set — dealer logins currently use your admin password as their key.",
      why: "Without its own key, changing your admin password signs every dealer out.",
      steps: [`${VARS} → Add: name SESSION_SECRET, value any long random text (mash the keyboard for 40+ characters). You never need to type it again.`, REDEPLOY],
    },
    {
      id: "email",
      title: "Lead emails to dealers and buyers",
      state: set("RESEND_API_KEY") && set("EMAIL_FROM") ? "done" : "todo",
      status:
        set("RESEND_API_KEY") && set("EMAIL_FROM")
          ? `Set. Use “Send a test email” below to confirm it arrives${/resend\.dev/i.test(process.env.EMAIL_FROM ?? "") ? ". EMAIL_FROM uses Resend's test address, which only delivers to your own Resend login: verify your domain so dealers and buyers get emails" : ""}.`
          : `Missing ${[!set("RESEND_API_KEY") && "RESEND_API_KEY", !set("EMAIL_FROM") && "EMAIL_FROM"].filter(Boolean).join(" and ")} — leads are saved in the dealer portal, but nobody is emailed.`,
      why: "Dealers answer leads fast when they get an email; most won't check a portal. Buyers get a copy of their enquiry, so they know it went through.",
      steps: [
        "Sign up at resend.com (free for 3,000 emails a month).",
        "Resend → Domains → Add your domain and add the DNS records it shows at your domain registrar. Wait for it to say Verified. Until then Resend only delivers to your own address, so dealers and buyers get nothing.",
        "Resend → API Keys → Create API key (Sending access).",
        `${VARS} → Add RESEND_API_KEY = the key, and EMAIL_FROM = Roost <leads@yourdomain.ca> (any address on the verified domain).`,
        REDEPLOY,
      ],
    },
    {
      id: "admin-email",
      title: "Your notification email",
      state: set("ADMIN_EMAIL") ? "done" : "todo",
      status: set("ADMIN_EMAIL") ? "Set — dealer applications are emailed to you." : "Not set — new dealer applications only show under Applications.",
      why: "So you hear about a dealer who wants to join the same day.",
      steps: [`${VARS} → Add ADMIN_EMAIL = the address you want notifications at.`, REDEPLOY],
    },
    {
      id: "photos",
      title: "Photo storage",
      state: set("BLOB_READ_WRITE_TOKEN") ? "done" : "todo",
      status: set("BLOB_READ_WRITE_TOKEN") ? "Connected." : "Not connected — dealers can only paste photo links, and links from their websites aren't copied, so they break if the website changes.",
      why: "Lets dealers upload photos from their phone and keeps listing photos working.",
      steps: ["Vercel → your project → Storage → Create Database → Blob → connect it to this project (this adds BLOB_READ_WRITE_TOKEN).", REDEPLOY],
    },
    {
      id: "domain",
      title: "Web address",
      state: set("SITE_URL") && !/vercel\.app|localhost/.test(url) ? "done" : "todo",
      status: set("SITE_URL") ? `Links in emails point to ${url}.` : `No SITE_URL — links in emails point to ${url}.`,
      why: "Dealers and buyers trust your own .ca address more than a vercel.app one, and email links should use it.",
      steps: [
        "Buy the domain (any registrar; a .ca needs a Canadian owner).",
        "Vercel → your project → Settings → Domains → Add → follow the DNS steps it shows.",
        `${VARS} → Add SITE_URL = https://yourdomain.ca`,
        REDEPLOY,
      ],
    },
    {
      id: "cron",
      title: "Scheduled-job key",
      state: set("CRON_SECRET") ? "done" : "optional",
      status: set("CRON_SECRET") ? "Set." : "Not set — the daily jobs still run, with a safe fallback.",
      why: "Makes sure only Vercel's scheduler can start the morning offer check and photo copying.",
      steps: [`${VARS} → Add CRON_SECRET = any long random text.`, REDEPLOY],
    },
  ];

  if (!hasDb) return { settings, content: [] };

  const day = 86_400_000;
  const [issues, promos, sources, lastCheck, dealers, liveDealers, liveUnits] = await Promise.all([
    prisma.issue.count({ where: { published: true } }),
    prisma.promo.count({ where: { published: true } }),
    prisma.offerSource.count({ where: { active: true } }),
    prisma.offerSource.findFirst({ where: { active: true, lastCheckedAt: { not: null } }, orderBy: { lastCheckedAt: "desc" }, select: { lastCheckedAt: true } }),
    prisma.dealer.count({ where: { active: true } }),
    prisma.dealer.count({ where: { active: true, listings: { some: { status: { in: ["published", "pending_sale"] } } } } }),
    prisma.listing.count({ where: { status: { in: ["published", "pending_sale"] }, dealer: { active: true } } }),
  ]);
  const checkedRecently = !!lastCheck?.lastCheckedAt && Date.now() - lastCheck.lastCheckedAt.getTime() < 2 * day;
  const samplesOff = process.env.SAMPLE_LISTINGS === "off";

  const content: Check[] = [
    {
      id: "starter",
      title: "Buyer's checklist and deals",
      state: issues && promos ? "done" : "todo",
      status: `${issues} checklist entr${issues === 1 ? "y" : "ies"} and ${promos} deal${promos === 1 ? "" : "s"} published.`,
      why: "These pages bring buyers in before you have much inventory.",
      steps: ["Admin → Overview → Load starter content (shown while the database is empty), then edit them under Buyer's checklist and Deals."],
    },
    {
      id: "offers",
      title: "Offer pages watched",
      state: sources && checkedRecently ? "done" : sources ? "todo" : "optional",
      status: sources ? `${sources} page${sources === 1 ? "" : "s"} watched; last checked ${lastCheck?.lastCheckedAt ? lastCheck.lastCheckedAt.toISOString().slice(0, 10) : "never"}.` : "None added yet.",
      why: "The site checks each brand's Canadian offers page every morning and tells you when deals change.",
      steps: sources
        ? ["Admin → Offer pages → Check all now. If it still says never, the daily job isn't running: check Vercel → your project → Settings → Cron Jobs."]
        : ["Admin → Offer pages → add each brand's Canadian offers page."],
    },
    {
      id: "dealers",
      title: "First dealer live",
      state: liveDealers ? "done" : "todo",
      status: `${dealers} active dealer${dealers === 1 ? "" : "s"}, ${liveDealers} with units for sale (${liveUnits} unit${liveUnits === 1 ? "" : "s"} total).`,
      why: "Until a dealer has a live unit, the site shows sample listings.",
      steps: ["Admin → Dealers → add the dealer → send them their login. They add units or upload their spreadsheet."],
    },
    {
      id: "samples",
      title: "Sample listings",
      state: samplesOff ? "done" : liveDealers ? "done" : "optional",
      status: samplesOff ? "Turned off for good." : liveDealers ? "Hidden automatically — real dealer inventory is showing." : "Showing (with a notice) until the first dealer's units go live.",
      why: "Samples keep the site from looking empty; they disappear by themselves once real units are listed.",
      steps: [`Nothing needed. To never show them, ${VARS} → Add SAMPLE_LISTINGS = off.`],
    },
  ];
  return { settings, content };
}

/** The test run to do once, as a pretend dealer, before telling real dealers. */
export const TEST_RUN = [
  "Admin → Dealers → add a dealer called “Test Dealer” with an email you can open. Copy the password it shows.",
  "Log in at /dealer/login as that dealer. Change the password under Settings.",
  "Add one unit by hand with a photo from your phone.",
  "Upload a spreadsheet (Upload CSV → Download template, change two rows, upload it). Include a 2025+ Ski-Doo or 2027 Arctic Cat sled to see automatic matching.",
  "Open one of the units on the public site, as a buyer, and send an enquiry.",
  "Check the enquiry email arrives at the test dealer's address, and shows under Leads in the portal.",
  "Mark a unit Sold and check it leaves the public search.",
  "When you're done, Admin → Dealers → the test dealer → untick Active and save (its units disappear from the site).",
];

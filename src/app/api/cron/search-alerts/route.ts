import { timingSafeEqual } from "node:crypto";
import { hasDb } from "@/lib/db";
import { runSearchAlerts } from "@/lib/search-alerts";

// Saved-search email alerts. Runs once a day from Vercel Cron (see vercel.json).
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorized(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    // Vercel sends "Authorization: Bearer <CRON_SECRET>" when CRON_SECRET is set.
    const got = Buffer.from(req.headers.get("authorization") ?? "");
    const want = Buffer.from(`Bearer ${secret}`);
    return got.length === want.length && timingSafeEqual(got, want);
  }
  // Without a secret, only accept Vercel's scheduler. A stray extra run only re-checks: a
  // search is emailed once per new listing because it remembers when it last checked.
  return (req.headers.get("user-agent") ?? "").includes("vercel-cron");
}

export async function GET(req: Request) {
  if (!authorized(req)) return Response.json({ error: "Not allowed" }, { status: 401 });
  if (!hasDb) return Response.json({ error: "No database configured" }, { status: 503 });
  return Response.json(await runSearchAlerts());
}

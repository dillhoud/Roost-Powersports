import { timingSafeEqual } from "node:crypto";
import { hasDb } from "@/lib/db";
import { copyPendingPhotos, photoStorageEnabled } from "@/lib/photo-copy";

// Daily backstop for copying dealer photo links into our storage (see vercel.json).
// Most copies happen right after a dealer saves or uploads; this catches the rest.
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorized(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const got = Buffer.from(req.headers.get("authorization") ?? "");
    const want = Buffer.from(`Bearer ${secret}`);
    return got.length === want.length && timingSafeEqual(got, want);
  }
  return (req.headers.get("user-agent") ?? "").includes("vercel-cron");
}

export async function GET(req: Request) {
  if (!authorized(req)) return Response.json({ error: "Not allowed" }, { status: 401 });
  if (!hasDb || !photoStorageEnabled()) return Response.json({ skipped: "No database or photo storage configured" });
  return Response.json(await copyPendingPhotos({ budgetMs: 50_000 }));
}

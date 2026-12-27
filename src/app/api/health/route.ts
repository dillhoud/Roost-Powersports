import { hasDb, prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * For an uptime monitor: 200 when the site and database answer, 503 otherwise. Reveals nothing
 * beyond up/down and how long the database took.
 */
export async function GET() {
  const started = Date.now();
  let db: "ok" | "down" | "not configured" = "not configured";
  if (hasDb) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      db = "ok";
    } catch {
      db = "down";
    }
  }
  const ok = db !== "down";
  return Response.json({ ok, db, ms: Date.now() - started }, { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}

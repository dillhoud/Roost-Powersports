import "server-only";
import { headers } from "next/headers";
import { hasDb, prisma } from "./db";

// Fallback for local runs without a database. On Vercel every instance has its own memory,
// so the database counter below is what actually limits.
const memory = new Map<string, { count: number; start: number }>();

/**
 * Counts one hit against `key` and returns true when it's over `max` in the current window.
 * Fixed window, shared across server instances through the database. Fails open (allows the
 * request) if the database errors, so an outage doesn't lock everyone out.
 */
export async function overLimit(key: string, max: number, windowSeconds: number): Promise<boolean> {
  const k = key.slice(0, 200);
  if (!hasDb) {
    const now = Date.now();
    const m = memory.get(k);
    const fresh = !m || now - m.start > windowSeconds * 1000;
    const next = fresh ? { count: 1, start: now } : { count: m.count + 1, start: m.start };
    memory.set(k, next);
    return next.count > max;
  }
  try {
    const [row] = await prisma.$queryRaw<{ count: number }[]>`
      INSERT INTO "RateLimit" ("key", "count", "windowStart") VALUES (${k}, 1, now())
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE WHEN "RateLimit"."windowStart" < now() - make_interval(secs => ${windowSeconds}) THEN 1 ELSE "RateLimit"."count" + 1 END,
        "windowStart" = CASE WHEN "RateLimit"."windowStart" < now() - make_interval(secs => ${windowSeconds}) THEN now() ELSE "RateLimit"."windowStart" END
      RETURNING "count"`;
    // Now and then, clear out old counters.
    if (Math.random() < 0.01) await prisma.rateLimit.deleteMany({ where: { windowStart: { lt: new Date(Date.now() - 86_400_000) } } });
    return Number(row?.count ?? 0) > max;
  } catch (e) {
    console.error("[rate-limit] check failed; allowing", e);
    return false;
  }
}

/**
 * True when `key` has already reached `max` hits in the current window. Doesn't count a hit:
 * pair it with overLimit() on failures only (e.g. wrong passwords), so successes are never limited.
 */
export async function limitReached(key: string, max: number, windowSeconds: number): Promise<boolean> {
  const k = key.slice(0, 200);
  if (!hasDb) {
    const m = memory.get(k);
    return Boolean(m && Date.now() - m.start <= windowSeconds * 1000 && m.count >= max);
  }
  try {
    const row = await prisma.rateLimit.findUnique({ where: { key: k } });
    return Boolean(row && row.windowStart.getTime() > Date.now() - windowSeconds * 1000 && row.count >= max);
  } catch {
    return false;
  }
}

/** The visitor's IP as Vercel reports it (first x-forwarded-for entry). */
export async function clientIp() {
  return (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

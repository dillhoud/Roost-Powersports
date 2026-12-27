import "server-only";
import { headers } from "next/headers";

// Small in-memory throttle per IP and form; enough to blunt a burst from one spammer.
const recent = new Map<string, number[]>();

/** True when this visitor has sent more than `max` of `kind` in the last 10 minutes. */
export async function throttled(kind: string, max = 5) {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const key = `${kind}:${ip}`;
  const now = Date.now();
  const hits = (recent.get(key) ?? []).filter((t) => now - t < 10 * 60_000);
  hits.push(now);
  recent.set(key, hits);
  return hits.length > max;
}

import "server-only";
import { clientIp, overLimit } from "./rate-limit";

/** True when this visitor (by IP) has sent more than `max` of `kind` in the last 10 minutes. */
export async function throttled(kind: string, max = 5) {
  return overLimit(`${kind}:ip:${await clientIp()}`, max, 600);
}

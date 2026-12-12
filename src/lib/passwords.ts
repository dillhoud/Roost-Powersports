import { createHmac, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export const MIN_PASSWORD = 10;

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  const hash = await scrypt(pw, salt, 64);
  return `scrypt$${salt.toString("base64url")}$${hash.toString("base64url")}`;
}

export async function verifyPassword(pw: string, stored: string | null) {
  if (!stored) return false;
  const [algo, salt, hash] = stored.split("$");
  if (algo !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64url");
  const actual = await scrypt(pw, Buffer.from(salt, "base64url"), expected.length);
  return timingSafeEqual(actual, expected);
}

/** A readable temporary password for new dealer accounts, e.g. "trail-7q4m-ridge". */
export function tempPassword() {
  const words = ["trail", "ridge", "summit", "powder", "track", "throttle", "canyon", "timber", "glacier", "dune"];
  const pick = () => words[randomBytes(1)[0] % words.length];
  const mid = randomBytes(4).toString("hex").slice(0, 4);
  return `${pick()}-${mid}-${pick()}`;
}

/**
 * Session signature. It also covers the end of the password hash, so changing the password
 * ends every existing session for that account.
 */
export function sessionSignature(key: string, id: string, exp: number, passwordHash: string) {
  return createHmac("sha256", key).update(`${id}.${exp}.${passwordHash.slice(-24)}`).digest("base64url");
}

export function signaturesMatch(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

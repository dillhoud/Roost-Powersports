import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/**
 * Fetching links that dealers give us is a classic server-side request forgery risk: a link
 * could point at an internal service or cloud metadata (169.254.169.254). These helpers only
 * fetch public http(s) addresses, re-check every redirect, and only accept real raster images.
 */

/** A problem retrying won't fix (blocked address, not an image, gone). Others — timeouts, 5xx — are worth retrying. */
export class PermanentPhotoError extends Error {}
const permanent = (msg: string) => new PermanentPhotoError(msg);

/** True for loopback, private, link-local, carrier-grade NAT, multicast and other non-public addresses. */
export function isPrivateAddress(ip: string): boolean {
  const v = isIP(ip);
  if (v === 4) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) || // carrier-grade NAT
      (a === 169 && b === 254) || // link-local, cloud metadata
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 0) ||
      (a === 192 && b === 168) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224 // multicast, reserved, broadcast
    );
  }
  if (v === 6) {
    const s = ip.toLowerCase();
    if (s === "::" || s === "::1") return true;
    const mapped = s.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateAddress(mapped[1]);
    return /^(fc|fd|fe8|fe9|fea|feb|ff)/.test(s) || s.startsWith("64:ff9b:") || s.startsWith("2001:db8:");
  }
  return true; // not an IP at all: refuse
}

/** Hostnames allowed even when they resolve privately. Only for local testing (PHOTO_FETCH_ALLOW_HOSTS=localhost). */
function allowedPrivateHosts() {
  return new Set((process.env.PHOTO_FETCH_ALLOW_HOSTS ?? "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean));
}

export async function assertPublicUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw permanent("Not a valid link");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw permanent("Only http and https links are allowed");
  if (url.username || url.password) throw permanent("Links with passwords aren't allowed");
  if (allowedPrivateHosts().has(url.hostname.toLowerCase())) return url;
  if (url.port && url.port !== "80" && url.port !== "443") throw permanent("Only standard web ports are allowed");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true, verbatim: true }).catch(() => []);
  if (!addresses.length) throw new Error("That website couldn't be found");
  if (addresses.some((a) => isPrivateAddress(a.address))) throw permanent("That address isn't on the public internet");
  return url;
}

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

/** Recognises JPEG, PNG, WebP, GIF and AVIF/HEIC by their first bytes. SVG (which can carry scripts) is never accepted. */
export function sniffImage(b: Uint8Array): { ext: string; type: string } | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", type: "image/jpeg" };
  if (b[0] === 0x89 && ascii(1, 4) === "PNG") return { ext: "png", type: "image/png" };
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { ext: "webp", type: "image/webp" };
  if (ascii(0, 4) === "GIF8") return { ext: "gif", type: "image/gif" };
  if (ascii(4, 8) === "ftyp") {
    const brand = ascii(8, 12);
    if (brand === "avif" || brand === "avis") return { ext: "avif", type: "image/avif" };
    if (/^hei|^hev|^mif1/.test(brand)) return { ext: "heic", type: "image/heic" };
  }
  return null;
}

/** Downloads a public image: re-validates each redirect, caps size and time, and checks the bytes really are an image. */
export async function fetchPublicImage(raw: string, { timeoutMs = 15_000 } = {}) {
  let url = await assertPublicUrl(raw);
  const signal = AbortSignal.timeout(timeoutMs);
  for (let hop = 0; hop <= 3; hop++) {
    const res = await fetch(url, { redirect: "manual", signal, headers: { "User-Agent": "RoostPhotoCopier/1.0 (+https://roost.ca)", Accept: "image/*" } });
    if (res.status >= 300 && res.status < 400) {
      const next = res.headers.get("location");
      if (!next) throw new Error(`Redirect without a destination (${res.status})`);
      url = await assertPublicUrl(new URL(next, url).toString());
      continue;
    }
    if (!res.ok) throw res.status >= 500 || res.status === 429 ? new Error(`The website answered ${res.status}`) : permanent(`The website answered ${res.status}`);
    const declared = Number(res.headers.get("content-length") ?? 0);
    if (declared > MAX_IMAGE_BYTES) throw permanent("Image is over 15 MB");
    const reader = res.body?.getReader();
    if (!reader) throw new Error("Empty response");
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_IMAGE_BYTES) {
        await reader.cancel();
        throw permanent("Image is over 15 MB");
      }
      chunks.push(value);
    }
    const bytes = Buffer.concat(chunks);
    const kind = sniffImage(bytes);
    if (!kind) throw permanent("That link isn't a JPEG, PNG, WebP, GIF or AVIF image");
    return { bytes, ...kind };
  }
  throw permanent("Too many redirects");
}

import "server-only";
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { put } from "@vercel/blob";
import { hasDb, prisma } from "./db";
import { isStoredPhoto } from "./photo-host";
import { PermanentPhotoError, fetchPublicImage } from "./safe-fetch";

/**
 * Dealer photo links (from CSV uploads or pasted links) are copied into Roost's own storage,
 * so listings don't break when a dealer's website changes or deletes a sold unit's photos.
 *
 * Saving never waits for this: listings are saved with the dealer's links, copies are made in
 * the background, and each finished copy replaces the link in that dealer's listings.
 */

const MAX_ATTEMPTS = 3;

/** Local disk storage for development and tests only (Vercel's file system is read-only). */
const localStorage = () => process.env.LOCAL_PHOTO_STORAGE === "1" && !process.env.VERCEL;

export function photoStorageEnabled() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN) || localStorage();
}

/**
 * For a set of photo links: which ones we've already copied (link → our copy), queuing any we
 * haven't seen. `pending` counts links still waiting to be copied.
 */
export async function resolvePhotoMap(dealerId: string, urls: string[]): Promise<{ map: Map<string, string>; pending: number }> {
  const map = new Map<string, string>();
  if (!hasDb || !photoStorageEnabled()) return { map, pending: 0 };
  const outside = [...new Set(urls.filter((u) => !isStoredPhoto(u)))];
  if (!outside.length) return { map, pending: 0 };
  const known = await prisma.photoCopy.findMany({ where: { dealerId, sourceUrl: { in: outside } } });
  for (const k of known) if (k.status === "done" && k.url) map.set(k.sourceUrl, k.url);
  const seen = new Set(known.map((k) => k.sourceUrl));
  const missing = outside.filter((u) => !seen.has(u));
  if (missing.length) await prisma.photoCopy.createMany({ data: missing.map((sourceUrl) => ({ dealerId, sourceUrl })), skipDuplicates: true });
  const pending = missing.length + known.filter((k) => k.status === "pending").length;
  return { map, pending };
}

/** A listing's photo list with already-copied links swapped for our copies (queuing the rest). */
export async function resolvePhotos(dealerId: string, urls: string[]) {
  const { map, pending } = await resolvePhotoMap(dealerId, urls);
  return { photos: urls.map((u) => map.get(u) ?? u), pending };
}

async function store(dealerId: string, sourceUrl: string, bytes: Buffer, ext: string, type: string) {
  const name = `${createHash("sha1").update(sourceUrl).digest("hex").slice(0, 16)}.${ext}`;
  if (localStorage()) {
    const dir = path.join(process.cwd(), "public", "uploads", "listings", dealerId);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, name), bytes);
    return `/uploads/listings/${dealerId}/${name}`;
  }
  const blob = await put(`listings/${dealerId}/imported/${name}`, bytes, { access: "public", contentType: type, addRandomSuffix: true });
  return blob.url;
}

/**
 * Copies waiting photos until the time budget runs out. Safe to call from several places at
 * once: each row is claimed before it's worked on. Returns what it did.
 */
export async function copyPendingPhotos({ dealerId, budgetMs = 25_000, concurrency = 4 }: { dealerId?: string; budgetMs?: number; concurrency?: number } = {}) {
  const out = { copied: 0, failed: 0, remaining: 0 };
  if (!hasDb || !photoStorageEnabled()) return out;
  const deadline = Date.now() + budgetMs;

  while (Date.now() < deadline) {
    const batch = await prisma.photoCopy.findMany({
      where: {
        status: "pending",
        attempts: { lt: MAX_ATTEMPTS },
        // Retries wait a minute, so a site that's briefly down doesn't use up every attempt at once.
        OR: [{ attempts: 0 }, { updatedAt: { lt: new Date(Date.now() - 60_000) } }],
        ...(dealerId ? { dealerId } : {}),
      },
      orderBy: { createdAt: "asc" },
      take: concurrency,
    });
    if (!batch.length) break;

    await Promise.all(
      batch.map(async (row) => {
        // Claim the row: only one worker bumps this attempt number.
        const claimed = await prisma.photoCopy.updateMany({ where: { id: row.id, attempts: row.attempts, status: "pending" }, data: { attempts: { increment: 1 } } });
        if (!claimed.count) return;
        try {
          const img = await fetchPublicImage(row.sourceUrl);
          const url = await store(row.dealerId, row.sourceUrl, img.bytes, img.ext, img.type);
          await prisma.photoCopy.update({ where: { id: row.id }, data: { status: "done", url, error: null } });
          // Put our copy in place of the link in every listing of this dealer that uses it.
          await prisma.$executeRaw`UPDATE "Listing" SET "photos" = array_replace("photos", ${row.sourceUrl}, ${url}), "updatedAt" = NOW() WHERE "dealerId" = ${row.dealerId} AND ${row.sourceUrl} = ANY("photos")`;
          out.copied++;
        } catch (e) {
          // Give up straight away on links that can never work; retry timeouts and server errors.
          const last = e instanceof PermanentPhotoError || row.attempts + 1 >= MAX_ATTEMPTS;
          await prisma.photoCopy.update({ where: { id: row.id }, data: { error: (e as Error).message.slice(0, 300), ...(last ? { status: "failed" } : {}) } });
          if (last) out.failed++;
        }
      }),
    );
  }
  out.remaining = await prisma.photoCopy.count({ where: { status: "pending", attempts: { lt: MAX_ATTEMPTS }, ...(dealerId ? { dealerId } : {}) } });
  return out;
}

export async function photoCopyStatus(dealerId: string) {
  if (!hasDb || !photoStorageEnabled()) return { pending: 0, failed: 0 };
  const [pending, failed] = await Promise.all([
    prisma.photoCopy.count({ where: { dealerId, status: "pending", attempts: { lt: MAX_ATTEMPTS } } }),
    prisma.photoCopy.count({ where: { dealerId, status: "failed" } }),
  ]);
  return { pending, failed };
}

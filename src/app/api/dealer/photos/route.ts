import { NextResponse } from "next/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { currentMember } from "@/lib/dealer-auth";
import { can } from "@/lib/dealer-roles";
import { IMAGE_TYPES, MAX_LOGO_BYTES, MAX_PHOTO_BYTES, safeUploadPath } from "@/lib/upload-check";
import { overLimit } from "@/lib/rate-limit";

/** Errors the browser may see: short and safe, never a stack trace or internal detail. */
class UploadRefused extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

/**
 * Issues short-lived upload tokens so the dealer's browser can send photos straight to
 * Vercel Blob (large files never pass through our server). Needs BLOB_READ_WRITE_TOKEN,
 * which Vercel adds when you create a Blob store for the project.
 */
export async function POST(request: Request) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json({ error: "Photo uploads aren't set up yet." }, { status: 503 });
  }
  let body: HandleUploadBody;
  try {
    body = (await request.json()) as HandleUploadBody;
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        const m = await currentMember();
        if (!m) throw new UploadRefused("Session expired: log in again", 401);
        // Listing photos (listing editors), or the dealer's logo (owner), only in their own folder.
        const kind = safeUploadPath(pathname, m.dealer.id);
        if (!kind || !can(m.role, kind === "logo" ? "business" : "edit_listings")) throw new UploadRefused("Not allowed", 403);
        if (await overLimit(`upload:dealer:${m.dealer.id}`, 600, 3600)) throw new UploadRefused("Too many uploads: wait a minute", 429);
        return {
          allowedContentTypes: [...IMAGE_TYPES],
          maximumSizeInBytes: kind === "logo" ? MAX_LOGO_BYTES : MAX_PHOTO_BYTES,
          addRandomSuffix: true,
        };
      },
    });
    return NextResponse.json(result);
  } catch (e) {
    if (e instanceof UploadRefused) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error("photo upload token failed", e);
    return NextResponse.json({ error: "Upload failed" }, { status: 400 });
  }
}

import { NextResponse } from "next/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { currentDealer } from "@/lib/dealer-auth";

/**
 * Issues short-lived upload tokens so the dealer's browser can send photos straight to
 * Vercel Blob (large files never pass through our server). Needs BLOB_READ_WRITE_TOKEN,
 * which Vercel adds when you create a Blob store for the project.
 */
export async function POST(request: Request) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json({ error: "Photo uploads aren't set up yet." }, { status: 503 });
  }
  const body = (await request.json()) as HandleUploadBody;
  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        const dealer = await currentDealer();
        if (!dealer) throw new Error("Not logged in");
        // Listing photos, or the dealer's logo.
        if (!pathname.startsWith(`listings/${dealer.id}/`) && !pathname.startsWith(`logos/${dealer.id}/`)) throw new Error("Bad path");
        return {
          allowedContentTypes: ["image/jpeg", "image/png", "image/webp", "image/avif", "image/heic"],
          maximumSizeInBytes: 15 * 1024 * 1024,
          addRandomSuffix: true,
        };
      },
    });
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}

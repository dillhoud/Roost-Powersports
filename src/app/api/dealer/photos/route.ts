import { NextResponse } from "next/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { currentMember } from "@/lib/dealer-auth";
import { can } from "@/lib/dealer-roles";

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
        const m = await currentMember();
        if (!m) throw new Error("Not logged in");
        const dealer = m.dealer;
        // Listing photos (listing editors), or the dealer's logo (owner).
        const listingPhoto = pathname.startsWith(`listings/${dealer.id}/`) && can(m.role, "edit_listings");
        const logo = pathname.startsWith(`logos/${dealer.id}/`) && can(m.role, "business");
        if (!listingPhoto && !logo) throw new Error("Not allowed");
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

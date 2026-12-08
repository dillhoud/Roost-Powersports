import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Inventory CSV uploads go through a server action. Vercel caps request bodies at 4.5 MB.
    serverActions: { bodySizeLimit: "4mb" },
  },
  images: {
    // Thumbnails are made only for photos in our own storage (Vercel Blob), never for
    // arbitrary websites — that would let anyone use the site as a free image proxy.
    remotePatterns: [{ protocol: "https", hostname: "*.public.blob.vercel-storage.com" }],
    // Few sizes = few billed transformations. Cards use ~256–640px, the gallery up to 1200px.
    deviceSizes: [640, 828, 1200, 1920],
    imageSizes: [96, 256, 384],
    formats: ["image/webp"],
    // Stored photos never change (each upload gets a unique name), so cache resized copies for a month.
    minimumCacheTTL: 2_678_400,
  },
};

export default nextConfig;

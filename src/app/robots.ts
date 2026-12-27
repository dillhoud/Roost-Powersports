import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/email";

export default function robots(): MetadataRoute.Robots {
  return {
    // The admin, the dealer portal ("/dealer/", not the public "/dealers") and APIs aren't for search engines.
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/dealer/", "/api/"] },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}

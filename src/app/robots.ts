import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site/meta";

// Every page may be read; the API routes are not pages. The app's own pages ask a
// visitor to sign in (in the browser), so only the public website reads as content.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}

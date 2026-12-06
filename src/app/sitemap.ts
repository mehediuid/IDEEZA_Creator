import type { MetadataRoute } from "next";
import { publicPaths } from "@/lib/site/public-paths";
import { SITE_URL } from "@/lib/site/meta";

export default function sitemap(): MetadataRoute.Sitemap {
  return publicPaths().map((path) => ({
    url: `${SITE_URL}${path}`,
    changeFrequency: path.startsWith("/hackathons") ? "daily" : "weekly",
    priority: path === "/landing" ? 1 : 0.7,
  }));
}

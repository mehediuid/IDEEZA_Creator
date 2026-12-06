// What a shared link to IDEEZA's public website reads: the title, the plain
// one-line description and a real photo (an IDEEZA Hardware Hackathon table,
// public/og/ideeza-og.jpg, 1200 × 630). The root layout gives every page these;
// a public page names its own title and description with `shareMetaOf`.
// Pure: the root layout, server pages and the sitemap import it.

import type { Metadata } from "next";

/** The site's address: NEXT_PUBLIC_SITE_URL when set (no trailing slash), else the Vercel one. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://ideeza-creator.vercel.app").replace(/\/+$/, "");

export const SITE_NAME = "IDEEZA";
export const SITE_TITLE = "IDEEZA · Invent hardware by describing it";
export const SITE_DESCRIPTION =
  "Describe a hardware idea in plain words. IDEEZA AI makes the picture, the board, the schematic and the code, and you own and sell what you make.";

export const OG_IMAGE = {
  url: "/og/ideeza-og.jpg",
  width: 1200,
  height: 630,
  alt: "Makers at a table at the IDEEZA Hardware Hackathon",
} as const;

/** A public page's preview: its own title and description over the site's photo. */
export function shareMetaOf(title: string, description: string, path: string): Pick<Metadata, "openGraph" | "alternates"> {
  return {
    alternates: { canonical: path },
    openGraph: { type: "website", siteName: SITE_NAME, url: path, title, description, images: [OG_IMAGE] },
  };
}

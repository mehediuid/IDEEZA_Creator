import type { Metadata } from "next";
import { TokenAnalyticsPage } from "@/components/admin/tokens/dashboard/analytics-page";

export const metadata: Metadata = { title: "Token Analytics · IDEEZA Super Admin" };

/** Tokens › Analytics (Figma Super Admin V2 › Token Dashboard, 182:88152: the page 143:44894, its tooltips
 *  160:61421 · 160:62685 · 180:13938 · 180:15166, the period menu 180:16389 and Team and Advisors Details
 *  177:11111). The Figma titles it "$IDZ Token"; it is "Token Analytics" so it isn't the coin list's name. */
export default function AdminTokenAnalytics() {
  return <TokenAnalyticsPage />;
}

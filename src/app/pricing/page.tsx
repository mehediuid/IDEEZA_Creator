import type { Metadata } from "next";
import { LandingNav } from "@/components/landing/nav";
import { LandingFooter } from "@/components/landing/footer";
import { PublicPricing } from "@/components/pricing/public-pricing";
import { shareMetaOf } from "@/lib/site/meta";
import { planOf } from "@/lib/create/plans";

const TITLE = "Pricing · IDEEZA";
const DESCRIPTION = `Start free with ${planOf("free").credits} AI credits. Paid plans add AI credits every month and room for more published projects. Every plan can mint, list and buy.`;

export const metadata: Metadata = { title: TITLE, description: DESCRIPTION, ...shareMetaOf(TITLE, DESCRIPTION, "/pricing") };

// The public Pricing page (website P0). Like /landing and /events it sits
// outside the app shell, is open without signing in (lib/account/auth.ts
// `isOpenPath`) and pins the DS dark mode. Signed in, Settings › Plan & pricing
// is where a plan is changed; this page leads there.
export default function PricingPage() {
  return (
    <div data-theme="dark" className="min-h-screen overflow-x-clip bg-[var(--color-bg-page)] font-display text-[color:var(--color-text-primary)]">
      <LandingNav />
      <main>
        <PublicPricing />
      </main>
      <LandingFooter />
    </div>
  );
}

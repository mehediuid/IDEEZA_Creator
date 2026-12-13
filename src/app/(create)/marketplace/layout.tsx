// Every Explore marketplace page (the grid, a listing, its products, a sample): a paid buy asks for identity
// once first (gap 34, components/marketplace/buy-identity-gate.tsx).

import { BuyIdentityGate } from "@/components/marketplace/buy-identity-gate";

export default function MarketplaceLayout({ children }: { children: React.ReactNode }) {
  return <BuyIdentityGate>{children}</BuyIdentityGate>;
}

"use client";

// The presell campaign's banner (dev team's gap list, item 17). A project put up for sale in a
// presell campaign is sold as a Utility NFT, so it is locked until the buyer claims it or the
// campaign closes (lib/market/presell.ts); this says so where the lock would otherwise surprise.
//
// - The owner's version, at the top of the project page, its product pages and Earn (the
//   project page's `banners`, which the product page and Earn show too): "Locked: in campaign …".
//   A contributor preview reads the owner's version: nobody can change it.
// - The buyer's version, on Explore marketplace's pages of the project and its products (and in
//   Preview as buyer): "In a presell campaign: …".
// The DS Banner (M01), tone attention. Absent while the project isn't locked.

import { Banner } from "@/components/ideeza/banner";
import { buyerSide } from "@/lib/manual/project-route";
import { presellBuyerBanner, presellLockOf, presellOwnerBanner, usePresell } from "@/lib/market/presell";
import type { SlotProps } from "./slots";

export function PresellBanner({
  projectId,
  audience,
  now,
  className = "mb-8",
}: {
  projectId: string;
  audience: "owner" | "buyer";
  /** The page's minute clock, so a campaign that closes while the page is open lets go. */
  now: number;
  className?: string;
}) {
  const { hydrated, store } = usePresell();
  const lock = hydrated ? presellLockOf(store, projectId, now) : null;
  if (!lock) return null;
  const words = audience === "owner" ? presellOwnerBanner(lock) : presellBuyerBanner(lock);
  return (
    <Banner tone="attention" title={words.title} className={className}>
      {words.message}
    </Banner>
  );
}

/** The project page's banner slot: the buyer's side reads the buyer's version. */
export function PresellBannerSlot({ project, viewer, now }: SlotProps) {
  return <PresellBanner projectId={project.id} audience={buyerSide(viewer) ? "buyer" : "owner"} now={now} />;
}

/** Explore marketplace's banner slot: always the buyer's version. */
export function PresellBuyerBannerSlot({ project, now }: SlotProps) {
  return <PresellBanner projectId={project.id} audience="buyer" now={now} className="mb-10" />;
}

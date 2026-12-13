"use client";

// The product page's rail (P2-EDITOR-19, P2-TABS-3 as changed; spec §2.3), in
// order:
// 0. Activity (owner only; owner, 2026-10-13): this product's and its own
//    Physical / Virtual NFTs' current activity, each opening its history.
// 1. Marketplace: Physical NFT · Virtual NFT editions — PRODUCT_SLOTS.rail
//    (T27), the buyer's side only since Build and Earn P0 (the owner's
//    controls are Earn › Sell): it shows only listed tracks, else it is
//    absent. On Explore marketplace the Creator and On Innovations blocks
//    follow it (`buyer`), the order every marketplace page's rail keeps.
// 2. Specs and 3. Build check (product-facts.tsx; owner, 2026-10-11: facts
//    out of the header): a built product's labelled facts and its check, and
//    the project's network with a link to its tab (not on a post).
// 4. Editor: six rows into this product's editor, and the seed caption
//    (P2-EDITOR-11). Absent in every preview and on a locked project.
// On an Innovations post (`post`, read as a visitor) 0 is absent and the
// post's own blocks replace 1 and 4.
// From a 1024 px page container it is the 360 px column right of the tabs;
// below that it follows the tab panel, each block collapsible and closed at
// 400 px (COR-56). When every block is absent the rail is too: `:empty`
// drops the surface, and no empty frame is left behind.

import * as React from "react";
import { RAIL_SURFACE } from "../details/frame";
import { cn } from "@/lib/utils";
import type { ProductConfidence } from "@/lib/create/confidence";
import type { BuildProduct } from "@/lib/create/history";
import { can } from "@/lib/manual/permissions";
import { ActivityCard } from "../details/activity/activity-card";
import { ProductEditorBlock } from "./product-editor-block";
import { ProductCheckBlock, ProductSpecsBlock, useNetworkFact } from "./product-facts";
import { PRODUCT_SLOTS, type ProductSlotProps } from "./product-slots";

export function ProductRail({
  slot,
  built,
  confidence,
  partChanges,
  post,
  buyer,
  facts,
}: {
  slot: ProductSlotProps;
  /** This product inside the build of the version on screen; null when none stands behind it. */
  built: BuildProduct | null;
  confidence: ProductConfidence | null;
  /** The owner's "Built with your part changes: …" (PPL-7); null otherwise. */
  partChanges: string | null;
  /** An Innovations post's own blocks, which stand in for the Marketplace and Editor blocks (plan §6):
   *  the post shows the prices and buying stays on the Marketplace page. */
  post?: React.ReactNode;
  /** Explore marketplace: the Creator and On Innovations blocks under the Marketplace block, as on
   *  every marketplace page (owner, 2026-11-24: one rail everywhere; marketplace/rail-blocks.tsx). */
  buyer?: React.ReactNode;
  /** After Specs and Build check — the product's facts — as Legal follows Details on the project page:
   *  Explore marketplace's Legal information block (gap 4), absent while the project has no rights. */
  facts?: React.ReactNode;
}) {
  const Marketplace = PRODUCT_SLOTS.rail.marketplace;
  const network = useNetworkFact(slot, !post);
  return (
    <aside aria-label="Product record" className={cn(RAIL_SURFACE, "empty:hidden")}>
      {!post && can(slot.viewer, "facts.seeOwnerOnly") && <ActivityCard {...slot} productId={slot.product.id} />}
      {!post && Marketplace ? <Marketplace {...slot} /> : null}
      {buyer}
      {(built || network) && <ProductSpecsBlock product={built} partChanges={partChanges} network={network} />}
      {confidence && <ProductCheckBlock confidence={confidence} />}
      {facts}
      {post ?? (
        <ProductEditorBlock
          project={slot.project}
          productId={slot.product.id}
          viewer={slot.viewer}
          canCtx={slot.view.canCtx}
        />
      )}
    </aside>
  );
}

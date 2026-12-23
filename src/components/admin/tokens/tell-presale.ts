"use client";

// Tells the creator side's presale (Balance › Buy IDZ Token, and the phone app's) what the admin did to Sale
// For Promotion, which is that same presale: paused, closed or ending another day (lib/admin/ico.ts
// presaleAdminOf). Called after every write of the ICO record and of Blockchain Network's record (an
// Inactive network pauses what sells on it), so the two sides can't disagree. Prototype only: one browser.

import { NETWORKS_KEY, networksOf, networksStoreOf, offTimesOf } from "@/lib/admin/chains";
import { ICO_KEY, icoStoreOf, presaleAdminOf, withNetworkOffs } from "@/lib/admin/ico";
import { readPresaleAdmin, writePresaleAdmin } from "@/lib/wallet/use-earn-stores";

function kept(key: string): unknown {
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

export function tellPresale(): void {
  const networks = networksOf(networksStoreOf(kept(NETWORKS_KEY)));
  const next = presaleAdminOf(withNetworkOffs(icoStoreOf(kept(ICO_KEY)), offTimesOf(networks)), Date.now());
  const was = readPresaleAdmin();
  if (was.status !== next.status || was.endsAt !== next.endsAt) writePresaleAdmin(next);
}

// Owner decisions 2026-12-13 on the dev team's gap file:
// - gap 8/10: copies sell on their own, so a paused Main NFT listing keeps the marketplace page while
//   a Physical NFT or Virtual NFT copy is on sale (the Main NFT tab says it is paused).
// - the wallet can be changed before the mint, and while the mint is lazy; never once on chain.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "../../src");
const read = (p) => readFileSync(join(SRC, p), "utf8");

test("a paused Main NFT listing keeps the page while copies are on sale", () => {
  const gate = read("app/(create)/marketplace/[id]/off-market.tsx");
  assert.match(gate, /const copiesOnSale = liveTracksOf\(tracks, data\.sales, false\)\.length > 0;/);
  assert.match(gate, /if \(listing\.kind !== "paused" \|\| holds \|\| copiesOnSale\) return <>\{children\}<\/>;/);
});

test("the wallet line offers Change wallet before the mint, never once on chain", () => {
  const line = read("components/wallet/mint-cost.tsx");
  assert.match(line, /\{changeable && wallet\.identities\[makerId\(wallet\.account\)\]\?\.connected === true && <ChangeWallet/);
  assert.match(line, /writeDemoWallet\(walletSwitchAccount\(readWallet\(\), a\.index as AccountIndex\)\)/);
  const dialog = read("components/projects/listing/listing-dialog.tsx");
  assert.match(dialog, /changeable=\{mintStatus !== "onChain" && !\(editing && editing\.mintingType === "instant"\)\}/);
  // After a lazy mint the rail's Payout wallet row keeps its own change (P2-MINT-11).
  assert.match(read("components/projects/details/rail-outcome.tsx"), /function PayoutWalletControl/);
});

test("a buyer never reads the owner's relist step on a paused listing", () => {
  const summary = read("lib/manual/project-summary.ts");
  assert.match(summary, /s\.status === "paused" && !seesBuyers\s*\?\s*PAUSED_VISITOR_LINE/);
  assert.match(summary, /export const PAUSED_VISITOR_LINE = "The creator paused the Main NFT for now";/);
});

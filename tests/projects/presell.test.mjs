// Presell campaigns (gap item 17): a project in an open campaign is sold as a Utility NFT, so it is
// locked — every write, delete, product delete and the page's `can()` — until the buyer claims it or
// the campaign closes. The banners and the lock say so in their own words.
import { test } from "node:test";
import assert from "node:assert/strict";

const presell = await import("../../.tmp-test/lib/market/presell.js");
const { presellGuard, presellDeleteGuard } = await import("../../.tmp-test/lib/commerce/presell-guard.js");
const { decideWrite, lockOf, deleteBlockOfGuards } = await import("../../.tmp-test/lib/manual/guards.js");
const { deleteBlockOf } = await import("../../.tmp-test/lib/manual/permissions.js");
const { deleteFactsOf, canCtxOf } = await import("../../.tmp-test/lib/manual/project-read.js");
const { productDeleteBlockOf, productDeleteFactsOf } = await import("../../.tmp-test/lib/manual/delete-plan.js");
const { listingViewOf } = await import("../../.tmp-test/lib/market/listing.js");

const NOW = new Date(2026, 11, 6, 12, 0, 0, 0).getTime();
const DAY = 86_400_000;
const EMPTY = { version: 1, records: [] };
const project = { id: "p1", createdAt: 0, contributors: [] };

test("decodePresell keeps well-formed records and drops the rest", () => {
  const raw = JSON.stringify({
    version: 1,
    records: [
      { projectId: "p1", campaign: "Presell Round 1", since: 1, endsAt: 2, state: "open" },
      { projectId: "p2", campaign: "", since: 1, endsAt: 2, state: "open" },
      { projectId: "p3", campaign: "X", since: 1, endsAt: 2, state: "sold" },
      { projectId: "p4", campaign: "X", since: "1", endsAt: 2, state: "open" },
      7,
    ],
  });
  assert.deepEqual(presell.decodePresell(raw).records.map((r) => r.projectId), ["p1"]);
  assert.deepEqual(presell.decodePresell(null), EMPTY);
  assert.deepEqual(presell.decodePresell("not json"), EMPTY);
});

test("locked only while the record is open and the campaign hasn't closed", () => {
  const open = presell.startPresell(EMPTY, "p1", NOW);
  const r = presell.presellOf(open, "p1");
  assert.equal(r.campaign, presell.DEMO_PRESELL_CAMPAIGN);
  assert.equal(r.endsAt, NOW + presell.DEMO_PRESELL_DAYS * DAY);
  assert.deepEqual(presell.presellLockOf(open, "p1", NOW + DAY), { campaign: "Presell Round 1", since: NOW, endsAt: r.endsAt });
  assert.equal(presell.presellLockOf(open, "p2", NOW), null, "another project is free");
  assert.equal(presell.presellLockOf(open, "p1", r.endsAt), null, "the campaign closed");
  assert.equal(presell.presellLockOf(presell.endPresell(open, "p1"), "p1", NOW), null, "closed without a sale");
  assert.equal(presell.presellLockOf(presell.endPresell(open, "p1", "claimed"), "p1", NOW), null, "the buyer claimed it");
  // One record per project: putting it in again replaces the old one.
  const again = presell.startPresell(presell.endPresell(open, "p1"), "p1", NOW + DAY, "Round 2", 3);
  assert.equal(again.records.length, 1);
  assert.equal(presell.presellLockOf(again, "p1", NOW + 2 * DAY).campaign, "Round 2");
});

test("the words: the owner's banner, the buyer's banner, the lock line and the menu item", () => {
  const lock = { campaign: "Presell Round 1", since: NOW, endsAt: new Date(2026, 11, 20, 12).getTime() };
  assert.deepEqual(presell.presellOwnerBanner(lock), {
    title: "Locked: in campaign Presell Round 1",
    message:
      "This project is sold as a Utility NFT, so nobody can change its details, products, media or NFTs until the buyer claims it or the campaign closes on Dec 20, 2026.",
  });
  assert.deepEqual(presell.presellBuyerBanner(lock), {
    title: "In a presell campaign: Presell Round 1",
    message: "It is sold as a Utility NFT until Dec 20, 2026. Its details can't change until then.",
  });
  assert.equal(presell.presellLockLine(lock), "In the presell campaign Presell Round 1 until Dec 20, 2026, so nobody can change it.");
  assert.equal(presell.presellWaitLine(lock), "In the presell campaign Presell Round 1 until Dec 20, 2026.");
  assert.equal(presell.presellMenuLabel(false), "Put in a presell campaign");
  assert.equal(presell.presellMenuLabel(true), "Take out of the presell campaign");
});

test("the guard locks every write and delete while the campaign is open", () => {
  let store = presell.startPresell(EMPTY, "p1", NOW);
  const src = { store: () => store, subscribe: () => () => {}, now: () => NOW + DAY };
  const guards = [presellGuard(src)];
  for (const change of ["rename", "description", "cover", "addProduct", "editProduct", "dropProduct"]) {
    const v = decideWrite(project, change, NOW + DAY, guards).verdict;
    assert.equal(v.kind, "locked", change);
    assert.match(v.reason, /^In the presell campaign Presell Round 1 until /);
  }
  assert.equal(lockOf(project, guards)?.kind, "locked");
  const del = deleteBlockOfGuards(project, NOW + DAY, [presellDeleteGuard(src)]);
  assert.equal(del?.id, "locked");
  assert.equal(del?.reason, "A locked project can't be deleted.");

  store = presell.endPresell(store, "p1");
  assert.equal(decideWrite(project, "rename", NOW + DAY, guards).verdict.kind, "free");
  assert.equal(lockOf(project, guards), null);
  assert.equal(deleteBlockOfGuards(project, NOW + DAY, [presellDeleteGuard(src)]), null);
});

test("a guard's lock blocks delete last, locks canCtx, and blocks a product's delete", () => {
  const ownership = { maker: 100, holdings: [] };
  const listing = listingViewOf("p1", { listings: [], sales: [], bids: [], now: NOW, current: { name: "", description: "", products: [], cover: null, at: 0 } });
  const guardLock = { kind: "locked", reason: "In the presell campaign R until Dec 20, 2026, so nobody can change it." };
  const free = deleteFactsOf({ listing, sales: [], ownership, marketUnreadable: false });
  assert.equal(free.locked, undefined);
  assert.equal(deleteBlockOf(free), null);
  const facts = deleteFactsOf({ listing, sales: [], ownership, marketUnreadable: false, guardLock });
  assert.deepEqual(deleteBlockOf(facts), { id: "locked", reason: "A locked project can't be deleted.", detail: guardLock.reason });
  // A sold project keeps its own reason: the lock's rule is the last.
  assert.equal(deleteBlockOf({ ...facts, sold: { sharePct: 100, editions: 0 } }).id, "sold");

  const summary = { id: "p1", status: "private" };
  const mint = { status: "notMinted" };
  assert.equal(canCtxOf({ summary, mint, listing, ownership, lock: null, sales: [] }).locked, false);
  assert.equal(canCtxOf({ summary, mint, listing, ownership, lock: null, sales: [], guardLock }).locked, true);

  const product = productDeleteBlockOf(productDeleteFactsOf({ products: 2, deleteFacts: facts, sales: [], editions: [] }, "prd_a"));
  assert.deepEqual(product, { id: "locked", reason: guardLock.reason });
  assert.equal(productDeleteBlockOf(productDeleteFactsOf({ products: 1, deleteFacts: facts, sales: [], editions: [] }, "prd_a")).id, "onlyProduct");
});

test("Earn › Sell copy tiles in a presell campaign: on sale stays on sale with no Sell more; the rest read Locked, not Stopped", async () => {
  const { copyRowStateOf } = await import("../../.tmp-test/lib/market/sell-flow.js");
  const { copyTileOf } = await import("../../.tmp-test/lib/market/sell-desk.js");
  const lock = { campaign: "Presell Round 1", since: 0, endsAt: Date.UTC(2026, 11, 20, 12) };
  const lockLine = presell.presellTileLine(lock);
  assert.match(lockLine, /^Locked · in the presell campaign until /);
  const row = { productId: "prd_1", kind: "virtual", projectName: "Car", minted: true, given: false, manage: false, chainKnown: true, dropped: false, sales: [] };
  const listed = { id: "a", projectId: "proj_1", productId: "prd_1", kind: "virtual", use: "private", supply: { total: 10 }, createdAt: 1, lazy: true, demo: true, listing: { token: "ETH", regular: "0.01", extended: "0.02", royaltyPct: 5, listedAt: 2, updatedAt: 2 } };

  const onSale = copyRowStateOf({ ...row, tracks: [listed], lockLine });
  assert.equal(onSale.kind, "manage");
  assert.equal(onSale.more, null);
  const locked = copyRowStateOf({ ...row, tracks: [], lockLine });
  assert.deepEqual(locked, { kind: "blocked", line: lockLine, link: null });
  assert.equal(copyTileOf({ projectId: "proj_1", scope: "prd_1", kind: "virtual", state: locked, tracks: [], sales: [] }).chip.label, "Locked");
  // Without a campaign, a refused manage is still the sold-in-full "Stopped".
  assert.equal(copyRowStateOf({ ...row, tracks: [listed] }).line, "Stopped · the project was sold");
});

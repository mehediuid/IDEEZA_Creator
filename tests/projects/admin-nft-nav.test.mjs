// Super Admin › NFT Marketplace, Blockchain Network and Products: the sidebar rows and Report a problem's
// page names for the six pages of 2026-12-20 (the pages' own tests are admin-nft-market, admin-chains and
// admin-presell).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");
const P = await import("../../.tmp-test/lib/support/page-context.js");
const M = await import("../../.tmp-test/lib/admin/nft-market.js");
const C = await import("../../.tmp-test/lib/admin/chains.js");
const S = await import("../../.tmp-test/lib/admin/presell.js");
const R = await import("../../.tmp-test/lib/admin/projects.js");

test("NAV-1 the rows are built, and Products holds the Figma's three", () => {
  const nav = src("components/admin/nav.ts");
  for (const [label, slug] of [
    ["Marketplace", "nft-marketplace\\/marketplace"],
    ["Purchase History", "nft-marketplace\\/purchase-history"],
    ["Blockchain Network", "blockchain-network\\/network"],
    ["Collections", "blockchain-network\\/collections"],
    ["Campaign", "products\\/campaign"],
    ["Utility Project", "products\\/utility-project"],
  ])
    assert.match(nav, new RegExp(`label: "${label}", slug: "${slug}", icon: \\w+, built: true`), label);
  assert.match(nav, /label: "Telegram Bot", slug: "products\/telegram-bot", icon: TelegramIcon \}/, "Telegram Bot comes next");
  const order = ["Telegram Bot", "Campaign", "Utility Project"].map((w) => nav.indexOf(`label: "${w}"`));
  assert.deepEqual([...order].sort((a, b) => a - b), order);
});

test("NAV-2 Report a problem names every page", () => {
  const cases = [
    ["/admin/nft-marketplace/marketplace", "Super Admin › NFT Marketplace › Marketplace"],
    ["/admin/nft-marketplace/purchase-history", "Super Admin › NFT Marketplace › Purchase History"],
    ["/admin/blockchain-network/network", "Super Admin › Blockchain Network › Blockchain Network"],
    ["/admin/blockchain-network/network/base-sepolia", "Super Admin › Blockchain Network › Blockchain Network details"],
    ["/admin/blockchain-network/collections", "Super Admin › Blockchain Network › Collections"],
    ["/admin/products/campaign", "Super Admin › Products › Campaign"],
    ["/admin/products/campaign/cmp-pulse-watch", "Super Admin › Products › Presell campaign details"],
    ["/admin/products/utility-project", "Super Admin › Products › Utility Project"],
  ];
  for (const [path, page] of cases) assert.equal(P.pageRefFor(path).page, page, path);
});

test("NAV-3 the pages agree with each other and with Users › Projects & Products", () => {
  const today = "2026-12-20";
  const now = new Date(`${today}T10:00:00`).getTime();
  // Every Marketplace row of Users › Projects is a listing (the others are the other creators').
  const { listings, sales } = M.marketOf(today, now);
  const offers = R.projectsOf(R.EMPTY_PROJECTS, today)
    .filter((p) => p.status !== "removed")
    .flatMap((p) => p.offers);
  assert.equal(listings.filter((l) => l.linked).length, offers.length);
  assert.equal(sales.length, listings.reduce((a, l) => a + l.sold, 0));
  // Every collection mints on a network the Blockchain Network page has; every campaign sells a Presell
  // collection on its own network, one NFT for each of its Utility Projects.
  const nets = C.networksOf(C.EMPTY_NETWORKS);
  const cols = C.collectionsOf(C.EMPTY_COLLECTIONS);
  for (const c of cols) assert.ok(C.networkById(nets, c.networkId), c.name);
  const utility = S.utilityOf(S.EMPTY_UTILITY);
  for (const u of utility) assert.equal(C.collectionById(cols, u.collectionId)?.type, "presell", u.name);
  for (const k of S.campaignsOf(S.EMPTY_CAMPAIGNS)) {
    const col = C.collectionById(cols, k.collectionId);
    assert.equal(col?.type, "presell", k.name);
    assert.equal(col?.networkId, k.networkId, k.name);
    assert.equal(k.nftCount, S.nftCountOf(k.collectionId, utility), k.name);
    assert.equal(C.networkById(nets, k.networkId)?.status, "active", k.name);
  }
  // Minted projects are counted under a collection the Collections page has.
  const counts = C.projectCountsOf(today);
  for (const id of counts.keys()) assert.ok(cols.some((c) => c.id === id), id);
});

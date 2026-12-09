// Explore marketplace design gaps (2026-12-06): the Main NFT's mint badge on a card (gap 37), a holder's copy on
// sale as a card with its units left (gap 36), and the way back to your own project stays the Testnet strip's (gap 21, owner 2026-11-15).
// Re-check 2026-12-09: the buyer's legal footnote (gaps 4, 14) and the Utility NFT pill on the marketplace page (gap 9).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const M = await import("../../.tmp-test/lib/market/market-list.js");
const S = await import("../../.tmp-test/lib/market/sample-market.js");

const SRC = join(dirname(fileURLToPath(import.meta.url)), "../../src");
const code = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const read = (path) => code(readFileSync(join(SRC, path), "utf8"));

function listing(overrides = {}) {
  return {
    id: "lst_1",
    projectId: "p1",
    slot: "main",
    source: "page",
    listedAt: 1000,
    updatedAt: 1000,
    type: "buyNow",
    token: "MATIC",
    price: "0.05",
    percentSelling: 100,
    royaltiesPct: 10,
    mintingType: "lazy",
    network: "mumbai",
    collection: "Test",
    benefits: [],
    metadata: { name: "Car", description: "", products: [], cover: null, at: 1000 },
    status: "live",
    events: [],
    ...overrides,
  };
}

function item(overrides = {}) {
  return {
    projectId: "p1",
    name: "Car",
    cover: null,
    productCount: 1,
    listing: listing(),
    copies: null,
    status: "live",
    sale: null,
    auction: null,
    holding: null,
    sortAt: 1000,
    mint: "lazy",
    ...overrides,
  };
}

function resale(overrides = {}) {
  return {
    id: "rsl_1",
    copyKey: "p1:trk:#7",
    source: "own",
    projectId: "p1",
    projectName: "Car",
    kind: "physical",
    use: "Business use",
    product: null,
    serial: 7,
    of: 50,
    sellerId: "buyer-sam",
    sellerAddress: "0x0",
    price: "0.05",
    token: "ETH",
    network: "baseSepolia",
    royaltyPct: 10,
    listedAt: 5000,
    updatedAt: 5000,
    status: "listed",
    cancelledAt: null,
    sale: null,
    demo: true,
    ...overrides,
  };
}

const project = (overrides = {}) => ({ name: "Car", cover: "/c.png", productCount: 2, productIdOf: (n) => (n === "Remote" ? "prod_remote" : null), ...overrides });

// ─────────────── gap 37: the Main NFT's mint ───────────────

test("mainMintOf: the mint record outranks the listing's type", () => {
  assert.equal(M.mainMintOf("lazy", null), "lazy");
  assert.equal(M.mainMintOf("instant", null), "minted");
  assert.equal(M.mainMintOf("instant", "lazyMinted"), "lazy");
  assert.equal(M.mainMintOf("lazy", "onChain"), "minted");
  assert.equal(M.mainMintOf("lazy", "notMinted"), "lazy");
  assert.equal(M.mainMintOf("instant", "legacy"), "minted");
});

test("a For sale card with its Main NFT on sale says Lazy mint or Minted", () => {
  assert.equal(M.listingCardFacts(item(), 0).mint, "Lazy mint");
  assert.equal(M.listingCardFacts(item({ mint: "minted" }), 0).mint, "Minted");
  const auction = item({ listing: listing({ type: "auction", price: undefined, minBid: "0.02", endsAt: 999_999 }), auction: { phase: "running", top: null, minNext: "0.02", msLeft: 5000 } });
  assert.equal(M.listingCardFacts(auction, 0).mint, "Lazy mint");
});

test("no mint badge on a copies-only card, a sold card, Purchased, an ended auction, or with a copy's tag lit", () => {
  const copies = { count: 1, kinds: ["physical"], from: { amount: "0.4", token: "MATIC" }, fromKind: "physical", byKind: { physical: { amount: "0.4", token: "MATIC", count: 1 } }, listedAt: 1 };
  assert.equal(M.listingCardFacts(item({ listing: null, copies, mint: null }), 0).mint, null);
  const sale = { id: "s1", listingId: "lst_1", projectId: "p1", at: 2, buyerId: "buyer-mira", item: { nft: "main", sharePct: 100 }, price: "0.05", token: "MATIC" };
  assert.equal(M.listingCardFacts(item({ status: "sold", sale }), 0, "sold").mint, null);
  assert.equal(M.listingCardFacts(item({ status: "sold", sale, holding: { sharePct: 100 } }), 0, "purchased").mint, null);
  const ended = item({ status: "ended", listing: listing({ type: "auction", price: undefined, minBid: "0.02", endsAt: 1 }), auction: { phase: "ended", top: null, minNext: "0.02", msLeft: 0 } });
  assert.equal(M.listingCardFacts(ended, 0).mint, null);
  const both = item({ copies });
  assert.equal(M.listingCardFacts(both, 0, "forSale", null, "physical").mint, null);
  assert.equal(M.listingCardFacts(both, 0, "forSale", null, "main").mint, "Lazy mint");
});

test("marketItemsOf reads the project's mint; every sample's Main card is a lazy mint", () => {
  const projects = [{ id: "p1", name: "Car", cover: null, productCount: 1, mint: "onChain" }];
  const [own] = M.marketItemsOf([listing()], projects, [], [], null, 0);
  assert.equal(own.mint, "minted");
  const [plain] = M.marketItemsOf([listing({ mintingType: "lazy" })], [{ ...projects[0], mint: null }], [], [], null, 0);
  assert.equal(plain.mint, "lazy");
  const samples = S.sampleMarketItemsOf([], null);
  assert.ok(samples.some((i) => i.listing));
  for (const i of samples) assert.equal(i.mint, i.listing ? "lazy" : null);
});

// ─────────────── gap 36: a holder's copy on sale ───────────────

test("resaleItemsOf: one card per copy still for sale by its holder, units for a Physical copy", () => {
  const list = [
    resale(),
    resale({ id: "rsl_v", kind: "virtual", copyKey: "p1:trk2:#2" }),
    resale({ id: "rsl_gone", status: "cancelled" }),
    resale({ id: "rsl_sold_on", copyKey: "p1:trk:#9" }),
    resale({ id: "rsl_nowhere", projectId: "p404" }),
    resale({ id: "rsl_prod", product: "Remote", copyKey: "p1:trk3:#1" }),
    resale({ id: "rsl_prod_gone", product: "Unknown", copyKey: "p1:trk4:#1" }),
  ];
  const holder = (r) => (r.copyKey === "p1:trk:#9" ? "buyer-leo" : r.sellerId);
  const items = M.resaleItemsOf(list, holder, (id) => (id === "p1" ? project() : null), () => ({ left: 40, of: 50 }));
  assert.deepEqual(items.map((i) => i.resale.id), ["rsl_1", "rsl_v", "rsl_prod"]);
  const [phys, virt, prod] = items;
  assert.deepEqual(phys.resale.units, { left: 40, of: 50 });
  assert.equal(virt.resale.units, null);
  assert.equal(prod.resale.productId, "prod_remote");
  assert.equal(phys.status, "live");
  assert.equal(phys.holding, null);
  assert.equal(phys.sortAt, 5000);
  assert.equal(phys.cover, "/c.png");
  assert.equal("creator" in phys, false, "this browser's own project: the card names you by name");
  const sample = M.resaleItemsOf([resale()], (r) => r.sellerId, () => project({ creator: "Mira Chen" }), () => ({ left: 1, of: 1 }));
  assert.equal(sample[0].creator, "Mira Chen");
});

test("a resale card: Resale, its kind's tag lit, Current price, Units left 40 of 50", () => {
  const [phys] = M.resaleItemsOf([resale()], (r) => r.sellerId, () => project(), () => ({ left: 40, of: 50 }));
  const f = M.listingCardFacts(phys, 0);
  assert.equal(f.badge, "Resale");
  assert.deepEqual(f.tags, [{ kind: "physical", label: "Physical NFT", on: true }]);
  assert.deepEqual(f.price, { label: "Current price", amount: "0.05", token: "ETH" });
  assert.deepEqual(f.side, { label: "Units left", value: "40 of 50" });
  assert.equal(f.action, "View details");
  assert.equal(f.mint, null);
  const [virt] = M.resaleItemsOf([resale({ kind: "virtual" })], (r) => r.sellerId, () => project(), () => ({ left: 1, of: 1 }));
  const v = M.listingCardFacts(virt, 0);
  assert.deepEqual(v.tags, [{ kind: "virtual", label: "Virtual NFT", on: true }]);
  assert.equal(v.side, null);
});

test("resale cards count under For sale, read as Buy now, and sort by their own price", () => {
  const [r] = M.resaleItemsOf([resale({ price: "0.01", token: "MATIC" })], (x) => x.sellerId, () => project(), () => ({ left: 40, of: 50 }));
  const all = [item(), r];
  const res = M.filterMarket(all, { tab: "forSale", q: "", type: "all", sort: "priceAsc", page: 1 });
  assert.equal(res.counts.forSale, 2);
  assert.equal(res.counts.sold, 0);
  assert.equal(res.counts.purchased, 0);
  assert.equal(res.items[0].resale?.id, "rsl_1", "0.01 MATIC before 0.05 MATIC");
  assert.equal(M.filterMarket(all, { tab: "forSale", q: "", type: "buyNow", sort: "newest", page: 1 }).items.length, 2);
  assert.equal(M.filterMarket(all, { tab: "forSale", q: "", type: "auction", sort: "newest", page: 1 }).items.length, 0);
});

test("cardHrefOf: a card opens its details page; a resale opens its kind's tab, a product's copy its product page", () => {
  assert.equal(M.cardHrefOf({ projectId: "p1" }, null, "nft"), "/marketplace/p1");
  assert.equal(M.cardHrefOf({ projectId: "p1" }, "virtual", "nft"), "/marketplace/p1?nft=virtual");
  const [phys, prod] = M.resaleItemsOf([resale(), resale({ id: "r2", product: "Remote", kind: "virtual" })], (r) => r.sellerId, () => project(), () => null);
  assert.equal(M.cardHrefOf(phys, "main", "nft"), "/marketplace/p1?nft=physical");
  assert.equal(M.cardHrefOf(prod, null, "nft"), "/marketplace/p1/products/prod_remote?nft=virtual");
});

test("the grid adds the holders' copies and the cards draw the mint badge", () => {
  const page = read("components/marketplace/marketplace-page.tsx");
  assert.match(page, /resaleItemsOf\(onResale,/);
  assert.match(page, /mint: mintViewOf\(p, null, market\.data\.sales\)\.status/);
  const card = read("components/marketplace/listing-card.tsx");
  assert.match(card, /\{f\.mint && \(/);
  assert.match(card, /const href = cardHrefOf\(item, picked, NFT_PARAM\);/);
});

// ─────────────── gap 21: the way back to your own project ───────────────

test("your own listing's way back is the Testnet strip's Your project page, never the header (owner, 2026-11-15)", () => {
  const header = read("components/marketplace/market-header.tsx");
  assert.doesNotMatch(header, /href=\{?[`"']\/projects\//, "no link to the owner's side in the buyer's header");
  assert.doesNotMatch(header, /Manage project/);
  const strip = read("components/marketplace/demo-buyer-banner.tsx");
  assert.match(strip, /href=\{`\/projects\/\$\{projectId\}`\}/);
  assert.match(strip, /Your project page/);
  assert.match(read("components/marketplace/market-slots.tsx"), /<DemoBuyerBanner className="mb-10" projectId=\{project\.id\} \/>/);
});

// ─────────────── re-check 2026-12-09: what a buyer reads on the marketplace page ───────────────

test("a buyer reads the rights as the creator's, the owner as their own (gap items 4 and 14)", () => {
  const legal = read("components/projects/details/rail-legal.tsx");
  assert.match(legal, /editable \? "As stated by you — not verified\." : "As stated by the creator — not verified\."/);
  assert.match(legal, /\{footnoteOf\(editable\)\}/);
  assert.doesNotMatch(legal, /\{FOOTNOTE\}/, "no one fixed footnote for owner and buyer alike");
});

test("the marketplace page shows the Utility NFT pill after the status chip, as Preview as buyer does (gap item 9)", () => {
  const header = read("components/marketplace/market-header.tsx");
  assert.match(header, /import \{ UtilityPill \} from "@\/components\/projects\/listing\/utility-pill";/);
  assert.match(header, /const PARTS = \{ titleRow: \[MarketShare\], statusRow: \[UtilityPill\] \};/);
});

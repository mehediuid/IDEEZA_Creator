// What a buyer sees on Explore marketplace (design gaps, 2026-12-13, builder A):
// gap 4 Legal information on the marketplace product page · gap 8/10 a paused copy reads "Paused" ·
// gaps 14/18 the "Sales" block (never "Customers") · gap 35 the creator's wallet · gap 7 the auction winner
// claims · gap 34 identity once before any paid buy.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const E = await import("../../.tmp-test/lib/market/editions.js");
const PS = await import("../../.tmp-test/lib/market/public-sales.js");
const CH = await import("../../.tmp-test/lib/market/chain-record.js");
const LF = await import("../../.tmp-test/lib/market/listing-flow.js");
const L = await import("../../.tmp-test/lib/market/listing.js");
const N = await import("../../.tmp-test/lib/notifications/sources.js");

const SRC = join(dirname(fileURLToPath(import.meta.url)), "../../src");
const code = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const read = (path) => code(readFileSync(join(SRC, path), "utf8"));
const M = "components/marketplace/";

// ─────────────────────────── gap 4: Legal information ───────────────────────────

test("gap 4: the marketplace product page shows the project's Legal information after the product's facts", () => {
  const page = read("components/projects/product/product-page.tsx");
  assert.match(page, /facts=\{market \? <RailLegal project=\{project\} view=\{view\} viewer=\{viewer\}/, "only on Explore marketplace");
  const rail = read("components/projects/product/product-rail.tsx");
  const check = rail.indexOf("<ProductCheckBlock");
  const facts = rail.indexOf("{facts}");
  assert.ok(check > 0 && facts > check, "after Specs and Build check, as Legal follows Details on the project page");
  // The same block as the project page: absent while there are no rights, the buyer's own note.
  const legal = read("components/projects/details/rail-legal.tsx");
  assert.match(legal, /As stated by the creator — not verified\./);
});

// ─────────────────────────── gap 8/10: a paused copy ───────────────────────────

const track = (over = {}) => ({
  id: "t1",
  projectId: "p1",
  productId: "__project__",
  kind: "physical",
  use: "private",
  supply: { total: 10 },
  createdAt: 1,
  lazy: true,
  listing: { token: "ETH", regular: "0.1", extended: "0.2", royaltyPct: 10, listedAt: 1, updatedAt: 1 },
  demo: true,
  ...over,
});

test("gap 8/10: the creator pauses a copy and resumes it; a paused copy stays listed but isn't live", () => {
  const paused = E.pauseTrack([track()], "t1", 50);
  assert.equal(paused[0].listing.pausedAt, 50);
  assert.equal(E.isTrackPaused(paused[0]), true);
  assert.equal(E.pauseTrack(paused, "t1", 60), null, "pausing twice writes nothing");
  assert.deepEqual(E.liveTracksOf(paused, [], false), [], "not on sale while paused");
  const edited = E.editTrackListing(paused, "t1", { token: "ETH", regular: "0.3", extended: "0.4", royaltyPct: 10 }, 70);
  assert.equal(edited[0].listing.pausedAt, 50, "an edit keeps it paused");
  const back = E.resumeTrack(paused, "t1", 80);
  assert.equal(E.isTrackPaused(back[0]), false);
  assert.equal("pausedAt" in back[0].listing, false);
  assert.equal(E.liveTracksOf(back, [], false).length, 1);
  assert.equal(E.COPY_PAUSED_LINE, "Paused by the creator — it can't be bought right now.");
});

test("gap 8/10: the buy box reads Paused (greyed, unpickable) with the line under the rows; nobody can buy it", () => {
  const panel = read(M + "copy-panel.tsx");
  assert.match(panel, /aside: soldOut \? "Sold out" : off \? "Paused" :/);
  assert.match(panel, /disabled: soldOut \|\| off/);
  assert.match(panel, /\{anyPaused && <p className="m-0 text-md text-text-secondary">\{COPY_PAUSED_LINE\}<\/p>\}/);
  assert.match(panel, /!card\.soldOut && !paused && \(\s*<BuyCopy/);
  assert.match(read(M + "purchase-dialog.tsx"), /if \(isTrackPaused\(cur\)\) return PAUSED;/, "the purchase rechecks it");
  const owner = read("components/projects/editions/edition-block.tsx");
  assert.match(owner, /\{paused \? "Resume sales" : "Pause sales"\}/);
  assert.match(read("lib/market/sell-desk.ts"), /allPaused \? \{ label: "Paused", tone: "warning" \}/);
});

// ─────────────────────────── gaps 14/18: Sales ───────────────────────────

const sale = (id, at, item, buyerId = "buyer-mira") => ({
  id,
  listingId: "l",
  projectId: "p1",
  buyerId,
  buyerAddress: "0x1",
  sellerAddress: "0x2",
  item,
  via: "buyNow",
  token: "ETH",
  price: "0.1",
  payout: "0.0975",
  fees: { ideeza: "0.0025", network: { coin: "ETH", amount: "0.0001" } },
  royaltiesPct: 10,
  network: "baseSepolia",
  collection: "c",
  mint: { status: "lazyMinted", tokenId: null },
  mintedAtSale: true,
  txHash: "0x",
  at,
  benefits: [],
  demo: true,
});
const copy = (productId, productName, use = "private", nft = "physical") => ({ nft, trackId: "t", productId, productName, use, tier: "regular", serial: 1 });

test("gaps 14/18: Sales rows name what was bought in the marketplace's words, newest first", () => {
  const sales = [
    sale("s1", 10, { nft: "main", sharePct: 25 }),
    sale("s2", 30, copy("project", "Car", "commercial", "virtual"), "buyer-leo"),
    sale("s3", 20, copy("hub", "Hub"), "buyer-sam"),
  ];
  const resale = {
    id: "r1",
    source: "own",
    projectId: "p1",
    kind: "physical",
    product: "Hub",
    sellerId: "buyer-sam",
    price: "0.2",
    token: "ETH",
    status: "sold",
    sale: { buyerId: "buyer-mira", at: 40 },
  };
  const rows = PS.publicSalesOf({ project: { id: "p1", name: "Car" }, sales, resales: [resale], scope: { kind: "project" } });
  assert.deepEqual(
    rows.map((r) => [r.name, r.what]),
    [
      ["Mira", "Physical NFT · Hub · bought from Sam"],
      ["Leo", "Virtual NFT · Business use"],
      ["Sam", "Physical NFT · Personal use · Hub"],
      ["Mira", "Main NFT · 25%"],
    ],
  );
  const product = PS.publicSalesOf({ project: { id: "p1", name: "Car" }, sales, resales: [resale], scope: { kind: "product", productId: "hub", productName: "Hub" } });
  assert.deepEqual(product.map((r) => r.what), ["Physical NFT · bought from Sam", "Physical NFT · Personal use"], "a product page: only its copies");
  assert.equal(PS.saleWhatOf({ nft: "main", sharePct: 100 }, true), "Main NFT");
  assert.equal(PS.SALES_SHOWN, 5);
  assert.equal(PS.salesCountText(1), "1 sale");
});

test("gaps 14/18: a sample's Sales are this browser's purchases of it and its copies' resales", () => {
  const rows = PS.samplePublicSalesOf(
    "p7",
    [
      { id: "x1", projectId: "p7", kind: "main", name: "Main NFT", buyerId: "buyer-leo", price: "1", token: "ETH", at: 5 },
      { id: "x2", projectId: "p8", kind: "main", name: "Main NFT", buyerId: "buyer-leo", price: "1", token: "ETH", at: 6 },
    ],
    [],
  );
  assert.deepEqual(rows.map((r) => r.id), ["x1"]);
});

test("gaps 14/18: the Sales block sits after the Marketplace box's neighbours on every marketplace page, never 'Customers'", () => {
  const block = read(M + "sales-block.tsx");
  assert.match(block, /<RailBlock title="Sales"/);
  assert.match(block, /Show all \{rows\.length\}/);
  assert.match(block, /<ModalFrame open=\{all\}/);
  assert.match(block, /<Avatar size="sm"/);
  assert.match(block, /<PersonName id=\{r\.buyerId\}/);
  assert.doesNotMatch(block, /Customers/);
  assert.match(block, /if \(rows\.length === 0\) return null;/, "hidden while nothing was sold");
  const slots = read(M + "market-slots.tsx");
  assert.match(slots, /<StoryRailBlock \{\.\.\.props\} \/>\s*<MarketSalesBlock \{\.\.\.props\} \/>/);
  assert.match(read("components/projects/product/product-page.tsx"), /<StoryRailBlock project=\{project\} viewer=\{viewer\} \/>\s*<MarketSalesBlock project=\{project\} view=\{view\} viewer=\{viewer\} product=\{product\} \/>/);
  assert.match(read(M + "sample-market-page.tsx"), /<SampleStoryBlock post=\{post\} \/>\s*<SampleSalesBlock feedId=\{feedId\}/);
});

// ─────────────────────────── gap 35: the creator's wallet ───────────────────────────

test("gap 35: NFT details and the blockchain record show the creator's wallet, shortened, with a copy button", () => {
  const w = "0x" + "12".repeat(20);
  const rows = CH.chainRowsOf({ kind: "main", network: "baseSepolia", collection: "c", tokenId: null, lazy: true, holder: "Mira", creatorWallet: w, txs: [] }, () => "d");
  const row = rows.find((r) => r.label === "Creator's wallet");
  assert.equal(row.value, "0x1212…1212");
  assert.equal(row.copy, w);
  assert.ok(rows.find((r) => r.label === "Held by"), "Held by stays");
  const a = CH.sampleCreatorWallet("aiko");
  assert.match(a, /^0x[0-9a-f]{40}$/);
  assert.equal(a, CH.sampleCreatorWallet("aiko"), "the same every visit");
  assert.notEqual(a, CH.sampleCreatorWallet("tomas"));
  const parts = read(M + "offer-parts.tsx");
  assert.match(parts, /toast\(\(await copyText\(address\)\) \? "Wallet address copied" :/);
  assert.match(parts, /\{r\.copy && <CopyAddress address=\{r\.copy\} \/>\}/);
  assert.match(read(M + "buyer-rail.tsx"), /const creatorWallet = payoutAddressOf\(view\.mint\.record\);/, "a listing: the mint's payout wallet, a lazy mint's too");
  assert.match(read(M + "copy-panel.tsx"), /<CreatorWalletRow address=\{payoutAddressOf\(view\.mint\.record\)\} \/>/);
  assert.equal((read(M + "sample-offer-box.tsx").match(/<CreatorWalletRow address=\{sampleCreatorWallet\(post\.creator\.id\)\} \/>/g) ?? []).length, 2);
});

// ─────────────────────────── gap 7: the winner claims ───────────────────────────

const NOW = 1_000_000;
const auction = { id: "a1", projectId: "p1", type: "auction", status: "live", endsAt: NOW - 1000, token: "ETH" };
const bids = [
  { id: "b1", listingId: "a1", bidderId: "buyer-leo", amount: "0.2", token: "ETH", at: 1 },
  { id: "b2", listingId: "a1", bidderId: "buyer-mira", amount: "0.3", token: "ETH", at: 2 },
];

test("gap 7: the winner hears it once in the bell; it goes once the auction sells", () => {
  const notices = N.marketNotices({ listings: [auction], sales: [], bids }, [{ id: "p1", name: "Car" }], NOW);
  const won = notices.filter((n) => n.id === "auction-won:a1");
  assert.equal(won.length, 1);
  assert.equal(won[0].title, "You won the auction for Car");
  assert.equal(won[0].href, "/marketplace/p1");
  const running = N.marketNotices({ listings: [{ ...auction, endsAt: NOW + 5000 }], sales: [], bids }, [{ id: "p1", name: "Car" }], NOW);
  assert.equal(running.some((n) => n.id === "auction-won:a1"), false);
  const sold = N.marketNotices({ listings: [auction], sales: [{ ...sale("s", 3, { nft: "main", sharePct: 100 }), listingId: "a1" }], bids }, [{ id: "p1", name: "Car" }], NOW);
  assert.equal(sold.some((n) => n.id === "auction-won:a1"), false);
});

test("gap 7: the creator reads who it waits for, and can still close it", () => {
  assert.equal(L.bidderNameOf("buyer-mira"), "Mira");
  const src = read("lib/market/listing-flow.ts");
  assert.match(src, /`Ended · waiting for \$\{bidderNameOf\(a\.top\.bidderId\)\} to claim, or close it\.`/);
  assert.match(read("lib/market/listing.ts"), /`Auction ended · waiting for \$\{bidderNameOf\(a\.top\.bidderId\)\} to claim, or close it`/);
  assert.match(read("lib/market/sell-desk.ts"), /`Waiting for \$\{bidderNameOf\(top\.bidderId\)\} to claim`/);
  void LF;
});

test("gap 7: the buy box's ended auction — the winner claims through the wallet, the others read who won", () => {
  const claim = read(M + "auction-claim.tsx");
  assert.match(claim, />You won the auction</);
  assert.match(claim, /Claim the NFT\s*<\/Button>/);
  assert.match(claim, /The auction ended\. \{buyerNameOf\(winner\.bidderId\)\} won it\./);
  assert.match(claim, /Your bid is back in your demo wallet\./);
  assert.match(claim, /via: "auctionWin"/, "the same Sale the creator's Close writes");
  assert.match(claim, /releases: listing\.id/, "the held bid pays for it");
  assert.match(claim, /settleWithWallets\(/, "the creator's Close's own winner rule");
  assert.match(claim, /recheck: \(\) => claimBlock\(listing, bid\.id\)/, "never twice: closed or claimed meanwhile");
  assert.match(read(M + "buyer-rail.tsx"), /canClaim=\{canBuy\}/);
  assert.match(read(M + "bid-card.tsx"), /endedBody \?\? </);
});

// ─────────────────────────── gap 34: identity before a paid buy ───────────────────────────

test("gap 34: every marketplace page asks an unverified account for identity once before a paid buy", () => {
  const gate = read(M + "buy-identity-gate.tsx");
  assert.match(gate, /BUY_IDENTITY_TITLE = "Verify your identity to buy"/);
  assert.match(gate, /BUY_IDENTITY_LINE = "IDEEZA checks who buys NFTs once\. It takes a minute\."/);
  assert.match(gate, /req\.purpose === "purchase" \|\| req\.purpose === "bid"/, "Buy now, Place bid, Claim, a resale's Buy");
  assert.match(gate, /!parseKyc\(readKycRaw\(\)\)/, "the same record a withdrawal reads");
  assert.match(gate, /<IdentityForm formId=\{formId\}/, "the same Level 1 step as Settings › Get paid");
  assert.match(gate, /hierarchy="ghost"[^>]*onClick=\{\(\) => finish\(false\)\}>\s*Cancel/);
  assert.match(gate, />\s*Verify now\s*</);
  assert.match(gate, /return parent\.request\(req, opts\);/, "then the wallet's confirm, with the same pick");
  assert.match(read("app/(create)/marketplace/layout.tsx"), /<BuyIdentityGate>\{children\}<\/BuyIdentityGate>/);
});

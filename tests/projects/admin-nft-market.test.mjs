// Super Admin › NFT Marketplace › Marketplace and Purchase History (Figma Super Admin V2 › "NFT Marketplace
// List" 12511:1821 and "NFT Purchase History" 12511:29520). The listings are the marketplace ledger's
// (lib/admin/market-ledger.ts): Users › Projects & Products' Marketplace rows, as many, sold as many, at
// their price and token, and the other creators' listings, which have no page there; IDEEZA takes
// 2.5% of every sale; the cards add up; the filters keep what they say; the details hold the Figma's rows;
// the files carry the rows shown. Then the pages' source: the Figma's words, the panel's parts, no hand-made
// colours.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const M = await import("../../.tmp-test/lib/admin/nft-market.js");
const R = await import("../../.tmp-test/lib/admin/projects.js");
const W = await import("../../.tmp-test/lib/wallet/money.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-20";
const NOW = new Date(`${TODAY}T18:00:00`).getTime();
const { listings, sales } = M.marketOf(TODAY, NOW);
const micros = (s) => W.toMicros(s);

test("NFT-1 every Marketplace row of Users › Projects is a listing, sold as many as it says", () => {
  const linked = listings.filter((l) => l.linked);
  const projects = R.projectsOf(R.EMPTY_PROJECTS, TODAY).filter((p) => p.status !== "removed" && p.offers.length > 0);
  const offers = projects.flatMap((p) => p.offers.map((o) => ({ p, o })));
  assert.equal(linked.length, offers.length);
  assert.ok(listings.length > 12, "more than one page");
  for (const { p, o } of offers) {
    const l = listings.find(
      (x) => x.projectId === p.id && x.kind === o.kind && (x.productId ?? null) === (o.productId ?? null) && (o.kind === "main" ? x.use === null : o.name.endsWith(x.use)),
    );
    assert.ok(l, `${p.title} · ${o.name}`);
    const [sold, quantity] = M.soldOf(o.sold, o.kind);
    assert.equal(l.sold, sold, o.name);
    assert.equal(l.quantity, quantity, o.name);
    assert.equal(M.moneyWords(l.price, l.token), o.price.trim().replace(/\s+/, " "), o.name);
    assert.equal(l.creator.name, p.creator.name);
    assert.equal(l.products, l.category === "product" ? 1 : p.products.length);
  }
  assert.equal(new Set(listings.map((l) => l.id)).size, listings.length, "one id each");
  // Newest first.
  for (let i = 1; i < listings.length; i++) assert.ok(listings[i - 1].listedAt >= listings[i].listedAt);
});

test("NFT-2 status and mint follow the selling rules", () => {
  for (const l of listings) {
    if (l.category === "product") assert.notEqual(l.kind, "main", "a product sells copies only");
    if (l.kind === "main") {
      assert.equal(l.status, l.sold > 0 ? "transferred" : "active", l.id);
      assert.notEqual(l.mint, "none", "a Main NFT on sale is minted or lazy");
      if (l.sold > 0) assert.equal(l.mint, "minted");
    } else {
      const out = l.quantity !== null && l.sold >= l.quantity;
      assert.equal(l.status, out ? "sold-out" : "active", l.id);
      assert.equal(l.mint, l.sold === 0 ? "none" : out ? "minted" : "lazy", l.id);
    }
    assert.equal(l.closedAt === null, l.status === "active", l.id);
    assert.ok(l.listedAt <= NOW, "listed before now");
  }
  assert.deepEqual(Object.values(M.LISTING_STATUS_WORD), ["Active", "Transferred", "Sold Out", "Restricted", "Removed"]);
  assert.deepEqual(Object.values(M.MINT_MARK_WORD), ["Minted", "Lazy Minted", "Not Minted"]);
});

test("NFT-3 every sale: the creator sells, after the listing, and IDEEZA takes 2.5%", () => {
  assert.equal(sales.length, listings.reduce((a, l) => a + l.sold, 0));
  assert.equal(M.MARKET_FEE_BPS, 250);
  assert.equal(M.FEE_WORDS, "2.5%");
  for (const s of sales) {
    assert.equal(micros(s.fee), (micros(s.price) * 250n) / 10000n, s.id);
    assert.equal(s.price, s.listing.price);
    assert.equal(s.token, s.listing.token);
    assert.equal(s.seller.key, s.listing.creator.key);
    assert.ok(s.at > s.listing.listedAt && s.at <= NOW, s.id);
  }
  assert.equal(new Set(sales.map((s) => s.id)).size, sales.length, "one id each");
  for (let i = 1; i < sales.length; i++) assert.ok(sales[i - 1].at >= sales[i].at, "newest first");
});

test("NFT-4 the cards add up", () => {
  const all = M.marketCardsOf(listings, sales, null);
  assert.equal(all.total, listings.length);
  assert.equal(all.active + all.closed, all.total);
  assert.equal(all.value, M.sumWords(sales.map((s) => ({ amount: s.price, token: s.token }))));
  const range = { from: "2026-06-01", to: "2026-11-30" };
  const some = M.marketCardsOf(listings, sales, range);
  const inside = listings.filter((l) => {
    const d = new Date(l.listedAt);
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return k >= range.from && k <= range.to;
  });
  assert.equal(some.total, inside.length);
  assert.equal(some.active + some.closed, some.total);

  const sc = M.saleCardsOf(sales, listings, null);
  assert.equal(sc.sales, sales.length);
  assert.equal(sc.revenue, M.sumWords(sales.map((s) => ({ amount: s.fee, token: s.token }))));
  assert.equal(sc.activeProjects + sc.activeProducts, all.active, "Active project + product = Active Listings");
  const none = M.saleCardsOf(sales, listings, { from: "2024-01-01", to: "2024-01-31" });
  assert.equal(none.sales, 0);
  assert.equal(none.activeProjects, sc.activeProjects, "the active ones are now, whatever the dates");
});

test("NFT-5 the filters keep what they say", () => {
  const all = M.filterListings(listings, M.NO_MARKET_FILTERS);
  assert.equal(all.length, listings.length);
  assert.equal(M.isMarketFiltered(M.NO_MARKET_FILTERS), false);
  for (const [k, v] of [
    ["category", "product"],
    ["kind", "virtual"],
    ["kind", "main"],
    ["type", "public"],
    ["status", "transferred"],
  ]) {
    const f = { ...M.NO_MARKET_FILTERS, [k]: v };
    const rows = M.filterListings(listings, f);
    const field = k === "kind" ? "kind" : k;
    assert.deepEqual(rows, listings.filter((l) => l[field] === v), `${k}=${v}`);
    assert.ok(M.isMarketFiltered(f));
  }
  const one = listings[3];
  assert.ok(M.filterListings(listings, { ...M.NO_MARKET_FILTERS, q: one.title.toLowerCase() }).includes(one), "by name");
  assert.ok(M.filterListings(listings, { ...M.NO_MARKET_FILTERS, q: `#${one.nftId}` }).includes(one), "by NFT ID");
  assert.equal(M.filterListings(listings, { ...M.NO_MARKET_FILTERS, q: "zzzz no such" }).length, 0);

  assert.equal(M.filterSales(sales, M.NO_SALE_FILTERS).length, sales.length);
  const s = sales[5];
  const byId = M.filterSales(sales, { ...M.NO_SALE_FILTERS, q: M.nftIdWords(s.listing.nftId) });
  assert.ok(byId.includes(s), "Search by NFT ID");
  for (const kind of ["main", "physical", "virtual"])
    assert.deepEqual(M.filterSales(sales, { ...M.NO_SALE_FILTERS, kind }), sales.filter((x) => x.listing.kind === kind));
  assert.equal(M.filterSales(sales, { ...M.NO_SALE_FILTERS, range: { from: "2024-01-01", to: "2024-12-31" } }).length, 0, "nothing before launch");
  assert.ok(M.isSaleFiltered({ ...M.NO_SALE_FILTERS, type: "private" }));
});

test("NFT-6 the details hold the Figma's rows: 12 (10 for a Main NFT), and 13 (11) for a purchase", () => {
  const copy = listings.find((l) => l.kind !== "main");
  const main = listings.find((l) => l.kind === "main");
  const copyRows = [
    "NFT ID",
    "Title",
    "Created by",
    "Category",
    "NFT Type",
    "Project/Product Type",
    "No. of Products",
    "NFT Quantity",
    "Active NFT",
    "Total Price",
    "Listing Date",
    "Status",
  ];
  assert.deepEqual(M.listingFactsOf(copy).map((f) => f.label), copyRows);
  assert.deepEqual(M.listingFactsOf(main).map((f) => f.label), copyRows.filter((r) => r !== "NFT Quantity" && r !== "Active NFT"));
  assert.match(M.listingFactsOf(main).find((f) => f.label === "NFT Type").value, /^Main NFT$/);
  assert.match(M.listingFactsOf(main).find((f) => f.label === "Listing Date").value, /^\d{1,2}-[A-Z][a-z]{2}-\d{4} \| \d{2}:\d{2} [AP]M$/);

  const saleRows = [
    "NFT ID",
    "Title",
    "Buyer",
    "Seller",
    "Category",
    "NFT Type",
    "Project/Product Type",
    "No. of Products",
    "NFT Quantity",
    "Active NFT",
    "Sale Price",
    "IDEEZA Fee",
    "Listing Date",
  ];
  const s = sales.find((x) => x.listing.kind !== "main");
  assert.deepEqual(M.saleFactsOf(s).map((f) => f.label), saleRows);
  const sm = sales.find((x) => x.listing.kind === "main");
  if (sm) assert.equal(M.saleFactsOf(sm).length, 11);
  assert.match(M.saleFactsOf(s).find((f) => f.label === "IDEEZA Fee").value, /\(2\.5%\)$/);
  assert.equal(M.listingHrefOf({ projectId: "p7", productId: null, linked: true }), "/admin/users/projects/p7");
  assert.equal(M.listingHrefOf({ projectId: "p7", productId: "hub", linked: true }), "/admin/users/projects/p7/products/hub");
  assert.equal(M.listingHrefOf(listings.find((l) => !l.linked)), null, "another creator's listing has no page to open");
});

test("NFT-7 the files carry the rows shown", () => {
  const rows = sales.slice(0, 5);
  const csv = new TextDecoder("utf-8", { ignoreBOM: true }).decode(M.exportFileOf(rows, "csv", "All dates", new Date(NOW)));
  assert.ok(csv.startsWith("\uFEFFPurchase History"));
  assert.match(csv, /NFT ID,Title,Category,NFT Type,Type,Buyer,Seller,Sale Price,IDEEZA Fee,Date/);
  assert.equal(csv.trim().split(/\r?\n/).length, 3 + rows.length);
  const xlsx = M.exportFileOf(rows, "xlsx", "All dates", new Date(NOW));
  assert.equal(String.fromCharCode(xlsx[0], xlsx[1]), "PK");
  const pdf = new TextDecoder().decode(M.exportFileOf(rows, "pdf", "All dates", new Date(NOW)));
  assert.ok(pdf.startsWith("%PDF"));
  assert.equal(M.exportNameOf(TODAY, "xlsx"), "ideeza-nft-purchase-history-2026-12-20.xlsx");
  const one = new TextDecoder().decode(M.saleFileOf(sales[0]));
  assert.ok(one.startsWith("%PDF"));
  assert.match(M.saleFileNameOf(sales[0]), /^ideeza-nft-\d+-tx-\d+-\d+\.pdf$/);
});

// ── The pages' source ────────────────────────────────────────────────────────

const MARKET = src("components/admin/nft/marketplace-page.tsx");
const HISTORY = src("components/admin/nft/purchase-history-page.tsx");
const PARTS = src("components/admin/nft/nft-parts.tsx");
const ALL = [MARKET, HISTORY, PARTS];

test("NFT-8 the routes exist with their names", () => {
  for (const [route, title] of [
    ["nft-marketplace/marketplace", "Marketplace · IDEEZA Super Admin"],
    ["nft-marketplace/purchase-history", "Purchase History · IDEEZA Super Admin"],
  ]) {
    const p = `app/(admin)/admin/${route}/page.tsx`;
    assert.ok(existsSync(new URL(`../../src/${p}`, import.meta.url)), p);
    assert.ok(src(p).includes(`title: "${title}"`), title);
  }
});

test("NFT-9 the Figma's words are on the pages", () => {
  for (const w of [
    '"Marketplace"',
    "Sample listings",
    '"Total Listings"',
    '"Active Listings"',
    '"Sold Out & Transferred Listings"',
    '"Total Value"',
    '"Search by project name"',
    'name="Category"',
    'name="NFT Type"',
    'name="Type"',
    'name="Status"',
    'label: "Title"',
    'label: "Created by"',
    'label: "Category"',
    'label: "NFT Type"',
    'label: "Type"',
    'label: "No. of Products"',
    'label: "Price"',
    'label: "Date"',
    'label: "Status"',
    '"View Details"',
    'title="NFT Details"',
    "No Marketplace projects or products found",
  ])
    assert.ok(MARKET.includes(w), `Marketplace: ${w}`);
  for (const w of [
    '"Purchase History"',
    "Sample purchases",
    '"IDEEZA Total Revenue"',
    '"Total Sale NFT"',
    '"Total Active NFT Project"',
    '"Total Active NFT Product"',
    '"Search by NFT ID"',
    'name="NFT Type"',
    'name="Type"',
    'label: "NFT ID"',
    'label: "Buyer"',
    'label: "Seller"',
    'label: "Sale Price"',
    'label: "IDEEZA Fee"',
    'label: "Date"',
    '"View Details"',
    '"Export"',
    "NFT Details",
    "No NFT purchases found",
  ])
    assert.ok(HISTORY.includes(w), `Purchase History: ${w}`);
  // The Figma's typos and its 70% never ship.
  const code = (s) => s.split("\n").filter((l) => !/^\s*(\/\/|\/\*|\*)/.test(l)).join("\n");
  for (const s of ALL) assert.doesNotMatch(code(s), /Byer|XLCX|No any|\$IDZ|70%/);
  // Purchase History's NFT Type menu keeps the Figma's order: Main, Virtual, Physical.
  assert.match(HISTORY, /KINDS: readonly NftKind\[\] = \["main", "virtual", "physical"\]/);
});

test("NFT-10 the panel's parts, the Figma's 12 a page, DS values only", () => {
  for (const part of ["DataTable", "Pager", "FilterMenu", "DateRangeFilter", "ModalFrame", "StateCard", "Skeleton", "PageHeader", "Totals", "SearchInput", "RowMenu", "NoMatch"]) {
    assert.ok(MARKET.includes(part), `Marketplace uses ${part}`);
    assert.ok(HISTORY.includes(part), `Purchase History uses ${part}`);
  }
  assert.ok(HISTORY.includes("ExportMenu") && HISTORY.includes("saleFileOf") && HISTORY.includes("exportFileOf"));
  assert.ok(MARKET.includes('useParamInAddress("nft")') && HISTORY.includes('useParamInAddress("sale")'));
  assert.match(PARTS, /NFT_PAGE_SIZE = 12/);
  assert.ok(PARTS.includes("useHoverTip"), "the mint mark's words in the DS Tooltip");
  for (const s of ALL) {
    assert.doesNotMatch(s, /#[0-9a-fA-F]{3,8}\b/, "no hand-made colours");
    assert.doesNotMatch(s, /font-normal/);
    assert.doesNotMatch(s, /<table/, "tables are the DataTable");
    assert.doesNotMatch(s, /hierarchy="primary"/, "no main button: these pages only read");
    assert.doesNotMatch(s, /\b(sm|lg|2xl):/, "breakpoints only md and xl");
  }
});

// Super Admin › Blockchain Network › Blockchain Network and Collections (Figma Super Admin V2 ›
// "Blockchaine Netowrk" 2373:17826 and "Collection" 2362:11528): the networks and collections the admin
// runs (lib/admin/chains.ts), kept in this browser on top of the samples, and the pages that show them.
// The samples are the networks the creator side mints on (with their real chain ids) and the Figma's own
// dropdowns name; nothing links to a block explorer (the testnet demo rule).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const C = await import("../../.tmp-test/lib/admin/chains.js");
const P = await import("../../.tmp-test/lib/admin/presell.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-20";
const addr = (c) => `0x${c.repeat(40)}`;
const goodDraft = () => ({
  ...C.EMPTY_NETWORK_DRAFT,
  name: "Optimism Sepolia",
  symbol: "eth",
  chainId: "#11155420",
  erc721: addr("a"),
  erc721Market: addr("b"),
  explorerName: "Optimism Explorer",
  explorerUrl: "https://sepolia-optimism.etherscan.io/",
  publicNftPrice: "0.05",
  slug: "optimism-sepolia",
  activeChain: "optimism-sepolia-testnet",
  tokens: [{ id: "t1", name: "USD Coin", symbol: "usdc", address: addr("c") }],
});

test("CHAIN-1 the sample networks: the creator side's two Active testnets with their real chain ids, the rest Inactive", () => {
  const rows = C.networksOf(C.EMPTY_NETWORKS);
  assert.equal(rows.length, C.SAMPLE_NETWORKS.length);
  const base = C.networkById(rows, "base-sepolia");
  const amoy = C.networkById(rows, "amoy");
  assert.equal(base.chainId, 84532);
  assert.equal(amoy.chainId, 80002);
  assert.equal(base.status, "active");
  assert.equal(amoy.status, "active");
  assert.deepEqual([base.creatorNetwork, amoy.creatorNetwork], ["baseSepolia", "mumbai"]);
  for (const n of rows) {
    if (!n.creatorNetwork) assert.equal(n.status, "inactive", n.name);
    assert.match(n.erc721, C.ADDRESS_RE);
    assert.match(n.erc721Market, C.ADDRESS_RE);
    for (const t of n.tokens) assert.match(t.address, C.ADDRESS_RE);
    assert.deepEqual(C.networkProblemsOf(C.draftOfNetwork(n), rows, n.id), {}, `${n.name}'s own form has no problems`);
  }
  assert.equal(new Set(rows.map((n) => n.chainId)).size, rows.length, "one chain id a network");
  assert.equal(C.shortAddress(base.erc721).length, 11);
  assert.ok(C.shortAddress(base.erc721).startsWith("0x") && C.shortAddress(base.erc721).includes("…"));
  assert.equal(C.nftPriceWords(base), "0.1 ETH");
  assert.equal(C.createdWords(base.createdAt), "2 Jun 2025");
});

test("CHAIN-2 the network form: each field says its own problem, a chain id and a slug are one network's", () => {
  const rows = C.networksOf(C.EMPTY_NETWORKS);
  const empty = C.networkProblemsOf(C.EMPTY_NETWORK_DRAFT, rows, null);
  for (const k of ["name", "symbol", "chainId", "erc721", "erc721Market", "explorerName", "explorerUrl", "publicNftPrice", "slug", "activeChain"]) assert.ok(empty[k], k);
  assert.ok(empty.tokens?.t1, "the blank ERC-20 entry has to be filled or removed");
  assert.ok(C.hasProblems(empty));
  assert.deepEqual(C.networkProblemsOf(goodDraft(), rows, null), {});
  assert.deepEqual(C.networkProblemsOf({ ...goodDraft(), tokens: [] }, rows, null), {}, "no ERC-20 token is allowed");
  assert.ok(C.networkProblemsOf({ ...goodDraft(), chainId: "84532" }, rows, null).chainId, "Base Sepolia's chain id");
  assert.ok(C.networkProblemsOf({ ...goodDraft(), chainId: "#F7931A" }, rows, null).chainId, "a colour code is no chain id");
  assert.ok(C.networkProblemsOf({ ...goodDraft(), slug: "base-sepolia" }, rows, null).slug);
  assert.ok(C.networkProblemsOf({ ...goodDraft(), slug: "Polygon" }, rows, null).slug);
  assert.ok(C.networkProblemsOf({ ...goodDraft(), erc721: "0xreee" }, rows, null).erc721, "the Figma's 0xreee");
  assert.ok(C.networkProblemsOf({ ...goodDraft(), publicNftPrice: "0" }, rows, null).publicNftPrice);
  assert.ok(C.networkProblemsOf({ ...goodDraft(), explorerUrl: "url" }, rows, null).explorerUrl);
  const twice = { ...goodDraft(), tokens: [...goodDraft().tokens, { id: "t2", name: "USDC again", symbol: "USDC", address: addr("d") }] };
  assert.ok(C.networkProblemsOf(twice, rows, null).tokens?.t2?.symbol);
  const base = C.networkById(rows, "base-sepolia");
  assert.deepEqual(C.networkProblemsOf(C.draftOfNetwork(base), rows, base.id), {}, "editing keeps its own chain id and slug");
});

test("CHAIN-3 networks: create, edit, Inactive, delete and Undo are round trips of the browser's record", () => {
  const n = C.networkOfDraft(goodDraft(), null, Date.UTC(2026, 11, 20));
  assert.equal(n.chainId, 11155420);
  assert.equal(n.symbol, "ETH");
  assert.equal(n.explorer.url, "https://sepolia-optimism.etherscan.io");
  assert.equal(n.status, "active");
  assert.equal(n.tokens[0].symbol, "USDC");
  let s = C.withNetwork(C.EMPTY_NETWORKS, n);
  assert.equal(C.networksOf(s)[0].id, n.id, "a new network comes first");
  s = C.networksStoreOf(JSON.parse(JSON.stringify(s)));
  assert.equal(C.networksOf(s).length, C.SAMPLE_NETWORKS.length + 1);
  const off = C.withNetworkStatus(s, C.networkById(C.networksOf(s), "base-sepolia"), "inactive");
  assert.equal(C.networkById(C.networksOf(off), "base-sepolia").status, "inactive");
  const edited = C.networkOfDraft({ ...C.draftOfNetwork(n), publicNftPrice: "0.2" }, n, Date.now());
  assert.equal(edited.id, n.id);
  assert.equal(edited.createdAt, n.createdAt);
  const gone = C.withoutNetwork(C.withoutNetwork(s, n.id), "sepolia");
  assert.equal(C.networkById(C.networksOf(gone), n.id), null);
  assert.equal(C.networkById(C.networksOf(gone), "sepolia"), null);
  assert.deepEqual(C.networksOf(s), C.networksOf(C.networksStoreOf(JSON.parse(JSON.stringify(s)))), "Undo puts the record back as it was");
  assert.deepEqual(C.networksStoreOf("nonsense"), C.EMPTY_NETWORKS);
});

test("CHAIN-4 the IDEEZA token on a network: $IDZ Token's coin there, none where it has no coin", async () => {
  const T = await import("../../.tmp-test/lib/admin/tokens.js");
  const coins = T.coinsOf(T.EMPTY_COINS);
  const rows = C.networksOf(C.EMPTY_NETWORKS);
  for (const n of rows) {
    const [t] = C.ideezaTokensOf(n, coins);
    assert.equal(t?.contract, coins.find((c) => c.networkId === n.id)?.contract, n.name);
    if (!t) continue;
    assert.equal(t.symbol, "IDZ");
    assert.match(t.contract, C.ADDRESS_RE);
    assert.ok(t.link.startsWith(n.explorer.url) && t.link.endsWith(t.contract));
    assert.ok(t.description.length > 20);
  }
});

test("CHAIN-5 the sample collections: on known networks, Presell ones hold the Utility Projects and campaigns", () => {
  const nets = C.networksOf(C.EMPTY_NETWORKS);
  const cols = C.collectionsOf(C.EMPTY_COLLECTIONS);
  assert.equal(cols.length, C.SAMPLE_COLLECTIONS.length);
  for (const c of cols) {
    const n = C.networkById(nets, c.networkId);
    assert.ok(n, `${c.name} mints on a sample network`);
    assert.equal(n.status, "active", `${c.name} mints on an Active network`);
    assert.ok(C.COLLECTION_TYPES.includes(c.type));
    assert.match(c.address, C.ADDRESS_RE);
    assert.deepEqual(C.collectionProblemsOf(C.draftOfCollection(c), cols, c.id), {}, c.name);
  }
  const counts = C.projectCountsOf(TODAY);
  assert.ok((counts.get("ideeza-creators") ?? 0) > 0, "every Innovations sample mints into IDEEZA Creators");
  const utility = P.utilityOf(P.utilityStoreOf(null));
  for (const u of utility) assert.equal(C.collectionById(cols, u.collectionId)?.type, "presell", u.name);
});

test("CHAIN-6 what a collection holds, in words", () => {
  assert.equal(C.holdsAnything({ projects: 0, utility: 0, campaigns: 0 }), false);
  assert.equal(C.holdsAnything({ projects: 0, utility: 1, campaigns: 0 }), true);
  assert.equal(C.holdingsWords({ projects: 12, utility: 1, campaigns: 2 }), "12 minted projects, 1 Utility Project, 2 campaigns");
  assert.equal(C.holdingsWords({ projects: 1, utility: 0, campaigns: 0 }), "1 minted project");
});

test("CHAIN-7 the collection form and its record: Add, Edit, Delete and Undo", () => {
  const cols = C.collectionsOf(C.EMPTY_COLLECTIONS);
  const empty = C.collectionProblemsOf(C.EMPTY_COLLECTION_DRAFT, cols, null);
  assert.ok(empty.name && empty.networkId && empty.type);
  assert.ok(C.collectionProblemsOf({ ...C.EMPTY_COLLECTION_DRAFT, name: "ideeza creators", networkId: "amoy", type: "part" }, cols, null).name, "one name a collection");
  const d = { name: "Wearables Drop", networkId: "amoy", type: "presell", description: "x".repeat(10), images: ["data:image/jpeg;base64,AAAA"] };
  assert.deepEqual(C.collectionProblemsOf(d, cols, null), {});
  assert.ok(C.collectionProblemsOf({ ...d, description: "x".repeat(C.COLLECTION_DESCRIPTION_MAX + 1) }, cols, null).description);
  const c = C.collectionOfDraft(d, null, Date.UTC(2026, 11, 20));
  let s = C.withCollection(C.EMPTY_COLLECTIONS, c);
  assert.equal(C.collectionsOf(s)[0].id, c.id);
  s = C.collectionsStoreOf(JSON.parse(JSON.stringify(s)));
  const again = C.collectionOfDraft({ ...C.draftOfCollection(c), name: "Wearables Drop 2" }, c, Date.now());
  assert.equal(again.address, c.address, "an edit keeps the contract");
  const gone = C.withoutCollection(C.withoutCollection(s, c.id), "test-collection-amoy");
  assert.equal(C.collectionById(C.collectionsOf(gone), c.id), null);
  assert.equal(C.collectionById(C.collectionsOf(gone), "test-collection-amoy"), null);
  assert.deepEqual(C.collectionsStoreOf(42), C.EMPTY_COLLECTIONS);
});

// ── The pages ────────────────────────────────────────────────────────────────

const NET = src("components/admin/chain/networks-page.tsx");
const ACT = src("components/admin/chain/network-actions.tsx");
const FORM = src("components/admin/chain/network-form.tsx");
const ONE = src("components/admin/chain/network-page.tsx");
const COLS = src("components/admin/chain/collections-page.tsx");
const CFORM = src("components/admin/chain/collection-form.tsx");
const PARTS = src("components/admin/chain/chain-parts.tsx");
const ALL = [NET, ACT, FORM, ONE, COLS, CFORM, PARTS];
/** What a page shows: its code without the header notes (they name the Figma's typos to say they're fixed). */
const code = (f) => f.replace(/^\s*\/\/.*$/gm, "");

test("CHAIN-8 Blockchain Network keeps the Figma's words, columns, menu and form", () => {
  for (const w of ['"Search by chain name"', '"Create blockchain network"', '"Chain Name"', '"Chain ID"', '"Symbol"', '"Public NFT price"', '"Active chain"', '"Status"', "PAGE_SIZE = 14"]) assert.ok(NET.includes(w), w);
  for (const w of ['"View Details"', '"Inactive chain"', '"Active chain"', '"Edit blockchain network"', '"ERC Tokens"', '"Delete"', '"Delete Blockchain Network?"', '"Yes, Delete"']) assert.ok(ACT.includes(w), w);
  for (const w of [
    '"Create New Blockchain Network"',
    ">General<",
    '"Block chain network Name"',
    '"Chain Id"',
    '"ERC 721"',
    '"ERC 721 Marketplace"',
    '"Block Explorer Name"',
    '"Block Explorer URL"',
    '"Public NFT Price"',
    '"Slug"',
    '"Active Chain Name"',
    '"ERC-20 Name"',
    '"ERC Symbol"',
    '"ERC Address"',
    "Add New ERC-20 Token",
    '"Join to Exclusive Group"',
  ])
    assert.ok(FORM.includes(w), w);
  for (const w of ['"Blockchain Network details"', '"Basic Information"', '"Block explorer"', '"Created at"', '"ERC721 Contract"', '"ERC721 Marketplace"', "ERC-20 Tokens", "IDEEZA Token", '"IDEEZA Token Details"', "IDEEZA Token Description", '"External Link"', '"Contract Address"'])
    assert.ok(ONE.includes(w), w);
  assert.ok(!/Chin I ID|IDEEZ Token|Are Your sure/.test(code(NET + ACT + ONE)), "the Figma's typos are fixed");
  assert.ok(ACT.includes("disabled: !!held") && ACT.includes("hint: held"), "Delete waits with why");
});

test("CHAIN-9 Collections keeps the Figma's words, columns, menu, form and details", () => {
  for (const w of ['"Search by collection name"', "Add New Collection", '"Name"', '"Blockchain Name"', '"Blockchain ID"', '"Type"', '"Collection Address"', "PAGE_SIZE = 13", '"View Details"', '"Edit"', '"Delete"', '"Delete Collection?"', '"Yes, Proceed"', '"Collection Details"', '"Collection Name"', '"Contract Address"', "Collection Description", "Collection Image", "?collection=", '"collection"'])
    assert.ok(COLS.includes(w), w);
  for (const w of ['"Add New Collection"', '"Edit Collection"', '"Name of collection"', '"Blockchain Mint"', '"Collection type"', '"Description"', "Collection Image", "(File type: jpg, png)", "Choose Image", '"Add new"', '"Save changes"', "Cancel", "size-[116px]", "Spinner", "shrink("])
    assert.ok(CFORM.includes(w), w);
  assert.ok(CFORM.includes('n.status === "active"'), "Blockchain Mint offers the Active networks");
  assert.ok(CFORM.includes("LockedField"), "a collection that holds anything keeps its chain and type");
  assert.ok(!/Chose your prefer|Are Your sure|Write campaign description/.test(code(COLS + CFORM)), "the Figma's typos are fixed");
});

test("CHAIN-10 the panel's parts, its tokens, and never an explorer link", () => {
  for (const f of [NET, COLS]) for (const part of ["DataTable", "PageHeader", "SearchInput", "StateCard", "Skeleton", "usePagedBy", "PostToastProvider"]) assert.ok(f.includes(part), part);
  assert.ok(FORM.includes("<Drawer"), "Create is the right-side drawer");
  assert.ok(CFORM.includes("<ModalFrame") && CFORM.includes("sheet"), "Add New Collection is a dialog, a sheet on a phone");
  assert.ok(ACT.includes("<ConfirmDialog") && COLS.includes("<ConfirmDialog"));
  assert.ok(ACT.includes("restore(before)") && COLS.includes("restore(before)"), "every change has Undo");
  for (const f of ALL) {
    assert.ok(!/font-normal\b/.test(f), "font-regular, never font-normal");
    assert.ok(!/#[0-9a-fA-F]{6}\b/.test(f.replace(/\/\/.*$/gm, "")), "no hand-made colours");
    assert.ok(!/<table\b/.test(f), "no hand-drawn tables");
    assert.ok(!/target="_blank"|href=\{[^}]*explorer|href=\{t\.link\}/.test(f), "no block explorer links");
    assert.ok(!/\b(sm|lg|2xl):/.test(f.replace(/\/\/.*$/gm, "")), "breakpoints md and xl only");
  }
  const brandButtons = (s) => (s.match(/hierarchy="primary"/g) ?? []).length;
  assert.equal(brandButtons(NET), 1, "one brand button on the list");
  assert.equal(brandButtons(ONE), 1, "one brand button on the details page");
});

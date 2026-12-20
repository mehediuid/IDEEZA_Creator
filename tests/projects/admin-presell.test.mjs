// Super Admin › Products › Campaign and Utility Project (Figma Super Admin V2 › "Presell campagin"
// 12873:224691 and "Utility project" 13402:114495; lib/admin/presell.ts). A Utility Project is one of
// IDEEZA's own projects in a Presell collection; a Presell Campaign sells that collection as a drop, one NFT
// a project, and where it stands follows its dates (Scheduled → Ongoing → Expired → Completed once revealed;
// Canceled by the admin). The pages are built from the panel's own parts in components/admin/presell.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const P = await import("../../.tmp-test/lib/admin/presell.js");
const C = await import("../../.tmp-test/lib/admin/chains.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");
const at = (d, h = 12) => new Date(`${d}T${String(h).padStart(2, "0")}:00:00`).getTime();

const NOW = at("2026-12-20");
const TODAY = "2026-12-20";
const utility = P.utilityOf(P.EMPTY_UTILITY);
const campaigns = P.campaignsOf(P.EMPTY_CAMPAIGNS);
const collections = C.collectionsOf(C.EMPTY_COLLECTIONS);
const byId = (id) => campaigns.find((c) => c.id === id);
const ctx = (over = {}) => ({ rows: campaigns, utility, collections, today: TODAY, now: NOW, ...over });
const good = {
  ...P.EMPTY_CAMPAIGN_DRAFT,
  name: "Robotics Kits Presell 2",
  networkId: "base-sepolia",
  collectionId: "robotics-kits",
  maxPerWallet: "2",
  price: "0.03",
  token: "ETH",
  startDay: "2026-12-22",
  endDay: "2027-01-05",
  nftName: "Robotics Kit NFT",
  offer: "discount",
  pct: "10",
  months: 6,
};

test("PRE-1 a campaign's status follows its dates, its reveal and its cancel", () => {
  const c = { ...byId("cmp-volt-bike") };
  assert.equal(P.campaignStatusOf(c, at("2027-01-04", 23)), "scheduled");
  assert.equal(P.campaignStatusOf(c, at("2027-01-05", 0)), "ongoing");
  assert.equal(P.campaignStatusOf(c, at("2027-01-19", 23)), "ongoing");
  assert.equal(P.campaignStatusOf(c, at("2027-01-20", 0)), "expired");
  assert.equal(P.campaignStatusOf(P.revealed(c, at("2027-01-21")), at("2027-01-22")), "completed");
  assert.equal(P.campaignStatusOf(P.canceled(c, at("2027-01-06")), at("2027-01-07")), "canceled");
  // The samples on 20 Dec 2026 span every status the Figma's list draws.
  const statuses = new Set(campaigns.map((x) => P.campaignStatusOf(x, NOW)));
  for (const s of P.CAMPAIGN_STATUSES) assert.ok(statuses.has(s), s);
  assert.equal(P.CAMPAIGN_STATUS_WORD.ongoing, "Ongoing");
  assert.equal(P.CAMPAIGN_STATUS_WORD.canceled, "Canceled");
});

test("PRE-2 the row's ⋮ is the Figma's per status", () => {
  assert.deepEqual(P.campaignActionsOf("ongoing"), ["details", "cancel"]);
  assert.deepEqual(P.campaignActionsOf("scheduled"), ["details", "cancel"]);
  assert.deepEqual(P.campaignActionsOf("expired"), ["details", "reveal"]);
  assert.deepEqual(P.campaignActionsOf("completed"), ["details"]);
  assert.deepEqual(P.campaignActionsOf("canceled"), ["details"]);
});

test("PRE-3 a campaign sells one NFT a Utility Project in its collection", () => {
  for (const c of campaigns) assert.equal(c.nftCount, P.nftCountOf(c.collectionId, utility), c.id);
  assert.equal(P.nftCountOf("nope", utility), 0);
});

test("PRE-4 claims and the Purchase NFT rows: Not Revealed until the reveal, Claimed after, Not Claimed otherwise", () => {
  const c = byId("cmp-pulse-watch");
  const rows = P.nftRowsOf(c, NOW);
  assert.equal(rows.length, c.nftCount);
  assert.deepEqual(rows.map((r) => r.tokenId), Array.from({ length: c.nftCount }, (_, i) => 1001 + i));
  const claimed = P.claimsAt(c, NOW).length;
  assert.equal(rows.filter((r) => r.claim).length, claimed);
  assert.ok(rows.filter((r) => r.claim).every((r) => r.state === "not-revealed"));
  assert.ok(rows.filter((r) => !r.claim).every((r) => r.state === "not-claimed"));
  // A claim that hasn't happened yet isn't counted.
  assert.ok(P.claimsAt(c, at("2026-12-15", 0)).length <= claimed);
  // Revealed: the claimed ones read Claimed.
  const done = byId("cmp-robotics");
  const after = P.nftRowsOf(done, NOW);
  assert.ok(after.some((r) => r.state === "claimed"));
  assert.ok(after.filter((r) => r.claim).every((r) => r.state === "claimed"));
  // Canceled: claims after the cancel never happened.
  const g = byId("cmp-green-energy");
  assert.ok(P.claimsAt(g, NOW).every((p) => p.at <= g.canceledAt));
  assert.equal(P.NFT_ROW_WORD["not-revealed"], "Not Revealed");
  assert.equal(P.NFT_ROW_WORD["not-claimed"], "Not Claimed");
  // A buyer is a sample person with a name.
  const first = rows.find((r) => r.claim);
  if (first) assert.ok(P.buyerOf(first.claim).name.length > 2);
});

test("PRE-5 the Create Presell Campaign form's rules", () => {
  assert.deepEqual(P.campaignProblemsOf(good, ctx()), {});
  const empty = P.campaignProblemsOf(P.EMPTY_CAMPAIGN_DRAFT, ctx());
  for (const k of ["name", "networkId", "collectionId", "maxPerWallet", "price", "token", "startDay", "endDay", "nftName", "offer"]) assert.ok(empty[k], k);
  assert.ok(P.campaignProblemsOf({ ...good, collectionId: "nope" }, ctx()).nftCount);
  assert.match(P.campaignProblemsOf({ ...good, maxPerWallet: "9" }, ctx()).maxPerWallet, /At most 5/);
  assert.ok(P.campaignProblemsOf({ ...good, maxPerWallet: "0" }, ctx()).maxPerWallet);
  assert.ok(P.campaignProblemsOf({ ...good, endDay: "2026-12-21" }, ctx()).endDay);
  assert.ok(P.campaignProblemsOf({ ...good, startDay: "2026-12-19" }, ctx()).startDay);
  assert.ok(P.campaignProblemsOf({ ...good, price: "0" }, ctx()).price);
  assert.ok(P.campaignProblemsOf({ ...good, pct: "" }, ctx()).pct);
  assert.ok(P.campaignProblemsOf({ ...good, pct: "120" }, ctx()).pct);
  assert.ok(P.campaignProblemsOf({ ...good, offer: "free", months: null }, ctx()).months);
  assert.equal(P.campaignProblemsOf({ ...good, offer: "none", months: null, pct: "" }, ctx()).months, undefined);
  assert.ok(P.campaignProblemsOf({ ...good, networkId: "amoy" }, ctx()).collectionId, "the collection mints on another network");
  assert.ok(P.campaignProblemsOf({ ...good, collectionId: "smart-watch-series" }, ctx()).collectionId, "another campaign is selling it");
  assert.ok(P.campaignProblemsOf({ ...good, name: "pulse watch presell" }, ctx()).name, "names are unique");
  // Price tokens: the network's coin, then its tokens.
  const base = C.networkById(C.networksOf(C.EMPTY_NETWORKS), "base-sepolia");
  assert.equal(P.priceTokensOf(base)[0].value, "ETH");
  assert.deepEqual(P.priceTokensOf(null), []);
});

test("PRE-6 a created campaign is Scheduled, keeps its offer, and the store round-trips", () => {
  const c = P.campaignOfDraft(good, utility, NOW);
  assert.equal(c.nftCount, P.nftCountOf("robotics-kits", utility));
  assert.deepEqual(c.offer, { kind: "discount", pct: 10, months: 6 });
  assert.equal(P.campaignStatusOf(c, NOW), "scheduled");
  assert.deepEqual(P.featureLinesOf(c), ["Join Exclusive Group", "10% Subscription offer", "Subscription for 6 Months"].slice(c.exclusiveGroup ? 0 : 1));
  const s = P.withCampaign(P.EMPTY_CAMPAIGNS, c);
  const back = P.campaignsStoreOf(JSON.parse(JSON.stringify(s)));
  assert.ok(P.campaignsOf(back).some((x) => x.id === c.id));
  assert.equal(P.campaignsOf(back).length, campaigns.length + 1);
  const cut = P.withCampaign(back, P.canceled(c, NOW + 1));
  assert.equal(P.campaignStatusOf(P.campaignById(P.campaignsOf(cut), c.id), NOW + 2), "canceled");
  // A campaign selling a collection holds its Utility Projects.
  assert.equal(P.sellingCampaignOf("smart-watch-series", campaigns, NOW)?.id, "cmp-pulse-watch");
  assert.equal(P.sellingCampaignOf("robotics-kits", campaigns, NOW), null);
});

test("PRE-7 search by name or chain id", () => {
  const nets = C.networksOf(C.EMPTY_NETWORKS);
  assert.ok(P.filterCampaigns(campaigns, "pulse", nets).every((c) => /pulse/i.test(c.name)));
  const amoy = P.filterCampaigns(campaigns, "80002", nets);
  assert.ok(amoy.length > 0 && amoy.every((c) => c.networkId === "amoy"));
  assert.equal(P.filterCampaigns(campaigns, "", nets).length, campaigns.length);
});

test("PRE-8 Utility Projects: the form's rules, edit, delete and the store", () => {
  const d = { ...P.EMPTY_UTILITY_DRAFT, name: "Pulse Ring", images: ["data:image/jpeg;base64,AA"], products: ["Ring", " "], collectionId: "smart-watch-series" };
  assert.deepEqual(P.utilityProblemsOf(d, utility, null, false), {});
  const empty = P.utilityProblemsOf(P.EMPTY_UTILITY_DRAFT, utility, null, false);
  for (const k of ["name", "images", "products", "collectionId"]) assert.ok(empty[k], k);
  assert.ok(P.utilityProblemsOf({ ...d, name: utility[0].name }, utility, null, false).name);
  assert.equal(P.utilityProblemsOf({ ...d, name: utility[0].name }, utility, utility[0].id, false).name, undefined);
  assert.ok(P.utilityProblemsOf(d, utility, null, true).collectionId);
  const u = P.utilityOfDraft(d, null, NOW);
  assert.deepEqual(u.products, ["Ring"]);
  assert.equal(P.productsWords(u.products.length), "1 Product");
  assert.equal(P.productsWords(2), "2 Products");
  const s = P.withUtility(P.EMPTY_UTILITY, u);
  assert.equal(P.utilityOf(s)[0].id, u.id, "newest first");
  const gone = P.withoutUtility(s, utility[0].id);
  assert.ok(!P.utilityOf(gone).some((x) => x.id === utility[0].id));
  assert.deepEqual(P.utilityStoreOf(JSON.parse(JSON.stringify(gone))), gone);
  assert.ok(P.filterUtility(utility, "charging dock").length > 0, "search reaches the products");
  assert.ok(utility.every((x) => x.images.length >= 1 && x.images.length <= P.UTILITY_IMAGES_MAX));
});

// ── The pages ────────────────────────────────────────────────────────────────

const LIST = src("components/admin/presell/campaigns-page.tsx");
const FORM = src("components/admin/presell/campaign-form.tsx");
const DETAIL = src("components/admin/presell/campaign-page.tsx");
const PARTS = src("components/admin/presell/presell-parts.tsx");
const UTIL = src("components/admin/presell/utility-page.tsx");
const UFORM = src("components/admin/presell/utility-form.tsx");
const PIC = src("components/admin/presell/picture-field.tsx");
const ALL = [LIST, FORM, DETAIL, PARTS, UTIL, UFORM, PIC].join("\n");

test("PRE-9 the routes exist with their page names", () => {
  for (const [p, title] of [
    ["app/(admin)/admin/products/campaign/page.tsx", "Presell Campaigns · IDEEZA Super Admin"],
    ["app/(admin)/admin/products/campaign/[campaignId]/page.tsx", "Presell Campaign Details · IDEEZA Super Admin"],
    ["app/(admin)/admin/products/utility-project/page.tsx", "Utility Project · IDEEZA Super Admin"],
  ]) {
    assert.ok(existsSync(new URL(`../../src/${p}`, import.meta.url)), p);
    assert.ok(src(p).includes(title), p);
  }
});

test("PRE-10 the Figma's words on the campaign pages", () => {
  for (const w of ["Presell Campaigns", "Sample campaigns", "Search by name or chain id", "Create New Campaign", "Campaign Name", "Blockchain", "Collection Name", "Starts at", "Ends at", "Status", "No presell campaigns yet"]) assert.ok(LIST.includes(w), w);
  for (const w of ["View Details", "\"Cancel\"", "\"Reveal\"", "Campaign Revealed!", "Cancel Campaign?", "Yes, cancel it", "Ok"]) assert.ok(PARTS.includes(w), w);
  for (const w of [
    "Create Presell Campaign",
    "General",
    "Blockchain Network",
    "NFT Collection",
    "Number of NFTs to be sold",
    "Max Claimable NFTs per Wallet",
    "NFT Price",
    "Price Token",
    "Campaign Start Date",
    "Campaign End Date",
    "Description",
    "NFT Placeholder",
    "NFT Name",
    "Image",
    "Utility NFT Features",
    "Join to Exclusive Group",
    "Subscription Offer",
    "Discounted Percentage (%)",
    "Subscription Duration",
    "Enter campaign name",
    "Select Collection",
    "Select Token",
    "Enter NFT name here",
    "Select Duration",
  ])
    assert.ok(FORM.includes(w), w);
  assert.ok(PIC.includes("Choose Image") && PIC.includes("(File type: jpg, png)"));
  for (const w of [
    "Presell Campaign Details",
    "Campaigns",
    "Presell campaign details",
    "Details & Overview",
    "Purchase NFT",
    "General Information",
    "Blockchain Mint",
    "Collection Address",
    "Number of NFTs",
    "Number of Claimed NFTs",
    "Number of Unclaimed NFTs",
    "Price per NFT",
    "NFT Description",
    "User",
    "Token ID",
    "Transaction ID",
    "Minted At",
    "No claimed NFTs yet",
  ])
    assert.ok(DETAIL.includes(w), w);
  // The Figma's typos fixed.
  for (const bad of ["Cenceld", "On Going", "NFT s per", "Select select", "Are Your sure", "No any", "Price per NFTs"]) assert.ok(!ALL.includes(bad), bad);
});

test("PRE-11 the Figma's words on the Utility Project page", () => {
  for (const w of ["Utility Project", "Sample projects", "Create Project", "Search by project", "Utility NFT", "Edit Project", "Share To Social Media", "Add App", "Delete Project", "Edit project", "Copy link"]) assert.ok(UTIL.includes(w), w);
  assert.ok(UTIL.includes("ADD_APP_HINT") && UTIL.includes("Comes next: the App Builder"));
  assert.ok(UTIL.includes("SHARE_NETWORKS") && UTIL.includes("shareIntentUrl") && UTIL.includes("a Utility NFT on IDEEZA"));
  assert.ok(UTIL.includes("sellingCampaignOf"), "Delete is held while a campaign sells the collection");
  for (const w of ["Project name", "Pictures", "Products", "Add product", "Presell collection", "Save changes"]) assert.ok(UFORM.includes(w), w);
});

test("PRE-12 the panel's own parts, no hand-drawn tables or colours", () => {
  for (const part of ["DataTable", "Pager", "SearchInput", "StateCard", "Skeleton", "PageHeader"]) assert.ok(LIST.includes(part), part);
  for (const part of ["PillTabs", "Breadcrumb", "Panel", "FactColumns", "DataTable"]) assert.ok(DETAIL.includes(part), part);
  for (const part of ["Drawer", "SelectMenu", "TextInput", "Textarea", "CheckRow", "InfoTip"]) assert.ok(FORM.includes(part), part);
  assert.ok(PARTS.includes("ConfirmDialog") && PARTS.includes("usePostToast") && PARTS.includes("ModalFrame"));
  assert.ok(UTIL.includes("ConfirmDialog") && UTIL.includes("ModalFrame") && UTIL.includes("usePostToast"));
  assert.ok(UFORM.includes("Drawer"));
  for (const [name, s] of Object.entries({ LIST, FORM, DETAIL, PARTS, UTIL, UFORM, PIC })) {
    assert.ok(!/<table\b/.test(s), `${name}: no hand-drawn table`);
    assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(s), `${name}: no hex colours`);
    assert.ok(!/\brgba?\(/.test(s), `${name}: no rgb colours`);
    assert.ok(!s.includes("font-normal"), `${name}: font-regular, not font-normal`);
    assert.ok(!/\bsm:|\blg:|\b2xl:/.test(s.replace(/size="(sm|lg|2xl)"/g, "")), `${name}: breakpoints md and xl only`);
  }
  // 14 campaigns, 13 NFTs, 9 cards a page.
  assert.ok(PARTS.includes("CAMPAIGNS_PER_PAGE = 14") && PARTS.includes("NFTS_PER_PAGE = 13") && PARTS.includes("UTILITY_PER_PAGE = 9"));
  // Addresses are short with a copy button, never an explorer link.
  assert.ok(PARTS.includes("shortAddress") && !/explorer/i.test(ALL.replace(/block explorer/g, "")));
});

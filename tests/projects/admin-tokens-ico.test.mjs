// Super Admin › Tokens › ICO and ICO Refer (Figma Super Admin V2 › ICO 102:20815 and ICO Refer 2417:35484;
// lib/admin/ico.ts, whose rules admin-tokens.test.mjs checks). These guard the pages: every Figma element
// and word is there, built from the panel's own parts, on DS values only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const I = await import("../../.tmp-test/lib/admin/ico.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");
const DIR = "components/admin/tokens/ico";
const FILES = [
  `${DIR}/ico-parts.tsx`,
  `${DIR}/ico-list-page.tsx`,
  `${DIR}/campaign-form.tsx`,
  `${DIR}/campaign-page.tsx`,
  `${DIR}/phase-tab.tsx`,
  `${DIR}/purchase-tab.tsx`,
  `${DIR}/referral-tab.tsx`,
  `${DIR}/whitelist-tab.tsx`,
  `${DIR}/token-dialogs.tsx`,
  `${DIR}/withdraw-page.tsx`,
  "components/admin/tokens/ico-refer/ico-refer-page.tsx",
];
const has = (file, words) => {
  const s = src(file);
  for (const w of words) assert.ok(s.includes(w), `${file} says “${w}”`);
};

test("ICO-1 the four pages are routed with their page names", () => {
  const pages = {
    "app/(admin)/admin/tokens/ico/page.tsx": "ICO Deploy · IDEEZA Super Admin",
    "app/(admin)/admin/tokens/ico/[campaignId]/page.tsx": "Campaign Details · IDEEZA Super Admin",
    "app/(admin)/admin/tokens/ico/[campaignId]/withdraw/page.tsx": "Withdraw Phase Payment Token · IDEEZA Super Admin",
    "app/(admin)/admin/tokens/ico-refer/page.tsx": "ICO Refer List · IDEEZA Super Admin",
  };
  for (const [p, title] of Object.entries(pages)) {
    assert.ok(existsSync(new URL(`../../src/${p}`, import.meta.url)), p);
    assert.ok(src(p).includes(title), `${p} is titled ${title}`);
  }
  assert.ok(src("app/(admin)/admin/tokens/ico/[campaignId]/page.tsx").includes("decodeURIComponent"));
});

test("ICO-2 ICO Deploy keeps the Figma's columns, menu rows and popups", () => {
  has(`${DIR}/ico-list-page.tsx`, [
    "ICO Deploy",
    "Add New Campaign",
    "Search by name",
    '"Max token sale"',
    '"Token Sold"',
    '"Deposited Token"',
    '"Raised Amount"',
    '"Referrals"',
    '"Whitelist"',
    '"Status"',
    "View Details",
    "Manage ICO Contract",
    "Close Contract",
    "Delete Campaign?",
    "No campaigns yet",
  ]);
  has(`${DIR}/campaign-form.tsx`, [
    "Create New Campaign",
    "Edit Campaign",
    "Campaign Name",
    "Select Blockchain",
    "Select ICO Token",
    "Inactive on Blockchain Network",
    "End Date",
    "Lockup Period",
    "Max Token to be sold under the campaign",
    "Enter Token Max amount",
    "Purchase Enabled",
    "Deploy Campaign",
    "Update",
    "ConnectWalletDialog",
  ]);
});

test("ICO-3 Campaign Details keeps its facts, its two token moves and its four tabs", () => {
  has(`${DIR}/campaign-page.tsx`, [
    "Campaign Details",
    "Withdraw Deposited Tokens",
    "Deposit Tokens",
    "Campaign Name",
    "Total Referrals",
    "Contract Address",
    "Total Whitelist",
    "Lockup Ends",
    "Lockup Ended",
    "Expire Time",
    "Total Phase",
    "Blockchain",
    "Claim Amount",
    "Max token sale",
    "Token Sold",
    "Deposited Token",
    "Raised Amount",
    "Token Claimed",
    "Current Balance",
    "Connect Wallet",
    "Withdraw Phase Payment Token",
    '"Phase"',
    '"Purchase History"',
    '"Referral History"',
    '"Whitelist"',
    "ConnectWalletDialog",
  ]);
  has(`${DIR}/token-dialogs.tsx`, ["Deposit Tokens", "Wallet Address", "Deposit Amount", "Available balance", "Withdraw Tokens", "Available Balance"]);
  // The deposit popup's button says what it does (the Figma's said "Withdraw").
  assert.match(src(`${DIR}/token-dialogs.tsx`), /action="Deposit"/);
});

test("ICO-4 the tabs keep the Figma's controls and columns", () => {
  has(`${DIR}/phase-tab.tsx`, [
    "Search by phase name",
    "Add New Phase",
    "Edit Phase",
    '"Phase Name"',
    '"Token Address"',
    '"General Price"',
    '"Whitelist Price"',
    "Preferred Currency",
    "Select Currency",
    "General Price (Per $IDZ)",
    "Whitelist Price (Per $IDZ)",
    "Type General Price",
    "Add Now",
    "No phases yet",
  ]);
  has(`${DIR}/purchase-tab.tsx`, [
    "Search by user name",
    '"Refer"',
    '"Amount Purchased"',
    "DateRangeFilter",
    '"Last Purchase Date"',
    '"Total Amount Purchased"',
    '"Purchase Price"',
    '"Phase Name"',
    '"Referred By (If any)"',
    "N/A",
  ]);
  has(`${DIR}/referral-tab.tsx`, [
    '"Total Refer"',
    '"Total Buy Count"',
    '"Link Usages"',
    '"Earned Points & Token"',
    '"Action/Status"',
    "Approve Token",
    "User Referral Details",
    "User Referred Link",
    '"Referred Person"',
    '"Token Amount"',
    '"Date | Time"',
    '"Referred Earn"',
  ]);
  has(`${DIR}/whitelist-tab.tsx`, ["Whitelist Wallet", "Add New Whitelist Wallet", "Wallet Address", "Input Wallet Address here", "Add Wallet", "Back"]);
  has(`${DIR}/withdraw-page.tsx`, [
    "Sale Amount",
    "Withdrawn Amount",
    "Payment Token Balance",
    "Withdraw Tokens",
    "Withdrawal History",
    '"Withdrawal Date"',
    '"Wallet Address"',
    "No withdrawal history available",
  ]);
});

test("ICO-5 ICO Refer keeps its columns and filters, and adds Reject", () => {
  has("components/admin/tokens/ico-refer/ico-refer-page.tsx", [
    "ICO Refer List",
    "Search by user name",
    '"Total points Earned"',
    '"Referral Tier"',
    '"Status"',
    '"Total Referral"',
    '"Date Range"',
    '"Refer Earned"',
    '"Approve"',
    '"Reject"',
    '"Delete"',
    "Daily",
    "Weekly",
    "Monthly",
    "Yearly",
  ]);
  // Approve and Reject act on the rewards that wait now, and wait with why while none does.
  const rows = I.referListOf(I.EMPTY_ICO, Date.now());
  assert.ok(rows.length > 0);
  assert.ok(rows.some((r) => r.waiting.length > 0));
});

test("ICO-6 built from the panel's parts, on DS values only", () => {
  for (const f of FILES) {
    const s = src(f);
    assert.ok(!/<table[\s>]/.test(s), `${f} draws no table by hand`);
    assert.ok(!/#[0-9a-fA-F]{3,8}\b(?![\w-])/.test(s.replace(/&#\w+;/g, "").replace(/#[a-z-]+/g, "")), `${f} has no hex colour`);
    assert.ok(!/\brgba?\(/.test(s), `${f} has no rgb colour`);
    assert.ok(!/\bfont-normal\b/.test(s), `${f} uses font-regular`);
    assert.ok(!/\b(sm|lg|2xl):/.test(s.replace(/@container/g, "")), `${f} uses md / xl or container queries only`);
    assert.ok(!/\bhref=\{?["'`]https?:/.test(s), `${f} links to no explorer`);
  }
  for (const f of [
    `${DIR}/ico-list-page.tsx`,
    `${DIR}/campaign-page.tsx`,
    "components/admin/tokens/ico-refer/ico-refer-page.tsx",
    `${DIR}/withdraw-page.tsx`,
  ]) {
    has(f, ["Skeleton", "PostToastProvider"]);
  }
  for (const f of [
    `${DIR}/ico-list-page.tsx`,
    `${DIR}/phase-tab.tsx`,
    `${DIR}/purchase-tab.tsx`,
    `${DIR}/referral-tab.tsx`,
    "components/admin/tokens/ico-refer/ico-refer-page.tsx",
  ]) {
    has(f, ["DataTable", "Clear filters"]);
  }
});

// Super Admin › Tokens › $IDZ Token (Figma "IDEEZ Token" 11322:12401): the list, its row menu, Add New IDEEZA
// Coin, Token Details with its Minting History, and Mint Tokens with its two results.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");
const dir = "components/admin/tokens/coins/";
const list = src(`${dir}coins-page.tsx`);
const details = src(`${dir}coin-page.tsx`);
const parts = src(`${dir}coin-parts.tsx`);
const form = src(`${dir}coin-form.tsx`);
const mint = src(`${dir}mint-dialog.tsx`);
const all = [list, details, parts, form, mint].join("\n");
const T = await import("../../.tmp-test/lib/admin/tokens.js");
const C = await import("../../.tmp-test/lib/admin/chains.js");

test("COIN-1 the list has every Figma column and menu row", () => {
  for (const w of ["Name", "Chain ID", "Symbol", "Chain Name", "Contract Address", "Is Default"]) assert.match(list, new RegExp(`label: "${w}"`), w);
  for (const w of ["View Details", "Mint Token", "Delete", "Make as Default"]) assert.match(parts, new RegExp(`"${w}"`), w);
  assert.match(list, /"Search by coin name"/);
  assert.match(list, />\s*Add New\s*</);
  assert.equal(list.match(/hierarchy="primary"/g)?.length, 1, "Add New is the page's one brand fill");
  assert.match(list, /COINS_PER_PAGE = 14/);
  assert.match(list, /Clear filters/);
  assert.match(list, /StateCard/);
  assert.match(list, /Skeleton/);
});

test("COIN-2 Delete and Make as Default are greyed with why, and changes toast with Undo", () => {
  assert.match(parts, /deleteHoldOf\(/);
  assert.match(parts, /disabled: /);
  assert.match(parts, /ConfirmDialog/);
  assert.match(parts, /restore\(/);
  // The sample coins are sold by ICO campaigns and one is the default, so none can be deleted.
  const store = T.EMPTY_COINS;
  for (const c of T.coinsOf(store)) assert.ok(T.deleteHoldOf(c, store, "ICO") || c.id === T.defaultCoinIdOf(store), c.id);
});

test("COIN-3 Add New IDEEZA Coin: every Figma field, checked, held with its reason", () => {
  for (const w of ["Add New IDEEZA Coin", "Name of Coin", "Symbol of coin", "Blockchain Mint", "External Link", "App URL", "Platform fee basis points", "Description", "Image for Coin", "Create IDEEZA Coin"])
    assert.ok(form.includes(w), w);
  assert.match(form, /coinProblemsOf\(/);
  assert.match(form, /additional gas fees will be deducted from the IDEEZA Wallet/);
  const nets = C.networksOf(C.EMPTY_NETWORKS);
  const problems = T.coinProblemsOf(T.EMPTY_COIN_DRAFT, T.coinsOf(T.EMPTY_COINS), nets);
  assert.ok(Object.keys(problems).length > 0, "an empty form can't be created");
});

test("COIN-4 Token Details: breadcrumb, facts, Total Minted Token and Minting History", () => {
  assert.match(details, /label: "\$IDZ Token", href: COINS_HREF/);
  assert.match(details, /"Token Details"/);
  for (const w of ["Coin Name", "Chain ID", "Symbol", "Contract Address", "Chain Name", "Total Minted Token", "External Link", "App URL", "Description", "Minting History"])
    assert.ok(details.includes(w), w);
  for (const w of ["Transaction ID", "Minted Amount", "Wallet Address", "Date & Time"]) assert.match(details, new RegExp(`label: "${w}"`), w);
  assert.match(details, /mintedOf\(/);
  assert.match(details, /DateRangeFilter/);
  assert.match(details, /MINTS_PER_PAGE = 5/);
  // Addresses and links are text with a copy button, never an explorer link.
  assert.doesNotMatch(all, /etherscan|basescan|polygonscan|explorer\.\w/i);
  assert.doesNotMatch(details, /<a\s[^>]*href=\{c\.(externalLink|appUrl)/);
});

test("COIN-5 Mint Tokens: the wallet first, then the chain, then the amount; success or the reason", () => {
  for (const w of ["Mint Tokens", "Current Balance", "Token Address:", "Mint Token Amount", "Enter mint amount", "Confirm Mint Tokens", "has been successfully minted.", "Token Minting Unsuccessful", "Why?", "1 IDZ ≈ $0.025"])
    assert.ok(mint.includes(w), w);
  for (const f of ["treasuryOf", "mintFailureOf", "mintProblemOf", "withMint", "mintOf", "ConnectWalletDialog"]) assert.match(mint, new RegExp(`\\b${f}\\b`), f);
  // An inactive network fails the mint with its reason.
  const mumbai = T.coinById(T.EMPTY_COINS, "idz-mumbai");
  assert.match(T.mintFailureOf(mumbai, C.networksOf(C.EMPTY_NETWORKS)) ?? "", /inactive/);
});

test("COIN-6 panel parts and DS values only", () => {
  for (const part of ["DataTable", "Pager", "Drawer", "ModalFrame", "CopyAddress"]) assert.match(all, new RegExp(`<${part}\\b`), part);
  assert.doesNotMatch(all, /#[0-9a-fA-F]{3,8}\b(?![\w-])/, "no hex colours");
  assert.doesNotMatch(all, /font-normal/);
  assert.doesNotMatch(all, /\b(sm|lg|2xl):/, "md and xl breakpoints only");
  assert.doesNotMatch(all, /<table\b/, "tables are the panel's DataTable");
  assert.doesNotMatch(all, /gradient|backdrop-blur/);
});

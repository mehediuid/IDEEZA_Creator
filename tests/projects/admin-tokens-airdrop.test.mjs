// Super Admin › Tokens › Airdrop (Figma Super Admin V2 › Airdrop): who got airdrops, a person's airdrops,
// Approve, and Send Airdrops to System Users or Outside Users through an airdrop contract. The rules live
// in lib/admin/airdrop.ts; the page (components/admin/tokens/airdrop) draws every Figma column, tab and
// field from the panel's own parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const A = await import("../../.tmp-test/lib/admin/airdrop.js");
const DIR = "components/admin/tokens/airdrop";
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");
const files = readdirSync(new URL(`../../src/${DIR}`, import.meta.url)).filter((f) => f.endsWith(".tsx") || f.endsWith(".ts"));
const all = files.map((f) => src(`${DIR}/${f}`)).join("\n") + src("app/(admin)/admin/tokens/airdrop/page.tsx");
const page = src(`${DIR}/airdrop-page.tsx`);
const send = src(`${DIR}/send-dialog.tsx`);
const person = src(`${DIR}/person-dialog.tsx`);
const parts = src(`${DIR}/airdrop-parts.tsx`);
const NOW = Date.parse("2026-12-21T09:00:00Z");

test("AIR-1 every Figma column, tab and field is on the page", () => {
  for (const w of ["Name", "Total Token", "Total Point", "Chain Name", "Wallet Address", "Last Requested Airdrop", "Status"])
    assert.ok(page.includes(`"${w}"`), w);
  for (const w of ["Send New Airdrop", "Search by Chain ID or user name"]) assert.ok(page.includes(w), w);
  for (const w of ["Title", "Airdrops", "Given By", "Giver", "Status", "Date | Time"]) assert.ok(person.includes(`"${w}"`), w);
  for (const w of [
    "Send Airdrops",
    "System User",
    "Outside User",
    "Blockchain",
    "Amount Of Airdrop",
    "Amount Of $IDZ Token",
    "1 Airdrop point = 1 $IDZ",
    "Send Another Airdrops",
    "Admin Wallet Address",
    "Deployed Contract Address",
    "Create Contract Address",
    "Deposited Token",
    "Deposit Token",
    "Deposit to Contract",
    "Phone Number",
    "Address (optional)",
    "Amount of IDZ Token",
  ])
    assert.ok(send.includes(w), w);
  assert.match(parts, /Not Claimed/);
  assert.match(page, /AIRDROPS_PER_PAGE = 12/);
  assert.match(person, /PER_PAGE = 7/);
});

test("AIR-2 built from the panel's parts, DS values only", () => {
  for (const part of ["DataTable", "Pager", "usePostToast", "ConnectWalletDialog", "StateCard", "CopyText"]) assert.ok(page.includes(part), part);
  for (const part of ["ModalFrame", "PillTabs", "SelectMenu", "TextInput"]) assert.ok(send.includes(part), part);
  assert.ok(person.includes("DataTable") && person.includes("ModalFrame"));
  assert.ok(!/<table\b/.test(all), "no hand-drawn table");
  assert.ok(!/#[0-9a-fA-F]{3,8}\b(?![-\w])/.test(all.replace(/\/\/.*$/gm, "")), "no hex colours");
  assert.ok(!/\bfont-normal\b/.test(all), "font-regular, never font-normal");
  assert.ok(!/(^|[\s"'`])(sm|lg|2xl):/.test(all), "breakpoints md and xl only");
  assert.ok(!/https?:\/\/[^\s"'`]*(scan|explorer)/i.test(all), "no block explorer links");
});

test("AIR-3 one brand fill: Send New Airdrop; a row's Approve is quiet and sits above the row's link", () => {
  assert.equal((page.match(/newAirdrop\("primary"\)/g) ?? []).length, 1);
  assert.ok(!/hierarchy="primary"/.test(page));
  assert.match(parts, /hierarchy="outline-brand"/);
  assert.match(parts, /relative z-sticky/);
});

test("AIR-4 Approve turns a waiting request into Approved and starts its 30 days", () => {
  assert.match(page, /approvedAirdrop/);
  const rows = A.airdropsOf(A.EMPTY_AIRDROP, NOW);
  const waiting = rows.find((a) => A.airdropStatusOf(a, NOW) === "pending");
  assert.ok(waiting, "the samples hold a request waiting for approval");
  const after = A.airdropsOf(A.approvedAirdrop(A.EMPTY_AIRDROP, waiting, NOW), NOW).find((a) => a.id === waiting.id);
  assert.equal(A.airdropStatusOf(after, NOW), "approved");
  assert.equal(A.AIRDROP_STATUS_WORD.pending, "Waiting for approval");
});

test("AIR-5 System User: a name picked from IDEEZA's people fills the wallet, points = $IDZ one for one", () => {
  assert.match(send, /role="combobox"/);
  assert.match(send, /systemPeopleOf/);
  assert.match(send, /CARDS_MAX/);
  const p = A.systemPeopleOf()[0];
  const card = { ...A.EMPTY_SYSTEM_CARD, person: p.person, name: p.name, wallet: p.wallet, points: "250" };
  assert.deepEqual(A.systemCardProblemsOf(card), {});
  const sent = A.sentAirdropsOf("base-sepolia", [card], [], NOW);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].points, 250);
});

test("AIR-6 Outside User: a contract first, a deposit from IDEEZA's wallet, and Send held while the cards exceed it", () => {
  for (const w of ["createdContract", "depositedContract"]) assert.ok(page.includes(w), w);
  for (const w of ["contractBalanceOf", "treasuryOf", "sendProblemOf"]) assert.ok(send.includes(w) || src(`${DIR}/use-treasury.ts`).includes(w), w);
  let s = A.createdContract(A.EMPTY_AIRDROP, "base-sepolia", NOW);
  assert.ok(A.contractOfNetwork(s, "base-sepolia"));
  assert.equal(A.contractBalanceOf(s, "base-sepolia"), 0);
  s = A.depositedContract(s, "base-sepolia", 5000, NOW);
  assert.equal(A.contractBalanceOf(s, "base-sepolia"), 5000);
  assert.match(send, /Deposit more first/);
});

test("AIR-7 Chain Name comes from Blockchain Network; inactive networks can't be picked", () => {
  assert.match(page, /useNetworks/);
  assert.match(send, /Inactive on Blockchain Network/);
  const route = src("app/(admin)/admin/tokens/airdrop/page.tsx");
  assert.match(route, /AirdropPage/);
});

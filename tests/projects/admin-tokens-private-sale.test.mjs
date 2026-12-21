// Super Admin › Tokens › Private Sale (Figma Super Admin V2 › Private Sale): the list of private sales,
// Input / Edit Private Sale, Approve Token, Private Sale Details and Delete. The rules live in
// lib/admin/private-sale.ts; the page (components/admin/tokens/private-sale) draws every Figma column, menu row
// and field from the panel's own parts, and acts on the chain only through a connected wallet.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const S = await import("../../.tmp-test/lib/admin/private-sale.js");
const DIR = "components/admin/tokens/private-sale";
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");
const files = readdirSync(new URL(`../../src/${DIR}`, import.meta.url)).filter((f) => f.endsWith(".tsx") || f.endsWith(".ts"));
const all = files.map((f) => src(`${DIR}/${f}`)).join("\n") + src("app/(admin)/admin/tokens/private-sale/page.tsx");
const page = src(`${DIR}/private-sale-page.tsx`);
const form = src(`${DIR}/sale-form.tsx`);
const dialogs = src(`${DIR}/sale-dialogs.tsx`);
const TODAY = "2026-12-21";

test("PSALE-1 every Figma column, menu row and dialog title is on the page", () => {
  for (const label of ["Name", "Email", "Phone Number", "Token", "Remaining", "Investment", "Wallet Address", "Status"])
    assert.ok(page.includes(`label: "${label}"`), label);
  for (const row of ['label: "Approve"', 'label: "View Details"', 'label: "Edit"', 'label: "Delete"']) assert.ok(page.includes(row), row);
  for (const w of ["Input Private Sale", "Search by user name", "Delete Private Sale?", "Yes, Delete"]) assert.ok(page.includes(w), w);
  for (const w of [
    "Add New Private Sale",
    "Edit Private Sale",
    "Add Private Sale",
    "Update Private Sale",
    "Email Address",
    "Phone Number",
    "Attachment",
    "Choose File",
    "Wallet Address",
    "Token Amount",
    "Value",
  ])
    assert.ok(form.includes(w), w);
  for (const w of ["Approve Token", "Available Token", "Private Sale Details", "Remaining Tokens", "Token Number"]) assert.ok(dialogs.includes(w), w);
  assert.match(page, /SALES_PER_PAGE = 12/);
});

test("PSALE-2 built from the panel's parts, DS values only", () => {
  for (const part of ["DataTable", "Pager", "ConfirmDialog", "CopyText", "EmailText", "usePostToast", "ConnectWalletDialog", "StateCard"])
    assert.ok(page.includes(part), part);
  assert.ok(form.includes("ModalFrame") && dialogs.includes("ModalFrame"));
  assert.ok(!/<table\b/.test(all), "no hand-drawn table");
  assert.ok(!/#[0-9a-fA-F]{3,8}\b(?![-\w])/.test(all.replace(/\/\/.*$/gm, "")), "no hex colours");
  assert.ok(!/\bfont-normal\b/.test(all), "font-regular, never font-normal");
  assert.ok(!/(^|[\s"'`])(sm|lg|2xl):/.test(all), "breakpoints md and xl only");
  assert.ok(!/https?:\/\/[^\s"'`]*(scan|explorer)/i.test(all), "no block explorer links");
});

test("PSALE-3 one brand fill: Input Private Sale; Delete is a danger row, greyed with why while tokens were released", () => {
  assert.equal((page.match(/hierarchy="primary"/g) ?? []).length, 1);
  assert.match(page, /danger: !held,\s*disabled: !!held,\s*hint: held/);
  assert.match(page, /saleDeleteHoldOf/);
  const rows = S.salesOf(S.EMPTY_SALES, TODAY);
  const done = rows.find((x) => S.releasedOf(x) > 0);
  const none = rows.find((x) => S.releasedOf(x) === 0);
  assert.ok(done && S.saleDeleteHoldOf(done), "a sale with releases can't be deleted");
  assert.equal(S.saleDeleteHoldOf(none), null);
});

test("PSALE-4 Approve releases up to what remains; once nothing remains the sale is Approved and Approve is greyed", () => {
  assert.match(page, /disabled: done/);
  assert.match(page, /Every token is released to this wallet\./);
  const x = S.salesOf(S.EMPTY_SALES, TODAY).find((r) => S.saleStatusOf(r) === "pending");
  const left = S.remainingOf(x);
  const part = S.releasedSale(x, 1, 1_800_000_000_000);
  assert.equal(S.remainingOf(part), left - 1);
  assert.equal(S.saleStatusOf(part), left - 1 === 0 ? "approved" : "pending");
  const all = S.releasedSale(x, left, 1_800_000_000_000);
  assert.equal(S.saleStatusOf(all), "approved");
  assert.match(dialogs, /approveProblemOf/);
  assert.match(dialogs, /left to release to/);
});

test("PSALE-5 the form's Value coins are the module's, the form refuses what the share can't cover", () => {
  assert.deepEqual(
    S.SALE_COINS.map((c) => c.name),
    ["Bitcoin", "Ethereum", "Tether", "USD Coin"],
  );
  assert.match(form, /SALE_COINS/);
  assert.match(form, /saleProblemsOf/);
  assert.match(form, /availableOf/);
  const rows = S.salesOf(S.EMPTY_SALES, TODAY);
  const empty = S.saleProblemsOf(S.EMPTY_SALE_DRAFT, rows, null);
  for (const k of ["name", "email", "phone", "wallet", "tokens", "coin", "paid"]) assert.ok(empty[k], k);
  const big = {
    ...S.EMPTY_SALE_DRAFT,
    name: "A",
    email: "a@example.com",
    phone: "+1 555 0100",
    wallet: `0x${"a".repeat(40)}`,
    tokens: String(S.availableOf(rows) + 1),
    coin: "USDT",
    paid: "10",
  };
  assert.ok(S.saleProblemsOf(big, rows, null).tokens, "more than the Private Sale share has left");
});

test("PSALE-6 an investor's sale links to Investor › Contact; the page file is the route", () => {
  assert.match(dialogs, /adminHref\("investor\/contact"\)\}\?investor=/);
  const route = src("app/(admin)/admin/tokens/private-sale/page.tsx");
  assert.match(route, /PrivateSalePage/);
  assert.match(route, /Private Sale · IDEEZA Super Admin/);
});

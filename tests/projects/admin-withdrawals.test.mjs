// Super Admin › Finance › Withdraw Request (Figma Super Admin V2 › "Withdraw Request", 15521:114282): every
// withdrawal a creator asked for (lib/admin/withdrawals.ts) and the admin's moves on them. The pages agree:
// the requests are Finance Analytics' payouts day by day, and a move the admin makes here moves Analytics'
// counts too. A withdrawal goes to the creator's crypto wallet, as Get paid has it (no bank fields).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const W = await import("../../.tmp-test/lib/admin/withdrawals.js");
const F = await import("../../.tmp-test/lib/admin/finance-data.js");
const I = await import("../../.tmp-test/lib/admin/income.js");
const P = await import("../../.tmp-test/lib/support/page-context.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-20";
const ALL = { from: "2025-01-01", to: TODAY };
const empty = W.withdrawStoreOf(null);
const shownAll = (s = empty) => W.withdrawalsIn(ALL, TODAY).map((w) => W.shownOf(w, s));

test("WD-1 the requests are Finance Analytics' payouts, day by day and in all", () => {
  for (const d of ["2025-01-03", "2025-07-14", "2026-03-01", "2026-12-16", "2026-12-17", "2026-12-19", TODAY]) {
    const p = F.payoutsOn(d, TODAY);
    const c = W.countsOf(W.withdrawalsOn(d, TODAY).map((w) => W.shownOf(w, empty)));
    assert.equal(c.total, p.requested, d);
    assert.equal(c.cancelled, p.cancelled, d);
    assert.equal(c.requested + c["in-progress"], p.inProgress, d);
    assert.equal(c.complete, p.complete, d);
  }
  const p = F.payoutsOf(ALL, TODAY);
  const c = W.countsOf(shownAll());
  assert.deepEqual([c.total, c.cancelled, c.requested + c["in-progress"], c.complete], [p.requested, p.cancelled, p.inProgress, p.complete]);
});

test("WD-2 status by day: today's wait, the last three days' are being sent, older ones are sent", () => {
  for (const w of W.withdrawalsOn(TODAY, TODAY)) if (w.status !== "cancelled") assert.equal(w.status, "requested");
  for (const d of ["2026-12-18", "2026-12-19"])
    for (const w of W.withdrawalsOn(d, TODAY)) if (w.status !== "cancelled") assert.equal(w.status, "in-progress", d);
  for (const w of W.withdrawalsOn("2026-12-01", TODAY)) {
    if (w.status === "cancelled") assert.ok(w.cancel && W.CANCEL_REASONS.includes(w.cancel.reason));
    else {
      assert.equal(w.status, "complete");
      assert.ok(w.sentAt > w.at && w.startedAt > w.at && w.sentAt > w.startedAt);
    }
  }
  const now = Date.now();
  for (const w of W.withdrawalsOn(TODAY, TODAY)) assert.ok(w.at <= now, "nothing later than now");
});

test("WD-3 every request: a WD id, a sample creator, a crypto wallet on a test network, a whole-dollar amount", () => {
  const all = W.withdrawalsIn({ from: "2026-11-01", to: TODAY }, TODAY);
  const ids = new Set();
  for (const w of all) {
    assert.match(w.id, /^WD[A-Z0-9]{10}$/);
    ids.add(w.id);
    assert.ok(I.personOf(w.person).name);
    assert.ok(["USDT", "IDZ"].includes(w.token));
    assert.ok(["baseSepolia", "mumbai"].includes(w.network));
    assert.match(w.wallet.address, /^0x[0-9a-f]{40}$/);
    assert.equal(w.cents % 100, 0);
    assert.ok(w.cents >= 1000);
  }
  assert.equal(ids.size, all.length, "ids are unique");
  const one = all[Math.floor(all.length / 2)];
  assert.equal(W.withdrawalById(one.id, TODAY)?.id, one.id, "found by its id outside the period too");
  assert.equal(W.withdrawalById("WDNOTAREALONE", TODAY), null);
  // The same person always asks to the same wallet.
  const byPerson = new Map();
  for (const w of all) {
    const seen = byPerson.get(w.person);
    if (seen) assert.equal(seen, w.wallet.address);
    else byPerson.set(w.person, w.wallet.address);
  }
});

test("WD-4 moves: Requested → In Progress → Complete, Cancel with a reason; sent and cancelled are the end", () => {
  const r = W.withdrawalsOn(TODAY, TODAY).find((w) => w.status === "requested");
  let s = empty;
  let w = W.shownOf(r, s);
  assert.equal(W.moveHeldOf(w, "in-progress"), null);
  s = W.withMove(s, w, "in-progress", r.at + 3600e3);
  w = W.shownOf(r, s);
  assert.equal(w.status, "in-progress");
  assert.equal(w.startedAt, r.at + 3600e3);
  assert.match(W.moveHeldOf(w, "requested") ?? "", /can't go back/);
  s = W.withMove(s, w, "complete", r.at + 7200e3);
  w = W.shownOf(r, s);
  assert.equal(w.status, "complete");
  assert.equal(w.startedAt, r.at + 3600e3, "the In Progress time is kept once it's sent");
  assert.equal(w.sentAt, r.at + 7200e3);
  for (const to of ["in-progress", "cancelled"]) assert.match(W.moveHeldOf(w, to) ?? "", /can't change/);

  assert.equal(W.cancelProblemOf(null, ""), "Pick why it's cancelled.");
  assert.equal(W.cancelProblemOf("other", "  "), "Say why it's cancelled.");
  assert.equal(W.cancelProblemOf("wallet", ""), null);
  let c = W.withMove(empty, W.shownOf(r, empty), "cancelled", r.at + 60e3, "other", "  Asked to change the amount.  ");
  const x = W.shownOf(r, c);
  assert.equal(x.status, "cancelled");
  assert.equal(W.cancelWords(x.cancel), "Asked to change the amount.");
  assert.match(W.moveHeldOf(x, "complete") ?? "", /went back to their balance/);

  // The record reads back what it wrote, and ignores what isn't a move.
  c = W.withdrawStoreOf(JSON.parse(JSON.stringify({ ...c, moves: { ...c.moves, nope: { to: "complete" }, WDAAAAAAAAAA: { day: "x" } } })));
  assert.deepEqual(Object.keys(c.moves), [r.id]);
  assert.equal(c.moves[r.id].other, "Asked to change the amount.");
  assert.deepEqual(W.withdrawStoreOf("junk"), W.EMPTY_WITHDRAW_STORE);
});

test("WD-5 Finance Analytics' payout counts follow the admin's moves", () => {
  const r = W.withdrawalsOn(TODAY, TODAY).find((w) => w.status === "requested");
  const p = F.payoutsOf(ALL, TODAY);
  const s = W.withMove(empty, W.shownOf(r, empty), "cancelled", Date.now(), "twice");
  const q = W.payoutsWithMoves(p, s, ALL);
  assert.equal(q.cancelled, p.cancelled + 1);
  assert.equal(q.inProgress, p.inProgress - 1);
  assert.equal(q.complete, p.complete);
  assert.equal(q.requested, p.requested, "asked for stays");
  // A move outside the period doesn't touch it.
  assert.deepEqual(W.payoutsWithMoves(p, s, { from: "2025-01-01", to: "2025-01-31" }), p);
  // And the page counts the same.
  const c = W.countsOf(shownAll(s));
  assert.deepEqual([c.cancelled, c.requested + c["in-progress"], c.complete], [q.cancelled, q.inProgress, q.complete]);
});

test("WD-6 search and Status, and the words the page shows", () => {
  const rows = shownAll();
  const one = rows[5];
  const name = I.personOf(one.person).name;
  assert.ok(W.filterWithdrawals(rows, { q: one.id.toLowerCase(), status: "all" }).some((w) => w.id === one.id));
  assert.ok(W.filterWithdrawals(rows, { q: name, status: "all" }).every((w) => I.personOf(w.person).name === name));
  assert.ok(W.filterWithdrawals(rows, { q: "", status: "cancelled" }).every((w) => w.status === "cancelled"));
  assert.match(W.dateTimeWords(one.at), /^\d{2}-[A-Z][a-z]{2}-\d{4} \| \d{1,2}:\d{2}:\d{2} [AP]M$/);
  assert.equal(W.usdWords(30000), "$300.00");
  assert.equal(W.maskedAddress("0x7a3f0000000000000000000000000000000c9c21"), "0x7a3f •••• •••• 9c21");
  assert.equal(W.networkWords("baseSepolia"), "Base Sepolia (Testnet)");
  assert.equal(W.methodWords({ token: "USDT", network: "mumbai" }), "USDT · Amoy Testnet (Polygon)");
  assert.equal(W.paidInWords({ cents: 30000, token: "USDT" }), "300 USDT");
  assert.match(W.paidInWords({ cents: 30000, token: "IDZ" }), /^≈ [\d,.]+ IDZ$/);
  const c = W.countsOf(rows);
  assert.equal(c.sentCents, rows.filter((w) => w.status === "complete").reduce((n, w) => n + w.cents, 0));
});

test("WD-7 downloads: the Figma's Payment Details columns with the wallet, and one request's PDF", () => {
  const rows = W.withdrawalsOn("2026-12-10", TODAY).map((w) => W.shownOf(w, empty));
  const csv = new TextDecoder("utf-8", { ignoreBOM: true }).decode(W.exportFileOf(rows, "csv", "This month", new Date()));
  assert.ok(csv.startsWith("\uFEFFPayment Details"));
  for (const h of ["Name", "First Name", "Last Name", "Transaction ID", "Wallet Address", "Amount (USD)", "Date & Time", "Status", "Post Code", "Country"]) assert.ok(csv.includes(h), h);
  assert.ok(csv.includes(rows[0].wallet.address), "the full address, to pay from");
  for (const kind of ["pdf", "xlsx"]) assert.ok(W.exportFileOf(rows, kind, "This month", new Date()).length > 500, kind);
  const pdf = new TextDecoder().decode(W.requestPdfOf(rows[0]));
  assert.ok(pdf.startsWith("%PDF") && pdf.includes(rows[0].id));
  assert.equal(W.exportNameOf(TODAY, "csv"), "ideeza-withdraw-requests-2026-12-20.csv");
  assert.equal(W.requestFileNameOf(rows[0]), `ideeza-withdrawal-${rows[0].id}.pdf`);
});

test("WD-8 the page: its route, the nav row built, Report a problem's name, the Figma's parts", () => {
  assert.ok(existsSync(new URL("../../src/app/(admin)/admin/finance/withdraw-requests/page.tsx", import.meta.url)));
  assert.match(src("components/admin/nav.ts"), /label: "Withdraw Request", slug: "finance\/withdraw-requests", icon: MoneySend01Icon, built: true/);
  assert.equal(P.pageRefFor("/admin/finance/withdraw-requests").page, "Super Admin › Finance › Withdraw Request");
  const page = src("components/admin/finance/withdraw/withdraw-page.tsx");
  for (const w of ['"Requested"', '"In Progress"', '"Complete"', "Search by user name", '"Transaction ID"', '"Date & Time"', '"Status"', "PeriodPill", "ExportMenu", "StateCard"]) assert.ok(page.includes(w), w);
  const parts = src("components/admin/finance/withdraw/withdraw-parts.tsx");
  for (const w of ["Payment Details", "Mark as In Progress", "Mark as Complete", "Cancel withdrawal", "ConfirmDialog", "Undo"]) assert.ok(parts.includes(w) || page.includes(w), w);
  const details = src("components/admin/finance/withdraw/withdraw-details.tsx");
  for (const w of ["Requested Amount", "Account Holder Information", "First Name", "Last Name", "Post Code", "maskedAddress"]) assert.ok(details.includes(w), w);
  const code = details.replace(/^\s*\/\/.*$/gm, "");
  assert.ok(!/SWIFT|Bank Name|Phone Number/.test(code), "no bank fields: Get paid has crypto wallets only");
  // Finance Analytics reads the same moves.
  assert.ok(src("components/admin/finance/analytics-page.tsx").includes("payoutsWithMoves"));
});

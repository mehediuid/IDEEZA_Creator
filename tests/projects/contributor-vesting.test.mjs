// Vesting an Owner's share (owner, 2026-12-13): Enable vesting in Add contributor gives the share in
// parts, each after so many months from the day they're added. The whole share is set aside at once;
// a part counts as theirs (and is paid from sales) only from its date.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const {
  vestDateOf,
  vestedShareAt,
  vestingLineOf,
  checkVesting,
  nextRowOf,
  rowsOf,
  normalizeVesting,
} = await import("../../.tmp-test/lib/manual/vesting.js");
const { checkInvite, invitedRow, reinvited } = await import("../../.tmp-test/lib/manual/contributor-access.js");
const { checkContributor, contributorsIn, withContributor } = await import("../../.tmp-test/lib/manual/contributors.js");
const { shareOfSale } = await import("../../.tmp-test/lib/account/payout.js");
const { payoutOf, ideezaFeeOf } = await import("../../.tmp-test/lib/market/fee.js");

const ADDED = new Date(2026, 11, 13, 10, 0).getTime(); // 13 Dec 2026
const at = (y, m, d) => new Date(y, m - 1, d, 12).getTime();
const owner = (over) => ({ id: "ctb_o", name: "Ana Silva", role: "coOwner", share: 10, addedAt: ADDED, ...over });
const SPLIT = { parts: [{ months: 3, share: 5 }, { months: 6, share: 5 }] };

test("vestDateOf: whole calendar months from the day they're added, the month's last day when it's shorter", () => {
  assert.equal(new Date(vestDateOf(ADDED, 3)).toDateString(), new Date(2027, 2, 13).toDateString());
  assert.equal(new Date(vestDateOf(new Date(2026, 0, 31).getTime(), 1)).toDateString(), new Date(2026, 1, 28).toDateString());
});

test("vestedShareAt: all of it without vesting; with it, only the parts whose date has come", () => {
  assert.equal(vestedShareAt(owner(), at(2026, 12, 14)), 10, "no vesting: theirs at once");
  const c = owner({ vesting: SPLIT });
  assert.equal(vestedShareAt(c, at(2027, 3, 12)), 0, "before the first date");
  assert.equal(vestedShareAt(c, at(2027, 3, 14)), 5, "the first 5% after 3 months");
  assert.equal(vestedShareAt(c, at(2027, 6, 14)), 10, "the rest 3 months later");
});

test("vestingLineOf: what is still to come, then what is theirs, then Fully vested", () => {
  const c = owner({ vesting: SPLIT });
  assert.equal(vestingLineOf(owner(), ADDED), null);
  assert.equal(vestingLineOf(c, at(2026, 12, 20)), "Vests 5% on Mar 13, 2027 · 5% on Jun 13, 2027");
  assert.equal(vestingLineOf(c, at(2027, 4, 1)), "5% is theirs · 5% on Jun 13, 2027");
  assert.equal(vestingLineOf(c, at(2027, 7, 1)), "Fully vested");
});

test("checkVesting: whole months 1–120, each later than the one before, parts adding up to the share", () => {
  const ok = checkVesting([{ months: "3", share: "5" }, { months: "6", share: "5" }], 10);
  assert.deepEqual(ok, { ok: true, vesting: SPLIT });
  assert.match(checkVesting([{ months: "", share: "10" }], 10).error, /1 to 120 months/);
  assert.match(checkVesting([{ months: "121", share: "10" }], 10).error, /1 to 120 months/);
  assert.equal(checkVesting([{ months: "6", share: "5" }, { months: "3", share: "5" }], 10).error, "Each part has to come later than the one before it.");
  assert.equal(checkVesting([{ months: "3", share: "" }], 10).error, "Give each part a share.");
  assert.equal(checkVesting([{ months: "3", share: "2.5" }], 10).error, "Use whole numbers for each part, like 5.");
  assert.equal(checkVesting([{ months: "3", share: "5" }, { months: "6", share: "3" }], 10).error, "The parts add up to 8%. They need to add up to the 10% share.");
  assert.equal(checkVesting([], 10).error, "Add at least one part, or turn vesting off.");
});

test("rowsOf + nextRowOf: one part with the whole share after 3 months; another 3 months later holding what's left", () => {
  assert.deepEqual(rowsOf(undefined, "10"), [{ months: "3", share: "10" }]);
  assert.deepEqual(rowsOf(SPLIT, "10"), [{ months: "3", share: "5" }, { months: "6", share: "5" }]);
  assert.deepEqual(nextRowOf([{ months: "3", share: "5" }], 10), { months: "6", share: "5" });
  assert.deepEqual(nextRowOf([{ months: "3", share: "10" }], 10), { months: "6", share: "" }, "nothing left to place");
});

test("Add contributor: an Owner with vesting on carries the schedule into the invited row; a wrong one holds Send", () => {
  const NOW = ADDED;
  const input = { role: "coOwner", email: "ana@example.com", access: "full", modules: [], expires: "", share: "10" };
  const ctx = { list: [], people: [], now: NOW, maxShare: 100, max: 50 };
  const bad = checkInvite({ ...input, vesting: [{ months: "3", share: "4" }] }, ctx);
  assert.equal(bad.ok, false);
  assert.equal(bad.errors.vesting, "The parts add up to 4%. They need to add up to the 10% share.");
  const off = checkInvite({ ...input, vesting: null }, ctx);
  assert.equal(off.ok, true);
  assert.equal(invitedRow("ctb_a", off.value, NOW).vesting, undefined, "vesting off: the whole share at once");
  const on = checkInvite({ ...input, vesting: [{ months: "3", share: "5" }, { months: "6", share: "5" }] }, ctx);
  assert.equal(on.ok, true);
  const r = invitedRow("ctb_a", on.value, NOW);
  assert.deepEqual(r.vesting, SPLIT);
  assert.equal(r.share, 10, "the whole share is set aside at once");
  const viewer = checkInvite({ ...input, role: "viewer", access: "view", vesting: [{ months: "3", share: "4" }] }, ctx);
  assert.equal(viewer.ok, true, "vesting is only an Owner's");
  assert.equal(reinvited({ ...r, status: "revoked" }, off.value, NOW + 1).vesting, undefined, "invited again without vesting");
});

test("Splits' dialog: vesting set, kept by a form without it while the share stays, off when turned off", () => {
  const set = checkContributor({ name: "Ana Silva", role: "coOwner", share: "10", vesting: [{ months: "3", share: "5" }, { months: "6", share: "5" }] }, { others: [], maxShare: 100 });
  assert.deepEqual(set.value.vesting, SPLIT);
  const list = [owner({ vesting: SPLIT })];
  const phone = checkContributor({ name: "Ana Silva", role: "coOwner", share: "10" }, { others: [], maxShare: 100 }).value;
  assert.deepEqual(withContributor(list, phone, ADDED + 1, "ctb_o")[0].vesting, SPLIT, "the phone (no vesting field) keeps it");
  const phoneNewShare = checkContributor({ name: "Ana Silva", role: "coOwner", share: "12" }, { others: [], maxShare: 100 }).value;
  assert.equal(withContributor(list, phoneNewShare, ADDED + 1, "ctb_o")[0].vesting, undefined, "a new share drops a schedule that no longer adds up");
  const turnedOff = checkContributor({ name: "Ana Silva", role: "coOwner", share: "10", vesting: null }, { others: [], maxShare: 100 }).value;
  assert.equal(withContributor(list, turnedOff, ADDED + 1, "ctb_o")[0].vesting, undefined);
});

test("stored rows: a schedule is kept only on an Owner and only while it adds up to the share", () => {
  const kept = contributorsIn([owner({ vesting: SPLIT })]);
  assert.deepEqual(kept[0].vesting, SPLIT);
  assert.equal(contributorsIn([owner({ share: 12, vesting: SPLIT })])[0].vesting, undefined);
  assert.equal(normalizeVesting({ parts: "x" }), undefined);
});

test("shareOfSale: until a part vests, a copy sale pays that part to you", () => {
  const sale = (when) => ({
    id: `s${when}`,
    projectId: "p",
    at: when,
    token: "USDT",
    price: "10",
    fees: { ideezaBps: 250, ideeza: ideezaFeeOf("10"), network: { coin: "ETH", amount: "0" } },
    payout: payoutOf("10"),
    item: { nft: "virtual", trackId: "t1", productId: "prd_1", productName: "Rover", use: "private", tier: "regular", serial: 1 },
  });
  const p = { id: "p", name: "Rover", contributors: [owner({ vesting: SPLIT })] };
  assert.equal(shareOfSale(sale(at(2027, 1, 10)), p, []), 100, "nothing vested yet");
  assert.equal(shareOfSale(sale(at(2027, 4, 1)), p, []), 95, "5% vested");
  assert.equal(shareOfSale(sale(at(2027, 7, 1)), p, []), 90, "all 10% vested");
});

test("the dialogs: Enable vesting under an Owner's share, Add another vesting, the line in both lists", () => {
  const src = (f) => readFileSync(new URL(`../../src/${f}`, import.meta.url), "utf8");
  const fields = src("components/projects/details/contributors/vesting-fields.tsx");
  assert.match(fields, /Enable vesting/);
  assert.match(fields, /Add another vesting/);
  assert.match(fields, /<Toggle /);
  assert.doesNotMatch(fields, /#[0-9a-f]{3,6}\b|\d+px(?!\])/i, "DS values only");
  for (const f of ["components/projects/details/contributors/add-contributor-dialog.tsx", "components/projects/details/contributor-dialog.tsx"]) {
    assert.match(src(f), /role === "coOwner" && \(\s*<VestingFields/, `${f}: only for an Owner`);
  }
  assert.match(src("components/projects/details/contributors/contributors-table.tsx"), /vestingLinesOf/);
  assert.match(src("components/projects/details/contributors-tab.tsx"), /vestingLinesOf/);
});

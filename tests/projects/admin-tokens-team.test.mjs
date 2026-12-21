// Super Admin › Tokens › Team & Advisors (Figma Super Admin V2 › Team & Advisors): the vestings, Add New
// Vesting, Team Vesting Details with its release (New Cliff Date Required, Confirm Token Release) and Edit
// Vesting. The rules live in lib/admin/team-vesting.ts; the page (components/admin/tokens/team) draws every
// Figma column and field from the panel's own parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const V = await import("../../.tmp-test/lib/admin/team-vesting.js");
const T = await import("../../.tmp-test/lib/admin/tokens.js");
const DIR = "components/admin/tokens/team";
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");
const files = readdirSync(new URL(`../../src/${DIR}`, import.meta.url)).filter((f) => f.endsWith(".tsx") || f.endsWith(".ts"));
const all = files.map((f) => src(`${DIR}/${f}`)).join("\n") + src("app/(admin)/admin/tokens/team-advisors/page.tsx");
const page = src(`${DIR}/team-page.tsx`);
const form = src(`${DIR}/vesting-form.tsx`);
const details = src(`${DIR}/vesting-details.tsx`);
const member = src(`${DIR}/member-field.tsx`);
const parts = src(`${DIR}/team-parts.tsx`);
const TODAY = "2026-12-21";
const NOW = Date.parse("2026-12-21T09:00:00Z");

test("TEAM-1 every Figma column, field and button is on the page", () => {
  for (const w of ["Name", "Total Allocated", "Released", "Next Release"]) assert.ok(page.includes(`"${w}"`), w);
  for (const w of ["Team & Advisors", "Search by Chain ID or user name", "Add Vesting"]) assert.ok(page.includes(w), w);
  for (const w of ["Add New Vesting", "Edit Vesting", "Blockchain", "Select Network", "Wallet Address", "Add Vesting", "Vesting Allocation", "Release Date", "Cliff Date", "End Date", "Add Another Vesting", "Remove", "Cancel"])
    assert.ok(form.includes(w), w);
  for (const w of ["Team User Name", "Write or Select Username", "Already Vested"]) assert.ok(member.includes(w), w);
  for (const w of ["Team Vesting Details", "Total Allocated", "Release Amount", "Expired Vestings", "Edit Vesting", "Release", "New Cliff Date Required", "New Cliff Date", "New Cliff Time", "Confirm Token Release"])
    assert.ok(details.includes(w), w);
  assert.equal(V.BLOCK_STATUS_WORD.claimed, "Claimed");
  assert.equal(V.BLOCK_STATUS_WORD["not-claimed"], "Not Claimed");
  assert.equal(V.BLOCK_STATUS_WORD.due, "Release Tokens");
  assert.match(page, /VESTINGS_PER_PAGE/);
  assert.match(parts, /VESTINGS_PER_PAGE = 14/);
});

test("TEAM-2 built from the panel's parts, DS values only", () => {
  for (const part of ["DataTable", "Pager", "SearchInput", "StateCard", "Skeleton", "usePostToast"]) assert.ok(page.includes(part), part);
  for (const part of ["ModalFrame", "SelectMenu", "TextInput", "Menu"]) assert.ok(form.includes(part), part);
  for (const part of ["ModalFrame", "ConfirmDialog", "ConnectWalletDialog", "Facts"]) assert.ok(details.includes(part), part);
  assert.ok(member.includes("useAnchoredPanel") && member.includes('role="listbox"'), "the member list is an ARIA combobox");
  assert.ok(!/<table\b/.test(all), "no hand-drawn table");
  assert.ok(!/#[0-9a-fA-F]{3,8}\b(?![-\w])/.test(all.replace(/\/\/.*$/gm, "")), "no hex colours");
  assert.ok(!/\bfont-normal\b/.test(all), "font-regular, never font-normal");
  assert.ok(!/(^|[\s"'`])(sm|lg|2xl):/.test(all), "breakpoints md and xl only");
  assert.ok(!/https?:\/\/[^\s"'`]*(scan|explorer)/i.test(all), "no block explorer links");
});

test("TEAM-3 dialogs open from the address so other pages can link to them", () => {
  for (const q of ["vesting", "edit", "add"]) assert.ok(parts.includes(`"${q}"`), q);
  assert.equal((page.match(/hierarchy="primary"|hierarchy=\{hierarchy\}/g) ?? []).length, 1, "one Add Vesting button, brand only in the toolbar");
  assert.equal((details.match(/hierarchy="primary"/g) ?? []).length, 2, "Release (details) and Release (new cliff): one per dialog");
  assert.match(details, /hierarchy="danger"/, "Delete an expired part in the error colour");
});

test("TEAM-4 samples: totals, the next release and the release rules", () => {
  const vs = V.sampleVestingsOf(TODAY);
  assert.ok(vs.length >= 10);
  for (const v of vs) {
    const f = V.vestingFiguresOf(v, NOW);
    assert.ok(f.released <= f.total + f.expired.reduce((n, b) => n + b.allocation, 0), v.id);
    if (f.next) assert.ok(f.next.pct > 0 && f.next.pct <= 100, v.id);
  }
  const due = vs.find((v) => v.blocks.some((b) => V.blockStatusOf(b, NOW) === "due"));
  assert.ok(due, "a sample with a part to release");
  const block = due.blocks.find((b) => V.blockStatusOf(b, NOW) === "due");
  // A linear part whose cliff has passed asks for a new one.
  if (block.kind === "linear") assert.equal(V.needsNewCliff(block, NOW), block.cliffAt <= NOW);
  const minute = Math.floor(NOW / 60000) * 60000;
  const released = V.releasedBlock(due, block.id, minute, NOW + 3 * 86400000);
  const after = released.blocks.find((b) => b.id === block.id);
  assert.equal(V.blockStatusOf(after, NOW), "not-claimed", "released at its minute shows at once");
  assert.equal(after.cliffAt, NOW + 3 * 86400000);
  assert.ok(V.isLocked(after, NOW), "a released part can't change");
  // An expired part leaves the totals and can be deleted.
  const exp = vs.find((v) => V.vestingFiguresOf(v, NOW).expired.length);
  assert.ok(exp, "a sample with an expired part");
  const gone = V.withoutBlock(exp, V.vestingFiguresOf(exp, NOW).expired[0].id);
  assert.equal(V.vestingFiguresOf(gone, NOW).expired.length, V.vestingFiguresOf(exp, NOW).expired.length - 1);
  assert.equal(V.ordinal(1), "1st");
  assert.equal(V.ordinal(3), "3rd");
  assert.equal(V.ordinal(11), "11th");
});

test("TEAM-5 Add New Vesting: who's vested, the wallet, dates in order", () => {
  const rows = V.sampleVestingsOf(TODAY);
  const vested = rows[0].member.id;
  const block = { ...V.emptyBlock("linear"), allocation: "50000", releaseDay: "2027-01-10", releaseTime: "10:00", cliffDay: "2027-02-10", cliffTime: "10:00", endDay: "2027-06-10", endTime: "23:59" };
  const free = V.membersOf(TODAY).find((m) => !rows.some((v) => v.member.id === m.id));
  const d = { ...V.EMPTY_VESTING_DRAFT, memberId: free.id, networkId: "base-sepolia", wallet: `0x${"1".repeat(40)}`, blocks: [block] };
  const ctx = { rows, editing: null, now: NOW, momentOf: T.momentOfFields };
  assert.equal(V.hasVestingProblems(V.vestingProblemsOf(d, ctx)), false);
  assert.ok(V.vestingProblemsOf({ ...d, memberId: vested }, ctx).memberId, "someone already vested");
  assert.ok(V.vestingProblemsOf({ ...d, wallet: "0x12" }, ctx).wallet, "a wallet address is 0x + 40");
  const late = { ...block, endDay: "2027-01-01" };
  assert.ok(V.hasVestingProblems(V.vestingProblemsOf({ ...d, blocks: [late] }, ctx)), "End Date after the release");
  const v = V.vestingOfDraft(d, free, null, NOW, T.momentOfFields);
  assert.equal(v.blocks.length, 1);
  assert.equal(V.vestingFiguresOf(v, NOW).total, 50000);
});

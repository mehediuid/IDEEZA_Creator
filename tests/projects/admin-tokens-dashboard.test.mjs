// Super Admin › Tokens › Analytics (Figma "Token dashboard" 182:88152): the page reads the Tokens records for
// one period, in the panel's own dashboard parts, with every card and its Figma words.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");
const page = src("components/admin/tokens/dashboard/analytics-page.tsx");
const team = src("components/admin/tokens/dashboard/team-card.tsx");
const figures = src("components/admin/tokens/dashboard/use-token-figures.ts");
const route = src("app/(admin)/admin/tokens/page.tsx");
const all = [page, team, figures, route].join("\n");

test("TDASH-1 every Figma card is there, in its words", () => {
  for (const w of [
    "Token Deployed",
    "Total Purchase",
    "Total Investor",
    "Airdrop Points",
    "Total Allocation",
    "Fund Raising Overview",
    "Staking Overview",
    "Overall Airdrop",
    "Fund Raising from Campaign",
    "Events",
    "Today",
    "This Week",
    "This Month",
  ])
    assert.match(page, new RegExp(`["> ]${w.replace(/ /g, "\\s+")}["<\\n]`), w);
  for (const w of ["Team and Advisors", "See All", "Name", "Total Allocated", "Released", "Next Release", "Team and Advisors Details", "Edit Vesting", "Add"])
    assert.ok(team.includes(w), w);
  // The Figma's "Fund Rising" is spelt right.
  assert.doesNotMatch(all, /Fund Rising/);
  assert.match(route, /Token Analytics · IDEEZA Super Admin/);
});

test("TDASH-2 one period for the page, kept in the address, with the Figma's Yearly · Monthly · Weekly", () => {
  assert.match(page, /DashboardHeader/);
  for (const w of ["Yearly", "Monthly", "Weekly"]) assert.match(page, new RegExp(`"${w}"`), w);
  // No card carries its own period menu; the staking card's menu only switches what it counts.
  assert.equal((page.match(/<PeriodPill/g) ?? []).length, 0);
  assert.match(page, /ViewMenu/);
  assert.match(page, /People staking/);
  assert.match(page, /Staking amount/);
});

test("TDASH-3 figures come from the Tokens records, never typed in", () => {
  for (const f of ["tokenCardsOf", "allocationSlicesOf", "fundRaisingOf", "campaignFundsOf", "stakingByBucketOf", "tokenEventsOf", "eventsInOf", "airdropTotalsOf"])
    assert.match(page, new RegExp(`\\b${f}\\(`), f);
  assert.match(figures, /useVestingRows\(/);
  assert.match(team, /vestingFiguresOf\(/);
  // A change is shown only when there is something before to compare with.
  assert.match(page, /comparableOf/);
  assert.match(page, /before > 0/);
});

test("TDASH-4 Team and Advisors: See All, Edit Vesting and Add go to the Team & Advisors page", () => {
  assert.match(team, /adminHref\("tokens\/team-advisors"\)/);
  assert.match(team, /\?edit=\$\{/);
  assert.match(team, /\?add=1/);
  // The table's scroll box is positioned so its hidden words can't push the page sideways.
  assert.match(team, /relative[^"]*overflow-x-auto|overflow-x-auto[^"]*relative/);
});

test("TDASH-5 panel parts and DS values only", () => {
  for (const part of ["Totals", "PartsCard", "BarChart", "BarList", "PillTabs", "ModalFrame"]) assert.match(all, new RegExp(`<${part}\\b`), part);
  assert.doesNotMatch(all, /#[0-9a-fA-F]{3,8}\b(?![\w-])/, "no hex colours");
  assert.doesNotMatch(all, /font-normal/);
  assert.doesNotMatch(all, /\b(sm|lg|2xl):/, "md and xl breakpoints only");
  assert.doesNotMatch(all, /gradient|backdrop-blur|shadow-\[/);
  assert.doesNotMatch(all, /SERIES\[\d\][^\n]*text-/, "words never in a series colour");
});

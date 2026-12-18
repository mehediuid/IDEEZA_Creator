// Super Admin › Investor › Analytics (Figma Super Admin V2 › Investor › Analythics, 2634:60715): the totals
// agree with the Dashboard's, each card's parts add up to its figure, the rounds never run at once, the
// valuation follows the shares investors hold, an ownership is a real part of the company, the sample
// investors never put in more than came in on their day, and the page is drawn with the panel's parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const I = await import("../../.tmp-test/lib/admin/investors-data.js");
const D = await import("../../.tmp-test/lib/admin/dashboard-data.js");
const P = await import("../../.tmp-test/lib/support/page-context.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-17";
const PERIODS = [
  { span: "week" },
  { span: "month" },
  { span: "year" },
  { span: "range", range: { from: "2025-02-10", to: "2026-03-05" } },
  { span: "range", range: { from: "2025-01-01", to: TODAY } },
];
const sum = (xs) => xs.reduce((a, b) => a + b, 0);

test("INV-1 the totals are the Dashboard's, and active and inactive add up to Total Investor", () => {
  for (const today of [TODAY, "2025-06-30", "2026-01-15"]) {
    const t = I.investorTotalsOf(today);
    const tiles = D.tilesOf(today);
    assert.equal(t.raised.value, tiles.funds.value, "Total Raised = Fund Receive");
    assert.equal(t.raised.change, tiles.funds.change);
    assert.equal(t.total, tiles.investors.value, "Total Investor = the Dashboard's");
    assert.equal(t.active + t.inactive, t.total);
    assert.ok(t.inactive > 0 || today < "2025-07-01");
    const joined = D.sumOf("newInvestors", { from: D.LAUNCH, to: today }, today);
    assert.equal(t.average.value, Math.round(t.raised.value / joined), "raised over who joined since launch");
  }
});

test("INV-2 each card's parts add up to its figure, for every period", () => {
  for (const p of PERIODS) {
    const { now } = D.comparedOf(p, TODAY);
    const raised = D.sumOf("fundsReceived", now, TODAY);
    const b = I.investmentBreakdownOf(p, TODAY);
    assert.equal(b.value, raised, "the breakdown is the period's money");
    assert.equal(sum(b.slices.map((s) => s.value)), b.value);
    assert.deepEqual(b.slices.map((s) => s.label), [...I.INVESTOR_TYPES]);
    assert.equal(sum(b.slices.map((s) => s.share)), 100);
    const r = I.roundsCardOf(p, TODAY);
    assert.equal(sum(r.slices.map((s) => s.value)), raised, "the rounds split the same money");
    assert.equal(r.top.value, Math.max(...r.slices.map((s) => s.value)));
    assert.equal(r.slices.length + r.others.length, I.ROUNDS.length, "every round said once");
    const ref = I.referralCardOf(p, TODAY);
    assert.ok(ref.money <= raised, "referrals never bring more than all of it");
    assert.ok(ref.invested <= ref.referred);
    assert.ok(ref.conversion >= 0 && ref.conversion <= 100);
  }
  // Since launch: Pre-seed, Seed and Series A all raised; Series B and the IPO haven't opened.
  const all = I.roundsCardOf(PERIODS[4], TODAY);
  assert.deepEqual(all.slices.map((s) => s.label), ["Pre-seed", "Seed", "Series A"]);
  assert.deepEqual(all.others.map((o) => [o.name, o.state]), [["Series B", "later"], ["IPO", "later"]]);
});

test("INV-3 the rounds follow one another; a day's money goes to the round open that day", () => {
  const dated = I.ROUNDS.filter((r) => r.from);
  for (let i = 1; i < dated.length; i++) {
    assert.ok(dated[i - 1].to && dated[i - 1].to < dated[i].from, "no two rounds at once");
    assert.ok(dated[i].price > dated[i - 1].price, "each round prices a share higher");
  }
  assert.equal(I.roundOn("2025-03-31").name, "Pre-seed");
  assert.equal(I.roundOn("2025-04-01").name, "Seed");
  assert.equal(I.roundOn(TODAY).name, "Series A");
  assert.equal(I.roundOn("2024-12-31"), null);
  assert.equal(I.roundStateOf(I.ROUNDS[0], TODAY), "closed");
  assert.equal(I.roundStateOf(I.ROUNDS[2], TODAY), "open");
  assert.equal(I.roundStateOf(I.ROUNDS[3], TODAY), "later");
});

test("INV-4 Shares valuation: investors' shares at the open round's price, ending at today", () => {
  const day = (d) => I.valuationOn(d, TODAY);
  // Inside a round it only grows; on a new round's first day every share is worth more.
  assert.ok(day("2025-03-30") <= day("2025-03-31"));
  assert.ok(day("2025-04-01") > day("2025-03-31") * 2, "the Seed price lifts the Pre-seed shares");
  assert.equal(day(TODAY), Math.round(I.investorSharesOn(TODAY, TODAY) * I.roundOn(TODAY).price));
  const line = I.valuationLineOf({ span: "year" }, TODAY);
  const known = line.values.filter((v) => v !== null);
  assert.ok(known.length > 0 && known.length <= line.points.length);
  for (let i = 1; i < known.length; i++) assert.ok(known[i] >= known[i - 1], "within Series A it never drops");
  assert.ok(line.values.slice(known.length).every((v) => v === null), "nothing after today");
  // The shares come from the money: every dollar at its round's price.
  const shares = I.ROUNDS.filter((r) => r.from).reduce((a, r) => {
    const to = r.to && r.to < TODAY ? r.to : TODAY;
    return a + D.sumOf("fundsReceived", { from: r.from, to }, TODAY) / r.price;
  }, 0);
  assert.ok(Math.abs(I.investorSharesOn(TODAY, TODAY) - shares) / shares < 0.001);
});

test("INV-5 the sample investors: within their day's money, a real part of the company, newest first", () => {
  const all = I.sampleInvestorsOf(TODAY);
  assert.ok(all.length >= 20);
  assert.ok(all.some((r) => r.name === "Amir Shalev"), "the creator side's own investor (the hackathon judge)");
  const codes = new Set(I.INVESTOR_COUNTRIES.map(([c]) => c));
  for (const r of all) {
    assert.ok(r.joinedOn <= TODAY && r.joinedOn >= D.LAUNCH);
    assert.ok(r.invested <= D.dayValue("fundsReceived", r.joinedOn, TODAY), `${r.name}: no more than came in that day`);
    assert.equal(r.round, I.roundOn(r.joinedOn).name);
    assert.equal(r.shares, Math.round(r.invested / I.roundOn(r.joinedOn).price));
    assert.ok(codes.has(r.country), `${r.name}: a country on the map`);
    if (r.status === "Closed") assert.equal(r.ownership, 0, `${r.name} sold every share`);
    else assert.ok(r.ownership > 0 && r.ownership < 1, "a small part, as one investor of thousands");
  }
  // Every investor's shares together are a part of the company, never more than it.
  assert.ok(I.ownershipOf(I.investorSharesOn(TODAY, TODAY), TODAY) < 100);
  assert.deepEqual(all.map((r) => r.joinedOn), [...all.map((r) => r.joinedOn)].sort().reverse());
  // Recent Join Investor: who joined in the period, up to six, in the order picked.
  const week = I.recentInvestorsOf({ span: "week" }, TODAY);
  const { now } = D.comparedOf({ span: "week" }, TODAY);
  assert.ok(week.every((r) => r.joinedOn >= now.from && r.joinedOn <= now.to));
  assert.equal(I.recentInvestorsOf({ span: "year" }, TODAY).length, 6);
  const big = I.recentInvestorsOf({ span: "year" }, TODAY, "ownership");
  for (let i = 1; i < big.length; i++) assert.ok(big[i - 1].ownership >= big[i].ownership);
  assert.equal(I.ownershipWords(0.0104), "0.010%");
  assert.equal(I.ownershipWords(0.0004), "Under 0.001%");
  assert.equal(I.ownershipWords(2.5), "2.50%");
});

test("INV-6 the map counts everyone Total Investor counts, the Figma's five first", () => {
  const d = I.investorDemographyOf(TODAY);
  assert.equal(d.total, I.investorTotalsOf(TODAY).total);
  assert.equal(sum(d.countries.map((c) => c.value)), d.total);
  assert.deepEqual(d.top.slice(0, 5).map((s) => s.label), ["United States", "Australia", "Bangladesh", "India", "Pakistan"]);
});

test("INV-7 the page: the Figma's parts in its order, drawn with the panel's pieces", () => {
  const page = src("components/admin/investors/analytics-page.tsx");
  // The cards as the page lays them out, in the Figma's order.
  const cards = page.slice(page.indexOf("function Cards("), page.indexOf("// ── Money in the period"));
  const order = ['"Total Raised (USD)"', '"Average Investment"', '"Total Investor"', '"Active Investor"', '"Inactive Investors"', "<ReferralCard", "<BreakdownCard", "<RoundsCard", "<ValuationCard", '"Investor Demography"', "<RecentCard"];
  let at = -1;
  for (const w of order) {
    const i = cards.indexOf(w);
    assert.ok(i > at, `${w} in the Figma's order`);
    at = i;
  }
  for (const t of ["Referral Stats", "Investment Breakdown", "Top Investment Round", "Shares valuation", "Recent Join Investor"]) assert.ok(page.includes(`"${t}"`), t);
  assert.deepEqual([...page.matchAll(/label: "([^"]+)", slug:/g)].map((m) => m[1]), ["Add New Investor", "Send documents", "Add News & updates"], "Quick Start's three");
  assert.match(page, /<DashboardHeader[^>]*actions=\{<QuickStart \/>\}/);
  assert.ok(!/hierarchy="primary"/.test(page), "no main action of its own (Quick Start is a menu)");
  assert.ok(!/<table[^>]*>[\s\S]*<select|#[0-9a-fA-F]{6}\b/.test(page), "the panel's parts, DS colours");
  assert.match(page, /<AreaChart[^>]*money/);
  assert.match(page, /<PartsCard[^>]*money/);
  // The route, its name in a report, and the sidebar's Investor rows.
  assert.ok(existsSync(new URL("../../src/app/(admin)/admin/investor/page.tsx", import.meta.url)));
  assert.equal(P.pageRefFor("/admin/investor").page, "Super Admin › Investor › Analytics");
  const nav = src("components/admin/nav.ts");
  const group = nav.slice(nav.indexOf('label: "Investor"'), nav.indexOf('label: "Finance"'));
  assert.deepEqual([...group.matchAll(/label: "([^"]+)"/g)].map((m) => m[1]), ["Investor", "Analytics", "Contact", "Documents", "News & Update"]);
  assert.match(group, /slug: "investor", icon: Analytics01Icon, built: true, exact: true/);
  assert.equal(P.pageRefFor("/admin/investor/contact").page, "Super Admin › Investor › Contact", "Contact has its own page");
});

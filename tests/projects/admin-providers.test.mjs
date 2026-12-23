// Super Admin › Service Provider › Analytics (Figma Super Admin V2 › Service Provider › Analythics,
// 396:69746): order totals that add up and agree with the Dashboard, IDEEZA's real fee in the cashflow,
// the Dashboard's Manufacturer and Freelancer cards, maps that split the same people, top tables of the
// creator side's own sample people, and the page drawn with the Dashboard's parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const D = await import("../../.tmp-test/lib/admin/dashboard-data.js");
const S = await import("../../.tmp-test/lib/admin/providers-data.js");
const I = await import("../../.tmp-test/lib/admin/income.js");
const PW = await import("../../.tmp-test/lib/admin/provider-work.js");
const W = await import("../../.tmp-test/lib/admin/world-dots.js");
const F = await import("../../.tmp-test/lib/freelance/people.js");
const M = await import("../../.tmp-test/lib/manufacturing/manufacturers.js");
const P = await import("../../.tmp-test/lib/support/page-context.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-23";
const PERIODS = [{ span: "week" }, { span: "month" }, { span: "year" }, { span: "range", range: { from: "2026-11-02", to: "2026-11-20" } }];

test("PROV-1 the order totals add up, and the Dashboard's tiles read the same orders", () => {
  const t = S.providerTotalsOf(TODAY);
  assert.equal(t.total, t.pending + t.inProgress + t.complete + t.rejected, "the four are the total");
  assert.ok([t.pending, t.inProgress, t.complete, t.rejected].every((v) => v > 0));
  assert.ok(t.complete > t.rejected && t.rejected > t.inProgress);
  const tiles = D.tilesOf(TODAY);
  assert.equal(tiles.orders, t.total, "Total Orders");
  assert.equal(tiles.activeOrders, t.inProgress, "the Dashboard's Active Orders are the ones in progress");
  assert.equal(tiles.finishedOrders, t.complete, "Total Finished Orders are the complete ones");
  // The same on any day: a day later never has fewer orders.
  assert.ok(S.providerTotalsOf("2026-12-24").total >= t.total);
});

test("PROV-2 the cashflow: what providers were paid, and IDEEZA's 10% on freelance work only", () => {
  for (const p of PERIODS) {
    const c = S.providerCashflowOf(p, TODAY);
    assert.deepEqual(c.buckets.map((b) => b.label), D.bucketsOf(p, TODAY).map((b) => b.label));
    c.buckets.forEach((_, i) => {
      assert.equal(c.earning[i], c.freelance[i] + c.manufacturing[i], "earning = freelancers + manufacturers");
      // The fee is 10% of the freelance work (less what was refunded), nothing on manufacturing: Income
      // Sources › Service Providers' fees.
      assert.ok(c.fees[i] <= c.freelance[i] / 10 + 0.001 && c.fees[i] >= c.freelance[i] / 10 - c.freelance[i] * 0.03 - 1, "about 10% of the freelance work");
      assert.equal(Math.round(c.fees[i] * 100), I.sumsIn("providers", c.buckets[i].range, TODAY).earning, "Income Sources' fees");
    });
    assert.ok(c.earning.some((v) => v > 0), JSON.stringify(p));
  }
  // Nothing after today.
  const year = S.providerCashflowOf({ span: "year" }, TODAY);
  assert.equal(year.earning[year.earning.length - 1] > 0, true, "December so far");
  assert.equal(S.providerCashflowOf({ span: "week" }, "2026-12-14").earning.slice(1).every((v) => v === 0), true, "the days after Monday are empty");
});

test("PROV-3 the Manufacturer and Freelancer cards, and maps that split the same people", () => {
  for (const kind of ["manufacturer", "freelancer"]) {
    for (const p of PERIODS) {
      const c = D.peopleCard(kind, p, TODAY);
      assert.deepEqual(c.slices.map((s) => s.label), ["New", "Recurring", "Inactive"], "the Figma's words");
      assert.equal(c.slices.reduce((a, s) => a + s.value, 0), c.value, "the parts are the whole");
      assert.equal(c.slices.reduce((a, s) => a + s.share, 0), 100);
    }
    const map = S.providerDemographyOf(kind, TODAY);
    assert.equal(map.total, D.peopleCard(kind, { span: "year" }, TODAY).value, "the map counts the card's people");
    assert.equal(map.countries.reduce((a, c) => a + c.value, 0), map.total, "the countries add up");
    assert.equal(map.top.length, 6, "the first five, then the rest");
    assert.equal(map.top.reduce((a, s) => a + s.value, 0), map.total);
    const onMap = new Set(W.WORLD_DOTS.flatMap((row) => row.match(/../g)));
    for (const c of map.countries) assert.ok(onMap.has(c.code), `${c.code} has dots`);
  }
  // The sample people's own countries are on their maps.
  const fCodes = new Set(S.FREELANCER_COUNTRIES.map(([code]) => code));
  for (const f of F.FREELANCERS) assert.ok(fCodes.has(f.location.split(", ").pop()), `${f.name}'s country`);
  const mCodes = new Set(S.MANUFACTURER_COUNTRIES.map(([code]) => code));
  for (const m of M.MANUFACTURERS) assert.ok(mCodes.has(m.country), `${m.name}'s country`);
  // The two maps differ: the Figma drew one legend twice.
  const top = (kind) => S.providerDemographyOf(kind, TODAY).top.slice(0, 5).map((s) => s.label).join();
  assert.notEqual(top("manufacturer"), top("freelancer"));
});

test("PROV-4 the top tables: the creator side's own people, never more than all of their kind", () => {
  for (const p of PERIODS) {
    const { now } = D.comparedOf(p, TODAY);
    for (const kind of ["manufacturer", "freelancer"]) {
      const rows = S.topProvidersOf(kind, p, TODAY);
      assert.ok(rows.length > 0 && rows.length <= 5);
      for (let i = 1; i < rows.length; i++) assert.ok(rows[i - 1].earning >= rows[i].earning, "most earned first");
      const earned = D.sumOf(kind === "freelancer" ? "freelanceEarning" : "mfgEarning", now, TODAY);
      assert.ok(rows.reduce((a, r) => a + r.earning, 0) <= earned, "the five earned no more than everyone");
      const done = D.orderStatesIn(now, TODAY).total;
      assert.ok(rows.reduce((a, r) => a + r.completed, 0) <= done, "and finished no more orders than everyone");
      for (const r of rows) {
        if (kind === "freelancer") {
          const f = PW.SAMPLE_FREELANCERS.find((x) => x.id === r.id);
          assert.ok(f, r.name);
          assert.equal(r.rating, F.FREELANCERS.find((x) => x.id === r.id)?.rating ?? r.rating);
          assert.equal(r.caption, f.role, "a freelancer's role under the name");
        } else {
          const m = M.MANUFACTURERS.find((x) => x.id === r.id);
          if (r.id === "sp-nordic-proto") continue; // suspended: creators can't find it, its account is still here
          assert.ok(m, r.name);
          assert.equal(r.rating, m.rating);
          assert.equal(r.caption, M.placeOf(m), "a manufacturer's city under the name");
        }
      }
      assert.deepEqual(S.topProvidersOf(kind, p, TODAY), rows, "the same on every visit");
    }
  }
});

test("PROV-5 the page: every Figma part, drawn as User Analytics is, in the sidebar's Service Provider rows", () => {
  const page = src("components/admin/providers/analytics-page.tsx");
  for (const words of [
    "Total Orders",
    "Pending Orders",
    "In Progress Orders",
    "Complete Orders",
    "Rejected Orders",
    "Service Provider Cashflow",
    "Service provider earning",
    "IDEEZA fees",
    "Demography",
    "Top ${TITLE[kind]}",
    "Rating",
    "Earning",
    "See all service providers",
  ]) {
    assert.ok(page.includes(words), words);
  }
  assert.match(page, /export const PROVIDERS_TITLE = "Service Provider Analytics"/);
  // One period for the page: the shared header, no menu on a card.
  assert.match(page, /<DashboardHeader title=\{PROVIDERS_TITLE\}/);
  assert.ok(!/<PeriodPill |<ViewMenu |SpanMenu/.test(page), "no period control on a card");
  // The Dashboard's parts, the kit's rating; no pies, rings or colours of its own.
  for (const part of ["<Totals", "<PartsCard", "<DemographyCard", "<BarChart", "<Rating f={r} compact />", "peopleCard(kind"]) assert.ok(page.includes(part), part);
  assert.ok(!/Donut|PieChart|<Pie|#[0-9a-f]{3,6}\b/.test(page), "no pies or colours of its own");
  // The map names who it counts.
  const map = src("components/admin/dashboard/dot-map.tsx");
  assert.match(map, /each country with \$\{unit\}/, "the map names who it counts");
  assert.ok(!/No users|of all users|Fewest users/.test(map), "no hard-coded users in the map's words");
  assert.match(src("components/admin/dashboard/demography.tsx"), /<DotMap title=\{title\} unit=\{unit\}/);
  // The route, its name in a report, and the sidebar.
  assert.ok(existsSync(new URL("../../src/app/(admin)/admin/service-provider/page.tsx", import.meta.url)));
  assert.equal(P.pageRefFor("/admin/service-provider").page, "Super Admin › Service Provider › Analytics");
  assert.equal(P.pageRefFor("/admin/service-provider/disputes").page, "Super Admin › Service Provider › Dispute List");
  const nav = src("components/admin/nav.ts");
  const group = nav.slice(nav.indexOf('label: "Service Provider"'), nav.indexOf('label: "Investor"'));
  assert.deepEqual([...group.matchAll(/label: "([^"]+)"/g)].map((m) => m[1]), ["Service Provider", "Analytics", "Service Providers", "Documents", "Capabilities", "Dispute List"]);
  assert.match(group, /slug: "service-provider", icon: Analytics01Icon, built: true, exact: true/);
  assert.equal(nav.match(/label: "Dashboard"/g)?.length, 1, "still one row named Dashboard");
});

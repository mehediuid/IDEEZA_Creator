// The Super Admin Dashboard (Figma Super Admin V2 › Super Admin Dashboard): sample figures that hold
// together (a year is the sum of its months, nothing after today), a period's days and buckets, a
// linear axis, shares that add up to 100, money grouped by thousands, and the page built from the
// DS with every Figma card in place.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const D = await import("../../.tmp-test/lib/admin/dashboard-data.js");
const PR = await import("../../.tmp-test/lib/admin/payroll.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-13";

test("ADMIN-1 a figure is the sum of its days: a year's months add up, and nothing counts after today", () => {
  const year = D.bucketsOf({ span: "year" }, TODAY);
  assert.equal(year.length, 12);
  assert.deepEqual(year.map((b) => b.label).slice(0, 3), ["Jan", "Feb", "Mar"]);
  const months = D.valuesOf("newUsers", year, TODAY);
  const whole = D.sumOf("newUsers", { from: "2026-01-01", to: "2026-12-31" }, TODAY);
  assert.ok(Math.abs(months.reduce((a, b) => a + b, 0) - whole) <= 12, "rounding per month only");
  assert.equal(D.sumOf("newUsers", { from: "2026-12-14", to: "2026-12-31" }, TODAY), 0, "nobody after today");
  assert.equal(D.sumOf("newUsers", { from: "2024-01-01", to: "2024-12-31" }, TODAY), 0, "none before launch");
  assert.equal(D.dayValue("newUsers", "2026-03-04", TODAY), D.dayValue("newUsers", "2026-03-04", TODAY), "the same every visit");
});

test("ADMIN-2 a period's days and its buckets: a week by day (Monday first), a month by week, a range by its length", () => {
  assert.deepEqual(D.rangeOf({ span: "week" }, TODAY), { from: "2026-12-07", to: "2026-12-13" });
  assert.deepEqual(D.rangeOf({ span: "month" }, TODAY), { from: "2026-12-01", to: "2026-12-31" });
  // What a card counts for the one period, and the days its change is against.
  assert.deepEqual(D.comparedOf({ span: "week" }, TODAY), {
    now: { from: "2026-12-07", to: "2026-12-13" },
    before: { from: "2026-11-30", to: "2026-12-06" },
    against: "the same days last week",
  });
  assert.deepEqual(D.comparedOf({ span: "month" }, TODAY), {
    now: { from: "2026-12-01", to: "2026-12-13" },
    before: { from: "2026-11-01", to: "2026-11-13" },
    against: "the same days last month",
  });
  assert.deepEqual(D.comparedOf({ span: "year" }, TODAY), {
    now: { from: "2026-01-01", to: "2026-12-13" },
    before: { from: "2025-01-01", to: "2025-12-13" },
    against: "the same days last year",
  });
  assert.deepEqual(D.comparedOf({ span: "month" }, "2026-03-31").before, { from: "2026-02-01", to: "2026-02-28" }, "a short month ends at its own end");
  assert.deepEqual(D.comparedOf({ span: "range", range: { from: "2026-03-12", to: "2026-03-27" } }, TODAY), {
    now: { from: "2026-03-12", to: "2026-03-27" },
    before: { from: "2026-02-24", to: "2026-03-11" },
    against: "the 16 days before",
  });
  assert.equal(D.comparedOf({ span: "range", range: { from: "2026-12-10", to: "2026-12-31" } }, TODAY).now.to, TODAY, "a range is counted up to today");
  assert.equal(D.comparedOf({ span: "range", range: { from: "2026-12-13", to: "2026-12-13" } }, TODAY).against, "the day before");
  assert.deepEqual(D.bucketsOf({ span: "week" }, TODAY).map((b) => b.label), ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
  const month = D.bucketsOf({ span: "month" }, TODAY);
  assert.equal(month.length, 5);
  assert.equal(month[0].label, "Dec 1–7");
  assert.deepEqual(month[4].range, { from: "2026-12-29", to: "2026-12-31" });
  const range = (from, to) => D.bucketsOf({ span: "range", range: { from, to } }, TODAY);
  assert.equal(range("2026-03-12", "2026-03-20").length, 9, "nine days");
  assert.equal(range("2026-03-01", "2026-04-30").length, 9, "about nine weeks");
  assert.equal(range("2025-11-01", "2026-02-28").length, 4, "four months");
  assert.equal(range("2025-11-01", "2026-02-28")[0].label, "Nov 25");
  assert.equal(D.pointsOf({ span: "year" }, TODAY).length, 53, "a year's line by week");
  assert.equal(D.pointsOf({ span: "month" }, TODAY).length, 31, "a month's line by day");
});

test("ADMIN-3 the date pill's words, as the Figma writes them", () => {
  assert.equal(D.rangeWords({ from: "2026-03-12", to: "2026-03-27" }), "March 12 – March 27, 2026");
  assert.equal(D.rangeWords({ from: "2025-12-20", to: "2026-01-05" }), "December 20, 2025 – January 5, 2026");
  assert.equal(D.rangeWords({ from: "2026-12-13", to: "2026-12-13" }), "December 13, 2026");
});

test("ADMIN-4 numbers: a linear axis from 0 in round steps, money grouped by thousands, shares that add up to 100", () => {
  assert.deepEqual(D.axisOf(372000), { top: 400000, ticks: [0, 100000, 200000, 300000, 400000] });
  assert.deepEqual(D.axisOf(9), { top: 10, ticks: [0, 2.5, 5, 7.5, 10] });
  assert.deepEqual(D.axisOf(0).ticks, [0, 1, 2, 3, 4]);
  assert.deepEqual([0, 9500, 100000, 2500000].map((n) => D.tickWords(n)), ["0", "9,500", "100K", "2.5M"]);
  assert.equal(D.tickWords(200000, true), "$200K");
  assert.equal(D.moneyWords(1293562), "$1,293,562");
  assert.equal(D.shortWords(23251000), "23.3M");
  for (const v of [[1, 1, 1], [40, 40, 40], [75, 5, 20, 5], [3, 0, 0]]) assert.equal(D.sharesOf(v).reduce((a, b) => a + b, 0), 100, v.join());
  assert.equal(D.changeOf(116, 100), 16);
  assert.equal(D.changeOf(5, 0), 0);
});

test("ADMIN-5 the cards: the period's figures, shares that add up, one employee count", () => {
  for (const kind of ["user", "freelancer", "manufacturer"]) {
    for (const span of ["week", "month", "year"]) {
      const c = D.peopleCard(kind, { span }, TODAY);
      assert.equal(c.slices.reduce((a, s) => a + s.share, 0), 100, `${kind} ${span}`);
      assert.ok(c.value > 0 && c.slices.every((s) => s.value >= 0));
    }
  }
  const staff = PR.staffOf(TODAY);
  for (const kind of ["technician", "employee", "tasks", "reports"]) {
    assert.equal(D.teamCard(kind, { span: "month" }, TODAY, staff.employees).slices.reduce((a, s) => a + s.share, 0), 100, kind);
  }
  // IDEEZA's team is Payroll's staff: the tile, the Total Employees card and Employee Activity read one count.
  assert.equal(PR.employeesCard(TODAY).value, staff.employees, "Total Employees = Total Employee");
  assert.equal(D.teamCard("employee", { span: "month" }, TODAY, staff.employees).value, staff.employees);
  const p = D.projectsCard({ span: "month" }, TODAY);
  // A card's figure is the sum of the period's days so far.
  const days = D.comparedOf({ span: "month" }, TODAY).now;
  assert.equal(p.value, ["projOngoing", "projPending", "projSuccess", "projCancel"].reduce((a, k) => a + D.sumOf(k, days, TODAY), 0));
  assert.deepEqual(p.bars.map((b) => b.label), ["On Going", "Pending", "Success", "Cancel"]);
  assert.equal(p.value, p.bars.reduce((a, b) => a + b.value, 0));
  const t = D.tilesOf(TODAY);
  assert.ok(t.orders > t.finishedOrders && t.finishedOrders > t.activeOrders);
});

test("ADMIN-6 the page: every Figma card, on the DS, behind its own route group, open without a creator sign-in", () => {
  const page = src("components/admin/dashboard/dashboard-page.tsx") + src("components/admin/dashboard/parts.tsx");
  for (const title of [
    "Total Revenue",
    "Total Orders",
    "Active Orders",
    "Total Finished Orders",
    "Total Projects Created",
    '"User"',
    '"Freelancer"',
    '"Manufacturer"',
    "Total Employees",
    "Web Application Activity",
    "NFT Product Sales",
    "Service Provider Dynamics",
    "$IDZ Token Dynamics",
    "Cashflow",
    "Total Fraud Cases",
    "Total App Download",
    "Total Active App User",
    "Total AR Video Generated",
    "Total Reels Views",
    "Mobile Application Activity",
    "Total Team",
    "Total Employee",
    "Total Super Technician",
    "Total Technician",
    "Technician Activity",
    "Employee Activity",
    "Task Completion Rate",
    "Report Activities",
    "Total Investor",
    "Fund Receive",
    "Total NFT asset",
    "Total user",
  ]) assert.ok(page.includes(title), title);
  assert.ok(page.includes(">Sample figures<"), "the sample figures say so");
  const charts = src("components/admin/dashboard/charts.tsx");
  assert.ok(!/#[0-9a-f]{3,6}\b/i.test(charts + page), "no colour of its own");
  assert.ok(charts.includes('className="sr-only"'), "a table of every value for screen readers");
  const nav = src("components/admin/nav.ts");
  for (const row of ["Dashboard", "Users", "Service Provider", "Investor", "Finance", "NFT Marketplace", "Purchase History", "Blockchain Network", "Collections", "Products", "Tokens", "Members Manage", "Messages", "Notification", "Email", "Career", "Avatars", "Success Story", "FAQ", "Legal", "Blog", "Feedback"]) {
    assert.ok(nav.includes(`"${row}"`), row);
  }
  // The Figma's "For you" rows were left out (owner 2026-12-13); Tutorial came back under its label once
  // its page was built (2026-12-22), then Authority Content the same day; Tour Guide stays out.
  assert.ok(!nav.includes('label: "Tour Guide"'), "Tour Guide");
  assert.ok(nav.includes('label: "Tutorial", slug: "tutorial"') && nav.includes('"For you"'), "Tutorial under For you");
  assert.ok(nav.includes('label: "Authority Content", slug: "authority-content"'), "Authority Content under For you");
  const shell = src("components/dashboard/app-shell.tsx");
  assert.ok(!shell.includes('"(admin)"'), "the Creator panel's sidebar never wraps the admin panel");
});

test("ADMIN-7 the requirement from the Figma, the design in the Creator panel's style: no top bar, the same collapse", () => {
  const sidebar = src("components/admin/admin-sidebar.tsx");
  const frame = src("components/admin/admin-shell.tsx");
  assert.ok(!/<header[\s>]/.test(frame + sidebar), "no top bar: the Figma's top-bar controls sit in the sidebar's footer");
  assert.ok(sidebar.includes("useAdaptiveSidebar"), "the Creator panel's collapsed choice, painted before hydration");
  for (const label of ["Collapse sidebar", "Expand sidebar", "Connect Wallet", "Super Admin", "Notifications"]) {
    assert.ok(sidebar.includes(label), label);
  }
  assert.ok(sidebar.includes("h-[32px]") && sidebar.includes("border-[var(--color-button-secondary-border)]"), "the Creator panel's rows and footer buttons");
  assert.ok(!src("components/dashboard/sidebar.tsx").includes("const collapsedListeners"), "one collapsed choice, shared");
});

test("ADMIN-8 the Dashboard drawn in the panel's style (owner 2026-12-13: the Figma's content, our design, the bars redone)", () => {
  const page = src("components/admin/dashboard/dashboard-page.tsx") + src("components/admin/dashboard/parts.tsx");
  const charts = src("components/admin/dashboard/charts.tsx");
  const period = src("components/admin/dashboard/period.tsx");
  // The panel's page frame and header, the Earn cards' frame.
  assert.match(page, /<Page>/);
  assert.match(page, /<DashboardHeader title="Dashboard"/);
  assert.match(page, /<PageHeader\s+title=\{title\}/);
  assert.match(page, /rounded-2xl border border-solid border-border bg-bg-surface p-8 \[@container\(min-width:640px\)\]:p-12/);
  // Totals: the panel's own StatCards (Freelance's counted boxes), never a look of the admin's own
  // (owner 2026-12-13: the hairline-split card came from nowhere in the system).
  assert.match(page, /import \{ StatCards \} from "@\/components\/freelance\/kit"/);
  assert.match(page, /<StatCards/);
  assert.ok(!/gap-px bg-border-subtle/.test(page), "no totals card split by hairlines");
  assert.ok(!/function Tile\(/.test(page), "no box per total");
  // Charts: no pale track behind every bar, no ring, no status colour as a series, one fixed series order.
  assert.ok(!/trackOf|Donut|ringColorOf/.test(charts + page), "no tracks, no rings");
  assert.ok(!/--color-bg-(?:success|warning|error)/.test(charts + page), "status colours are not series colours");
  assert.match(charts, /export const SERIES = \["var\(--color-bg-brand\)", "var\(--color-teal-600\)", "var\(--color-blue-500\)", "var\(--color-orange-600\)", "var\(--color-violet-300\)"\]/);
  assert.match(charts, /export function ShareBar\(/);
  assert.match(charts, /export function BarList\(/);
  assert.match(charts, /border-border-subtle/, "hairline gridlines");
  // A row of chart cards ends on one line: each plot fills what its card has left.
  assert.match(charts, /flex flex-1 gap-4 pt-4" style=\{\{ minHeight: height \+ 8 \}\}/);
});

test("ADMIN-9 one period for the whole Dashboard (owner 2026-12-13: a central place, not a control on every card)", () => {
  // The Cashflow card is shared with Finance Analytics, in its own file.
  const page = src("components/admin/dashboard/dashboard-page.tsx") + src("components/admin/dashboard/parts.tsx") + src("components/admin/dashboard/cashflow.tsx");
  const period = src("components/admin/dashboard/period.tsx");
  // One date pill, in the page header, which stays at the top from 768 px.
  assert.equal(page.match(/<PeriodPill /g)?.length, 1, "one period control on the page");
  assert.ok(!/SpanMenu|usePeriod\(\)/.test(page + period), "no period control per card");
  assert.match(page, /md:sticky md:top-0 md:z-sticky/);
  assert.match(page, /<Badge tone="neutral">Sample figures<\/Badge>/);
  // The period lives in the address, so a link opens on the same days.
  assert.match(period, /export function usePeriodInAddress\(/);
  assert.match(period, /window\.history\.replaceState/);
  // Every card that counts days reads it; what it doesn't change says so.
  for (const card of ["PeopleCard", "ProjectsCard", "TeamCard", "BarsCard", "CashflowCard", "ActivityCard"]) {
    assert.match(page, new RegExp(`function ${card}\\([^)]*period`), `${card} reads the period`);
  }
  assert.match(page, /const SINCE_LAUNCH = "Since launch"/);
  assert.match(page, /note: "Today"/);
  assert.match(page, /Compared with \$\{against\}/);
});

// ── Users › User Analytics (Figma Super Admin V2 › Analythics, 1156:8017; plan NxyiZJcoXoMRKN6VARo86P) ──

const U = await import("../../.tmp-test/lib/admin/users-data.js");
const M = await import("../../.tmp-test/lib/admin/user-management.js");
const W = await import("../../.tmp-test/lib/admin/world-dots.js");
const sumOf = (xs) => xs.reduce((a, x) => a + x.value, 0);

test("ADMIN-10 Users › User Analytics's figures add up and agree with the Dashboard", () => {
  for (const span of ["week", "month", "year"]) {
    const p = { span };
    // User Overview (D2): everyone in one group, the same people the Dashboard's User card splits.
    const u = U.userOverview(p, TODAY);
    assert.deepEqual(u.slices.map((s) => s.label), ["New", "Recurring", "Inactive"]);
    assert.equal(sumOf(u.slices), u.total, "every user in one group");
    assert.equal(u.value, u.slices[0].value + u.slices[1].value, "Active = New + Recurring");
    assert.equal(u.total, D.peopleCard("user", p, TODAY).value, "the Dashboard's User card counts the same people");
    assert.equal(u.slices.reduce((a, s) => a + s.share, 0), 100);
    // Order Overview (D4): parts add up to the figure; Active is the Dashboard's Active + Pending.
    const o = U.orderOverview(p, TODAY);
    const days = D.comparedOf(p, TODAY).now;
    assert.deepEqual(o.slices.map((s) => s.label), ["Active", "Finished", "Rejected"]);
    assert.equal(sumOf(o.slices), o.value);
    const states = D.orderStatesIn(days, TODAY);
    assert.equal(o.slices[0].value, states.pending + states.inProgress);
    assert.equal(o.slices[1].value, states.complete);
  }
  // Subscription Overview (D3): IDEEZA's own plans, everyone today.
  const s = U.subscriptionOverview(TODAY);
  assert.deepEqual(s.slices.map((x) => x.label), ["Free", "Tinkerer", "Builder", "Disruptor"]);
  assert.equal(sumOf(s.slices), s.value);
  assert.equal(s.value, D.tilesOf(TODAY).users.value, "Total users is the Dashboard's Total user");
  // The totals.
  const t = U.userTotalsOf(TODAY);
  assert.equal(t.users.value, D.tilesOf(TODAY).users.value);
  assert.equal(t.reports, D.sumOf("reports", { from: D.LAUNCH, to: TODAY }, TODAY), "the reports Report Activities counts");
  assert.ok(t.waitlist > 0);
  // User Demography (D7): every user in one country; the Figma's five first, in its order.
  const g = U.demographyOf(TODAY);
  assert.equal(sumOf(g.countries), g.total);
  assert.equal(g.total, t.users.value);
  assert.deepEqual(g.top.map((x) => x.label), ["United States", "Australia", "Bangladesh", "India", "Pakistan", "Other countries"]);
  assert.equal(sumOf(g.top), g.total);
  // Top Active User (D9): up to five, most products first, then blog posts.
  for (const span of ["week", "month", "year"]) {
    const top = M.topActiveUsers({ span }, TODAY);
    assert.ok(top.length > 0 && top.length <= 5);
    for (let i = 1; i < top.length; i++) {
      const a = top[i - 1];
      const b = top[i];
      assert.ok(a.products > b.products || (a.products === b.products && a.blogPosts >= b.blogPosts), "ranked");
    }
    for (const r of top) assert.ok(["Free", "Tinkerer", "Builder", "Disruptor"].includes(r.plan) && r.name && r.initials);
  }
  assert.deepEqual(U.apportion(10, [1, 1, 1]), [4, 3, 3]);
});

test("ADMIN-11 the dot map: a whole grid, every sample country on it and named", () => {
  assert.equal(W.WORLD_DOTS.length, W.DOT_ROWS);
  for (const row of W.WORLD_DOTS) assert.equal(row.length, W.DOT_COLS * 2);
  const onMap = new Set(W.WORLD_DOTS.flatMap((row) => row.match(/../g)));
  for (const [code] of U.COUNTRIES) {
    assert.ok(onMap.has(code), `${code} has a dot`);
    assert.ok(W.WORLD_NAMES[code], `${code} has a name`);
  }
  for (const code of onMap) if (code !== "--") assert.ok(W.WORLD_NAMES[code], `${code} has a name`);
});

test("ADMIN-12 Users › User Analytics: every Figma part, drawn as the Dashboard is", () => {
  const page = src("components/admin/users/users-page.tsx");
  const map = src("components/admin/dashboard/dot-map.tsx") + src("components/admin/dashboard/demography.tsx");
  for (const title of ['"User Analytics"', "Total users", "On the waitlist", "Success stories", "Reports", "Blog posts", "User Overview", "Order Overview", "Subscription Overview", "Users Cashflow", "User Demography", "Top Active User", "Products created", "Plan", "See all users"]) {
    assert.ok(page.includes(title), title);
  }
  // One period for the page (D1): the shared header, no menu on a card.
  assert.match(page, /<DashboardHeader title="User Analytics"/);
  assert.ok(!/<PeriodPill |<ViewMenu |SpanMenu/.test(page), "no period control on a card");
  // The Dashboard's parts: totals strip, a whole as one bar in parts, no pies or tracks, no colour of its own.
  assert.match(page, /<Totals/);
  assert.match(page, /<PartsCard/);
  assert.ok(!/Donut|PieChart|<Pie|ringColorOf|trackOf|#[0-9a-f]{3,6}\b/.test(page + map), "no pies, rings, tracks or colours of its own");
  assert.match(map, /var\(--opacity-disabled\)/, "one hue in DS steps");
  assert.match(map, /tabIndex=\{0\}/, "the map reads from the keyboard");
  // The sidebar: Users holds the Figma's pages (Plan & Pricing's AI Credits after it), Users › User Analytics built and lit on its own address.
  const nav = src("components/admin/nav.ts");
  const users = nav.slice(nav.indexOf('label: "Users"'), nav.indexOf('label: "Service Provider"'));
  const labels = [...users.matchAll(/label: "([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(labels, ["Users", "User Analytics", "User Management", "Orders", "Projects & Products", "Plan & Pricing", "AI Credits", "Waitlist", "Reports"]);
  assert.match(users, /slug: "users", icon: Analytics01Icon, built: true, exact: true/);
  assert.match(src("components/admin/admin-sidebar.tsx"), /item\.exact \? pathname === adminHref\(item\.slug\)/);
  // One Dashboard in the panel (owner 2026-12-13): the Users page is named User Analytics, not Dashboard.
  assert.equal(nav.match(/label: "Dashboard"/g)?.length, 1, "one row named Dashboard");
  // D10: the Dashboard's User card opens it, keeping the period.
  assert.match(src("components/admin/dashboard/dashboard-page.tsx"), /adminHref\("users"\)\}\$\{periodSearch\(period\)\}/);
});

test("ADMIN-13 a report names Users › User Analytics", async () => {
  const P = await import("../../.tmp-test/lib/support/page-context.js");
  assert.equal(P.pageRefFor("/admin/users").page, "Super Admin › Users › User Analytics");
  assert.equal(P.pageRefFor("/admin/users").route, "/admin/users");
  assert.equal(P.pageRefFor("/admin/users/waitlist").page, "Super Admin › Waitlist");
});

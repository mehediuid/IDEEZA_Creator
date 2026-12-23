// The Super Admin's Dashboard, Users and Service Provider pages say one thing about one fact (the data
// check of 23 Dec 2026, letter A): each test reads two places that used to disagree.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const lib = (n) => import(`../../.tmp-test/lib/${n}.js`);
const D = await lib("admin/dashboard-data");
const UD = await lib("admin/users-data");
const M = await lib("admin/user-management");
const P = await lib("admin/projects");
const O = await lib("admin/orders");
const R = await lib("admin/reports");
const DIS = await lib("admin/disputes");
const DOC = await lib("admin/documents");
const CAP = await lib("admin/capabilities");
const SP = await lib("admin/service-providers");
const PD = await lib("admin/providers-data");
const W = await lib("admin/provider-work");
const I = await lib("admin/income");
const PY = await lib("admin/payers");
const F = await lib("freelance/people");
const { SAMPLE_ANCHOR } = await lib("admin/sample-day");
const { sampleWords } = await lib("admin/words");
const { addDays, dayKey } = await lib("blog/date-range");

const TODAY = SAMPLE_ANCHOR;
const ALL = { from: D.LAUNCH, to: TODAY };
const total = (xs) => xs.reduce((a, x) => a + x, 0);
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

test("DATA-A1 an order stands in one place: tiles, Order Overview and Service Provider Dynamics", () => {
  const all = UD.orderOverview({ span: "range", range: ALL }, TODAY);
  const s = D.orderStatesOf(TODAY);
  assert.deepEqual(all.slices.map((x) => x.value), [s.pending + s.inProgress, s.complete, s.rejected]);
  assert.equal(D.tilesOf(TODAY).finishedOrders, s.complete);
  assert.equal(D.orderStatesIn({ from: "2026-01-01", to: "2026-06-30" }, TODAY).inProgress, 0, "an old order isn't still being made");
  assert.match(src("components/admin/dashboard/dashboard-page.tsx"), /\["Rejected Order", \(r, today\) => orderStatesIn/);
});

test("DATA-A3 a provider's work is one set: details, histories and Service Provider Analytics", () => {
  const earned = (p, id) => PD.topProvidersOf("freelancer", p, TODAY, SP.EMPTY_PROVIDERS, 50).find((x) => x.id === id)?.earning ?? 0;
  const month = { span: "range", range: { from: "2026-12-01", to: TODAY } };
  const launch = { span: "range", range: ALL };
  W.SAMPLE_FREELANCERS.forEach((f, n) => {
    const life = W.lifetimeOf(f.id, TODAY);
    const history = I.providerHistoryOf(n, TODAY, TODAY, 5000);
    const work = W.workIn(f.id, ALL);
    assert.equal(total(history.map((x) => x.amount)), work.earned * 100, `${f.name}: Income Sources' history`);
    assert.equal(history.length, work.completed);
    assert.ok(work.earned <= life.earned && work.completed <= life.completed, `${f.name}: since launch is never above lifetime`);
    assert.ok(earned(month, f.id) <= earned({ span: "year" }, f.id) && earned({ span: "year" }, f.id) <= earned(launch, f.id), "a longer period never shows less");
  });
  const rows = SP.providersOf(SP.EMPTY_PROVIDERS, TODAY);
  for (const p of rows.filter((x) => x.kind === "manufacturer" && x.status !== "pending"))
    assert.deepEqual(W.workIn(p.id, ALL), { completed: p.completed, earned: p.earned }, `${p.name} joined after launch: all of it is since launch`);
});

test("DATA-A4 products and projects: User Management counts what Projects & Products lists", () => {
  const projects = P.projectsOf(P.EMPTY_PROJECTS, TODAY);
  for (const u of M.usersOf(M.EMPTY_STORE, TODAY).filter((x) => /^c\d$/.test(x.id))) {
    const theirs = projects.filter((p) => p.creator.userId === u.id);
    assert.equal(u.projects, theirs.length, u.name);
    assert.equal(u.products, total(theirs.map((p) => p.products.length)), u.name);
    assert.ok(u.projects <= { Free: 3, Tinkerer: 5, Builder: 20, Disruptor: 50 }[u.plan], `${u.name}'s plan has room for them`);
  }
});

test("DATA-A5 Top Active User ranks User Management's own accounts by the same counts", () => {
  const users = M.usersOf(M.EMPTY_STORE, TODAY);
  const top = M.topActiveUsers({ span: "range", range: ALL }, TODAY);
  const most = Math.max(...users.filter((u) => u.status !== "removed").map((u) => u.products));
  assert.equal(top[0].products, most);
  for (const t of top) {
    const u = users.find((x) => x.id === t.id);
    assert.deepEqual([t.products, t.blogPosts, t.plan], [u.products, u.blogPosts, u.plan]);
  }
  const store = { v: 1, invites: [], changes: { [top[0].id]: { status: "removed", on: TODAY, reasons: ["inactivity"], other: "", before: "active" } } };
  assert.ok(!M.topActiveUsers({ span: "range", range: ALL }, TODAY, store).some((x) => x.id === top[0].id), "a removed account drops out");
});

test("DATA-A6 the parts of a card add up to its figure", () => {
  for (const span of ["week", "month", "year"]) {
    const c = D.teamCard("reports", { span }, TODAY);
    assert.equal(total(c.slices.map((s) => s.value)), c.value);
  }
});

test("DATA-A7 IDEEZA earning names everything it adds up", () => {
  assert.match(src("components/admin/users/users-page.tsx"), /plans, credits, premium parts and the 2\.5% marketplace fee/);
});

test("DATA-A9 a joining day is the creator side's, and nothing here is dated before launch", () => {
  const rows = SP.providersOf(SP.EMPTY_PROVIDERS, TODAY);
  for (const f of F.FREELANCERS) assert.equal(rows.find((p) => p.id === f.id).joined, dayKey(f.memberSince), f.name);
  const sends = DOC.sendsOf(DOC.EMPTY_DOCUMENTS);
  assert.ok(sends.every((s) => s.day >= D.LAUNCH));
  for (const p of rows.filter((x) => x.joined && !x.applied)) assert.ok(sends.some((s) => s.name === p.name), `${p.name} got the agreement`);
  for (const p of rows.filter((x) => x.kind === "manufacturer" && x.verified && x.status !== "closed"))
    assert.ok(CAP.capabilitiesOf(CAP.EMPTY_CAPABILITIES).some((c) => c.manufacturerId === p.id && c.status === "verified"), `${p.name} was checked`);
});

test("DATA-A11 a closed or removed account leaves the other pages too, a suspended one stays", () => {
  const closed = { v: 1, invites: [], changes: { "pearl-river": { status: "closed", on: TODAY, reasons: ["inactivity"], other: "", rejected: false } } };
  const off = { v: 1, invites: [], changes: { "pearl-river": { status: "suspended", on: TODAY } } };
  const inTop = (s) => PD.topProvidersOf("manufacturer", { span: "year" }, TODAY, s).some((x) => x.id === "pearl-river");
  assert.deepEqual([inTop(SP.EMPTY_PROVIDERS), inTop(closed), inTop(off)], [true, false, true]);
  const caps = (s) => CAP.capabilitiesOf(CAP.EMPTY_CAPABILITIES, s, TODAY).filter((c) => c.manufacturerId === "pearl-river").length;
  assert.ok(caps(off) > 0 && caps(closed) === 0);
  const payer = (s) => PY.payersOf(PY.EMPTY_PAYERS, TODAY, { providers: s }).find((x) => x.id === "p-pearl-river");
  assert.equal(payer(SP.EMPTY_PROVIDERS).status, "active");
  assert.equal(payer(off).status, "inactive");
  assert.equal(payer(closed), undefined);
});

test("DATA-A12 a project a report took down says so, and a reported restriction has its report", () => {
  const cases = R.reportsOf(R.EMPTY_REPORTS, TODAY);
  const down = cases.find((c) => c.source === "project" && c.state.removed);
  assert.equal(R.takenDownBy(cases, down.target.href.projectId, null)?.state.removed.at, down.state.removed.at);
  assert.equal(R.takenDownBy(cases, "p1", null), null);
  assert.match(src("components/admin/projects/project-page.tsx"), /<TakenDownNote by=\{takenDownBy\(cases, p\.id, null\)\}/);
  for (const [id, r] of Object.entries(P.SAMPLE_RESTRICTIONS))
    if (r.reasons.includes("reported")) assert.ok(cases.some((c) => c.target.href?.projectId === id), `${id} was reported`);
});

test("DATA-A13 a restricted sample has no order or dispute, and one is inside its week", () => {
  const projects = P.projectsOf(P.EMPTY_PROJECTS, TODAY).filter((p) => p.status !== "active");
  assert.deepEqual(projects.map((p) => p.status).sort(), ["removed", "restricted"]);
  const orders = O.ordersOf(O.EMPTY_ORDERS, TODAY);
  const disputes = JSON.stringify(DIS.disputesOf(DIS.EMPTY_DISPUTES, TODAY));
  for (const p of projects) {
    assert.ok(!orders.some((o) => o.product.project === p.title), p.title);
    assert.ok(!disputes.includes(p.title), p.title);
  }
});

test("DATA-A14 a day to answer that has passed is said as past", () => {
  const c = DIS.disputesOf(DIS.EMPTY_DISPUTES, TODAY).find((x) => x.status === "new");
  assert.match(DIS.statusNoteOf(c, TODAY), /^Answer by /);
  assert.match(DIS.statusNoteOf(c, "2027-02-01"), /^Answer was due /);
});

test("DATA-A16 the samples share one day and keep their days as time passes", () => {
  const later = addDays(TODAY, 20);
  const days = (rows, key) => Object.fromEntries(rows.map((x) => [x.id, key(x)]));
  const inv = (t) => days(M.usersOf(M.EMPTY_STORE, t).filter((u) => u.status === "invited"), (u) => `${u.invite.sentOn} ${u.invite.ends}`);
  assert.deepEqual(inv(later), inv(TODAY));
  assert.ok(M.usersOf(M.EMPTY_STORE, TODAY).some((u) => u.status === "invited" && !u.invite.expired), "one still waits");
  const placed = (t) => days(O.ordersOf(O.EMPTY_ORDERS, t), (o) => o.placedOn);
  assert.deepEqual(placed(later), placed(TODAY));
});

test("DATA-A17 a sample list says how many of the platform's it lists", () => {
  const n = O.ordersOf(O.EMPTY_ORDERS, TODAY).length;
  assert.equal(sampleWords(n, "orders", D.orderStatesOf(TODAY).total), `${n} sample orders of ${D.tilesOf(TODAY).orders.toLocaleString("en-US")}`);
  for (const p of ["orders/orders-page", "projects/projects-page", "reports/reports-page", "users/management-page", "providers/service-providers-page", "investors/contacts-page"])
    assert.match(src(`components/admin/${p}.tsx`), /sampleWords\(/, p);
});

test("DATA-A18 an application has no joining day yet", () => {
  assert.match(src("components/admin/providers/service-providers-page.tsx"), /p\.joined && !p\.applied/);
});

test("DATA-A20 a period from launch isn't compared with days before it", () => {
  assert.equal(D.comparableOf({ span: "range", range: ALL }, TODAY), false);
  for (const p of ["dashboard/dashboard-page", "users/users-page", "providers/analytics-page"]) assert.ok(!src(`components/admin/${p}.tsx`).includes("comparedWords("), p);
});

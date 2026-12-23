// The Super Admin's bell (lib/admin/bell.ts): what reached this admin, each a real record on the page it
// opens. The sidebar's Notification page is another thing: writing and sending notifications.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const L = "../../.tmp-test/lib/admin/";
const [B, A, R, D, C, W, F, J, SL] = await Promise.all(["bell", "admin-account", "reports", "disputes", "capabilities", "withdrawals", "feedback", "journal", "staff-leave"].map((f) => import(`${L}${f}.js`)));
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");
const TODAY = "2026-12-23";
const NOW = new Date(2026, 11, 23, 23, 59).getTime();
const NO_REPORTS = { v: 1, states: {} };
const recordsWith = (over = {}) => ({
  reports: R.reportsOf(NO_REPORTS, TODAY),
  disputes: D.disputesOf({ v: 1, events: {} }, TODAY),
  capabilities: C.capabilitiesOf({ v: 1, changes: {} }),
  withdrawals: W.withdrawalsOn(TODAY, TODAY).map((w) => W.shownOf(w, { v: 1, moves: {} })),
  journal: J.sampleEntries(TODAY),
  leave: { requests: SL.leaveRequestsOf(TODAY), store: SL.leaveStoreOf(null), nameOf: (id) => id },
  blogs: [],
  feedback: F.feedbackOf(F.EMPTY_FEEDBACK, null),
  ...over,
});
const noticesOf = (over, choices = A.DEFAULT_NOTICES) => B.bellNoticesOf(recordsWith(over), choices, NOW);
const unread = (list, prefix) => list.filter((n) => n.id.startsWith(prefix) && !n.read).length;

test("BELL-1 what is unread is what waits on each page", () => {
  const list = noticesOf();
  const r = recordsWith();
  assert.equal(unread(list, "report:"), r.reports.filter((c) => c.status === "new").length);
  assert.equal(unread(list, "appeal:"), r.reports.filter((c) => c.status === "appealed").length);
  assert.equal(unread(list, "dispute:"), r.disputes.filter((c) => c.status === "new").length);
  assert.equal(unread(list, "capability:"), r.capabilities.filter((c) => c.status === "pending").length);
  assert.equal(unread(list, "journal:"), 1, "the Admin's entry waiting for approval");
  assert.equal(list.filter((n) => n.id.startsWith("withdrawals:")).length, 1, "a day's withdrawals are one notice");
  // Nothing unread falls off the end of the panel's list.
  const shown = new Set(B.bellListOf(list, new Set(), NOW).map((n) => n.id));
  assert.ok(list.filter((n) => !n.read).every((n) => shown.has(n.id)));
  assert.equal(new Set(list.map((n) => n.id)).size, list.length);
  assert.ok(list.every((n) => n.at <= NOW && n.href.startsWith("/admin/")));
});

test("BELL-2 dealing with it on its page reads it, and Settings leaves a kind out", () => {
  const before = noticesOf();
  const first = before.find((n) => n.id.startsWith("report:") && !n.read);
  const id = first.id.split(":")[1];
  const settled = { v: 1, states: { [id]: { ...R.NO_STATE, denied: { at: NOW }, last: { kind: "denied", at: NOW } } } };
  const after = noticesOf({ reports: R.reportsOf(settled, TODAY) });
  assert.ok(after.find((n) => n.id === first.id).read);
  const off = { ...A.DEFAULT_NOTICES, reports: { panel: false, email: true } };
  assert.ok(!noticesOf({}, off).some((n) => n.id.startsWith("report:") || n.id.startsWith("appeal:")));
});

test("BELL-3 the bell opens its own panel, never the page that sends notifications", () => {
  const bar = src("components/admin/admin-sidebar.tsx");
  assert.ok(!bar.includes('adminHref("notification")'));
  assert.ok(bar.includes("<NoticePanelBody") && bar.includes("<BellButton"));
  assert.ok(src("components/admin/nav.ts").includes('{ label: "Notification", slug: "notification"'));
});

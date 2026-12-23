// Super Admin › Users › User Management (Figma Super Admin V2 › User Management flow, 1003:17582):
// sample people that hold together and agree with User Analytics, what the admin can do to each row
// (deactivate, reactivate, remove for 30 days, restore, cancel an invitation), Invite user's checks,
// the search and filters, and the page drawn from the panel's own parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const M = await import("../../.tmp-test/lib/admin/user-management.js");
const U = await import("../../.tmp-test/lib/admin/users-data.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-23";
const rowsOf = (store = M.EMPTY_STORE, today = TODAY) => M.usersOf(store, today);
const byId = (rows, id) => rows.find((u) => u.id === id);

test("UM-1 the people hold together and agree with User Analytics", () => {
  const rows = rowsOf();
  assert.ok(rows.length >= 40, "four pages and more");
  assert.equal(new Set(rows.map((u) => u.id)).size, rows.length, "one row each");
  assert.equal(new Set(rows.map((u) => u.email)).size, rows.length, "one email each");
  for (const u of rows) {
    assert.ok(u.products >= u.projects, `${u.name}: a project holds its products`);
    assert.ok(M.PLANS.includes(u.plan), `${u.name}: an IDEEZA plan`);
    if (u.joined) assert.ok(u.joined <= TODAY, `${u.name} joined by today`);
    assert.ok(u.email.endsWith("@example.com"), "sample emails only");
  }
  // Newest first.
  const days = rows.map((u) => u.since);
  assert.deepEqual(days, [...days].sort().reverse());
  // The eight creators read as User Analytics' Top Active User shows them.
  for (const p of U.PEOPLE) {
    const u = byId(rows, p.id);
    assert.equal(u.plan, p.plan, p.id);
    assert.equal(u.designation, p.headline, p.id);
  }
  // The states the Figma's frames need: active, inactive, an invitation waiting and one run out, a removed account.
  assert.ok(rows.some((u) => u.status === "active"));
  assert.ok(rows.some((u) => u.status === "inactive"));
  const invited = rows.filter((u) => u.status === "invited");
  assert.deepEqual(invited.map((u) => u.invite.expired).sort(), [false, true]);
  const removed = rows.filter((u) => u.status === "removed");
  assert.equal(removed.length, 1);
  assert.equal(removed[0].removal.purgeOn, "2027-01-15", "30 days after it was removed");
  // The same every visit.
  assert.deepEqual(rowsOf(), rows);
});

test("UM-2 what the admin does to a row: deactivate, reactivate, remove for 30 days, restore, cancel an invitation", () => {
  const rows = rowsOf();
  const naim = byId(rows, "c1");
  assert.deepEqual(M.actionsOf(naim), ["details", "remove", "deactivate"], "the Figma's menu order");
  const off = M.changeFor(naim, "deactivate");
  assert.deepEqual(off, { status: "inactive" });
  let store = { ...M.EMPTY_STORE, changes: { c1: off } };
  const inactive = byId(rowsOf(store), "c1");
  assert.equal(inactive.status, "inactive");
  assert.deepEqual(M.actionsOf(inactive), ["details", "remove", "reactivate"]);
  assert.equal(M.changeFor(inactive, "deactivate"), null, "only what applies");
  assert.deepEqual(M.changeFor(inactive, "reactivate"), { status: "active" });

  // Removing needs a reason, and Other needs its words.
  assert.equal(M.removalFor(inactive, [], "", TODAY), null);
  assert.equal(M.removalFor(inactive, ["other"], "  ", TODAY), null);
  const gone = M.removalFor(inactive, ["inactivity", "other"], "Asked by their school", TODAY);
  assert.deepEqual(gone, { status: "removed", before: "inactive", removedOn: TODAY, reasons: ["inactivity", "other"], other: "Asked by their school" });
  assert.deepEqual(M.reasonsWords(gone.reasons, gone.other), ["Inactivity for a long time", "Asked by their school"]);
  store = { ...store, changes: { c1: gone } };
  const removed = byId(rowsOf(store), "c1");
  assert.equal(removed.status, "removed");
  assert.equal(removed.removal.purgeOn, "2027-01-22");
  assert.equal(M.statusNoteOf(removed), "Deleted for good on 22 Jan 2027");
  assert.deepEqual(M.actionsOf(removed), ["details", "restore"]);
  // Restored, it comes back as it was before.
  assert.deepEqual(M.changeFor(removed, "restore"), { status: "inactive" });
  // Past its 30 days it is deleted for good.
  assert.equal(byId(rowsOf(store, "2027-01-21"), "c1")?.status, "removed");
  assert.equal(byId(rowsOf(store, "2027-01-22"), "c1"), undefined);

  // An invitation nobody took up can be cancelled; then it is gone.
  const rafi = byId(rows, "i01");
  assert.deepEqual(M.actionsOf(rafi), ["details", "cancelInvite"]);
  const cancelled = { ...M.EMPTY_STORE, changes: { i01: M.changeFor(rafi, "cancelInvite") } };
  assert.equal(byId(rowsOf(cancelled), "i01"), undefined);
  // A stored record that isn't one reads as nothing done.
  assert.deepEqual(M.storeOf({ changes: { c1: { status: "banana" } }, invites: [null, { id: 1 }] }), M.EMPTY_STORE);
});

test("UM-3 Invite user's checks, and the invitation as a row", () => {
  const rows = rowsOf();
  const e0 = M.inviteErrors(M.EMPTY_INVITE, rows, TODAY);
  assert.deepEqual(Object.keys(e0).sort(), ["email", "name", "plan"]);
  assert.match(M.inviteErrors({ ...M.EMPTY_INVITE, email: "mitu@" }, rows, TODAY).email, /whole email/);
  assert.match(M.inviteErrors({ ...M.EMPTY_INVITE, email: "Naim.Rahman@example.com" }, rows, TODAY).email, /already has an account/);
  assert.match(M.inviteErrors({ ...M.EMPTY_INVITE, email: "rafi.chowdhury@example.com" }, rows, TODAY).email, /already has an invitation/);
  const ok = { name: "Mitu Das", email: "Mitu.Das@example.com", plan: "Builder", planEnds: "2027-03-15", inviteEnds: "2026-12-30" };
  assert.deepEqual(M.inviteErrors(ok, rows, TODAY), {});
  assert.match(M.inviteErrors({ ...ok, inviteEnds: TODAY }, rows, TODAY).inviteEnds, /after today/);
  assert.match(M.inviteErrors({ ...ok, planEnds: "2026-12-28" }, rows, TODAY).planEnds, /before the invitation/);
  // The Free plan has no end: a day typed before switching to Free is ignored.
  assert.deepEqual(M.inviteErrors({ ...ok, plan: "Free", planEnds: "2026-01-01" }, rows, TODAY), {});
  const invite = M.inviteOf(ok, "inv_1", TODAY);
  assert.equal(invite.email, "mitu.das@example.com");
  const after = rowsOf({ ...M.EMPTY_STORE, invites: [invite] });
  const mitu = after[0];
  assert.equal(mitu.id, "inv_1", "the newest row");
  assert.equal(mitu.status, "invited");
  assert.equal(mitu.type, "Invited");
  assert.equal(mitu.joined, null);
  assert.equal(M.statusNoteOf(mitu), "Ends 30 Dec 2026");
});

test("UM-4 search by name or email and the three filters", () => {
  const rows = rowsOf();
  assert.deepEqual(M.filterUsers(rows, { ...M.NO_FILTERS, q: "NAIM" }).map((u) => u.id), ["c1"]);
  assert.deepEqual(M.filterUsers(rows, { ...M.NO_FILTERS, q: "sora.min@" }).map((u) => u.id), ["c2"]);
  for (const plan of M.PLANS) assert.ok(M.filterUsers(rows, { ...M.NO_FILTERS, plan }).every((u) => u.plan === plan));
  const inactive = M.filterUsers(rows, { ...M.NO_FILTERS, status: "inactive" });
  assert.ok(inactive.length > 0 && inactive.every((u) => u.status === "inactive"));
  const invitedType = M.filterUsers(rows, { ...M.NO_FILTERS, type: "Invited" });
  assert.ok(invitedType.length > 0 && invitedType.every((u) => u.type === "Invited"));
  assert.equal(M.filterUsers(rows, M.NO_FILTERS).length, rows.length);
});

test("UM-5 the page is the Figma's, drawn with the panel's own parts", () => {
  const page = src("components/admin/users/management-page.tsx");
  const dialogs = src("components/admin/users/user-dialogs.tsx");
  const both = page + dialogs;
  // Every Figma part.
  for (const words of ['"User Management"', "Invite user", "Search by name or email", "All plans", "All statuses", "All user types", '"Designation"', '"User type"', '"Package plan"', '"Created products"', '"Created projects"', '"Joining date"', '"Status"', "View details", "Remove account", "Deactivate account", "Reactivate account"]) {
    assert.ok(page.includes(words), words);
  }
  for (const words of ['title="Invite user"', '"Pricing plan"', '"Plan expiry date"', '"Invitation expiry date"', '"Remove user account"', "Remove user", "Yes, remove this account", '"User details"', "About", "Top specialities"]) {
    assert.ok(dialogs.includes(words), words);
  }
  // The panel's parts, not a look of my own: Job Posts' table, Contributors' ⋮ menu, Add contributor's
  // fields, the Messages report dialog's tick rows, DS dialogs and states.
  assert.match(page, /<DataTable<AdminUser>[\s\S]*menuOf=/);
  assert.match(page, /<Pager /);
  assert.match(page, /<PageHeader/);
  assert.match(page, /<ConfirmDialog/);
  assert.match(page, /<StateCard/);
  assert.match(page, /<Skeleton/);
  assert.match(dialogs, /<CheckRow /);
  assert.match(dialogs, /<Field /);
  assert.match(dialogs, /<LockedField /);
  assert.match(dialogs, /<ModalFrame/);
  assert.ok(!/<table|#[0-9a-f]{3,6}\b|rgba?\(/i.test(both), "no table, colour or shadow of its own");
  // One brand fill on the page: Invite user.
  assert.equal(page.match(/hierarchy="primary"/g)?.length, 1);
  // The sidebar opens it, and a report names it.
  assert.match(src("components/admin/nav.ts"), /slug: "users\/management", icon: UserListIcon, built: true/);
  // The table kept for Freelance: a ⋮ menu and a link that keeps its place are optional.
  const kit = src("components/freelance/kit.tsx");
  assert.match(kit, /menuOf\?: \(row: R\) => React\.ReactNode/);
  assert.match(kit, /linkScroll = true/);
});

test("UM-6 a report names Users › User Management", async () => {
  const P = await import("../../.tmp-test/lib/support/page-context.js");
  assert.equal(P.pageRefFor("/admin/users/management").page, "Super Admin › Users › User Management");
  assert.equal(P.pageRefFor("/admin/users/management").route, "/admin/users/management");
});

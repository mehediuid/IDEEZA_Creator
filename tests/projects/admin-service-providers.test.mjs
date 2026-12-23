// Super Admin › Service Provider › Service Providers (Figma Super Admin V2 › Service Providers,
// 1068:53344): the creator side's sample freelancers and manufacturers with what they have done here,
// the people creators can't find (applications, invitations, suspended and closed accounts), what the
// admin can do, the three filters and inviting — and the page drawn from the panel's own parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const S = await import("../../.tmp-test/lib/admin/service-providers.js");
const D = await import("../../.tmp-test/lib/admin/documents.js");
const C = await import("../../.tmp-test/lib/admin/capabilities.js");
const W = await import("../../.tmp-test/lib/admin/provider-work.js");
const F = await import("../../.tmp-test/lib/freelance/people.js");
const PR = await import("../../.tmp-test/lib/freelance/profile-data.js");
const M = await import("../../.tmp-test/lib/manufacturing/manufacturers.js");
const P = await import("../../.tmp-test/lib/support/page-context.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-23";
const rowsOf = (store = S.EMPTY_PROVIDERS, today = TODAY) => S.providersOf(store, today);
const byId = (rows, id) => rows.find((p) => p.id === id);

test("SPL-1 the creator side's freelancers and manufacturers, as they are there, and the people creators can't find", () => {
  // The creator side's figures are the ones on the sample day; the work goes on after it.
  const rows = S.providersOf(S.EMPTY_PROVIDERS, S.PROVIDERS_SAMPLE_DAY);
  assert.equal(new Set(rows.map((p) => p.id)).size, rows.length, "one row each");
  assert.equal(new Set(rows.map((p) => p.email)).size, rows.length, "one e-mail each");
  for (const f of F.FREELANCERS) {
    const p = byId(rows, f.id);
    assert.ok(p.listed && p.kind === "freelancer" && p.verified);
    assert.equal(p.email, f.email);
    assert.equal(p.rating, f.rating);
    assert.equal(p.completed, PR.PROFILES[f.id]?.jobsCompleted ?? f.reviews);
    assert.equal(p.earned, Math.round(f.earned / 100), "their profile's earnings");
    assert.equal(p.hours, f.totalHours);
    assert.equal(p.joined, D.joinedOnOf(f.id), "the day of their agreement pack on Documents");
  }
  for (const m of M.MANUFACTURERS) {
    const p = byId(rows, m.id);
    assert.ok(p.listed && p.kind === "manufacturer" && p.verified);
    assert.equal(p.completed, m.ordersDone);
    assert.equal(p.earned, W.lifetimeEarnedOf(m.id), "what its orders since launch add up to");
    assert.ok(p.earned > 0);
    assert.equal(p.onTimePct, m.onTimePct);
    assert.equal(p.location, M.placeOf(m));
    assert.equal(p.joined, D.joinedOnOf(m.id));
    // Its first verified capability came the day it joined.
    const fab = C.capabilitiesOf(C.EMPTY_CAPABILITIES).find((c) => c.manufacturerId === m.id && c.kind === "fabrication");
    assert.equal(fab.submittedOn, p.joined);
  }
  // Everyone listed for creators works: Active, or Reopened after a suspension.
  assert.ok(rows.filter((p) => p.listed).every((p) => p.status === "active" || p.status === "reopened"));
  for (const s of S.STATUSES) assert.ok(rows.some((p) => p.status === s), `a ${s} sample`);
  // The others: applications (not checked yet, no work), invitations (not joined), suspended, closed.
  const apps = rows.filter((p) => p.applied);
  assert.ok(apps.length >= 2 && apps.every((p) => p.status === "pending" && !p.verified && p.completed === 0 && p.rating === null && !p.listed));
  const invites = rows.filter((p) => p.invite);
  assert.ok(invites.some((p) => p.invite.expired) && invites.some((p) => !p.invite.expired));
  assert.ok(invites.every((p) => p.joined === null && p.type === "Invited"));
  // In the Figma's status order, newest first in each.
  const order = rows.map((p) => S.STATUSES.indexOf(p.status));
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  assert.deepEqual(rowsOf().map((p) => p.id), rows.map((p) => p.id), "the same on every visit");
});

test("SPL-2 approve, reject, suspend, reopen, close and cancel an invitation", () => {
  const rows = rowsOf();
  const active = byId(rows, "kael");
  const app = rows.find((p) => p.applied);
  const suspended = rows.find((p) => p.status === "suspended");
  const closed = rows.find((p) => p.status === "closed");
  const invite = rows.find((p) => p.invite);
  // The Figma's menus for each status.
  assert.deepEqual(S.actionsOf(active), ["details", "suspend", "message", "close"]);
  assert.deepEqual(S.actionsOf(byId(rows, "deccan")), ["details", "suspend", "message", "close"]);
  assert.deepEqual(S.actionsOf(suspended), ["details", "reopen", "message"]);
  assert.deepEqual(S.actionsOf(app), ["details", "approve", "reject"]);
  assert.deepEqual(S.actionsOf(closed), ["details", "reopen", "message"]);
  assert.deepEqual(S.actionsOf(invite), ["details", "cancelInvite"]);
  assert.equal(S.messageHrefOf(active), `/admin/messages?to=${encodeURIComponent(active.email)}`);

  const changes = {
    [app.id]: S.changeFor("approve", TODAY),
    [active.id]: S.changeFor("suspend", TODAY),
    [suspended.id]: S.changeFor("reopen", TODAY),
    [byId(rows, "nick").id]: S.closureFor(["inactivity", "other"], "  Asked to leave  ", TODAY),
    [invite.id]: S.changeFor("cancelInvite", TODAY),
  };
  const after = rowsOf({ v: 1, changes, invites: [] });
  assert.equal(byId(after, app.id).status, "active");
  assert.equal(byId(after, app.id).applied, null);
  assert.equal(byId(after, "kael").status, "suspended");
  assert.equal(S.statusNoteOf(byId(after, "kael")), "Since 23 Dec 2026");
  assert.equal(byId(after, suspended.id).status, "reopened");
  const nick = byId(after, "nick");
  assert.equal(nick.status, "closed");
  assert.equal(nick.closure.purgeOn, "2027-01-22", "held one month");
  assert.equal(nick.closure.other, "Asked to leave");
  assert.equal(byId(after, invite.id), undefined, "a cancelled invitation leaves the list");
  // A rejected application can only be read or messaged.
  const rejected = byId(rowsOf({ v: 1, changes: { [app.id]: S.closureFor([], "", TODAY, true) }, invites: [] }), app.id);
  assert.equal(rejected.status, "closed");
  assert.deepEqual(S.actionsOf(rejected), ["details", "message"]);
  assert.match(S.statusNoteOf(rejected), /^Application rejected · Deleted for good on /);
  // A closed account is gone once its month is over.
  assert.equal(byId(rowsOf(S.EMPTY_PROVIDERS, closed.closure.purgeOn), closed.id), undefined);
  // The store keeps only what it understands.
  const kept = S.storeOf({ v: 1, changes: { a: { status: "active", on: TODAY }, b: { status: "weird", on: TODAY }, c: { status: "closed", on: TODAY, reasons: ["terms", "nope"] } }, invites: [{ id: "x" }] });
  assert.deepEqual(Object.keys(kept.changes), ["a", "c"]);
  assert.deepEqual(kept.changes.c.reasons, ["terms"]);
  assert.deepEqual(kept.invites, []);
});

test("SPL-3 search, Status, Rating and User type", () => {
  const rows = rowsOf();
  const by = (f) => S.filterProviders(rows, { ...S.NO_PROVIDER_FILTERS, ...f });
  assert.equal(by({}).length, rows.length);
  assert.ok(!S.isFiltered(S.NO_PROVIDER_FILTERS));
  assert.deepEqual(by({ q: " kael " }).map((p) => p.id), ["kael"]);
  assert.ok(by({ q: "lena.zhou" }).some((p) => p.id === "precision-circuit"), "by e-mail too");
  for (const s of S.STATUSES) assert.ok(by({ status: s }).every((p) => p.status === s));
  assert.ok(by({ rating: "4.5" }).every((p) => p.rating >= 4.5));
  assert.ok(by({ rating: "below3" }).length > 0 && by({ rating: "below3" }).every((p) => p.rating < 3));
  assert.ok(by({ rating: "none" }).every((p) => p.rating === null));
  assert.equal(by({ rating: "4" }).length + by({ rating: "3" }).filter((p) => p.rating < 4).length + by({ rating: "below3" }).length + by({ rating: "none" }).length, rows.length);
  assert.ok(by({ type: "Invited" }).length > 0 && by({ type: "Invited" }).every((p) => p.type === "Invited"));
  assert.equal(by({ q: "nobody here" }).length, 0);
});

test("SPL-4 inviting a provider", () => {
  const rows = rowsOf();
  const e = (f) => S.inviteErrors({ ...S.EMPTY_PROVIDER_INVITE, ...f }, rows, TODAY);
  assert.deepEqual(Object.keys(e({})).sort(), ["email", "kind", "name"]);
  assert.match(e({ email: "half@" }).email, /whole email/);
  assert.match(e({ email: "KAEL.morrison@example.com" }).email, /Kael Morrison already has an account/);
  assert.match(e({ email: "hana.sato@example.com" }).email, /already has an invitation/);
  assert.match(e({ ends: TODAY }).ends, /after today/);
  const form = { name: " Ola Nordmann ", email: "Ola@Example.com", kind: "manufacturer", ends: "2027-01-10" };
  assert.deepEqual(e(form), {});
  const inv = S.inviteOf(form, "spi_1", TODAY);
  assert.deepEqual(inv, { id: "spi_1", name: "Ola Nordmann", email: "ola@example.com", kind: "manufacturer", ends: "2027-01-10", sentOn: TODAY });
  const after = rowsOf({ v: 1, changes: {}, invites: [inv] });
  const row = byId(after, "spi_1");
  assert.ok(row.status === "pending" && row.type === "Invited" && row.invitedHere);
  assert.equal(S.statusNoteOf(row), "Invitation ends 10 Jan 2027");
  assert.equal(S.statusNoteOf(byId(rowsOf({ v: 1, changes: {}, invites: [inv] }, "2027-01-11"), "spi_1")), "Invitation ran out on 10 Jan 2027");
});

test("SPL-5 the page is the panel's own parts, with the Figma's columns, filters, menus and dialogs", () => {
  const page = src("components/admin/providers/service-providers-page.tsx");
  const parts = src("components/admin/providers/provider-parts.tsx");
  for (const part of ["<DataTable<ServiceProvider>", "<Pager", "<SearchInput", "<Skeleton", "<StateCard", "PostToastProvider", "<ConfirmDialog", "<RemoveUserDialog", "words={CLOSE_WORDS}", "toast(words, () => setChange(p.id, before))", "href: messageHrefOf(p)"])
    assert.ok(page.includes(part), part);
  assert.deepEqual(
    [...page.slice(page.indexOf("const COLUMNS"), page.indexOf("function RowMenu")).matchAll(/label: "([^"]+)"/g)].map((m) => m[1]),
    ["Name", "E-mail", "User type", "Complete orders", "Total earning", "Rating", "Joining date", "Status"],
    "the Figma's columns",
  );
  assert.deepEqual([...page.matchAll(/<FilterMenu\s+name="([^"]+)"/g)].map((m) => m[1]), ["Status", "Rating", "User type"]);
  assert.equal((page.match(/hierarchy="primary"/g) ?? []).length, 1, "one main action: Invite provider");
  assert.match(page, /SERVICE_PROVIDERS_TITLE = "Service Providers"/);
  for (const part of ['title="Invite service provider"', 'label="Service provider type"', 'label="Invitation expiry date"', 'title="Service provider details"', "Top services", 'title: "Close account"'])
    assert.ok(parts.includes(part), part);
  assert.ok(!/"Invite user"|"Remove user account"|Company|#[0-9a-f]{3,6}\b/i.test(page + parts), "the Figma's mixed words fixed, no colours of its own");
  assert.deepEqual(S.ACTION_WORD, {
    details: "View details",
    approve: "Approve",
    reject: "Reject",
    suspend: "Suspend account",
    reopen: "Reopen account",
    close: "Close account",
    message: "Message",
    cancelInvite: "Cancel invitation",
  });
  // User Management still removes with its own words.
  assert.match(src("components/admin/users/user-dialogs.tsx"), /title: "Remove user account"/);
  assert.ok(existsSync(new URL("../../src/app/(admin)/admin/service-provider/providers/page.tsx", import.meta.url)));
  assert.equal(P.pageRefFor("/admin/service-provider/providers").page, "Super Admin › Service Provider › Service Providers");
  assert.match(src("components/admin/nav.ts"), /slug: "service-provider\/providers", icon: UserMultiple02Icon, built: true/);
});

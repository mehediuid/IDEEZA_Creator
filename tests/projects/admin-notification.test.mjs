// Super Admin › Notification (Figma Super Admin V2 › "Notification", 565:74166): IDEEZA's own announcements,
// sending one (every field, the types you add), editing, deleting, the search and the two filters, the
// creators' bell reading what goes to User or All, and the page drawn from the panel's own parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const N = await import("../../.tmp-test/lib/admin/notification.js");
const S = await import("../../.tmp-test/lib/notifications/sources.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const NOW = Date.parse("2026-12-22T10:00:00");
const E = N.EMPTY_NOTIFICATIONS;
const FORM = { subject: "Maintenance tonight", audience: "user", type: "system", description: "IDEEZA is down 01:00–02:00." };

test("NTF-1 the samples are IDEEZA's own news, newest first, none in the future", () => {
  const list = N.notificationsOf(E, NOW);
  assert.ok(list.length >= 15);
  for (let i = 1; i < list.length; i++) assert.ok(list[i - 1].sentAt >= list[i].sentAt);
  assert.ok(list.every((n) => n.sentAt <= NOW));
  const subjects = list.map((n) => n.subject).join(" | ");
  for (const word of ["AI credit", "Creator journey", "3D print"]) assert.ok(subjects.includes(word), word);
  // A notice dated after today waits until then.
  assert.ok(N.notificationsOf(E, Date.parse("2025-02-01T00:00:00")).length < list.length);
});

test("NTF-2 the form holds Send with a reason per field, then sends to the top", () => {
  const types = N.typesOf(E);
  const p = N.formProblemsOf(N.EMPTY_FORM, types);
  assert.ok(p.subject && p.audience && p.type);
  assert.equal(p.description, undefined, "Description is optional");
  assert.equal(N.sendOf(E, N.EMPTY_FORM, NOW), null);
  const r = N.sendOf(E, FORM, NOW);
  assert.ok(r);
  assert.equal(r.sent.by.role, "Super Admin");
  assert.equal(N.notificationsOf(r.store, NOW)[0].id, r.sent.id);
  assert.ok(!N.SAMPLE_IDS.includes(r.sent.id));
});

test("NTF-3 a new type: named once, never All, never twice; Edit changes the words; Delete takes it off", () => {
  const types = N.typesOf(E);
  assert.ok(N.typeProblemOf("", types));
  assert.ok(N.typeProblemOf("All", types));
  assert.ok(N.typeProblemOf("system", types), "the same name in other letters");
  const t = N.withType(E, "Hackathon");
  assert.ok(t);
  assert.equal(N.typeNameOf(N.typesOf(t.store), t.type.id), "Hackathon");
  const id = N.notificationsOf(E, NOW)[0].id;
  const edited = N.editOf(E, id, { ...FORM, subject: "Changed" }, NOW);
  const n = N.notificationsOf(edited, NOW).find((x) => x.id === id);
  assert.equal(n.subject, "Changed");
  assert.ok(n.editedAt);
  assert.ok(!N.notificationsOf(N.withoutNotification(E, id), NOW).some((x) => x.id === id));
  // The record survives a round trip and drops junk.
  assert.deepEqual(N.notificationStoreOf(JSON.parse(JSON.stringify(edited))), edited);
  assert.deepEqual(N.notificationStoreOf({ sent: [{ id: 1 }], deleted: [3] }).sent, []);
});

test("NTF-4 search reads subject and description; the filters pick one group and one type", () => {
  const list = N.notificationsOf(E, NOW);
  const q = N.filterNotifications(list, { ...N.NO_FILTERS, q: "creator journey" });
  assert.ok(q.length >= 1 && q.every((n) => `${n.subject} ${n.description}`.toLowerCase().includes("creator journey")));
  const f = N.filterNotifications(list, { ...N.NO_FILTERS, audience: "freelancer" });
  assert.ok(f.length >= 1 && f.every((n) => n.audience === "freelancer"));
  const ty = N.filterNotifications(list, { ...N.NO_FILTERS, type: "marketing" });
  assert.ok(ty.every((n) => n.type === "marketing"));
});

test("NTF-5 the creators' bell gets only User and All, marked From IDEEZA, read if sent before the account", () => {
  const mine = N.creatorNoticesOf(E, NOW);
  const all = N.notificationsOf(E, NOW);
  assert.equal(mine.length, all.filter((n) => n.audience === "user" || n.audience === "all").length);
  const since = Date.parse("2026-12-12T00:00:00");
  const notices = S.adminNotices(mine, since);
  assert.ok(notices.every((n) => n.kind === "other" && n.tag.startsWith("From IDEEZA · ") && n.id.startsWith("admin:")));
  assert.ok(notices.filter((n) => n.at <= since).every((n) => n.read));
  assert.ok(notices.filter((n) => n.at > since).every((n) => !n.read));
  // Staff notices never reach a creator.
  const staff = N.sendOf(E, { ...FORM, audience: "technician" }, NOW);
  assert.equal(N.creatorNoticesOf(staff.store, NOW).length, mine.length);
});

test("NTF-6 the page: Figma words and the panel's parts", () => {
  const page = src("components/admin/notification/notification-page.tsx");
  const dialog = src("components/admin/notification/notification-dialog.tsx");
  for (const w of ["Manage Notification", "Sample notifications", "Search by Notification", "Group type", "Select Type", "User type", "Add New", "Delete Notification", "Yes, Delete"])
    assert.ok(page.includes(w), w);
  for (const w of ["Send New Notification", "Edit Notification", "Add new Type", "Description", "Write here"]) assert.ok(dialog.includes(w), w);
  for (const part of ["DataTable", "ConfirmDialog", "StateCard", "FilterMenu", "usePostToast"]) assert.ok(page.includes(part), part);
  assert.ok(!/#[0-9a-f]{6}\b|rgb\(/i.test(page + dialog), "no colour of its own");
  assert.ok(src("app/(admin)/admin/notification/page.tsx").includes("NotificationPage"));
});

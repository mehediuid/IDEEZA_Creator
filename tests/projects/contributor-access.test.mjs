// The Contributors tab's access rules (lib/manual/contributor-access.ts; G01–G19, D10, D11, F29–F34).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ACCEPT_MS,
  LEGACY_EDIT_MODULES,
  MODULES,
  MODULE_COUNT,
  MODULE_GROUPS,
  MODULES_REQUIRED,
  acceptDue,
  accessCellOf,
  accessChipOf,
  accessLevelText,
  accessOf,
  activityOf,
  agoWords,
  canManage,
  checkInvite,
  chipsOf,
  dayOf,
  declined,
  downgradeBlock,
  downgraded,
  expiresAtOf,
  expiresText,
  granted,
  hasAccessNow,
  holdsShare,
  inviteTargetOf,
  invitedRow,
  lastOpenedText,
  managed,
  matchesContributor,
  modulesOf,
  nextAcceptAt,
  onProject,
  ownershipCellOf,
  reinvited,
  requestLineOf,
  revokeBlock,
  revoked,
  searchModules,
  selectedLine,
  statusOf,
  tabCounts,
  toggleModule,
} from "../../.tmp-test/lib/manual/contributor-access.js";

const NOW = Date.parse("2026-11-26T12:00:00");
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const row = (over) => ({ id: "ctb_t", name: "Tanvir Ahmed", role: "freelancer", share: 0, addedAt: NOW - 20 * DAY, ...over });
const PEOPLE = [{ id: "kael", name: "Kael Morrison", email: "kael.morrison@example.com", tone: "var(--color-violet-600)" }];
const INPUT = { role: "freelancer", email: "new@example.com", access: "view", modules: [], expires: "", share: "" };
const CTX = { list: [], people: PEOPLE, now: NOW, maxShare: 100, max: 50 };

// ─────────────────────────── D10: the modules ───────────────────────────

test("D10: 21 modules — the build pieces first, then Project level, then Restricted · spends money or affects IP", () => {
  assert.equal(MODULE_COUNT, 21);
  assert.deepEqual(MODULE_GROUPS.map((g) => g.label), ["Build pieces", "Project level", "Restricted · spends money or affects IP"]);
  const by = (g) => MODULES.filter((m) => m.group === g).map((m) => m.label);
  assert.deepEqual(by("build"), ["Schematic", "PCB Design", "Code", "3D Module", "Assembly", "Wiring", "BOM & Sourcing", "Network", "Product Preview", "Video"]);
  assert.deepEqual(by("project"), ["Products", "Project Settings", "Version History", "Comments & Review"]);
  assert.deepEqual(by("restricted"), ["Premium Parts", "AI Generate", "AI Credits", "Add Brief / Publish", "Marketplace & Pricing", "Blockchain Mint & Wallet", "Legal & Ownership"]);
  assert.ok(!LEGACY_EDIT_MODULES.includes("premiumParts"), "a legacy Developer never gets the money or IP group");
});

test("the picker: search by name or hint, ticks kept in the list's order, chips with +n more, n of 21 selected", () => {
  assert.deepEqual(searchModules("rout").map((m) => m.id), ["pcb"]);
  assert.deepEqual(searchModules("  ").length, 21);
  assert.deepEqual(toggleModule(["code"], "schematic"), ["schematic", "code"]);
  assert.deepEqual(toggleModule(["schematic", "code"], "schematic"), ["code"]);
  assert.deepEqual(chipsOf(["code", "pcb", "schematic"]), { shown: ["schematic", "pcb"], more: 1 });
  assert.equal(selectedLine(["code", "pcb", "schematic"]), "3 of 21 selected");
});

// ─────────────────────────── a row's access and status (F31) ───────────────────────────

test("a row from before access reads Active with its role's level; an Owner is full", () => {
  const legacy = { id: "ctb_l", name: "Lee", role: "editor", share: 0, addedAt: 1 };
  assert.equal(statusOf(legacy, NOW), "active");
  assert.equal(accessOf(legacy), "edit");
  assert.deepEqual(modulesOf(legacy), [...LEGACY_EDIT_MODULES]);
  assert.equal(accessCellOf(legacy, NOW), `Edit · ${LEGACY_EDIT_MODULES.length}`);
  const owner = { id: "ctb_o", name: "Kael", role: "coOwner", share: 10, addedAt: 1 };
  assert.equal(accessCellOf(owner, NOW), "Full");
  assert.equal(ownershipCellOf(owner), "10%");
  assert.equal(accessLevelText(owner), "Full · every module");
  assert.equal(expiresText(owner, NOW), "No end date");
  assert.equal(ownershipCellOf(legacy), "N/A");
});

test("F31: Invited · Requested · Active · Declined · Revoked, and Ended once access runs out", () => {
  assert.equal(statusOf(row({ status: "invited" }), NOW), "invited");
  assert.equal(statusOf(row({ status: "active", expiresAt: NOW - 1 }), NOW), "ended");
  assert.equal(statusOf(row({ status: "invited", expiresAt: NOW - 1 }), NOW), "ended");
  assert.equal(statusOf(row({ status: "requested", access: "view", expiresAt: NOW - 1 }), NOW), "requested", "a pending request stays one");
  const list = [
    row({ id: "a", status: "active" }),
    row({ id: "b", status: "invited" }),
    row({ id: "c", status: "requested" }),
    row({ id: "d", status: "declined" }),
    row({ id: "e", status: "revoked" }),
    row({ id: "f", status: "active", expiresAt: NOW - 1 }),
  ];
  assert.deepEqual(tabCounts(list, NOW), { all: 6, requests: 1, active: 2, ended: 3 });
});

test("the table's Access cell: View · Edit · n · — (nothing granted, or no longer)", () => {
  assert.equal(accessCellOf(row({ status: "active", access: "view" }), NOW), "View");
  assert.equal(accessCellOf(row({ status: "active", access: "edit", modules: ["schematic", "pcb"] }), NOW), "Edit · 2");
  assert.equal(accessCellOf(row({ status: "invited", access: "edit", modules: ["pcb"] }), NOW), "Edit · 1", "an invite shows what it gives");
  assert.equal(accessCellOf(row({ status: "requested" }), NOW), "—");
  assert.equal(accessCellOf(row({ status: "requested", access: "view" }), NOW), "View", "an upgrade request keeps the access it has");
  assert.equal(accessCellOf(row({ status: "revoked", access: "edit", modules: ["pcb"] }), NOW), "—");
  assert.equal(accessCellOf(row({ status: "active", access: "edit", modules: ["pcb"], expiresAt: NOW - 1 }), NOW), "—");
});

test("who is on the project (Splits) and who holds a share", () => {
  assert.equal(onProject(row({ status: "invited" }), NOW), true);
  assert.equal(onProject(row({ status: "requested" }), NOW), false);
  assert.equal(onProject(row({ status: "requested", access: "view" }), NOW), true);
  assert.equal(onProject(row({ status: "declined" }), NOW), false);
  assert.equal(onProject(row({ status: "active", expiresAt: NOW - 1 }), NOW), false);
  assert.equal(hasAccessNow(row({ status: "invited" }), NOW), false, "an invite is not access yet");
  assert.equal(holdsShare({ role: "coOwner", share: 10 }), true);
  assert.equal(holdsShare({ role: "coOwner", share: 10, status: "invited" }), true);
  assert.equal(holdsShare({ role: "coOwner", share: 10, status: "revoked" }), false);
  assert.equal(holdsShare({ role: "editor", share: 0 }), false);
});

test("Manage access's words: chip, level, granted, expires, last opened", () => {
  const t = row({ status: "active", access: "edit", modules: ["schematic", "pcb"], grantedAt: Date.parse("2026-08-12T10:00:00"), expiresAt: NOW + 9 * DAY, lastOpenedAt: NOW - 2 * HOUR, lastOpenedModule: "schematic" });
  assert.equal(accessChipOf(t, NOW), "Edit access");
  assert.equal(accessLevelText(t), "Edit · 2 modules");
  assert.equal(expiresText(t, NOW), "in 9 days");
  assert.equal(lastOpenedText(t, NOW), "Schematic · 2 hours ago");
  assert.equal(accessChipOf(row({ status: "revoked" }), NOW), null);
  assert.equal(expiresText(row({ expiresAt: Date.parse("2026-11-04T00:00:00") }), NOW), "Ended 3 Nov 2026");
});

test("an end date covers the whole chosen day, and reads back as that day", () => {
  const at = expiresAtOf("2026-12-03");
  assert.equal(new Date(at).getDate(), 4);
  assert.equal(dayOf(at), "2026-12-03");
  assert.equal(expiresAtOf("3/12/2026"), null);
});

test("agoWords: just now · minutes · hours · days, then the date", () => {
  assert.equal(agoWords(NOW - 20_000, NOW), "just now");
  assert.equal(agoWords(NOW - 5 * 60_000, NOW), "5 minutes ago");
  assert.equal(agoWords(NOW - 2 * HOUR, NOW), "2 hours ago");
  assert.equal(agoWords(NOW - DAY, NOW), "1 day ago");
  assert.equal(agoWords(Date.parse("2026-08-08T10:00:00"), NOW), "8 Aug 2026");
});

test("G13: a request's line says what, when, what they have and how it came", () => {
  const cam = row({ name: "Cameron Hale", role: "editor", status: "requested", access: "view", source: "job", jobTitle: "Smart Home Hub PCB", requestedAt: NOW - DAY, wantedAccess: "edit" });
  assert.equal(requestLineOf(cam, NOW), "Requested edit access · 1 day ago · already has view access · from your job post “Smart Home Hub PCB”");
  const link = row({ status: "requested", source: "link", requestedAt: NOW - 2 * HOUR, wantedAccess: "view" });
  assert.equal(requestLineOf(link, NOW), "Requested view access · 2 hours ago · opened your invite link");
});

test("Access activity: newest first, the date or how long ago, by you", () => {
  const t = row({
    activity: [
      { kind: "requested", at: Date.parse("2026-08-08T10:00:00"), source: "job" },
      { kind: "granted", at: Date.parse("2026-08-09T10:00:00"), by: "you", access: "view" },
      { kind: "upgraded", at: Date.parse("2026-08-12T10:00:00"), by: "you" },
      { kind: "opened", at: NOW - 2 * HOUR, module: "schematic" },
    ],
  });
  assert.deepEqual(
    activityOf(t, NOW).map((a) => [a.text, a.when]),
    [
      ["Opened schematic", "2 hours ago"],
      ["Upgraded to edit access", "12 Aug 2026 · by you"],
      ["Granted view access", "9 Aug 2026 · by you"],
      ["Requested access via job post", "8 Aug 2026"],
    ],
  );
});

test("the search reads name, email and the role's word", () => {
  const t = row({ email: "tanvir@example.com" });
  assert.equal(matchesContributor(t, "tanv", "Freelancer"), true);
  assert.equal(matchesContributor(t, "example", "Freelancer"), true);
  assert.equal(matchesContributor(t, "freel", "Freelancer"), true);
  assert.equal(matchesContributor(t, "owner", "Freelancer"), false);
});

// ─────────────────────────── the Add form (G08, G11) ───────────────────────────

test("checkInvite: a role first, then a real email, then — for Edit — at least one module (G11)", () => {
  assert.equal(checkInvite({ ...INPUT, role: null }, CTX).errors.role, "Select a role first.");
  assert.equal(checkInvite({ ...INPUT, email: "" }, CTX).errors.email, "Enter their email.");
  assert.equal(checkInvite({ ...INPUT, email: "eg:exapmle" }, CTX).errors.email, "Enter an email like name@example.com.");
  assert.equal(checkInvite({ ...INPUT, access: "edit" }, CTX).errors.modules, MODULES_REQUIRED);
  assert.equal(
    MODULES_REQUIRED,
    "Pick at least one module — Edit access can't be granted without a scope.",
  );
  assert.equal(checkInvite({ ...INPUT, expires: "2026-11-01" }, CTX).errors.expires, "Pick today or a later day.");
  const ok = checkInvite({ ...INPUT, access: "edit", modules: ["pcb", "schematic"], expires: "2026-12-10" }, CTX);
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.value.modules, ["schematic", "pcb"]);
  assert.equal(ok.value.name, "new@example.com", "someone nobody knows yet is shown by their email");
});

test("checkInvite: a Viewer only views, an Owner is full and needs Splits' share", () => {
  const viewer = checkInvite({ ...INPUT, role: "viewer", access: "edit", modules: [] }, CTX);
  assert.equal(viewer.ok, true);
  assert.equal(viewer.value.access, "view");
  assert.equal(checkInvite({ ...INPUT, role: "coOwner" }, CTX).errors.share, "Enter a share from 1% to 100%.");
  assert.equal(checkInvite({ ...INPUT, role: "coOwner", share: "40" }, { ...CTX, maxShare: 30 }).errors.share, "You have 30% available — enter 30% or less.");
  const owner = checkInvite({ ...INPUT, role: "coOwner", share: "10", expires: "2026-12-10" }, CTX);
  assert.equal(owner.ok, true);
  assert.equal(owner.value.access, undefined);
  assert.equal(owner.value.expiresAt, undefined, "an Owner has no end date");
});

test("checkInvite: a known person's email names them; someone already here can't be invited twice", () => {
  const kael = checkInvite({ ...INPUT, email: "Kael.Morrison@example.com" }, CTX);
  assert.equal(kael.value.name, "Kael Morrison");
  assert.equal(kael.value.person.id, "kael");
  const here = row({ name: "Kael Morrison", email: "kael.morrison@example.com", status: "active" });
  assert.equal(checkInvite({ ...INPUT, email: "kael.morrison@example.com" }, { ...CTX, list: [here] }).errors.email, "Kael Morrison is already on this project.");
  const asking = { ...here, status: "requested" };
  assert.match(checkInvite({ ...INPUT, email: "kael.morrison@example.com" }, { ...CTX, list: [asking] }).errors.email, /answer them in Review requests/);
  assert.equal(inviteTargetOf([{ ...here, status: "revoked" }], { email: "kael.morrison@example.com", name: "Kael Morrison" }, NOW).kind, "again");
  assert.equal(checkInvite(INPUT, { ...CTX, list: [row({ id: "x" })], max: 1 }).errors.email, "A project can have up to 1 contributors.");
});

// ─────────────────────────── the changes ───────────────────────────

test("invitedRow: Invited with what it gives; a sample freelancer accepts on their own (D1)", () => {
  const v = checkInvite({ ...INPUT, email: "kael.morrison@example.com", access: "edit", modules: ["pcb"] }, CTX).value;
  const r = invitedRow("ctb_new", v, NOW);
  assert.equal(r.status, "invited");
  assert.equal(r.source, "invite");
  assert.equal(r.freelancerId, "kael");
  assert.equal(r.acceptsAt, NOW + ACCEPT_MS);
  assert.deepEqual(r.activity, [{ kind: "invited", at: NOW, by: "you", access: "edit" }]);
  assert.equal(nextAcceptAt([r]), NOW + ACCEPT_MS);
  assert.equal(acceptDue([r], NOW + ACCEPT_MS - 1), null);
  const [a] = acceptDue([r], NOW + ACCEPT_MS);
  assert.equal(a.status, "active");
  assert.equal(a.grantedAt, NOW + ACCEPT_MS);
  assert.equal(a.acceptsAt, undefined);
  const stranger = invitedRow("ctb_s", checkInvite(INPUT, CTX).value, NOW);
  assert.equal(stranger.acceptsAt, undefined, "an email nobody knows stays Invited");
});

test("reinvited: someone whose access ended is invited again on their own row, history kept", () => {
  const gone = row({ status: "revoked", access: "edit", modules: ["3d"], activity: [{ kind: "revoked", at: NOW - DAY, by: "you" }] });
  const v = checkInvite({ ...INPUT, email: "tanvir@example.com" }, { ...CTX, list: [gone] }).value;
  const r = reinvited(gone, v, NOW);
  assert.equal(r.id, gone.id);
  assert.equal(r.status, "invited");
  assert.equal(r.access, "view");
  assert.equal(r.modules, undefined);
  assert.equal(r.activity.length, 2);
});

test("granted: a view request becomes Active; an upgrade is said as one and only the ticked modules are editable", () => {
  const ask = row({ status: "requested", wantedAccess: "view", wanted: ["pcb"], requestNote: "Hi", requestedAt: NOW - HOUR });
  const g = granted(ask, { access: "view", modules: [] }, NOW);
  assert.equal(g.status, "active");
  assert.equal(g.access, "view");
  assert.equal(g.requestNote, undefined);
  assert.equal(g.activity.at(-1).kind, "granted");
  const up = row({ role: "editor", status: "requested", access: "view", wantedAccess: "edit", wanted: ["schematic", "pcb", "code"] });
  const u = granted(up, { access: "edit", modules: ["pcb", "schematic"] }, NOW);
  assert.deepEqual(u.modules, ["schematic", "pcb"]);
  assert.equal(u.activity.at(-1).kind, "upgraded");
  assert.equal(u.grantedAt, NOW);
});

test("declined: someone with access keeps it; anyone else is Declined", () => {
  assert.equal(declined(row({ status: "requested" }), NOW).status, "declined");
  const keeps = declined(row({ role: "editor", status: "requested", access: "view", wantedAccess: "edit" }), NOW);
  assert.equal(keeps.status, "active");
  assert.equal(keeps.access, "view");
  assert.equal(keeps.wantedAccess, undefined);
});

test("downgrade, revoke: what applies, and why the rest is greyed (G06)", () => {
  const edit = row({ status: "active", access: "edit", modules: ["schematic"] });
  assert.equal(downgradeBlock(edit, NOW), null);
  const d = downgraded(edit, NOW);
  assert.equal(d.access, "view");
  assert.equal(d.modules, undefined);
  assert.equal(downgradeBlock(d, NOW), "They already view only.");
  assert.equal(downgradeBlock({ ...edit, role: "coOwner", share: 10 }, NOW), "An Owner has full access.");
  assert.equal(downgradeBlock(row({ status: "revoked" }), NOW), "They have no access to change.");
  assert.equal(revokeBlock(edit, NOW), null);
  const r = revoked(edit, NOW);
  assert.equal(r.status, "revoked");
  assert.equal(revokeBlock(r, NOW), "They have no access to revoke.");
});

test("managed: level, modules and end date, each change on the timeline; nothing changed = the same row", () => {
  const t = row({ status: "active", access: "edit", modules: ["schematic", "pcb"] });
  assert.equal(managed(t, { access: "edit", modules: ["pcb", "schematic"], expiresAt: null }, NOW), t);
  const m = managed(t, { access: "edit", modules: ["schematic"], expiresAt: NOW + 5 * DAY }, NOW);
  assert.deepEqual(m.modules, ["schematic"]);
  assert.equal(m.expiresAt, NOW + 5 * DAY);
  assert.deepEqual(m.activity.map((e) => e.kind), ["modules", "expires"]);
  const v = managed(t, { access: "view", modules: ["schematic"], expiresAt: null }, NOW);
  assert.equal(v.access, "view");
  assert.equal(v.modules, undefined);
  assert.equal(v.activity.at(-1).kind, "downgraded");
  const ended = row({ status: "active", access: "view", expiresAt: NOW - DAY });
  assert.equal(canManage(ended, NOW), true, "an ended row can be given a later end");
  assert.equal(statusOf(managed(ended, { access: "view", modules: [], expiresAt: NOW + DAY }, NOW), NOW), "active");
  assert.equal(canManage(row({ status: "declined" }), NOW), false);
  assert.equal(canManage({ ...t, role: "coOwner", share: 10 }, NOW), false);
});

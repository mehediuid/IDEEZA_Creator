// The Super Admin's own Profile and Settings (owner 2026-12-22: the Figma's profile frame is a freelancer's
// portfolio, so keep what a super admin's should hold; settings as needed).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const a = await import("../../.tmp-test/lib/admin/admin-account.js");
const { EMPLOYEES } = await import("../../.tmp-test/lib/admin/payroll.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

test("ACC-1 the record is read back whole, and a broken one falls back to the sample", () => {
  assert.deepEqual(a.adminAccountOf(null), a.SAMPLE_ACCOUNT);
  assert.deepEqual(a.adminAccountOf(JSON.parse(JSON.stringify(a.SAMPLE_ACCOUNT))), a.SAMPLE_ACCOUNT);
  const bad = a.adminAccountOf({
    v: 1,
    email: "nope",
    profile: { name: "  ", photo: "http://x/y.jpg" },
    notices: { reports: { panel: "yes" } },
  });
  assert.equal(bad.email, a.SAMPLE_ACCOUNT.email);
  assert.equal(bad.profile.name, a.SAMPLE_PROFILE.name);
  assert.equal(bad.profile.photo, null);
  assert.deepEqual(bad.notices, a.DEFAULT_NOTICES);
  assert.ok(!EMPLOYEES.some((e) => e.name === a.SAMPLE_PROFILE.name), "not one of Payroll's people");
});

test("ACC-2 Edit Profile: name and designation are needed, a phone number has to be one", () => {
  const p = a.SAMPLE_PROFILE;
  assert.deepEqual(a.profileProblemsOf(p), {});
  assert.ok(a.profileProblemsOf({ ...p, name: " " }).name);
  assert.ok(a.profileProblemsOf({ ...p, designation: "" }).designation);
  assert.ok(a.profileProblemsOf({ ...p, phone: "call me" }).phone);
  assert.deepEqual(a.profileProblemsOf({ ...p, phone: "" }), {});
  assert.ok(a.sameProfile(p, { ...p, name: ` ${p.name} ` }));
  assert.equal(a.initialsOf("Zayan Mirza"), "ZM");
});

test("ACC-3 security: a new email, 2-step sign-in, other devices signed out", () => {
  assert.ok(a.emailProblem("", "a@b.co"));
  assert.ok(a.emailProblem("x@", "a@b.co"));
  assert.ok(a.emailProblem("A@B.co", "a@b.co"));
  assert.equal(a.emailProblem("c@d.co", "a@b.co"), null);
  const on = a.withTwoStep(a.SAMPLE_ACCOUNT, "SECRET", 5);
  assert.equal(on.twoStep.backup.length, 10);
  assert.deepEqual(a.adminAccountOf(JSON.parse(JSON.stringify(on))).twoStep, on.twoStep);
  const now = Date.UTC(2026, 11, 22);
  assert.equal(a.otherDevicesOf(a.SAMPLE_ACCOUNT, now).length, 2);
  assert.equal(a.otherDevicesOf(a.withoutDevices(a.SAMPLE_ACCOUNT, ["phone"]), now).length, 1);
});

test("ACC-4 one notice changes one channel", () => {
  const next = a.withNotice(a.SAMPLE_ACCOUNT, "reports", "email", true);
  assert.deepEqual(next.notices.reports, { panel: true, email: true });
  assert.deepEqual(next.notices.leave, a.SAMPLE_ACCOUNT.notices.leave);
});

test("ACC-5 Recent Activity is only what the Super Admin made, newest first", () => {
  const acts = a.activityOf(
    {
      journal: [
        { id: "1", number: "JRN-2026-0001", name: "x", maker: "super-admin", status: "posted", createdAt: 10 },
        { id: "2", number: null, name: "y", maker: "admin", status: "draft", createdAt: 11 },
        { id: "3", number: "RCV", name: "z", maker: "books", status: "posted", createdAt: null },
      ],
      blogs: [
        { id: "b1", title: "Mine", mine: true, status: "approved", createdAt: 30 },
        { id: "b2", title: "Theirs", mine: false, status: "approved", createdAt: 31 },
      ],
      news: [{ id: "n1", title: "Later", writer: "super", postedAt: 500 }],
      sends: [{ id: "d1", name: "Kurt Bates", owner: "super", files: [1, 2], at: 20 }],
    },
    100,
  );
  assert.deepEqual(
    acts.map((x) => x.words),
    ["Wrote “Mine”", "Sent 2 documents to Kurt Bates", "Made journal entry JRN-2026-0001"],
  );
});

test("ACC-6 the account menu opens both pages; the profile sells no skills", () => {
  const side = src("components/admin/admin-sidebar.tsx");
  for (const w of ["View Profile", "Settings", "Dark Mode"]) assert.ok(side.includes(`label: "${w}"`), w);
  const page = src("components/admin/account/profile-page.tsx");
  for (const w of ["Top Specialties", "Skill", "Agile Module"]) assert.ok(!page.includes(`"${w}`), w);
  assert.ok(!src("lib/admin/admin-account.ts").includes("password:"), "no password is kept");
});

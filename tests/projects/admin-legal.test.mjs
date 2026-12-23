// Super Admin › Legal (Figma Super Admin V2 › Legal): the agreements the creator side already names, their
// versions in one form and never repeated, Publish / Unpublish, New Agreement, Create Latest Version / Edit
// Version and their checks, and the pages drawn from the panel's own parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const L = await import("../../.tmp-test/lib/admin/legal.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");
const FILE = { key: "legal-x.pdf", name: "Terms.pdf", size: 262144 };

test("LEGAL-1 the agreements are the creator side's, by its names, and say where they show", () => {
  const rows = L.agreementsOf(L.EMPTY_LEGAL);
  assert.deepEqual(
    rows.map((a) => a.name),
    ["Terms & Conditions", "Privacy Policy", "Community Guidelines", "Copyright & DMCA Policy", "API License Agreement"],
  );
  const footer = src("components/landing/footer.tsx");
  for (const n of ["Privacy Policy", "Terms & Conditions", "Community Guidelines", "Copyright & DMCA Policy"])
    assert.ok(footer.includes(n), `${n} is the footer's word`);
  assert.ok(src("components/auth/sign-up-form.tsx").includes("Privacy policy and Terms and conditions"), "Sign up's consent names both");
  for (const a of rows) assert.ok(L.shownAtWords(a).startsWith("Shown at"), a.name);
  assert.deepEqual(
    rows.filter((a) => !a.published).map((a) => a.id),
    ["api"],
    "only the API agreement waits: no public API yet",
  );
});

test("LEGAL-2 versions: one form, never repeated, newest first, the latest in force", () => {
  for (const a of L.agreementsOf(L.EMPTY_LEGAL)) {
    const vs = L.versionsOf(L.EMPTY_LEGAL, a.id);
    assert.ok(vs.length >= 1);
    assert.equal(new Set(vs.map((v) => v.name)).size, vs.length, `${a.name}: no repeated version`);
    for (const v of vs) assert.match(v.name, /^v\d+\.\d+\.\d+$/);
    for (let i = 1; i < vs.length; i += 1) assert.ok(L.compareVersions(vs[i - 1].name, vs[i].name) > 0, "newest first");
    for (const v of vs) assert.equal(v.file, null, "samples keep no file");
  }
  const terms = L.versionsOf(L.EMPTY_LEGAL, "terms");
  assert.deepEqual(
    terms.map((v) => v.name),
    ["v1.4.0", "v1.3.0", "v1.2.0", "v1.1.0", "v1.0.0"],
  );
  assert.equal(L.latestOf(terms).createdOn, "2026-10-01", "the phone's Terms sheet says Updated Oct 1, 2026");
  const sheet = src("components/mobile/account/terms-sheet.tsx");
  assert.match(sheet, /inForceOf\(legalStoreOf\(.*\), "terms"\)/, "the phone's sheet draws the version in force");
  assert.deepEqual(L.inForceOf(L.EMPTY_LEGAL, "terms").version, L.latestOf(terms));
  assert.equal(L.versionName("V 1. 4. 0"), "v1.4.0", "the Figma's form reads as ours");
  assert.equal(L.versionName("1.5"), null);
  assert.equal(L.nextVersionName(terms), "v1.5.0");
  assert.equal(L.nextVersionName([]), "v1.0.0");
});

test("LEGAL-3 Create Latest Version: required fields, higher than the latest, empty later points left out", () => {
  const vs = L.versionsOf(L.EMPTY_LEGAL, "terms");
  let p = L.versionProblemsOf(L.newVersionForm(), vs, null);
  assert.ok(p.name && p.heading && p.description && p.file);
  assert.equal(L.versionHeldReason(p, false), "To create it, finish a version name, Point 01 and the PDF.");
  const good = {
    name: "1.5.0",
    points: [
      { heading: "Your account", description: "One account per person." },
      { heading: "", description: "" },
    ],
    file: FILE,
    sampleNoFile: false,
  };
  assert.equal(L.hasProblems(L.versionProblemsOf(good, vs, null)), false);
  assert.match(L.versionProblemsOf({ ...good, name: "v1.4.0" }, vs, null).name, /already exists/);
  assert.match(L.versionProblemsOf({ ...good, name: "v1.3.5" }, vs, null).name, /The latest is v1\.4\.0/);
  assert.ok(L.versionProblemsOf({ ...good, points: [...good.points, { heading: "Half", description: "" }] }, vs, null).later[2]);
  const v = L.versionOf(good, "terms", vs, null, "2026-12-22");
  assert.equal(v.name, "v1.5.0");
  assert.equal(v.points.length, 1, "the empty Point 02 is left out");
  const st = L.withVersion(L.EMPTY_LEGAL, v);
  assert.equal(L.latestOf(L.versionsOf(st, "terms")).name, "v1.5.0");
  assert.deepEqual(L.legalStoreOf(JSON.parse(JSON.stringify(st))), st);
});

test("LEGAL-4 Edit Version: a sample with no file may stay so; its own name is fine", () => {
  const vs = L.versionsOf(L.EMPTY_LEGAL, "terms");
  const v12 = vs.find((v) => v.name === "v1.2.0");
  const f = L.versionFormOf(v12);
  assert.equal(f.sampleNoFile, true);
  assert.equal(L.hasProblems(L.versionProblemsOf(f, vs, v12)), false);
  assert.match(L.versionProblemsOf({ ...f, name: "v1.3.0" }, vs, v12).name, /already exists/);
  const edited = L.versionOf({ ...f, points: [...f.points, { heading: "New", description: "A new point." }] }, "terms", vs, v12, "2026-12-22");
  assert.equal(edited.id, v12.id);
  assert.equal(edited.updatedOn, "2026-12-22");
  assert.match(L.pdfProblem({ name: "terms.docx", type: "application/msword", size: 10 }), /isn't a PDF/);
  assert.match(L.pdfProblem({ name: "big.pdf", type: "application/pdf", size: 6 * 1024 * 1024 }), /larger than 5 MB/);
  assert.equal(L.sizeWords(262144), "256 KB");
});

test("LEGAL-5 New Agreement and Publish", () => {
  const rows = L.agreementsOf(L.EMPTY_LEGAL);
  assert.match(L.agreementNameProblem("", rows), /Type the agreement's name/);
  assert.match(L.agreementNameProblem("privacy policy", rows), /already exists/);
  const a = L.newAgreementOf("Refund Policy", rows, "2026-12-22");
  assert.equal(a.id, "refund-policy");
  assert.equal(a.published, false);
  const st = L.withAgreement(L.EMPTY_LEGAL, a);
  assert.match(L.publishHeldOf(L.versionsOf(st, a.id)), /Create a version first/);
  assert.equal(L.publishHeldOf(L.versionsOf(st, "api")), null);
  const page = L.withPage(rows[0], { title: "Terms", doc: { type: "doc", content: [] } }, 5);
  assert.equal(page.updatedAt, 5);
  assert.equal(L.pageHeldReason(L.pageFormOf(rows[0]), L.pageFormOf(rows[0])), "Nothing changed yet.");
});

test("LEGAL-6 the pages: routes, Figma words, panel parts", () => {
  for (const r of ["legal/page.tsx", "legal/[agreementId]/page.tsx"]) assert.ok(existsSync(new URL(`../../src/app/(admin)/admin/${r}`, import.meta.url)), r);
  const page = src("components/admin/legal/legal-page.tsx");
  for (const w of ["Legal Agreements List", "Add New Agreement", "New Agreement", "Agreement Name", "Type legal name here", "Unpublish", "Publish", "LegalEditor"])
    assert.ok(page.includes(w), w);
  const editor = src("components/admin/legal/legal-editor.tsx");
  for (const w of ["Cancel", "Update", "body-editor", "Title"]) assert.ok(editor.includes(w), w);
  const list = src("components/admin/legal/versions-page.tsx");
  for (const w of ["Legal Agreements List", "Version List", "Create Latest Version", "No versions yet"]) assert.ok(list.includes(w), w);
  const dialog = src("components/admin/legal/version-dialog.tsx");
  for (const w of [
    "Create Latest Version",
    "Edit Version",
    "Version Name *",
    "Heading",
    "Description",
    "Add Another Point",
    "Upload PDF *",
    "Choose File",
    "Chosen File",
    "No file chosen",
    "Type version heading here",
    "Enter version description",
  ])
    assert.ok(dialog.includes(w), w);
  assert.ok(src("components/admin/legal/legal-parts.tsx").includes("Sample: no file kept"));
  // The Figma's rows: name, "Published" (nothing when not), ⋮ — no extra lines, no "Not published".
  assert.ok(!page.includes("Not published") && !page.includes("shownAtWords"), "no extra row lines");
  assert.ok(!list.includes("versionLineOf") && !list.includes(">Latest<"), "a version row is its name and ⋮");
  for (const f of ["legal-page", "legal-editor", "versions-page", "version-dialog", "legal-parts"]) {
    const s = src(`components/admin/legal/${f}.tsx`);
    assert.ok(!/font-normal|#[0-9a-f]{6}\b|gradient|backdrop-blur/i.test(s), `${f}: DS values only`);
    assert.ok(!/<button|<select\b|text-\[|leading-\[|tracking-\[/.test(s), `${f}: DS controls and type only`);
    assert.ok(!/Prototype only: (?:publishing|it stays)/.test(s), `${f}: no extra notes`);
  }
});

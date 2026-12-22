// Super Admin › Authority Content (Figma Super Admin V2 › Authority Content, 2482:64091): samples made from
// what IDEEZA already says, the search and Category filter, Add (publishes), Edit, Publish and Delete, the
// View's categories, versions and drafts, its PDF, and the pages drawn from the panel's own parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const A = await import("../../.tmp-test/lib/admin/authority.js");
const L = await import("../../.tmp-test/lib/admin/legal.js");
const { FAQS } = await import("../../.tmp-test/lib/support/faq.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");
const NOW = new Date(2026, 11, 22, 12, 0).getTime();
const ROWS = A.contentsOf(A.EMPTY_AUTHORITY);
const FORM = { question: "Can I export my data?", category: "security", description: "Yes. Settings › Download your information." };

test("AUTH-1 samples: Help's and Legal's own words, no duplicates, nothing after today, API as Drafts", () => {
  assert.ok(ROWS.length >= 20 && ROWS.length <= 30, String(ROWS.length));
  assert.equal(new Set(ROWS.map((c) => c.id)).size, ROWS.length);
  assert.equal(new Set(ROWS.map((c) => `${c.category}:${c.question}`)).size, ROWS.length);
  for (const c of ROWS) {
    assert.ok(c.createdAt <= c.updatedAt && c.updatedAt <= NOW, c.id);
    assert.doesNotMatch(`${c.question} ${c.description}`, /lorem|undefined/i);
    assert.ok(c.question.length <= A.QUESTION_MAX && c.description.length <= A.DESCRIPTION_MAX, c.id);
  }
  for (const c of ROWS.filter((x) => x.category === "faq")) assert.ok(FAQS.some((f) => f.q === c.question && f.a === c.description), c.question);
  for (const id of ["privacy", "terms", "community", "dmca"]) {
    const inForce = L.latestOf(L.versionsOf(L.EMPTY_LEGAL, id));
    assert.deepEqual(
      ROWS.filter((c) => c.category === id).map((c) => ({ heading: c.question, description: c.description })),
      inForce.points,
    );
  }
  assert.ok(ROWS.filter((c) => c.category === "api").every((c) => c.status === "draft"));
  assert.ok(ROWS.some((c) => c.status === "published") && ROWS.filter((c) => c.category === "api").length >= 2);
});

test("AUTH-2 one category list, by Legal's names; each frame's order", () => {
  assert.deepEqual(
    A.CATEGORIES.map((c) => c.name),
    ["FAQ", "Privacy Policy", "Terms & Conditions", "Security Questions", "API License Agreement", "Community Guidelines", "Copyright & DMCA Policy"],
  );
  assert.deepEqual(
    A.VIEW_CATEGORIES.map((c) => c.name),
    ["Privacy Policy", "Terms & Conditions", "API License Agreement", "Community Guidelines", "Copyright & DMCA Policy", "FAQ", "Security Questions"],
  );
  assert.deepEqual(A.CATEGORIES.filter((c) => c.legal).map((c) => c.id).sort(), L.SAMPLE_AGREEMENTS.map((a) => a.id).sort());
});

test("AUTH-3 search and Category narrow the list, newest first; the ⋮ rows by status; the dates", () => {
  const all = A.filterContents(ROWS, A.NO_AUTHORITY_FILTERS);
  assert.equal(all.length, ROWS.length);
  for (let i = 1; i < all.length; i += 1) assert.ok(all[i - 1].createdAt >= all[i].createdAt);
  assert.deepEqual(A.filterContents(ROWS, { q: " PASSWORD forgot ", category: null }).map((c) => c.id), ["security-forgot"]);
  assert.ok(A.filterContents(ROWS, { q: "", category: "terms" }).every((c) => c.category === "terms"));
  assert.equal(A.filterContents(ROWS, { q: "password", category: "terms" }).length, 0);
  assert.deepEqual(A.actionsOf({ status: "published" }), ["view", "edit", "delete"]);
  assert.deepEqual(A.actionsOf({ status: "draft" }), ["publish", "view", "edit", "delete"]);
  assert.match(A.dateTimeWords(new Date(2026, 8, 8, 15, 5).getTime()), /8-Sep-2026 \| 03:05 PM$/);
  assert.match(A.dateTimeWords(new Date(2026, 8, 8, 0, 10).getTime()), /\| 12:10 AM$/);
});

test("AUTH-4 Add: every field is needed, no question twice in a category, and it is Published", () => {
  assert.equal(A.heldReasonOf(A.EMPTY_CONTENT_FORM, ROWS, null), "Type the question.");
  assert.equal(A.heldReasonOf({ ...FORM, category: null }, ROWS, null), "Select the category.");
  assert.equal(A.heldReasonOf({ ...FORM, description: "  " }, ROWS, null), "Type the description.");
  assert.match(A.heldReasonOf({ ...FORM, question: "what is  2-step sign-in?" }, ROWS, null), /Security Questions already has this question/);
  assert.equal(A.withNewContent(A.EMPTY_AUTHORITY, A.EMPTY_CONTENT_FORM, NOW), null);
  const made = A.withNewContent(A.EMPTY_AUTHORITY, FORM, NOW);
  assert.equal(made.content.status, "published");
  assert.equal(A.filterContents(A.contentsOf(made.store), A.NO_AUTHORITY_FILTERS)[0].id, made.content.id, "the newest is first");
  assert.deepEqual(A.authorityStoreOf(JSON.parse(JSON.stringify(made.store))), made.store);
  const again = A.withNewContent(made.store, { ...FORM, question: "Another?" }, NOW);
  assert.notEqual(again.content.id, made.content.id);
});

test("AUTH-5 Edit, Publish, Delete", () => {
  const c = ROWS.find((x) => x.id === "security-lock");
  assert.equal(A.heldReasonOf(A.formOf(c), ROWS, c), "Nothing changed yet.");
  assert.equal(A.withEditedContent(A.EMPTY_AUTHORITY, c.id, A.formOf(c), NOW), null);
  const edited = A.withEditedContent(A.EMPTY_AUTHORITY, c.id, { ...A.formOf(c), question: "Why is my code on hold?" }, NOW);
  const row = A.contentOf(A.contentsOf(edited), c.id);
  assert.equal(row.question, "Why is my code on hold?");
  assert.equal(row.status, "draft", "editing doesn't publish");
  assert.equal(row.updatedAt, NOW);
  assert.equal(row.createdAt, c.createdAt);
  const live = A.contentOf(A.contentsOf(A.withPublished(edited, c.id, NOW + 5)), c.id);
  assert.equal(live.status, "published");
  assert.equal(live.updatedAt, NOW + 5);
  const less = A.contentsOf(A.withoutContent(edited, c.id));
  assert.equal(less.length, ROWS.length - 1);
  assert.equal(A.contentOf(less, c.id), null);
  assert.deepEqual(A.authorityStoreOf("nonsense"), A.EMPTY_AUTHORITY);
  assert.deepEqual(A.authorityStoreOf({ v: 1, added: [{ id: "x" }], edits: { y: 1 }, deleted: [2], published: { z: "no" } }), A.EMPTY_AUTHORITY);
});

test("AUTH-6 the View: its category with the content unfolded, Legal's versions, drafts only when viewed", () => {
  const p = A.contentOf(ROWS, "privacy-3");
  const v = A.viewOf(ROWS, p, L.EMPTY_LEGAL);
  assert.equal(v.category.name, "Privacy Policy");
  assert.equal(v.openId, "privacy-3");
  assert.equal(v.version.name, "v1.2.0");
  assert.deepEqual(v.versions.map((x) => x.name), ["v1.2.0", "v1.1.0", "v1.0.0"]);
  const old = A.viewOf(ROWS, p, L.EMPTY_LEGAL, null, "v1.0.0");
  assert.equal(old.points.length, 2);
  assert.equal(old.openId, old.points[0].id);
  const faq = A.viewOf(ROWS, p, L.EMPTY_LEGAL, A.categoryOf("faq"));
  assert.equal(faq.version, null);
  assert.deepEqual(faq.versions, []);
  assert.equal(faq.openId, faq.points[0].id);
  const draft = A.contentOf(ROWS, "security-lock");
  assert.equal(A.viewOf(ROWS, draft, L.EMPTY_LEGAL).points.filter((x) => x.draft).length, 1);
  assert.ok(A.viewOf(ROWS, p, L.EMPTY_LEGAL, A.categoryOf("security")).points.every((x) => !x.draft));
  assert.equal(A.viewOf(ROWS, p, L.EMPTY_LEGAL, A.categoryOf("api")).points.length, 0);
});

test("AUTH-7 the PDF: what is shown, numbered, whole words, drafts left out", () => {
  const text = (v) => new TextDecoder().decode(A.viewPdf(v, "2026-12-22"));
  const v = A.viewOf(ROWS, A.contentOf(ROWS, "security-lock"), L.EMPTY_LEGAL);
  const pdf = text(v);
  assert.ok(pdf.startsWith("%PDF-1.4") && pdf.endsWith("%%EOF"));
  assert.ok(pdf.includes("1. What makes a strong password?"));
  assert.ok(!pdf.includes("Why do I have to wait"), "the draft isn't in it");
  assert.ok(!/[^~]~\) Tj/.test(pdf), "no line is cut");
  const privacy = A.viewOf(ROWS, A.contentOf(ROWS, "privacy-3"), L.EMPTY_LEGAL);
  assert.ok(text(privacy).includes("Settings > Download your information"));
  assert.equal(A.pdfNameOf(privacy, "2026-12-22"), "ideeza-privacy-policy-v1.2.0-2026-12-22.pdf");
  assert.equal(A.pdfHeldOf(privacy), null);
  const api = A.viewOf(ROWS, A.contentOf(ROWS, "api-1"), L.EMPTY_LEGAL);
  assert.equal(A.pdfHeldOf(api), "Nothing is published here yet.");
  assert.ok(A.wrapWords("a".repeat(300), 120).every((l) => l.length <= 120));
  assert.deepEqual(A.wrapWords("one two\nthree", 120), ["one two", "three"]);
});

test("AUTH-8 the pages: routes, the Figma's words, panel parts, no line under the title", () => {
  for (const r of ["authority-content/page.tsx", "authority-content/[id]/page.tsx"]) assert.ok(existsSync(new URL(`../../src/app/(admin)/admin/${r}`, import.meta.url)), r);
  const page = src("components/admin/authority/authority-page.tsx");
  for (const w of ["Search by content name", "Add New Content", "Created Date", "Last Updated", "Delete Content?", "Yes, Delete", "Content Published", "DataTable", "Pager", "FilterMenu"])
    assert.ok(page.includes(w), w);
  assert.ok(!/PageHeader[^>]*(description|subtitle)=/.test(page));
  const dialog = src("components/admin/authority/content-dialog.tsx");
  for (const w of ["Add New Authority Content", "Edit Authority Content", "Type question here", "Select the category", "Enter content description", "Publish", "Update", "HeldButton"])
    assert.ok(dialog.includes(w), w);
  const view = src("components/admin/authority/authority-view.tsx");
  for (const w of ["Breadcrumb", "Download PDF", "aria-expanded", "useLegal", "SelectMenu"]) assert.ok(view.includes(w), w);
  for (const f of ["authority-page", "content-dialog", "authority-view", "authority-parts"])
    assert.doesNotMatch(src(`components/admin/authority/${f}.tsx`), /<(button|input|select|textarea)\b|style=|#[0-9a-f]{6}\b/, f);
});

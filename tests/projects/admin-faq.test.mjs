// Super Admin › FAQ (Figma Super Admin V2 › FAQ, 17488:223561): Help's questions sorted into categories,
// the admin's changes kept in this browser and read by Help (faqsWith), the rules of the forms, and the
// page drawn from the panel's own parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const Q = await import("../../.tmp-test/lib/support/faq.js");
const A = await import("../../.tmp-test/lib/admin/faq.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const doc = (text) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });
const qa = (q, a, title = "") => ({ q, title, doc: doc(a) });

test("FAQ-1 every Help question sits in exactly one sample category, and Help reads them all with no record", () => {
  const ids = Q.FAQ_CATEGORIES.flatMap((c) => c.questions);
  assert.equal(new Set(ids).size, ids.length, "no question twice");
  assert.deepEqual([...ids].sort(), Q.FAQS.map((f) => f.id).sort(), "every FAQ in a category");
  assert.equal(new Set(Q.FAQ_CATEGORIES.map((c) => c.name)).size, Q.FAQ_CATEGORIES.length, "one name each");
  const help = Q.faqsWith(null);
  assert.equal(help.length, Q.FAQS.length);
  assert.deepEqual(help.map((f) => f.id), ids, "in the categories' order");
  for (const f of help) assert.deepEqual(f, Q.FAQS.find((x) => x.id === f.id), "a sample is Help's own, its link kept");
});

test("FAQ-2 the record reads back only what it can, and junk is the samples", () => {
  assert.deepEqual(Q.faqRecordOf("x"), Q.NO_FAQ_RECORD);
  const r = Q.faqRecordOf({ layout: [{ id: "a", name: "A", questions: ["credits", "credits", 4] }, { id: "a", name: "dup", questions: [] }, "x"], written: { credits: { q: "New?", title: 3, doc: "nope" }, bad: { q: "" } } });
  assert.deepEqual(r.layout, [{ id: "a", name: "A", questions: ["credits"] }]);
  assert.deepEqual(Object.keys(r.written), ["credits"]);
  assert.equal(r.written.credits.title, "");
  assert.deepEqual(r.written.credits.doc, { type: "doc", content: [] });
});

test("FAQ-3 a new category with its questions goes to the top and is what Help shows first", () => {
  const r0 = Q.NO_FAQ_RECORD;
  const draft = { name: "The phone app", qas: [qa("Can I build on the phone?", "Yes, on the AI tab.", "On the phone"), A.EMPTY_QA] };
  assert.equal(A.heldWords(A.newFaqProblemsOf(r0, draft)), null, "a blank extra block never holds Save");
  const made = A.withNewCategory(r0, draft);
  assert.ok(made);
  const cats = A.categoriesOf(made.record);
  assert.equal(cats[0].name, "The phone app");
  assert.equal(cats[0].questions.length, 1, "the blank block is left out");
  const help = Q.faqsWith(made.record);
  assert.equal(help.length, Q.FAQS.length + 1);
  assert.equal(help[0].q, "Can I build on the phone?");
  assert.equal(help[0].title, "On the phone");
  assert.ok(help[0].doc, "Help gets the written answer to draw");
  assert.match(help[0].a, /On the phone Yes, on the AI tab\./, "search reads the title and the answer's words");
  assert.ok(Q.searchFaqs(help, "AI tab phone").some((f) => f.id === help[0].id));
});

test("FAQ-4 the forms hold with a reason: a name, a unique name, a question and its answer", () => {
  const r0 = Q.NO_FAQ_RECORD;
  assert.equal(A.heldWords(A.newFaqProblemsOf(r0, A.EMPTY_NEW_FAQ)), A.PROBLEM.name);
  assert.equal(A.newFaqProblemsOf(r0, { name: "getting STARTED ", qas: [qa("Q?", "A")] }).name, A.PROBLEM.nameTaken);
  const noAnswer = A.newFaqProblemsOf(r0, { name: "New", qas: [{ q: "Q?", title: "", doc: { type: "doc", content: [] } }] });
  assert.equal(noAnswer.qas[0].doc, A.PROBLEM.doc);
  assert.match(A.heldWords(noAnswer), /^Question 1: Write the answer\.$/);
  assert.equal(A.withNewCategory(r0, { name: "", qas: [qa("Q?", "A")] }), null);
  assert.ok(A.filledQa(qa("Q?", "A")) && !A.filledQa(qa("Q?", "")) && A.blankQa(A.EMPTY_QA));
  assert.equal(A.nameProblemOf(r0, "Getting started", "getting-started"), null, "renaming to its own name is fine");
});

test("FAQ-5 edit, rename, add and delete change exactly what Help shows; a sample's link stays", () => {
  let r = Q.NO_FAQ_RECORD;
  r = A.editedQuestion(r, "credits", qa("What do credits buy?", "AI work, priced before it runs."));
  let help = Q.faqsWith(r);
  const credits = help.find((f) => f.id === "credits");
  assert.equal(credits.q, "What do credits buy?");
  assert.deepEqual(credits.link, Q.FAQS.find((f) => f.id === "credits").link, "the link stays");
  r = A.renamedCategory(r, "ai-credits", "Credits");
  assert.equal(A.categoriesOf(r).find((c) => c.id === "ai-credits").name, "Credits");
  assert.equal(A.renamedCategory(r, "ai-credits", "Plans and pricing"), null, "a name another category has");
  const added = A.withNewQuestions(r, "ai-credits", [qa("Do credits expire?", "Free's never do.")]);
  r = added.record;
  assert.deepEqual(A.categoriesOf(r).find((c) => c.id === "ai-credits").questions.map((q) => q.id), ["credits", added.ids[0]]);
  r = A.withoutQuestion(r, "shipping");
  help = Q.faqsWith(r);
  assert.ok(!help.some((f) => f.id === "shipping"));
  assert.ok(help.some((f) => f.q === "Do credits expire?"));
  r = A.withoutCategory(r, "ai-credits");
  help = Q.faqsWith(r);
  assert.ok(!help.some((f) => f.id === "credits" || f.q === "Do credits expire?"), "a category goes with its questions");
  assert.equal(r.written.credits, undefined, "and their words");
  assert.equal(help.length, Q.FAQS.length - 2);
});

test("FAQ-6 new ids never reuse one in use, and the empty card says how to add", () => {
  const made = A.withNewCategory(Q.NO_FAQ_RECORD, { name: "X", qas: [qa("A?", "a"), qa("B?", "b")] });
  assert.deepEqual(A.categoriesOf(made.record)[0].questions.map((q) => q.id), ["faq-1", "faq-2"]);
  assert.deepEqual(A.nextQuestionIds(made.record, 1), ["faq-3"]);
  assert.equal(A.nextCategoryId(made.record), "category-2");
  const empty = { id: "e", name: "Empty", questions: [] };
  assert.match(A.previewLineOf(empty), /Add FAQ/);
  assert.equal(A.previewLineOf(A.categoriesOf(Q.NO_FAQ_RECORD)[0]), `Question: ${Q.FAQS[0].q}`);
});

test("FAQ-7 Help reads the admin's record and draws a written answer with the blog's renderer", () => {
  const screen = src("components/mobile/help/faq-screen.tsx");
  assert.match(screen, /useStoredKey\(FAQ_ADMIN_KEY\)/);
  assert.match(screen, /faqsWith\(faqRecordOf\(/);
  assert.match(screen, /<ArticleBody doc=\{f\.doc\}/);
  assert.match(src("components/mobile/help/faq-list.tsx"), /answer\?\.\(f\) \?\? <p className=\{T\.body\}>\{f\.a\}<\/p>/);
  assert.match(src("components/admin/faq/use-admin-faq.ts"), /slot<FaqRecord>\(FAQ_ADMIN_KEY, faqRecordOf\)/);
});

test("FAQ-8 the page keeps the Figma's words and the panel's parts", () => {
  const page = src("components/admin/faq/faq-page.tsx");
  const dialog = src("components/admin/faq/add-faq-dialog.tsx");
  const block = src("components/admin/faq/qa-editor.tsx");
  for (const w of ["All FAQ List", "Add New FAQ", "Answer:", "Yes, Delete", "Are you sure you want to delete this FAQ?", "Do you want to delete this FAQ category with its questions?", 'label: "Edit"', 'label: "Delete"', 'label: "Add FAQ"', "Sample FAQs"]) assert.ok(page.includes(w), w);
  for (const w of ["Add FAQ", "Add Category", "Type a name", "Cancel", "Save"]) assert.ok(dialog.includes(w), w);
  for (const w of ["Type your question here", '"Title"', "Add Q&amp;A", ". Question"]) assert.ok(block.includes(w), w);
  assert.match(block, /import\("@\/components\/blog\/editor\/body-editor"\)/, "the creator blog's editor");
  assert.match(page, /<ConfirmDialog/);
  assert.match(page, /usePostToast/);
  assert.match(page, /usePagedBy\(categories, CATEGORIES_A_PAGE/);
  assert.match(page, /<StateCard/);
  assert.match(page, /<Skeleton/);
  assert.equal(A.CATEGORIES_A_PAGE, 7);
  for (const s of [page, dialog, block]) {
    assert.doesNotMatch(s, /font-normal|#[0-9a-fA-F]{3,6}\b|rgba?\(/, "DS values only");
    assert.doesNotMatch(s, /No any/);
    assert.doesNotMatch(s, /<(?:button|input|select|textarea)\b/, "DS controls only, no hand-drawn ones");
    assert.doesNotMatch(s, /(?:text|leading|tracking)-\[/, "DS type pairs only");
    assert.doesNotMatch(s, /Prototype only<|description=|Rename the category|hint:/, "nothing the Figma doesn't draw");
  }
});

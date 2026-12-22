// Super Admin › FAQ (Figma Super Admin V2 › FAQ, 17488:223561): the questions creators read in Help
// (/m/help), sorted into categories, written and kept by the IDEEZA team.
//
// The questions are Help's own (lib/support/faq.ts FAQS), sorted into the categories named there
// (FAQ_CATEGORIES); what the admin adds, edits, renames, deletes or reorders here is kept in this
// browser's ideeza:admin:faq record and is exactly what Help shows (faqsWith). Prototype only: a real
// FAQ would live on the server.
//
// A category holds numbered questions; each question has its words, an optional answer title (the
// Figma's "Title" over the answer) and the answer itself, written in the creator blog's editor. A sample
// question nobody has changed keeps its plain answer and its link (the screen that does it); an edited
// one keeps the link too.
//
// Rules (what is held and why):
// - A category needs a name ("Add Category *"), at most CATEGORY_NAME_MAX letters, not one another
//   category already has (two cards with one name can't be told apart).
// - A question needs its words and an answer (Help shows nothing for an empty one); a Q&A block nobody
//   typed in is left out on Save, so a stray "+ Add Q&A" never holds the form.
// - Deleting a category deletes its questions; deleting a category's last question leaves the category,
//   empty, until a question is added or the category is deleted.
//
// Relative imports only (node:test loads this).

import { isEmptyDoc, normalizeDoc, sameDoc } from "../blog/doc";
import { EMPTY_DOC, type BlogDoc, type BlogNode } from "../blog/types";
import { FAQS, FAQ_ADMIN_KEY, FAQ_CATEGORIES, NO_FAQ_RECORD, faqItemOf, faqRecordOf, type FaqCategory, type FaqRecord } from "../support/faq";

export { FAQ_ADMIN_KEY, NO_FAQ_RECORD, faqRecordOf, type FaqRecord };

export const CATEGORY_NAME_MAX = 80;
export const QUESTION_MAX = 300;
export const ANSWER_TITLE_MAX = 120;
/** Categories a page (the Figma's seven cards). */
export const CATEGORIES_A_PAGE = 7;

// ── The page's categories ────────────────────────────────────────────────────

export type AdminFaq = {
  id: string;
  q: string;
  /** The answer's title ("" when none). */
  title: string;
  /** The answer as the editor keeps it; a sample nobody changed is its plain words in one paragraph. */
  doc: BlogDoc;
  /** The answer in plain words. */
  a: string;
  /** The screen that does it (a sample's). */
  link: { label: string; href: string } | null;
  /** Written or changed here. */
  written: boolean;
};

export type AdminFaqCategory = { id: string; name: string; questions: AdminFaq[] };

/** Plain words as an answer the editor can open: one paragraph. */
export function docOfText(text: string): BlogDoc {
  const t = text.trim();
  if (!t) return EMPTY_DOC;
  const para: BlogNode = { type: "paragraph", content: [{ type: "text", text: t }] };
  return { type: "doc", content: [para] };
}

export const layoutOf = (r: FaqRecord): readonly FaqCategory[] => r.layout ?? FAQ_CATEGORIES;

/** Every category as the page shows it, in the admin's order. */
export function categoriesOf(r: FaqRecord): AdminFaqCategory[] {
  return layoutOf(r).map((c) => ({
    id: c.id,
    name: c.name,
    questions: c.questions
      .map((id): AdminFaq | null => {
        const item = faqItemOf(id, r);
        if (!item) return null;
        const w = r.written[id];
        return {
          id,
          q: item.q,
          title: w?.title ?? "",
          doc: w ? w.doc : docOfText(item.a),
          a: item.a,
          link: item.link ?? null,
          written: !!w,
        };
      })
      .filter((x): x is AdminFaq => x !== null),
  }));
}

export const questionCount = (r: FaqRecord) => categoriesOf(r).reduce((n, c) => n + c.questions.length, 0);

// ── Forms ────────────────────────────────────────────────────────────────────

export type QaDraft = { q: string; title: string; doc: BlogDoc };
export const EMPTY_QA: QaDraft = { q: "", title: "", doc: EMPTY_DOC };

export const qaOf = (f: AdminFaq): QaDraft => ({ q: f.q, title: f.title, doc: f.doc });

/** Nothing typed in it at all. */
export const blankQa = (d: QaDraft) => !d.q.trim() && !d.title.trim() && isEmptyDoc(d.doc);
/** The question and the answer are there (the Figma's "+ Add Q&A" lights up then). */
export const filledQa = (d: QaDraft) => !!d.q.trim() && !isEmptyDoc(d.doc);
export const sameQa = (a: QaDraft, b: QaDraft) => a.q === b.q && a.title === b.title && sameDoc(normalizeDoc(a.doc), normalizeDoc(b.doc));

export type QaProblems = Partial<Record<"q" | "doc" | "title", string>>;

export const PROBLEM = {
  name: "Type the category's name.",
  nameTaken: "Another category already has this name.",
  nameLong: `Keep the name under ${CATEGORY_NAME_MAX} letters.`,
  q: "Type the question.",
  qLong: `Keep the question under ${QUESTION_MAX} letters.`,
  doc: "Write the answer.",
  title: `Keep the title under ${ANSWER_TITLE_MAX} letters.`,
  none: "Add at least one question with its answer.",
} as const;

export function qaProblemsOf(d: QaDraft): QaProblems {
  const out: QaProblems = {};
  if (!d.q.trim()) out.q = PROBLEM.q;
  else if (d.q.trim().length > QUESTION_MAX) out.q = PROBLEM.qLong;
  if (d.title.trim().length > ANSWER_TITLE_MAX) out.title = PROBLEM.title;
  if (isEmptyDoc(d.doc)) out.doc = PROBLEM.doc;
  return out;
}

const fold = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();

/** What is wrong with a category's name; `except` is the category being renamed. */
export function nameProblemOf(r: FaqRecord, name: string, except?: string): string | null {
  const n = name.trim();
  if (!n) return PROBLEM.name;
  if (n.length > CATEGORY_NAME_MAX) return PROBLEM.nameLong;
  if (layoutOf(r).some((c) => c.id !== except && fold(c.name) === fold(n))) return PROBLEM.nameTaken;
  return null;
}

export type NewFaqDraft = { name: string; qas: QaDraft[] };
export const EMPTY_NEW_FAQ: NewFaqDraft = { name: "", qas: [EMPTY_QA] };

/** The dialog's problems: its name, and every block someone typed in (blank ones are left out). */
export function newFaqProblemsOf(r: FaqRecord, d: NewFaqDraft): { name: string | null; qas: QaProblems[]; none: string | null } {
  const kept = d.qas.filter((q) => !blankQa(q));
  return {
    name: nameProblemOf(r, d.name),
    qas: d.qas.map((q, i) => (blankQa(q) && (i > 0 || kept.length > 0) ? {} : qaProblemsOf(q))),
    none: kept.length === 0 ? PROBLEM.none : null,
  };
}

export const hasProblems = (p: { name: string | null; qas: QaProblems[]; none: string | null }) => !!p.name || !!p.none || p.qas.some((q) => Object.keys(q).length > 0);

/** Why Save can't go yet, in one line (the held button's reason). */
export function heldWords(p: { name: string | null; qas: QaProblems[]; none: string | null }): string | null {
  if (p.name) return p.name;
  if (p.none) return p.none;
  const i = p.qas.findIndex((q) => Object.keys(q).length > 0);
  if (i < 0) return null;
  const q = p.qas[i];
  return `Question ${i + 1}: ${q.q ?? q.doc ?? q.title}`;
}

// ── Changes ──────────────────────────────────────────────────────────────────

const used = (r: FaqRecord) => new Set([...FAQS.map((f) => f.id), ...Object.keys(r.written), ...layoutOf(r).flatMap((c) => c.questions)]);

/** The next new question's id: faq-1, faq-2 … */
export function nextQuestionIds(r: FaqRecord, n: number): string[] {
  const taken = used(r);
  const out: string[] = [];
  for (let i = 1; out.length < n; i += 1) {
    const id = `faq-${i}`;
    if (!taken.has(id)) out.push(id);
  }
  return out;
}

export function nextCategoryId(r: FaqRecord): string {
  const taken = new Set(layoutOf(r).map((c) => c.id));
  for (let i = 1; ; i += 1) if (!taken.has(`category-${i}`)) return `category-${i}`;
}

const writtenOf = (d: QaDraft) => ({ q: d.q.trim(), title: d.title.trim(), doc: normalizeDoc(d.doc) });
const withLayout = (r: FaqRecord, layout: FaqCategory[]): FaqRecord => ({ ...r, layout });
const copyLayout = (r: FaqRecord) => layoutOf(r).map((c) => ({ ...c, questions: [...c.questions] }));

/** A new category with its questions, at the top (the newest first, where the admin sees it). Null
 *  when the form still has a problem. */
export function withNewCategory(r: FaqRecord, d: NewFaqDraft): { record: FaqRecord; id: string } | null {
  if (hasProblems(newFaqProblemsOf(r, d))) return null;
  const qas = d.qas.filter((q) => !blankQa(q));
  const ids = nextQuestionIds(r, qas.length);
  const id = nextCategoryId(r);
  const written = { ...r.written };
  qas.forEach((q, i) => (written[ids[i]] = writtenOf(q)));
  return { record: { ...withLayout(r, [{ id, name: d.name.trim(), questions: ids }, ...copyLayout(r)]), written }, id };
}

export function renamedCategory(r: FaqRecord, categoryId: string, name: string): FaqRecord | null {
  if (nameProblemOf(r, name, categoryId)) return null;
  const layout = copyLayout(r);
  const c = layout.find((x) => x.id === categoryId);
  if (!c) return null;
  c.name = name.trim();
  return withLayout(r, layout);
}

/** A category and its questions gone. */
export function withoutCategory(r: FaqRecord, categoryId: string): FaqRecord {
  const layout = copyLayout(r);
  const gone = layout.find((c) => c.id === categoryId);
  if (!gone) return r;
  const written = { ...r.written };
  for (const q of gone.questions) delete written[q];
  return { ...withLayout(r, layout.filter((c) => c.id !== categoryId)), written };
}

/** New questions at the end of a category. Null when one still has a problem. */
export function withNewQuestions(r: FaqRecord, categoryId: string, drafts: readonly QaDraft[]): { record: FaqRecord; ids: string[] } | null {
  if (!drafts.length || drafts.some((d) => Object.keys(qaProblemsOf(d)).length > 0)) return null;
  const layout = copyLayout(r);
  const c = layout.find((x) => x.id === categoryId);
  if (!c) return null;
  const ids = nextQuestionIds(r, drafts.length);
  c.questions = [...c.questions, ...ids];
  const written = { ...r.written };
  drafts.forEach((d, i) => (written[ids[i]] = writtenOf(d)));
  return { record: { ...withLayout(r, layout), written }, ids };
}

/** A question's new words. Null when it still has a problem. */
export function editedQuestion(r: FaqRecord, id: string, d: QaDraft): FaqRecord | null {
  if (Object.keys(qaProblemsOf(d)).length > 0) return null;
  if (!layoutOf(r).some((c) => c.questions.includes(id))) return null;
  return { ...r, written: { ...r.written, [id]: writtenOf(d) } };
}

export function withoutQuestion(r: FaqRecord, id: string): FaqRecord {
  const layout = copyLayout(r).map((c) => ({ ...c, questions: c.questions.filter((q) => q !== id) }));
  const written = { ...r.written };
  delete written[id];
  return { ...withLayout(r, layout), written };
}

// ── Words ────────────────────────────────────────────────────────────────────

export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

/** The grey line on a closed card: the first question (the Figma's "Question- …"). */
export const previewLineOf = (c: AdminFaqCategory) => (c.questions[0] ? `Question: ${c.questions[0].q}` : "No questions yet. Add one from ⋮ › Add FAQ.");

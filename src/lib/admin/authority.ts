// Super Admin › Authority Content (Figma Super Admin V2 › Authority Content, 2482:64091): the questions and
// points IDEEZA answers for, one row each — a Question, its Category and a Description — Published or Draft,
// and the View that shows a category's contents as numbered points.
//
// The samples are what IDEEZA already says, never invented words:
// - the legal categories' contents are the points of each agreement's version in force on Super Admin › Legal,
//   as its record stands (a new or edited version's points are the contents here), created the day the
//   version that brought the point in was; Drafts while Legal has the agreement unpublished;
// - the FAQ's are Help's own questions and answers as Super Admin › FAQ left them (lib/support/faq.ts);
// - the Security Questions say what sign-in really does (lib/account/auth.ts, lib/account/security.ts).
// API License Agreement contents are Drafts: Legal has that agreement unpublished (no public API yet).
//
// Decisions where the Figma's frames disagree or say nothing:
// - One category list: Legal's names for its five agreements (the Figma's "Privacy & Policy", "DMCA Policy"
//   and "Copyright & DCMA Policy" are those), Terms & Conditions in the form and filter too, FAQ and Security
//   Questions in the View too. Each list keeps its own frame's order.
// - The Add dialog's button is "Publish", so a new content is Published at once. Drafts are the samples'.
// - All three fields are required (the Figma lights Publish with an empty Description, which would open as
//   an empty point). One category doesn't hold the same question twice.
// - The newest version's points are the category's published contents; an older version shows the points
//   Legal keeps for it. A draft shows only while it is the one being viewed, and is never in the PDF.
// - "Last Updated" moves when a content is edited or published.
//
// Prototype only: what is added, edited, deleted or published here stays in this browser.
//
// Relative imports only (node:test loads this).

import { dayKey, type DayKey } from "../blog/date-range";
import { NO_FAQ_RECORD, faqsWith, type FaqRecord } from "../support/faq";
import { TWO_STEP_LOCK_MS, TWO_STEP_TRIES, BACKUP_COUNT } from "../account/security";
import { PASSWORD_MIN } from "../account/auth";
import { unit } from "./dashboard-data";
import { EMPTY_LEGAL, SAMPLE_AGREEMENTS, SAMPLE_VERSIONS, agreementOf, agreementsOf, dayWords, latestOf, versionsOf, type LegalStore, type Point, type Version } from "./legal";
import { pdfOf } from "./table-export";

export const AUTHORITY_KEY = "ideeza:admin:authority";
export const PAGE_ROWS = 10;
export const QUESTION_MAX = 160;
export const DESCRIPTION_MAX = 2000;

// ── Categories ───────────────────────────────────────────────────────────────

export type CategoryId = "faq" | "privacy" | "terms" | "security" | "api" | "community" | "dmca";
export type Category = { id: CategoryId; name: string; /** Its agreement on Super Admin › Legal. */ legal: boolean };

const legalName = (id: string) => SAMPLE_AGREEMENTS.find((a) => a.id === id)?.name ?? id;
const legal = (id: CategoryId): Category => ({ id, name: legalName(id), legal: true });

/** The filter's and the form's order (frames 04 and 08), with Terms & Conditions after Privacy Policy. */
export const CATEGORIES: readonly Category[] = [
  { id: "faq", name: "FAQ", legal: false },
  legal("privacy"),
  legal("terms"),
  { id: "security", name: "Security Questions", legal: false },
  legal("api"),
  legal("community"),
  legal("dmca"),
];
export const categoryOf = (id: string | null | undefined): Category | null => CATEGORIES.find((c) => c.id === id) ?? null;
export const categoryName = (id: CategoryId) => categoryOf(id)?.name ?? id;

/** The View's left list (frame 13): the agreements, then the two categories Legal has no agreement for. */
export const VIEW_CATEGORIES: readonly Category[] = (["privacy", "terms", "api", "community", "dmca", "faq", "security"] as const).map((id) => categoryOf(id) as Category);

// ── A content ────────────────────────────────────────────────────────────────

export type AuthorityStatus = "published" | "draft";
export const STATUS_WORD: Record<AuthorityStatus, string> = { published: "Published", draft: "Draft" };

export type Content = {
  id: string;
  question: string;
  category: CategoryId;
  description: string;
  status: AuthorityStatus;
  createdAt: number;
  updatedAt: number;
};

/** A time on `day`, in this browser's hours, the same on every load. */
function atOn(day: DayKey, seed: string): number {
  const [y, m, d] = day.split("-").map(Number);
  const minutes = 9 * 60 + Math.floor(unit(`authority:${seed}`) * 8 * 60);
  return new Date(y, m - 1, d, Math.floor(minutes / 60), minutes % 60).getTime();
}

const sample = (id: string, category: CategoryId, question: string, description: string, on: DayKey, status: AuthorityStatus = "published", updatedOn: DayKey = on): Content => {
  const createdAt = atOn(on, id);
  return { id, question, category, description, status, createdAt, updatedAt: updatedOn === on ? createdAt : atOn(updatedOn, `${id}:updated`) };
};

/** The pages the contents read: Legal's record and Super Admin › FAQ's (the samples when not given). */
export type LiveTexts = { legal: LegalStore; faq: FaqRecord };
export const SAMPLE_TEXTS: LiveTexts = { legal: EMPTY_LEGAL, faq: NO_FAQ_RECORD };

/** An agreement's points in force, each created with the first version that had it. A version made here
 *  gives its points ids of their own, so an edit of the last version's words stays with that version. */
function legalContents(id: CategoryId, legalStore: LegalStore): Content[] {
  const versions = versionsOf(legalStore, id).reverse();
  const inForce = versions[versions.length - 1];
  if (!inForce) return [];
  const status: AuthorityStatus = agreementOf(agreementsOf(legalStore), id)?.published ? "published" : "draft";
  const key = SAMPLE_VERSIONS.some((v) => v.id === inForce.id) ? id : inForce.id;
  return inForce.points.map((p, i) => {
    const first = versions.find((v) => v.points.some((x) => x.heading === p.heading)) ?? inForce;
    const edited = inForce.updatedOn && inForce.updatedOn > first.createdOn ? inForce.updatedOn : first.createdOn;
    return sample(`${key}-${i + 1}`, id, p.heading, p.description, first.createdOn, status, edited);
  });
}

const API_INTRO = "The terms for using IDEEZA's API in your own software. IDEEZA has no public API yet.";

const FAQ_DAYS: readonly [id: string, on: DayKey, updatedOn?: DayKey][] = [
  ["no-knowledge", "2025-01-06", "2026-12-07"],
  ["credits", "2025-01-06", "2026-12-15"],
  ["real-money", "2025-02-12"],
  ["where-kept", "2025-08-19", "2026-11-24"],
];

function faqContents(record: FaqRecord): Content[] {
  const live = faqsWith(record);
  return FAQ_DAYS.flatMap(([id, on, updatedOn]) => {
    const f = live.find((x) => x.id === id);
    return f ? [sample(`faq-${id}`, "faq", f.q, f.a, on, "published", updatedOn)] : [];
  });
}

const LOCK_MINUTES = Math.round(TWO_STEP_LOCK_MS / 60_000);

const SECURITY_SAMPLES: readonly Content[] = [
  sample(
    "security-password",
    "security",
    "What makes a strong password?",
    `At least ${PASSWORD_MIN} characters, with an uppercase letter, a lowercase letter, a number and a symbol. Use one you don't use anywhere else.`,
    "2025-01-06",
  ),
  sample(
    "security-forgot",
    "security",
    "I forgot my password. How do I get back in?",
    "Choose Forgot password when you sign in and type your account's email. We email you a link to set a new password, and you're signed in once it's set.",
    "2025-01-06",
  ),
  sample(
    "security-two-step",
    "security",
    "What is 2-step sign-in?",
    `A second check after your password: a 6-digit code from an authenticator app. Turn it on in the phone app under Settings, Sign-in & security. You also get ${BACKUP_COUNT} backup codes that each work once, for when you don't have your authenticator app.`,
    "2026-11-24",
  ),
  sample(
    "security-devices",
    "security",
    "How do I sign out of a device I no longer use?",
    "In the phone app, open Settings, Sign-in & security. Your devices lists where you're signed in: sign out of one of them, or of all other devices at once.",
    "2026-11-24",
  ),
  sample(
    "security-lock",
    "security",
    "Why do I have to wait before trying another code?",
    `After ${TWO_STEP_TRIES} wrong 2-step codes, new ones are held for ${LOCK_MINUTES} minutes so nobody can keep guessing. A backup code still works while you wait.`,
    "2026-12-09",
    "draft",
  ),
];

const contentsFrom = (live: LiveTexts): Content[] => [
  ...legalContents("privacy", live.legal),
  ...legalContents("terms", live.legal),
  ...legalContents("community", live.legal),
  ...legalContents("dmca", live.legal),
  sample("api-using", "api", "Terms for using our API", API_INTRO, "2026-11-20", "draft"),
  ...legalContents("api", live.legal),
  ...faqContents(live.faq),
  ...SECURITY_SAMPLES,
];
export const SAMPLE_CONTENTS: readonly Content[] = contentsFrom(SAMPLE_TEXTS);

// ── The record ───────────────────────────────────────────────────────────────

export type ContentForm = { question: string; category: CategoryId | null; description: string };
export type Edited = { question: string; category: CategoryId; description: string; at: number };

export type AuthorityStore = {
  v: 1;
  /** Contents added here, oldest first. */
  added: Content[];
  /** The words a content was last given here, by id. */
  edits: Record<string, Edited>;
  deleted: string[];
  /** When a draft was published here, by id. */
  published: Record<string, number>;
};
export const EMPTY_AUTHORITY: AuthorityStore = { v: 1, added: [], edits: {}, deleted: [], published: {} };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isAt = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v > 0;

function wordsFrom(v: Record<string, unknown>): { question: string; category: CategoryId; description: string } | null {
  const category = typeof v.category === "string" ? categoryOf(v.category) : null;
  if (typeof v.question !== "string" || !v.question.trim() || typeof v.description !== "string" || !category) return null;
  return { question: v.question.slice(0, QUESTION_MAX), category: category.id, description: v.description.slice(0, DESCRIPTION_MAX) };
}

/** Any stored value → a record; what it can't read is left out. */
export function authorityStoreOf(raw: unknown): AuthorityStore {
  if (!isObj(raw) || raw.v !== 1) return EMPTY_AUTHORITY;
  const added = (Array.isArray(raw.added) ? raw.added : []).flatMap((x): Content[] => {
    if (!isObj(x) || typeof x.id !== "string" || !isAt(x.createdAt)) return [];
    const words = wordsFrom(x);
    return words ? [{ id: x.id, ...words, status: x.status === "draft" ? "draft" : "published", createdAt: x.createdAt, updatedAt: isAt(x.updatedAt) ? x.updatedAt : x.createdAt }] : [];
  });
  const edits: Record<string, Edited> = {};
  if (isObj(raw.edits)) {
    for (const [id, e] of Object.entries(raw.edits)) {
      const words = isObj(e) && isAt(e.at) ? wordsFrom(e) : null;
      if (words) edits[id] = { ...words, at: (e as { at: number }).at };
    }
  }
  const published: Record<string, number> = {};
  if (isObj(raw.published)) for (const [id, at] of Object.entries(raw.published)) if (isAt(at)) published[id] = at;
  return { v: 1, added, edits, deleted: Array.isArray(raw.deleted) ? raw.deleted.filter((x): x is string => typeof x === "string") : [], published };
}

/** Every content as it stands, in reading order: what Legal and FAQ say now, then those added here. */
export function contentsOf(store: AuthorityStore, live: LiveTexts = SAMPLE_TEXTS): Content[] {
  const gone = new Set(store.deleted);
  return [...(live === SAMPLE_TEXTS ? SAMPLE_CONTENTS : contentsFrom(live)), ...store.added]
    .filter((c) => !gone.has(c.id))
    .map((c) => {
      const e = store.edits[c.id];
      const at = store.published[c.id];
      return {
        ...c,
        ...(e ? { question: e.question, category: e.category, description: e.description } : null),
        status: at ? "published" : c.status,
        updatedAt: Math.max(c.updatedAt, e?.at ?? 0, at ?? 0),
      };
    });
}

export const contentOf = (rows: readonly Content[], id: string) => rows.find((c) => c.id === id) ?? null;

// ── The list ─────────────────────────────────────────────────────────────────

export type AuthorityFilters = { q: string; category: CategoryId | null };
export const NO_AUTHORITY_FILTERS: AuthorityFilters = { q: "", category: null };

/** The rows the search and the Category menu leave, the newest first. */
export function filterContents(rows: readonly Content[], f: AuthorityFilters): Content[] {
  const words = f.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return rows
    .filter((c) => (!f.category || c.category === f.category) && words.every((w) => c.question.toLowerCase().includes(w)))
    .sort((a, b) => b.createdAt - a.createdAt);
}

export type ContentAction = "publish" | "view" | "edit" | "delete";
export const ACTION_WORD: Record<ContentAction, string> = { publish: "Publish", view: "View", edit: "Edit", delete: "Delete" };
/** The ⋮ menu's rows (frames 05 and 06). */
export const actionsOf = (c: Pick<Content, "status">): ContentAction[] => (c.status === "draft" ? ["publish", "view", "edit", "delete"] : ["view", "edit", "delete"]);

/** "8-Sep-2026 | 03:10 PM". */
export function dateTimeWords(at: number): string {
  const d = new Date(at);
  const h = d.getHours();
  return `${dayWords(dayKey(at))} | ${String(h % 12 || 12).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

// ── Add and Edit ─────────────────────────────────────────────────────────────

export const EMPTY_CONTENT_FORM: ContentForm = { question: "", category: null, description: "" };
export const formOf = (c: Content): ContentForm => ({ question: c.question, category: c.category, description: c.description });
export const sameForm = (a: ContentForm, b: ContentForm) => a.question.trim() === b.question.trim() && a.category === b.category && a.description.trim() === b.description.trim();

export type FormProblems = Partial<Record<keyof ContentForm, string>>;
const folded = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();

/** What is missing, field by field; `self` is the content being edited. */
export function formProblemsOf(f: ContentForm, rows: readonly Content[], self?: string): FormProblems {
  const out: FormProblems = {};
  if (!f.question.trim()) out.question = "Type the question.";
  else if (f.category && rows.some((c) => c.id !== self && c.category === f.category && folded(c.question) === folded(f.question)))
    out.question = `${categoryName(f.category)} already has this question.`;
  if (!f.category) out.category = "Select the category.";
  if (!f.description.trim()) out.description = "Type the description.";
  return out;
}

export const firstProblemOf = (p: FormProblems): string | null => p.question ?? p.category ?? p.description ?? null;

/** Why Publish or Update can't act now (null = it can). */
export function heldReasonOf(f: ContentForm, rows: readonly Content[], editing: Content | null): string | null {
  const problem = firstProblemOf(formProblemsOf(f, rows, editing?.id));
  if (problem) return problem;
  return editing && sameForm(f, formOf(editing)) ? "Nothing changed yet." : null;
}

const cleaned = (f: ContentForm) => ({ question: f.question.trim().replace(/\s+/g, " ").slice(0, QUESTION_MAX), category: f.category as CategoryId, description: f.description.trim().slice(0, DESCRIPTION_MAX) });

/** Add New Authority Content › Publish: the record with the new content, or null while something is missing. */
export function withNewContent(store: AuthorityStore, f: ContentForm, now: number, live: LiveTexts = SAMPLE_TEXTS): { store: AuthorityStore; content: Content } | null {
  if (heldReasonOf(f, contentsOf(store, live), null)) return null;
  const taken = new Set(store.added.map((c) => c.id));
  let id = `content-${now}`;
  for (let n = 2; taken.has(id); n++) id = `content-${now}-${n}`;
  const content: Content = { id, ...cleaned(f), status: "published", createdAt: now, updatedAt: now };
  return { store: { ...store, added: [...store.added, content] }, content };
}

/** Edit › Update: null while something is missing or nothing changed. */
export function withEditedContent(store: AuthorityStore, id: string, f: ContentForm, now: number, live: LiveTexts = SAMPLE_TEXTS): AuthorityStore | null {
  const rows = contentsOf(store, live);
  const c = contentOf(rows, id);
  if (!c || heldReasonOf(f, rows, c)) return null;
  return { ...store, edits: { ...store.edits, [id]: { ...cleaned(f), at: now } } };
}

export const withPublished = (store: AuthorityStore, id: string, now: number): AuthorityStore => ({ ...store, published: { ...store.published, [id]: now } });
export const withoutContent = (store: AuthorityStore, id: string): AuthorityStore => (store.deleted.includes(id) ? store : { ...store, deleted: [...store.deleted, id] });

// ── The View ─────────────────────────────────────────────────────────────────

export type ViewPoint = Point & { id: string; draft: boolean };

export type AuthorityView = {
  category: Category;
  /** Legal's versions of the agreement, newest first; empty for FAQ and Security Questions. */
  versions: Version[];
  /** The one shown; null when the category has none. */
  version: Version | null;
  points: ViewPoint[];
  /** The point that opens unfolded. */
  openId: string | null;
};

/** What the View shows: `category` (the viewed content's own when omitted) at `versionNamed` (the newest
 *  when omitted or unknown). */
export function viewOf(rows: readonly Content[], viewed: Content, legalStore: LegalStore, category: Category | null = null, versionNamed: string | null = null): AuthorityView {
  const cat = category ?? (categoryOf(viewed.category) as Category);
  const versions = cat.legal ? versionsOf(legalStore, cat.id) : [];
  const newest = latestOf(versions);
  const version = versions.find((v) => v.name === versionNamed) ?? newest;
  const points: ViewPoint[] =
    version && version !== newest
      ? version.points.map((p, i) => ({ ...p, id: `${version.id}-${i + 1}`, draft: false }))
      : rows
          .filter((c) => c.category === cat.id && (c.status === "published" || c.id === viewed.id))
          .map((c) => ({ id: c.id, heading: c.question, description: c.description, draft: c.status === "draft" }));
  return { category: cat, versions, version, points, openId: points.find((p) => p.id === viewed.id)?.id ?? points[0]?.id ?? null };
}

// ── Download PDF ─────────────────────────────────────────────────────────────

const PDF_LINE = 120;

/** Words cut into lines of at most `max` letters, keeping the writer's own line breaks. */
export function wrapWords(text: string, max = PDF_LINE): string[] {
  const out: string[] = [];
  for (const para of text.split(/\r?\n/)) {
    let line = "";
    for (let word of para.split(/\s+/).filter(Boolean)) {
      while (word.length > max) {
        if (line) out.push(line);
        line = "";
        out.push(word.slice(0, max));
        word = word.slice(max);
      }
      if (line && line.length + 1 + word.length > max) {
        out.push(line);
        line = word;
      } else line = line ? `${line} ${word}` : word;
    }
    if (line) out.push(line);
  }
  return out;
}

/** Why there is no PDF to download (null = there is). */
export const pdfHeldOf = (v: AuthorityView): string | null => (v.points.some((p) => !p.draft) ? null : "Nothing is published here yet.");

export const pdfNameOf = (v: AuthorityView, today: DayKey) =>
  `ideeza-${v.category.name.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-")}${v.version ? `-${v.version.name}` : ""}-${today}.pdf`;

/** What the View shows as a PDF, every point unfolded: its numbered heading in bold, then its words. */
export function viewPdf(v: AuthorityView, today: DayKey): Uint8Array {
  // The panel's writer draws plain Helvetica letters: the arrows in "Settings › …" become ">".
  const plain = (s: string) => s.replace(/\u203A/g, ">").replace(/\u2026/g, "...");
  const rows = v.points
    .filter((p) => !p.draft)
    .flatMap((p, i) => [
      ...wrapWords(plain(`${i + 1}. ${p.heading}`)).map((line) => ({ cells: [line], bold: true })),
      ...wrapWords(plain(p.description)).map((line) => ({ cells: [line] })),
      { cells: [""] },
    ]);
  const title = ["IDEEZA", v.category.name, v.version?.name].filter(Boolean).join(" \u00B7 ");
  return pdfOf([[`Downloaded ${dayWords(today)}`, 770]], rows, title, "Nothing is published here yet.");
}

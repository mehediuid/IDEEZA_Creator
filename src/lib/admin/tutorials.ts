// Super Admin › Tutorial (Figma Super Admin V2 › Tutorial, section 2438:51563): the tutorials creators read
// (web /tutorials and the phone's Help › Tutorials), managed by the IDEEZA team.
//
// A row IS one page of the creators' Tutorials (lib/tutorials/content.ts: categories → topics → pages):
// Tutorial Title = the page's title (the menu's name), Description = its summary, Category = its category's
// title, Thumbnail Image = the picture the team chose, else the page's first picture, else its category's
// cover. The writing box's "Title" is the article's heading (Figma frame 13: menu "Introduction", article
// "What is IDEEZA?"); the body is written in the creator blog's editor and turned into the tutorial's own
// blocks (paragraphs, headings, lists, pictures, videos), so the creators' pages keep their look, their
// "Page Content" rail and their IDZ reward videos. A video slot still waiting for its file ("Video coming
// soon") has no place in the blog editor: it is kept where it stood among the page's blocks. External Link,
// Keywords, topics and the thumbnail are kept with the tutorial (no creator screen shows them).
//
// The record (`ideeza:admin:tutorials`) holds only the admin's changes — pages written or edited, pages
// added, pages deleted, the featured one — and `tutorialsWith(record)` is what the creators' Tutorials read
// in this browser. One tutorial is featured at a time (frame 15's alert); creators find its category first
// on the Tutorials home. Pure, relative imports only (node:test loads it).

import { TUTORIAL_CATEGORIES } from "../tutorials/content";
import { isGroup, pagesOf } from "../tutorials/catalog";
import type { TutorialBlock, TutorialCategory, TutorialTopic, TutorialVideo } from "../tutorials/types";
import { isEmptyDoc, normalizeDoc, textOf } from "../blog/doc";
import { EMPTY_DOC, TITLE_MAX, TOPICS_MAX, type BlogCover, type BlogDoc, type BlogNode } from "../blog/types";

export { TITLE_MAX, TOPICS_MAX };

export const TUTORIALS_ADMIN_KEY = "ideeza:admin:tutorials";
/** The Figma's rows a page (frames 02–07). */
export const TUTORIALS_PAGE = 14;
/** The sample featured tutorial: the first page creators read (the Figma's first row carries the mark). */
export const SAMPLE_FEATURED = "ideeza~introduction";
/** What a video added here pays once watched: the same as every tutorial video (owner D2). */
const VIDEO_REWARD = "2";
const LINK_MAX = 300;
const KEYWORDS_MAX = 10;
const SUMMARY_MAX = 160;

/** The categories creators read, in their order: the form's and the filter's one list. */
export const TUTORIAL_CATEGORY_OPTIONS: readonly { value: string; label: string }[] = TUTORIAL_CATEGORIES.map((c) => ({ value: c.slug, label: c.title }));

export const categoryTitleOf = (slug: string) => TUTORIAL_CATEGORIES.find((c) => c.slug === slug)?.title ?? slug;

// ── The record ───────────────────────────────────────────────────────────────

/** A video slot of an original page that has no file yet, and how many of the page's other blocks stood before it. */
export type VideoSlot = { video: TutorialVideo; after: number };

export type TutorialWritten = {
  /** The category it sits in. */
  category: string;
  /** Its address within the category (/tutorials/<category>/<slug>). */
  slug: string;
  title: string;
  /** The writing box's title: the article's heading ("" = the title). */
  heading: string;
  link: string;
  keywords: string[];
  topics: string[];
  cover: BlogCover | null;
  /** A picture from the site (the category's cover) while no cover was chosen. */
  picture: string | null;
  doc: BlogDoc;
  slots: VideoSlot[];
  /** When it was first written here (orders the pages added to a category). */
  created: number;
  at: number;
};

export type TutorialsRecord = {
  v: 1;
  /** Pages written or edited here, by id. */
  written: Record<string, TutorialWritten>;
  /** Original pages taken out. */
  deleted: string[];
  /** The featured tutorial; absent = the sample's, null = none. */
  featured?: string | null;
};

export const NO_TUTORIALS_RECORD: TutorialsRecord = { v: 1, written: {}, deleted: [] };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : null);
const strings = (v: unknown, max: number, each: number) =>
  (Array.isArray(v) ? v : [])
    .filter((x): x is string => typeof x === "string" && !!x.trim())
    .map((x) => x.slice(0, each))
    .slice(0, max);

function coverOf(v: unknown): BlogCover | null {
  if (!isObj(v) || typeof v.fileKey !== "string" || !isNum(v.x) || !isNum(v.y) || !isNum(v.zoom)) return null;
  return { fileKey: v.fileKey, x: v.x, y: v.y, zoom: v.zoom, alt: typeof v.alt === "string" ? v.alt : "" };
}

function slotOf(v: unknown): VideoSlot | null {
  if (!isObj(v) || !isObj(v.video) || !isNum(v.after)) return null;
  const x = v.video;
  if (typeof x.id !== "string" || typeof x.title !== "string" || typeof x.reward !== "string") return null;
  return { video: { kind: "video", id: x.id, title: x.title, reward: x.reward }, after: Math.max(0, Math.floor(v.after)) };
}

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const CATEGORY_SLUGS = new Set(TUTORIAL_CATEGORIES.map((c) => c.slug));

/** Any stored value → a record (what it can't read is left out, never guessed). */
export function tutorialsRecordOf(raw: unknown): TutorialsRecord {
  if (!isObj(raw)) return NO_TUTORIALS_RECORD;
  const written: Record<string, TutorialWritten> = {};
  if (isObj(raw.written)) {
    for (const [id, w] of Object.entries(raw.written)) {
      if (!isObj(w)) continue;
      const category = str(w.category, 80);
      const slug = str(w.slug, 120);
      const title = str(w.title, TITLE_MAX);
      if (!category || !CATEGORY_SLUGS.has(category) || !slug || !SLUG.test(slug) || !title?.trim()) continue;
      written[id] = {
        category,
        slug,
        title,
        heading: str(w.heading, TITLE_MAX) ?? "",
        link: str(w.link, LINK_MAX) ?? "",
        keywords: strings(w.keywords, KEYWORDS_MAX, 40),
        topics: strings(w.topics, TOPICS_MAX, 40),
        cover: coverOf(w.cover),
        picture: str(w.picture, 300),
        doc: normalizeDoc(w.doc),
        slots: (Array.isArray(w.slots) ? w.slots : []).map(slotOf).filter((s): s is VideoSlot => !!s),
        created: isNum(w.created) ? w.created : 0,
        at: isNum(w.at) ? w.at : 0,
      };
    }
  }
  const deleted = strings(raw.deleted, 500, 200);
  const featured = raw.featured === null ? null : typeof raw.featured === "string" ? raw.featured : undefined;
  return { v: 1, written, deleted, ...(featured !== undefined ? { featured } : null) };
}

// ── Ids ──────────────────────────────────────────────────────────────────────

/** An original page's id: "<category>~<page>" (slugs never hold "~"). */
export const originalIdOf = (categorySlug: string, pageSlug: string) => `${categorySlug}~${pageSlug}`;
const ORIGINAL_IDS = new Set(TUTORIAL_CATEGORIES.flatMap((c) => pagesOf(c).map((p) => originalIdOf(c.slug, p.page.slug))));
export const isOriginal = (id: string) => ORIGINAL_IDS.has(id);

/** The next new tutorial's id ("new-1", "new-2", …), never one used before in this record. */
export function nextTutorialIdOf(record: TutorialsRecord): string {
  let n = 1;
  for (const id of Object.keys(record.written)) {
    const m = /^new-(\d+)$/.exec(id);
    if (m) n = Math.max(n, Number(m[1]) + 1);
  }
  return `new-${n}`;
}

// ── Body ⇄ blocks ────────────────────────────────────────────────────────────

const clean = (s: string) => s.replace(/\s+/g, " ").trim();

function nodeBlocks(n: BlogNode, pageId: string, out: TutorialBlock[]): void {
  switch (n.type) {
    case "paragraph":
    case "codeBlock": {
      const text = clean(textOf(n.content));
      if (text) out.push({ kind: "paragraph", text });
      return;
    }
    case "heading": {
      const text = clean(textOf(n.content));
      if (text) out.push({ kind: "heading", level: n.attrs.level, text });
      return;
    }
    case "bulletList":
    case "orderedList": {
      const items = n.content.map((li) => clean(textOf("content" in li ? li.content : undefined))).filter(Boolean);
      if (items.length) out.push({ kind: "list", items });
      return;
    }
    case "image":
      out.push({ kind: "image", src: "", alt: n.attrs.alt, fileKey: n.attrs.fileKey });
      return;
    case "video":
      if (n.attrs.fileKey)
        out.push({
          kind: "video",
          id: `${pageId}/${n.attrs.fileKey}`,
          title: clean(n.attrs.caption) || "Tutorial video",
          reward: VIDEO_REWARD,
          fileKey: n.attrs.fileKey,
        });
      return;
    case "blockquote":
    case "imageRow":
    case "columns":
    case "column":
      for (const c of n.content) nodeBlocks(c, pageId, out);
      return;
    default:
      // A project card, a rule and loose inline nodes have no tutorial block.
      return;
  }
}

/** The editor's body as the tutorial's own blocks, with the page's waiting video slots back where they stood. */
export function blocksOfDoc(doc: BlogDoc, pageId: string, slots: readonly VideoSlot[] = []): TutorialBlock[] {
  const text: TutorialBlock[] = [];
  for (const n of doc.content) nodeBlocks(n, pageId, text);
  const out: TutorialBlock[] = [];
  const waiting = [...slots].sort((a, b) => a.after - b.after);
  let s = 0;
  text.forEach((b, i) => {
    while (s < waiting.length && waiting[s].after <= i) out.push(waiting[s++].video);
    out.push(b);
  });
  while (s < waiting.length) out.push(waiting[s++].video);
  return out;
}

const textNode = (text: string): BlogNode[] => (text ? [{ type: "text", text }] : []);

/** An original page's blocks as the editor's body; its videos waiting for a file come back as slots. */
export function docOfBlocks(blocks: readonly TutorialBlock[]): { doc: BlogDoc; slots: VideoSlot[] } {
  const content: BlogNode[] = [];
  const slots: VideoSlot[] = [];
  let before = 0;
  for (const b of blocks) {
    if (b.kind === "video" && !b.fileKey) {
      slots.push({ video: { kind: "video", id: b.id, title: b.title, reward: b.reward }, after: before });
      continue;
    }
    before++;
    if (b.kind === "paragraph") content.push({ type: "paragraph", content: textNode(b.text) });
    else if (b.kind === "heading") content.push({ type: "heading", attrs: { level: b.level }, content: textNode(b.text) });
    else if (b.kind === "list")
      content.push({ type: "bulletList", content: b.items.map((t) => ({ type: "listItem", content: [{ type: "paragraph", content: textNode(t) }] })) });
    else if (b.kind === "image" && b.fileKey)
      content.push({ type: "image", attrs: { fileKey: b.fileKey, alt: b.alt, caption: "", decorative: !b.alt, width: 0, height: 0 } });
    else if (b.kind === "video" && b.fileKey) content.push({ type: "video", attrs: { fileKey: b.fileKey, caption: b.title } });
  }
  return { doc: { type: "doc", content }, slots };
}

/** A new page's description: its first paragraph, cut. */
function summaryOfBlocks(blocks: readonly TutorialBlock[]): string {
  const p = blocks.find((b) => b.kind === "paragraph");
  const text = p && p.kind === "paragraph" ? p.text : "";
  return text.length > SUMMARY_MAX ? `${text.slice(0, SUMMARY_MAX - 1).trimEnd()}…` : text;
}

// ── What creators read ───────────────────────────────────────────────────────

const ORIGINAL_SUMMARY = new Map(TUTORIAL_CATEGORIES.flatMap((c) => pagesOf(c).map((p) => [originalIdOf(c.slug, p.page.slug), p.page.summary ?? ""] as const)));

function pageOfWritten(id: string, w: TutorialWritten): TutorialTopic {
  const blocks = blocksOfDoc(w.doc, id, w.slots);
  const heading = w.heading.trim();
  return {
    slug: w.slug,
    title: w.title.trim(),
    summary: ORIGINAL_SUMMARY.get(id) || summaryOfBlocks(blocks) || undefined,
    ...(heading && heading !== w.title.trim() ? { heading } : null),
    blocks,
  };
}

/** The featured tutorial's id (null: none, or it was deleted). */
export function featuredIdOf(record: TutorialsRecord): string | null {
  const id = record.featured === undefined ? SAMPLE_FEATURED : record.featured;
  if (!id || record.deleted.includes(id)) return null;
  if (!isOriginal(id) && !record.written[id]) return null;
  return id;
}

/** Where a tutorial sits now: its category and id, in the creators' order. */
export type PlacedPage = { id: string; category: TutorialCategory; page: TutorialTopic; group: TutorialTopic | null; written: TutorialWritten | null };

/** Every category as creators read it in this browser: the admin's changes over the content. A category
 *  with no page left is not shown; the featured tutorial's category comes first. */
export function tutorialsWith(record: TutorialsRecord | null | undefined): TutorialCategory[] {
  const r = record ?? NO_TUTORIALS_RECORD;
  const deleted = new Set(r.deleted);
  const out: TutorialCategory[] = [];
  for (const c of TUTORIAL_CATEGORIES) {
    const own = (slug: string) => originalIdOf(c.slug, slug);
    const keep = (p: TutorialTopic): TutorialTopic | null => {
      const id = own(p.slug);
      if (deleted.has(id)) return null;
      const w = r.written[id];
      if (!w) return p;
      return w.category === c.slug ? pageOfWritten(id, w) : null;
    };
    const topics: TutorialTopic[] = [];
    for (const t of c.topics) {
      if (isGroup(t)) {
        const children = t.children!.map(keep).filter((p): p is TutorialTopic => !!p);
        if (children.length) topics.push({ ...t, children });
      } else {
        const p = keep(t);
        if (p) topics.push(p);
      }
    }
    // Pages written here for this category that don't stand in its own list: new ones, and pages moved in.
    const appended = Object.entries(r.written)
      .filter(([id, w]) => w.category === c.slug && !(isOriginal(id) && id.startsWith(`${c.slug}~`)) && !deleted.has(id))
      .sort((a, b) => a[1].created - b[1].created || a[0].localeCompare(b[0]));
    for (const [id, w] of appended) topics.push(pageOfWritten(id, w));
    if (topics.length) out.push({ ...c, topics });
  }
  const featured = featuredIdOf(r);
  const fc = featured ? placedOf(out, r).find((p) => p.id === featured)?.category.slug : null;
  return fc ? [...out.filter((c) => c.slug === fc), ...out.filter((c) => c.slug !== fc)] : out;
}

/** The pages of the given categories with their ids (the admin's id for a page written here). */
export function placedOf(categories: readonly TutorialCategory[], record: TutorialsRecord): PlacedPage[] {
  const byPlace = new Map<string, string>();
  for (const [id, w] of Object.entries(record.written)) byPlace.set(`${w.category}/${w.slug}`, id);
  const out: PlacedPage[] = [];
  for (const category of categories) {
    for (const { page, group } of pagesOf(category)) {
      const id = byPlace.get(`${category.slug}/${page.slug}`) ?? originalIdOf(category.slug, page.slug);
      out.push({ id, category, page, group, written: record.written[id] ?? null });
    }
  }
  return out;
}

// ── The list ─────────────────────────────────────────────────────────────────

export type Thumbnail = { kind: "url"; src: string } | { kind: "cover"; cover: BlogCover } | { kind: "file"; fileKey: string };

export type TutorialRow = {
  id: string;
  title: string;
  description: string;
  categorySlug: string;
  categoryTitle: string;
  pageSlug: string;
  thumbnail: Thumbnail;
  featured: boolean;
};

function thumbnailOf(p: PlacedPage): Thumbnail {
  if (p.written?.cover) return { kind: "cover", cover: p.written.cover };
  if (p.written?.picture) return { kind: "url", src: p.written.picture };
  const img = (p.page.blocks ?? []).find((b) => b.kind === "image");
  if (img && img.kind === "image") return img.fileKey ? { kind: "file", fileKey: img.fileKey } : { kind: "url", src: img.src };
  return { kind: "url", src: p.category.cover.src };
}

/** Every tutorial as a row, in the creators' order (the categories' own order, not the featured-first one). */
export function tutorialRowsOf(record: TutorialsRecord): TutorialRow[] {
  const byOrder = new Map(TUTORIAL_CATEGORIES.map((c, i) => [c.slug, i]));
  const cats = [...tutorialsWith(record)].sort((a, b) => (byOrder.get(a.slug) ?? 0) - (byOrder.get(b.slug) ?? 0));
  const featured = featuredIdOf(record);
  return placedOf(cats, record).map((p) => ({
    id: p.id,
    title: p.page.title,
    description: p.page.summary ?? "",
    categorySlug: p.category.slug,
    categoryTitle: p.category.title,
    pageSlug: p.page.slug,
    thumbnail: thumbnailOf(p),
    featured: p.id === featured,
  }));
}

export type TutorialFilters = { q: string; category: string | null };
export const NO_TUTORIAL_FILTERS: TutorialFilters = { q: "", category: null };

/** "Search by tutorial name" and the Category menu. */
export function filterTutorials(rows: readonly TutorialRow[], f: TutorialFilters): TutorialRow[] {
  const q = f.q.trim().toLowerCase();
  return rows.filter((r) => (!f.category || r.categorySlug === f.category) && (!q || r.title.toLowerCase().includes(q)));
}

// ── Actions ──────────────────────────────────────────────────────────────────

export type TutorialAction = "view" | "edit" | "feature" | "delete";
export const ACTION_WORD: Record<TutorialAction, string> = { view: "View", edit: "Edit", feature: "Make Featured", delete: "Delete" };

/** The row menu (frame 07): View · Edit · Make Featured · Delete; the featured one can't be made featured again. */
export function tutorialActionsOf(row: TutorialRow): { action: TutorialAction; held: string | null }[] {
  return (["view", "edit", "feature", "delete"] as const).map((action) => ({
    action,
    held: action === "feature" && row.featured ? "This is the featured tutorial." : null,
  }));
}

export function withFeatured(record: TutorialsRecord, id: string): TutorialsRecord {
  return { ...record, featured: id };
}

/** Delete: an original page is taken out of the list; a page written here is forgotten. */
export function withoutTutorial(record: TutorialsRecord, id: string): TutorialsRecord {
  const written = { ...record.written };
  delete written[id];
  const deleted = isOriginal(id) && !record.deleted.includes(id) ? [...record.deleted, id] : record.deleted;
  const featured = featuredIdOf(record) === id ? null : record.featured;
  return { v: 1, written, deleted, ...(featured !== undefined ? { featured } : null) };
}

export function withWritten(record: TutorialsRecord, id: string, w: TutorialWritten): TutorialsRecord {
  return { ...record, written: { ...record.written, [id]: w } };
}

export function doneWords(action: "feature" | "delete" | "publish" | "update", title: string): string {
  if (action === "feature") return `“${title}” is the featured tutorial.`;
  if (action === "delete") return `“${title}” deleted.`;
  if (action === "publish") return `“${title}” published.`;
  return `“${title}” updated.`;
}

// ── The form (frames 08–12, 16–18) ───────────────────────────────────────────

export type TutorialForm = {
  title: string;
  category: string | null;
  link: string;
  keywords: string[];
  heading: string;
  doc: BlogDoc;
  topics: string[];
  cover: BlogCover | null;
  picture: string | null;
};

export const EMPTY_TUTORIAL_FORM: TutorialForm = {
  title: "",
  category: null,
  link: "",
  keywords: [],
  heading: "",
  doc: EMPTY_DOC,
  topics: [],
  cover: null,
  picture: null,
};

/** A tutorial as the form opens it: what was written here, else the page's own words and blocks. */
export function tutorialFormOf(p: PlacedPage): { form: TutorialForm; slots: VideoSlot[] } {
  const w = p.written;
  if (w) {
    return {
      form: {
        title: w.title,
        category: w.category,
        link: w.link,
        keywords: [...w.keywords],
        heading: w.heading,
        doc: w.doc,
        topics: [...w.topics],
        cover: w.cover,
        picture: w.picture,
      },
      slots: w.slots,
    };
  }
  const { doc, slots } = docOfBlocks(p.page.blocks ?? []);
  return {
    form: {
      title: p.page.title,
      category: p.category.slug,
      link: "",
      keywords: [],
      heading: p.page.heading ?? p.page.title,
      doc,
      topics: [],
      cover: null,
      picture: p.category.cover.src,
    },
    slots,
  };
}

export function sameTutorialForm(a: TutorialForm, b: TutorialForm): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export type TutorialMissing = "title" | "category" | "link" | "body";
export const TUTORIAL_MISSING_WORD: Record<TutorialMissing, string> = {
  title: "Enter the tutorial's title.",
  category: "Select the tutorial's category.",
  link: "Enter a link such as ideeza.com/tutorials.",
  body: "Write the tutorial.",
};

const LINK = /^(https?:\/\/)?[^\s.]+(\.[^\s.]+)+(\/\S*)?$/i;

export function tutorialMissingOf(f: TutorialForm): TutorialMissing[] {
  const out: TutorialMissing[] = [];
  if (!f.title.trim()) out.push("title");
  if (!f.category) out.push("category");
  if (f.link.trim() && !LINK.test(f.link.trim())) out.push("link");
  if (isEmptyDoc(f.doc)) out.push("body");
  return out;
}

/** Why Preview and Publish wait (frames 08–09: greyed until the title, category and body are there). */
export function tutorialHeldReason(f: TutorialForm, editing: boolean): string | null {
  const m = tutorialMissingOf(f);
  if (!m.length) return null;
  const first = TUTORIAL_MISSING_WORD[m[0]].replace(/\.$/, "");
  return `${first} to ${editing ? "update" : "publish"} it.`;
}

export const PUBLISH_WORDS = {
  publish: { question: "Do you want to publish your tutorial?", button: "Publish Now" },
  update: { question: "Do you want to update your tutorial?", button: "Update Now" },
} as const;

export const TOPICS_LABEL = `Add or change topics (up to ${TOPICS_MAX}) so readers know what your tutorial is about`;

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60)
      .replace(/-+$/g, "") || "tutorial"
  );
}

/** A slug for a page joining a category: from its title, never one another page there uses. */
export function freeSlugOf(record: TutorialsRecord, categorySlug: string, title: string, id: string): string {
  const cat = tutorialsWith(record).find((c) => c.slug === categorySlug);
  const used = new Set((cat ? placedOf([cat], record) : []).filter((p) => p.id !== id).map((p) => p.page.slug));
  const base = slugify(title);
  let slug = base;
  for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}

/** The form as the record keeps it (null while something required is missing). */
export function writtenOf(
  record: TutorialsRecord,
  form: TutorialForm,
  id: string,
  now: number,
  place: { categorySlug: string; pageSlug: string } | null,
  slots: readonly VideoSlot[],
): TutorialWritten | null {
  if (tutorialMissingOf(form).length || !form.category) return null;
  const before = record.written[id];
  // A page keeps its address while it stays in its category; moved or new, it gets one from its title.
  const slug = place && place.categorySlug === form.category ? place.pageSlug : freeSlugOf(record, form.category, form.title, id);
  return {
    category: form.category,
    slug,
    title: form.title.trim().slice(0, TITLE_MAX),
    heading: form.heading.trim().slice(0, TITLE_MAX),
    link: form.link.trim().slice(0, LINK_MAX),
    keywords: form.keywords.slice(0, KEYWORDS_MAX),
    topics: form.topics.slice(0, TOPICS_MAX),
    cover: form.cover,
    picture: form.cover ? null : form.picture,
    doc: form.doc,
    slots: [...slots],
    created: before?.created ?? now,
    at: now,
  };
}

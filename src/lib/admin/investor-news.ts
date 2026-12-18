// Investor › News & Update (Figma Super Admin V2 › News & Update): what IDEEZA tells its investors.
// The list (search by title, Created by, Date Range, ⋮ View · Edit · Delete, 10 a page), the editor
// (Category, Tag link, the title and the body, Preview, Publish with a thumbnail and topics), the
// post itself, and the review of a post an Admin wrote (Approve · Reject).
//
// Decisions (owner brief 2026-12-18; each departs from the Figma on purpose):
// 1. The editor is the creator blog's own (its body editor, reader, "On this page", topics and
//    thumbnail picker), not a new one. The admin page keeps its own simple state: no review flow, no
//    project picker of its own, no creator store.
// 2. Words fixed from the Figma:
//    - The list's search reads "Search by title"; the Role / Created by filter is "Created by"
//      (All · Super Admin · Admin), as the later Figma frame names it.
//    - The Creator column says the role, "Super Admin" or "Admin" (the Figma's frames disagreed:
//      roles in one, people's names in another; the filter is by role). Same words as Service
//      Provider › Documents' Owner column (OWNER_WORD).
//    - The editor's breadcrumb is "News & Update › New update" ("› Edit update"), not "Blog › Create
//      New Blog"; its fields are "Category" (required) and "Tag link" (optional, an ideeza.com
//      address).
//    - The categories are investor news ones (the Figma's editor showed the creator blog's "NFT
//      Marketplace", its sample list generic ones): Company news · Funding round · Financial report ·
//      Product · Manufacturing · Team · Events.
//    - The publish dialog asks "Publish this update?" with the Thumbnail, Topics (up to 5) and
//      "Publish now". The Figma's "Give access to IDEEZA to future use" box is left out: it is a
//      creator's consent for IDEEZA to reuse their blog, and IDEEZA's own update needs none.
//    - The review buttons are actions: "Reject" and "Approve" (the Figma's "Rejected" / "Approved").
//    - The preview's like / comment pill (1.2 K) is left out: these updates have no likes or comments.
//    - Nothing yet: the DS state card "No updates yet" with "Write the first update".
// 3. Who publishes: the Super Admin (this panel) publishes at once. A post an Admin wrote waits —
//    "Waiting for approval" — until the Super Admin approves it (Published) or rejects it with a
//    reason (Rejected, the reason shown on the post). So the list has a Status column the Figma
//    doesn't (an added column).
// 4. A row opens the post; its ⋮ is View · Edit · Delete (the Figma's order). Delete asks first, then
//    offers Undo. Editing keeps the post's day as "Posted" and adds "Updated <day>"; a published
//    post stays published.
// 5. The samples (Prototype only): fourteen updates by IDEEZA from launch to 17 Dec 2026, newest
//    first, in the rounds Investor › Analytics shows (Pre-seed 1 Jan – 31 Mar 2025 at $0.40 a share,
//    Seed 1 Apr – 31 Dec 2025 at $1, Series A open since 1 Jan 2026 at $2.50, Series B and the IPO
//    not opened). They name no totals raised and no investor counts (those live on Analytics). Two
//    were written by an Admin: the newest waits for approval, one was rejected. None has a picture.
// 6. What the admin does is kept in this browser (ideeza:admin:news) as small records over the
//    samples: posts written or edited here, approvals and rejections, deletions. Pictures go to the
//    blog's own file store under the post's id (news-1001 …).
// 7. Publish and Preview are held (still focusable, the reason under them) while the category, the
//    title or the body is missing.
//
// Relative imports only (node:test loads this).

import { dateOf, type DayKey, type DayRange, dayKey } from "../blog/date-range";
import { isEmptyDoc, normalizeDoc, docKey } from "../blog/doc";
import { ideezaHref } from "../blog/tag-link";
import { TITLE_MAX, TOPICS_MAX, type BlogCover, type BlogDoc, type BlogNode } from "../blog/types";
import { OWNERS, OWNER_WORD, type Owner } from "./documents";

export { OWNERS, OWNER_WORD, type Owner };

// ── Words ────────────────────────────────────────────────────────────────────

export type NewsCategory = "company" | "funding" | "report" | "product" | "manufacturing" | "team" | "events";
export const CATEGORIES: readonly NewsCategory[] = ["company", "funding", "report", "product", "manufacturing", "team", "events"];
export const CATEGORY_WORD: Record<NewsCategory, string> = {
  company: "Company news",
  funding: "Funding round",
  report: "Financial report",
  product: "Product",
  manufacturing: "Manufacturing",
  team: "Team",
  events: "Events",
};

export type NewsStatus = "published" | "waiting" | "rejected";
export const STATUS_WORD: Record<NewsStatus, string> = { published: "Published", waiting: "Waiting for approval", rejected: "Rejected" };

export const STORE_KEY = "ideeza:admin:news";
/** A rejection's reason, at most. */
export const REASON_MAX = 500;
export { TITLE_MAX, TOPICS_MAX };

export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

/** "17 Dec 2026". */
export const dayWords = (at: number) => new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

// ── A post ───────────────────────────────────────────────────────────────────

/** A post as written: the samples, and what the admin wrote or edited in this browser. */
export type NewsRecord = {
  id: string;
  title: string;
  category: NewsCategory;
  /** An ideeza.com address in its https form, or none. */
  tagLink: string | null;
  topics: string[];
  cover: BlogCover | null;
  doc: BlogDoc;
  /** Who wrote it: the Super Admin (this panel) or an Admin. */
  writer: Owner;
  /** When it was written (published, or sent for approval). */
  postedAt: number;
  /** When it was last edited, if it was. */
  updatedAt: number | null;
};

/** The Super Admin's word on a post an Admin wrote. */
export type Decision = { id: string; kind: "approve" | "reject"; reason: string | null; at: number };

export type NewsPost = NewsRecord & {
  status: NewsStatus;
  /** When it was approved or rejected. */
  decidedAt: number | null;
  /** Why it was rejected. */
  reason: string | null;
  /** One of the panel's sample posts, as it came (not edited here). */
  sample: boolean;
  day: DayKey;
};

export type AdminNewsStore = { v: 1; saved: NewsRecord[]; decisions: Decision[]; deleted: string[] };
export const EMPTY_NEWS: AdminNewsStore = { v: 1, saved: [], decisions: [], deleted: [] };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

function coverOf(v: unknown): BlogCover | null {
  if (!isObj(v) || typeof v.fileKey !== "string" || !isNum(v.x) || !isNum(v.y) || !isNum(v.zoom)) return null;
  return { fileKey: v.fileKey, x: v.x, y: v.y, zoom: v.zoom, alt: typeof v.alt === "string" ? v.alt : "" };
}

function recordFrom(v: unknown): NewsRecord | null {
  if (!isObj(v)) return null;
  const { id, title, category, tagLink, topics, writer, postedAt, updatedAt } = v;
  if (typeof id !== "string" || typeof title !== "string" || !CATEGORIES.includes(category as NewsCategory)) return null;
  if (!OWNERS.includes(writer as Owner) || !isNum(postedAt)) return null;
  return {
    id,
    title: title.slice(0, TITLE_MAX),
    category: category as NewsCategory,
    tagLink: typeof tagLink === "string" && ideezaHref(tagLink) ? ideezaHref(tagLink) : null,
    topics: Array.isArray(topics) ? topics.filter((t): t is string => typeof t === "string").slice(0, TOPICS_MAX) : [],
    cover: coverOf(v.cover),
    doc: normalizeDoc(v.doc),
    writer: writer as Owner,
    postedAt,
    updatedAt: isNum(updatedAt) ? updatedAt : null,
  };
}

function decisionFrom(v: unknown): Decision | null {
  if (!isObj(v) || typeof v.id !== "string" || (v.kind !== "approve" && v.kind !== "reject") || !isNum(v.at)) return null;
  const reason = typeof v.reason === "string" ? v.reason.slice(0, REASON_MAX) : null;
  return { id: v.id, kind: v.kind, reason: v.kind === "reject" ? reason : null, at: v.at };
}

/** What this browser holds, or nothing when it holds something else. */
export function storeOf(raw: unknown): AdminNewsStore {
  if (!isObj(raw) || raw.v !== 1) return EMPTY_NEWS;
  const list = <T>(v: unknown, f: (x: unknown) => T | null): T[] => (Array.isArray(v) ? v.map(f).filter((x): x is T => x !== null) : []);
  return {
    v: 1,
    saved: list(raw.saved, recordFrom),
    decisions: list(raw.decisions, decisionFrom),
    deleted: Array.isArray(raw.deleted) ? raw.deleted.filter((d): d is string => typeof d === "string") : [],
  };
}

// ── The sample posts ─────────────────────────────────────────────────────────

const p = (text: string): BlogNode => ({ type: "paragraph", content: [{ type: "text", text }] });
const h = (text: string): BlogNode => ({ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text }] });
const list = (items: string[]): BlogNode => ({ type: "bulletList", content: items.map((t) => ({ type: "listItem", content: [p(t)] })) });
const docOf = (...content: BlogNode[]): BlogDoc => ({ type: "doc", content });

/** Local time on a day, so a post reads the same day everywhere it is shown. */
const atOf = (day: DayKey, hour: number) => dateOf(day).getTime() + hour * 3_600_000;

type Sample = Omit<NewsRecord, "postedAt" | "updatedAt" | "cover"> & { day: DayKey; hour: number };

const SAMPLE_LIST: readonly Sample[] = [
  {
    id: "news-1014",
    day: "2026-12-17",
    hour: 16,
    writer: "admin",
    category: "events",
    title: "Meet the winners of Vibe Inventing Ethiopia",
    tagLink: "https://ideeza.com/hackathons",
    topics: ["Hackathon", "Ethiopia"],
    doc: docOf(
      h("Ten days, one prompt each"),
      p(
        "Vibe Inventing Ethiopia ended on 24 November. Students from universities across the country turned one written idea each into a concept picture, a schematic, a board and firmware in IDEEZA, then put their projects up for the public vote.",
      ),
      h("What won"),
      p(
        "The winning project is a solar irrigation controller for small farms that waters by soil moisture and sends a text when the tank runs low. Second place went to a low-cost incubator monitor for rural clinics, and third to a classroom air-quality badge.",
      ),
      p("All three winners will build a first batch through IDEEZA's manufacturing partners in the new year."),
      h("What we learned"),
      list([
        "Most builders finished their first build within two hours of joining.",
        "Firmware was the piece people changed by hand most often.",
        "Builders asked for Amharic in the AI workspace. It is on our list for 2027.",
      ]),
    ),
  },
  {
    id: "news-1013",
    day: "2026-12-10",
    hour: 11,
    writer: "super",
    category: "product",
    title: "Print a product on your own 3D printer",
    tagLink: null,
    topics: ["3D printing", "Product"],
    doc: docOf(
      h("From the 3D Module to the printer"),
      p(
        "Every product's 3D Module tab now has a 3D print button. It opens a slicer inside IDEEZA: pick your printer, the material and the quality, and the enclosure is laid on the plate and sliced in the browser.",
      ),
      h("Sent straight to the printer"),
      p(
        "Print connects to the printer on your network and sends the job. A window follows the print layer by layer, with the time left and the filament used, and you can close it while the printer keeps going.",
      ),
      h("Why it matters"),
      p("Makers can hold their first enclosure the same day they design it, before they ask a factory for a quote. Copies bought as a Physical NFT print too, one unit at a time."),
    ),
  },
  {
    id: "news-1012",
    day: "2026-12-06",
    hour: 10,
    writer: "super",
    category: "product",
    title: "The AI workspace is live",
    tagLink: null,
    topics: ["AI", "Product"],
    doc: docOf(
      h("One place for the whole build"),
      p(
        "Describe an idea and the AI workspace draws the concept, then builds the schematic, the board, the 3D Module, the parts list and the firmware, each in its own tab. Questions it needs answered appear in the conversation beside it.",
      ),
      h("Drafts first, projects later"),
      p("Every idea starts as a draft. It becomes a project only when it is published, so creators can try many ideas before choosing the ones they want to share or sell."),
      h("What comes next"),
      p("The same workspace comes to the phone app in the new year, and the design check that already runs on every board will cover the enclosure too."),
    ),
  },
  {
    id: "news-1011",
    day: "2026-11-14",
    hour: 9,
    writer: "super",
    category: "events",
    title: "Vibe Inventing Ethiopia opens today",
    tagLink: "https://ideeza.com/hackathons",
    topics: ["Hackathon", "Ethiopia"],
    doc: docOf(
      h("A hackathon for hardware"),
      p(
        "Our first national hackathon opens today in Ethiopia, together with universities in Addis Ababa, Bahir Dar and Hawassa. Each participant has ten days to turn one idea into a finished hardware design in IDEEZA.",
      ),
      h("How it works"),
      list([
        "Join with a university email and get AI credits to build with.",
        "Build alone or in a team of up to four.",
        "The public votes from 16 November, and the winners are named on 24 November.",
      ]),
      h("Why Ethiopia"),
      p("Many of the people who joined our waitlist last year are students in East Africa. They have strong ideas and little access to labs, which is exactly what IDEEZA is for."),
    ),
  },
  {
    id: "news-1010",
    day: "2026-11-02",
    hour: 15,
    writer: "admin",
    category: "funding",
    title: "Looking ahead to Series B",
    tagLink: null,
    topics: ["Series B", "Funding"],
    doc: docOf(
      h("Where the Series A stands"),
      p("The Series A round has been open since 1 January at $2.50 a share. It funds the AI workspace, our manufacturing network and the team behind them."),
      h("Series B"),
      p("We plan to open Series B in the second half of 2027, after the phone app and the manufacturing network are running in three more countries."),
    ),
  },
  {
    id: "news-1009",
    day: "2026-10-07",
    hour: 10,
    writer: "super",
    category: "report",
    title: "Q3 2026 investor report",
    tagLink: null,
    topics: ["Quarterly report"],
    doc: docOf(
      h("What shipped"),
      list([
        "Send to Manufacture: creators ask several factories for a quote and pay through IDEEZA, which holds the money until the order arrives.",
        "Freelance hiring: creators hire engineers for a fixed price or by the hour.",
        "A Dispute Center that takes a case in turns until both sides agree.",
      ]),
      h("What we are working on"),
      p("The AI workspace, which puts the whole build in one place, and a hackathon programme with universities in East Africa."),
      h("Risks we are watching"),
      p("Image and model providers change their prices often. We keep two providers for every AI step, so a build never depends on one of them."),
    ),
  },
  {
    id: "news-1008",
    day: "2026-08-18",
    hour: 12,
    writer: "super",
    category: "manufacturing",
    title: "Three new manufacturing partners",
    tagLink: null,
    topics: ["Manufacturing", "Partners"],
    doc: docOf(
      h("Who joined"),
      p(
        "Three factories joined the IDEEZA manufacturing network this month: a board assembly house in Shenzhen, a 3D printing and CNC shop in Taiwan, and an assembly line in Penang that takes small batches.",
      ),
      h("What it means for creators"),
      p(
        "Creators can now ask for printed enclosures and machined parts beside their boards, and small batches of 50 to 500 units are easier to place. Every partner passed our capability check before its first quote.",
      ),
    ),
  },
  {
    id: "news-1007",
    day: "2026-07-08",
    hour: 10,
    writer: "super",
    category: "report",
    title: "Q2 2026 investor report",
    tagLink: null,
    topics: ["Quarterly report"],
    doc: docOf(
      h("What shipped"),
      list([
        "The marketplace: Main, Physical and Virtual NFTs of a project, with resale and royalties.",
        "Earn: one page where creators see what they sell and what they earned.",
        "Credit packs and plans with a fair price for every AI step.",
      ]),
      h("What comes next"),
      p("Manufacturing through IDEEZA, so a creator can go from a design to a delivered batch without leaving the platform."),
    ),
  },
  {
    id: "news-1006",
    day: "2026-05-20",
    hour: 9,
    writer: "super",
    category: "team",
    title: "A head of manufacturing joins IDEEZA",
    tagLink: null,
    topics: ["Team", "Manufacturing"],
    doc: docOf(
      h("Why this role"),
      p("Manufacturing is the step where most hardware ideas stop. We now have someone whose whole job is to make it easy: choosing factories, checking what they can make, and settling problems with orders."),
      h("Experience"),
      p("Our new head of manufacturing ran supplier quality for a consumer electronics brand for twelve years and has worked with factories across China, Taiwan and Malaysia."),
    ),
  },
  {
    id: "news-1005",
    day: "2026-04-08",
    hour: 10,
    writer: "super",
    category: "report",
    title: "Q1 2026 investor report",
    tagLink: null,
    topics: ["Quarterly report"],
    doc: docOf(
      h("What shipped"),
      list(["Innovations: creators share their projects and products for others to follow.", "The PCB editor now checks every board against the factory's rules before an order."]),
      h("What comes next"),
      p("The marketplace opens next quarter, with the NFTs a creator sells for a project and its products."),
    ),
  },
  {
    id: "news-1004",
    day: "2026-01-02",
    hour: 9,
    writer: "super",
    category: "funding",
    title: "The Series A round is open",
    tagLink: null,
    topics: ["Series A", "Funding"],
    doc: docOf(
      h("The round"),
      p("Series A opened on 1 January at $2.50 a share. It stays open until we announce its close here."),
      h("What it funds"),
      list(["The AI workspace and the models behind it.", "The manufacturing network and its first partners.", "A team in East Africa for our university programme."]),
      h("How to take part"),
      p("Existing investors can add to their holding from their investor account. New investors start on the IDEEZA investor page."),
    ),
  },
  {
    id: "news-1003",
    day: "2025-12-31",
    hour: 17,
    writer: "super",
    category: "funding",
    title: "The Seed round closes today",
    tagLink: null,
    topics: ["Seed", "Funding"],
    doc: docOf(
      h("Thank you"),
      p("The Seed round, open since 1 April at $1 a share, closes at the end of today. Thank you to everyone who joined us in our first year."),
      h("What happens next"),
      p("Series A opens tomorrow, 1 January, at $2.50 a share. Shares bought in the Seed round keep their price."),
    ),
  },
  {
    id: "news-1002",
    day: "2025-04-01",
    hour: 9,
    writer: "super",
    category: "funding",
    title: "The Seed round opens",
    tagLink: null,
    topics: ["Seed", "Funding"],
    doc: docOf(
      h("Pre-seed is closed"),
      p("The Pre-seed round closed on 31 March at $0.40 a share. Its investors helped us build the first version of the AI create flow."),
      h("The Seed round"),
      p("The Seed round opens today at $1 a share and runs until 31 December. It funds the PCB editor, Innovations and the marketplace."),
    ),
  },
  {
    id: "news-1001",
    day: "2025-01-01",
    hour: 10,
    writer: "super",
    category: "company",
    title: "IDEEZA launches",
    tagLink: "https://ideeza.com",
    topics: ["Launch"],
    doc: docOf(
      h("Hardware at the speed of software"),
      p("Today IDEEZA opens to its first creators. Describe a product in words and IDEEZA draws the concept and the first parts of its build."),
      h("Our first round"),
      p("Our Pre-seed round opens today at $0.40 a share and runs until 31 March."),
      h("Where we are going"),
      p("This year we add the PCB editor, a place to share projects, and a marketplace where creators sell what they make."),
    ),
  },
];

/** The sample posts as records. */
export const SAMPLE_POSTS: readonly NewsRecord[] = SAMPLE_LIST.map(({ day, hour, ...s }) => ({ ...s, cover: null, postedAt: atOf(day, hour), updatedAt: null }));

/** The Super Admin's word on the samples an Admin wrote: one rejected, the newest still waiting. */
export const SAMPLE_DECISIONS: readonly Decision[] = [
  {
    id: "news-1010",
    kind: "reject",
    reason: "It gives a Series B date we haven't agreed. Say the round hasn't opened yet, without a date, and send it again.",
    at: atOf("2026-11-03", 10),
  },
];

// ── The page's posts ─────────────────────────────────────────────────────────

/** A post's status: the Super Admin's own posts are published; an Admin's follow the last word on it. */
export function statusOf(r: Pick<NewsRecord, "id" | "writer">, decisions: readonly Decision[]): { status: NewsStatus; decidedAt: number | null; reason: string | null } {
  if (r.writer === "super") return { status: "published", decidedAt: null, reason: null };
  const last = decisions.filter((d) => d.id === r.id).sort((a, b) => a.at - b.at).pop();
  if (!last) return { status: "waiting", decidedAt: null, reason: null };
  return last.kind === "approve" ? { status: "published", decidedAt: last.at, reason: null } : { status: "rejected", decidedAt: last.at, reason: last.reason };
}

/** Every post, newest first: the samples (as edited here) and what was written here, less the deleted. */
export function postsOf(store: AdminNewsStore): NewsPost[] {
  const saved = new Map(store.saved.map((r) => [r.id, r] as const));
  const sampleIds = new Set(SAMPLE_POSTS.map((s) => s.id));
  const records = [...SAMPLE_POSTS.map((s) => saved.get(s.id) ?? s), ...store.saved.filter((r) => !sampleIds.has(r.id))];
  const decisions = [...SAMPLE_DECISIONS, ...store.decisions];
  const gone = new Set(store.deleted);
  return records
    .filter((r) => !gone.has(r.id))
    .map((r) => ({ ...r, ...statusOf(r, decisions), sample: sampleIds.has(r.id) && !saved.has(r.id), day: dayKey(r.postedAt) }))
    .sort((a, b) => b.postedAt - a.postedAt);
}

export const postOf = (posts: readonly NewsPost[], id: string) => posts.find((x) => x.id === id) ?? null;

/** The next post's id, after every one ever made here (deleted ones too, so pictures never mix). */
export function nextIdOf(store: AdminNewsStore): string {
  const ids = [...SAMPLE_POSTS.map((s) => s.id), ...store.saved.map((r) => r.id), ...store.deleted];
  const top = ids.reduce((n, id) => Math.max(n, Number(id.replace(/\D/g, "")) || 0), 1000);
  return `news-${top + 1}`;
}

/** The words under the title: "Posted 17 Dec 2026 · Updated 18 Dec 2026", "Sent 17 Dec 2026", … */
export function dateLineOf(post: Pick<NewsPost, "status" | "postedAt" | "updatedAt" | "decidedAt">): string {
  const parts =
    post.status === "published"
      ? [`Posted ${dayWords(post.postedAt)}`]
      : post.status === "waiting"
        ? [`Sent ${dayWords(post.postedAt)}`]
        : [`Sent ${dayWords(post.postedAt)}`, post.decidedAt ? `Rejected ${dayWords(post.decidedAt)}` : null];
  if (post.updatedAt) parts.push(`Updated ${dayWords(post.updatedAt)}`);
  return parts.filter(Boolean).join(" · ");
}

// ── Search and filters ───────────────────────────────────────────────────────

export type NewsFilters = { q: string; writer: Owner | "all"; range: DayRange | null };
export const NO_NEWS_FILTERS: NewsFilters = { q: "", writer: "all", range: null };
export const isFiltered = (f: NewsFilters) => !!f.q.trim() || f.writer !== "all" || !!f.range;

/** By the title, then who wrote it and the day it was written. */
export function filterPosts(posts: readonly NewsPost[], f: NewsFilters): NewsPost[] {
  const q = f.q.trim().toLowerCase();
  return posts.filter(
    (x) => (!q || x.title.toLowerCase().includes(q)) && (f.writer === "all" || x.writer === f.writer) && (!f.range || (x.day >= f.range.from && x.day <= f.range.to)),
  );
}

// ── Writing ──────────────────────────────────────────────────────────────────

/** What the editor holds. `tagLink` is the field's text as typed. */
export type NewsForm = { title: string; category: NewsCategory | null; tagLink: string; topics: string[]; cover: BlogCover | null; doc: BlogDoc };
export const EMPTY_DOC: BlogDoc = { type: "doc", content: [] };
export const EMPTY_FORM: NewsForm = { title: "", category: null, tagLink: "", topics: [], cover: null, doc: EMPTY_DOC };

/** An address shown as it is typed: "ideeza.com/hackathons". */
export const linkWords = (href: string) => href.replace(/^https:\/\//, "");

export const formOf = (r: NewsRecord): NewsForm => ({
  title: r.title,
  category: r.category,
  tagLink: r.tagLink ? linkWords(r.tagLink) : "",
  topics: [...r.topics],
  cover: r.cover,
  doc: r.doc,
});

/** Nothing changed since the editor opened. */
export function sameForm(a: NewsForm, b: NewsForm): boolean {
  return (
    a.title === b.title &&
    a.category === b.category &&
    a.tagLink.trim() === b.tagLink.trim() &&
    a.topics.join("\n") === b.topics.join("\n") &&
    JSON.stringify(a.cover) === JSON.stringify(b.cover) &&
    docKey(a.doc) === docKey(b.doc)
  );
}

export type Missing = "category" | "title" | "body" | "link";
/** What stops Publish, in the page's order. */
export function missingOf(f: NewsForm): Missing[] {
  const out: Missing[] = [];
  if (!f.category) out.push("category");
  if (f.tagLink.trim() && !ideezaHref(f.tagLink)) out.push("link");
  if (!f.title.trim()) out.push("title");
  if (isEmptyDoc(f.doc)) out.push("body");
  return out;
}

/** The field's own words for what is missing. */
export const MISSING_WORD: Record<Missing, string> = {
  category: "Choose a category.",
  link: "Paste a link to a page on ideeza.com, or leave it empty.",
  title: "Add a title.",
  body: "Write the update.",
};

/** The one line under the held buttons. */
export function heldReason(f: NewsForm): string | null {
  const m = missingOf(f);
  if (!m.length) return null;
  const words: Record<Missing, string> = { category: "choose a category", link: "fix the tag link", title: "add a title", body: "write the update" };
  const parts = m.map((x) => words[x]);
  const said = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
  return `To publish, ${said}.`;
}

/** The post to keep: a new one written now, or an edit that keeps its day and writer. Null while something is missing. */
export function recordOf(f: NewsForm, id: string, now: number, before: NewsRecord | null): NewsRecord | null {
  if (missingOf(f).length || !f.category) return null;
  return {
    id,
    title: f.title.trim().slice(0, TITLE_MAX),
    category: f.category,
    tagLink: f.tagLink.trim() ? ideezaHref(f.tagLink) : null,
    topics: f.topics.slice(0, TOPICS_MAX),
    cover: f.cover,
    doc: normalizeDoc(f.doc),
    writer: before?.writer ?? "super",
    postedAt: before?.postedAt ?? now,
    updatedAt: before ? now : null,
  };
}

/** What the publish dialog says for this post. */
export function publishWords(post: Pick<NewsPost, "status"> | null): { title: string; button: string; done: string; line: string | null } {
  if (!post) return { title: "Publish this update?", button: "Publish now", done: "Update published.", line: "Investors can read it as soon as you publish." };
  if (post.status === "published") return { title: "Publish your changes?", button: "Publish now", done: "Changes published.", line: "Investors see the changes at once. The post keeps its day and says when it was updated." };
  return {
    title: "Save your changes?",
    button: "Save changes",
    done: "Changes saved.",
    line: post.status === "waiting" ? "An Admin wrote this update. It still waits for your approval on its page." : "It stays rejected. Investors can't read it.",
  };
}

// ── The review ───────────────────────────────────────────────────────────────

export function reasonProblem(reason: string): string | null {
  const t = reason.trim();
  if (!t) return "Say why, so the Admin knows what to change.";
  if (t.length > REASON_MAX) return `Up to ${REASON_MAX} characters.`;
  return null;
}

export function decisionOf(id: string, kind: Decision["kind"], at: number, reason = ""): Decision | null {
  if (kind === "reject" && reasonProblem(reason)) return null;
  return { id, kind, reason: kind === "reject" ? reason.trim() : null, at };
}

// Blog (Figma Super Admin V2 › "Super Adimn Blog New" 7921:13729): the IDEEZA team's side of the creator
// Blog. One list of every blog sent to IDEEZA (search, Reuse Access, Written by, Status, Date Range, 14 a
// page), each blog's page (read it, Approve or Reject a blog waiting, Feature it, Post it to Medium,
// Delete), and the team's own blogs (Create New Blog, Edit, Change Thumbnail).
//
// One set of things with the creator side (lib/blog):
// - Categories are the creator Blog's BLOG_CATEGORIES; reject reasons are its REASONS (what the writer
//   reads) plus "Other" with the admin's own words; "Authorized for Use" is the writer's tick "Give access
//   to IDEEZA to future use" (`reuse.allowed`); Post to Medium is held without it and, once posted, records
//   `reuse.sharedOn` = Medium, so the writer sees "shared" and the tick locks (consent.ts).
// - Statuses are the creator side's (status.ts displayStatusOf): Pending = sent for review the first time,
//   Re-submitted = sent again after changes were asked (or a live blog's update), Approved = live,
//   Featured = the one live blog the team picked, Rejected = changes asked, Removed = taken off the
//   Newsfeed. Draft is only the team's own (a creator's draft is theirs alone, never listed here).
// - The blogs written in THIS browser by its creator account (ideeza:blog) are listed with the samples.
//   Approve / Reject on one of them is the review round its writer reads (`adminDecide` = the creator
//   side's `decide` with demo = false): the automatic demo check stands in for the IDEEZA team only while
//   the team hasn't decided, and never decides a blog twice.
// - The blogs reported on Users › Reports ("Build notes: …") are blogs here with the same titles; one the
//   Reports page took off the Newsfeed reads Removed here, with its reasons (an approved appeal brings it
//   back).
// - A live blog about a project Users › Projects & Products restricted or removed reads Removed too, with
//   that restriction's reasons, until the restriction is lifted (`removedByProjects`).
// - "Blog posts" on User Analytics, in User details and for a Top Active User is `blogPostsOf`: the blogs
//   of this list that are live (Approved or Featured), by the day they went live.
//
// Samples (Prototype only): blogs by the eight creators on User Management about their own Innovations
// projects (lib/admin/projects.ts: titles, pictures, products, parts), and the team's own blogs, written by
// Payroll's staff and the Super Admin. Approvals were made by Payroll's Admins. Times are fixed days between
// IDEEZA's launch and the samples' day, so the page reads the same on every visit.
//
// Departures from the Figma (each a decision):
// 1. One spelling for each word: "Re-submitted" (the badge, the filter and the details said it three
//    ways), "Unfeature" (the menu said "Unfeatured"), "View to Website", "Delete blog?".
// 2. The writer kinds are IDEEZA's: "User" for a creator, and the team's roles from Payroll (Super Admin,
//    Admin, Super Technician, Technician). The Figma's Freelancer and Manufacturer kinds are left out:
//    service providers have no blog on IDEEZA.
// 3. "Approved by" names who approved the blog; a blog nobody has approved yet (Pending, Re-submitted
//    the first time round, Rejected, Draft) shows "-" (the Figma filled it for every row).
// 4. Date & Time is when the blog reached its status (sent, approved, rejected, removed, last saved).
// 5. The Status filter adds Featured (it is a status in the table); the Figma's 7 sample categories are
//    the creator Blog's 8 (one list).
// 6. Reject: the reasons the writer reads, then "Other" (the Figma's "Wrong Information · Unclear Topic ·
//    Other" disagreed with its own Reject Reason panel). Describe Reason is required for Other and adds
//    detail to any other reason.
// 7. Post to Medium fails, with its reason, only for a real one: no thumbnail, or a title longer than
//    Medium takes (100 characters). Prototype only: nothing is posted.
// 8. A creator's own blog in this browser can't be deleted from here (its writer deletes it); a sample
//    one leaves the list (Undo).
// 9. View to Website opens the reading page of a blog written in this browser; the samples and the
//    team's blogs have no public page yet, so it is held with that reason.
//
// Relative imports only (node:test loads this).

import { decide } from "../blog/article";
import { BLOG_CATEGORIES } from "../blog/categories";
import { dayKey, type DayKey, type DayRange } from "../blog/date-range";
import { isEmptyDoc, normalizeDoc, readingMinutes } from "../blog/doc";
import { REASONS, reasonInfo, uniqueReasons } from "../blog/reasons";
import { displayStatusOf, lastReview } from "../blog/status";
import { ideezaHref } from "../blog/tag-link";
import { TITLE_MAX, TOPICS_MAX, type BlogArticle, type BlogCover, type BlogData, type BlogDoc, type BlogNode, type ReviewReason } from "../blog/types";
import { unit } from "./dashboard-data";
import { panelDayWords as dayWords } from "./words";
import { EMPTY_PROJECTS, projectsOf, reasonsWords, type AdminProject, type AdminProjectsStore } from "./projects";
import { EMPTY_REPORTS, reportsOf, type AdminReportsStore } from "./reports";
import { SAMPLE_ANCHOR } from "./sample-day";
import { staffOn, type StaffMember } from "./staff";

export { dayWords, TITLE_MAX, TOPICS_MAX };

// ── Words ────────────────────────────────────────────────────────────────────

export const BLOG_ADMIN_KEY = "ideeza:admin:blog";
/** The Figma's rows on a page. */
export const ROWS_PER_PAGE = 14;
/** A Feature or Unfeature can't be changed for this long (the Figma's 24 hours). */
export const FEATURE_HOLD_MS = 24 * 3_600_000;
/** Medium ignores a title longer than this (Medium's API: "Titles longer than 100 characters will be ignored"). */
export const MEDIUM_TITLE_MAX = 100;
/** The panel's own account (there is no admin sign-in yet). */
export const ADMIN_NAME = "Super Admin";
export const DESCRIBE_MAX = 500;

export type BlogStatus = "featured" | "approved" | "pending" | "resubmitted" | "rejected" | "draft" | "removed";
export const STATUS_WORD: Record<BlogStatus, string> = {
  featured: "Featured",
  approved: "Approved",
  pending: "Pending",
  resubmitted: "Re-submitted",
  rejected: "Rejected",
  draft: "Draft",
  removed: "Removed",
};
/** The Status filter: the Figma's order, with Featured beside Approved (as the creator side's filter). */
export const STATUS_FILTER: readonly BlogStatus[] = ["approved", "featured", "pending", "rejected", "draft", "removed", "resubmitted"];

export type ReuseFilter = "allow" | "not" | "medium";
export const REUSE_FILTER: readonly ReuseFilter[] = ["allow", "not", "medium"];
export const REUSE_WORD: Record<ReuseFilter, string> = { allow: "Allow for use", not: "Not Allow", medium: "Posted on Medium" };

export type WriterKind = "User" | "Super Admin" | "Admin" | "Super Technician" | "Technician";

export const categoryWord = (id: string | null) => BLOG_CATEGORIES.find((c) => c.id === id)?.label ?? null;
export const CATEGORY_OPTIONS = BLOG_CATEGORIES.map((c) => ({ value: c.id, label: c.label }));

/** "Other" beside the creator side's reasons. */
export const OTHER = "other";
export const REJECT_OPTIONS: readonly { value: string; label: string }[] = [
  ...Object.entries(REASONS).map(([id, r]) => ({ value: id, label: r.title.replace(/\.$/, "") })),
  { value: OTHER, label: "Other" },
];

/** "09:56 AM". */
export const clockWords = (at: number) => new Date(at).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });
export const dayOf = (at: number) => dayWords(dayKey(at));
export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

// ── A blog as this page reads it ─────────────────────────────────────────────

export type BlogPerson = { id: string; name: string; initials: string; color: string; kind: WriterKind; /** On User Management. */ userId: string | null };

/** Where it comes from: a sample, the team's own (written in this panel), or this browser's creator account. */
export type Origin = "sample" | "team" | "creator";

export type RejectRound = { at: number; reasons: ReviewReason[]; by: string };

export type AdminBlog = {
  id: string;
  origin: Origin;
  title: string;
  categoryId: string | null;
  topics: string[];
  /** An ideeza.com address in its https form. */
  tagLink: string | null;
  /** The body (a creator's own blog: read from its stored body, null here). */
  doc: BlogDoc | null;
  cover: BlogCover | null;
  /** A sample's picture (its project's). */
  picture: string | null;
  writer: BlogPerson;
  /** The IDEEZA team's own blog (the Figma's "personal blog"). */
  personal: boolean;
  /** Written by the Super Admin, this panel ("By Me"). */
  mine: boolean;
  status: BlogStatus;
  approvedBy: string | null;
  /** When it reached its status: the Date & Time column. */
  at: number;
  /** When it went live, if it is. */
  approvedAt: number | null;
  /** When it was first written or sent. */
  createdAt: number;
  /** "Authorized for Use": the writer ticked "Give access to IDEEZA to future use". */
  reuse: boolean;
  medium: { at: number } | null;
  /** Since when it is the Featured blog. */
  featuredAt: number | null;
  /** Every time changes were asked, oldest first. */
  rounds: RejectRound[];
  removed: { at: number; reasons: string[] } | null;
  /** The sample project it is about. */
  projectId: string | null;
  /** Which stored body a creator's blog reads: what was sent, or what readers see. */
  body: "doc" | "live" | null;
  /** A creator's own blog: its reading page in this browser. */
  readSlug: string | null;
};

// ── The admin's record ───────────────────────────────────────────────────────

/** A blog the team wrote or edited here. */
export type TeamRecord = {
  id: string;
  title: string;
  categoryId: string | null;
  topics: string[];
  tagLink: string | null;
  cover: BlogCover | null;
  doc: BlogDoc;
  reuse: boolean;
  /** Who wrote it: a sample team writer's id, or "super" (the Super Admin, this panel). */
  writer: string;
  published: boolean;
  createdAt: number;
  /** Published (or sent, for a staff writer). */
  postedAt: number | null;
  updatedAt: number;
};

/** The Super Admin's word on a sample blog. */
export type Decision = { id: string; kind: "approve" | "reject"; reasons: ReviewReason[]; at: number };

export type AdminBlogStore = {
  v: 1;
  saved: TeamRecord[];
  decisions: Decision[];
  /** The latest Feature / Unfeature: which blog is featured now (null: none), and when it changed. Absent: the samples'. */
  featured: { id: string | null; at: number } | null;
  /** Blogs posted to Medium from here (a creator's own blog records it in its own store). */
  medium: { id: string; at: number }[];
  deleted: string[];
};

export const EMPTY_BLOG_ADMIN: AdminBlogStore = { v: 1, saved: [], decisions: [], featured: null, medium: [], deleted: [] };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

function coverOf(v: unknown): BlogCover | null {
  if (!isObj(v) || typeof v.fileKey !== "string" || !v.fileKey || !isNum(v.x) || !isNum(v.y) || !isNum(v.zoom)) return null;
  return { fileKey: v.fileKey, x: v.x, y: v.y, zoom: v.zoom, alt: str(v.alt, 300) };
}

function reasonsOf(v: unknown): ReviewReason[] {
  return Array.isArray(v) ? v.filter(isObj).map((r) => ({ id: str(r.id, 60), detail: str(r.detail, DESCRIBE_MAX) })).filter((r) => r.id) : [];
}

function recordFrom(v: unknown): TeamRecord | null {
  if (!isObj(v) || typeof v.id !== "string" || !v.id || typeof v.writer !== "string" || !isNum(v.createdAt) || !isNum(v.updatedAt)) return null;
  const link = typeof v.tagLink === "string" ? ideezaHref(v.tagLink) : null;
  return {
    id: v.id,
    title: str(v.title, TITLE_MAX),
    categoryId: BLOG_CATEGORIES.some((c) => c.id === v.categoryId) ? (v.categoryId as string) : null,
    topics: Array.isArray(v.topics) ? v.topics.filter((t): t is string => typeof t === "string" && !!t.trim()).slice(0, TOPICS_MAX) : [],
    tagLink: link,
    cover: coverOf(v.cover),
    doc: normalizeDoc(v.doc),
    reuse: v.reuse === true,
    writer: v.writer,
    published: v.published === true,
    createdAt: v.createdAt,
    postedAt: isNum(v.postedAt) ? v.postedAt : null,
    updatedAt: v.updatedAt,
  };
}

/** What this browser holds, or nothing done when it holds something else. */
export function blogAdminStoreOf(raw: unknown): AdminBlogStore {
  if (!isObj(raw) || raw.v !== 1) return EMPTY_BLOG_ADMIN;
  const list = <T>(v: unknown, f: (x: unknown) => T | null): T[] => (Array.isArray(v) ? v.map(f).filter((x): x is T => x !== null) : []);
  const featured = isObj(raw.featured) && isNum(raw.featured.at) && (raw.featured.id === null || typeof raw.featured.id === "string") ? { id: raw.featured.id as string | null, at: raw.featured.at } : null;
  return {
    v: 1,
    saved: list(raw.saved, recordFrom),
    decisions: list(raw.decisions, (d) =>
      isObj(d) && typeof d.id === "string" && (d.kind === "approve" || d.kind === "reject") && isNum(d.at) ? { id: d.id, kind: d.kind, reasons: d.kind === "reject" ? reasonsOf(d.reasons) : [], at: d.at } : null,
    ),
    featured,
    medium: list(raw.medium, (m) => (isObj(m) && typeof m.id === "string" && isNum(m.at) ? { id: m.id, at: m.at } : null)),
    deleted: Array.isArray(raw.deleted) ? raw.deleted.filter((d): d is string => typeof d === "string") : [],
  };
}

// ── The people ───────────────────────────────────────────────────────────────

/** The panel's sample day: the newest sample blog is not after it. */
export const SAMPLE_DAY: DayKey = SAMPLE_ANCHOR;
const TONES = ["var(--color-violet-600)", "var(--color-blue-600)", "var(--color-green-600)", "var(--color-orange-600)", "var(--color-violet-700)", "var(--color-blue-700)"];
const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

export const SUPER_ADMIN: BlogPerson = { id: "super", name: ADMIN_NAME, initials: "SA", color: "var(--color-violet-600)", kind: "Super Admin", userId: null };

function staffPerson(m: StaffMember): BlogPerson {
  const kind: WriterKind = m.roleType === "admin" ? "Admin" : m.roleType === "super-technician" ? "Super Technician" : m.roleType === "technician" ? "Technician" : "Admin";
  return { id: m.id, name: m.name, initials: initialsOf(m.name), color: TONES[Math.floor(unit(`blog:${m.id}`) * TONES.length)]!, kind, userId: null };
}

let STAFF_CACHE: StaffMember[] | null = null;
const staff = () => (STAFF_CACHE ??= staffOn(SAMPLE_DAY).members);

/** A member of staff working on `day` in a role, picked by a word (the same word, the same person). */
function staffPick(word: string, day: DayKey, test: (m: StaffMember) => boolean): StaffMember {
  const pool = staff().filter((m) => test(m) && m.joined <= day && (!m.left || m.left >= day));
  const list = pool.length ? pool : staff().filter(test);
  return list[Math.floor(unit(word) * list.length)]!;
}

/** Who approved a sample: one of Payroll's Admins working that day. */
const approverOf = (id: string, at: number) => staffPick(`blog:approver:${id}`, dayKey(at), (m) => m.roleType === "admin").name;

let PROJECT_CACHE: AdminProject[] | null = null;
const sampleProjects = () => (PROJECT_CACHE ??= projectsOf(EMPTY_PROJECTS, SAMPLE_DAY));
function projectById(id: string): AdminProject {
  const p = sampleProjects().find((x) => x.id === id);
  if (!p) throw new Error(`No sample project ${id}`);
  return p;
}

function creatorPerson(p: AdminProject): BlogPerson {
  const c = p.creator;
  return { id: c.id, name: c.name, initials: c.initials, color: c.color, kind: "User", userId: c.userId };
}

// ── Sample bodies ────────────────────────────────────────────────────────────

const para = (text: string): BlogNode => ({ type: "paragraph", content: [{ type: "text", text }] });
const head = (text: string): BlogNode => ({ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text }] });
const bullets = (items: string[]): BlogNode => ({ type: "bulletList", content: items.map((t) => ({ type: "listItem", content: [para(t)] })) });
const docOf = (...content: BlogNode[]): BlogDoc => ({ type: "doc", content });

/** A creator's blog about their own project, in plain words from what the project is. */
function projectDoc(p: AdminProject, lead: string): BlogDoc {
  const parts = p.products.flatMap((x) => x.parts).slice(0, 6);
  return docOf(
    para(lead),
    head("What it is"),
    para(p.description),
    ...p.products.flatMap((x) => [head(p.products.length > 1 ? `The ${x.name}` : `How the ${x.name} works`), para(x.summary)]),
    ...(parts.length ? [head("The parts I used"), bullets(parts.map((x) => `${x.qty > 1 ? `${x.qty} × ` : ""}${x.name}: ${x.use}`))] : []),
    head("Try it yourself"),
    para(`Everything in this post is in ${p.title} on IDEEZA: the concept, the schematic, the board and the firmware. Open it on Innovations to see each piece.`),
  );
}

/** Local time on a day. */
const atOf = (day: DayKey, hour: number, minute = 0) => new Date(`${day}T00:00:00`).getTime() + hour * 3_600_000 + minute * 60_000;

type SampleState =
  | { kind: "approved"; on: DayKey; hour: number }
  | { kind: "pending"; on: DayKey; hour: number }
  | { kind: "rejected"; sent: DayKey; on: DayKey; hour: number; reasons: ReviewReason[] }
  /** Changes were asked (`rounds`), then it was sent again on `on`. */
  | { kind: "resubmitted"; on: DayKey; hour: number; rounds: { on: DayKey; reasons: ReviewReason[] }[] };

type CreatorSeed = {
  n: number;
  project: string;
  /** Empty: "Build notes: <project>", the title Users › Reports knows it by. */
  title: string;
  lead: string;
  category: string;
  topics: string[];
  written: DayKey;
  state: SampleState;
  reuse: boolean;
  medium?: DayKey;
  /** No picture chosen for it. */
  noPicture?: boolean;
};

const r = (id: keyof typeof REASONS, detail = ""): ReviewReason => ({ id, detail });

const CREATOR_SEEDS: readonly CreatorSeed[] = [
  { n: 1001, project: "p1", title: "Teaching an 18-servo hexapod to walk on grass", lead: "A walking robot that only works on a desk isn't much fun. This is how mine learned to cross the lawn.", category: "robotics", topics: ["Robotics", "ESP32"], written: "2025-07-28", state: { kind: "approved", on: "2025-08-04", hour: 11 }, reuse: true },
  { n: 1002, project: "p4", title: "What I learned laying out a 65 W GaN charger", lead: "Fast switching makes a small charger possible, and every millimetre of the layout matters.", category: "pcb", topics: ["PCB layout", "Power", "USB-C"], written: "2025-09-30", state: { kind: "approved", on: "2025-10-06", hour: 15 }, reuse: true, medium: "2025-10-14" },
  { n: 1003, project: "p9", title: "Why my MPPT controller beats a PWM one on cloudy days", lead: "I measured both controllers on the same panel for a month.", category: "pcb", topics: ["Power", "Batteries"], written: "2025-11-02", state: { kind: "approved", on: "2025-11-10", hour: 10 }, reuse: false },
  { n: 1004, project: "p3", title: "Making an e-ink watch last three weeks on one charge", lead: "Most of a watch's battery goes to the screen and the radio. Here is how I kept both asleep.", category: "firmware", topics: ["Firmware updates", "Power", "Wireless"], written: "2026-11-09", state: { kind: "approved", on: "2026-11-16", hour: 14 }, reuse: true },
  { n: 1005, project: "p6", title: "", lead: "Notes from building a palm-sized line follower, kept as I went.", category: "story", topics: ["Robotics", "Motors"], written: "2025-09-01", state: { kind: "approved", on: "2025-09-08", hour: 9 }, reuse: true },
  { n: 1006, project: "p20", title: "", lead: "Notes from building a four-channel mixer for contact microphones.", category: "story", topics: ["Sensors", "Prototyping"], written: "2026-06-02", state: { kind: "approved", on: "2026-06-09", hour: 16 }, reuse: false },
  { n: 1007, project: "p33", title: "", lead: "Notes from building a cuff that points the way by touch.", category: "story", topics: ["Motors", "Wireless"], written: "2026-11-24", state: { kind: "approved", on: "2026-11-28", hour: 12 }, reuse: false },
  { n: 1008, project: "p12", title: "One hub, four pots: wiring the watering probes", lead: "Four soil probes, one pump per pot, and a hub that has to keep them all honest.", category: "howto", topics: ["Sensors", "Wireless"], written: "2026-12-17", state: { kind: "pending", on: "2026-12-19", hour: 10 }, reuse: true },
  { n: 1009, project: "p22", title: "A LoRa weather station that runs all winter on solar", lead: "Short winter days are the real test of a solar station.", category: "story", topics: ["Power", "Wireless", "Enclosures"], written: "2026-12-16", state: { kind: "pending", on: "2026-12-18", hour: 15 }, reuse: false },
  {
    n: 1010,
    project: "p18",
    title: "Fitting live captions into a glasses clip",
    lead: "Two microphones, a tiny display and a battery, all in a clip you forget you are wearing.",
    category: "firmware",
    topics: ["Firmware updates", "Wireless"],
    written: "2026-12-04",
    state: { kind: "resubmitted", on: "2026-12-17", hour: 11, rounds: [{ on: "2026-12-10", reasons: [r("needs-detail", "Say how long the battery lasts and how you measured it."), r("hard-to-follow")] }] },
    reuse: true,
  },
  {
    n: 1011,
    project: "p28",
    title: "Measuring sleep stages from a ring",
    lead: "A ring has room for very little, and sleep is hard to measure well.",
    category: "firmware",
    topics: ["Sensors", "Firmware updates"],
    written: "2026-11-20",
    state: {
      kind: "resubmitted",
      on: "2026-12-19",
      hour: 9,
      rounds: [
        { on: "2026-11-27", reasons: [r("reads-like-ad", "It ends with three links to buy the ring.")] },
        { on: "2026-12-08", reasons: [r("image-rights"), r("needs-detail")] },
      ],
    },
    reuse: false,
  },
  { n: 1012, project: "p14", title: "A 0–30 V bench supply you can build in a weekend", lead: "Every bench needs a supply you trust.", category: "howto", topics: ["Power", "Prototyping"], written: "2026-12-12", state: { kind: "rejected", sent: "2026-12-13", on: "2026-12-15", hour: 16, reasons: [r("personal-unsafe", "The mains wiring steps need a safety warning and a fuse.")] }, reuse: true },
  { n: 1013, project: "p19", title: "Checking a USB-C power meter against a lab meter", lead: "A meter you can't trust is worse than no meter.", category: "pcb", topics: ["USB-C", "Power"], written: "2026-03-02", state: { kind: "approved", on: "2026-03-09", hour: 11 }, reuse: true },
  { n: 1014, project: "p26", title: "Designing a robot pet that charges itself", lead: "A robot pet that needs you to plug it in isn't much of a pet.", category: "robotics", topics: ["Robotics", "Batteries"], written: "2026-04-13", state: { kind: "approved", on: "2026-04-20", hour: 13 }, reuse: false },
  { n: 1015, project: "p34", title: "Why I chose supercapacitors for a jump starter", lead: "No lithium, no fire risk in a hot car, and it charges in minutes.", category: "pcb", topics: ["Power", "Batteries"], written: "2026-05-04", state: { kind: "approved", on: "2026-05-11", hour: 10 }, reuse: true, medium: "2026-05-20" },
  { n: 1016, project: "p10", title: "Building a lo-fi pedal around a bucket-brigade chip", lead: "The warble of old tape, from a chip older than I am.", category: "story", topics: ["Prototyping"], written: "2025-12-01", state: { kind: "approved", on: "2025-12-08", hour: 17 }, reuse: false },
  { n: 1017, project: "p13", title: "From breadboard to wrist: a heart-rate band", lead: "The breadboard worked on the first day. The band on my wrist took three months.", category: "howto", topics: ["Sensors", "Enclosures"], written: "2026-12-18", state: { kind: "pending", on: "2026-12-20", hour: 8 }, reuse: true, noPicture: true },
  { n: 1018, project: "p21", title: "Flying ten drones indoors with UWB", lead: "GPS doesn't work indoors, so my drones find each other by radio.", category: "robotics", topics: ["Wireless", "Robotics"], written: "2026-07-06", state: { kind: "approved", on: "2026-07-13", hour: 12 }, reuse: true },
  { n: 1019, project: "p5", title: "A pocket synth with a 16-step sequencer", lead: "Four voices and a speaker, small enough for a jacket pocket.", category: "firmware", topics: ["Firmware updates"], written: "2025-10-20", state: { kind: "approved", on: "2025-10-27", hour: 14 }, reuse: false },
  { n: 1020, project: "p7", title: "Choosing a real CO2 sensor for a room monitor", lead: "Most cheap CO2 sensors guess. This one measures.", category: "pcb", topics: ["Sensors"], written: "2026-01-12", state: { kind: "approved", on: "2026-01-19", hour: 9 }, reuse: true },
  { n: 1021, project: "p23", title: "Posture pendant: a buzz when you slouch", lead: "A small nudge, at the right moment, is all it takes.", category: "story", topics: ["Sensors", "Motors"], written: "2026-12-09", state: { kind: "rejected", sent: "2026-12-10", on: "2026-12-12", hour: 10, reasons: [r("image-rights", "Two of the photos look like stock pictures.")] }, reuse: false },
  { n: 1022, project: "p8", title: "Turning hand shapes into MIDI", lead: "Five flex sensors and a motion sensor make a glove that plays music.", category: "firmware", topics: ["Sensors", "Wireless"], written: "2026-02-09", state: { kind: "approved", on: "2026-02-16", hour: 15 }, reuse: false },
  { n: 1023, project: "p16", title: "Balancing on two wheels with stepper motors", lead: "Steppers are unusual for a balancing robot. Here is why I used them.", category: "robotics", topics: ["Motors", "Robotics"], written: "2026-08-10", state: { kind: "approved", on: "2026-08-17", hour: 11 }, reuse: true },
  { n: 1024, project: "p24", title: "Active balancing for 18650 packs", lead: "A pack is only as good as its weakest cell.", category: "pcb", topics: ["Batteries", "Power"], written: "2026-12-15", state: { kind: "pending", on: "2026-12-16", hour: 14 }, reuse: false },
  { n: 1025, project: "p31", title: "Adding a pick-and-place head to a 3D printer gantry", lead: "Placing parts by hand was the slowest step of every small batch.", category: "mfg", topics: ["Small batch", "Prototyping"], written: "2026-09-14", state: { kind: "approved", on: "2026-09-21", hour: 10 }, reuse: false },
  { n: 1026, project: "p36", title: "A cable-driven gripper that picks up eggs", lead: "One motor, three fingers, and a grip soft enough for an egg.", category: "mech", topics: ["3D printing", "Motors"], written: "2026-10-12", state: { kind: "approved", on: "2026-10-19", hour: 16 }, reuse: true },
  { n: 1027, project: "p2", title: "Soil sensors that report for six months on two AA cells", lead: "A sensor in a field has to look after itself for a long time.", category: "howto", topics: ["Sensors", "Batteries", "Wireless"], written: "2025-08-18", state: { kind: "approved", on: "2025-08-25", hour: 9 }, reuse: true },
];

/** The sample blog that is Featured, and since when. */
export const SAMPLE_FEATURED = { id: "blog-1004", at: atOf("2026-11-20", 10) };

type TeamSeed = {
  id: string;
  /** "super", or a staff pick. */
  writer: "super" | { word: string; role: "super-technician" | "technician" | "admin"; craft?: "pcb" | "code" | "3d" };
  title: string;
  category: string;
  topics: string[];
  doc: BlogDoc;
  written: DayKey;
  hour: number;
  state: "published" | "waiting" | "draft";
  reuse: boolean;
};

const TEAM_SEEDS: readonly TeamSeed[] = [
  {
    id: "blog-team-1",
    writer: "super",
    title: "Welcome to the IDEEZA Blog",
    category: "story",
    topics: ["Prototyping"],
    written: "2025-06-20",
    hour: 10,
    state: "published",
    reuse: true,
    doc: docOf(
      para("The IDEEZA Blog is where makers tell how they built what they built."),
      head("What to write about"),
      bullets(["How you made a project: the steps, the photos, what went wrong.", "How you shipped or sold it.", "What you learned that would save someone else a week."]),
      head("How a blog goes live"),
      para("When you publish, the IDEEZA team reads it first. Most blogs go live within a week. If something needs changing, you get the reasons and can send it again."),
    ),
  },
  {
    id: "blog-team-2",
    writer: { word: "team:pcb", role: "super-technician", craft: "pcb" },
    title: "How IDEEZA checks a board before it reaches the factory",
    category: "pcb",
    topics: ["PCB layout", "Small batch"],
    written: "2026-12-09",
    hour: 11,
    state: "published",
    reuse: true,
    doc: docOf(
      para("Every board built in the AI workspace goes through a design check before anyone can order it."),
      head("What the check looks at"),
      bullets(["Tracks and gaps the factory can make.", "Holes and pads of the right size.", "Parts that sit too close to the edge.", "Nets that aren't joined up."]),
      head("What you see"),
      para("The PCB tab says Design check: no problems, or lists each problem in plain words with the place on the board. Select one and the board shows it."),
    ),
  },
  {
    id: "blog-team-3",
    writer: { word: "team:check", role: "technician", craft: "pcb" },
    title: "Five things the design check finds most often",
    category: "howto",
    topics: ["PCB layout"],
    written: "2026-12-18",
    hour: 16,
    state: "waiting",
    reuse: true,
    doc: docOf(
      para("We looked at the problems the design check found on boards this month. Five come up again and again."),
      head("The five"),
      bullets(["A track cut by a moved part.", "Two pads too close after a footprint change.", "A via left under a part.", "Silkscreen over a pad.", "A connector too far from the board edge."]),
      head("How to avoid them"),
      para("Run the check after every change you make by hand, not only before you order."),
    ),
  },
  {
    id: "blog-team-4",
    writer: { word: "team:3d", role: "super-technician", craft: "3d" },
    title: "Picking a material for your first printed enclosure",
    category: "mech",
    topics: ["3D printing", "Enclosures"],
    written: "2026-12-19",
    hour: 12,
    state: "draft",
    reuse: false,
    doc: docOf(para("PLA, PETG or ASA? It depends on where the product will live."), head("Indoors"), para("PLA is easy to print and fine for a desk.")),
  },
  {
    id: "blog-team-5",
    writer: "super",
    title: "What the 3D print button does",
    category: "mech",
    topics: ["3D printing"],
    written: "2026-12-11",
    hour: 9,
    state: "published",
    reuse: true,
    doc: docOf(
      para("Every product's 3D Module tab now has a 3D print button."),
      head("From the model to the plate"),
      para("It opens a slicer inside IDEEZA: pick your printer, the material and the quality, and the enclosure is laid on the plate and sliced in the browser."),
      head("Sent to your printer"),
      para("Print connects to the printer on your network and sends the job. A window follows the print layer by layer, and you can close it while the printer keeps going."),
    ),
  },
];

function teamWriterOf(w: TeamSeed["writer"], day: DayKey): BlogPerson {
  if (w === "super") return SUPER_ADMIN;
  return staffPerson(staffPick(w.word, day, (m) => m.roleType === w.role && (!w.craft || m.crafts.includes(w.craft))));
}

/** The team's sample blogs as records (the Super Admin's ids are "super"). */
export const TEAM_SAMPLES: readonly TeamRecord[] = TEAM_SEEDS.map((s) => {
  const at = atOf(s.written, s.hour);
  return {
    id: s.id,
    title: s.title,
    categoryId: s.category,
    topics: s.topics,
    tagLink: null,
    cover: null,
    doc: s.doc,
    reuse: s.reuse,
    writer: s.writer === "super" ? "super" : `staff:${s.writer.word}`,
    published: s.state === "published",
    createdAt: at - 2 * 3_600_000,
    postedAt: s.state === "draft" ? null : at,
    updatedAt: at,
  };
});
const TEAM_WRITERS: Record<string, TeamSeed["writer"]> = Object.fromEntries(TEAM_SEEDS.filter((s) => s.writer !== "super").map((s) => [`staff:${(s.writer as { word: string }).word}`, s.writer]));

// ── The samples as blogs ─────────────────────────────────────────────────────

export const buildNotesTitle = (projectTitle: string) => `Build notes: ${projectTitle}`;

type Base = Omit<AdminBlog, "status" | "approvedBy" | "at" | "approvedAt" | "medium" | "featuredAt" | "removed"> & {
  seed: SampleState;
  seedMedium: number | null;
};

let SAMPLE_CACHE: Base[] | null = null;
function sampleBases(): Base[] {
  if (SAMPLE_CACHE) return SAMPLE_CACHE;
  SAMPLE_CACHE = CREATOR_SEEDS.map((s) => {
    const p = projectById(s.project);
    const rounds: RejectRound[] =
      s.state.kind === "resubmitted"
        ? s.state.rounds.map((x, i) => ({ at: atOf(x.on, 10 + i), reasons: x.reasons, by: "" }))
        : s.state.kind === "rejected"
          ? [{ at: atOf(s.state.on, s.state.hour), reasons: s.state.reasons, by: "" }]
          : [];
    const id = `blog-${s.n}`;
    return {
      id,
      origin: "sample" as const,
      title: s.title || buildNotesTitle(p.title),
      categoryId: s.category,
      topics: s.topics,
      tagLink: null,
      doc: projectDoc(p, s.lead),
      cover: null,
      picture: s.noPicture ? null : p.image,
      writer: creatorPerson(p),
      personal: false,
      mine: false,
      createdAt: atOf(s.written, 9),
      reuse: s.reuse,
      rounds: rounds.map((x) => ({ ...x, by: approverOf(`${id}:r${x.at}`, x.at) })),
      projectId: p.id,
      body: null,
      readSlug: null,
      seed: s.state,
      seedMedium: s.medium ? atOf(s.medium, 11) : null,
    };
  });
  return SAMPLE_CACHE;
}

/** The sample blogs' titles and writers, for the pages that name them (Users › Reports). */
export const sampleBlogTitles = () => sampleBases().map((b) => ({ id: b.id, title: b.title, projectId: b.projectId, writer: b.writer.name }));

function sampleBlog(b: Base, store: AdminBlogStore): AdminBlog {
  const { seed, seedMedium, ...rest } = b;
  const decision = store.decisions.filter((d) => d.id === b.id).sort((x, y) => x.at - y.at).pop() ?? null;
  const rounds = [...rest.rounds, ...store.decisions.filter((d) => d.id === b.id && d.kind === "reject").map((d) => ({ at: d.at, reasons: d.reasons, by: ADMIN_NAME }))];
  let status: BlogStatus;
  let at: number;
  let approvedAt: number | null = null;
  let approvedBy: string | null = null;
  if (decision?.kind === "approve") {
    status = "approved";
    at = decision.at;
    approvedAt = decision.at;
    approvedBy = ADMIN_NAME;
  } else if (decision?.kind === "reject") {
    status = "rejected";
    at = decision.at;
  } else if (seed.kind === "approved") {
    status = "approved";
    at = atOf(seed.on, seed.hour);
    approvedAt = at;
    approvedBy = approverOf(b.id, at);
  } else {
    status = seed.kind;
    at = atOf(seed.on, seed.hour);
  }
  const mediumAt = store.medium.find((m) => m.id === b.id)?.at ?? seedMedium;
  return { ...rest, rounds, status, at, approvedAt, approvedBy, medium: mediumAt ? { at: mediumAt } : null, featuredAt: null, removed: null };
}

function teamBlog(rec: TeamRecord, store: AdminBlogStore): AdminBlog {
  const seedWriter = TEAM_WRITERS[rec.writer];
  const writer = rec.writer === "super" || !seedWriter ? SUPER_ADMIN : teamWriterOf(seedWriter, dayKey(rec.createdAt));
  const decision = store.decisions.filter((d) => d.id === rec.id).sort((x, y) => x.at - y.at).pop() ?? null;
  const rounds = store.decisions.filter((d) => d.id === rec.id && d.kind === "reject").map((d) => ({ at: d.at, reasons: d.reasons, by: ADMIN_NAME }));
  let status: BlogStatus;
  let at = rec.updatedAt;
  let approvedAt: number | null = null;
  let approvedBy: string | null = null;
  if (!rec.postedAt) status = "draft";
  else if (rec.published || decision?.kind === "approve") {
    status = "approved";
    approvedAt = decision?.kind === "approve" ? decision.at : rec.postedAt;
    approvedBy = ADMIN_NAME;
    at = Math.max(approvedAt, rec.updatedAt);
  } else if (decision?.kind === "reject") {
    status = "rejected";
    at = decision.at;
  } else {
    status = rounds.length ? "resubmitted" : "pending";
    at = rec.postedAt;
  }
  const mediumAt = store.medium.find((m) => m.id === rec.id)?.at ?? null;
  return {
    id: rec.id,
    origin: "team",
    title: rec.title,
    categoryId: rec.categoryId,
    topics: rec.topics,
    tagLink: rec.tagLink,
    doc: rec.doc,
    cover: rec.cover,
    picture: null,
    writer,
    personal: true,
    mine: writer.id === "super",
    status,
    approvedBy,
    at,
    approvedAt,
    createdAt: rec.createdAt,
    reuse: rec.reuse,
    medium: mediumAt ? { at: mediumAt } : null,
    featuredAt: null,
    rounds,
    removed: null,
    projectId: null,
    body: null,
    readSlug: null,
  };
}

/** A blog this browser's creator account sent to IDEEZA (its drafts are its own: never listed). */
export function creatorBlog(a: BlogArticle, writer: { name: string }, readSlug: string | null): AdminBlog | null {
  const d = displayStatusOf(a);
  if (d === "draft") return null;
  const meta = d === "approved" || d === "featured" || d === "removed" ? (a.live ?? a.draft) : a.draft;
  const approvedRound = [...a.reviews].reverse().find((x) => x.outcome === "approved") ?? null;
  const reviewer = (demo: boolean) => (demo ? "Automatic check (demo)" : ADMIN_NAME);
  const last = lastReview(a);
  const at =
    d === "removed" && a.takenDown
      ? a.takenDown.at
      : a.submission
        ? a.submission.at
        : d === "rejected" && last
          ? last.at
          : (a.live?.approvedAt ?? a.updatedAt);
  const name = writer.name.trim() || "Creator";
  return {
    id: a.id,
    origin: "creator",
    title: meta.title.trim() || "Untitled draft",
    categoryId: meta.categoryId,
    topics: meta.topics,
    tagLink: meta.projectId && meta.projectId.startsWith("https://") ? meta.projectId : null,
    doc: null,
    cover: meta.cover,
    picture: null,
    writer: { id: "creator", name, initials: initialsOf(name), color: "var(--color-violet-600)", kind: "User", userId: null },
    personal: false,
    mine: false,
    status: d === "featured" ? "approved" : d,
    approvedBy: a.live && approvedRound ? reviewer(approvedRound.demo) : null,
    at,
    approvedAt: a.live?.approvedAt ?? null,
    createdAt: a.createdAt,
    reuse: a.reuse.allowed,
    medium: a.reuse.sharedOn?.where === "Medium" ? { at: a.reuse.sharedOn.at } : null,
    featuredAt: null,
    rounds: a.reviews.filter((x) => x.outcome === "changes").map((x) => ({ at: x.at, reasons: uniqueReasons(x.reasons), by: reviewer(x.demo) })),
    removed: a.takenDown ? { at: a.takenDown.at, reasons: uniqueReasons(a.takenDown.reasons).map((x) => reasonInfo(x.id).title) } : null,
    projectId: null,
    body: d === "approved" || d === "featured" || d === "removed" ? "live" : "doc",
    readSlug: a.live ? readSlug : null,
  };
}

/** Which blog is Featured now, and since when. */
export function featuredOf(store: AdminBlogStore): { id: string | null; at: number } {
  return store.featured ?? SAMPLE_FEATURED;
}

/** Blogs Users › Reports took off the Newsfeed (by title), with the reasons the reports gave. */
export function removedByReports(reports: AdminReportsStore, today: DayKey): Map<string, { at: number; reasons: string[] }> {
  const out = new Map<string, { at: number; reasons: string[] }>();
  for (const c of reportsOf(reports, today)) {
    if (c.source !== "blog" || !c.state.removed) continue;
    if (c.state.appeal?.decision?.kind === "approved") continue;
    out.set(c.target.name, { at: c.state.removed.at, reasons: [...new Set(c.reports.map((x) => x.type))] });
  }
  return out;
}

/** Projects that aren't open now (restricted, or removed after its week), with when and why. */
export function removedByProjects(projects: AdminProjectsStore, today: DayKey): Map<string, { at: number; reasons: string[] }> {
  const out = new Map<string, { at: number; reasons: string[] }>();
  for (const p of projectsOf(projects, today)) {
    if (p.status === "active" || !p.restriction) continue;
    out.set(p.id, { at: atOf(p.restriction.on, 12), reasons: reasonsWords(p.restriction.reasons, p.restriction.other) });
  }
  return out;
}

export type BlogSources = {
  store: AdminBlogStore;
  /** This browser's creator account's blogs (ideeza:blog) and its name. */
  creator: { data: BlogData; name: string; slugOf: (a: BlogArticle) => string } | null;
  reports?: AdminReportsStore;
  projects?: AdminProjectsStore;
  today: DayKey;
};

/** Every blog on the page, newest first: the samples (as decided here), the team's, and the creator's. */
export function blogsOf(src: BlogSources): AdminBlog[] {
  const { store } = src;
  const savedById = new Map(store.saved.map((x) => [x.id, x] as const));
  const teamIds = new Set(TEAM_SAMPLES.map((t) => t.id));
  const team = [...TEAM_SAMPLES.map((t) => savedById.get(t.id) ?? t), ...store.saved.filter((x) => !teamIds.has(x.id))];
  const removals = removedByReports(src.reports ?? EMPTY_REPORTS, src.today);
  const closed = removedByProjects(src.projects ?? EMPTY_PROJECTS, src.today);
  const featured = featuredOf(store);
  const gone = new Set(store.deleted);
  const rows: AdminBlog[] = [
    ...sampleBases().map((b) => sampleBlog(b, store)),
    ...team.map((t) => teamBlog(t, store)),
    ...(src.creator ? src.creator.data.articles.map((a) => creatorBlog(a, { name: src.creator!.name }, src.creator!.slugOf(a))).filter((x): x is AdminBlog => !!x) : []),
  ];
  return rows
    .filter((b) => !gone.has(b.id))
    .map((b) => {
      const removal = b.origin === "sample" ? (removals.get(b.title) ?? (b.projectId ? closed.get(b.projectId) : undefined)) : undefined;
      if (removal && b.status === "approved") return { ...b, status: "removed" as const, at: removal.at, removed: removal };
      if (b.id === featured.id && b.status === "approved") return { ...b, status: "featured" as const, featuredAt: featured.at };
      return b;
    })
    .sort((x, y) => y.at - x.at);
}

// ── Counting them (User Analytics, User details, Top Active User) ────────────

/** What a count of blogs reads: the same records as the Blog page. */
export type BlogCountSources = Omit<BlogSources, "store" | "today"> & { store?: AdminBlogStore };
const NO_SOURCES: BlogCountSources = { creator: null };
type Live = { writerId: string; day: DayKey };
const LIVE_CACHE = new WeakMap<BlogCountSources, { today: DayKey; rows: Live[] }>();

function liveBlogs(src: BlogCountSources, today: DayKey): Live[] {
  const hit = LIVE_CACHE.get(src);
  if (hit && hit.today === today) return hit.rows;
  const rows = blogsOf({ ...src, store: src.store ?? EMPTY_BLOG_ADMIN, today })
    .filter((b) => (b.status === "approved" || b.status === "featured") && b.approvedAt !== null)
    .map((b) => ({ writerId: b.writer.userId ?? b.writer.id, day: dayKey(b.approvedAt!) }))
    .filter((b) => b.day <= today);
  LIVE_CACHE.set(src, { today, rows });
  return rows;
}

/** How many of the Blog page's blogs are live (Approved or Featured) on `today`: all of them, those that
 *  went live in `range`, and / or one writer's (their User Management id). Keep `src` the same object
 *  between calls (a memo), so the list is read once. */
export function blogPostsOf(today: DayKey, opts: { range?: DayRange | null; userId?: string } = {}, src: BlogCountSources = NO_SOURCES): number {
  const { range, userId } = opts;
  return liveBlogs(src, today).filter((b) => (!userId || b.writerId === userId) && (!range || (b.day >= range.from && b.day <= range.to))).length;
}

export const blogById = (rows: readonly AdminBlog[], id: string) => rows.find((b) => b.id === id) ?? null;

/** The words under a title on the blog's page: "5 min read • 28-Mar-2024". */
export function readLine(doc: BlogDoc | null, at: number): string {
  const parts = [doc && !isEmptyDoc(doc) ? `${readingMinutes(doc)} min read` : null, dayOf(at)];
  return parts.filter(Boolean).join(" • ");
}

// ── Search and filters ───────────────────────────────────────────────────────

/** `writer`: "me" (By Me), a writer's name, or all. */
export type BlogFilters = { q: string; reuse: ReuseFilter | "all"; writer: string | "all"; statuses: BlogStatus[]; range: DayRange | null };
export const NO_BLOG_FILTERS: BlogFilters = { q: "", reuse: "all", writer: "all", statuses: [], range: null };
export const isFiltered = (f: BlogFilters) => !!f.q.trim() || f.reuse !== "all" || f.writer !== "all" || f.statuses.length > 0 || !!f.range;

export function filterBlogs(rows: readonly AdminBlog[], f: BlogFilters): AdminBlog[] {
  const q = f.q.trim().toLowerCase();
  return rows.filter((b) => {
    if (q && !b.title.toLowerCase().includes(q) && !b.writer.name.toLowerCase().includes(q)) return false;
    if (f.reuse === "allow" && !b.reuse) return false;
    if (f.reuse === "not" && b.reuse) return false;
    if (f.reuse === "medium" && !b.medium) return false;
    if (f.writer === "me" && !b.mine) return false;
    if (f.writer !== "all" && f.writer !== "me" && b.writer.name !== f.writer) return false;
    if (f.statuses.length && !f.statuses.includes(b.status)) return false;
    if (f.range) {
      const d = dayKey(b.at);
      if (d < f.range.from || d > f.range.to) return false;
    }
    return true;
  });
}

/** Everyone who wrote a blog here, A–Z, the Super Admin left out (that's "By Me"). */
export function writersOf(rows: readonly AdminBlog[]): BlogPerson[] {
  const seen = new Map<string, BlogPerson>();
  for (const b of rows) if (!b.mine && !seen.has(b.writer.name)) seen.set(b.writer.name, b.writer);
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
}

// ── What can be done to a blog ───────────────────────────────────────────────

export type BlogAction = "quick-view" | "website" | "edit" | "feature" | "unfeature" | "thumbnail" | "medium" | "approve" | "reject" | "delete";
export const ACTION_WORD: Record<BlogAction, string> = {
  "quick-view": "Quick View",
  website: "View to Website",
  edit: "Edit",
  feature: "Feature",
  unfeature: "Unfeature",
  thumbnail: "Change Thumbnail",
  medium: "Post to Medium",
  approve: "Approve",
  reject: "Reject",
  delete: "Delete",
};

export type MenuRow = { action: BlogAction; held: string | null };

/** Why Feature / Unfeature waits: the last change was under 24 hours ago. */
export function featureHold(store: AdminBlogStore, now: number, which: "feature" | "unfeature"): string | null {
  const f = featuredOf(store);
  if (now - f.at >= FEATURE_HOLD_MS) return null;
  const left = Math.max(1, Math.ceil((f.at + FEATURE_HOLD_MS - now) / 3_600_000));
  const when = left === 1 ? "within the hour" : `in ${left} hours`;
  return which === "unfeature" ? `You can unfeature this blog ${when}.` : `You can change the featured blog ${when}.`;
}

/** Why Post to Medium waits, or null. */
export function mediumHold(b: AdminBlog): string | null {
  if (b.medium) return `Posted on Medium on ${dayOf(b.medium.at)}.`;
  if (!b.reuse) return "The writer didn't give IDEEZA access to use this blog.";
  return null;
}

/** What Medium would refuse, or null. */
export function mediumProblem(b: Pick<AdminBlog, "cover" | "picture" | "title">): string | null {
  if (!b.cover && !b.picture) return "It has no thumbnail. Medium needs one to show the post.";
  if (b.title.length > MEDIUM_TITLE_MAX) return `Its title has ${b.title.length} characters. Medium takes up to ${MEDIUM_TITLE_MAX}.`;
  return null;
}

const WEBSITE_HELD = "Sample and IDEEZA team blogs have no reader page yet (Prototype only).";
const DELETE_CREATOR = "Only its writer can delete this blog.";

/** The row's ⋮, by status (the Figma's frames 8–13 and 16). */
export function menuOf(b: AdminBlog, store: AdminBlogStore, now: number): MenuRow[] {
  const row = (action: BlogAction, held: string | null = null): MenuRow => ({ action, held });
  const website = row("website", b.readSlug ? null : WEBSITE_HELD);
  const medium = row("medium", mediumHold(b));
  switch (b.status) {
    case "featured":
      return b.personal
        ? [row("quick-view"), website, row("edit"), row("unfeature", featureHold(store, now, "unfeature")), row("thumbnail"), medium, row("delete")]
        : [row("quick-view"), website, row("unfeature", featureHold(store, now, "unfeature")), medium];
    case "approved":
      return b.personal
        ? [row("quick-view"), website, row("edit"), row("feature", featureHold(store, now, "feature")), row("thumbnail"), medium, row("delete")]
        : [row("quick-view"), website, row("feature", featureHold(store, now, "feature")), medium];
    case "draft":
      return [row("edit"), row("delete")];
    case "pending":
    case "resubmitted":
      return [row("quick-view"), row("approve"), row("reject")];
    case "rejected":
      return b.personal ? [row("quick-view"), row("edit"), row("delete")] : [row("quick-view")];
    case "removed":
      return [row("quick-view")];
  }
}

/** The blog page's ⋮ (the Figma's Blog Details frames): what the header's buttons don't do. */
export function pageMenuOf(b: AdminBlog, store: AdminBlogStore, now: number): MenuRow[] {
  const all = menuOf(b, store, now).filter((m) => m.action !== "quick-view" && m.action !== "approve" && m.action !== "reject");
  // Pending (b12) has no ⋮; Re-Submitted (b15) has Delete.
  if (b.status === "pending") return [];
  if (b.status === "resubmitted") return [{ action: "delete", held: b.origin === "creator" ? DELETE_CREATOR : null }];
  return all;
}

// ── The admin's changes ──────────────────────────────────────────────────────

/** Approve or reject a sample or team blog waiting for review. Null when the blog doesn't wait. */
export function decided(store: AdminBlogStore, b: AdminBlog, kind: "approve" | "reject", reasons: ReviewReason[], at: number): AdminBlogStore | null {
  if (b.origin === "creator" || (b.status !== "pending" && b.status !== "resubmitted")) return null;
  if (kind === "reject" && !reasons.length) return null;
  return { ...store, decisions: [...store.decisions, { id: b.id, kind, reasons: kind === "reject" ? reasons : [], at }] };
}

/** The creator side's review round, decided by the IDEEZA team (never the demo check). */
export function adminDecide(data: BlogData, id: string, kind: "approve" | "reject", reasons: ReviewReason[], at: number): BlogData {
  return decide(data, id, kind === "approve" ? "approved" : "changes", reasons, at, false);
}

/** Feature `id` (Unfeature: null). Held while the last change is under 24 hours old. */
export function featuring(store: AdminBlogStore, id: string | null, at: number): AdminBlogStore | null {
  if (featureHold(store, at, id ? "feature" : "unfeature")) return null;
  return { ...store, featured: { id, at } };
}

export function postedToMedium(store: AdminBlogStore, id: string, at: number): AdminBlogStore {
  return { ...store, medium: [...store.medium.filter((m) => m.id !== id), { id, at }] };
}

export function deleting(store: AdminBlogStore, id: string): AdminBlogStore {
  return { ...store, deleted: [...store.deleted.filter((x) => x !== id), id] };
}

/** The reasons a rejection sends: one picked from the list (with the admin's words), or Other with them. */
export function rejectReasonsOf(pick: string | null, describe: string): ReviewReason[] | null {
  if (!pick || rejectProblem(pick, describe)) return null;
  return [{ id: pick, detail: describe.trim().slice(0, DESCRIBE_MAX) }];
}

export function rejectProblem(pick: string | null, describe: string): string | null {
  if (!pick) return "Select a reason.";
  if (pick === OTHER && !describe.trim()) return "Describe the reason, so the writer knows what to change.";
  if (describe.trim().length > DESCRIBE_MAX) return `Up to ${DESCRIBE_MAX} characters.`;
  return null;
}

/** A reason as the writer reads it: its title, then the admin's words. */
export function reasonLine(x: ReviewReason): string {
  const title = x.id === OTHER ? "" : reasonInfo(x.id).title;
  return [title, x.detail.trim()].filter(Boolean).join(" ");
}

// ── Writing (the team's own blogs) ───────────────────────────────────────────

export type BlogForm = { title: string; categoryId: string | null; topics: string[]; tagLink: string; cover: BlogCover | null; doc: BlogDoc; reuse: boolean };
export const EMPTY_DOC: BlogDoc = { type: "doc", content: [] };
export const EMPTY_FORM: BlogForm = { title: "", categoryId: null, topics: [], tagLink: "", cover: null, doc: EMPTY_DOC, reuse: true };

export const linkWords = (href: string) => href.replace(/^https:\/\//, "");

export const formOf = (r: TeamRecord): BlogForm => ({
  title: r.title,
  categoryId: r.categoryId,
  topics: [...r.topics],
  tagLink: r.tagLink ? linkWords(r.tagLink) : "",
  cover: r.cover,
  doc: r.doc,
  reuse: r.reuse,
});

export function sameForm(a: BlogForm, b: BlogForm): boolean {
  return (
    a.title === b.title &&
    a.categoryId === b.categoryId &&
    a.tagLink.trim() === b.tagLink.trim() &&
    a.topics.join("\n") === b.topics.join("\n") &&
    JSON.stringify(a.cover) === JSON.stringify(b.cover) &&
    JSON.stringify(a.doc) === JSON.stringify(b.doc) &&
    a.reuse === b.reuse
  );
}

export type Missing = "category" | "link" | "title" | "body";
export const MISSING_WORD: Record<Missing, string> = {
  category: "Choose a blog category.",
  link: "Paste a link to a page on ideeza.com, or leave it empty.",
  title: "Add a title.",
  body: "Write something first.",
};

/** What stops Preview and Publish, in the page's order. */
export function missingOf(f: BlogForm): Missing[] {
  const out: Missing[] = [];
  if (!f.categoryId) out.push("category");
  if (f.tagLink.trim() && !ideezaHref(f.tagLink)) out.push("link");
  if (!f.title.trim()) out.push("title");
  if (isEmptyDoc(f.doc)) out.push("body");
  return out;
}

export function heldReason(f: BlogForm): string | null {
  const m = missingOf(f);
  if (!m.length) return null;
  const words: Record<Missing, string> = { category: "choose a blog category", link: "fix the tag link", title: "add a title", body: "write the blog" };
  const parts = m.map((x) => words[x]);
  return `To publish, ${parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`}.`;
}

/** Whether there is anything to keep as a draft. */
export const hasWriting = (f: BlogForm) => !!f.title.trim() || !isEmptyDoc(f.doc) || !!f.categoryId;

/** A new blog's id, after every one ever made here (deleted ones too, so pictures never mix). */
export function nextTeamIdOf(store: AdminBlogStore): string {
  const ids = [...TEAM_SAMPLES.map((t) => t.id), ...store.saved.map((x) => x.id), ...store.deleted];
  const top = ids.reduce((n, id) => (id.startsWith("blog-team-") ? Math.max(n, Number(id.slice(10)) || 0) : n), 0);
  return `blog-team-${top + 1}`;
}

/** The record to keep: a draft (`publish` false) or published. An edit keeps its writer and day. */
export function teamRecordOf(f: BlogForm, id: string, now: number, before: TeamRecord | null, publish: boolean): TeamRecord | null {
  if (publish && (missingOf(f).length || !f.cover)) return null;
  const published = publish || (before?.published ?? false);
  return {
    id,
    title: f.title.trim().slice(0, TITLE_MAX),
    categoryId: f.categoryId,
    topics: f.topics.slice(0, TOPICS_MAX),
    tagLink: f.tagLink.trim() ? ideezaHref(f.tagLink) : null,
    cover: f.cover,
    doc: normalizeDoc(f.doc),
    reuse: f.reuse,
    writer: before?.writer ?? "super",
    published,
    createdAt: before?.createdAt ?? now,
    postedAt: publish ? (before?.postedAt ?? now) : (before?.postedAt ?? null),
    updatedAt: now,
  };
}

/** The team record behind a blog (a sample team blog as it came, or as saved here). */
export function teamRecordById(store: AdminBlogStore, id: string): TeamRecord | null {
  return store.saved.find((x) => x.id === id) ?? TEAM_SAMPLES.find((t) => t.id === id) ?? null;
}

export function savingTeam(store: AdminBlogStore, rec: TeamRecord): AdminBlogStore {
  return { ...store, saved: [...store.saved.filter((x) => x.id !== rec.id), rec], deleted: store.deleted.filter((x) => x !== rec.id) };
}

/** The publish dialog's words: Save and Publish for a new or draft blog, Update for a published one. */
export function publishWords(rec: TeamRecord | null): { button: string; done: string } {
  return rec?.published ? { button: "Update", done: "Blog updated." } : { button: "Save and Publish", done: "Blog published." };
}

// Users › Reports (Figma Super Admin V2 › Reports | Margered with Marketplace reports, 2531:61454).
//
// What people reported on IDEEZA, one row for each thing reported: a project, a product, a blog, a
// comment, a message or a profile, with every report made on it. The admin can warn its maker, deny
// the reports (nothing was wrong), or take a project, product, blog or comment off the Newsfeed; a maker
// who disagrees appeals, and the admin approves the appeal (the action is undone) or rejects it.
//
// Prototype only: the reports are samples, made of the creator side's own things — the sample projects
// and products on Innovations, their sample comments (the one the creator side already hides as spam is
// here, reported and removed), the people on User Management — and each report gives a reason the
// creator side's own report dialog offers for that kind of thing. What the admin does is kept in this
// browser (ideeza:admin:reports). Times are worked out against one fixed day, never the clock, so the
// page reads the same on every visit.
//
// Fixed from the Figma (owner 2026-12-17 "report"; the decisions are in HANDOFF):
// - A row is one reported thing with all its reports (the Figma's details list several reports, with
//   different types, on one source). Its Report type is the reason given most, "+2 other reasons" under
//   it when people gave more than one.
// - The reasons are the creator side's: a post's (Spam, Harassment or hate, Stolen design, Misleading,
//   Something else) for a project, product, blog or comment, a profile's and a message's their own. The
//   Figma's Others › words is Something else › the reporter's words.
// - The source names the thing (Project › Smart Plant Pot), not the NFT tab it was reported from: the
//   creator side's Report is about a project or product, never one of its NFTs.
// - Denied is grey, not red: nothing happens to the thing. Red stays for Removed.
// - What each status means: New (reports wait), Warned, Denied, Removed (off the Newsfeed), Appealed (the
//   maker asks to undo the warning or the removal), Solved (the appeal was decided). Issue warning is
//   held once the maker is warned, Deny once denied, Remove once it is off the Newsfeed.
// - A profile or a message can't be removed (the Figma's menus leave it out); a warning can be appealed
//   as a removal can (the Figma's Profile › John Smith reads Appealed).
// - Report IDs count up (REPORT-1001 …); the Figma drew one placeholder on every row.
// - No sample blog post by another maker exists on the creator side yet, so a reported blog carries its
//   writer's sample project's name ("Build notes: …").
//
// Relative imports only (node:test loads this).

import { dayKey, type DayKey } from "../blog/date-range";
import { sampleCommentsOf, SAMPLE_POSTS } from "../innovations/sample-posts";
import { personOf } from "../innovations/people";
import { REPORT_REASONS as PROFILE_REASONS } from "../people/reports";
import { unit } from "./dashboard-data";
import { EMPTY_PROJECTS, projectsOf, type AdminProject } from "./projects";
import { SAMPLE_ANCHOR, SAMPLE_RESTRICTED } from "./sample-day";
import { samplePeopleOf } from "./user-management";
import { dayWords } from "./words";

export { dayWords };

/** The panel's own account (there is no admin sign-in yet): who took an action. */
export const ADMIN_NAME = "Super Admin";

// ── What can be reported ─────────────────────────────────────────────────────

export type ReportSource = "product" | "project" | "blog" | "comment" | "message" | "profile";
/** The Figma's Source menu order. */
export const SOURCES: readonly ReportSource[] = ["product", "project", "blog", "comment", "message", "profile"];
export const SOURCE_WORD: Record<ReportSource, string> = {
  product: "Product",
  project: "Project",
  blog: "Blog",
  comment: "Comment",
  message: "Message",
  profile: "Profile",
};
/** What can be taken off the Newsfeed: the things that show on it. */
export const REMOVABLE: ReadonlySet<ReportSource> = new Set(["product", "project", "blog", "comment"]);

// The reasons the creator side offers when reporting each kind of thing.
/** A post, comment, project or product (components/innovations/report-dialog.tsx REPORT_REASONS). */
export const POST_REASONS = [
  ["spam", "Spam"],
  ["harassment", "Harassment or hate"],
  ["stolen", "Stolen design"],
  ["misleading", "Misleading"],
  ["other", "Something else"],
] as const;
/** A message (components/messages/report-dialog.tsx). */
export const MESSAGE_REASONS = [
  ["spam", "Spam"],
  ["scam", "Scam or asks to pay outside IDEEZA"],
  ["harassment", "Harassment"],
  ["other", "Something else"],
] as const;

export function reasonsFor(source: ReportSource): readonly (readonly [string, string])[] {
  if (source === "profile") return PROFILE_REASONS.map((r) => [r.id, r.label] as const);
  if (source === "message") return MESSAGE_REASONS;
  return POST_REASONS;
}

export const reasonWord = (source: ReportSource, id: string) => reasonsFor(source).find(([k]) => k === id)?.[1] ?? "Something else";

// ── Statuses ─────────────────────────────────────────────────────────────────

export type ReportStatus = "new" | "warned" | "denied" | "removed" | "appealed" | "solved";
/** The Figma's Status menu order. */
export const STATUSES: readonly ReportStatus[] = ["new", "removed", "warned", "appealed", "solved", "denied"];
export const STATUS_WORD: Record<ReportStatus, string> = {
  new: "New",
  warned: "Warned",
  denied: "Denied",
  removed: "Removed",
  appealed: "Appealed",
  solved: "Solved",
};

// ── What the admin did, kept in this browser ─────────────────────────────────

/** When, and by whom. */
export type Stamp = { at: number; by: string };
export type ActionKind = "warned" | "denied" | "removed";
export type Appeal = {
  at: number;
  /** What the maker asks to undo. */
  against: "warned" | "removed";
  reason: string;
  /** Pictures the maker attached. */
  files: string[];
  decision: (Stamp & { kind: "approved" | "rejected" }) | null;
};

/** Where a reported thing stands: whether its maker is warned, the reports denied, the thing off the
 *  Newsfeed, the last action taken, and an appeal. */
export type CaseState = {
  warned: Stamp | null;
  denied: Stamp | null;
  removed: Stamp | null;
  last: (Stamp & { kind: ActionKind }) | null;
  appeal: Appeal | null;
};

export const NO_STATE: CaseState = { warned: null, denied: null, removed: null, last: null, appeal: null };

export type AdminReportsStore = { v: 1; states: Record<string, CaseState> };
export const EMPTY_REPORTS: AdminReportsStore = { v: 1, states: {} };
export const REPORTS_KEY = "ideeza:admin:reports";

export const APPEAL_MAX = 600;
const FILES_MAX = 6;

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object";

function stampOf(v: unknown): Stamp | null {
  if (!isObj(v) || !isNum(v.at) || typeof v.by !== "string" || !v.by.trim()) return null;
  return { at: v.at, by: v.by.slice(0, 80) };
}

const ACTION_KINDS: readonly ActionKind[] = ["warned", "denied", "removed"];

function appealOf(v: unknown): Appeal | null {
  if (!isObj(v) || !isNum(v.at) || (v.against !== "warned" && v.against !== "removed") || typeof v.reason !== "string") return null;
  const files = Array.isArray(v.files) ? v.files.filter((f): f is string => typeof f === "string").slice(0, FILES_MAX) : [];
  let decision: Appeal["decision"] = null;
  if (isObj(v.decision)) {
    const s = stampOf(v.decision);
    if (s && (v.decision.kind === "approved" || v.decision.kind === "rejected")) decision = { ...s, kind: v.decision.kind };
  }
  return { at: v.at, against: v.against, reason: v.reason.slice(0, APPEAL_MAX), files, decision };
}

/** A stored record read back; anything that isn't one reads as nothing done. */
export function reportsStoreOf(raw: unknown): AdminReportsStore {
  if (!isObj(raw) || !isObj(raw.states)) return EMPTY_REPORTS;
  const states: Record<string, CaseState> = {};
  for (const [id, s] of Object.entries(raw.states)) {
    if (!isObj(s)) continue;
    let last: CaseState["last"] = null;
    if (isObj(s.last)) {
      const st = stampOf(s.last);
      if (st && ACTION_KINDS.includes(s.last.kind as ActionKind)) last = { ...st, kind: s.last.kind as ActionKind };
    }
    states[id] = { warned: stampOf(s.warned), denied: stampOf(s.denied), removed: stampOf(s.removed), last, appeal: appealOf(s.appeal) };
  }
  return Object.keys(states).length ? { v: 1, states } : EMPTY_REPORTS;
}

// ── The reports ──────────────────────────────────────────────────────────────

export type ReportPerson = { id: string; name: string; initials: string; color: string; email: string | null; /** On User Management. */ userId: string | null };

export type OneReport = {
  /** "REPORT-1004-2". */
  id: string;
  by: ReportPerson;
  reason: string;
  /** The reason in words. */
  type: string;
  /** What they wrote (Something else always has words). */
  note: string;
  at: number;
};

/** The thing reported. */
export type ReportTarget = {
  /** Its name: a project's or product's, a blog's title, the comment's or message's writer, the person. */
  name: string;
  /** Where the admin reads it: the project or product page, or User Management. */
  href: { kind: "project"; projectId: string } | { kind: "product"; projectId: string; productId: string } | { kind: "user"; userId: string } | null;
  /** A comment's or message's words. */
  quote: string | null;
  /** Where it is: the project a product or comment belongs to, who a message was sent to. */
  context: string | null;
  /** Its picture. */
  image: string | null;
};

export type AdminReport = {
  /** "REPORT-1004". */
  id: string;
  source: ReportSource;
  target: ReportTarget;
  /** Who made the thing: the profile the reports are about. */
  owner: ReportPerson;
  /** Oldest first. */
  reports: OneReport[];
  state: CaseState;
  status: ReportStatus;
  /** The newest report. */
  lastAt: number;
  lastDay: DayKey;
};

/** The day the samples count back from (Projects & Products' and Orders' sample day). */
export const ANCHOR: DayKey = SAMPLE_ANCHOR;
const ANCHOR_MS = Date.parse(`${ANCHOR}T09:00:00Z`);
const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

// The creator side's things the samples are made of, read once.
let PROJECTS_CACHE: AdminProject[] | null = null;
const sampleProjects = () => (PROJECTS_CACHE ??= projectsOf(EMPTY_PROJECTS, ANCHOR));
type SampleUser = ReturnType<typeof samplePeopleOf>[number];
let USERS_CACHE: SampleUser[] | null = null;
const sampleUsers = () => (USERS_CACHE ??= samplePeopleOf(ANCHOR));

const userPerson = (u: SampleUser): ReportPerson => ({ id: u.id, name: u.name, initials: u.initials, color: u.color, email: u.email, userId: u.id });

function personById(id: string): ReportPerson {
  const u = sampleUsers().find((x) => x.id === id);
  if (u) return userPerson(u);
  const p = personOf(id);
  return { id: p.id, name: p.name, initials: p.initials, color: p.color, email: null, userId: null };
}

function projectById(id: string): AdminProject {
  const p = sampleProjects().find((x) => x.id === id);
  if (!p) throw new Error(`No sample project ${id}`);
  return p;
}

const ownerOfProject = (p: AdminProject): ReportPerson =>
  p.creator.userId ? personById(p.creator.userId) : { id: p.creator.id, name: p.creator.name, initials: p.creator.initials, color: p.creator.color, email: p.creator.email, userId: null };

// The messages reported, from people on User Management. The two scams are ones the creator side's
// own warning flags (lib/messages/risk.ts).
const MESSAGES: Record<string, { from: string; text: string }> = {
  bank: { from: "u18", text: "Pay me directly by bank transfer and I'll send the board files today. It's cheaper than buying the NFT." },
  telegram: { from: "u25", text: "Message me on Telegram so we can agree a price, and you pay me there." },
  rude: { from: "u09", text: "Stop posting your boards everywhere. Nobody wants to see this junk." },
  kit: { from: "u02", text: "Hi! I'm looking for makers to test a new soil sensor board. Would you like a free kit?" },
};

type Ref =
  | { source: "project"; project: string }
  | { source: "product"; project: string; product: number }
  | { source: "blog"; project: string }
  | { source: "comment"; project: string; comment: number | "hidden" }
  | { source: "message"; message: keyof typeof MESSAGES }
  | { source: "profile"; user: string };

type ReportSeed = [reason: string, daysBack: number, note?: string];
type Seed = {
  ref: Ref;
  reports: ReportSeed[];
  /** An action taken earlier, how many days back, and an appeal on it. */
  state?: {
    kind: ActionKind;
    daysBack: number;
    appeal?: { daysBack: number; reason: string; files: boolean; decided?: { kind: "approved" | "rejected"; daysBack: number } };
  };
};

const SEEDS: Seed[] = [
  { ref: { source: "project", project: "p1" }, reports: [["stolen", 3], ["stolen", 2], ["misleading", 1]] },
  { ref: { source: "product", project: "p4", product: 0 }, reports: [["misleading", 4], ["misleading", 2], ["misleading", 0]] },
  { ref: { source: "comment", project: "p12", comment: "hidden" }, reports: [["spam", 6], ["spam", 6], ["spam", 5], ["spam", 5]], state: { kind: "removed", daysBack: 4 } },
  { ref: { source: "message", message: "bank" }, reports: [["scam", 5], ["scam", 4]], state: { kind: "warned", daysBack: 3 } },
  { ref: { source: "profile", user: "u04" }, reports: [["impersonation", 2], ["impersonation", 1]] },
  {
    ref: { source: "blog", project: "p6" },
    reports: [["stolen", 9], ["stolen", 8], ["stolen", 7]],
    state: {
      kind: "removed",
      daysBack: 6,
      appeal: { daysBack: 2, reason: "Every photo in this post is from my own bench, and the notes are mine. I've attached the original photos.", files: true },
    },
  },
  { ref: { source: "project", project: "p9" }, reports: [["misleading", 10], ["misleading", 9], ["other", 8, "The battery life in the post is far longer than the parts can give."], ["misleading", 1]], state: { kind: "denied", daysBack: 6 } },
  {
    ref: { source: "product", project: "p12", product: 0 },
    reports: [["stolen", 16], ["stolen", 15], ["stolen", 14], ["stolen", 13]],
    state: {
      kind: "removed",
      daysBack: 12,
      appeal: {
        daysBack: 9,
        reason: "The design is mine: I shared it on Innovations first. The attached pictures are my prototypes from before the copy was posted.",
        files: true,
        decided: { kind: "approved", daysBack: 7 },
      },
    },
  },
  { ref: { source: "comment", project: "p3", comment: 0 }, reports: [["harassment", 5]], state: { kind: "denied", daysBack: 4 } },
  { ref: { source: "message", message: "kit" }, reports: [["spam", 3]], state: { kind: "denied", daysBack: 2 } },
  {
    ref: { source: "profile", user: "c7" },
    reports: [["copied", 14], ["copied", 12]],
    state: {
      kind: "warned",
      daysBack: 10,
      appeal: { daysBack: 8, reason: "My work is my own. The pictures on my profile are from my own builds.", files: true, decided: { kind: "rejected", daysBack: 6 } },
    },
  },
  { ref: { source: "project", project: "p15" }, reports: [["spam", 1]] },
  { ref: { source: "blog", project: "p20" }, reports: [["misleading", 6], ["misleading", 5]], state: { kind: "warned", daysBack: 3 } },
  { ref: { source: "product", project: "p22", product: 0 }, reports: [["other", 0, "Sold as working, but the firmware link in the parts list is dead."]] },
  { ref: { source: "comment", project: "p7", comment: 0 }, reports: [["other", 4, "Posts the same question under every project."], ["spam", 3]], state: { kind: "warned", daysBack: 2 } },
  {
    ref: { source: "message", message: "telegram" },
    reports: [["scam", 4], ["scam", 3], ["scam", 3]],
    state: {
      kind: "warned",
      daysBack: 2,
      appeal: { daysBack: 1, reason: "The app's messages didn't load on my phone, so I asked to talk on Telegram. I never asked anyone to pay outside IDEEZA.", files: false },
    },
  },
  { ref: { source: "profile", user: "u22" }, reports: [["spam", 12]], state: { kind: "denied", daysBack: 10 } },
  { ref: { source: "project", project: "p27" }, reports: [["stolen", 5], ["stolen", 4], ["stolen", 4]], state: { kind: "removed", daysBack: 3 } },
  { ref: { source: "product", project: "p30", product: 0 }, reports: [["misleading", 2]] },
  { ref: { source: "blog", project: "p33" }, reports: [["spam", 1], ["spam", 0]] },
  { ref: { source: "comment", project: "p19", comment: 1 }, reports: [["misleading", 1]] },
  { ref: { source: "message", message: "rude" }, reports: [["harassment", 0]] },
  { ref: { source: "profile", user: "u16" }, reports: [["abuse", 3], ["abuse", 2]] },
  { ref: { source: "project", project: "p35" }, reports: [["misleading", 8], ["misleading", 7]], state: { kind: "denied", daysBack: 5 } },
  // Projects & Products restricted it the same day (its reason: reported by other users).
  { ref: { source: "project", project: SAMPLE_RESTRICTED.inItsWeek }, reports: [["misleading", 4], ["stolen", 4], ["misleading", 3]], state: { kind: "removed", daysBack: 2 } },
];

function commentOf(projectId: string, which: number | "hidden") {
  const post = SAMPLE_POSTS.find((x) => x.id.endsWith(`:${projectId}`));
  if (!post) throw new Error(`No sample post for ${projectId}`);
  const all = sampleCommentsOf(post.id, ANCHOR_MS);
  const c = which === "hidden" ? all.find((x) => x.hiddenAt !== null) : all.filter((x) => x.parentId === null && x.hiddenAt === null)[which];
  if (!c) throw new Error(`No sample comment ${String(which)} on ${projectId}`);
  return c;
}

function targetOf(ref: Ref): { target: ReportTarget; owner: ReportPerson } {
  switch (ref.source) {
    case "project": {
      const p = projectById(ref.project);
      return { target: { name: p.title, href: { kind: "project", projectId: p.id }, quote: null, context: null, image: p.image }, owner: ownerOfProject(p) };
    }
    case "product": {
      const p = projectById(ref.project);
      const x = p.products[ref.product]!;
      return {
        target: { name: x.name, href: { kind: "product", projectId: p.id, productId: x.id }, quote: null, context: `In ${p.title}`, image: x.image ?? p.image },
        owner: ownerOfProject(p),
      };
    }
    case "blog": {
      const p = projectById(ref.project);
      return { target: { name: `Build notes: ${p.title}`, href: null, quote: null, context: null, image: p.image }, owner: ownerOfProject(p) };
    }
    case "comment": {
      const p = projectById(ref.project);
      const c = commentOf(ref.project, ref.comment);
      const owner = personById(c.authorId);
      return { target: { name: owner.name, href: owner.userId ? { kind: "user", userId: owner.userId } : null, quote: c.body, context: `On ${p.title}`, image: null }, owner };
    }
    case "message": {
      const m = MESSAGES[ref.message]!;
      const owner = personById(m.from);
      return { target: { name: owner.name, href: { kind: "user", userId: m.from }, quote: m.text, context: null, image: null }, owner };
    }
    case "profile": {
      const owner = personById(ref.user);
      return { target: { name: owner.name, href: { kind: "user", userId: ref.user }, quote: null, context: null, image: null }, owner };
    }
  }
}

/** Reporters: people on User Management, never the maker, each once. */
function reportersOf(id: string, owner: ReportPerson, n: number): ReportPerson[] {
  const pool = sampleUsers().filter((u) => u.id !== owner.id);
  const out: ReportPerson[] = [];
  for (let k = 0; out.length < n && k < 200; k++) {
    const u = pool[Math.floor(unit(`${id}:by:${k}`) * pool.length)]!;
    if (!out.some((p) => p.id === u.id)) out.push(userPerson(u));
  }
  return out;
}

/** A sample moment `daysBack` days before the sample day, at a time of day of its own. */
const momentOf = (word: string, daysBack: number) => ANCHOR_MS - daysBack * DAY_MS + Math.round(unit(word) * 10 * HOUR_MS) - 2 * HOUR_MS;

type Base = Omit<AdminReport, "state" | "status" | "lastAt" | "lastDay"> & { seedState: CaseState };

function baseOf(seed: Seed, i: number): Base {
  const id = `REPORT-${1001 + i}`;
  const { target: made, owner } = targetOf(seed.ref);
  const people = reportersOf(id, owner, seed.reports.length);
  // A message was sent to someone: the first who reported it.
  const target = seed.ref.source === "message" ? { ...made, context: `Sent to ${people[0]!.name}` } : made;
  const source = seed.ref.source;
  const reports: OneReport[] = seed.reports
    .map(([reason, daysBack, note], k) => ({
      id: `${id}-${k + 1}`,
      by: people[k]!,
      reason,
      type: reasonWord(source, reason),
      note: note ?? "",
      at: momentOf(`${id}:at:${k}`, daysBack),
    }))
    .sort((a, b) => a.at - b.at);
  let seedState = NO_STATE;
  if (seed.state) {
    const s = seed.state;
    const at = Math.max(momentOf(`${id}:act`, s.daysBack), ...reports.filter((r) => r.at <= ANCHOR_MS - s.daysBack * DAY_MS + DAY_MS).map((r) => r.at + HOUR_MS));
    const stamp: Stamp = { at, by: ADMIN_NAME };
    let appeal: Appeal | null = null;
    if (s.appeal) {
      const a = s.appeal;
      const files = a.files ? appealFilesOf(seed.ref) : [];
      const appealAt = momentOf(`${id}:appeal`, a.daysBack);
      appeal = {
        at: appealAt,
        against: s.kind === "removed" ? "removed" : "warned",
        reason: a.reason,
        files,
        decision: a.decided ? { kind: a.decided.kind, at: momentOf(`${id}:decided`, a.decided.daysBack), by: ADMIN_NAME } : null,
      };
    }
    seedState = {
      warned: s.kind === "warned" && !(appeal?.decision?.kind === "approved") ? stamp : null,
      denied: s.kind === "denied" ? stamp : null,
      removed: s.kind === "removed" && !(appeal?.decision?.kind === "approved") ? stamp : null,
      last: { ...stamp, kind: s.kind },
      appeal,
    };
  }
  return { id, source, target, owner, reports, seedState };
}

/** An appeal's pictures: the maker's own build pictures (their project's and its products'). */
function appealFilesOf(ref: Ref): string[] {
  const projectId = "project" in ref ? ref.project : ref.source === "profile" ? sampleProjects().find((p) => p.creator.userId === ref.user)?.id : undefined;
  if (!projectId) return [];
  const p = projectById(projectId);
  const pics = [p.image, ...p.products.map((x) => x.image)].filter((s): s is string => !!s);
  return [...new Set(pics)].slice(0, 3);
}

let BASES_CACHE: Base[] | null = null;
const bases = () => (BASES_CACHE ??= SEEDS.map(baseOf));

// ── How a reported thing stands ──────────────────────────────────────────────

/** The newest thing the admin did: the last action, or the appeal's decision after it. */
export function settledAt(s: CaseState): number | null {
  const times = [s.last?.at, s.appeal?.decision?.at].filter(isNum);
  return times.length ? Math.max(...times) : null;
}

export function statusOf(s: CaseState, reports: readonly Pick<OneReport, "at">[]): ReportStatus {
  if (s.appeal && !s.appeal.decision) return "appealed";
  const settled = settledAt(s);
  // Reports made after the last decision wait for the admin again.
  if (settled === null || reports.some((r) => r.at > settled)) return "new";
  if (s.appeal?.decision && s.appeal.decision.at >= (s.last?.at ?? 0)) return "solved";
  return s.last!.kind;
}

/** Every reported thing, newest report first, with what the admin did applied. A thing reported after
 *  `today` isn't here yet. */
export function reportsOf(store: AdminReportsStore, today: DayKey): AdminReport[] {
  return bases()
    .map((b): AdminReport | null => {
      const reports = b.reports.filter((r) => dayKey(r.at) <= today);
      if (!reports.length) return null;
      const { seedState, ...rest } = b;
      const state = store.states[b.id] ?? seedState;
      const lastAt = reports[reports.length - 1]!.at;
      return { ...rest, reports, state, status: statusOf(state, reports), lastAt, lastDay: dayKey(lastAt) };
    })
    .filter((r): r is AdminReport => r !== null)
    .sort((a, b) => b.lastAt - a.lastAt || a.id.localeCompare(b.id));
}

export const reportOf = (rows: readonly AdminReport[], id: string): AdminReport | null => rows.find((r) => r.id === id) ?? null;

/** One report's own status and who settled it: New until the admin decides after it was made. */
export function reportStatusOf(c: AdminReport, r: OneReport): { status: ReportStatus; by: string | null } {
  const s = c.state;
  const settled = settledAt(s);
  if (settled === null || r.at > settled) return { status: "new", by: null };
  if (s.appeal?.decision && s.appeal.decision.at >= (s.last?.at ?? 0)) return { status: "solved", by: s.appeal.decision.by };
  return { status: s.last!.kind, by: s.last!.by };
}

// ── The row's words ──────────────────────────────────────────────────────────

/** The reason given most (the newest of a tie), with the reporter's words for Something else, and how
 *  many other reasons were given. */
export function mainTypeOf(c: Pick<AdminReport, "reports">): { type: string; note: string; others: number } {
  const counts = new Map<string, { n: number; at: number; r: OneReport }>();
  for (const r of c.reports) {
    const k = counts.get(r.reason);
    counts.set(r.reason, { n: (k?.n ?? 0) + 1, at: Math.max(k?.at ?? 0, r.at), r: r.at >= (k?.at ?? 0) ? r : k!.r });
  }
  const [top] = [...counts.values()].sort((a, b) => b.n - a.n || b.at - a.at);
  return { type: top!.r.type, note: top!.r.reason === "other" ? top!.r.note : "", others: counts.size - 1 };
}

/** "Something else › The battery life …" or "Stolen design". */
export const typeWords = (t: { type: string; note: string }) => (t.note ? `${t.type} › ${t.note}` : t.type);

export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

/** "13 Dec 2026" and "10:42 am", in this browser's time. */
export function momentWords(at: number): { day: string; time: string } {
  const d = new Date(at);
  return {
    day: d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }),
    time: d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).toLowerCase(),
  };
}

/** How the thing is named in a sentence: "the project Smart Plant Pot", "Kai Moreno's comment". */
export function thingWords(c: Pick<AdminReport, "source" | "target" | "owner">): string {
  switch (c.source) {
    case "project":
      return `the project ${c.target.name}`;
    case "product":
      return `the product ${c.target.name}`;
    case "blog":
      return `the blog “${c.target.name}”`;
    case "comment":
      return `${c.owner.name}'s comment`;
    case "message":
      return `${c.owner.name}'s message`;
    case "profile":
      return `${c.owner.name}'s profile`;
  }
}

/** What was done, said once: "Off the Newsfeed since 9 Dec 2026", "Appeal approved: back on the
 *  Newsfeed". null while nothing was done. */
export function actionWords(c: Pick<AdminReport, "state">): string | null {
  const s = c.state;
  const d = s.appeal?.decision;
  if (s.appeal && d && d.at >= (s.last?.at ?? 0)) {
    if (d.kind === "approved") return s.appeal.against === "removed" ? "Appeal approved: back on the Newsfeed" : "Appeal approved: the warning is withdrawn";
    return s.appeal.against === "removed" ? "Appeal rejected: it stays off the Newsfeed" : "Appeal rejected: the warning stays";
  }
  if (!s.last) return null;
  const on = momentWords(s.last.at).day;
  if (s.last.kind === "removed") return `Taken off the Newsfeed on ${on}`;
  if (s.last.kind === "warned") return `Maker warned on ${on}`;
  return `Reports denied on ${on}`;
}

// ── Finding reports ──────────────────────────────────────────────────────────

export type ReportFilters = { q: string; source: ReportSource | "all"; statuses: ReportStatus[]; range: { from: DayKey; to: DayKey } | null };
export const NO_REPORT_FILTERS: ReportFilters = { q: "", source: "all", statuses: [], range: null };

/** By the report ID, a reason, what was reported or who: then the Source, the statuses picked (any of
 *  them) and the days of the newest report. */
export function filterReports(rows: readonly AdminReport[], f: ReportFilters): AdminReport[] {
  const q = f.q.trim().toLowerCase();
  return rows.filter(
    (c) =>
      (!q ||
        [c.id, c.target.name, c.owner.name, SOURCE_WORD[c.source], ...c.reports.flatMap((r) => [r.type, r.note, r.by.name])].some((w) => w.toLowerCase().includes(q))) &&
      (f.source === "all" || c.source === f.source) &&
      (!f.statuses.length || f.statuses.includes(c.status)) &&
      (!f.range || (c.lastDay >= f.range.from && c.lastDay <= f.range.to)),
  );
}

export const isFiltered = (f: ReportFilters) => f.q.trim() !== "" || f.source !== "all" || f.statuses.length > 0 || f.range !== null;

// ── What the admin can do ────────────────────────────────────────────────────

export type ReportAction = "warn" | "deny" | "remove" | "details" | "appeal";

/** The row's menu, as the Figma's: each action, held with the reason when it is done already. Remove
 *  only for what shows on the Newsfeed; Appeal details only while an appeal waits. */
export function menuOf(c: AdminReport): { action: ReportAction; held: string | null }[] {
  const s = c.state;
  const out: { action: ReportAction; held: string | null }[] = [
    { action: "warn", held: s.warned ? `${c.owner.name} was warned on ${momentWords(s.warned.at).day}.` : null },
    { action: "deny", held: c.status === "denied" ? "These reports are denied already." : null },
  ];
  if (REMOVABLE.has(c.source)) out.push({ action: "remove", held: s.removed ? `Off the Newsfeed since ${momentWords(s.removed.at).day}.` : null });
  out.push({ action: "details", held: null });
  if (c.status === "appealed") out.push({ action: "appeal", held: null });
  return out;
}

export const canDo = (c: AdminReport, a: ReportAction) => menuOf(c).some((m) => m.action === a && m.held === null);

/** Warn the maker, deny the reports or take the thing off the Newsfeed, from `at`. A new action answers
 *  an appeal that waits (the appeal was about what this replaces). Deny puts a removed thing back. */
export function actFor(c: AdminReport, a: "warn" | "deny" | "remove", at: number, by = ADMIN_NAME): CaseState | null {
  if (!canDo(c, a)) return null;
  const stamp: Stamp = { at, by };
  const s = c.state;
  const appeal = s.appeal && !s.appeal.decision ? null : s.appeal;
  if (a === "warn") return { ...s, warned: stamp, denied: null, last: { ...stamp, kind: "warned" }, appeal };
  if (a === "remove") return { ...s, removed: stamp, denied: null, last: { ...stamp, kind: "removed" }, appeal };
  return { ...s, denied: stamp, removed: null, last: { ...stamp, kind: "denied" }, appeal };
}

/** Approve an appeal (what it asks about is undone) or reject it (it stays). */
export function decideAppeal(c: AdminReport, kind: "approved" | "rejected", at: number, by = ADMIN_NAME): CaseState | null {
  const s = c.state;
  if (!s.appeal || s.appeal.decision) return null;
  const decided = { ...s, appeal: { ...s.appeal, decision: { kind, at, by } } };
  if (kind === "rejected") return decided;
  return s.appeal.against === "removed" ? { ...decided, removed: null } : { ...decided, warned: null };
}

/** The report that took a project or one of its products off the Newsfeed, while it is off it (a removed
 *  project's products went with it): Projects & Products says so on its page. */
export function takenDownBy(rows: readonly AdminReport[], projectId: string, productId: string | null): AdminReport | null {
  const off = rows.filter((c) => c.state.removed && (c.source === "project" || c.source === "product"));
  const isOn = (c: AdminReport, product: string | null) => {
    const h = c.target.href;
    return !!h && (product ? h.kind === "product" && h.projectId === projectId && h.productId === product : h.kind === "project" && h.projectId === projectId);
  };
  return (productId ? off.find((c) => isOn(c, productId)) : null) ?? off.find((c) => isOn(c, null)) ?? null;
}

/** The reasons given, each once, in words: what the appeal says it was reported for. */
export const reasonsGiven = (c: Pick<AdminReport, "reports">) => [...new Set(c.reports.map((r) => r.type))];


// Reports you made (Settings › Report, spec §5.12): every report this browser
// sent, read from where each kind is kept — profile reports
// (`ideeza:people:reports`), reported posts (`ideeza:innovations:reported-posts`),
// reported comments (each post's `ideeza:innovations:comments:<postId>`),
// message reports (`ideeza:messages`) and Report a problem references
// (`ideeza:support:sent`, kept here from now on). Nobody reviews a report in
// the app yet, so each one says it was received and not reviewed. Posts and
// comments keep only that you reported them: no date and no reason, and the
// page says so rather than inventing one.
// Relative imports only (node:test loads it).

import { conversationHref } from "../messages/links";
import { REPORT_REASONS as PROFILE_REASONS } from "../people/reports";
import { IMAGES_MAX, KINDS as PROBLEM_KINDS, isImpact, type ReportImpact as ProblemImpact, type ReportKind as ProblemKind } from "../support/problem-report";
import { parseStored, readStoredKey, writeStoredKey } from "../key-store";

export const SENT_REPORTS_KEY = "ideeza:support:sent";
export const SENT_MAX = 200;

export const STATUS_RECEIVED = "Received, not reviewed yet";

/** A product reported on Explore marketplace (owner, 2026-11-24): kept beside the reported posts as
 *  "{post id}#{product id}", so a project's report stays its post's (Innovations and the phone read it). */
export function productReportIdOf(postId: string, productId: string): string {
  return `${postId}#${productId}`;
}

/** A reported id read back: the post, and the product when it is one. */
export function reportedIdParts(id: string): { postId: string; productId: string | null } {
  const at = id.indexOf("#");
  return at < 0 ? { postId: id, productId: null } : { postId: id.slice(0, at), productId: id.slice(at + 1) };
}
export const STATUS_SENT = "Sent to the IDEEZA team";

/** A sent problem report as this browser keeps it. Reference, kind, title and time always; from
 *  2026-12-22 also a copy of what was sent (Super Admin › Feedback reads it): how much it was in the
 *  way, the words, the page (only when "Send page and device details" was ticked), who sent it and
 *  small copies of its images. Older entries have only the first four. */
export type SentReport = {
  ref: string;
  kind: ProblemKind;
  title: string;
  at: number;
  impact?: ProblemImpact | null;
  details?: string;
  page?: string | null;
  by?: { name: string; email: string } | null;
  /** Small JPEG data URLs (≤ 3). */
  images?: string[];
};

/** How many of the newest reports keep their image copies (the rest keep their words only). */
export const SENT_IMAGES_KEPT = 12;
const IMAGE_URL_MAX = 200_000;

const PROBLEM_KIND_IDS = new Set<string>(PROBLEM_KINDS.map((k) => k.value));
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

function withoutImages(r: SentReport): SentReport {
  const copy = { ...r };
  delete copy.images;
  return copy;
}

export function normalizeSentReports(raw: unknown): SentReport[] {
  if (!Array.isArray(raw)) return [];
  const out: SentReport[] = [];
  for (const r of raw) {
    if (!isObj(r) || typeof r.ref !== "string" || !r.ref.trim() || typeof r.at !== "number") continue;
    if (out.some((x) => x.ref === r.ref)) continue;
    const kind = typeof r.kind === "string" && PROBLEM_KIND_IDS.has(r.kind) ? (r.kind as ProblemKind) : "other";
    const row: SentReport = { ref: r.ref.trim().slice(0, 40), kind, title: typeof r.title === "string" ? r.title.slice(0, 120) : "", at: r.at };
    if (r.impact === null || isImpact(r.impact)) row.impact = r.impact;
    if (typeof r.details === "string") row.details = r.details.slice(0, 2000);
    if (r.page === null || typeof r.page === "string") row.page = r.page === null ? null : r.page.slice(0, 200);
    if (r.by === null) row.by = null;
    else if (isObj(r.by) && typeof r.by.name === "string" && typeof r.by.email === "string") row.by = { name: r.by.name.slice(0, 120), email: r.by.email.slice(0, 254) };
    if (Array.isArray(r.images)) {
      const images = r.images.filter((u): u is string => typeof u === "string" && u.startsWith("data:image/") && u.length <= IMAGE_URL_MAX).slice(0, IMAGES_MAX);
      if (images.length) row.images = images;
    }
    out.push(row);
  }
  // The image copies stay on the newest reports only, so this browser's storage never fills with them.
  return out
    .sort((a, b) => b.at - a.at)
    .slice(0, SENT_MAX)
    .map((r, i) => (i < SENT_IMAGES_KEPT || !r.images ? r : withoutImages(r)));
}

/** One more sent report, newest first; the same reference again isn't a second line. */
export function withSentReport(list: readonly SentReport[], r: SentReport): SentReport[] {
  if (list.some((x) => x.ref === r.ref)) return list.slice();
  return normalizeSentReports([r, ...list]);
}

/** Keeps a sent problem report's reference in this browser (Report a problem calls it). */
export function rememberSentReport(r: SentReport): void {
  writeStoredKey(SENT_REPORTS_KEY, withSentReport(normalizeSentReports(parseStored(readStoredKey(SENT_REPORTS_KEY)).value), r));
}

// ─────────────────────────── the list ───────────────────────────

export type MadeKind = "profile" | "post" | "comment" | "message" | "problem";

export type ReportRow = {
  id: string;
  kind: MadeKind;
  /** What was reported, in a sentence fragment ("Ava Chen's profile"). */
  what: string;
  /** The reported words, when there are some. */
  quote: string | null;
  href: string | null;
  /** null = this kind of report keeps no date. */
  at: number | null;
  reason: string | null;
  note: string | null;
  status: string;
  ref: string | null;
};

type ProfileReportLike = { id: string; by: string; who: string; reason: string; note: string; at: number };
type CommentLike = { id: string; authorId: string; body: string; createdAt: number };
type ConversationLike = {
  id: string;
  subject: { kind: "project"; name: string } | { kind: "post"; title: string } | { kind: "job"; title: string } | { kind: "rfq"; title: string };
  participants: { id: string; name: string }[];
};
type EntryLike = { id: string; conversationId: string; kind: string; from: string; text?: string };
type MessageReportLike = { id: string; by: string; conversationId: string; entryId?: string; reason: string; note: string; at: number };

export type MadeSources = {
  profiles: readonly ProfileReportLike[];
  posts: readonly string[];
  comments: readonly { postId: string; comments: readonly CommentLike[]; reported: readonly string[] }[];
  messages: { conversations: readonly ConversationLike[]; entries: readonly EntryLike[]; reports: readonly MessageReportLike[] };
  problems: readonly SentReport[];
};

export type MadeNames = {
  person: (id: string) => string | null;
  personHref: (id: string) => string | null;
  post: (postId: string) => { title: string; href: string } | null;
};

/** "me" in Messages and on profiles. */
const ME = "me";

const MESSAGE_REASONS: Record<string, string> = {
  spam: "Spam",
  scam: "Scam or asks to pay outside IDEEZA",
  harassment: "Harassment",
  other: "Something else",
};

const clip = (s: string, n = 160) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const noteOf = (s: string | undefined) => (s && s.trim() ? s.trim() : null);

export function reportsYouMade(src: MadeSources, names: MadeNames): ReportRow[] {
  const dated: ReportRow[] = [];
  const undated: ReportRow[] = [];

  for (const r of src.profiles) {
    if (r.by !== ME) continue;
    const name = names.person(r.who);
    dated.push({
      id: `profile:${r.id}`,
      kind: "profile",
      what: name ? `${name}'s profile` : "A profile that is no longer here",
      quote: null,
      href: names.personHref(r.who),
      at: r.at,
      reason: PROFILE_REASONS.find((x) => x.id === r.reason)?.label ?? null,
      note: noteOf(r.note),
      status: STATUS_RECEIVED,
      ref: null,
    });
  }

  for (const r of src.messages.reports) {
    if (r.by !== ME) continue;
    const c = src.messages.conversations.find((x) => x.id === r.conversationId);
    const entry = r.entryId ? src.messages.entries.find((e) => e.id === r.entryId && e.conversationId === r.conversationId) : null;
    const otherId = entry ? entry.from : c?.participants.find((p) => p.id !== ME)?.id;
    const other = (otherId && (c?.participants.find((p) => p.id === otherId)?.name || names.person(otherId))) || "someone";
    const about = c ? (c.subject.kind === "project" ? c.subject.name : c.subject.title) : null;
    const base = entry ? `A message from ${other}` : `A conversation with ${other}`;
    dated.push({
      id: `message:${r.id}`,
      kind: "message",
      what: about ? `${base} about ${about}` : base,
      quote: entry?.text?.trim() ? clip(entry.text.trim()) : null,
      href: c ? conversationHref(c.id) : null,
      at: r.at,
      reason: MESSAGE_REASONS[r.reason] ?? null,
      note: noteOf(r.note),
      status: STATUS_RECEIVED,
      ref: null,
    });
  }

  for (const p of src.problems) {
    dated.push({
      id: `problem:${p.ref}`,
      kind: "problem",
      what: p.title.trim() ? `Problem report: ${p.title.trim()}` : "Problem report",
      quote: null,
      href: null,
      at: p.at,
      reason: PROBLEM_KINDS.find((k) => k.value === p.kind)?.label ?? null,
      note: null,
      status: STATUS_SENT,
      ref: p.ref,
    });
  }

  for (const postId of src.posts) {
    const post = names.post(postId);
    // A product reported on Explore marketplace: the lookup names the product.
    const product = reportedIdParts(postId).productId !== null;
    undated.push({
      id: `post:${postId}`,
      kind: "post",
      what: post ? `The ${product ? "product" : "post"} “${post.title}”` : `A ${product ? "product" : "post"} that is no longer here`,
      quote: null,
      href: post?.href ?? null,
      at: null,
      reason: null,
      note: null,
      status: STATUS_RECEIVED,
      ref: null,
    });
  }

  for (const thread of src.comments) {
    const post = names.post(thread.postId);
    for (const commentId of thread.reported) {
      const c = thread.comments.find((x) => x.id === commentId);
      undated.push({
        id: `comment:${thread.postId}:${commentId}`,
        kind: "comment",
        what: post ? `A comment on “${post.title}”` : "A comment on a post that is no longer here",
        quote: c?.body.trim() ? clip(c.body.trim()) : null,
        href: post ? `${post.href}#comment-${commentId}` : null,
        at: null,
        reason: null,
        note: null,
        status: STATUS_RECEIVED,
        ref: null,
      });
    }
  }

  return [...dated.sort((a, b) => (b.at ?? 0) - (a.at ?? 0)), ...undated];
}

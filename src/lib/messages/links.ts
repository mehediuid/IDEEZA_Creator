// Every Messages address (spec §6): the list, one conversation, and
// `/messages/new`, which an entry point opens to find or start a conversation.
// `as` names who the tab acts as (demo). Pure.

import type { ContextRef, PersonId } from "./types";

export const MESSAGES_HREF = "/messages";
/** "Who can message you", in Settings › Privacy & safety (settings spec D13). */
export const MESSAGE_SETTINGS_HREF = "/settings/privacy#message";
/** Take a break (quiet mode), in Settings › Privacy & safety. */
export const QUIET_MODE_HREF = "/settings/privacy#take-a-break";
/** Hidden words, in Settings › Privacy & safety. */
export const HIDDEN_WORDS_HREF = "/settings/privacy#hidden-words";

export type StartParams =
  | { kind: "direct"; to: PersonId; projectId: string; about: ContextRef }
  | { kind: "post"; to: PersonId; slug: string }
  /** A freelancer, about a job you posted (Freelance hiring). */
  | { kind: "job"; to: PersonId; jobId: string }
  /** A manufacturer, about a manufacturing draft (Send to Manufacture, rfq-thread.ts). */
  | { kind: "rfq"; to: PersonId; draftId: string }
  | { kind: "team"; projectId: string };

function withAs(path: string, q: URLSearchParams, as?: PersonId): string {
  if (as) q.set("as", as);
  const s = q.toString();
  return s ? `${path}?${s}` : path;
}

export function aboutParamOf(c: ContextRef): string {
  return c.kind === "purchase" ? `purchase:${c.saleId}` : c.kind;
}

export function aboutIn(raw: string | null | undefined): ContextRef | null {
  if (!raw) return null;
  if (raw === "listing" || raw === "team" || raw === "post" || raw === "job" || raw === "rfq") return { kind: raw };
  const m = /^purchase:(.+)$/.exec(raw);
  return m ? { kind: "purchase", saleId: m[1] } : null;
}

export function messagesHref(as?: PersonId): string {
  return withAs(MESSAGES_HREF, new URLSearchParams(), as);
}

export function conversationHref(id: string, opts: { as?: PersonId; about?: ContextRef | null; text?: string | null } = {}): string {
  const q = new URLSearchParams();
  if (opts.about) q.set("about", aboutParamOf(opts.about));
  if (opts.text) q.set(START_TEXT_PARAM, opts.text);
  return withAs(`${MESSAGES_HREF}/${encodeURIComponent(id)}`, q, opts.as);
}

/** `?text=`: words typed into the message box for the person, never sent until they press Send ("Could you
 *  share the PlantPal app?", the project page's App block — gap item 3). */
export const START_TEXT_PARAM = "text";

/** An entry point's address with its first line typed for them. */
export function withStartText(href: string, text: string): string {
  return `${href}${href.includes("?") ? "&" : "?"}${START_TEXT_PARAM}=${encodeURIComponent(text)}`;
}

export function startHref(p: StartParams, as?: PersonId): string {
  const q = new URLSearchParams();
  if (p.kind === "team") q.set("team", p.projectId);
  else {
    q.set("to", p.to);
    if (p.kind === "direct") {
      q.set("project", p.projectId);
      q.set("about", aboutParamOf(p.about));
    } else if (p.kind === "job") q.set("job", p.jobId);
    else if (p.kind === "rfq") q.set("rfq", p.draftId);
    else q.set("post", p.slug);
  }
  return withAs(`${MESSAGES_HREF}/new`, q, as);
}

type Params = { get(name: string): string | null };

export function parseStart(sp: Params): StartParams | null {
  const team = sp.get("team");
  if (team) return { kind: "team", projectId: team };
  const to = sp.get("to");
  if (!to) return null;
  const post = sp.get("post");
  if (post) return { kind: "post", to, slug: post };
  const job = sp.get("job");
  if (job) return { kind: "job", to, jobId: job };
  const rfq = sp.get("rfq");
  if (rfq) return { kind: "rfq", to, draftId: rfq };
  const projectId = sp.get("project");
  const about = aboutIn(sp.get("about"));
  if (!projectId || !about || about.kind === "post" || about.kind === "job" || about.kind === "rfq") return null;
  return { kind: "direct", to, projectId, about };
}

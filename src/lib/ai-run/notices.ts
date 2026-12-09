// An IDEEZA AI run calling the person back (phone AI flow, phase 6 "away and back"; judge §6): the bell's run
// notices, the build pill's run line and the AI orb's dot, all worked out here from the stores, so the three never
// disagree. Nothing is stored: a notice lives as long as its moment does (a question waiting, the plan ready, a priced
// change…), and its id is stable per moment so the bell's read state holds across reloads.
//
//   run:<chat>:asks:<round>    IDEEZA AI's questions before it draws, a round at a time
//   run:<chat>:plan            the plan is ready to start
//   run:<chat>:q:<question>    a question on a built product (Power)
//   run:<chat>:issue:<key>     an issue still to review
//   run:<chat>:change:<id>     a change priced, waiting for the go-ahead
//   run:<chat>:draw-failed:<turn>  a picture that didn't come out
//   run:<chat>:failed:<build>  a piece that didn't finish (or the build stopped on our side)
//   run:<chat>:paused:<build>  the build waits for credits (or the monthly limit)
//   run:<chat>:ready           the build is ready, not saved yet
//
// A run's build is said here only: the build notices (sources.ts buildNotices) leave runs out (`withoutRuns`), so a
// moment never shows twice. Links are the web's addresses (`/ai/<chat>?need=…`); the phone maps them with
// phoneHrefOf to `/m/ai/chat/<chat>?need=…`.
//
// Pure, relative imports only (node:test). The engine's own word functions live in status.ts, which the tests can't
// load (it reads the create store), so the caller hands them in as a `RunLens` (run-lens.ts binds the real ones).

import { askedOf, liveRoundsOf, pendingOf, roundsOf } from "../create/questions";
import type { BuildItem, BuildItemKind, BuildJob, BuildStatus, ChatSession, ConceptFailReason } from "../create/history";
import type { Notice } from "../notifications/types";
import { runPillWords, type Pill, type RunPillSaid } from "../mobile-ai/flow";
import { jobOfChat } from "./keeper";
import type { Headline, IssueRow, ProductLine } from "./status";
import { openQuestions, type AiRun } from "./store";

/** The engine's words, handed in (status.ts and the drawing card hold them; see the header). */
export type RunLens = {
  statusOf: (job: BuildJob) => BuildStatus;
  runStatusOf: (run: AiRun | null, job: BuildJob | null, chat?: ChatSession | null) => Headline | null;
  runNameOf: (f: { chatTitle?: string; job?: BuildJob | null; savedName?: string }) => string;
  issueRows: (job: BuildJob | null, run?: AiRun | null) => Pick<IssueRow, "key" | "productId" | "productName" | "place" | "problem" | "state">[];
  productLine: (input: { concept: "pending" | "ready" | "failed" | "none"; items: BuildItem[] | null; jobQueued?: boolean }) => ProductLine;
  pieceName: Record<BuildItemKind, string>;
  /** What a picture that didn't come out says (the drawing card's DRAW_FAIL / DRAW_FAIL_ANY). */
  drawFail: (reason?: ConceptFailReason) => string;
  /** The project a saved run went to, for its name. */
  savedNameOf?: (job: BuildJob) => string | undefined;
};

/** What a run notice is about: the last part of its id's head ("run:<chat>:<moment>:…"). */
export type RunMoment = "asks" | "plan" | "q" | "issue" | "change" | "draw-failed" | "failed" | "paused" | "ready";

const PREFIX = "run:";

/** The chat a run notice belongs to and its moment; null for any other notice. */
export function runMomentOf(id: string): { chatId: string; moment: RunMoment } | null {
  if (!id.startsWith(PREFIX)) return null;
  const [, chatId, moment] = id.split(":");
  return chatId && moment ? { chatId, moment: moment as RunMoment } : null;
}

/** The moments that wait on an answer or a decision, and ready: what the browser's own pop-up may say (judge §6,
 *  D22: OS notices only for "needs you" and "ready"). A picture or piece to try again stays in the bell, the pill and
 *  the toast. */
export function runPopsUp(n: Pick<Notice, "id">): boolean {
  const m = runMomentOf(n.id);
  return !m || ["asks", "plan", "q", "issue", "change", "ready"].includes(m.moment);
}

// ─────────────────────────── where a run waits ───────────────────────────

const enc = encodeURIComponent;

/** The web address of a run, at what it needs: `?need=q:<id>` · `issue:<key>` · `change:<id>` · `credits`. */
export function runHref(chatId: string, need?: string): string {
  return `/ai/${chatId}${need ? `?need=${enc(need)}` : ""}`;
}

/** The same place on the phone (what phoneHrefOf makes of runHref). */
export function runPhoneHref(chatId: string, need?: string): string {
  return `/m/ai/chat/${chatId}${need ? `?need=${enc(need)}` : ""}`;
}

type Facts = {
  run: AiRun;
  chat: ChatSession;
  job: BuildJob | null;
  name: string;
  status: BuildStatus | null;
};

function factsOf(run: AiRun, chats: readonly ChatSession[], builds: readonly BuildJob[], lens: RunLens): Facts | null {
  const chat = chats.find((c) => c.id === run.chatId);
  if (!chat) return null;
  const job = jobOfChat(builds as BuildJob[], run.chatId);
  const savedName = job && lens.savedNameOf ? lens.savedNameOf(job) : undefined;
  return { run, chat, job, name: lens.runNameOf({ chatTitle: chat.title, job, savedName }), status: job ? lens.statusOf(job) : null };
}

const setupOf = (chat: ChatSession) => chat.turns.find((t) => t.role === "setup");

/** IDEEZA AI's questions before it draws: which round, whether any waits, whether the plan is ready. */
function briefOf(f: Facts, lens: RunLens): { round: number; waiting: boolean; thinking: boolean; plan: boolean } | null {
  const setup = setupOf(f.chat);
  if (f.job || setup?.role !== "setup" || setup.status !== "asking" || !setup.brief || f.run.brief?.startedAt) return null;
  const answers = f.run.brief?.answers ?? {};
  const rounds = liveRoundsOf(roundsOf(setup.brief, f.run.brief?.rounds), answers);
  if (!askedOf(rounds).length) return null;
  const thinking = !!f.run.brief?.thinking;
  const waiting = !thinking && pendingOf(rounds, answers).length > 0;
  // "Ready to start" is the engine's word for a plan made for the answers there are now.
  const plan = !thinking && !waiting && lens.runStatusOf(f.run, null, f.chat)?.text === "Ready to start";
  return { round: rounds.length, waiting, thinking, plan };
}

/** When IDEEZA AI last thought about the answers (its "Thought for n s" line), else when it read the idea. */
function lastThoughtAt(f: Facts): number {
  const setup = setupOf(f.chat);
  let at = setup?.ts ?? f.chat.createdAt;
  for (const m of f.run.messages) if (m.kind === "status" && m.thinking && m.at > at) at = m.at;
  return at;
}

/** Each product's latest drawing, before the build: the turn and how it stands. */
function latestDrawings(chat: ChatSession): Extract<ChatSession["turns"][number], { role: "assistant" }>[] {
  const latest = new Map<string, Extract<ChatSession["turns"][number], { role: "assistant" }>>();
  for (const t of chat.turns) if (t.role === "assistant") latest.set(t.companionOf ?? "primary", t);
  return [...latest.values()];
}

const allItemsOf = (job: BuildJob) => [...job.items, ...(job.companions ?? []).flatMap((c) => c.items)];
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The pieces that didn't finish, named ("PCB", or "Remote Controller PCB" with several products). */
function failedPieces(job: BuildJob, lens: RunLens): string[] {
  const many = (job.companions ?? []).length > 0;
  const of = (name: string, items: BuildItem[]) =>
    items.filter((i) => i.status === "failed").map((i) => (many ? `${name} ${lens.pieceName[i.kind]}` : lens.pieceName[i.kind]));
  return [...of(job.title, job.items), ...(job.companions ?? []).flatMap((c) => of(c.title || c.name, c.items))];
}

const joinWords = (w: string[]) => (w.length <= 1 ? (w[0] ?? "") : `${w.slice(0, -1).join(", ")} and ${w[w.length - 1]}`);

// ─────────────────────────── the bell ───────────────────────────

/** Every run's notices: one per moment that waits for the person or is news to them. */
export function runNotices(
  runs: Readonly<Record<string, AiRun>>,
  chats: readonly ChatSession[],
  builds: readonly BuildJob[],
  now: number,
  lens: RunLens,
): Notice[] {
  const out: Notice[] = [];
  for (const run of Object.values(runs)) {
    const f = factsOf(run, chats, builds, lens);
    if (!f) continue;
    const { chat, job, name } = f;
    const id = `${PREFIX}${chat.id}`;
    const project = job?.projectId ?? job?.projectChoiceId;
    const add = (n: Omit<Notice, "kind">) => out.push(project ? { ...n, kind: "product", projectId: project } : { ...n, kind: "product" });

    const brief = briefOf(f, lens);
    if (brief?.waiting) {
      add({ id: `${id}:asks:${brief.round}`, tag: "Waiting for your answers", title: `${name} is waiting for your answers`, href: runHref(chat.id), at: lastThoughtAt(f) });
    } else if (brief?.plan) {
      add({ id: `${id}:plan`, tag: "Ready to start", title: `${name}’s plan is ready`, href: runHref(chat.id), at: lastThoughtAt(f) });
    }

    // A picture that didn't come out, before the build (after it, the drawing is the build's concept).
    if (!job && !brief) {
      for (const t of latestDrawings(chat)) {
        if (t.status !== "failed") continue;
        add({
          id: `${id}:draw-failed:${t.id}`,
          tag: "Couldn’t draw",
          title: `Couldn’t draw ${name}’s picture`,
          body: lens.drawFail(t.failReason),
          href: runHref(chat.id),
          at: t.ts,
        });
      }
    }

    for (const q of openQuestions(run)) {
      add({ id: `${id}:q:${q.id}`, tag: "Needs your answer", title: `${name} needs one answer: ${q.topic}`, body: q.text, href: runHref(chat.id, `q:${q.id}`), at: q.askedAt });
    }

    for (const c of run.changes ?? []) {
      if (c.status !== "proposed" || (c.thoughtAt ?? 0) > now) continue;
      add({
        id: `${id}:change:${c.id}`,
        tag: "Change priced",
        title: `${name} · Change priced · ${plural(c.credits, "credit")}`,
        body: c.summary,
        href: runHref(chat.id, `change:${c.id}`),
        at: c.thoughtAt ?? c.at,
      });
    }

    if (!job) continue;
    const ended = job.endedAt ?? job.updatedAt;
    if (job.blocked) {
      add({
        id: `${id}:paused:${job.id}`,
        tag: job.blocked === "cap" ? "Paused: monthly limit" : "Paused: needs credits",
        title: job.blocked === "cap" ? `${name} is paused: you reached your monthly limit` : `${name} is paused: it needs credits`,
        href: runHref(chat.id, job.blocked === "cap" ? "limit" : "credits"),
        at: job.blockedAt ?? job.updatedAt,
      });
      continue;
    }
    if (job.failure === "system" || f.status === "partial" || f.status === "failed") {
      const pieces = failedPieces(job, lens);
      add({
        id: `${id}:failed:${job.id}`,
        tag: "Needs a try again",
        title: job.failure === "system" || !pieces.length ? `${name} stopped` : `${name}: ${joinWords(pieces)} didn’t finish`,
        // Credits said as they really are: a whole build that stopped on our side gives them back.
        ...(job.failure === "system" && job.creditsRefunded ? { body: "Your credits are back." } : null),
        href: runHref(chat.id),
        at: ended,
      });
      continue;
    }
    if (f.status !== "ready") continue;
    for (const row of lens.issueRows(job, run)) {
      if (row.state !== "open") continue;
      add({
        id: `${id}:issue:${row.key}`,
        tag: "Needs review",
        title: `${name} · ${row.place}: ${row.problem.split(" — ")[0]}`,
        href: runHref(chat.id, `issue:${row.key}`),
        at: run.boardChecks?.[row.productId]?.at ?? ended,
      });
    }
    // Ready until it is saved, as the build notices say "ready to review" (buildAttention).
    if (!job.projectId) add({ id: `${id}:ready`, tag: "Ready", title: `${name} is ready`, href: runHref(chat.id), at: ended });
  }
  return out;
}

/** The chats that are IDEEZA AI runs: their builds are said by the run notices, not the build notices. */
export function withoutRuns<T extends { job: { chatId: string } }>(atts: readonly T[], runs: Readonly<Record<string, AiRun>>): T[] {
  return atts.filter((a) => !runs[a.job.chatId]);
}

/** The chats whose runs wait for the person (the AI orb's dot, D28): every chat with a run notice. */
export function runsNeedingYou(notices: readonly Notice[]): string[] {
  const ids = new Set<string>();
  for (const n of notices) {
    const m = runMomentOf(n.id);
    if (m) ids.add(m.chatId);
  }
  return [...ids];
}

/** The chat a page shows a run of: the web's `/ai/<id>`, the phone's `/m/ai/chat/<id>`. */
export function runOnScreen(pathname: string): string | null {
  const m = /^\/(?:ai|m\/ai\/chat)\/([^/?#]+)/.exec(pathname);
  return m ? m[1] : null;
}

// ─────────────────────────── the pill ───────────────────────────

export type RunPill = Pill & {
  chatId: string;
  /** Where a tap goes on the phone. */
  href: string;
  /** It waits for the person (not only working): the pill picks these first when no build runs. */
  needs: boolean;
  /** The bell's notice for the same moment: Settings › Notifications gate the pill through it. */
  noticeId?: string;
  /** ✕ hides it by dismissing the build's attention (ready, an issue, a piece to try again, paused for credits);
   *  the rest last as long as their moment does. */
  dismissBuild?: string;
};

/** The build's progress over the pieces it is getting, 0–100: the run screen's 2 pt line (TopProgress), so the bar
 *  on other tabs, the orb's ring and the run screen never show two numbers (audit M1). */
function percentOf(job: BuildJob): number {
  const live = allItemsOf(job).filter((i) => i.status !== "skipped");
  return live.length ? Math.round(live.reduce((s, i) => s + (i.status === "ready" ? 100 : i.progress), 0) / live.length) : 0;
}

/** How far a running change's redo is, 0–100: the pieces it redoes on its product (the run screen's changeProgress). */
function changePercentOf(job: BuildJob, productId: string, redoes: readonly BuildItemKind[]): number {
  const items = productId === "primary" ? job.items : ((job.companions ?? []).find((c) => c.id === productId)?.items ?? job.items);
  const redo = items.filter((i) => redoes.includes(i.kind));
  return redo.length ? Math.round(redo.reduce((s, i) => s + (i.status === "ready" ? 100 : i.progress), 0) / redo.length) : 0;
}

/** A run's line on the build pill (judge §6), or null when it has nothing to say (saved, nothing waiting). */
export function runPillOf(run: AiRun | null, job: BuildJob | null, chat: ChatSession | null, lens: RunLens, now = 0): RunPill | null {
  if (!run || !chat) return null;
  const f = factsOf(run, [chat], job ? [job] : [], lens);
  if (!f) return null;
  const { name } = f;
  const id = `${PREFIX}${chat.id}`;
  const pill = (said: RunPillSaid, rest: Omit<RunPill, keyof Pill | "chatId" | "href" | "needs"> & { need?: string; needs?: boolean } = {}): RunPill => {
    const { need, needs = false, ...extra } = rest;
    // A moment that lasts stays while it lasts; one tied to the build's attention can be put away with ✕.
    return { ...runPillWords(name, said), lasting: !extra.dismissBuild, chatId: chat.id, href: runPhoneHref(chat.id, need), needs, ...extra };
  };

  const open = openQuestions(run);
  if (open.length) {
    return pill({ kind: "question", topic: open[0].topic, text: open[0].text }, { need: `q:${open[0].id}`, needs: true, noticeId: `${id}:q:${open[0].id}` });
  }
  const priced = (run.changes ?? []).find((c) => c.status === "proposed" && (c.thoughtAt ?? 0) <= now);
  if (priced) {
    return pill({ kind: "change", credits: priced.credits }, { need: `change:${priced.id}`, needs: true, noticeId: `${id}:change:${priced.id}` });
  }

  if (job) {
    const st = f.status;
    if (job.blocked) {
      return pill({ kind: "paused", cap: job.blocked === "cap" }, { need: job.blocked === "cap" ? "limit" : "credits", needs: true, noticeId: `${id}:paused:${job.id}`, dismissBuild: job.id });
    }
    if (job.failure === "system" || st === "partial" || st === "failed") {
      const pieces = job.failure === "system" ? [] : failedPieces(job, lens);
      return pill(
        {
          kind: "failed",
          ...(pieces.length ? { what: joinWords(pieces) } : null),
          note: job.failure === "system" && job.creditsRefunded ? "Your credits are back." : undefined,
        },
        { needs: true, noticeId: `${id}:failed:${job.id}`, dismissBuild: job.id },
      );
    }
    const running = (run.changes ?? []).find((c) => c.status === "running");
    if (running) {
      const vs = run.versions.filter((v) => v.productId === running.productId).map((v) => v.n);
      const version = (vs.length ? Math.max(...vs) : 1) + 1;
      return pill({
        kind: "changing",
        version,
        percent: running.phase === "drawing" || st !== "running" ? null : changePercentOf(job, running.productId, running.redoes),
      });
    }
    if (st === "queued") return pill({ kind: "engine", text: lens.productLine({ concept: "ready", items: job.items, jobQueued: true }).text });
    if (st === "running") return pill(job.pausedAt ? { kind: "stopped", percent: percentOf(job) } : { kind: "building", percent: percentOf(job) });
    const issues = lens.issueRows(job, run).filter((r) => r.state === "open");
    if (issues.length) {
      return pill(
        { kind: "issue", count: issues.length, place: issues[0].place, head: issues[0].problem.split(" — ")[0] },
        { need: `issue:${issues[0].key}`, needs: true, noticeId: `${id}:issue:${issues[0].key}`, dismissBuild: job.id },
      );
    }
    if (job.projectId) return null;
    return pill({ kind: "ready" }, { needs: true, noticeId: `${id}:ready`, dismissBuild: job.id });
  }

  const setup = setupOf(chat);
  if (!setup || setup.status === "loading") return pill({ kind: "engine", text: lens.productLine({ concept: "none", items: null }).text });
  const brief = briefOf(f, lens);
  if (brief?.thinking) return pill({ kind: "thinking" });
  const said = lens.runStatusOf(run, null, chat);
  if (brief?.waiting) return pill({ kind: "engine", text: said?.text ?? "", tone: "attention" }, { needs: true, noticeId: `${id}:asks:${brief.round}` });
  if (brief?.plan) return pill({ kind: "engine", text: said?.text ?? "", tone: "attention" }, { needs: true, noticeId: `${id}:plan` });
  const drawings = latestDrawings(chat);
  const failed = drawings.find((t) => t.status === "failed");
  if (said?.tone === "error" && failed) return pill({ kind: "failed", what: "picture" }, { needs: true, noticeId: `${id}:draw-failed:${failed.id}` });
  // Choose what to draw (several products, no questions), or a picture still drawing: the engine's own words.
  if (said) return pill({ kind: "engine", text: said.text, tone: said.tone === "needs" ? "attention" : "working" }, { needs: said.tone === "needs" });
  // Every picture drawn and Start pressed: the build is being booked.
  if (run.brief?.startedAt !== undefined || drawings.some((t) => t.status === "ready")) {
    return pill({ kind: "engine", text: lens.productLine({ concept: "ready", items: null }).text });
  }
  return null;
}

"use client";

// The AI workspace's own record of a run (owner 2026-12-03: the dev team's new
// AI build flow, improved by the 26-point list). The idea, its concepts and the
// build stay where they always were — the chat (ideeza:create:chats) and the
// build job (ideeza:create:builds) — and are read from there. What the
// workspace adds lives here, one record per chat:
//   • the conversation with IDEEZA AI: status lines, results, the maker's own
//     messages, question cards and change cards, in the order they happened;
//   • the questions IDEEZA AI asked, with the part it suggested (the run never
//     waits on them: it carries on with the suggestion, #7);
//   • the changes the maker asked for, each priced before it runs (#16);
//   • the versions of each product, so any earlier one can be restored (#16).
//
// localStorage under an `ideeza:` key, so it goes with the account that made
// it (work-vault.ts). Pure helpers below are what the workspace and its tests
// share.

import * as React from "react";
import type { BuildItemKind } from "@/lib/create/history";
import type { ConceptPart } from "@/lib/create/concept";
import type { ResolvedSpec } from "@/lib/spec/types";
import type { BriefAnswers, BriefRounds } from "@/lib/create/questions";

export const AI_RUNS_KEY = "ideeza:ai:runs";

/** The workspace's tabs for a product, in this order (#19): one row, always named. */
export type TabKey = "concept" | "3d" | "pcb" | "code" | "wiring" | "assembly" | "parts" | "files";

export type RunMessage =
  /** One plain line about what IDEEZA AI is doing. Always free (#2). */
  | {
      id: string;
      kind: "status";
      at: number;
      text: string;
      productId?: string;
      tone?: "error";
      /** The maker pressed Stop here (D8): the conversation says "stopped: stopped by the person". */
      stopped?: true;
      /** What IDEEZA AI went through before saying it (its thinking about your answers): "Thought for n s". */
      thinking?: ThinkStep[];
    }
  /** A piece landed: says what, with a way to look at it. */
  | { id: string; kind: "result"; at: number; text: string; productId: string; tab: TabKey }
  /** What the maker typed in the composer, with the part picked in the 3D model when there was one
   *  (owner 2026-12-06: the picked part rides with the message as a tag). */
  | {
      id: string;
      kind: "user";
      at: number;
      text: string;
      part?: PickedPartTag;
      reply?: ReplyTo;
      /** The quality the composer was set to when it was sent: said under the message (D11). */
      quality?: "low" | "medium" | "high";
      /** The piece picked with "/" (D5): the message is about it. */
      piece?: TabKey;
    }
  | { id: string; kind: "question"; at: number; questionId: string }
  | { id: string; kind: "change"; at: number; changeId: string };

/** What an answer given on the card above the composer answered (Fix it, Keep it as is, Got it, Use this part, Use
 *  another part): it shows in the conversation as your own message, with what it answered (owner 2026-12-06: "Fix it
 *  starts the work, but nothing shows the answer I gave"). */
export type ReplyTo = { kind: "issue" | "question"; label: string; productId: string };

/** A part added to the chat (Add to chat, owner 2026-12-08: picking a part names it; it goes with a message only
 *  when you add it), as it rides with a message and its change. */
export type PickedPartTag = {
  /** The assembly part's id in that product's model, or the drawing's own object id when the model has no such part. */
  id: string;
  name: string;
  /** Its reference on the board or in the case: "BT1", "Lid". */
  ref: string;
  /** Which of the model's systems it is in: what a change to it redoes follows from this. */
  system: "enclosure" | "board" | "compute" | "sensing" | "motion" | "power" | "interface" | "passives";
  /** "42 × 18 × 12 mm", when the 3D model knows it. */
  size?: string;
  material?: string;
  /** Where it was picked: the 3D model (also when unsaid), the schematic or the PCB. */
  from?: "3d" | "schematic" | "pcb";
  /** A design-check finding added from the PCB's design check panel: `name` is what it found, `ref` where. */
  finding?: true;
};

/** One step of IDEEZA AI working a change out before it says the price (owner 2026-12-06: "it should feel
 *  real — it thinks, checks the part or the 3D model, then tells me what it costs"). */
export type ThinkStep = { text: string; detail: string; ms: number };

export type PartOption = {
  id: string;
  name: string;
  /** One line of plain facts: "7.4 V · 1,500 mAh · 75 × 34 mm". */
  detail: string;
  /** What choosing it costs: 0 for the suggested one (#6, "Use this part · Free"). */
  credits: number;
};

export type RunQuestion = {
  id: string;
  productId: string;
  productName: string;
  /** What the question is about, shown beside the product: "Battery". */
  topic: string;
  /** The question itself, one sentence. */
  text: string;
  /** Why IDEEZA AI picked what it picked, in plain words. */
  reason: string;
  /** What waits on the answer — never the run itself (#7). */
  waits: string;
  suggested: PartOption;
  others: PartOption[];
  status: "open" | "kept" | "picked";
  pickedId?: string;
  askedAt: number;
  answeredAt?: number;
};

export type RunChange = {
  id: string;
  productId: string;
  productName: string;
  /** What the maker asked for, word for word. */
  ask: string;
  /** What IDEEZA AI will do, one sentence. */
  summary: string;
  redoes: BuildItemKind[];
  keeps: BuildItemKind[];
  credits: number;
  /** thinking = IDEEZA AI is still working it out (its steps below); proposed = priced, waiting for the go-ahead. */
  status: "thinking" | "proposed" | "running" | "done" | "cancelled";
  at: number;
  /** How IDEEZA AI worked it out, step by step; the card shows them live, then folds them ("Thought for 5 s"). */
  thinking?: ThinkStep[];
  /** When it finished working it out (the steps' time added up), so the folded line can say how long. */
  thoughtAt?: number;
  /** The part picked in the 3D model this change is about. */
  target?: PickedPartTag;
  /** Stopped while it was still being worked out. */
  stopped?: boolean;
  /** When it was stopped: the steps worked out by then are the ones it shows (the agent view, D8). */
  stoppedAt?: number;
  /** When the maker said no (the agent view): its "Cancelled" line comes after their words. */
  cancelledAt?: number;
  /** The quality it was priced at (the agent view says it in the price's words). */
  quality?: "low" | "medium" | "high";
  /** For a part change: the part as it will be, applied when the maker agrees. */
  part?: { name: string; replaces: string };
  /** A new look draws the concept again first (1 credit, in `credits`). */
  drawing?: boolean;
  /** Running, and still drawing the new look: the pieces are redone once it is drawn. */
  phase?: "drawing";
  /** Ended because its drawing didn't come out; its credits went back (the status line says so). */
  failed?: boolean;
  /** The issue this change fixes (Fix it on the issue card); done = the issue is fixed. */
  issueKey?: string;
};

/** One saved state of a product: what restoring it brings back. */
export type RunVersion = {
  n: number;
  productId: string;
  label: string;
  at: number;
  parts: ConceptPart[];
  spec?: ResolvedSpec;
  summary: string;
  conceptImageUrl: string;
};

/** One design check of a product's board: the version it ran on, when, and each problem in a maker's words. A finding
 *  the maker chose to ignore (the design check panel's Ignore) is kept by its key and no longer counted. */
export type BoardCheck = { v: number; at: number; problems: string[] };

/** The answers to IDEEZA AI's questions before it draws (owner 2026-12-08: an idea that leaves the product open is
 *  asked about first, the way CLIs ask). The questions themselves ride the chat's setup turn (`brief`). */
export type RunBrief = {
  answers: BriefAnswers;
  /** The question the card shows: the next one waiting, or one a Change opened again; "plan" once none waits. */
  at?: string;
  /** The rounds asked so far (owner 2026-12-08: four at a time, then think, then ask what is still needed). Absent:
   *  the reading's first four. */
  rounds?: BriefRounds;
  /** IDEEZA AI thinking about the answers now: since when, for which answers, and its steps. */
  thinking?: { at: number; key: string; steps: ThinkStep[] };
  /** The answers the plan was made for (`answersKey`): the plan is ready while they are the answers now. */
  planned?: string;
  /** How many times it thought about answers: each thinking is said once in the conversation. */
  thoughts?: number;
  /** Products of the plan left out, by id. */
  off?: string[];
  /** Start was pressed: the run draws what was chosen. */
  startedAt?: number;
};

export type AiRun = {
  chatId: string;
  createdAt: number;
  /** The products the maker chose to draw (ids: "primary" + companion ids).
   *  Empty until chosen; one product chooses itself. */
  chosen: string[];
  /** When the maker started the run (pressed Start, or it started itself). */
  startedAt?: number;
  /** The build this run booked, once it did. */
  buildId?: string;
  messages: RunMessage[];
  questions: RunQuestion[];
  changes: RunChange[];
  versions: RunVersion[];
  /** IDEEZA AI's questions before the drawing, as answered so far. */
  brief?: RunBrief;
  /** Each product's version now on screen. */
  current: Record<string, number>;
  /** Milestones already said in the conversation, so each is said once. */
  said: string[];
  /** Issues the maker went through and kept as they are ("Keep it as is" / "Got it"), by issue key. */
  reviewed?: string[];
  /** The PCB software's design check on each product's board (owner 2026-12-08), run when its PCB is shown: the
   *  version it ran on, when, and what it found in a maker's words. It answers the "has not run" Board issue. */
  boardChecks?: Record<string, BoardCheck>;
  /** Minutes the run spent waiting for the maker, for "waited … for you" (#3). */
  waitedMs?: number;
  /** The quality picked in the composer for the changes asked from now on (the dev flow's
   *  "Medium quality ▾" beside the box). Absent: the run's own quality. */
  changeQuality?: "low" | "medium" | "high";
};

type Store = Record<string, AiRun>;

let cache: Store | null = null;
const listeners = new Set<() => void>();

function read(): Store {
  if (cache) return cache;
  try {
    const raw = typeof window === "undefined" ? null : window.localStorage.getItem(AI_RUNS_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : {};
    cache = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Store) : {};
  } catch {
    cache = {};
  }
  return cache;
}

function write(next: Store): void {
  cache = next;
  try {
    window.localStorage.setItem(AI_RUNS_KEY, JSON.stringify(next));
  } catch {
    // Full or blocked storage: the run still works for this page.
  }
  for (const l of listeners) l();
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== AI_RUNS_KEY) return;
    cache = null;
    l();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

const EMPTY: Store = {};

export function emptyRun(chatId: string, now: number): AiRun {
  return { chatId, createdAt: now, chosen: [], messages: [], questions: [], changes: [], versions: [], current: {}, said: [] };
}

export function newId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

/** The record for one chat, and the one way to change it. */
export function useAiRun(chatId: string): {
  hydrated: boolean;
  run: AiRun | null;
  update: (fn: (run: AiRun) => AiRun) => void;
} {
  const store = React.useSyncExternalStore(subscribe, read, () => EMPTY);
  const [hydrated, setHydrated] = React.useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- the store is the browser's; its first read waits for the client
  React.useEffect(() => setHydrated(true), []);
  const update = React.useCallback(
    (fn: (run: AiRun) => AiRun) => {
      const all = read();
      const had = all[chatId];
      const prev = had ?? emptyRun(chatId, Date.now());
      const next = fn(prev);
      // Nothing new said or changed: no write, so an effect that calls this on
      // every render can't loop.
      if (had && next === prev) return;
      write({ ...all, [chatId]: next });
    },
    [chatId],
  );
  return { hydrated, run: store[chatId] ?? null, update };
}

/** Every run, for History. */
export function useAiRuns(): Store {
  return React.useSyncExternalStore(subscribe, read, () => EMPTY);
}

/** Is this chat a workspace run? Old chats keep their old page. */
export function isWorkspaceChat(chatId: string): boolean {
  return Boolean(read()[chatId]);
}

/** Marks a chat as a workspace run before its page opens. */
export function beginRun(chatId: string): void {
  const all = read();
  if (all[chatId]) return;
  write({ ...all, [chatId]: emptyRun(chatId, Date.now()) });
}

// ---- pure helpers ----

/** Adds a message once: a milestone keyed by `key` is said one time only. */
export function say(run: AiRun, msg: RunMessage, key?: string): AiRun {
  if (key && run.said.includes(key)) return run;
  return { ...run, messages: [...run.messages, msg], said: key ? [...run.said, key] : run.said };
}

export function openQuestions(run: AiRun | null, productId?: string): RunQuestion[] {
  if (!run) return [];
  return run.questions.filter((q) => q.status === "open" && (!productId || q.productId === productId));
}

export function versionsOf(run: AiRun | null, productId: string): RunVersion[] {
  if (!run) return [];
  return run.versions.filter((v) => v.productId === productId).sort((a, b) => b.n - a.n);
}

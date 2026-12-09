"use client";

// The conversation with IDEEZA AI (#22). Owner 2026-12-04, twice: "one card after another looks
// bad", then "basic — make it beautiful, give a better UX, show the information a better way".
// Laid out as AI builders lay out their work (v0, Lovable, Bolt, Manus, Replit):
//   • your words in the panel's chat bubble (Messages) on the right — your idea first, with its
//     quality and price (#1 #5);
//   • IDEEZA AI's turn under its DS Avatar, name and time, and in it:
//     – what it says to you, in plain words;
//     – ONE build card for the run: the product's picture and name, where it stands with a DS
//       ProgressBar, and its pieces — Picture, 3D model, Parts, Schematic, Board, Code, Assembly;
//       a ready piece opens its tab, anything else says so in a DS Badge (Building n %, Waiting,
//       ⚠ 1 issue · Review, Didn't finish · Try again). Several products: a row per
//       product, each opening its pieces. Open while it works, folded once built;
//     – a change as ONE card that moves on: priced (Make the change · Cancel, #16) → redoing its
//       pieces with a bar → the version it made (Version n, what it redid and kept, View, Restore ·
//       Free), or a DS Banner when its drawing didn't come out, with its credits back (#15);
//     – decisions as small rows: a question waiting (with Answer), a part kept or picked, an issue
//       kept, a version restored;
//   • once nothing waits, a few changes to try as DS Tags — each opens a priced card.
// No credit line under a message: status notes are free (#2). A turn that did paid work says what it
// used beside its time ("8 credits used"), as AI builders do under a reply; the run's total is in Steps
// and costs (owner 2026-12-05: not "n credits spent" in the header).
//
// Drawn from the design system's parts (owner 2026-12-04: "most of the chat is outside the DS —
// why?"): Avatar, Badge, Banner, Button, IconButton, Divider, ProgressBar, Spinner, Tag and the
// Messages bubble. The DS has no card for a step of work, so the one kit card here (`CARD`) is
// drawn once from DS tokens and every card uses it, as the Messages kit does for its parts.

import * as React from "react";
import {
  AlertCircleIcon,
  ArrowDown01Icon,
  ArrowRight01Icon,
  ArrowUp01Icon,
  Cancel01Icon,
  CheckmarkCircle04Icon,
  CubeIcon,
  HandIcon,
  HelpCircleIcon,
  Image01Icon,
  StopIcon,
  Tick02Icon,
  UndoIcon,
} from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Avatar, Badge, Banner, Button, Divider, IconButton, ProgressBar, Spinner, Tag, linkVariants } from "@/components/ideeza";
import { CreditBadge } from "@/components/credits/credit-badge";
import { KIND_ICON, useMinuteClock } from "@/components/create/build-status";
import { useDates } from "@/lib/settings/use-dates";
import { bubbleClass } from "@/components/messages/message-item";
import { QUALITY_INFO } from "@/lib/create/quality";
import { useCreateHistory, type BuildItemKind } from "@/lib/create/history";
import { PIECE_NAME, STEP_ORDER, builtInOf, costLines, issueOfKey, issueReply, planWordsOf, questionReply, pieceInSentence } from "@/lib/ai-run/status";
import { planWordsStarted } from "@/lib/create/questions";
import type { PickedPartTag, ReplyTo, RunChange, RunMessage, RunQuestion, RunVersion, ThinkStep, TabKey } from "@/lib/ai-run/store";
import { cn } from "@/lib/utils";
import type { Run } from "./use-run";
import type { ReviewAt, WorkspaceProduct } from "./types";
import { issuesWords, questionsWords } from "./needs";
import { AGENT_TABS } from "./piece-tabs";

type Opener = (productId: string, tab: TabKey) => void;
type Acts = {
  onOpen: Opener;
  /** The piece already on the canvas beside the conversation (from 768), if any. */
  inView?: { productId: string; tab: TabKey } | null;
  onReview: (at?: ReviewAt) => void;
  /** Brings one item that needs the maker up above the composer, opening its product first (with several). */
  onGoTo: (key: string, productId: string) => void;
  /** Starts a change from a suggestion: a priced card, nothing charged until Make the change. Null on All
   *  products (several): a change is about the product in view. */
  onSuggest: ((text: string) => void) | null;
};

const listOf = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const names = (kinds: BuildItemKind[]) => listOf(kinds.map((k) => PIECE_NAME[k]));
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** A piece's name inside a sentence, as its tab names it: "the 3D Module", "the PCB", "the concept". */
const pieceWord = (k: "concept" | BuildItemKind) => (k === "concept" ? "concept" : pieceInSentence(k));

/** The kit card: the DS has no card for a step of work, so it is drawn once, here, from DS tokens
 *  (the conversation column's raised fill, radius xl), and every card in the conversation uses it. */
const CARD = "flex flex-col overflow-hidden rounded-xl bg-bg-subtle";

// ─────────────────────────────── the turns ───────────────────────────────

type Block =
  | { kind: "say"; id: string; text: string }
  /** What IDEEZA AI did before it spoke, "✓ Read your idea · ✓ Checked what an RC car needs": a quiet line. */
  | { kind: "steps"; id: string; text: string }
  /** What it said after thinking about your answers, its thinking folded over it ("Thought for 4 s"). */
  | { kind: "thought"; id: string; text: string; steps: ThinkStep[] }
  | { kind: "build"; id: string }
  | { kind: "change"; id: string; change: RunChange }
  | { kind: "decision"; id: string; text: string; waiting?: boolean; go?: { key: string; productId: string } }
  /** "Everything is built.", with what still waits said live, so it never goes stale. */
  | { kind: "done"; id: string }
  /** The maker pressed Stop on the build (D8): said as a small row, with Continue while it is still stopped. */
  | { kind: "stopped"; id: string; at: number };
type AiTurnT = { kind: "ai"; id: string; at: number; blocks: Block[] };
type Turn =
  | { kind: "you"; id: string; text: string; part?: PickedPartTag; reply?: ReplyTo; piece?: TabKey; quality?: "low" | "medium" | "high" }
  | AiTurnT;

/** Lines the build card shows for itself: the picture, the start, each piece ready or not. */
const BUILD_LINES = [
  /^Drawing the concept picture of /,
  /: the picture didn't come out\./,
  /^Building .+: the 3D (model|Module)/,
  /: the .+ (is|are) ready\.$/,
  // Older records said "Try again on its tab", now "Trying it again … uses no more credits": both start "Try".
  /: the .+ didn't finish\. Try/,
];
/** Lines a change's card shows: its new look drawn or not, its version. */
const CHANGE_LINES = [
  /^The new look of .+ is drawn\.$/,
  /didn't draw, so nothing else was redone/,
  / — done\. This is version \d+\.$/,
  // Older records said a change's start in a line of its own.
  /^(Redoing|Drawing) .+ · \d+ credits?\.$/,
  /^Drawing the new look of .+\. Its .+ (is|are) redone from the new picture\.$/,
];
/** What the maker decided, said back as a small row — after their answer, said as their own message (owner
 *  2026-12-06), so a kept part is IDEEZA AI's reply too ("Kept … Ordering the board can go ahead."). */
const DECISION_LINES = [
  /: kept as it is\.$/,
  /: noted\. This check runs later\.$/,
  /^Restored version \d+ of /,
  /^Kept .+\. Ordering the board can go ahead\.$/,
  // Edit manually saved (owner 2026-12-06): the piece was changed by hand in its editor.
  /: edited by hand\.$/,
];
/** The build's end, said once (older records also said what waited then: that part is worked out live now). */
const DONE_LINE = /^Everything is built\b/;

/** A reply more than this long after the last starts a new turn, with its own time. */
const TURN_GAP = 10 * 60_000;

function questionWords(q: RunQuestion, one: boolean): string {
  const of = one ? "" : ` · ${q.productName}`;
  // Its Answer link brings the card up (opening its product first): "just below" wasn't true on All products
  // or on a phone's Product tab (review 2026-12-06).
  if (q.status === "open") return `${q.topic}${of}: I need one answer from you. Everything else carries on.`;
  if (q.status === "kept") return `${q.topic}${of}: kept ${q.suggested.name}.`;
  return `${q.topic}${of}: switched to ${q.others.find((o) => o.id === q.pickedId)?.name ?? "another part"}.`;
}

const KEPT_PART = /^Kept (.+) for (.+)\. Ordering the board can go ahead\.$/;
const KEPT_ISSUE = /^(.+) · (.+): (kept as it is|noted\. This check runs later)\.$/;

/** Your answer on the card, read back from the record when only IDEEZA AI's reply to it was kept (answers given
 *  before 2026-12-06, when the owner asked for them as messages): Use this part, Keep it as is / Got it, Fix it and
 *  another part. Null when the message isn't the reply to an answer. */
function answerBefore(m: RunMessage, r: Run, several: boolean): { text: string; reply: ReplyTo } | null {
  const run = r.run;
  if (!run) return null;
  if (m.kind === "change") {
    const c = run.changes.find((x) => x.id === m.changeId);
    if (!c) return null;
    if (c.issueKey) {
      const i = issueOfKey(c.issueKey);
      return i ? { text: "Fix it", reply: issueReply(c.productId, c.productName, i.place, i.problem, several) } : null;
    }
    const q = c.part?.replaces ? run.questions.find((x) => x.productId === c.productId && x.status === "picked") : undefined;
    return q && c.part ? { text: `Use ${c.part.name}`, reply: questionReply(q, several) } : null;
  }
  if (m.kind !== "status") return null;
  const part = KEPT_PART.exec(m.text);
  if (part) {
    const q = run.questions.find((x) => x.productName === part[2] && x.suggested.name === part[1]);
    return q ? { text: `Use ${part[1]}`, reply: questionReply(q, several) } : null;
  }
  const kept = KEPT_ISSUE.exec(m.text);
  if (kept) {
    const [, productName, place, how] = kept;
    const product = r.products.find((p) => p.name === productName);
    const key = (run.reviewed ?? []).find((k) => {
      const i = issueOfKey(k);
      return i && i.productId === product?.id && i.place === place;
    });
    const i = key ? issueOfKey(key) : null;
    if (!i || !product) return null;
    return {
      text: how === "kept as it is" ? "Keep it as is" : "Got it",
      reply: issueReply(product.id, productName, i.place, i.problem, several),
    };
  }
  return null;
}

/** The messages as turns: yours, then IDEEZA AI's — its work in cards, its words as words. */
export function turnsOf(r: Run): Turn[] {
  const msgs = r.run?.messages ?? [];
  const one = r.products.length <= 1 ? r.products[0]?.name : undefined;
  // One product: its name in front of every line says nothing.
  const plain = (text: string) => {
    if (!one) return text;
    for (const sep of [": ", " · "]) {
      if (text.startsWith(one + sep)) {
        const rest = text.slice(one.length + sep.length);
        return rest.charAt(0).toUpperCase() + rest.slice(1);
      }
    }
    return text;
  };
  const turns: Turn[] = [];
  const state: { ai: AiTurnT | null; lastAt: number; built: boolean } = { ai: null, lastAt: 0, built: false };
  const add = (at: number, b: Block) => {
    if (!state.ai || at - state.lastAt > TURN_GAP) {
      state.ai = { kind: "ai", id: b.id, at, blocks: [] };
      turns.push(state.ai);
    }
    state.ai.blocks.push(b);
    state.lastAt = at;
  };
  const several = r.products.length > 1;
  for (const [n, m] of msgs.entries()) {
    // An answer on the card recorded before answers were kept as messages: your answer first, read back from the
    // record, then IDEEZA AI's reply in its own turn — as newer records say it.
    if (msgs[n - 1]?.kind !== "user") {
      const said = answerBefore(m, r, several);
      if (said) {
        state.ai = null;
        turns.push({ kind: "you", id: `you-${m.id}`, ...said });
      }
    }
    if (m.kind === "user") {
      state.ai = null;
      turns.push({
        kind: "you",
        id: m.id,
        text: m.text,
        ...(m.part ? { part: m.part } : null),
        ...(m.reply ? { reply: m.reply } : null),
        ...(m.piece ? { piece: m.piece } : null),
        ...(m.quality ? { quality: m.quality } : null),
      });
      continue;
    }
    if (m.kind === "question") {
      const q = r.run?.questions.find((x) => x.id === m.questionId);
      if (q)
        add(m.at, {
          kind: "decision",
          id: m.id,
          text: questionWords(q, !!one),
          waiting: q.status === "open",
          go: q.status === "open" ? { key: `q:${q.id}`, productId: q.productId } : undefined,
        });
      continue;
    }
    if (m.kind === "change") {
      const c = r.run?.changes.find((x) => x.id === m.changeId);
      if (c) add(m.at, { kind: "change", id: m.id, change: c });
      continue;
    }
    if (m.kind === "status" && m.stopped) {
      add(m.at, { kind: "stopped", id: m.id, at: m.at });
      continue;
    }
    if (m.kind === "status" && m.thinking?.length) {
      add(m.at, { kind: "thought", id: m.id, text: plain(m.text), steps: m.thinking });
      continue;
    }
    if (BUILD_LINES.some((re) => re.test(m.text))) {
      if (!state.built) add(m.at, { kind: "build", id: `build-${m.id}` });
      state.built = true;
      continue;
    }
    if (CHANGE_LINES.some((re) => re.test(m.text))) continue;
    if (DONE_LINE.test(m.text)) {
      add(m.at, { kind: "done", id: m.id });
      continue;
    }
    if (DECISION_LINES.some((re) => re.test(m.text))) {
      add(m.at, { kind: "decision", id: m.id, text: plain(m.text) });
      continue;
    }
    if (m.text.startsWith("✓ ")) {
      add(m.at, { kind: "steps", id: m.id, text: m.text });
      continue;
    }
    add(m.at, { kind: "say", id: m.id, text: plain(m.text) });
  }
  // A run whose start was never said (an older record): the build card still has its place.
  if (!state.built && (r.job || r.products.some((p) => p.conceptStatus !== "none"))) {
    add(r.run?.startedAt ?? state.lastAt, { kind: "build", id: "build" });
  }
  return turns;
}

/** The whole conversation: your idea, then the turns, then what to try once nothing waits. */
export function Conversation({ r, acts }: { r: Run; acts: Acts }) {
  const turns = turnsOf(r);
  const busy = r.run?.changes.some((c) => c.status === "thinking" || c.status === "proposed" || c.status === "running");
  return (
    <PausedContext.Provider value={r.paused}>
      <YourIdea r={r} />
      {turns.map((t) =>
        t.kind === "you" ? (
          <YouSaid
            key={t.id}
            above={t.reply && <RepliedTo reply={t.reply} />}
            // The quality a change you typed was sent at, quiet under the bubble (D11); an answer on the card says
            // nothing more (its price, if any, is on the change it starts).
            note={t.quality && !t.reply && <p className="text-sm leading-sm text-text-tertiary">{QUALITY_INFO[t.quality].label}</p>}
          >
            {/* An answer on the card above the composer says what it answered in a quiet line over the bubble (owner
                2026-12-06: a tag inside the bubble stretched it and broke the look); the part picked in the 3D model
                rides with the words as a tag. */}
            {t.part && <PartTag part={t.part} />}
            {t.piece && <PieceTag piece={t.piece} />}
            <span>{t.text}</span>
          </YouSaid>
        ) : (
          <AiTurn key={t.id} turn={t} r={r} acts={acts} />
        ),
      )}
      {r.stage === "reading" && (
        <li className="flex flex-col gap-4">
          <AiHead />
          <p role="status" className="flex items-center gap-4 text-md leading-md text-text-secondary">
            <Spinner size={16} />
            Reading your idea…
          </p>
        </li>
      )}
      {r.ask?.thinking && <ThinkingAnswers thinking={r.ask.thinking} />}
      {/* Ideas only while nothing waits for the maker: no question and no issue open (owner 2026-12-09). */}
      {r.stage === "done" && r.open.length === 0 && r.openIssues.length === 0 && !busy && <Suggestions r={r} acts={acts} />}
    </PausedContext.Provider>
  );
}

/** The maker's own words: the panel's chat bubble (web Messages, CL-075), on the right. `above` is a quiet line over
 *  it (what an answer answered), `note` one under it. */
export function YouSaid({ children, note, above }: { children: React.ReactNode; note?: React.ReactNode; above?: React.ReactNode }) {
  return (
    <li className="flex flex-col items-end gap-2 pl-10">
      {above}
      <div className={cn(bubbleClass(true, true), "max-w-full gap-3 px-5 pb-2 pt-3 text-md leading-md")}>{children}</div>
      {note}
    </li>
  );
}

/** What an answer on the card answered — the issue or the question, as the card headed it — as a quiet line over your
 *  bubble, the way chat apps say what a reply answers: the card's mark, then its words in the caption size, two lines at
 *  most, the bubble keeping the size of your words. */
export function RepliedTo({ reply }: { reply: ReplyTo }) {
  return (
    // One run of text, set to the right over the bubble: the mark goes with the words, two lines at most.
    <p className="relative line-clamp-2 max-w-full text-right text-sm leading-sm text-text-tertiary" title={reply.label}>
      <span aria-hidden className="mr-2 inline-flex h-[var(--line-height-sm)] items-center align-top text-[var(--color-icon-secondary)]">
        <Icon icon={reply.kind === "issue" ? AlertCircleIcon : HandIcon} size={14} />
      </span>
      <span className="sr-only">Answering </span>
      {reply.label}
    </p>
  );
}

/** A part picked in the 3D model, as a DS Tag: its name and reference. A design-check finding: what it found and where. */
export function PartTag({ part, onDismiss }: { part: PickedPartTag; onDismiss?: () => void }) {
  const icon = <Icon icon={part.finding ? AlertCircleIcon : CubeIcon} size={14} />;
  const label = `${part.name} · ${part.ref}`;
  return onDismiss ? (
    <Tag size="sm" icon={icon} onDismiss={onDismiss} dismissLabel={`Take ${part.name} off this message`} className="max-w-full self-start">
      <span className="truncate">{label}</span>
    </Tag>
  ) : (
    <Tag size="sm" icon={icon} className="max-w-full self-start">
      <span className="truncate">{label}</span>
    </Tag>
  );
}

/** A piece picked with "/" or a tab's warning (D5), as a DS Tag: its icon and the header tab's name. */
export function PieceTag({ piece, onDismiss }: { piece: TabKey; onDismiss?: () => void }) {
  // The header's tab names (D2): BOM, Firmware.
  const name = AGENT_TABS.find((t) => t.key === piece)?.label ?? (piece === "concept" ? "Concept" : PIECE_NAME[piece as BuildItemKind]);
  const icon = <Icon icon={piece === "concept" ? Image01Icon : KIND_ICON[piece as BuildItemKind]} size={14} />;
  return onDismiss ? (
    <Tag size="sm" icon={icon} onDismiss={onDismiss} dismissLabel={`Take ${name} off this message`} className="max-w-full self-start">
      {name}
    </Tag>
  ) : (
    <Tag size="sm" icon={icon} className="max-w-full self-start">
      {name}
    </Tag>
  );
}

/** The idea, always first, with its quality and what each product costs (#1, #5). */
function YourIdea({ r }: { r: Run }) {
  if (!r.idea) return null;
  return (
    <YouSaid
      note={
        <p className="text-sm text-text-tertiary">
          {QUALITY_INFO[r.quality].label} quality · <CreditBadge credits={r.perProduct} className="align-middle" /> a product, drawing and
          build
        </p>
      }
    >
      <span>{r.idea.text}</span>
      {r.idea.image && (
        // The picture you sent with it, as a photo sits in a Messages bubble.
        // eslint-disable-next-line @next/next/no-img-element -- our own image route
        <img
          src={r.idea.image}
          alt={r.idea.imageName ? `Your inspiration image, ${r.idea.imageName}` : "Your inspiration image"}
          className="max-h-[120px] w-auto max-w-full self-start rounded-lg object-cover"
        />
      )}
    </YouSaid>
  );
}

/** IDEEZA AI's DS Avatar, name and the turn's time, then what the turn used when it did paid work. */
function AiHead({ at, used = 0 }: { at?: number; used?: number }) {
  const now = useMinuteClock();
  // The same stamp as History and the rest of the panel (time today, else the day): review 2026-12-06.
  const dates = useDates();
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <Avatar initials="AI" size="xs" />
      <span className="text-sm font-semibold text-text-primary">IDEEZA AI</span>
      {at !== undefined && (
        <time dateTime={new Date(at).toISOString()} className="text-sm tabular-nums text-text-tertiary">
          {dates.stamp(at, now)}
        </time>
      )}
      {used > 0 && (
        <span className="text-sm tabular-nums text-text-tertiary">
          <span aria-hidden>· </span>
          {`${used.toLocaleString("en-GB")} ${used === 1 ? "credit" : "credits"} used`}
        </span>
      )}
    </div>
  );
}

/** What a turn's paid work used: the build as charged (nothing once its credits came back), and each
 *  change that ran. The same lines Steps and costs adds up. */
function usedIn(turn: AiTurnT, r: Run): number {
  return turn.blocks.reduce((sum, b) => {
    if (b.kind === "build") return sum + costLines(null, r.job).spent;
    if (b.kind === "change" && (b.change.status === "running" || b.change.status === "done")) return sum + b.change.credits;
    return sum;
  }, 0);
}

/** IDEEZA AI's words with what it stresses in `**…**` drawn semibold ("I have **4 quick questions**"). */
export function Words({ text }: { text: string }) {
  const parts = text.split(/\*\*(.+?)\*\*/g);
  if (parts.length === 1) return <>{text}</>;
  return (
    <>
      {parts.map((part, i) =>
        i % 2 ? (
          <strong key={i} className="font-semibold">
            {part}
          </strong>
        ) : (
          part
        ),
      )}
    </>
  );
}

function AiTurn({ turn, r, acts }: { turn: AiTurnT; r: Run; acts: Acts }) {
  return (
    <li className="flex flex-col gap-4">
      <AiHead at={turn.at} used={usedIn(turn, r)} />
      <div className="flex flex-col gap-4">
        {turn.blocks.map((b) =>
          b.kind === "say" ? (
            <p key={b.id} className="text-md leading-md text-text-primary">
              <Words text={b.text} />
            </p>
          ) : b.kind === "thought" ? (
            <div key={b.id} className="flex flex-col gap-4">
              <ThoughtFor id={`thought-${b.id}`} steps={b.steps} />
              <p className="text-md leading-md text-text-primary">
                {/* Once the build started, the plan's "press Start" is done: not said as still waiting. */}
                <Words text={r.job ? planWordsStarted(b.text) : b.text} />
              </p>
            </div>
          ) : b.kind === "steps" ? (
            // Right under the name, as AI chats show the work done before the words.
            <p key={b.id} className="-mt-3 text-sm leading-sm text-text-tertiary">
              {b.text}
            </p>
          ) : b.kind === "build" ? (
            <BuildCard key={b.id} r={r} acts={acts} />
          ) : b.kind === "change" ? (
            <ChangeBlock key={b.id} c={b.change} r={r} acts={acts} />
          ) : b.kind === "done" ? (
            <p key={b.id} className="text-md leading-md text-text-primary">
              {doneWords(r)}
            </p>
          ) : b.kind === "stopped" ? (
            <Stopped key={b.id} at={b.at} r={r} />
          ) : (
            <Decision
              key={b.id}
              text={b.text}
              waiting={b.waiting}
              onGo={b.go ? () => acts.onGoTo(b.go!.key, b.go!.productId) : undefined}
            />
          ),
        )}
      </div>
    </li>
  );
}

/** The build's end with what still waits for the maker, worked out now: answered questions and reviewed issues
 *  leave it (review 2026-12-06: the line said "1 issue to review" long after it was reviewed, and left the
 *  question out). */
function doneWords(r: Run): string {
  const asks = r.open.length;
  const issues = r.openIssues.length;
  if (!asks && !issues) {
    // "Checked" only when no check noted anything; issues gone through say so.
    const reviewed = r.issues.filter((i) => i.state === "kept").length;
    return reviewed ? `Everything is built. ${issuesWords(reviewed)} reviewed.` : "Everything is built and checked.";
  }
  const waits = [asks ? questionsWords(asks) : null, issues ? issuesWords(issues) : null].filter(Boolean).join(" and ");
  return `Everything is built. ${waits.charAt(0).toUpperCase()}${waits.slice(1)} ${asks + issues === 1 ? "waits" : "wait"} for you.`;
}

/** What was decided, said back in one small row with a DS icon; a question still waiting has Answer, which brings
 *  its card up above the composer. */
function Decision({ text, waiting, onGo }: { text: string; waiting?: boolean; onGo?: () => void }) {
  return (
    <p className="flex items-start gap-4 text-md leading-md text-text-secondary">
      <span
        aria-hidden
        className={cn(
          "inline-flex shrink-0 pt-[var(--spacing-1)]",
          waiting ? "text-[var(--color-icon-brand)]" : "text-[var(--color-icon-success)]",
        )}
      >
        <Icon icon={waiting ? HelpCircleIcon : CheckmarkCircle04Icon} size={16} />
      </span>
      <span className={cn("min-w-0", waiting && "text-text-primary")}>
        {text}
        {onGo && (
          <>
            {" "}
            <button type="button" onClick={onGo} className={linkVariants({ size: "md" })}>
              Answer
            </button>
          </>
        )}
      </span>
    </p>
  );
}

/** The build stopped by the maker (D8), said as a small row like a cancelled change: nothing more runs or is charged.
 *  While it is still the stop in force, Continue carries it on (as typing "continue" does). */
function Stopped({ at, r }: { at: number; r: Run }) {
  const later = (r.run?.messages ?? []).some((m) => m.kind === "status" && m.stopped && m.at > at);
  const live = !!r.job?.pausedAt && !later;
  return (
    <p className="flex items-start gap-4 text-md leading-md text-text-tertiary">
      <span aria-hidden className="inline-flex shrink-0 pt-[var(--spacing-1)]">
        <Icon icon={StopIcon} size={16} />
      </span>
      <span className="min-w-0">
        You stopped the build. Nothing more runs or is charged.
        {live && (
          <>
            {" "}
            <button type="button" onClick={() => r.resume("Continue")} className={linkVariants({ size: "md" })}>
              Continue
            </button>
          </>
        )}
      </span>
    </p>
  );
}

// ───────────────────────────── the build card ─────────────────────────────

type PieceState = "ready" | "review" | "building" | "waiting" | "failed";
type PieceRow = {
  key: "concept" | BuildItemKind;
  label: string;
  state: PieceState;
  progress: number;
  tab: TabKey;
  /** Open issues on it (its row says "1 issue"). */
  issues?: number;
  retry?: () => void;
};
type Task = {
  p: WorkspaceProduct;
  /** Its first version is kept: the build is done, whatever later changes redo. */
  built: boolean;
  /** Its pieces are booked: before that only its picture is drawn, and there is no share of the build to show. */
  booked: boolean;
  /** The build's pieces (the picture aside): the count everywhere says these, "6 pieces" (review 2026-12-06). */
  pieces: number;
  image?: string;
  rows: PieceRow[];
  progress: number;
  failed: boolean;
  issues: number;
};

const finished = (s: PieceState) => s === "ready" || s === "review";

function useTasks(r: Run): Task[] {
  const { retryBuildItem } = useCreateHistory();
  const versions = r.run?.versions ?? [];
  return r.products.map((p) => {
    const first = versions.find((v) => v.productId === p.id && v.n === 1);
    const built = !!first;
    const review = r.openIssues.filter((i) => i.productId === p.id && i.piece).map((i) => i.piece as BuildItemKind);
    const rows: PieceRow[] = [];
    for (const k of STEP_ORDER) {
      if (k === "concept") {
        if (!built && p.conceptStatus === "none" && !p.imageUrl) continue;
        const state: PieceState =
          built || p.imageUrl ? "ready" : p.conceptStatus === "failed" ? "failed" : p.conceptStatus === "pending" ? "building" : "waiting";
        rows.push({
          key: k,
          label: "Concept",
          state,
          progress: 0,
          tab: "concept",
          retry: state === "failed" ? () => r.redraw(p.id) : undefined,
        });
        continue;
      }
      const item = p.booked?.items.find((i) => i.kind === k && i.status !== "skipped");
      if (!item) continue;
      const live: PieceState =
        item.status === "ready" ? "ready" : item.status === "failed" ? "failed" : item.status === "building" ? "building" : "waiting";
      const issues = review.filter((x) => x === k).length;
      const state: PieceState = built || live === "ready" ? (issues > 0 ? "review" : "ready") : live;
      const job = r.job;
      rows.push({
        key: k,
        label: PIECE_NAME[k],
        state,
        progress: Math.round(item.progress),
        tab: k as TabKey,
        issues,
        retry: state === "failed" && job && p.booked ? () => retryBuildItem(job.id, k, p.booked!.id) : undefined,
      });
    }
    const progress = built
      ? 100
      : rows.length
        ? Math.round(rows.reduce((s, x) => s + (finished(x.state) ? 100 : x.state === "building" ? x.progress : 0), 0) / rows.length)
        : 0;
    return {
      p,
      built,
      booked: !!p.booked,
      pieces: rows.filter((x) => x.key !== "concept").length,
      image: first?.conceptImageUrl || p.imageUrl,
      rows,
      progress,
      failed: !built && rows.some((x) => x.state === "failed"),
      issues: p.issues,
    };
  });
}

/** Where a product's build stands, in a few words: built, with what waits for review; or its line. */
function taskWords(t: Task, builtIn: string | null): string {
  if (!t.built) return t.p.line.text;
  return [`Version 1 · ${plural(t.pieces, "piece")}`, t.issues ? issuesWords(t.issues) : builtIn].filter(Boolean).join(" · ");
}

/** The build, as one card: picture, name, a bar while it works, the pieces as a task list. */
function BuildCard({ r, acts }: { r: Run; acts: Acts }) {
  const tasks = useTasks(r);
  const working = tasks.some((t) => !t.built && !t.failed);
  const failed = tasks.some((t) => t.failed);
  const needs = working || failed || tasks.some((t) => t.issues > 0);
  const [open, setOpen] = React.useState(needs);
  const touched = React.useRef(false);
  React.useEffect(() => {
    // Open while it works or something waits on the maker (Try again, Review); folded to its head once all is done.
    if (!touched.current) setOpen(needs);
  }, [needs]);
  const id = React.useId();
  if (!tasks.length) return null;
  const builtIn = builtInOf(r.job, r.run);
  const toggle = () => {
    touched.current = true;
    setOpen((v) => !v);
  };

  if (tasks.length === 1) {
    const t = tasks[0];
    const bar = !t.built && !t.failed && t.booked;
    return (
      <section aria-label={`Build of ${t.p.name}`} className={CARD}>
        <CardHead
          open={open}
          controls={id}
          onToggle={toggle}
          media={<Thumb src={t.image} alt={`Concept of ${t.p.name}`} name={t.p.name} />}
          title={t.p.name}
          sub={taskWords(t, builtIn)}
          subTone={t.failed ? "error" : undefined}
          mark={<TaskMark t={t} />}
        />
        {/* How far it is: a thin line under the head (owner 2026-12-08: "so thick in such a small place"), standing
            where the card's rule would be, so the rule itself fills up. */}
        {bar && <ProgressBar size="sm" value={t.progress} label={`Build of ${t.p.name}`} />}
        {open && (
          <div id={id}>
            {!bar && <Divider />}
            <PieceList rows={t.rows} productId={t.p.id} name={t.p.name} acts={acts} />
          </div>
        )}
        {t.built && <TaskActions t={t} acts={acts} />}
      </section>
    );
  }

  // Several products: a row per product, each opening its own pieces.
  const done = tasks.filter((t) => t.built).length;
  const progress = Math.round(tasks.reduce((s, t) => s + t.progress, 0) / tasks.length);
  const bar = working && tasks.every((t) => t.booked);
  return (
    <section aria-label="The build" className={CARD}>
      <CardHead
        open={open}
        controls={id}
        onToggle={toggle}
        media={<Thumb src={tasks[0].image} alt="" name={tasks[0].p.name} />}
        title={`${plural(tasks.length, "product")}`}
        sub={
          working
            ? `Building · ${done} of ${tasks.length} built`
            : failed
              ? `${listOf(tasks.filter((t) => t.failed).map((t) => t.p.name))} didn't finish`
              : (() => {
                  const issues = tasks.reduce((s, t) => s + t.issues, 0);
                  return [
                    `All built · ${plural(
                      tasks.reduce((s, t) => s + t.pieces, 0),
                      "piece",
                    )}`,
                    issues ? issuesWords(issues) : builtIn,
                  ]
                    .filter(Boolean)
                    .join(" · ");
                })()
        }
        subTone={failed ? "error" : undefined}
        mark={working ? tasks.every((t) => t.booked) ? <Percent value={progress} /> : <Spinner size={16} /> : null}
      />
      {bar && <ProgressBar size="sm" value={progress} label="The build" />}
      {open && (
        <ul id={id} role="list" className="flex flex-col">
          {tasks.map((t, i) => (
            <ProductTask key={t.p.id} t={t} builtIn={builtIn} acts={acts} ruled={i === 0 && bar} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** One product of several: its row opens its pieces. */
/** `ruled`: the line above it is already drawn (the build's thin progress line over the first row). */
function ProductTask({ t, builtIn, acts, ruled = false }: { t: Task; builtIn: string | null; acts: Acts; ruled?: boolean }) {
  const needs = (!t.built && !t.failed) || t.failed || t.issues > 0;
  const [open, setOpen] = React.useState(needs);
  const touched = React.useRef(false);
  React.useEffect(() => {
    if (!touched.current) setOpen(needs);
  }, [needs]);
  const id = React.useId();
  return (
    <li className="flex flex-col">
      {!ruled && <Divider />}
      <CardHead
        open={open}
        controls={id}
        onToggle={() => {
          touched.current = true;
          setOpen((v) => !v);
        }}
        media={<Thumb src={t.image} alt={`Concept of ${t.p.name}`} name={t.p.name} small />}
        title={t.p.name}
        sub={
          t.built ? [plural(t.pieces, "piece"), t.issues ? issuesWords(t.issues) : null].filter(Boolean).join(" · ") : taskWords(t, builtIn)
        }
        subTone={t.failed ? "error" : undefined}
        mark={<TaskMark t={t} />}
        compact
      />
      {open && (
        <div id={id} className="flex flex-col gap-1 pb-2 pl-[var(--spacing-16)]">
          <PieceList rows={t.rows} productId={t.p.id} name={t.p.name} acts={acts} inset />
          {t.built && <TaskActions t={t} acts={acts} bare />}
        </div>
      )}
    </li>
  );
}

/** A card's head: what it is and where it stands, and a DS icon button that opens or folds the list under it. */
function CardHead({
  open,
  controls,
  onToggle,
  media,
  title,
  sub,
  subTone,
  mark,
  compact,
}: {
  open: boolean;
  controls: string;
  onToggle: () => void;
  media: React.ReactNode;
  title: string;
  sub: string;
  subTone?: "error";
  mark: React.ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={cn("flex items-center", compact ? "gap-4 py-2 pl-4 pr-2" : "gap-4 py-4 pl-5 pr-4")}>
      {media}
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate text-sm font-semibold text-text-primary">{title}</span>
        <span className={cn("text-sm", subTone === "error" ? "text-text-error" : "text-text-tertiary")}>{sub}</span>
      </span>
      {mark}
      <IconButton
        size="sm"
        hierarchy="ghost"
        aria-expanded={open}
        aria-controls={controls}
        aria-label={open ? `Fold the pieces of ${title}` : `Show the pieces of ${title}`}
        icon={<Icon icon={open ? ArrowUp01Icon : ArrowDown01Icon} />}
        onClick={onToggle}
      />
    </div>
  );
}

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

/** The product's picture; before there is one, its DS Avatar with its initials. */
function Thumb({ src, alt, name, small }: { src?: string; alt: string; name: string; small?: boolean }) {
  if (!src) return <Avatar initials={initialsOf(name)} size={small ? "xs" : "sm"} />;
  // eslint-disable-next-line @next/next/no-img-element -- the concept picture, our own image route
  return <img src={src} alt={alt} className={cn(small ? "size-[24px]" : "size-[32px]", "shrink-0 rounded-lg object-cover")} />;
}

/** The build is stopped (D8): every mark of work in the conversation says so instead of spinning (the stop mark
 *  beside the share; the line under a change and each piece's badge say "Stopped" in words). */
const PausedContext = React.createContext(false);

function Percent({ value }: { value: number }) {
  const paused = React.useContext(PausedContext);
  return (
    <span className="flex items-center gap-3 text-sm tabular-nums text-text-secondary">
      {paused ? <Icon icon={StopIcon} size={16} className="text-[var(--color-icon-secondary)]" /> : <Spinner size={16} />}
      {`${value}%`}
    </span>
  );
}

/** A working build shows how far it is; before its pieces are booked (the picture is drawing) there is no share
 *  to say, so only that it works (review 2026-12-06: "0%" while drawing, "100%" with a spinner before the build). */
function TaskMark({ t }: { t: Task }) {
  if (t.built || t.failed) return null;
  return t.booked ? <Percent value={t.progress} /> : <Spinner size={16} />;
}

/** A built product's next step: look at it. What its checks noted is reviewed from its piece's row. */
function TaskActions({ t, acts, bare }: { t: Task; acts: Acts; bare?: boolean }) {
  const has3d = t.rows.some((x) => x.key === "3d");
  const goes: TabKey = has3d ? "3d" : "concept";
  // Already on the canvas beside it: a button that changes nothing isn't offered (owner 2026-12-09, "Yes, fix them").
  // On a phone the canvas is the other tab, so it stays the way there.
  if (acts.inView?.productId === t.p.id && acts.inView.tab === goes) return null;
  return (
    <>
      {!bare && <Divider />}
      <div className={cn("flex flex-wrap items-center gap-4", bare ? "px-4 pb-2" : "px-5 py-4")}>
        <Button size="sm" hierarchy="secondary" onClick={() => acts.onOpen(t.p.id, goes)}>
          {has3d ? "Open the 3D Module" : "Open the concept"}
        </Button>
      </div>
    </>
  );
}

/** The pieces as a list: a ready piece opens its tab; any other says where it stands in a DS Badge,
 *  with what can be done about it (Review, Try again — no price tag on it, owner 2026-12-08). Only what isn't ready is
 *  marked. */
function PieceList({
  rows,
  productId,
  name,
  acts,
  inset,
}: {
  rows: PieceRow[];
  productId: string;
  name: string;
  acts: Acts;
  inset?: boolean;
}) {
  return (
    <ul aria-label={`Pieces of ${name}`} className={cn("flex flex-col", inset ? "px-4 pb-1" : "px-5 py-1")}>
      {rows.map((row) => (
        <li key={row.key} className="flex min-h-[28px] items-center gap-4 [@media(pointer:coarse)]:min-h-[32px]">
          <span className={cn("min-w-0 flex-1 text-sm leading-sm", finished(row.state) ? "text-text-primary" : "text-text-secondary")}>
            {row.label}
            <span className="sr-only">{`, ${row.state === "review" ? issuesWords(row.issues ?? 1) : STATE_WORDS[row.state]}`}</span>
          </span>
          <PieceEnd row={row} productId={productId} acts={acts} />
        </li>
      ))}
    </ul>
  );
}

/** A piece row's controls at 24 px, so the list reads as one tight list (owner 2026-12-08: the rows under a product had
 *  too much room between them); a touch screen keeps the DS small size. */
const ROW_ICON = "size-[24px] [@media(pointer:coarse)]:size-[32px]";
const ROW_BUTTON = "h-[24px] px-2 [@media(pointer:coarse)]:h-[32px]";

const STATE_WORDS: Record<PieceState, string> = {
  ready: "ready",
  review: "1 issue",
  building: "building",
  waiting: "waiting",
  failed: "didn't finish",
};

/** The end of a piece's row: its state in a DS Badge, and what can be done with it now. */
function PieceEnd({ row, productId, acts }: { row: PieceRow; productId: string; acts: Acts }) {
  const paused = React.useContext(PausedContext);
  if (row.state === "ready") {
    return (
      <IconButton
        size="sm"
        hierarchy="ghost"
        className={ROW_ICON}
        aria-label={`View the ${pieceWord(row.key)}`}
        title={`View the ${pieceWord(row.key)}`}
        icon={<Icon icon={ArrowRight01Icon} />}
        onClick={() => acts.onOpen(productId, row.tab)}
      />
    );
  }
  if (row.state === "review") {
    return (
      <span className="flex shrink-0 items-center gap-3">
        <Badge tone="warning" icon={<Icon icon={AlertCircleIcon} size={12} />}>
          {issuesWords(row.issues ?? 1)}
        </Badge>
        <Button
          size="sm"
          hierarchy="ghost"
          className={ROW_BUTTON}
          aria-label={`Review the ${pieceWord(row.key)}`}
          onClick={() => acts.onReview({ productId, piece: row.key === "pcb" || row.key === "assembly" ? row.key : undefined })}
        >
          Review
        </Button>
      </span>
    );
  }
  if (row.state === "failed") {
    return (
      <span className="flex shrink-0 items-center gap-3">
        <Badge tone="error">Didn&apos;t finish</Badge>
        {row.retry && (
          <Button size="sm" hierarchy="ghost" className={ROW_BUTTON} onClick={row.retry}>
            Try again
          </Button>
        )}
      </span>
    );
  }
  if (row.state === "building" && paused && row.key !== "concept") return <Badge tone="neutral">{`Stopped · ${row.progress}%`}</Badge>;
  if (row.state === "building") return <Badge tone="brand">{row.key === "concept" ? "Drawing" : `Building · ${row.progress}%`}</Badge>;
  return <Badge tone="neutral">Waiting</Badge>;
}

// ───────────────────── a change: priced → redoing → its version (#16) ─────────────────────

function ChangeBlock({ c, r, acts }: { c: RunChange; r: Run; acts: Acts }) {
  if (c.status === "thinking") return <ThinkingChange c={c} />;
  if (c.status === "proposed") return <ProposedChange c={c} r={r} />;
  if (c.status === "cancelled" && c.stopped) {
    return (
      <p className="flex items-center gap-4 text-md leading-md text-text-tertiary">
        <Icon icon={Cancel01Icon} size={16} />
        Stopped. Nothing was charged.
      </p>
    );
  }
  if (c.status === "cancelled" && !c.failed) {
    return (
      <p className="flex items-center gap-4 text-md leading-md text-text-tertiary">
        <Icon icon={Cancel01Icon} size={16} />
        Change cancelled. Nothing was charged.
      </p>
    );
  }
  if (c.status === "cancelled") {
    // Its new look didn't draw: the DS Banner's error, with the credits back.
    return (
      <Banner tone="error" title={c.summary}>
        The new look didn&apos;t draw, so nothing else was redone. Its credits are back. Ask again to try once more.
      </Banner>
    );
  }
  const version = (r.run?.versions ?? []).find((v) => v.productId === c.productId && v.label === c.summary && v.at >= c.at);
  if (c.status === "done" && version) return <VersionCard c={c} v={version} r={r} acts={acts} />;
  return <RunningChange c={c} r={r} acts={acts} />;
}

/** A clock for a change being worked out: a few ticks a second, only while it is. */
function useTick(active: boolean): number {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [active]);
  return now;
}

/** Where a change being worked out stands: the steps through so far, and the one at work. */
function stepsAt(steps: ThinkStep[], start: number, now: number): { done: number } {
  let t = start;
  let done = 0;
  for (const s of steps) {
    t += s.ms;
    if (now >= t) done += 1;
    else break;
  }
  return { done };
}

/** The steps, as AI tools show their work: a tick and what was found for each one through, a spinner on the one
 *  at work; the ones still to come aren't shown yet. */
function ThinkSteps({ steps, done, live }: { steps: ThinkStep[]; done: number; live: boolean }) {
  const shown = live ? steps.slice(0, Math.min(steps.length, done + 1)) : steps;
  return (
    <ol className="flex flex-col gap-4 border-l border-solid border-border pl-6">
      {shown.map((s, i) => {
        const working = live && i === done;
        return (
          <li key={s.text} className="flex items-start gap-4">
            <span aria-hidden className="inline-flex size-[16px] shrink-0 items-center justify-center pt-[var(--spacing-1)]">
              {working ? <Spinner size={16} /> : <Icon icon={Tick02Icon} size={14} className="text-[var(--color-icon-secondary)]" />}
            </span>
            <span className="flex min-w-0 flex-col gap-1">
              <span className={cn("text-sm leading-sm", working ? "text-text-primary" : "text-text-secondary")}>{s.text}</span>
              {!working && <span className="text-sm leading-sm text-text-tertiary">{s.detail}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** IDEEZA AI working a change out (owner 2026-12-06: "it should feel real — it thinks, checks the part or the
 *  3D model, then tells me what it costs"): its steps appear one by one, each with what it found. The chat
 *  box's Send turns to Stop meanwhile. */
function ThinkingChange({ c }: { c: RunChange }) {
  const steps = c.thinking ?? [];
  const now = useTick(true);
  const { done } = stepsAt(steps, c.at, now);
  return (
    <section aria-label={`Working out the change to ${c.productName}`} className="flex flex-col gap-4">
      <p role="status" className="flex items-center gap-4 text-sm font-semibold text-text-secondary">
        <Spinner size={16} />
        Thinking
      </p>
      <ThinkSteps steps={steps} done={done} live />
    </section>
  );
}

/** IDEEZA AI thinking about the answers of a round (owner 2026-12-08: "it takes the answers, thinks, and asks again
 *  if it needs to"): its own turn at the end of the conversation, the steps appearing one by one; the last stays at
 *  work until it knows what is still open. */
function ThinkingAnswers({ thinking }: { thinking: { at: number; steps: ThinkStep[] } }) {
  const now = useTick(true);
  const { done } = stepsAt(thinking.steps, thinking.at, now);
  return (
    <li className="flex flex-col gap-4">
      <AiHead at={thinking.at} />
      <section aria-label="Thinking about your answers" className="flex flex-col gap-4">
        <p role="status" className="flex items-center gap-4 text-sm font-semibold text-text-secondary">
          <Spinner size={16} />
          Thinking about your answers
        </p>
        <ThinkSteps steps={thinking.steps} done={Math.min(done, thinking.steps.length - 1)} live />
      </section>
    </li>
  );
}

/** "Thought for 5 s": how it was worked out, folded once it was, as AI chats keep their thinking. */
function ThoughtFor({ id, steps }: { id: string; steps: ThinkStep[] }) {
  const [open, setOpen] = React.useState(false);
  if (!steps.length) return null;
  const secs = Math.max(1, Math.round(steps.reduce((s, x) => s + x.ms, 0) / 1000));
  return (
    <div className="flex flex-col gap-4">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-2 self-start rounded-md text-sm text-text-tertiary outline-none transition-colors duration-fast hover:text-text-secondary focus-visible:ring-2 focus-visible:ring-border-focus"
      >
        {`Thought for ${secs} s`}
        <Icon icon={open ? ArrowUp01Icon : ArrowDown01Icon} size={14} />
      </button>
      {open && (
        <div id={id}>
          <ThinkSteps steps={steps} done={steps.length} live={false} />
        </div>
      )}
    </div>
  );
}

/** Words that arrive as they are written when they are new, whole when read later. */
function useReveal(text: string, fresh: boolean): { shown: string; done: boolean } {
  const words = React.useMemo(() => text.split(" "), [text]);
  const [n, setN] = React.useState(() => (fresh ? 0 : words.length));
  React.useEffect(() => {
    if (n >= words.length) return;
    const id = window.setTimeout(() => setN((k) => Math.min(words.length, k + 2)), 45);
    return () => window.clearTimeout(id);
  }, [n, words.length]);
  return { shown: words.slice(0, n).join(" "), done: n >= words.length };
}

/** The change worked out: how (folded), what IDEEZA AI will do in its own words, then the card — what it redoes
 *  and keeps, priced before it runs. */
function ProposedChange({ c, r }: { c: RunChange; r: Run }) {
  const [fresh] = React.useState(() => !!c.thoughtAt && Date.now() - c.thoughtAt < 3000);
  const { shown, done } = useReveal(planWordsOf(c), fresh);
  return (
    <div className="flex flex-col gap-4">
      <ThoughtFor id={`thought-${c.id}`} steps={c.thinking ?? []} />
      <p className="text-md leading-md text-text-primary">
        {shown}
        <span className="sr-only">{done ? "" : " (writing)"}</span>
      </p>
      {done && <ChangeCard c={c} r={r} />}
    </div>
  );
}

/** The change card: what it redoes and keeps, priced before it runs. */
function ChangeCard({ c, r }: { c: RunChange; r: Run }) {
  return (
    <section aria-label={`Change to ${c.productName}`} className={cn(CARD, "gap-4 px-5 py-4")}>
      <span className="flex min-w-0 flex-col gap-1">
        <span className="text-sm text-text-tertiary">Change · {c.productName}</span>
        <span className="text-sm font-semibold text-text-primary">{c.summary}</span>
      </span>
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
        <dt className="text-text-tertiary">Redoes</dt>
        <dd className="text-text-primary">
          {c.drawing ? `A new drawing${c.redoes.length ? `, then the ${names(c.redoes)}` : ""}` : names(c.redoes) || "Nothing"}
        </dd>
        {c.keeps.length > 0 && (
          <>
            <dt className="text-text-tertiary">Keeps</dt>
            <dd className="text-text-primary">{names(c.keeps)}</dd>
          </>
        )}
      </dl>
      <div className="flex flex-wrap items-center gap-4">
        {/* Secondary: once built the page's one primary is Save / Publish (owner 2026-12-09: four brand fills at once). */}
        <Button size="sm" hierarchy="secondary" onClick={() => r.confirmChange(c.id)}>
          Make the change
          <CreditBadge credits={c.credits} />
        </Button>
        <Button size="sm" hierarchy="ghost" onClick={() => r.cancelChange(c.id)}>
          Cancel
        </Button>
      </div>
    </section>
  );
}

/** A change at work: its new look drawn first, then the pieces it redoes, with a bar. */
function RunningChange({ c, r, acts }: { c: RunChange; r: Run; acts: Acts }) {
  const p = r.products.find((x) => x.id === c.productId);
  const rows: PieceRow[] = [];
  if (c.drawing || c.summary.startsWith("New look")) {
    rows.push({ key: "concept", label: "New look", state: c.phase === "drawing" ? "building" : "ready", progress: 0, tab: "concept" });
  }
  for (const k of STEP_ORDER) {
    if (k === "concept" || !c.redoes.includes(k)) continue;
    const item = p?.booked?.items.find((i) => i.kind === k && i.status !== "skipped");
    if (!item) continue;
    const fresh = (item.startedAt ?? 0) >= c.at - 1000 || c.phase === "drawing";
    const state: PieceState =
      c.phase === "drawing"
        ? "waiting"
        : item.status === "ready" && fresh
          ? "ready"
          : item.status === "failed"
            ? "failed"
            : item.status === "building"
              ? "building"
              : "waiting";
    rows.push({ key: k, label: PIECE_NAME[k], state, progress: Math.round(item.progress), tab: k as TabKey });
  }
  const progress = rows.length
    ? Math.round(rows.reduce((s, x) => s + (finished(x.state) ? 100 : x.state === "building" ? x.progress : 0), 0) / rows.length)
    : 0;
  const paused = React.useContext(PausedContext);
  const now =
    c.phase === "drawing"
      ? `Drawing the new look of ${c.productName}`
      : paused
        ? `Stopped while redoing the ${names(c.redoes)}`
        : `Redoing the ${names(c.redoes)}`;
  return (
    <section aria-label={`Change to ${c.productName}`} className={CARD}>
      <div className="flex items-center gap-4 px-5 py-4">
        <Thumb src={p?.imageUrl} alt={`Concept of ${c.productName}`} name={c.productName} />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="truncate text-sm font-semibold text-text-primary">{c.summary}</span>
          <span className="text-sm text-text-tertiary">{now}</span>
        </span>
        <Percent value={progress} />
      </div>
      <ProgressBar size="sm" value={progress} label={`Change to ${c.productName}`} />
      <PieceList rows={rows} productId={c.productId} name={c.productName} acts={acts} />
    </section>
  );
}

/** What a change made: a new version, with what it redid and kept, to look at or go back from. */
function VersionCard({ c, v, r, acts }: { c: RunChange; v: RunVersion; r: Run; acts: Acts }) {
  const current = r.run?.current[c.productId] === v.n;
  const first = (c.redoes[0] ?? "3d") as TabKey;
  return (
    <section aria-label={`Version ${v.n} of ${c.productName}`} className={CARD}>
      <div className="flex items-start gap-4 px-5 py-4">
        <Thumb src={v.conceptImageUrl} alt={`Version ${v.n} of ${c.productName}`} name={c.productName} />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-semibold text-text-primary">{`Version ${v.n}`}</span>
            {current && <Badge tone="brand">Current</Badge>}
          </span>
          <span className="text-sm text-text-primary">{c.summary}</span>
          <span className="text-sm text-text-tertiary">
            {`Redid the ${names(c.redoes)}`}
            {c.keeps.length ? ` · kept the ${names(c.keeps)}` : ""}
          </span>
        </span>
      </div>
      <Divider />
      <div className="flex flex-wrap items-center gap-4 px-5 py-4">
        <Button size="sm" hierarchy="secondary" onClick={() => acts.onOpen(c.productId, first)}>
          {`View the ${pieceWord(first === "concept" ? "concept" : (first as BuildItemKind))}`}
        </Button>
        {!current && (
          <Button size="sm" hierarchy="ghost" iconLeading={<Icon icon={UndoIcon} size={16} />} onClick={() => r.restore(v)}>
            Restore
            <CreditBadge credits={0} />
          </Button>
        )}
      </div>
    </section>
  );
}

// ─────────────────────────── what to try next ───────────────────────────

/** Changes the maker can ask for, as AI chats offer a next question — DS Tags (A18), each opening a priced card.
 *  Only ones that fit what was done (review 2026-12-06): never one already asked, and no power change once its
 *  power was answered or changed. The first three left. */
const TRY: { text: string; power?: boolean }[] = [
  { text: "Make it smaller" },
  { text: "Change the colour to matte black" },
  { text: "Use a bigger battery", power: true },
  { text: "Add a status LED" },
  { text: "Make the case rounder" },
];

export function suggestionsOf(r: Run): string[] {
  const asked = new Set((r.run?.changes ?? []).map((c) => c.ask.trim().toLowerCase()));
  const powerSettled =
    (r.run?.questions ?? []).some((q) => q.status !== "open") || (r.run?.changes ?? []).some((c) => c.summary.startsWith("Power"));
  const electronic = r.products.some((p) => p.booked?.spec?.kind === "electronic");
  return TRY.filter((t) => !asked.has(t.text.toLowerCase()) && !(t.power && (powerSettled || !electronic)))
    .slice(0, 3)
    .map((t) => t.text);
}

function Suggestions({ r, acts }: { r: Run; acts: Acts }) {
  const suggest = acts.onSuggest;
  const tries = suggestionsOf(r);
  if (!r.job || r.balance < 1 || !suggest || tries.length === 0) return null;
  return (
    <li className="flex flex-col gap-4">
      <p className="text-sm text-text-tertiary">Try asking</p>
      <div className="flex flex-wrap gap-3">
        {tries.map((t) => (
          <Tag key={t} size="md" onClick={() => suggest(t)}>
            {t}
          </Tag>
        ))}
      </div>
    </li>
  );
}

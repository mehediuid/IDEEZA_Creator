"use client";

// The run screen is the conversation (owner 2026-12-09: "I start the conversation at the top with all my data, then the
// work starts — and its preview shows at the top? What kind of UX is that?"). Everything reads top to bottom in time, as
// every chat app does: your idea, the questions and your answers, the plan, then the work itself where it started —
// the picture drawing in its frame, the five pieces under it — then what came after (a question, a change and its new
// version). The newest is always the last thing, right above the chat box, and the screen opens there.
//
// The results are pictures (owner 2026-12-10, direction B): one full grid of the six pieces is on the screen at a time,
// what you have now, at the newest point where work ended in a version (the build, a change's new version, a restore).
// An older version folds to one row in its place in time (Restore · View); a change at work is a small card of only the
// pieces it redoes while the version you have stays whole above it (D4); its new version's grid marks what it redid
// "Updated" (D5). A new look that didn't come out never takes a version away (audit H1). A change is thought out,
// priced and said yes to here. One type set: 14 for everything read, 12 for heads, times and notes.

import * as React from "react";
import { ArrowDown01Icon, Cancel01Icon, CubeIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, Spinner, Tag } from "@/components/ideeza";
import { Words, suggestionsOf, turnsOf } from "@/components/ai-workspace/turns";
import type { Run } from "@/components/ai-workspace/use-run";
import { PIECE_NAME, PIECE_ORDER } from "@/lib/ai-run/status";
import { briefRowsOf, liveRoundsOf, roundsOf } from "@/lib/create/questions";
import type { RunChange, ThinkStep } from "@/lib/ai-run/store";
import type { BuildItemKind } from "@/lib/create/history";
import { cn } from "@/lib/utils";
import { T } from "../../type";
import { HIT, useWhiteButton } from "./buttons";
import { CreditBadge } from "@/components/credits/credit-badge";
import { WorkFrame, firstFrameOf } from "./run-view";
import { ChangeProgress, FoldedVersion, PieceGrid, ProductSwitch, pieceCountOf, versionOf, versionOfChange } from "./piece-grid";
import { partWordsOf, type ViewerPiece } from "./viewer";
import { creditsWords, listWords, phoneWords, runningChange, waitingOf } from "./words";

const clock = (at: number) => new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const inOrder = (ks: BuildItemKind[]) => [...ks].sort((a, b) => PIECE_ORDER.indexOf(a) - PIECE_ORDER.indexOf(b));
/** "Schematic, PCB and BOM": the pieces a change redoes or keeps, in the tabs' order (Assembly is a step, not a piece). */
const piecesWords = (ks: BuildItemKind[]) => listWords(inOrder(ks.filter((k) => k !== "assembly")).map((k) => PIECE_NAME[k]));

type Turn = ReturnType<typeof turnsOf>[number];
type AiTurn = Extract<Turn, { kind: "ai" }>;
type Block = AiTurn["blocks"][number];

/** What each question before Start got: its name, the answer, and whether it was IDEEZA AI's pick ("Choose the rest for
 *  me"). */
function choseRowsOf(r: Run): { header: string; value: string; mine: boolean }[] {
  const setup = r.chat?.turns.find((x) => x.role === "setup");
  const brief = setup && setup.role === "setup" ? setup.brief : null;
  const rec = r.run?.brief;
  if (!brief || !rec?.answers) return [];
  const answers = rec.answers;
  return briefRowsOf(brief, liveRoundsOf(roundsOf(brief, rec.rounds), answers), answers)
    .filter((x) => x.source === "you")
    .map((x) => ({ header: x.header, value: x.value, mine: !!x.questionId && answers[x.questionId]?.by === "mine" }));
}

/** "Power: Wall outlet · Size: Compact" — the answers before Start, in a line (the plan's sheet reads it too). */
export function choseWordsOf(r: Run): string {
  return choseRowsOf(r)
    .map((x) => `${x.header}: ${x.value}`)
    .join(" · ");
}

/** The change being worked out or waiting for a yes, the newest first. */
export function activeChangeOf(r: Run): RunChange | null {
  const cs = r.run?.changes ?? [];
  for (let i = cs.length - 1; i >= 0; i--) if (cs[i].status === "thinking" || cs[i].status === "proposed") return cs[i];
  return null;
}

export const CHANGE_CARD_ID = "run-change-card";
/** The newest work card (the top bar's thumbnail scrolls back to it once it is out of view). */
export const LATEST_WORK_ID = "run-work-latest";

/** A change that made a version. */
const madeVersion = (r: Run, c: RunChange) => c.status === "done" && !c.failed && versionOfChange(r, c) !== null;
/** "Restored version 1 of VoxLamp. Free.": a restore brings that version back as what you have now. */
const RESTORED = /^Restored version (\d+) of (.+)\. Free\.$/;

/** Where the one full grid sits (owner 2026-12-10, "after a change"): at the newest point where work ended in a
 *  version — the build, a change that made a version, or a restore. Everything older folds to a row; a change still
 *  at work is a small card under the grid (D4). */
export function latestWorkKeyOf(r: Run): string {
  for (const t of [...turnsOf(r)].reverse()) {
    if (t.kind !== "ai") continue;
    for (const b of [...t.blocks].reverse()) {
      if (b.kind === "change" && madeVersion(r, b.change)) return b.change.id;
      if (b.kind === "decision" && RESTORED.test(b.text)) return b.id;
      if (b.kind === "build") return "build";
    }
  }
  return "build";
}

/** The engine's line at Start, and the phone's: you can put the phone away (while it works; once built, just when). */
const STARTED_WEB = "Starting with what you chose.";
const STARTED = "Started. You can leave: I'll send a notice when I need you or when it's ready.";

/** What IDEEZA AI asked you to do before Start, left out once you did it (audit H5: "press Start" read on after Start). */
const DONE_ASKS = [
  /\s*Each has my pick, so you can just (tap|press) (Next|Enter)\./,
  /\s*Nothing is charged until you press Start\./,
  /\s*Press Start when you(?:'|’)re ready\./,
  /\s*Untick what you don(?:'|’)t need, then press Start\./,
];
const KEPT_PART = /^Kept .+ for .+\. Ordering the board can go ahead\.$/;
const CHECK_PASSED = /: the design check passed/i;

export function Conversation({
  r,
  focus,
  onFocus,
  now,
  onPiece,
  onBuy,
  onVersions,
  onIdea,
}: {
  r: Run;
  /** The product in view (several products): its chips sit on the build's card. */
  focus: string;
  onFocus: (id: string) => void;
  now: number;
  onPiece: (piece: ViewerPiece) => void;
  onBuy: (need: number) => void;
  /** A done change's "Restore Version n": the Versions sheet. */
  onVersions: () => void;
  /** A "Try asking" idea: put in the chat box. */
  onIdea: (words: string) => void;
}) {
  const [tick, setTick] = React.useState(() => Date.now());
  const active = activeChangeOf(r);
  React.useEffect(() => {
    if (active?.status !== "thinking") return;
    const t = window.setInterval(() => setTick(Date.now()), 300);
    return () => window.clearInterval(t);
  }, [active?.status]);

  const items = arrange(r, turnsOf(r));
  const latest = latestWorkKeyOf(r);
  const started = r.stage !== "choosing" && r.stage !== "reading";
  const done = r.stage === "done";
  // Ideas only while nothing runs (a change being made, its new look drawing) and nothing waits for the person (a
  // question or an issue comes first).
  const ideas = done && !active && !runningChange(r) && !r.working && !waitingOf(r).needs.length ? suggestionsOf(r).slice(0, 3) : [];
  const work = { r, focus, onFocus, now, onPiece };

  return (
    <section aria-labelledby="run-conversation" className="flex flex-col gap-8">
      <h2 id="run-conversation" className="sr-only">
        Conversation
      </h2>
      <div role="log" aria-label="IDEEZA AI and you" className="flex flex-col gap-8">
        {items.map((t) => {
          if (t.kind === "answers") return <AnswersTurn key={t.id} rows={t.rows} />;
          if (t.kind === "you") return <YouTurn key={t.id} t={t} />;
          // The change being worked out is drawn as its card below; a turn left with nothing to say isn't drawn.
          const blocks = t.blocks.filter((b) => !(b.kind === "change" && b.change.id === active?.id));
          const lines = blocks.map((b) => (
            <BlockLine key={b.id} b={b} r={r} started={started} latest={latest} work={work} onVersions={onVersions} />
          ));
          if (!t.picks && !blocks.length) return null;
          return (
            <AiHead key={t.id} at={t.at}>
              {t.picks && <p className={cn(T.body, "text-text-primary")}>I picked the rest: {t.picks}.</p>}
              {lines}
            </AiHead>
          );
        })}
        {active && (
          <ChangeCard
            r={r}
            change={active}
            now={tick}
            onBuy={onBuy}
            onCancel={() => r.cancelChange(active.id)}
            onConfirm={() => r.confirmChange(active.id)}
          />
        )}
      </div>
      {ideas.length > 0 && (
        <div className="flex flex-col gap-3">
          <p className={T.meta}>Try asking:</p>
          <div className="flex flex-wrap gap-3">
            {ideas.map((s) => (
              <Tag key={s} size="md" onClick={() => onIdea(s)}>
                {s}
              </Tag>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

type WorkProps = { r: Run; focus: string; onFocus: (id: string) => void; now: number; onPiece: (piece: ViewerPiece) => void };

function AiHead({ at, children }: { at: number; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <p className={T.meta}>
        <span className="text-text-primary">IDEEZA AI</span> · {clock(at)}
      </p>
      {children}
    </div>
  );
}

// ─────────────────────────── your answers ───────────────────────────

/** Your answers as one bubble: a line each, what it answered then your answer (owner 2026-12-09: a bubble each with its
 *  question over it was "weird, wastes space"). The same for an answer later on (audit H2). */
type AnswersTurn = { kind: "answers"; id: string; rows: { label: string; value: string }[] };
type Item = AnswersTurn | Extract<Turn, { kind: "you" }> | (AiTurn & { picks?: string });

/** "Power: Use Wall adapter (12 V · 2 A) for VoxLamp?" → "Power". */
const topicOf = (label: string) => label.split(/: | · /)[0].trim();

function arrange(r: Run, turns: Turn[]): Item[] {
  const chosen = new Map(choseRowsOf(r).map((x) => [x.header, x] as const));
  const atOf = new Map((r.run?.messages ?? []).map((m) => [m.id, m.at] as const));
  const out: Item[] = [];
  let picks: string[] = [];
  let picksAt = 0;
  for (const t of turns) {
    const last = out[out.length - 1];
    if (t.kind === "ai") {
      out.push(picks.length ? { ...t, picks: picks.join(" · ") } : t);
      picks = [];
      continue;
    }
    if (!t.reply || t.part || t.piece) {
      out.push(t);
      continue;
    }
    // "Choose the rest for me" answered several questions at once: your words, then IDEEZA AI says what it picked
    // (its picks in your bubble read as you speaking, audit M13).
    const several = t.reply.label.split(", ").filter((h) => chosen.has(h));
    if (several.length > 1) {
      out.push({ kind: "you", id: t.id, text: t.text });
      picks = several.map((h) => chosen.get(h)!.value);
      picksAt = atOf.get(t.id) ?? 0;
      continue;
    }
    const row = { label: topicOf(t.reply.label), value: t.reply.kind === "question" ? t.text.replace(/^Use /, "") : t.text };
    if (last?.kind === "answers") last.rows.push(row);
    else out.push({ kind: "answers", id: t.id, rows: [row] });
  }
  if (picks.length) out.push({ kind: "ai", id: "picks", at: picksAt, blocks: [], picks: picks.join(" · ") });
  return out;
}

function AnswersTurn({ rows }: { rows: AnswersTurn["rows"] }) {
  return (
    <div className="flex justify-end">
      <dl aria-label="Your answers" className="grid max-w-[85%] grid-cols-[max-content_minmax(0,1fr)] items-baseline gap-x-4 gap-y-1 rounded-2xl bg-bg-subtle px-6 py-4">
        {rows.map((x, i) => (
          <React.Fragment key={`${x.label}-${i}`}>
            <dt className={cn(T.meta, "whitespace-nowrap text-text-tertiary")}>{x.label}</dt>
            <dd className={cn(T.body, "text-text-primary")}>{x.value}</dd>
          </React.Fragment>
        ))}
      </dl>
    </div>
  );
}

function YouTurn({ t }: { t: Extract<Turn, { kind: "you" }> }) {
  return (
    <div className="flex justify-end">
      <div className="flex max-w-[85%] flex-col items-end gap-2 rounded-2xl bg-bg-subtle px-6 py-4">
        {t.part && <PartChip label={partWordsOf(t.part).label} />}
        {!t.part && t.piece && t.piece !== "files" && (
          <PartChip label={t.piece === "concept" ? "Concept" : PIECE_NAME[t.piece as BuildItemKind]} />
        )}
        <p className={cn(T.body, "text-text-primary")}>{t.text}</p>
      </div>
    </div>
  );
}

/** What a message is about, as a tag: "Enclosure lid" (a part from the 3D Module) or "PCB" (a piece). With `onRemove`
 *  it sits inside the chat box with its ✕ (judge S25); without, inside your sent words. */
export function PartChip({ label, onRemove }: { label: string; onRemove?: () => void }) {
  return (
    <span
      className={cn(
        T.meta,
        "inline-flex min-h-[28px] max-w-full items-center gap-2 rounded-full border-[length:var(--border-width-1)] border-solid border-border bg-bg-surface pl-3 text-text-primary",
        onRemove ? "pr-1" : "pr-4",
      )}
    >
      <Icon icon={CubeIcon} size={14} className="shrink-0 text-[color:var(--color-icon-default)]" />
      <span className="min-w-0 truncate">{label}</span>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Take ${label} out of the message`}
          className="-my-4 inline-flex size-[44px] shrink-0 items-center justify-center rounded-full text-[color:var(--color-icon-default)] outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
        >
          <Icon icon={Cancel01Icon} size={14} />
        </button>
      )}
    </span>
  );
}

// ─────────────────────────── IDEEZA AI's lines ───────────────────────────

function BlockLine({
  b,
  r,
  started,
  latest,
  work,
  onVersions,
}: {
  b: Block;
  r: Run;
  started: boolean;
  latest: string;
  work: WorkProps;
  onVersions: () => void;
}) {
  const say = (text: string) => (
    <p className={cn(T.body, "text-text-primary")}>
      <Words text={text} />
    </p>
  );
  switch (b.kind) {
    case "build":
      return latest === "build" ? <CurrentWork {...work} /> : <BuildFolded r={r} onVersions={onVersions} />;
    case "change": {
      const c = b.change;
      return (
        <>
          <p className={cn(T.body, "text-text-primary")}>{changeWordsOf(r, c)}</p>
          {c.status === "running" && <ChangeProgress r={r} change={c} now={work.now} onPiece={work.onPiece} />}
          {c.failed && c.drawing && (
            <div>
              <Button hierarchy="secondary" size="sm" className={HIT} onClick={() => r.talk(c.ask, { productId: c.productId })}>
                Ask again
              </Button>
            </div>
          )}
          {madeVersion(r, c) &&
            (latest === c.id ? <CurrentWork {...work} updatedBy={c} /> : <ChangeFolded r={r} change={c} onVersions={onVersions} />)}
        </>
      );
    }
    case "stopped":
      return say("You stopped the build. Nothing more runs or is charged.");
    case "done":
      return say(doneWordsOf(r));
    case "decision": {
      const restored = RESTORED.exec(b.text);
      if (restored)
        return (
          <>
            {say(`Restored Version ${restored[1]}. No credits were used.`)}
            {latest === b.id && <CurrentWork {...work} />}
          </>
        );
      return say(decisionWordsOf(r, b));
    }
    case "thought": {
      const text = started ? pastAsks(b.text) : b.text;
      return (
        <div className="flex flex-col gap-1">
          <ThoughtSteps steps={b.steps} />
          {text && say(phoneWords(text))}
        </div>
      );
    }
    case "steps":
      return <p className={T.meta}>{b.text}</p>;
    default: {
      if (CHECK_PASSED.test(b.text) && !r.openIssues.length) return null; // "every piece passed its check" says it
      // Start is said once, here, in its place in time (owner 2026-12-09: the Start toast "is so bad").
      const text = b.text === STARTED_WEB ? (r.stage === "done" ? "Started." : STARTED) : started ? pastAsks(b.text) : b.text;
      return text ? say(phoneWords(text)) : null;
    }
  }
}

function pastAsks(text: string): string {
  return DONE_ASKS.reduce((s, re) => s.replace(re, ""), text).trim();
}

/** A question as it was asked, never rewritten once answered (audit H2: the answer showed above your own). */
function decisionWordsOf(r: Run, b: Extract<Block, { kind: "decision" }>): string {
  const m = r.run?.messages.find((x) => x.id === b.id);
  const q = m?.kind === "question" ? r.run?.questions.find((x) => x.id === m.questionId) : undefined;
  if (q) {
    const of = r.products.length > 1 ? ` · ${q.productName}` : "";
    return `${q.topic}${of}: I need one answer from you.${q.status === "open" && r.working ? " Everything else carries on." : ""}`;
  }
  if (KEPT_PART.test(b.text)) return "Done. The PCB can be ordered.";
  return b.text;
}

function doneWordsOf(r: Run): string {
  const name = r.products.length > 1 ? "Everything" : (r.products[0]?.name ?? "It");
  const issues = r.openIssues.length;
  if (issues) return `${name} is built. ${issues === 1 ? "One thing waits" : `${issues} things wait`} for your review.`;
  return `${name} is ready. Every piece passed its check.`;
}

/** What a change did, in IDEEZA AI's words (never your own words said back, audit M4). */
function changeWordsOf(r: Run, c: RunChange): string {
  const redo = piecesWords(c.redoes) || "pieces it touches";
  if (c.status === "running") return c.phase === "drawing" ? `Drawing the new look. Then the ${redo}.` : `Redoing the ${redo}.`;
  if (c.status === "done") {
    const n = versionOfChange(r, c);
    return n ? `Version ${n} is ready.` : "Done.";
  }
  if (c.failed) {
    const n = Math.max(1, ...(r.run?.versions ?? []).filter((v) => v.productId === c.productId).map((v) => v.n));
    return `The new look didn't come out, so nothing else was redone. Version ${n} stays. Your credits are back.`;
  }
  if (c.stopped) return "You stopped it. Nothing was charged.";
  if (c.status === "cancelled") return "Cancelled. Nothing was charged.";
  return c.status === "proposed" ? "Waiting for your yes." : "Working it out.";
}

// ─────────────────────────── the work ───────────────────────────

/** The one full grid: what you have now (several products: the switcher, the product in view). A first picture that
 *  didn't come out, with nothing built yet, keeps its big frame and Try again: there is nothing else to show. */
function CurrentWork({ r, focus, onFocus, now, onPiece, updatedBy }: WorkProps & { updatedBy?: RunChange }) {
  const product = r.products.find((p) => p.id === focus) ?? r.products[0];
  if (!product) return null;
  const first = firstFrameOf(r, product);
  const updated =
    updatedBy && updatedBy.productId === product.id ? [...(updatedBy.drawing ? (["concept"] as const) : []), ...updatedBy.redoes.filter((k) => k !== "assembly")] : [];
  return (
    <div id={LATEST_WORK_ID} className="flex scroll-mt-[96px] flex-col gap-4 pt-1">
      <ProductSwitch r={r} focus={product.id} onFocus={onFocus} />
      {first.kind === "failed" ? (
        <WorkFrame state={first} name={product.name} now={now} onRetry={() => r.redraw(product.id)} />
      ) : (
        <PieceGrid r={r} product={product} now={now} onPiece={onPiece} updated={updated} />
      )}
    </div>
  );
}

/** The build's Version 1, once a later version is what you have: one row. */
function BuildFolded({ r, onVersions }: { r: Run; onVersions: () => void }) {
  const main = r.products[0];
  if (!main) return null;
  const v1 = versionOf(r, main.id, 1);
  if (r.products.length > 1)
    return (
      <FoldedVersion
        picture={v1?.conceptImageUrl || main.imageUrl || null}
        title={`Version 1 · ${r.products.length} products`}
        line={r.products.map((p) => p.name).join(", ")}
        onView={onVersions}
      />
    );
  return (
    <FoldedVersion
      picture={v1?.conceptImageUrl || main.imageUrl || null}
      title="Version 1"
      line={`${pieceCountOf(r, main.id)} pieces${v1 ? ` · ${clock(v1.at)}` : ""}`}
      onRestore={v1 && (r.run?.current[main.id] ?? 1) !== 1 ? () => r.restore(v1) : undefined}
      onView={onVersions}
    />
  );
}

/** A change's version, once a later one is what you have: one row. */
function ChangeFolded({ r, change: c, onVersions }: { r: Run; change: RunChange; onVersions: () => void }) {
  const product = r.products.find((p) => p.id === c.productId);
  const n = versionOfChange(r, c);
  if (!product || !n) return null;
  const v = versionOf(r, product.id, n);
  return (
    <FoldedVersion
      picture={v?.conceptImageUrl || product.imageUrl || null}
      title={`${r.products.length > 1 ? `${product.name} · ` : ""}Version ${n}`}
      line={`${pieceCountOf(r, product.id)} pieces${v ? ` · ${clock(v.at)}` : ""}`}
      onRestore={v && (r.run?.current[product.id] ?? 1) !== n ? () => r.restore(v) : undefined}
      onView={onVersions}
    />
  );
}

// ─────────────────────────── a change being worked out ───────────────────────────

/** What the change will do, in one sentence with the web's piece names (audit M3: lower-case names, said twice). */
function planOf(c: RunChange): string {
  const redo = piecesWords(c.redoes) || "pieces it touches";
  const part = c.target?.name ?? c.part?.replaces;
  const first = c.drawing
    ? `I'll draw a new look${part ? ` with the ${part} changed` : ""}, then redo the ${redo} from it.`
    : `I'll ${part ? `change the ${part}` : "make the change"} and redo the ${redo}.`;
  const keeps = c.keeps.filter((k) => k !== "assembly");
  const keep = keeps.length ? ` The ${piecesWords(keeps)} ${keeps.length === 1 ? "stays as it is" : "stay as they are"}.` : "";
  return first + keep;
}

/** A change, inline: its steps while IDEEZA AI works it out, then what it does, the price, and Make the change beside
 *  Cancel. The box's ■ stops it while it is worked out. */
function ChangeCard({
  r,
  change,
  now,
  onBuy,
  onCancel,
  onConfirm,
}: {
  r: Run;
  change: RunChange;
  now: number;
  onBuy: (need: number) => void;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const thinking = change.status === "thinking";
  const steps = change.thinking ?? [];
  let shown = steps.length;
  if (thinking) {
    let t = change.at;
    shown = 0;
    for (const s of steps) {
      if (now < t) break;
      shown++;
      t += s.ms;
    }
  }
  const short = r.creditsReady && r.balance < change.credits;
  const white = useWhiteButton();
  return (
    <div id={CHANGE_CARD_ID} className="flex scroll-mb-[160px] flex-col gap-6 rounded-xl border-[length:var(--border-width-1)] border-solid border-border bg-bg-surface px-8 py-7">
      <p className={T.meta}>
        <span className="text-text-primary">IDEEZA AI</span> · {thinking ? "Working out the change" : "The change"}
      </p>
      {thinking ? (
        <ol aria-label="How IDEEZA AI works it out" aria-live="polite" className="flex flex-col gap-3">
          {steps.slice(0, Math.max(1, shown)).map((s, n) => {
            const current = n === Math.max(1, shown) - 1;
            return (
              <li key={n} className="flex items-start gap-4">
                {current ? <Spinner size={16} /> : <span aria-hidden className="w-[16px] shrink-0" />}
                <span className="flex min-w-0 flex-col">
                  <span className={current ? cn(T.body, "text-text-primary") : T.meta}>{s.text}</span>
                  {current && s.detail && <span className={T.meta}>{s.detail}</span>}
                </span>
              </li>
            );
          })}
        </ol>
      ) : (
        <>
          <p className={cn(T.body, "text-text-primary")}>{planOf(change)}</p>
          {/* The price is said once, inside the button (owner 2026-12-10); a line only when credits are short. */}
          {short && <p className={T.meta}>{`This needs ${creditsWords(change.credits)}. You have ${r.balance}.`}</p>}
          <div className="flex items-center justify-end gap-4">
            <Button hierarchy="ghost" size="sm" className={HIT} onClick={onCancel}>
              Cancel
            </Button>
            {short ? (
              <Button hierarchy={white} size="sm" className={HIT} onClick={() => onBuy(change.credits)}>
                Buy credits
              </Button>
            ) : (
              <Button hierarchy={white} size="sm" className={HIT} onClick={onConfirm}>
                Make the change
                <CreditBadge credits={change.credits} />
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

/** "Thought about it · 3 steps" opens its steps (it named steps you couldn't see: a sweep after the owner's 2026-12-09
 *  "who will understand it's clickable?"). A chevron says it opens; the steps are quiet lines under it. */
function ThoughtSteps({ steps }: { steps: ThinkStep[] }) {
  const [open, setOpen] = React.useState(false);
  const id = React.useId();
  if (!steps.length) return <p className={T.meta}>Thought about it</p>;
  return (
    <div className="flex flex-col">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className={cn(T.meta, HIT, "inline-flex items-center gap-1 self-start outline-none focus-visible:underline")}
      >
        Thought about it · {steps.length === 1 ? "1 step" : `${steps.length} steps`}
        <Icon icon={ArrowDown01Icon} size={14} className={cn("text-[color:var(--color-icon-default)] transition-transform duration-fast", open && "rotate-180")} />
      </button>
      {open && (
        <ol id={id} className="mt-2 flex flex-col gap-2 border-l-[length:var(--border-width-1)] border-solid border-border-subtle pl-5">
          {steps.map((s, i) => (
            <li key={i} className="flex flex-col">
              <span className={cn(T.meta, "text-text-secondary")}>{s.text}</span>
              {s.detail && <span className={T.meta}>{s.detail}</span>}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

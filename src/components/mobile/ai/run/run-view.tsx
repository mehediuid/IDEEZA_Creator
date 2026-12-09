"use client";

// The run screen's parts that aren't the results (phone AI flow): the big picture frame of a first drawing (while it
// draws, or when it didn't come out before anything was built) and the strip over the chat box when something waits
// or credits are short. The results themselves — the grid of the pieces' pictures, the product switcher, older
// versions folded, a change at work — are piece-grid.tsx; the conversation that holds them is conversation.tsx.

import * as React from "react";
import Image from "next/image";
import { AlertCircleIcon, ArrowLeft01Icon, ArrowRight01Icon, HandIcon, Image01Icon, StopIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button } from "@/components/ideeza";
import { DotField } from "@/components/ai-workspace/reading-field";
import { DRAW_FAIL, DRAW_FAIL_ANY } from "@/components/ai-workspace/drawing-card";
import { AGENT_TABS } from "@/components/ai-workspace/piece-tabs";
import type { Need } from "@/components/ai-workspace/needs";
import type { Run } from "@/components/ai-workspace/use-run";
import type { WorkspaceProduct } from "@/components/ai-workspace/types";
import type { RunChange } from "@/lib/ai-run/store";
import type { BuildItemKind, ChatTurn } from "@/lib/create/history";
import { cn } from "@/lib/utils";
import { T } from "../../type";
import { HIT } from "./buttons";
import { runningLow } from "@/lib/create/credit-limits";
import { splitProblem } from "./words";

type Assistant = Extract<ChatTurn, { role: "assistant" }>;

/** The newest drawing of a product. */
export function drawingOf(r: Run, productId: string): Assistant | null {
  const turns = (r.chat?.turns ?? []).filter((t): t is Assistant => t.role === "assistant" && (t.companionOf ?? "primary") === productId);
  return turns[turns.length - 1] ?? null;
}

/** A piece's tip, the web's tab tooltip ("How the parts connect"). */
export function pieceTip(k: BuildItemKind | "concept"): string {
  if (k === "assembly") return "How it goes together";
  return AGENT_TABS.find((t) => t.key === k)?.tip ?? "";
}

// ─────────────────────────── the picture of the work ───────────────────────────

/** "42 s", "1 min 12 s". */
export function waitWords(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`;
}

export type FrameState =
  | { kind: "drawing"; label: string; since: number }
  | { kind: "failed"; reason: string }
  | { kind: "picture"; url: string | null | undefined };

/** A picture of the work in the conversation, 16:10, one frame that never changes size (the web's concept frame, owner
 *  2026-12-08: "the card keeps its size and the animation runs inside it, the words lightly under it"). Drawing = the
 *  dot field moving in the frame and one quiet line under it with the seconds; didn't come out = the field at rest, the
 *  reason, Try again; drawn = the picture, a tap opens it big. */
export function WorkFrame({
  state,
  name,
  now,
  onOpen,
  onRetry,
}: {
  state: FrameState;
  name: string;
  now: number;
  onOpen?: () => void;
  onRetry?: () => void;
}) {
  const field = React.useRef<HTMLDivElement>(null);
  const frame = "relative isolate flex aspect-[16/10] w-full items-center justify-center overflow-hidden rounded-2xl border-[length:var(--border-width-1)] border-solid border-border-subtle bg-bg-surface";
  if (state.kind === "drawing") {
    const waited = now - state.since;
    return (
      <div className="flex flex-col gap-3">
        <div className={frame}>
          <DotField around={field} />
          <span ref={field} className="sr-only">
            {state.label}
          </span>
        </div>
        <p className={T.meta} aria-live="polite">
          {waited > 60_000 ? "The image service is busy, still drawing" : state.label} · {waitWords(waited)}
        </p>
      </div>
    );
  }
  if (state.kind === "failed") {
    return (
      <div className={cn(frame, "flex-col gap-3 p-10 text-center")}>
        <DotField around={field} rest />
        <span ref={field} className="relative flex max-w-[280px] flex-col items-center gap-2">
          <Icon icon={AlertCircleIcon} size={24} className="text-[color:var(--color-icon-error)]" />
          <span className={cn(T.body, "text-text-primary")}>Couldn&apos;t draw the picture.</span>
          <span className={T.meta}>{state.reason}</span>
        </span>
        {onRetry && (
          <Button hierarchy="secondary" size="sm" className={cn(HIT, "mt-2")} onClick={onRetry}>
            Try again
          </Button>
        )}
      </div>
    );
  }
  return (
    <button type="button" onClick={onOpen} aria-label={`See ${name}'s concept big`} className={cn(frame, "outline-none focus-visible:ring-2 focus-visible:ring-border-focus")}>
      {state.url ? (
        <Image src={state.url} alt={`${name}, the concept`} fill sizes="343px" className="object-cover" unoptimized />
      ) : (
        <Icon icon={Image01Icon} size={32} className="text-[color:var(--color-icon-default)]" />
      )}
    </button>
  );
}

/** The first drawing's state: drawing, didn't come out (only while nothing was built yet: a later new look that didn't
 *  come out keeps the version there is, audit H1), or the picture. */
export function firstFrameOf(r: Run, product: WorkspaceProduct): FrameState {
  const turn = drawingOf(r, product.id);
  const built = (r.run?.versions ?? []).some((v) => v.productId === product.id);
  if (!built && r.stage === "drawing" && (product.conceptStatus === "pending" || product.conceptStatus === "none"))
    return { kind: "drawing", label: "Drawing the concept", since: turn?.ts ?? Date.now() };
  if (!built && product.conceptStatus === "failed")
    return { kind: "failed", reason: (turn?.failReason && DRAW_FAIL[turn.failReason]) || DRAW_FAIL_ANY };
  return { kind: "picture", url: product.imageUrl };
}

/** The stopped mark: a filled square (an outlined one read as a checkbox). */
function StopMark({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("inline-flex size-[20px] shrink-0 items-center justify-center", className)}>
      <span className="size-[12px] rounded-sm bg-current" />
    </span>
  );
}

// ─────────────────────────── the strip above the box (S12) ───────────────────────────

export type StripItem = {
  key: string;
  tone: "brand" | "warning" | "error" | "neutral";
  headline: string;
  line?: string;
  action: string;
  go: () => void;
};

/** One row over the chat box when something waits: the web's card above its composer. A mark, a 14 headline, a 12
 *  line, and the one thing to do on the right. Several waiting = "1 of 2" with ‹ ›. Nothing waits: no strip. */
export function ActionStrip({ items }: { items: StripItem[] }) {
  const [at, setAt] = React.useState(0);
  if (!items.length) return null;
  const i = Math.min(at, items.length - 1);
  const it = items[i];
  const mark = {
    brand: { icon: HandIcon, color: "text-[color:var(--color-icon-brand)]" },
    warning: { icon: AlertCircleIcon, color: "text-[color:var(--color-icon-warning)]" },
    error: { icon: AlertCircleIcon, color: "text-[color:var(--color-icon-error)]" },
    neutral: { icon: StopIcon, color: "text-[color:var(--color-icon-default)]" },
  }[it.tone];
  return (
    <section aria-label="Waiting for you" className="flex items-center gap-4 rounded-xl border-[length:var(--border-width-1)] border-solid border-border bg-bg-surface py-3 pl-6 pr-3">
      {it.tone === "neutral" ? <StopMark className={mark.color} /> : <Icon icon={mark.icon} size={20} className={cn("shrink-0", mark.color)} />}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn(T.body, "truncate text-text-primary")}>{it.headline}</span>
        {(it.line || items.length > 1) && (
          <span className={cn(T.meta, "truncate")}>
            {items.length > 1 ? `${i + 1} of ${items.length}${it.line ? " · " : ""}` : ""}
            {it.line}
          </span>
        )}
      </span>
      {items.length > 1 && (
        <span className="flex shrink-0 items-center">
          <StepButton label="Previous" disabled={i === 0} onClick={() => setAt(i - 1)} back />
          <StepButton label="Next" disabled={i === items.length - 1} onClick={() => setAt(i + 1)} />
        </span>
      )}
      <Button size="sm" hierarchy="secondary" className={cn(HIT, "shrink-0")} onClick={it.go}>
        {it.action}
      </Button>
    </section>
  );
}

function StepButton({ label, disabled, onClick, back }: { label: string; disabled: boolean; onClick: () => void; back?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex size-[44px] items-center justify-center rounded-full text-[color:var(--color-icon-default)] outline-none focus-visible:ring-2 focus-visible:ring-border-focus disabled:text-[color:var(--color-icon-disabled)]"
    >
      <Icon icon={back ? ArrowLeft01Icon : ArrowRight01Icon} size={16} />
    </button>
  );
}

/** A question or a check's issue, as the strip says it. */
export function needItemOf(n: Need, several: boolean, go: () => void): StripItem {
  if (n.kind === "question") {
    return {
      key: n.key,
      tone: "brand",
      headline: `${n.q.topic}${several ? ` · ${n.q.productName}` : ""}`,
      line: n.q.text,
      action: "Answer",
      go,
    };
  }
  return {
    key: n.key,
    tone: "warning",
    headline: `${n.row.place} · ${splitProblem(n.row.problem).head}`,
    line: several ? n.row.productName : undefined,
    action: "Review",
    go,
  };
}

export const changeItemOf = (c: RunChange, go: () => void): StripItem => ({
  key: `change:${c.id}`,
  tone: "brand",
  headline: c.summary || c.ask,
  line: creditsWordsOf(c.credits),
  action: "Review",
  go,
});

const creditsWordsOf = (n: number) => (n === 1 ? "1 credit" : `${n} credits`);

/** About your credits, in the strip above the chat box (the web's credit notice; owner 2026-12-09: "when my credits run
 *  out, a nice warning above my chat box, and I buy them there"): a change it can't pay for, none left, or at or under
 *  your "Running low at" number (Settings). Buy credits on the right; a paid plan's out also says when they come back.
 *  Nothing while the credits load, or while a build already says it's paused for credits. */
export function creditItemOf(r: Run, lowAt: number, nextAt: number | null, buy: (need: number) => void): StripItem | null {
  if (!r.creditsReady || r.job?.blocked === "credits") return null;
  const need = r.shortBy !== null && r.shortBy > r.balance ? r.shortBy : r.short && r.perProduct > r.balance ? r.perProduct : null;
  const out = r.balance < 1;
  if (need === null && !out && !runningLow(r.balance, lowAt)) return null;
  const when = out && nextAt !== null ? new Date(nextAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : null;
  return {
    key: "credits",
    tone: need !== null || out ? "error" : "warning",
    headline: need !== null ? `This needs ${creditsWordsOf(need)}.` : out ? "You're out of credits." : `Only ${creditsWordsOf(r.balance)} left.`,
    line: need !== null ? `You have ${creditsWordsOf(r.balance)}.` : when ? `They come back on ${when}.` : undefined,
    action: "Buy credits",
    go: () => buy(need ?? 0),
  };
}

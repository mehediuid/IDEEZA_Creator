"use client";

// Before anything is drawn (phone AI flow, Screens 2–4): IDEEZA AI reads the idea, asks what changes the product one
// question per screen, then shows the plan with its one price, Start · n. Nothing is drawn or charged until Start.
// Words come from the engine and the web's question card (CL-090); the touch twin of the web's Esc is "Choose the
// rest for me" (D6).

import * as React from "react";
import { MoreHorizontalIcon } from "@hugeicons/core-free-icons";
import { Button, Checkbox, Radio, Spinner, TextInput } from "@/components/ideeza";
import { DotField } from "@/components/ai-workspace/reading-field";
import type { Run } from "@/components/ai-workspace/use-run";
import type { BriefQuestion } from "@/lib/create/questions";
import { cn } from "@/lib/utils";
import { Screen } from "../../screen";
import { TopBar } from "../../top-bar";
import { T } from "../../type";
import { BottomBar } from "../../kit/bottom-bar";
import { Chevron, LIST_CARD, LIST_DIVIDERS } from "../../kit/list";
import { PRESSED } from "../../kit/press";
import { MicButton } from "./mic";
import { creditsWords } from "./words";
import { useOnline } from "../../kit/states";

const CARD =
  "flex w-full items-start gap-6 rounded-xl border-[length:var(--border-width-1)] border-solid px-8 py-7 text-left outline-none transition-colors duration-fast focus-visible:ring-2 focus-visible:ring-border-focus min-h-[48px]";
const CARD_ON = "border-border-brand bg-bg-brand-subtle";
const CARD_OFF = "border-border bg-bg-surface";

/** The run's top bar with its status line under the name (D25). The setup screens pass none: the screen itself says
 *  where it is (audit M18: "Waiting for your answers" over "1 of 3" over a bar said it three times). */
export function RunTop({
  name,
  status,
  onStatus,
  onMore,
  back = "/m/ai",
  onBack,
  end,
}: {
  name: string;
  status?: string;
  onStatus?: () => void;
  onMore?: () => void;
  back?: string;
  onBack?: (goBack: () => void) => void;
  /** Save / Publish once the run is built (the chat box has the bottom). */
  end?: React.ReactNode;
}) {
  return (
    <TopBar
      back={back}
      onBack={onBack}
      align="start"
      title={name}
      sub={status}
      onSub={onStatus}
      end={end}
      actions={onMore ? [{ icon: MoreHorizontalIcon, label: "More", onClick: onMore }] : []}
    />
  );
}

// ─────────────────────────── Screen 2: reading and thinking ───────────────────────────

export function ReadingStep({ r, name, onMore }: { r: Run; name: string; onMore: () => void }) {
  const idea = r.idea?.text ?? r.setup?.prompt ?? "";
  const thinking = r.ask?.thinking ?? null;
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    if (!thinking) return;
    const t = window.setInterval(() => setNow(Date.now()), 400);
    return () => window.clearInterval(t);
  }, [thinking]);
  // The live step: each of the engine's steps shows for its own time, one after another.
  let line: string | undefined;
  if (thinking) {
    let at = thinking.at;
    line = thinking.steps[thinking.steps.length - 1]?.text;
    for (const s of thinking.steps) {
      if (now < at + s.ms) {
        line = s.text;
        break;
      }
      at += s.ms;
    }
  }
  const label = thinking ? "Thinking about your answers" : "Reading your idea";
  return (
    <Screen top={<RunTop name={name} onMore={onMore} />}>
      <PhoneReading idea={idea} label={label} line={line ?? "Then I draw its concept and build the Schematic, PCB, 3D Module, BOM and Firmware."} />
    </Screen>
  );
}

/** The web's reading canvas (reading-field.tsx) at the phone's type (S2): the dot field, and in its middle what IDEEZA
 *  AI is doing (16/600) over the idea, read letter by letter (14), and what comes next (12). */
function PhoneReading({ idea, label, line }: { idea: string; label: string; line: string }) {
  const words = React.useRef<HTMLDivElement>(null);
  const shown = idea.length > 160 ? `${idea.slice(0, 157).trimEnd()}…` : idea;
  return (
    <div className="relative flex h-full min-h-[400px] w-full items-center justify-center overflow-hidden px-8">
      <DotField around={words} />
      <div ref={words} role="status" className="relative flex max-w-[320px] flex-col items-center gap-4 text-center">
        <p className={cn(T.section, "flex items-center gap-3")}>
          <Spinner size={16} />
          {label}
        </p>
        <span className="sr-only">{idea}</span>
        <ReadWords text={shown} />
        <p className={cn(T.meta, "text-text-tertiary")}>{line}</p>
      </div>
    </div>
  );
}

/** The idea, its letters lit in turn as they are read (the web's ReadWords; a word never breaks across lines). */
function ReadWords({ text }: { text: string }) {
  const words = text.replace(/\s+/g, " ").trim().split(" ");
  const total = words.reduce((n, w) => n + w.length, 0) || 1;
  const step = Math.min(45, 2200 / total);
  const cycle = Math.round(total * step * 2 + 2400);
  // Each word's first letter's place in the whole idea.
  const starts = words.map((_, wi) => words.slice(0, wi).reduce((n, w) => n + w.length, 0));
  return (
    <p aria-hidden className={cn(T.body, "text-text-primary [overflow-wrap:anywhere]")}>
      {words.map((word, wi) => (
        <React.Fragment key={wi}>
          {wi > 0 && " "}
          <span className="inline-block">
            {[...word].map((ch, ci) => (
              <span key={ci} className="ix-ai-read" style={{ animationDelay: `${Math.round((starts[wi] + ci + 1) * step)}ms`, animationDuration: `${cycle}ms` }}>
                {ch}
              </span>
            ))}
          </span>
        </React.Fragment>
      ))}
    </p>
  );
}

// ─────────────────────────── Screen 3: one question at a time ───────────────────────────

export function QuestionStep({ r, name, onMore }: { r: Run; name: string; onMore: () => void }) {
  const ask = r.ask!;
  const q = ask.asked.find((x) => x.id === ask.at) ?? ask.pending[0];
  const round = ask.round.some((x) => x.id === q.id) ? ask.round : (ask.rounds.find((rd) => rd.some((x) => x.id === q.id)) ?? ask.round);
  const at = round.findIndex((x) => x.id === q.id);
  const given = ask.answers[q.id];
  const others = round.filter((x) => x.id !== q.id);
  const lastOfRound = others.every((x) => ask.answers[x.id]);
  const prev = ask.asked[ask.asked.findIndex((x) => x.id === q.id) - 1];
  return (
    <QuestionForm
      key={q.id}
      q={q}
      initial={given ? { picked: given.picked, other: given.other ?? "" } : null}
      top={
        <RunTop
          name={name}
          onMore={onMore}
          onBack={(goBack) => (prev ? r.openAsk(prev.id) : goBack())}
        />
      }
      count={{ at, of: round.length, done: round.map((x) => !!ask.answers[x.id]) }}
      next={lastOfRound ? "Done" : "Next"}
      rest={ask.pending.length >= 2 ? () => r.myPicks("Choose the rest for me") : undefined}
      onAnswer={(picked, other) => r.answerAsk(q.id, picked, other)}
    />
  );
}

function QuestionForm({
  q,
  initial,
  top,
  count,
  next,
  rest,
  onAnswer,
}: {
  q: BriefQuestion;
  initial: { picked: string[]; other: string } | null;
  top: React.ReactNode;
  count: { at: number; of: number; done: boolean[] };
  next: "Next" | "Done";
  rest?: () => void;
  onAnswer: (picked: string[], other?: string) => void;
}) {
  // Every question starts on IDEEZA AI's pick (web rule: the first option, or the multi question's recommended ones).
  const pick0 = q.multi ? (q.recommended ?? []) : q.options[0] ? [q.options[0].id] : [];
  const [picked, setPicked] = React.useState<string[]>(initial?.picked.length ? initial.picked : initial?.other ? [] : pick0);
  const [ownOn, setOwnOn] = React.useState(!!initial?.other);
  const [own, setOwn] = React.useState(initial?.other ?? "");
  const recommended = q.multi ? (q.recommended ?? []) : q.options[0] ? [q.options[0].id] : [];
  const choose = (id: string) => {
    if (q.multi) setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
    else {
      setPicked([id]);
      setOwnOn(false);
    }
  };
  const canGo = ownOn ? own.trim().length > 0 || (q.multi && picked.length > 0) : picked.length > 0;
  const go = () => {
    if (!canGo) return;
    onAnswer(q.multi || !ownOn ? picked : [], ownOn ? own : undefined);
  };
  const Mark = q.multi ? Checkbox : Radio;
  return (
    <Screen
      top={top}
      footer={
        <BottomBar>
          {/* The step forward is the one brand fill, on the right; "Choose the rest for me" a quiet ghost on the left
              (audit M18: as a secondary it outweighed Next). */}
          <div className="flex items-center gap-4">
            {rest && (
              <Button hierarchy="ghost" size="lg" onClick={rest}>
                Choose the rest for me
              </Button>
            )}
            <Button size="lg" className="ml-auto" disabled={!canGo} onClick={go}>
              {next}
            </Button>
          </div>
        </BottomBar>
      }
    >
      <div className="flex flex-col gap-8 px-8 pb-10 pt-4">
        {/* Progress said once: the segmented bar (its words for screen readers), no "1 of 3" beside it (audit M18). */}
        <div
          role="progressbar"
          aria-label={`Question ${count.at + 1} of ${count.of}`}
          aria-valuemin={1}
          aria-valuemax={count.of}
          aria-valuenow={count.at + 1}
          className="flex gap-2"
        >
          {count.done.map((d, i) => (
            <span key={i} className={cn("h-[4px] flex-1 rounded-full", d || i === count.at ? "bg-bg-brand" : "bg-bg-subtle")} />
          ))}
        </div>
        <div className="flex flex-col gap-2">
          <h2 className={T.section}>{q.text}</h2>
          {q.multi && <p className={T.meta}>Pick any.</p>}
        </div>
        <div role={q.multi ? "group" : "radiogroup"} aria-label={q.text} className="flex flex-col gap-4">
          {q.options.map((o) => {
            const on = picked.includes(o.id);
            return (
              <button
                key={o.id}
                type="button"
                role={q.multi ? "checkbox" : "radio"}
                aria-checked={on}
                onClick={() => choose(o.id)}
                className={cn(CARD, on ? CARD_ON : CARD_OFF)}
              >
                <Mark checked={on} decorative className="mt-1 shrink-0" />
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                    <span className={cn(T.body, "text-text-primary")}>{o.label}</span>
                    {recommended.includes(o.id) && <span className={cn(T.meta, "text-text-brand")}>Recommended</span>}
                  </span>
                  <span className={T.meta}>{o.detail}</span>
                </span>
              </button>
            );
          })}
          <div className={cn(CARD, "flex-col gap-4", ownOn ? CARD_ON : CARD_OFF)}>
            <button
              type="button"
              role={q.multi ? "checkbox" : "radio"}
              aria-checked={ownOn}
              onClick={() => {
                setOwnOn((v) => !v);
                if (!q.multi) setPicked([]);
              }}
              className="-m-2 flex min-h-[44px] w-full items-start gap-6 p-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
            >
              <Mark checked={ownOn} decorative className="mt-1 shrink-0" />
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className={cn(T.body, "text-text-primary")}>Something else…</span>
                <span className={T.meta}>Type or say your own answer.</span>
              </span>
            </button>
            {ownOn && (
              <div className="flex w-full items-center gap-2">
                <TextInput
                  autoFocus
                  size="xl"
                  value={own}
                  onValueChange={setOwn}
                  aria-label={`Your answer: ${q.text}`}
                  placeholder="Your answer"
                  containerClassName="flex-1"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") go();
                  }}
                />
                <MicButton label="Say your answer" onWords={(t) => setOwn((v) => (v ? `${v} ${t}` : t))} />
              </div>
            )}
          </div>
        </div>
      </div>
    </Screen>
  );
}

// ─────────────────────────── Screen 4: the plan and Start · n ───────────────────────────

/** "This needs 24 credits. You have 18. Enough for 2 of 3 products. Untick one, or buy credits." (the web's words). */
export function shortLine(cost: number, balance: number, chosen: number, perProduct: number): string {
  const fit = Math.floor(balance / Math.max(1, perProduct));
  const off = chosen - fit;
  const tail =
    chosen > 1 && fit >= 1 ? ` Enough for ${fit} of ${chosen} products. Untick ${off === 1 ? "one" : off}, or buy credits.` : "";
  return `This needs ${creditsWords(cost)}. You have ${balance}.${tail}`;
}

export function PlanStep({
  r,
  name,
  onMore,
  onStart,
  onBuy,
}: {
  r: Run;
  name: string;
  onMore: () => void;
  /** Start pressed with the products kept (the older shape passes the companions ticked). */
  onStart: (picked?: string[]) => void;
  onBuy: (need: number) => void;
}) {
  const ask = r.ask;
  const setup = r.setup;
  // The older shape (no questions came back): the products the reading offered, ticked by default.
  const [oldOff, setOldOff] = React.useState<string[]>(setup?.addTo ? (setup.companions.map((c) => c.id) ?? []) : []);
  const also = ask
    ? ask.also.map((c) => ({ id: c.id, name: c.name, why: c.why, note: c.because, on: !ask.off.includes(c.id) }))
    : (setup?.companions ?? []).map((c) => ({ id: c.id, name: c.name, why: c.why, note: undefined as string | undefined, on: !oldOff.includes(c.id) }));
  const kept = also.filter((c) => c.on);
  const several = also.length > 0;
  const cost = r.perProduct * (1 + kept.length);
  const balance = r.balance;
  const short = r.creditsReady && balance < cost;
  // Start sends the answers: it waits while the phone is offline (nothing is started or charged).
  const online = useOnline();
  const toggle = (id: string) => (ask ? r.toggleAlso(id) : setOldOff((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id])));
  const rows = ask?.rows.filter((x) => x.source !== "waiting") ?? [];
  const noAsks = !!ask && ask.asked.length === 0;
  // One name everywhere (S4): the top bar's, unless the main product of several is named apart from the run.
  const own = setup?.productName?.trim();
  const productName = !own || !several || own.toLowerCase() === name.toLowerCase() ? name : own;
  const summary = setup?.productSummary?.trim() || "The product your idea describes.";
  const lead = [
    several ? "Untick what you don't need." : null,
    r.creditsReady ? `You have ${creditsWords(balance)}.` : null,
    "Nothing is drawn or charged until you press Start.",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <Screen
      top={<RunTop name={name} onMore={onMore} />}
      footer={
        <BottomBar>
          {short ? (
            <div role="status" className="flex items-center gap-6">
              <p className={cn(T.meta, "min-w-0 flex-1 text-text-primary")}>{shortLine(cost, balance, 1 + kept.length, r.perProduct)}</p>
              <Button size="lg" className="shrink-0" onClick={() => onBuy(cost)}>
                Buy credits
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-6">
              <p role="status" className={cn(T.meta, "min-w-0 flex-1")}>
                {online ? "" : "You're offline. Start when you're back online."}
              </p>
              <Button
                size="lg"
                className="shrink-0"
                disabled={!online || !r.creditsReady}
                onClick={() => onStart(ask ? undefined : kept.map((c) => c.id))}
              >
                {`Start · ${creditsWords(cost)}`}
              </Button>
            </div>
          )}
        </BottomBar>
      }
    >
      <div className="flex flex-col gap-8 px-8 pb-10 pt-4">
        <div className="flex flex-col gap-2">
          <h2 className={T.section}>{noAsks ? "Nothing to ask. Here's the plan." : "The plan is ready"}</h2>
          <p className={T.meta}>{lead}</p>
        </div>
        <div role="group" aria-label="What I'll make" className="flex flex-col gap-4">
          {/* The main product is always made: a plain card, no checkbox that does nothing and no second brand mass
              beside Start (audit L1). Checkboxes are for the companion products only. */}
          <div className={cn(CARD, CARD_OFF)}>
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <span className={cn(T.body, "text-text-primary")}>{productName}</span>
                {several && <span className={cn(T.meta, "text-text-brand")}>Main product</span>}
              </span>
              <span className={T.meta}>{summary}</span>
            </span>
          </div>
          {also.map((c) => (
            <button
              key={c.id}
              type="button"
              role="checkbox"
              aria-checked={c.on}
              onClick={() => toggle(c.id)}
              className={cn(CARD, c.on ? CARD_ON : CARD_OFF)}
            >
              <Checkbox checked={c.on} decorative className="mt-1 shrink-0" />
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className={cn(T.body, c.on ? "text-text-primary" : "text-text-secondary")}>{c.name}</span>
                <span className={T.meta}>{c.why}</span>
                {(c.on ? c.note : "Left out: not drawn or charged") && (
                  <span className={cn(T.meta, "text-text-tertiary")}>{c.on ? c.note : "Left out: not drawn or charged"}</span>
                )}
              </span>
            </button>
          ))}
        </div>
        {rows.length > 0 && (
          // What you chose, each answer on its own row (label 12 over value 14); a tap asks that question again.
          <section aria-label="What you chose" className="flex flex-col gap-3">
            <h3 className={cn(T.meta, "text-text-tertiary")}>What you chose</h3>
            <ul className={cn(LIST_CARD, LIST_DIVIDERS)}>
              {rows.map((x) => (
                <li key={x.key}>
                  {x.questionId ? (
                    <button
                      type="button"
                      onClick={() => r.openAsk(x.questionId!)}
                      aria-label={`${x.header}: ${x.value}. Answer it again`}
                      className={cn(
                        "flex min-h-[48px] w-full items-center gap-6 px-6 py-4 text-left outline-none transition-colors duration-fast hover:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus",
                        PRESSED,
                      )}
                    >
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className={T.meta}>{x.header}</span>
                        <span className={cn(T.body, "text-text-primary")}>{x.value}</span>
                      </span>
                      <Chevron />
                    </button>
                  ) : (
                    <div className="flex min-h-[48px] flex-col justify-center px-6 py-4">
                      <span className={T.meta}>{x.header} · your idea</span>
                      <span className={cn(T.body, "text-text-primary")}>{x.value}</span>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </Screen>
  );
}

"use client";

// The question the flow asks before it renders anything: what to build.
//
// A prompt used to go straight to an image. Whether the idea is one product
// or several is cheap to ask and expensive to get wrong, so it is asked
// first, and nothing is charged until it is answered. An idea of one product
// has nothing to ask: the question answers itself and the drawing starts.
//
// The project is NOT asked here (owner 2026-12-03): generation starts on the
// prompt, everything it makes is a draft, and Save asks whether it goes into
// a new project or one the maker has (save-step.tsx). The plan's projects
// are counted only when a project is published. The one exception is a chat
// started from a project's "Add a product": it already knows its project, so
// whatever it draws goes there.
//
// It is drawn as a question in the conversation rather than as a dialog over
// it: the answer becomes part of the thread and can be read back later, which
// a modal that closes cannot do. The shape is the one a reader already knows
// from an assistant asking a question — a small label saying what is being
// decided, the question in plain words, then the options as rows you can
// actually click, each with the line that explains it.

import * as React from "react";
import {
  ArrowRight01Icon,
  CheckmarkCircle02Icon,
  Loading03Icon,
} from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { CreditBadge } from "@/components/credits/credit-badge";
import { BuyCreditsButton } from "@/components/credits/buy-credits";
import { buttonVariants } from "@/components/ideeza/button";
import { cn } from "@/lib/utils";
import { CanvasFooter } from "./canvas-footer";
import type { Companion } from "@/lib/create/companions";
import type { SetupAnswer } from "@/lib/create/history";

export type SetupProject = {
  id: string;
  name: string;
  /** What tells two projects of the same name apart: what they hold and when
   *  they last changed. */
  detail?: string;
  /** The project this chat was started for — its page's "Add a product"
   *  (`/?addTo=`, P2-TABS-29). The question opens on it: the chooser holds
   *  it, and whatever is built goes into it, one product or several (owner,
   *  2026-10-13: a product added from a project never lands in a new one).
   *  The companions still start unticked — the page asked for one product. */
  preselect?: boolean;
};

export function SetupTurn({
  prompt,
  status,
  companions,
  productName,
  productSummary,
  answer,
  projects,
  onAnswer,
  perProduct = 1,
  startLabel = "Start drawing",
  balance,
  onCost,
}: {
  /** What each ticked product costs to start: one drawing here, the whole
   *  product in the AI workspace (drawing and build together). */
  perProduct?: number;
  startLabel?: string;
  /** The credits there are, once known (AI workspace). When the ticked products cost more,
   *  Start waits with the reason and Buy credits beside it (owner 2026-12-08: "start button
   *  kaj korena" — it did nothing and said nothing). Left out, Start is never held here. */
  balance?: number;
  /** Told what the ticked products cost, each time it changes (the AI workspace's credit notice reads it). */
  onCost?: (credits: number) => void;
  prompt: string;
  status: "loading" | "asking" | "answered";
  companions: Companion[];
  /** What the model called this product, and the line under it. The prompt
   *  is what the maker typed; a product needs a name, and they should not
   *  have to write it twice. */
  productName?: string;
  productSummary?: string;
  answer?: SetupAnswer;
  /** Existing projects one product could join; several products always start a new project
   *  (owner 2026-11-24), unless the chat came from a project's Add a product (`preselect`). */
  projects: SetupProject[];
  onAnswer: (answer: SetupAnswer) => void;
}) {
  // Everything offered starts ticked: the classifier only offers a companion
  // where the product genuinely needs one, so the default that matches the
  // finding is "yes", and unticking is the deliberate act.
  //
  // Derived, not synced. The classifier answers after this card is already on
  // screen, and an effect that copied its list into state re-rendered to say
  // what could simply be read — so the default is computed and state holds
  // only what the maker has actually touched.
  //
  // A chat started from a project's "Add a product" is the exception: it
  // exists to add ONE product to that project, so nothing starts ticked.
  const addTo = projects.find((p) => p.preselect) ?? null;
  const defaults = () => new Set(addTo ? [] : companions.map((c) => c.id));
  const [touched, setTouched] = React.useState<Set<string> | null>(null);
  const picked = touched ?? defaults();
  const setPicked = (next: (was: Set<string>) => Set<string>) =>
    setTouched((was) => next(was ?? defaults()));
  // A chat started from a project's "Add a product" already knows its project: the maker chose
  // it on that page and started the concept there, its credit in view. So the project is never
  // asked (owner, 2026-10-13). Any other chat isn't asked either: the project is chosen at Save
  // (owner, 2026-12-03). With one product nothing is left to ask, and the question answers
  // itself once the idea is read; with more, only "What should we build?" is asked.
  const answered = React.useRef(false);
  const answersItself = status === "asking" && companions.length === 0;
  React.useEffect(() => {
    if (!answersItself || answered.current) return;
    answered.current = true;
    onAnswer({ projectId: addTo?.id ?? "", projectName: "", picked: [] });
  }, [answersItself, addTo, onAnswer]);
  // What the ticked products cost, told to the page each time a tick changes it.
  const ticked = companions.filter((c) => picked.has(c.id)).length + 1;
  const choosing = status === "asking" && companions.length > 0;
  React.useEffect(() => {
    if (choosing) onCost?.(ticked * perProduct);
  }, [choosing, ticked, perProduct, onCost]);

  if (status === "loading" || answersItself) {
    return (
      <Card>
        <p className="flex items-center gap-4 text-md text-text-secondary">
          <span className="animate-spin text-text-tertiary">
            <Icon icon={Loading03Icon} size={16} />
          </span>
          Reading your idea…
        </p>
      </Card>
    );
  }

  if (status === "answered" && answer) {
    return <AnsweredCard answer={answer} companions={companions} projects={projects} />;
  }

  const extra = companions.filter((c) => picked.has(c.id));
  const cost = (extra.length + 1) * perProduct;
  const short = balance !== undefined && cost > balance;
  return (
    <Card>
      <Question
        chip="Products"
        ask="What should we build?"
        note={
          addTo
            ? `Your idea needs more than one product to work. Everything ticked gets its own concept and goes into ${addTo.name}.`
            : "Your idea needs more than one product to work. Everything ticked gets its own concept."
        }
      >
        <Row
          checked
          disabled
          title={productName?.trim() || titleFromPrompt(prompt)}
          why={productSummary?.trim() || "The product you described. Always included."}
        />
        {companions.map((c) => (
          <Row
            key={c.id}
            checked={picked.has(c.id)}
            title={c.name}
            why={c.why}
            onToggle={() =>
              setPicked((was) => {
                const next = new Set(was);
                if (next.has(c.id)) next.delete(c.id);
                else next.add(c.id);
                return next;
              })
            }
          />
        ))}
      </Question>
      <Footer
        note={countNote(extra.length + 1, companions.length + 1)}
        credits={cost}
        spends
        label={startLabel}
        ready={!short}
        reason={short ? shortWords(extra.length + 1, balance ?? 0, perProduct) : undefined}
        buy={short ? cost - (balance ?? 0) : undefined}
        onGo={() => onAnswer({ projectId: addTo?.id ?? "", projectName: "", picked: extra.map((c) => c.id) })}
      />
    </Card>
  );
}

/** Once answered the card stops being a form and becomes the record of what
 *  was decided, so scrolling back explains why the build looks as it does. */
function AnsweredCard({
  answer,
  companions,
  projects,
}: {
  answer: SetupAnswer;
  companions: Companion[];
  projects: SetupProject[];
}) {
  const chosen = companions.filter((c) => answer.picked.includes(c.id));
  // A chat answered before 2026-12-03 named its project here; newer chats choose it at Save.
  const where = answer.projectName || projects.find((p) => p.id === answer.projectId)?.name || null;
  const many = chosen.length > 0;
  return (
    <Card muted>
      <p className="flex items-start gap-4 text-sm leading-relaxed text-text-secondary">
        <span className="mt-1 shrink-0 text-text-success">
          <Icon icon={CheckmarkCircle02Icon} size={14} />
        </span>
        <span>
          Drawing{" "}
          <strong className="font-semibold text-text-primary">
            {chosen.length + 1} product{many ? "s" : ""}
          </strong>
          {many && <> — with {chosen.map((c) => c.name.toLowerCase()).join(" and ")}</>}
          {where ? (
            <>
              {" "}
              for <strong className="font-semibold text-text-primary">{where}</strong>.
            </>
          ) : (
            <>. It stays a draft: you pick its project when you save.</>
          )}
        </span>
      </p>
    </Card>
  );
}

// ───────────────────────────── the pieces ─────────────────────────────

// No card. The thread is already a column on a surface, and wrapping these
// questions in a bordered panel — which then holds bordered rows — is a box
// inside a box (AGENTS.md, UI/UX hard rules). What separates this from the
// message above it is space and one hairline, not another edge.
function Card({
  children,
  muted = false,
}: {
  children: React.ReactNode;
  muted?: boolean;
}) {
  return (
    <div
      data-testid="setup-turn"
      className={[
        "flex w-full max-w-[640px] flex-col",
        muted ? "gap-5" : "gap-10",
      ].join(" ")}
    >
      {children}
    </div>
  );
}

/** One question, in the shape a reader already knows: a small chip saying
 *  what is being decided, the question itself in plain words, a line of
 *  context under it, then the options as rows you can click. */
function Question({
  chip,
  ask,
  note,
  children,
}: {
  chip: string;
  ask: string;
  note: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-5">
      <span className="text-sm font-medium text-text-tertiary">{chip}</span>
      <h2 className="text-lg font-semibold text-text-primary">{ask}</h2>
      <p className="max-w-[62ch] text-sm leading-relaxed text-text-secondary">
        {note}
      </p>
      <div className="flex flex-col gap-1 pt-3">{children}</div>
    </section>
  );
}

function Footer({
  note,
  credits,
  spends = false,
  label,
  ready,
  reason,
  buy,
  onGo,
  id,
}: {
  /** The Start button's id, so another part of the page can bring the focus to it (the AI workspace's questions). */
  id?: string;
  note: string;
  /** What drawing these concepts costs — on the button that spends it, or
   *  beside the note on a step before that one (Continue). */
  credits?: number;
  spends?: boolean;
  label: string;
  ready: boolean;
  reason?: string;
  /** Credits short: Buy credits beside the reason, opened for this many. */
  buy?: number;
  onGo: () => void;
}) {
  // Not ready: the reason takes the note's place, where a keyboard, a screen
  // reader and a touch screen all find it — a title on a disabled button
  // reached a mouse and nobody else. The button stays focusable for the same
  // reason, and a press does nothing until it is ready.
  const reasonId = React.useId();
  const blocked = !ready && !!reason;
  return (
    <CanvasFooter>
      <div className="flex w-full flex-wrap items-center justify-end gap-6 pt-1">
        <span
          id={blocked ? reasonId : undefined}
          className="inline-flex items-center gap-3 text-sm text-text-tertiary"
        >
          {blocked ? reason : note}
          {!blocked && credits !== undefined && !spends && <CreditBadge credits={credits} />}
        </span>
        {blocked && buy !== undefined && (
          // Over the chat box the credit notice says it with its own Buy credits; below 768 the chat is
          // another tab, so the card carries the way out itself.
          <BuyCreditsButton
            need={Math.max(1, buy)}
            className={cn(buttonVariants({ hierarchy: "secondary", size: "md" }), "md:hidden")}
          >
            Buy credits
          </BuyCreditsButton>
        )}
        <button
          id={id}
          type="button"
          aria-disabled={!ready}
          aria-describedby={blocked ? reasonId : undefined}
          onClick={ready ? onGo : undefined}
          className={
            ready
              ? "inline-flex h-[40px] items-center gap-4 rounded-lg bg-bg-brand px-8 text-md font-semibold text-text-on-brand outline-none transition-colors duration-fast hover:bg-bg-brand-hover focus-visible:ring-2 focus-visible:ring-border-focus"
              : "inline-flex h-[40px] cursor-not-allowed items-center gap-4 rounded-lg bg-bg-subtle px-8 text-md font-semibold text-text-disabled outline-none"
          }
        >
          {label}
          {credits !== undefined && spends && <CreditBadge credits={credits} onBrand={ready} />}
          <Icon icon={ArrowRight01Icon} size={16} />
        </button>
      </div>
    </CanvasFooter>
  );
}

/** Why Start waits, beside it. The credit notice over the chat box says what it needs and what there is
 *  ("This needs 24 credits. You have 18."); here, the way out with what is ticked ("Enough for 2 of 3 products. Untick one, or buy credits."). */
function shortWords(chosen: number, balance: number, perProduct: number): string {
  const fit = Math.floor(balance / Math.max(1, perProduct));
  const off = chosen - fit;
  return chosen > 1 && fit >= 1
    ? `Enough for ${fit} of ${chosen} products. Untick ${off === 1 ? "one" : off}, or buy credits.`
    : "Not enough credits to start.";
}

/** How many products are ticked out of how many the idea can have (owner,
 *  2026-11-03: the count of what can be made and what is chosen). One
 *  product has nothing to choose between, so it is just named. */
function countNote(chosen: number, offered: number): string {
  return offered > 1 ? `${chosen} of ${offered} products selected` : "1 product";
}

/** One option. The whole row is the target — a 16px box is not something to
 *  ask anyone to hit when the row beside it is already the label for it. */
function Row({
  checked,
  title,
  why,
  onToggle,
  disabled = false,
  radio = false,
}: {
  checked: boolean;
  title: string;
  why: string;
  onToggle?: () => void;
  disabled?: boolean;
  radio?: boolean;
}) {
  return (
    <button
      type="button"
      role={radio ? "radio" : "checkbox"}
      aria-checked={checked}
      disabled={disabled}
      onClick={onToggle}
      className={[
        "flex w-full items-start gap-6 rounded-xl px-6 py-5 text-left outline-none transition-colors duration-fast focus-visible:ring-2 focus-visible:ring-border-focus",
        disabled ? "cursor-default" : "hover:bg-bg-subtle",
      ].join(" ")}
    >
      <span
        aria-hidden
        className={[
          "mt-1 inline-flex h-[16px] w-[16px] shrink-0 items-center justify-center border border-solid",
          radio ? "rounded-full" : "rounded-sm",
          checked
            ? "border-border-brand bg-bg-brand text-text-on-brand"
            : "border-border-strong bg-bg-surface",
        ].join(" ")}
      >
        {checked &&
          (radio ? (
            <span className="h-[6px] w-[6px] rounded-full bg-text-on-brand" />
          ) : (
            <svg width={10} height={10} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3.5}>
              <path d="M5 13l4 4L19 7" />
            </svg>
          ))}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-md font-medium text-text-primary">{title}</span>
        <span className="text-sm leading-relaxed text-text-tertiary">{why}</span>
      </span>
      {disabled && (
        <span className="shrink-0 text-sm text-text-tertiary">Always included</span>
      )}
    </button>
  );
}

/** The product the maker described, named from their own words — the model
 *  has not run yet, so this is their phrasing, not an invention. (Exported for
 *  the phone's question, the same fallback.) */
export function titleFromPrompt(prompt: string): string {
  const first = prompt.trim().split(/[.,\n]/)[0].trim();
  const short = first.length > 52 ? `${first.slice(0, 52).trimEnd()}…` : first;
  return short.charAt(0).toUpperCase() + short.slice(1);
}

/** The card's parts, for the AI workspace's "What I'll make" (owner 2026-12-08): the same question, rows and Start. */
export { Card as SetupCard, Question as SetupQuestion, Row as SetupRow, Footer as SetupFooter, shortWords };

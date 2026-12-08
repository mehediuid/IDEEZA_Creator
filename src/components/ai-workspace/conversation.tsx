"use client";

// The AI workspace's conversation (owner 2026-12-03): the dev flow's left
// column under the header (s2–s4), named "IDEEZA AI" (#9): its head with the
// button that hides it; the conversation itself (turns.tsx); what the product in
// view needs from you — its questions, then its issues (needs.ts), one card at a
// time with "1 of 2" ‹ ›; an issue with Fix it · Keep it as is and "Board ›" to show it (#15 #17) —
// pinned above the composer where the dev flow keeps its card (#6, #7); and the
// composer: "Ask for a change" (#9) with the dev flow's quality menu and its
// build-details button, named "Steps and costs" (#21), then Send.
//
// Drawn from the design system's own parts only (owner 2026-12-04: "the text
// box isn't from the DS and most of the chat is outside it — why?"): the
// question and the issue are DS Banners (M01: attention for an issue, info for
// a question waiting on you), their choices DS Buttons; the composer is the DS
// Textarea with DS Buttons beside it, as the web Messages composer is.

import * as React from "react";
import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
  CheckListIcon,
  CubeIcon,
  Image01Icon,
  SentIcon,
  SidebarLeft01Icon,
  StopIcon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import {
  BANNER_TONES,
  Badge,
  Banner,
  Button,
  Checkbox,
  Divider,
  IconButton,
  Menu,
  Radio,
  TextInput,
  Textarea,
  linkVariants,
} from "@/components/ideeza";
import { recommendedOf, type BriefQuestion } from "@/lib/create/questions";
import type { MenuItem } from "@/components/ideeza/menu";
import { cn } from "@/lib/utils";
import { CreditBadge } from "@/components/credits/credit-badge";
import { shortWords } from "@/components/create/setup-turn";
import { BuyCreditsButton } from "@/components/credits/buy-credits";
import { useCreatePlan } from "@/lib/create/plan";
import { nextCreditsAt } from "@/lib/create/plans";
import { runningLow } from "@/lib/create/credit-limits";
import { useSettings } from "@/lib/settings/use-settings";
import { QualityMenu } from "@/components/create/quality-menu";
import { KIND_ICON } from "@/components/create/build-status";
import type { BuildItemKind } from "@/lib/create/history";
import { PIECE_NAME, type IssueRow, pieceInSentence } from "@/lib/ai-run/status";
import type { RunQuestion, TabKey } from "@/lib/ai-run/store";
import { currentNeedOf, type Need } from "./needs";
import { Conversation, PartTag, PieceTag } from "./turns";
import { usePartPick } from "./part-pick";
import { SHOW } from "./view";
import { AgentConversation } from "./agent-chat";
import { agentTabsOf } from "./piece-tabs";
import type { Run } from "./use-run";
import type { ReviewAt } from "./types";

const names = (kinds: BuildItemKind[]) => {
  const n = kinds.map((k) => PIECE_NAME[k]);
  return n.length <= 1 ? n.join("") : `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}`;
};

/** The card pinned above the composer: one item of the list of what needs you at a time (needs.ts). */
export const NEED_ANCHOR = "ai-need";
/** The card of IDEEZA AI's questions before it draws. */
export const ASK_ANCHOR = "ai-ask";

// ───────────────────────────── the rail ─────────────────────────────

export function WorkspaceRail({
  r,
  productId,
  onOpen,
  onHide,
  onSteps,
  onReview,
  onGoTo,
  needs,
  needFocus,
  onNeed,
  onProduct,
  held,
  inView = null,
}: {
  r: Run;
  /** The piece on the canvas beside the conversation (from 768): a card's way to open it isn't offered again. */
  inView?: { productId: string; tab: TabKey } | null;
  /** While a piece is edited by hand (owner 2026-12-06): the conversation can be read and scrolled, nothing in it can
   *  be pressed or typed — these words say why, in the chat box. */
  held?: string;
  /** The agent view's "/" menu: another product picked for the next message (D5). */
  onProduct?: (productId: string) => void;
  /** Brings one item that needs you up here, opening its product first (a question's Answer in the conversation). */
  onGoTo: (key: string, productId: string) => void;
  /** What the product in view needs from you: its questions, then its issues (needs.ts); none on All products. */
  needs: Need[];
  /** The item the maker went to (a Needs review, ‹ ›). */
  needFocus: string | null;
  /** Shows another of the product's items here. */
  onNeed: (key: string) => void;
  /** The product in view — the composer changes this one ("all": the first). */
  productId: string;
  onOpen: (productId: string, tab: TabKey) => void;
  /** Hides the conversation to give the product the room (768 and up). */
  onHide: () => void;
  /** Opens Steps and costs (the dev flow's build-details button beside the quality). */
  onSteps: () => void;
  /** Brings an issue's card up above the composer (a build card's Review). */
  onReview: (at?: ReviewAt) => void;
}) {
  const scroller = React.useRef<HTMLDivElement>(null);
  const count = r.run?.messages.length ?? 0;
  // New messages land at the bottom; the rail follows them unless the maker scrolled up to read.
  const pinned = React.useRef(true);
  React.useEffect(() => {
    const el = scroller.current;
    if (el && pinned.current) el.scrollTop = el.scrollHeight;
  }, [count, r.stage]);
  // Opening the conversation (the Chat tab on a phone, Show the conversation) lands on the latest
  // turn too, and it stays there while steps open and close — unless the maker scrolled up to read.
  React.useEffect(() => {
    const el = scroller.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    let shown = el.clientHeight > 0;
    const ro = new ResizeObserver(() => {
      const now = el.clientHeight > 0;
      // Just shown again (the Chat tab): back to the latest turn, whatever it was before.
      if (now && !shown) pinned.current = true;
      shown = now;
      if (now && pinned.current) el.scrollTop = el.scrollHeight;
    });
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, []);

  // A change is about one product: the one in view. On All products (several) none is in view, so the
  // composer asks to open one instead of sending the change to the first product unseen (owner 2026-12-05).
  const target = productId === "all" && r.products.length > 1 ? undefined : (r.products.find((p) => p.id === productId) ?? r.products[0]);
  // One card above the composer, as the dev flow's: one of the product in view's needs (owner 2026-12-05:
  // "everything I do in a product is about that product") — the one the maker went to, else its first.
  // Answered questions and fixed or kept issues leave the list; All products has no card.
  const need = currentNeedOf(needs, needFocus);
  const at = need ? needs.indexOf(need) : -1;
  /** Every answer on the card goes into the conversation as your message (owner 2026-12-06): follow it to the bottom. */
  const follow = () => {
    pinned.current = true;
  };
  const acts = {
    onOpen,
    inView,
    onReview,
    onGoTo,
    // A suggestion opens a priced change card for the product in view, at the bottom.
    onSuggest: target
      ? (text: string) => {
          follow();
          r.propose(text, target.id);
        }
      : null,
  };

  return (
    <>
      {/* The column's head under the workspace header. Below 768 the Chat tab already names this pane. */}
      <header className="hidden h-[40px] shrink-0 items-center gap-2 border-b border-solid border-border pl-[var(--spacing-6)] pr-2 md:flex">
        {/* The agent transcript names the column as the dev screen does (D3); the conversation keeps its own name. */}
        <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-text-primary">{SHOW.agentChat ? "Conversation" : "IDEEZA AI"}</h2>
        <IconButton size="sm" aria-label="Hide the conversation" icon={<Icon icon={SidebarLeft01Icon} />} onClick={onHide} />
      </header>
      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
        }}
        // The DS bar (owner 2026-12-05: the browser's bar lay over the words) in an 8 px gutter of its own, kept
        // even before there is anything to scroll; with a mouse or trackpad the words' right inset gives those 8 px
        // back, so they sit 12 px off both edges as the head and the composer do (owner 2026-12-08: compact).
        className="ds-scroll relative min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable]"
      >
        <section
          aria-label="Conversation with IDEEZA AI"
          className="px-[var(--spacing-6)] py-[var(--spacing-6)] [@media(pointer:fine)]:pr-[var(--spacing-2)]"
        >
          {/* While a piece is edited by hand every button in the turns is off (a disabled fieldset turns off every control
              in it at once, and the DS draws each one disabled); the words still read and scroll. */}
          <fieldset disabled={!!held} className="contents">
            <ol role="log" aria-live="polite" className="flex flex-col gap-6">
              {SHOW.agentChat ? <AgentConversation r={r} /> : <Conversation r={r} acts={acts} />}
            </ol>
          </fieldset>
        </section>
      </div>
      {/* The card and the chat box: off too while a piece is edited by hand. */}
      <fieldset disabled={!!held} className="flex min-w-0 shrink-0 flex-col border-t border-solid border-border px-6 py-4">
        {/* The container the Quality button reads, as wide as the chat box. Not the chat box itself: when the questions
            card mounted above it the box only moved, kept its size, and Chrome left everything inside it undrawn
            (0 px tall until something re-laid it out). This one grows with the card, so it is always laid out again. */}
        <div className="flex min-w-0 flex-col gap-4 [container:composer/inline-size]">
        {/* What the product in view needs from you stays in sight above the composer, where the dev flow keeps its
            card (#6, #7, #17): one item at a time, "1 of 2" with ‹ › when there are more. */}
        {/* IDEEZA AI's questions before it draws (owner 2026-12-08), one at a time, where the dev flow keeps its card. */}
        {/* While it thinks about a round's answers the card steps aside: the thinking is in the conversation. */}
        {!SHOW.agentChat && !r.job && r.ask && r.ask.asked.length > 0 && !r.ask.thinking && (r.ask.done || r.ask.at !== "plan") && (
          <div className="ds-scroll flex max-h-[60vh] min-h-0 flex-col overflow-y-auto">
            <div id={ASK_ANCHOR} className={cn(ANCHOR, "rounded-2xl")}>
              <AskCard r={r} onAct={follow} />
            </div>
          </div>
        )}
        {!SHOW.agentChat && need && (
          <div className="flex flex-col gap-2">
            {needs.length > 1 && <NeedsPager needs={needs} at={at} onNeed={onNeed} />}
            <div className="ds-scroll flex max-h-[40vh] flex-col overflow-y-auto">
              <div id={NEED_ANCHOR} tabIndex={-1} className={ANCHOR}>
                {need.kind === "issue" ? (
                  <IssueCard key={need.key} row={need.row} r={r} onOpen={onOpen} onAct={follow} />
                ) : (
                  <QuestionCard key={need.key} q={need.q} r={r} onAct={follow} />
                )}
              </div>
            </div>
          </div>
        )}
        {SHOW.agentChat ? (
          <AgentComposer r={r} target={target ?? null} onProduct={onProduct} />
        ) : (
          <Composer r={r}
          target={target ?? null}
          onSteps={onSteps}
          onProduct={onProduct}
          // While IDEEZA AI thinks about a round's answers the box waits, saying so (owner 2026-12-08).
          offWords={held ?? (!r.job && r.ask?.thinking ? "IDEEZA AI is thinking about your answers…" : undefined)}
        />
        )}
        </div>
      </fieldset>
    </>
  );
}

// ───────────────────── what waits on the maker: a DS Banner ─────────────────────

/** The anchor a Review or Answer brings into view and focuses: no look of its own, only the focus ring. */
const ANCHOR = "scroll-mt-[120px] rounded-[var(--radius-lg)] outline-none focus-visible:ring-2 focus-visible:ring-border-focus";

/** "2 of 3 that need you" with ‹ ›: the product's own needs, walked an item at a time. */
function NeedsPager({ needs, at, onNeed }: { needs: Need[]; at: number; onNeed: (key: string) => void }) {
  const n = needs.length;
  return (
    <div className="flex items-center gap-2">
      <span aria-live="polite" className="min-w-0 flex-1 text-sm font-regular text-text-tertiary">
        {`${at + 1} of ${n} that need you`}
      </span>
      <IconButton
        size="sm"
        aria-label="Previous one that needs you"
        icon={<Icon icon={ArrowLeft01Icon} />}
        onClick={() => onNeed(needs[(at - 1 + n) % n].key)}
      />
      <IconButton
        size="sm"
        aria-label="Next one that needs you"
        icon={<Icon icon={ArrowRight01Icon} />}
        onClick={() => onNeed(needs[(at + 1) % n].key)}
      />
    </div>
  );
}

/** Where it is, in quiet ink over the Banner's title: "Board", "Power" (owner 2026-12-05: no "Needs review · " /
 *  "Needs you · " in front; the card holds only the product in view's needs, its tab names the product).
 *  An issue on a piece makes it the way there, "Board ›" (owner 2026-12-06: no third button for it). */
function Kicker({ words, open }: { words: string; open?: { label: string; go: () => void } }) {
  if (!open) return <span className="block text-sm font-regular leading-sm text-text-tertiary">{words}</span>;
  return (
    <span className="block text-sm leading-sm">
      <button type="button" aria-label={open.label} onClick={open.go} className={linkVariants({ size: "sm" })}>
        {words}
        <Icon icon={ArrowRight01Icon} size={12} />
      </button>
    </span>
  );
}

/** The headline and the rest of a check's sentence ("Design rule checks have not run — this build …"). */
function splitLine(text: string): { head: string; rest?: string } {
  const at = text.indexOf(" — ");
  if (at < 0) return { head: text };
  const rest = text.slice(at + 3).trim();
  return {
    head: text.slice(0, at),
    rest: rest.charAt(0).toUpperCase() + rest.slice(1),
  };
}

/** The Banner's choices, two at most (owner 2026-12-06: three buttons made the card messy): one row while both fit,
 *  else both full width, one under the other, the main one on top; never a ragged wrap. In a narrow column the pair
 *  fills the row; from a 480 px card they keep their own widths. The main one (the first child) sits on the right
 *  (owner 2026-12-08: "the action button always on the right"). Each Button gets CHOICE. */
function Choices({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-full [container-type:inline-size]">
      <div className="flex flex-row-reverse flex-wrap gap-2 pt-1">{children}</div>
    </div>
  );
}
const CHOICE = "grow [@container(min-width:480px)]:grow-0";
/** The card above the chat box, compact (owner 2026-12-08: less room around): the DS Banner's own look at 10 / 8 px
 *  inside. Its words read at the conversation's Body 14 (owner 2026-12-09: 12 was too small to read), the headline set
 *  apart by weight alone; the icon sits on the first line, the 12 / 18 kicker ("PCB ›", "Power"). */
const COMPACT_CARD =
  "gap-[var(--spacing-4)] px-[calc(var(--spacing-5)_-_var(--border-width-1))] py-[calc(var(--spacing-4)_-_var(--border-width-1))] text-[length:var(--font-size-md)] leading-md [&>span:first-child]:h-[var(--line-height-sm)]";

// ─────────────────── IDEEZA AI's questions before it draws ───────────────────
// Owner 2026-12-08 (plan AyZJkdXpwW6DLcyHfkrg8s): the questions an idea leaves open, asked the way CLIs ask — one at a
// time with a tab per question (✓ once answered) and Review last; the options as radio rows (checkboxes for extras),
// IDEEZA AI's pick first, marked Recommended and already picked, a line under each on what it changes; "Something
// else…" for your own words. ↑↓ choose, Enter next, ← → the questions, Esc my picks for the rest. Each answer is said
// in the conversation as your message; the chat box answers too.
// Drawn as the plan's picture (owner 2026-12-08: "make it as beautiful as the artifact"; the Banner's info wash, its
// icon and two full-width buttons looked bad): a card of its own on the page's ground with a quiet brand edge, pill
// tabs, the picked option in a brand-tinted box, and one Next on the right (owner: "the action button always on the
// right"), the keys on the left. No "Use my
// picks" button: every question already starts on IDEEZA AI's pick, so Next takes it; Esc stays the keyboard's way to
// take every pick at once.

/** The card's frame: the page's ground inside the column, the brand edge at the DS disabled opacity, radius 2xl. */
const ASK_FRAME =
  "flex flex-col rounded-2xl border border-solid border-[color:color-mix(in_srgb,var(--color-border-brand)_calc(var(--opacity-disabled)*100%),transparent)] bg-bg-page";
/** A picked option's box: the same quiet brand edge on the brand's subtle fill at the DS muted opacity. */
const ASK_PICKED =
  "border-[color:color-mix(in_srgb,var(--color-border-brand)_calc(var(--opacity-disabled)*100%),transparent)] bg-[color:color-mix(in_srgb,var(--color-bg-brand-subtle)_calc(var(--opacity-muted)*100%),transparent)]";

function AskCard({ r, onAct }: { r: Run; onAct: () => void }) {
  const ask = r.ask!;
  const q = ask.at === "plan" ? null : (ask.asked.find((x) => x.id === ask.at) ?? null);
  // The tabs: this round's questions (owner 2026-12-08: four at a time, then it thinks), and one from an earlier round
  // while a Change has it open. No Review: the last answer of a round goes to IDEEZA AI, which thinks about it.
  const tabs = q ? [...ask.round, ...(ask.round.includes(q) ? [] : [q])] : [];
  const go = (id: string) => r.openAsk(id);
  const step = (by: 1 | -1) => {
    const i = tabs.findIndex((t) => t.id === ask.at);
    const to = tabs[Math.min(tabs.length - 1, Math.max(0, i + by))];
    if (to && to.id !== ask.at) go(to.id);
  };
  return (
    <section
      aria-label={q ? "IDEEZA AI's questions" : "The plan"}
      className={ASK_FRAME}
      onKeyDown={(e) => {
        const typing = (e.target as HTMLElement).tagName === "INPUT";
        if (e.key === "Escape" && ask.pending.length) {
          e.preventDefault();
          onAct();
          r.myPicks();
        } else if (!typing && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
          e.preventDefault();
          step(e.key === "ArrowRight" ? 1 : -1);
        }
      }}
    >
      {tabs.length > 0 && <AskTabs tabs={tabs} at={ask.at} answered={(id) => !!ask.answers[id]} onGo={go} />}
      <div className={cn("flex flex-col gap-4 px-6 pb-6", tabs.length ? "pt-4" : "pt-5")}>
        {q ? <AskQuestion key={q.id} r={r} q={q} onAct={onAct} /> : <AskPlan r={r} />}
      </div>
    </section>
  );
}

/** The plan, once nothing more is needed (owner 2026-12-08: "show what is in the plan here — the drone the main product,
 *  the other products, all ticked; untick what you don't want and submit"): a row per product as the questions' own
 *  checkbox rows — the main one always made, each other with why it is there — then Start with its price. The canvas
 *  says the same plan in its words; nothing is drawn or charged before Start. Space ticks a row, Enter starts. */
function AskPlan({ r }: { r: Run }) {
  const ask = r.ask!;
  const name = r.setup?.productName?.trim() || ask.brief.product;
  const several = ask.also.length > 0;
  const chosen = 1 + ask.making.length;
  const short = r.creditsReady && ask.cost > r.balance;
  const list = React.useRef<HTMLDivElement>(null);
  const start = () => {
    if (!short) r.startAsk();
  };
  const keys = [name, ...ask.also.map((c) => c.id)].map((k, i) => (i === 0 ? "__main" : k));
  const move = (from: string, by: 1 | -1) => {
    const i = keys.indexOf(from);
    const to = keys[(i + by + keys.length) % keys.length];
    list.current?.querySelector<HTMLElement>(`[data-key="${to}"]`)?.focus();
  };
  return (
    <>
      <div className="flex flex-col gap-1">
        <h3 className="flex items-center gap-2 text-md font-semibold leading-md text-text-primary">
          <Icon icon={Tick02Icon} size={16} className="text-text-brand" />
          The plan is ready
        </h3>
        <p className="text-md leading-md text-text-secondary">
          {several
            ? "Untick what you don't need. Nothing is drawn or charged until you press Start."
            : "Nothing is drawn or charged until you press Start."}
        </p>
      </div>
      <div
        ref={list}
        role="group"
        aria-label="What I'll make"
        className="-mt-1 flex flex-col gap-1"
        onKeyDown={(e) => {
          const key = (e.target as HTMLElement).dataset.key;
          if (!key) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            move(key, e.key === "ArrowDown" ? 1 : -1);
          } else if (e.key === "Enter") {
            e.preventDefault();
            start();
          }
        }}
      >
        <AskOption
          id="__main"
          multi
          on
          locked
          plain
          focusable
          focusMark={false}
          label={name}
          tag={several ? "Main product" : undefined}
          detail={sentence(r.setup?.productSummary?.trim() || "The product your idea describes.")}
          onPick={() => {}}
        />
        {ask.also.map((c) => {
          const on = !ask.off.includes(c.id);
          return (
            <AskOption
              key={c.id}
              id={c.id}
              multi
              on={on}
              plain
              focusable
              focusMark={false}
              label={c.name}
              detail={sentence(c.why)}
              note={on ? c.because : "Left out: not drawn or charged"}
              onPick={() => r.toggleAlso(c.id)}
            />
          );
        })}
      </div>
      <div className="flex items-center justify-end gap-4">
        {short ? (
          <span className="mr-auto text-sm leading-sm text-text-secondary">{shortWords(chosen, r.balance, r.perProduct)}</span>
        ) : (
          <span className="mr-auto hidden flex-wrap items-center gap-x-2 gap-y-1 text-sm leading-sm text-text-tertiary [@media(pointer:fine)]:flex">
            {several && (
              <>
                <Kbd>Space</Kbd> tick ·{" "}
              </>
            )}
            <Kbd>Enter</Kbd> start
          </span>
        )}
        <Button size="sm" className="shrink-0" data-ask-focus aria-disabled={short || undefined} onClick={start}>
          Start
          <CreditBadge credits={ask.cost} onBrand />
        </Button>
      </div>
    </>
  );
}

const sentence = (text: string) => {
  const t = text.trim();
  if (!t) return t;
  const cap = `${t.charAt(0).toUpperCase()}${t.slice(1)}`;
  return /[.!?]$/.test(cap) ? cap : `${cap}.`;
};

/** The card's tabs, as pills: the one in view on the brand's subtle fill, an answered one with its ✓ in front. */
function AskTabs({
  tabs,
  at,
  answered,
  onGo,
}: {
  tabs: BriefQuestion[];
  at: string;
  answered: (id: string) => boolean;
  onGo: (id: string) => void;
}) {
  const items = tabs.map((t) => ({ id: t.id, label: t.header, done: answered(t.id) }));
  const row = React.useRef<HTMLDivElement>(null);
  // In a narrow column the pills scroll sideways (no bar, as the plan draws them): the one in view is always shown.
  React.useEffect(() => {
    const box = row.current;
    const on = box?.querySelector<HTMLElement>('[aria-current="step"]');
    if (!box || !on) return;
    const left = on.offsetLeft - box.offsetLeft;
    const pad = 8;
    if (left < box.scrollLeft + pad) box.scrollLeft = Math.max(0, left - pad);
    else if (left + on.offsetWidth > box.scrollLeft + box.clientWidth - pad)
      box.scrollLeft = left + on.offsetWidth - box.clientWidth + pad;
  }, [at]);
  return (
    <div
      ref={row}
      role="group"
      aria-label="Questions"
      className="flex gap-1 overflow-x-auto px-5 pt-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {items.map((t) => {
        const on = t.id === at;
        return (
          <button
            key={t.id}
            type="button"
            aria-current={on ? "step" : undefined}
            aria-label={`${t.label}${t.done ? ", answered" : ""}`}
            onClick={() => onGo(t.id)}
            className={cn(
              "inline-flex h-[24px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3 text-sm outline-none transition-colors duration-fast focus-visible:ring-2 focus-visible:ring-border-focus",
              on
                ? "bg-bg-brand-subtle font-semibold text-text-brand"
                : t.done
                  ? "font-regular text-text-primary hover:bg-bg-subtle"
                  : "font-regular text-text-tertiary hover:bg-bg-subtle hover:text-text-primary",
            )}
          >
            {t.done && <Icon icon={Tick02Icon} size={12} className="text-[var(--color-icon-success)]" />}
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

/** A key on the keyboard, in the hint under the options. */
function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex h-[20px] items-center rounded-sm border border-solid border-border px-2 font-mono text-sm font-medium leading-xs text-text-secondary">
      {children}
    </kbd>
  );
}

/** The question in view: its options (the answer already given, else IDEEZA AI's pick, picked), Something else…, and
 *  Next with the keys beside it. */
function AskQuestion({ r, q, onAct }: { r: Run; q: BriefQuestion; onAct: () => void }) {
  const ask = r.ask!;
  const given = ask.answers[q.id];
  const [picked, setPicked] = React.useState<string[]>(() => given?.picked ?? recommendedOf(q));
  const [own, setOwn] = React.useState(given?.other ?? "");
  const [ownOn, setOwnOn] = React.useState(!!given?.other);
  const list = React.useRef<HTMLDivElement>(null);
  const recommended = recommendedOf(q);
  const ready = q.multi ? !ownOn || !!own.trim() : (picked.length > 0 && !ownOn) || (ownOn && !!own.trim());
  const keys = [...q.options.map((o) => o.id), "__own"];
  // The round's last answer (or a Change) goes to IDEEZA AI to think about: "Done", not "Next".
  const last = ask.pending.every((x) => x.id === q.id);

  // On a new question the focus goes to its picked option, if it was on the card already (never out of the chat box).
  React.useEffect(() => {
    const box = list.current;
    const inCard = box?.closest("section")?.contains(document.activeElement);
    if (!box || (!inCard && document.activeElement !== document.body)) return;
    // Only for keys: on a touch screen the focus ring would only make the picked box louder.
    if (window.matchMedia("(pointer: coarse)").matches) return;
    box.querySelector<HTMLElement>('[aria-checked="true"]')?.focus({ preventScroll: true });
  }, []);

  const choose = (id: string) => {
    if (id === "__own") {
      if (q.multi) setOwnOn((v) => !v);
      else {
        setOwnOn(true);
        setPicked([]);
      }
      return;
    }
    if (q.multi) setPicked((was) => (was.includes(id) ? was.filter((x) => x !== id) : [...was, id]));
    else {
      setPicked([id]);
      setOwnOn(false);
    }
  };
  const submit = () => {
    if (!ready) return;
    onAct();
    r.answerAsk(q.id, q.multi || !ownOn ? picked : [], ownOn ? own : undefined);
  };
  const move = (from: string, by: 1 | -1) => {
    const i = keys.indexOf(from);
    const to = keys[(i + by + keys.length) % keys.length];
    if (!q.multi) choose(to);
    list.current?.querySelector<HTMLElement>(`[data-key="${to}"]`)?.focus();
  };

  return (
    <>
      <h3 className="text-md font-semibold leading-md text-text-primary">{q.text}</h3>
      <div
        ref={list}
        role={q.multi ? "group" : "radiogroup"}
        aria-label={q.text}
        className="-mt-1 flex flex-col gap-1"
        onKeyDown={(e) => {
          const key = (e.target as HTMLElement).dataset.key;
          if (!key) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            move(key, e.key === "ArrowDown" ? 1 : -1);
          } else if (e.key === "Enter") {
            e.preventDefault();
            if (!q.multi && key !== picked[0]) choose(key);
            submit();
          } else if (e.key === " " && q.multi) {
            e.preventDefault();
            choose(key);
          }
        }}
      >
        {q.options.map((o) => {
          const on = picked.includes(o.id);
          return (
            <AskOption
              key={o.id}
              id={o.id}
              multi={!!q.multi}
              on={on}
              focusable={q.multi || on || (!picked.length && !ownOn && o.id === q.options[0].id)}
              label={o.label}
              detail={o.detail}
              recommended={recommended.includes(o.id)}
              onPick={() => choose(o.id)}
            />
          );
        })}
        <AskOption
          id="__own"
          multi={!!q.multi}
          on={ownOn}
          focusable={q.multi || ownOn}
          label="Something else…"
          detail={q.multi ? "Add your own." : "Say it in your own words."}
          quiet
          onPick={() => choose("__own")}
        />
        {ownOn && (
          <TextInput
            size="sm"
            autoFocus
            value={own}
            onValueChange={setOwn}
            aria-label={`Your own answer: ${q.text}`}
            placeholder="Type it here"
            containerClassName="ml-[calc(var(--spacing-4)+16px+var(--spacing-4))]"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit();
              }
            }}
          />
        )}
      </div>
      {/* The keys on the left, the action on the right (owner 2026-12-08: "the action button always on the right"). */}
      <div className="flex items-center justify-end gap-4">
        <span className="mr-auto hidden flex-wrap items-center gap-x-2 gap-y-1 text-sm leading-sm text-text-tertiary [@media(pointer:fine)]:flex">
          <Kbd>↑↓</Kbd> choose · <Kbd>Enter</Kbd> {last ? "done" : "next"}
          {ask.pending.length > 0 && (
            <>
              {" · "}
              <Kbd>Esc</Kbd> my picks for the rest
            </>
          )}
        </span>
        <Button size="sm" className="shrink-0" aria-disabled={!ready || undefined} onClick={submit}>
          {last ? "Done" : "Next"}
        </Button>
      </div>
    </>
  );
}

/** One option row: the DS Radio (or Checkbox), its label, Recommended on IDEEZA AI's pick, and what it changes; the
 *  picked one in a brand-tinted box. */
function AskOption({
  id,
  multi,
  on,
  focusable,
  label,
  detail,
  recommended,
  tag,
  note,
  locked,
  focusMark,
  plain,
  quiet,
  onPick,
}: {
  id: string;
  multi: boolean;
  on: boolean;
  /** One Tab stop in a radio group: the picked row. */
  focusable: boolean;
  label: string;
  detail: string;
  recommended?: boolean;
  /** A badge of its own beside the label (the plan's "Main product"). */
  tag?: string;
  /** A last line in the quietest ink (the plan: why a product is there, or that it is left out). */
  note?: string;
  /** Ticked and can't be unticked (the plan's main product). */
  locked?: boolean;
  /** Whether the card's focus lands here when it opens (a question: its picked row; the plan: never, its Start does). */
  focusMark?: boolean;
  /** No box round a ticked row (the plan, owner 2026-12-08: "the colour and borders hit the eye; keep it minimal"):
   *  the tick says it. */
  plain?: boolean;
  /** Something else…: its line in the quietest ink. */
  quiet?: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      role={multi ? "checkbox" : "radio"}
      aria-checked={on}
      aria-disabled={locked || undefined}
      data-key={id}
      data-ask-focus={(focusMark ?? on) || undefined}
      tabIndex={focusable ? 0 : -1}
      onClick={locked ? undefined : onPick}
      className={cn(
        "flex w-full items-start gap-4 rounded-lg border border-solid px-4 py-3 text-left text-md leading-md outline-none transition-colors duration-fast focus-visible:ring-2 focus-visible:ring-border-focus",
        on && !plain ? ASK_PICKED : "border-transparent",
        locked ? "cursor-default" : (!on || plain) && "hover:bg-bg-subtle",
      )}
    >
      <span aria-hidden className="inline-flex h-[var(--line-height-md)] shrink-0 items-center">
        {multi ? <Checkbox size="sm" checked={on} disabled={locked} decorative /> : <Radio size="sm" checked={on} decorative />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className={cn("font-medium", on ? "text-text-primary" : "text-text-secondary")}>{label}</span>
          {recommended && <Badge tone="brand">Recommended</Badge>}
          {tag && <Badge tone="brand">{tag}</Badge>}
        </span>
        <span className={cn(quiet ? "text-text-tertiary" : "text-text-secondary", plain && "line-clamp-2")}>{detail}</span>
        {note && <span className="text-text-tertiary">{note}</span>}
      </span>
    </button>
  );
}

// ─────────────────────────── a question (#6, #7) ────────────────────────────

function QuestionCard({ q, r, onAct }: { q: RunQuestion; r: Run; onAct: () => void }) {
  const [why, setWhy] = React.useState(false);
  const [others, setOthers] = React.useState(false);
  const product = r.job ? r.products.find((p) => p.id === q.productId)?.booked : undefined;
  const redoes = (["parts", "pcb", "wiring", "assembly"] as BuildItemKind[]).filter((k) =>
    product?.items.some((i) => i.kind === k && i.status !== "skipped"),
  );
  const keeps = (["3d", "code"] as BuildItemKind[]).filter((k) => product?.items.some((i) => i.kind === k && i.status !== "skipped"));

  return (
    <section aria-label={`Question about ${q.productName}`}>
      <Banner
        tone="info"
        className={COMPACT_CARD}
        title={
          <>
            {/* With several products the list holds every product's: the kicker names it, as an issue's. */}
            <Kicker words={q.topic} />
            {q.text}
          </>
        }
        action={
          <Choices>
            <Button
              size="sm"
              hierarchy="secondary"
              className={CHOICE}
              onClick={() => {
                onAct();
                r.keepSuggested(q.id);
              }}
            >
              Use this part
              <CreditBadge credits={0} />
            </Button>
            {q.others.length > 0 && (
              <Button size="sm" hierarchy="ghost" className={CHOICE} aria-expanded={others} onClick={() => setOthers((v) => !v)}>
                Pick another part
              </Button>
            )}
          </Choices>
        }
      >
        {/* Under the question, everything at the conversation's own size (Body 14, owner 2026-12-09); the question
            only by its weight since the card went compact (owner 2026-12-08). */}
        <span className="flex flex-col gap-2 text-md leading-md">
          <span>
            {q.suggested.detail}
            {" · "}
            <button type="button" aria-expanded={why} onClick={() => setWhy((v) => !v)} className={linkVariants({ size: "md" })}>
              Why this one?
            </button>
          </span>
          {/* Why, and what waits on the answer, open together: the card stays the question, the part and the choices
              (review 2026-12-06: card and composer took over half the column). */}
          {why && <span>{q.reason}</span>}
          {why && <span className="text-text-tertiary">{q.waits}</span>}
          {others && (
            <span className="flex flex-col gap-4 pt-3">
              <span className="text-text-tertiary">
                Another part redoes {names(redoes)}
                {keeps.length ? ` and keeps the ${names(keeps)}` : ""}.
              </span>
              <ul role="list" className="flex flex-col gap-4">
                {q.others.map((o, i) => (
                  <li key={o.id} className="flex flex-col gap-4">
                    {i > 0 && <Divider />}
                    <span className="flex items-center gap-4">
                      <span className="flex min-w-0 flex-1 flex-col gap-1">
                        <span className="font-medium text-text-primary">{o.name}</span>
                        <span>{o.detail}</span>
                      </span>
                      <Button
                        size="sm"
                        hierarchy="secondary"
                        onClick={() => {
                          onAct();
                          r.pickOther(q.id, o.id);
                        }}
                      >
                        Use this
                        <CreditBadge credits={o.credits} />
                      </Button>
                    </span>
                  </li>
                ))}
              </ul>
            </span>
          )}
        </span>
      </Banner>
    </section>
  );
}

// ─────────────────────────── an issue to review (#15, #17) ───────────────────────────

/** An issue in plain words — where, what is wrong, why, what to do — with what can be done about it:
 *  Fix it (priced: pressing it is the go-ahead, as Pick another part) or keep it as is; its place ("PCB ›") opens it.
 *  A check that hasn't run yet can't be fixed: the PCB's design check runs once the PCB opens, so Open the PCB (with
 *  Got it beside it); another check that hasn't run, Got it alone. Both buttons quiet (owner 2026-12-09): the page's
 *  one primary is Save / Publish. */
function IssueCard({
  row,
  r,
  onOpen,
  onAct,
}: {
  row: IssueRow;
  r: Run;
  onOpen: (productId: string, tab: TabKey) => void;
  onAct: () => void;
}) {
  const plan = r.issueFix(row);
  const piece = row.piece;
  const keep = () => {
    onAct();
    r.keepIssue(row.key);
  };
  const main = plan
    ? {
        label: "Fix it",
        go: () => {
          onAct();
          r.fixIssue(row.key);
        },
      }
    : row.notRun && piece === "pcb"
      ? { label: "Open the PCB", go: () => onOpen(row.productId, "pcb") }
      : { label: "Got it", go: keep };
  const other = plan ? { label: "Keep it as is", go: keep } : main.label === "Open the PCB" ? { label: "Got it", go: keep } : null;
  const { head, rest } = splitLine(row.problem);
  const [more, setMore] = React.useState(false);

  return (
    <section aria-label={`Issue on ${row.productName}`}>
      <Banner
        tone="attention"
        className={COMPACT_CARD}
        title={
          <>
            <Kicker
              words={row.place}
              open={piece ? { label: `Show the ${pieceInSentence(piece)}`, go: () => onOpen(row.productId, piece) } : undefined}
            />
            {head}
          </>
        }
        action={
          <Choices>
            {/* The way forward: Fix it (priced: pressing it is the go-ahead), else Open the PCB for a design check that
                hasn't run (it runs as soon as the PCB is shown; owner 2026-12-09: "Got it" alone left nothing to do
                about it), else Got it. */}
            <Button size="sm" hierarchy="secondary" className={CHOICE} onClick={main.go}>
              {main.label}
              {plan && <CreditBadge credits={plan.credits} />}
            </Button>
            {/* The other way, quiet: keep it as it is (or Got it, beside Open the PCB). */}
            {other && (
              <Button size="sm" hierarchy="ghost" className={CHOICE} onClick={other.go}>
                {other.label}
              </Button>
            )}
          </Choices>
        }
      >
        {/* As the question's: all Body 14, the headline set apart by its weight (owner 2026-12-08 compact, 2026-12-09 14). */}
        <span className="flex flex-col gap-2 text-md leading-md">
          {/* The why in two lines; what to do and what Fix it redoes come with More (review 2026-12-06: the card and
              the composer took over half the column). */}
          <span className="text-text-tertiary">
            {rest && <span className={cn(!more && "line-clamp-2")}>{rest}</span>}
            <button type="button" aria-expanded={more} onClick={() => setMore((v) => !v)} className={linkVariants({ size: "md" })}>
              {more ? "Less" : "More"}
            </button>
          </span>
          {more && (
            <span>
              {row.todo}
              {plan && ` Fix it redoes the ${names(plan.redoes)}${plan.keeps.length ? ` and keeps the ${names(plan.keeps)}` : ""}.`}
            </span>
          )}
        </span>
      </Banner>
    </section>
  );
}

// ─────────────────────────────── the composer (#9) ───────────────────────────

/** The DS Textarea with DS Buttons under it, as the web Messages composer: the quality the next change is
 *  drawn and priced at (#5 #16), Steps and costs (#21), and Send — the brand button once there is something
 *  to send, a quiet icon before (it stays in the tab order and says why). The agent view's extras sit in the same
 *  box (owner 2026-12-06: the chat keeps its design, the extras are added to it): "/" puts a piece in the box as a
 *  tag (D5), Send is Stop while the build works (D8) and "continue" carries it on, and typed words answer what
 *  waits ("ok", another part by name, fix, keep, go) before they become a change. */
function Composer({
  r,
  target,
  onSteps,
  onProduct,
  offWords,
}: {
  r: Run;
  target: Run["products"][number] | null;
  onSteps: () => void;
  /** Off while a piece is edited by hand: the box says why in place of its prompt. */
  offWords?: string;
  /** "/" with several products: another product picked for the next message. */
  onProduct?: (productId: string) => void;
}) {
  const [text, setText] = React.useState("");
  const [held, setHeld] = React.useState<string | null>(null);
  // A part picked in the 3D model of the product in view goes with the next message as a tag (owner 2026-12-06),
  // and so does a piece picked with "/" or a tab's warning (D5).
  const { picked, setPicked, piece, setPiece } = usePartPick();
  const part = picked && target && picked.productId === target.id ? picked : null;
  const pieceTag = piece && target && piece.productId === target.id ? piece.piece : null;
  const slash = React.useRef<HTMLSpanElement>(null);
  // A change still being worked out: Send is Stop until it is priced, as AI chats do.
  const thinking = r.run?.changes.find((c) => c.status === "thinking");
  // IDEEZA AI's questions before the drawing: typed words answer them (ChatGPT's way), nothing else goes yet.
  const asking = !r.job && !!r.ask && r.ask.asked.length > 0;
  const blocked = asking
    ? r.ask!.thinking
      ? "IDEEZA AI is thinking about your answers"
      : undefined
    : !r.job
    ? "Changes open once the build starts"
    : r.paused
      ? "The build is stopped. Say continue to carry on"
      : r.stage === "building"
        ? "Changes open once this build finishes"
        : undefined;
  const words = text.trim();
  // While the build works an empty box offers Stop (D8); typed words still go (an answer, or "continue").
  const stoppable = !!thinking || (r.working && !words);
  const can = !!words && ((asking && !r.ask!.thinking) || (!!target && !thinking && !!r.job));
  const send = () => {
    if (!words) return;
    if (asking) {
      if (r.ask!.thinking) {
        setHeld("IDEEZA AI is thinking about your answers. Your words are kept.");
        return;
      }
      if (r.answerTyped(words)) {
        setText("");
        setHeld(null);
        return;
      }
      setHeld("Press Start on the plan, or name the answer you want instead. Your words are kept.");
      return;
    }
    if (thinking) {
      setHeld("IDEEZA AI is still working out your last change. Your words are kept.");
      return;
    }
    if (!target || !r.job) {
      setHeld(`${!r.job ? "Changes open once the build starts" : "Open a product first: a change is made to one product"}. Your words are kept.`);
      return;
    }
    const took = r.talk(words, { productId: target.id, piece: pieceTag, part });
    if (took === true) {
      setText("");
      setHeld(null);
      if (part) setPicked(null);
      if (pieceTag) setPiece?.(null);
      return;
    }
    setHeld(
      took === "later"
        ? r.paused
          ? "The build is stopped. Say continue to carry on; changes open once it finishes. Your words are kept."
          : "Changes open once this build finishes. Your words are kept."
        : "Nothing is built yet to change. Your words are kept.",
    );
  };
  // "/": the product's pieces (and the products, with several), as the header's tabs name them.
  const items: MenuItem[] = [
    ...agentTabsOf(target).map((t) => ({
      id: `piece-${t.key}`,
      label: t.label,
      icon: <PieceIcon piece={t.key} />,
      selected: pieceTag === t.key,
      onSelect: () => {
        if (target) setPiece?.({ productId: target.id, piece: t.key });
        // Back to the words: the piece is picked to say something about it.
        window.requestAnimationFrame(() => document.getElementById("ai-composer")?.focus());
      },
    })),
    ...(r.products.length > 1
      ? r.products.map((p) => ({
          id: `product-${p.id}`,
          label: p.name,
          hint: "Product",
          icon: <Icon icon={CubeIcon} size={16} />,
          selected: p.id === target?.id,
          onSelect: () => onProduct?.(p.id),
        }))
      : []),
  ];
  const about = part?.name ?? (pieceTag ? (agentTabsOf(target).find((t) => t.key === pieceTag)?.label ?? null) : null);
  const why = asking
    ? words
      ? undefined
      : "Type an answer first"
    : !target
    ? "Open a product first"
    : !r.job
      ? "Changes open once the build starts"
      : words
        ? undefined
        : part?.finding
          ? "Say what to change to fix it"
          : about
          ? `Say what to change on ${about}`
          : "Type a change first";
  const tags =
    part || pieceTag ? (
      <div className="flex flex-wrap gap-2">
        {pieceTag && <PieceTag piece={pieceTag} onDismiss={() => setPiece?.(null)} />}
        {part && <PartTag part={part} onDismiss={() => setPicked(null)} />}
      </div>
    ) : undefined;
  return (
    // The Quality button reads the `composer` container around the card and this box (in the conversation column):
    // in a narrow chat column it folds to its icon so Send always shows (owner 2026-12-06: dragged smaller, "Medium
    // quality" pushed Send out of the box).
    <div className="flex shrink-0 flex-col gap-2">
      <div className="flex flex-col">
        <CreditNotice r={r} />
        <Textarea
          id="ai-composer"
          containerClassName="relative"
          rows={2}
          value={text}
          onValueChange={(v) => {
            // "/" as the first thing typed opens the pieces, as slash menus do.
            if (v === "/" && items.length && !asking) {
              setText("");
              // After the key's own events, or the menu closes as soon as it opens.
              window.setTimeout(() => slash.current?.querySelector("button")?.click(), 0);
              return;
            }
            setText(v);
            if (held) setHeld(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send();
            }
          }}
          aria-label={
            asking
              ? "Answer IDEEZA AI's question"
              : part?.finding
              ? `Ask for a fix: ${about}`
              : about
              ? `Ask for a change to ${about}`
              : target
                ? `Ask for a change to ${target.name}`
                : "Ask for a change: open a product first"
          }
          // Before changes open the box says so itself, instead of looking ready (review 2026-12-06).
          disabled={!!offWords}
          placeholder={
            offWords
              ? offWords
              : asking
                ? r.ask!.done
                  ? "Change an answer in your words, or press Start…"
                  : "Or type your answer…"
              : blocked
                ? `${blocked}…`
                : part?.finding
                  ? "What should change to fix it?"
                  : about
                  ? `What should change on ${about}?`
                  : target
                    ? // The "/" button's use, said where the words go (owner 2026-12-09: "/" alone told a first-timer nothing).
                      items.length > 0
                      ? `Ask for a change to ${target.name}, or type / to pick a piece…`
                      : `Ask for a change to ${target.name}…`
                    : "Open a product to ask for a change to it…"
          }
          // The piece picked with "/" and the part picked in the 3D model, as tags above the words; ✕ takes one off.
          header={tags}
          className="max-h-[160px] resize-none overflow-y-auto pt-[var(--spacing-4)] text-md leading-md"
          // Quality, Steps and costs, "/" and Send sit inside the box, under the words (owner 2026-12-05).
          footer={
            <>
              {/* The quality the next change is drawn and priced at; its card says the price before it runs (#5, #16). */}
              <QualityMenu value={r.changeQuality} onChange={r.setChangeQuality} variant="button" fold />
              {/* The dev flow's build-details button, named (#21). */}
              {r.job && (
                <IconButton
                  size="sm"
                  aria-label="Steps and costs"
                  title="Steps and costs"
                  icon={<Icon icon={CheckListIcon} />}
                  onClick={onSteps}
                />
              )}
              {items.length > 0 && !asking && (
                <span ref={slash} className="inline-flex">
                  <Menu
                    label="Pieces to talk about"
                    items={items}
                    trigger={(props) => (
                      <IconButton
                        {...props}
                        size="sm"
                        aria-label="Pick a piece to talk about"
                        title="Pick a piece ( / )"
                        // The key that opens it, as the icon (the icon set has no slash).
                        icon={
                          <span aria-hidden className="text-sm font-semibold leading-sm">
                            /
                          </span>
                        }
                      />
                    )}
                  />
                </span>
              )}
              <span className="flex-1" />
              {stoppable ? (
                <IconButton
                  type="button"
                  size="sm"
                  hierarchy="secondary"
                  aria-label={thinking ? "Stop working out this change" : "Stop the build"}
                  title="Stop"
                  icon={<Icon icon={StopIcon} />}
                  onClick={() => (thinking ? r.stopChange(thinking.id) : r.stop())}
                />
              ) : (
                <IconButton
                  type="button"
                  size="sm"
                  hierarchy={can ? "primary" : "ghost"}
                  aria-label={why ? `Send — ${why.toLowerCase()}` : "Send"}
                  title={why ?? "Send (Enter)"}
                  aria-disabled={!can || undefined}
                  icon={<Icon icon={SentIcon} />}
                  className={cn(!can && "cursor-default text-[color:var(--color-icon-disabled)] hover:bg-transparent")}
                  onClick={send}
                />
              )}
            </>
          }
        />
      </div>
      {/* Each change shows its price on its own card before it runs (#1 #16); here only what stops a send. */}
      <p role="status" className={cn("text-sm text-text-tertiary", !held && "sr-only")}>
        {held ?? (blocked ? `${blocked}.` : "")}
      </p>
    </div>
  );
}

/** The agent view's chat box (owner 2026-12-06, the dev team's agent screen): one box for everything — a question
 *  to answer ("ok", or another part by name), an issue to fix or keep, "go" for a priced change, "continue" after
 *  Stop, or a change (D6: worked out and priced in the words; nothing is charged before "go"). "/" lists the product's
 *  pieces (and the products, with several) and puts the one picked in the box as a tag (D5); a part picked in the 3D
 *  model rides the same way. Under the words: the quality, then Send — Stop while IDEEZA AI works (D8). */
function AgentComposer({
  r,
  target,
  onProduct,
}: {
  r: Run;
  target: Run["products"][number] | null;
  onProduct?: (productId: string) => void;
}) {
  const [text, setText] = React.useState("");
  const [held, setHeld] = React.useState<string | null>(null);
  const { picked, setPicked, piece, setPiece } = usePartPick();
  const part = picked && target && picked.productId === target.id ? picked : null;
  const pieceTag = piece && target && piece.productId === target.id ? piece.piece : null;
  const slash = React.useRef<HTMLSpanElement>(null);
  const thinking = r.run?.changes.find((c) => c.status === "thinking");
  const words = text.trim();
  // While IDEEZA AI works (a build, a change being worked out), an empty box offers Stop; words can still be sent.
  const stoppable = (r.working || !!thinking) && !words;
  const can = !!words && !!target;
  const send = () => {
    if (!words) return;
    if (!target) {
      setHeld("Pick a product first: a change is made to one product. Your words are kept.");
      return;
    }
    const took = r.talk(words, { productId: target.id, piece: pieceTag, part });
    if (took === true) {
      setText("");
      setHeld(null);
      if (part) setPicked(null);
      if (pieceTag) setPiece?.(null);
      return;
    }
    setHeld(
      took === "later"
        ? r.paused
          ? "The build is stopped. Say continue to carry on; changes open once it finishes. Your words are kept."
          : "Changes open once this build finishes. Your words are kept."
        : "Nothing is built yet to change. Your words are kept.",
    );
  };
  const items: MenuItem[] = [
    ...agentTabsOf(target).map((t) => ({
      id: `piece-${t.key}`,
      label: t.label,
      icon: <PieceIcon piece={t.key} />,
      selected: pieceTag === t.key,
      onSelect: () => {
        if (target) setPiece?.({ productId: target.id, piece: t.key });
        // Back to the words: the piece is picked to say something about it.
        window.requestAnimationFrame(() => document.getElementById("ai-composer")?.focus());
      },
    })),
    ...(r.products.length > 1
      ? r.products.map((p) => ({
          id: `product-${p.id}`,
          label: p.name,
          hint: "Product",
          icon: <Icon icon={CubeIcon} size={16} />,
          selected: p.id === target?.id,
          onSelect: () => onProduct?.(p.id),
        }))
      : []),
  ];
  const placeholder = r.paused
    ? "Stopped. Say continue to carry on…"
    : !r.job
      ? "Ask a question about your idea…"
      : "Ask a question or describe a change · / for a piece";
  const tags =
    part || pieceTag ? (
      <div className="flex flex-wrap gap-2">
        {pieceTag && <PieceTag piece={pieceTag} onDismiss={() => setPiece?.(null)} />}
        {part && <PartTag part={part} onDismiss={() => setPicked(null)} />}
      </div>
    ) : undefined;
  return (
    // The Quality button reads the `composer` container around the card and this box (in the conversation column):
    // in a narrow chat column it folds to its icon so Send always shows (owner 2026-12-06: dragged smaller, "Medium
    // quality" pushed Send out of the box).
    <div className="flex shrink-0 flex-col gap-2">
      <div className="flex flex-col">
        <CreditNotice r={r} />
        <Textarea
          id="ai-composer"
          containerClassName="relative"
          rows={2}
          value={text}
          onValueChange={(v) => {
            // "/" as the first thing typed opens the pieces, as slash menus do.
            if (v === "/" && items.length) {
              setText("");
              // After the key's own events, or the menu closes as soon as it opens.
              window.setTimeout(() => slash.current?.querySelector("button")?.click(), 0);
              return;
            }
            setText(v);
            if (held) setHeld(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send();
            }
          }}
          aria-label={target ? `Message IDEEZA AI about ${target.name}` : "Message IDEEZA AI"}
          placeholder={placeholder}
          header={tags}
          className="max-h-[160px] resize-none overflow-y-auto pt-[var(--spacing-4)] text-md leading-md"
          footer={
            <>
              <QualityMenu value={r.changeQuality} onChange={r.setChangeQuality} variant="button" fold />
              {items.length > 0 && (
                <span ref={slash} className="inline-flex">
                  <Menu
                    label="Pieces to talk about"
                    items={items}
                    trigger={(props) => (
                      <IconButton
                        {...props}
                        size="sm"
                        aria-label="Pick a piece to talk about"
                        title="Pick a piece ( / )"
                        // The key that opens it, as the icon (the icon set has no slash).
                        icon={
                          <span aria-hidden className="text-sm font-semibold leading-sm">
                            /
                          </span>
                        }
                      />
                    )}
                  />
                </span>
              )}
              <span className="flex-1" />
              {stoppable ? (
                <IconButton
                  type="button"
                  size="sm"
                  hierarchy="secondary"
                  aria-label={thinking ? "Stop working out this change" : "Stop the build"}
                  title="Stop"
                  icon={<Icon icon={StopIcon} />}
                  onClick={() => r.stop()}
                />
              ) : (
                <IconButton
                  type="button"
                  size="sm"
                  hierarchy={can ? "primary" : "ghost"}
                  aria-label={can ? "Send" : "Send — type a message first"}
                  title={can ? "Send (Enter)" : "Type a message first"}
                  aria-disabled={!can || undefined}
                  icon={<Icon icon={SentIcon} />}
                  className={cn(!can && "cursor-default text-[color:var(--color-icon-disabled)] hover:bg-transparent")}
                  onClick={send}
                />
              )}
            </>
          }
        />
      </div>
      <p role="status" className={cn("text-sm text-text-tertiary", !held && "sr-only")}>
        {held ?? ""}
      </p>
    </div>
  );
}

function PieceIcon({ piece }: { piece: TabKey }) {
  return <Icon icon={piece === "concept" ? Image01Icon : KIND_ICON[piece as BuildItemKind]} size={16} />;
}

/** About your credits, tucked under the top of the chat box as AI chats warn about usage (owner 2026-12-05:
 *  your credits are in the account menu, so the workspace says nothing of them until they matter): when a
 *  change or a part costs more than you have, when they are out, or when they are at or under your
 *  "Running low at" number (Settings › Plan & pricing). One way out, Buy credits; a paid plan's out also
 *  says when its credits come back. The DS Banner's tones; nothing shows while the credits load. */
function CreditNotice({ r }: { r: Run }) {
  const { lowAt } = useSettings().credits;
  const { hydrated, sub } = useCreatePlan();
  const [now] = React.useState(() => Date.now());
  if (!r.creditsReady) return null;
  // A change or part it can't pay for, the products ticked on the products card (several products), or the
  // first build it can't start (use-run's `short`).
  const need =
    r.shortBy !== null && r.shortBy > r.balance
      ? r.shortBy
      : r.startCost !== null && r.startCost > r.balance
        ? r.startCost
        : r.short && r.perProduct > r.balance
          ? r.perProduct
          : null;
  const out = r.balance < 1;
  if (need === null && !out && !runningLow(r.balance, lowAt)) return null;
  const nextAt = out && hydrated ? nextCreditsAt(sub, now) : null;
  const words =
    need !== null
      ? `This needs ${credits(need)}. You have ${credits(r.balance)}.`
      : out
        ? `You're out of credits.${nextAt !== null ? ` They come back on ${new Date(nextAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}.` : ""}`
        : `Only ${credits(r.balance)} left.`;
  const tone = BANNER_TONES[need !== null || out ? "error" : "attention"];
  return (
    <div
      role="status"
      className={cn(
        // Tucked: its foot runs under the chat box's rounded top, so only the strip above it shows.
        "relative mx-4 -mb-[var(--radius-xl)] flex items-center gap-4 rounded-t-xl border-[length:var(--border-width-1)] border-b-0 border-solid px-6 pb-[calc(var(--spacing-4)+var(--radius-xl))] pt-4",
        tone.box,
      )}
    >
      <span aria-hidden className={cn("inline-flex shrink-0", tone.icon)}>
        <Icon icon={tone.glyph} size={16} />
      </span>
      <p className="min-w-0 flex-1 text-sm leading-sm text-text-primary">{words}</p>
      <BuyCreditsButton
        need={need !== null ? need - r.balance : undefined}
        className={cn(linkVariants({ size: "sm" }), "shrink-0 font-semibold")}
      >
        Buy credits
      </BuyCreditsButton>
    </div>
  );
}

const credits = (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "credit" : "credits"}`;

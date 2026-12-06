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
import { ArrowLeft01Icon, ArrowRight01Icon, CheckListIcon, SentIcon, SidebarLeft01Icon, StopIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { BANNER_TONES, Banner, Button, Divider, IconButton, Textarea, linkVariants } from "@/components/ideeza";
import { cn } from "@/lib/utils";
import { CreditBadge } from "@/components/credits/credit-badge";
import { BuyCreditsButton } from "@/components/credits/buy-credits";
import { useCreatePlan } from "@/lib/create/plan";
import { nextCreditsAt } from "@/lib/create/plans";
import { runningLow } from "@/lib/create/credit-limits";
import { useSettings } from "@/lib/settings/use-settings";
import { QualityMenu } from "@/components/create/quality-menu";
import type { BuildItemKind } from "@/lib/create/history";
import { PIECE_NAME, type IssueRow } from "@/lib/ai-run/status";
import type { RunQuestion, TabKey } from "@/lib/ai-run/store";
import { currentNeedOf, type Need } from "./needs";
import { Conversation, PartTag } from "./turns";
import { usePartPick } from "./part-pick";
import type { Run } from "./use-run";
import type { ReviewAt } from "./types";

const names = (kinds: BuildItemKind[]) => {
  const n = kinds.map((k) => PIECE_NAME[k]);
  return n.length <= 1 ? n.join("") : `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}`;
};

/** The card pinned above the composer: one item of the list of what needs you at a time (needs.ts). */
export const NEED_ANCHOR = "ai-need";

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
}: {
  r: Run;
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
      <header className="hidden h-[48px] shrink-0 items-center gap-4 border-b border-solid border-border pl-[var(--spacing-9)] pr-4 md:flex">
        <h2 className="min-w-0 flex-1 truncate text-md font-semibold text-text-primary">IDEEZA AI</h2>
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
        // back, so they sit 18 px off both edges as the head and the composer do.
        className="ds-scroll relative min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable]"
      >
        <section
          aria-label="Conversation with IDEEZA AI"
          className="px-[var(--spacing-9)] py-[var(--spacing-9)] [@media(pointer:fine)]:pr-[var(--spacing-5)]"
        >
          <ol role="log" aria-live="polite" className="flex flex-col gap-10">
            <Conversation r={r} acts={acts} />
          </ol>
        </section>
      </div>
      <div className="flex shrink-0 flex-col gap-6 border-t border-solid border-border px-7 py-7">
        {/* What the product in view needs from you stays in sight above the composer, where the dev flow keeps its
            card (#6, #7, #17): one item at a time, "1 of 2" with ‹ › when there are more. */}
        {need && (
          <div className="flex flex-col gap-3">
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
        <Composer r={r} target={target ? { id: target.id, name: target.name } : null} onSteps={onSteps} />
      </div>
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
  if (!open) return <span className="block text-sm font-regular text-text-tertiary">{words}</span>;
  return (
    <span className="block">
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
 *  fills the row; from a 480 px card they keep their own widths. Each Button gets CHOICE. */
function Choices({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-full [container-type:inline-size]">
      <div className="flex flex-wrap gap-4 pt-3">{children}</div>
    </div>
  );
}
const CHOICE = "grow [@container(min-width:480px)]:grow-0";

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
              <Button size="sm" hierarchy="secondary" className={CHOICE} aria-expanded={others} onClick={() => setOthers((v) => !v)}>
                Pick another part
              </Button>
            )}
          </Choices>
        }
      >
        <span className="flex flex-col gap-2">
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
 *  Fix it (priced: pressing it is the go-ahead, as Pick another part) or keep it as is; its place ("Board ›") opens it.
 *  A check that hasn't run yet can't be fixed: Got it. */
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
  const { head, rest } = splitLine(row.problem);
  const [more, setMore] = React.useState(false);

  return (
    <section aria-label={`Issue on ${row.productName}`}>
      <Banner
        tone="attention"
        title={
          <>
            <Kicker
              words={row.place}
              open={piece ? { label: `Show the ${PIECE_NAME[piece].toLowerCase()}`, go: () => onOpen(row.productId, piece) } : undefined}
            />
            {head}
          </>
        }
        action={
          <Choices>
            {plan ? (
              <Button
                size="sm"
                className={CHOICE}
                onClick={() => {
                  onAct();
                  r.fixIssue(row.key);
                }}
              >
                Fix it
                <CreditBadge credits={plan.credits} onBrand />
              </Button>
            ) : (
              <Button
                size="sm"
                className={CHOICE}
                onClick={() => {
                  onAct();
                  r.keepIssue(row.key);
                }}
              >
                Got it
              </Button>
            )}
            {plan && (
              <Button
                size="sm"
                hierarchy="secondary"
                className={CHOICE}
                onClick={() => {
                  onAct();
                  r.keepIssue(row.key);
                }}
              >
                Keep it as is
              </Button>
            )}
          </Choices>
        }
      >
        <span className="flex flex-col gap-2">
          {/* The why in two lines; what to do and what Fix it redoes come with More (review 2026-12-06: the card and
              the composer took over half the column). */}
          <span className="text-text-tertiary">
            {rest && <span className={cn(!more && "line-clamp-2")}>{rest}</span>}
            <button type="button" aria-expanded={more} onClick={() => setMore((v) => !v)} className={linkVariants({ size: "sm" })}>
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
 *  to send, a quiet icon before (it stays in the tab order and says why). */
function Composer({ r, target, onSteps }: { r: Run; target: { id: string; name: string } | null; onSteps: () => void }) {
  const [text, setText] = React.useState("");
  const [held, setHeld] = React.useState<string | null>(null);
  // A part picked in the 3D model of the product in view goes with the next message as a tag (owner 2026-12-06).
  const { picked, setPicked } = usePartPick();
  const part = picked && target && picked.productId === target.id ? picked : null;
  // A change still being worked out: Send is Stop until it is priced, as AI chats do.
  const thinking = r.run?.changes.find((c) => c.status === "thinking");
  const blocked = !r.job
    ? "Changes open once the build starts"
    : r.stage === "building"
      ? "Changes open once this build finishes"
      : undefined;
  const words = text.trim();
  const can = !!words && !blocked && !!target && !thinking;
  const send = () => {
    if (!words) return;
    if (thinking) {
      setHeld("IDEEZA AI is still working out your last change. Your words are kept.");
      return;
    }
    if (!target || blocked) {
      setHeld(`${blocked ?? "Open a product first: a change is made to one product"}. Your words are kept.`);
      return;
    }
    r.propose(words, target.id, part);
    setText("");
    setHeld(null);
    if (part) setPicked(null);
  };
  const why =
    blocked ?? (!target ? "Open a product first" : words ? undefined : part ? `Say what to change on ${part.name}` : "Type a change first");
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col">
        <CreditNotice r={r} />
        <Textarea
          id="ai-composer"
          containerClassName="relative"
          rows={2}
          value={text}
          onValueChange={(v) => {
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
            part
              ? `Ask for a change to ${part.name}`
              : target
                ? `Ask for a change to ${target.name}`
                : "Ask for a change: open a product first"
          }
          // Before changes open the box says so itself, instead of looking ready (review 2026-12-06).
          placeholder={
            blocked
              ? `${blocked}…`
              : part
                ? `What should change on ${part.name}?`
                : target
                  ? `Ask for a change to ${target.name}…`
                  : "Open a product to ask for a change to it…"
          }
          // The part picked in the 3D model, as a tag above the words; ✕ takes it off (and out of the model).
          header={part ? <PartTag part={part} onDismiss={() => setPicked(null)} /> : undefined}
          className="max-h-[200px] resize-none overflow-y-auto"
          // Quality, Steps and costs and Send sit inside the box, under the words (owner 2026-12-05).
          footer={
            <>
              {/* The quality the next change is drawn and priced at; its card says the price before it runs (#5, #16). */}
              <QualityMenu value={r.changeQuality} onChange={r.setChangeQuality} variant="button" />
              {/* The dev flow's build-details button, named (#21). */}
              {r.job && (
                <IconButton
                  size="md"
                  aria-label="Steps and costs"
                  title="Steps and costs"
                  icon={<Icon icon={CheckListIcon} />}
                  onClick={onSteps}
                />
              )}
              <span className="flex-1" />
              {thinking ? (
                <IconButton
                  type="button"
                  size="md"
                  hierarchy="secondary"
                  aria-label="Stop working out this change"
                  title="Stop"
                  icon={<Icon icon={StopIcon} />}
                  onClick={() => r.stopChange(thinking.id)}
                />
              ) : (
                <IconButton
                  type="button"
                  size="md"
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
  // A change or part it can't pay for, or the first build it can't start (use-run's `short`).
  const need = r.shortBy !== null && r.shortBy > r.balance ? r.shortBy : r.short && r.perProduct > r.balance ? r.perProduct : null;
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

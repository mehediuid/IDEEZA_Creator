"use client";

// What the journey's pill opens (the web popover, the phone sheet): the gift stage's head with the
// reward path (150 · Stage 2 · 200 · Stage 4 · 500), whose five stages are tabs: each
// opens its three steps below, so a user can look at any stage (owner 2026-12-14). A stage opens
// once the one before it is done; a locked one shows what it holds, greyed, with a lock. It opens on
// the stage the user is on. Right after a claim the head celebrates the prize.
// Words in English, as the app's; DS tokens only, on the pill's gift stage (.ix-offer-stage).

import * as React from "react";
import Link from "next/link";
import { GiftIcon, SquareLock02Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { buttonVariants } from "@/components/ideeza";
import { COUPON_COMES, COUPON_WORDS, FOUNDING_BADGE, PRIZE_LASTS, couponCheckoutHref, couponLastDay, prizeLastsLine, reportedLineOf, roomLineOf } from "@/lib/journey/rewards";
import {
  JOURNEY_SIGNUP,
  JOURNEY_STAGES,
  complete,
  haveOf,
  isOpen,
  journeyHeadline,
  nextPrizeStage,
  settledOf,
  stepTitle,
  type JourneyFacts,
  type JourneyPickTrack,
  type JourneyStage,
  type JourneyStep,
} from "@/lib/journey/steps";
import { cn } from "@/lib/utils";
import type { Journey } from "./use-journey";

export const ON_STAGE = "text-[color:var(--color-white)]";
export const ON_STAGE_SOFT = "text-[color:color-mix(in_srgb,var(--color-white)_calc(var(--opacity-overlay)*100%),transparent)]";
const ON_STAGE_FAINT = "text-[color:color-mix(in_srgb,var(--color-white)_calc(var(--opacity-disabled)*100%),transparent)]";
const GLASS =
  "bg-[color:color-mix(in_srgb,var(--color-white)_calc(var(--opacity-pressed)*100%),transparent)] ring-[length:var(--border-width-1)] ring-inset ring-[color:var(--color-glass-border-default)]";
export const DISPLAY = "font-[family-name:var(--font-family-display)] font-extrabold";
/** A stage's mark under the pointer: its ring and icon light up (the tab itself draws no box). */
const NODE_HOVER =
  "transition-colors duration-interaction group-hover:text-[color:var(--color-white)] group-hover:ring-[color:color-mix(in_srgb,var(--color-white)_calc(var(--opacity-overlay)*100%),transparent)]";

/** A step's button: a page to go to (with a line of what to do there), the prompt box to focus, or
 *  (on the phone) a step only the website has a screen for. */
export type JourneyAction = { label: string; href: string; how?: string } | { label: string; focus: true } | { label: string; web: true };

/** Where a step's button goes. `phone`: the phone app's own screens. A step about one of the user's
 *  projects goes to My projects, where the user picks which one, since any of them counts (owner
 *  2026-12-15: "with 3 projects, which one would I take? send me to My projects"); a line under the
 *  button says what to do there. */
export function actionOf(step: JourneyStep, f: JourneyFacts, phone: boolean): JourneyAction {
  // Nothing built yet, or every built project already counted: the next step starts with an idea.
  const idea: JourneyAction = { label: f.builtInOneProject > 0 ? "Start a new idea" : "Write your idea", focus: true };
  const webOnly = (label: string): JourneyAction => ({ label, web: true });
  const myProjects = (track: JourneyPickTrack, how: string): JourneyAction =>
    f.picks[track].length === 0 ? idea : { label: "Choose a project", href: phone ? "/m/projects" : "/projects", how };
  switch (step.track) {
    case "build":
      return step.goal === 1 ? idea : myProjects("build", "Open a project, then Add a product.");
    case "share":
      return myProjects("share", phone ? "Open a project, then ⋯ › Share to Feed." : "Open a project, then ⋯ › Share to Innovations.");
    case "public":
      return myProjects("public", phone ? "Open a project, then Earn › Sell." : "Open a project, then Publish, or Earn › Sell.");
    case "profile":
      return { label: "Complete your profile", href: phone ? "/m/profile/edit" : "/creators/me?edit=1" };
    case "businessPlan":
      if (phone) return f.picks.businessPlan.length > 0 ? webOnly("Write a business plan") : idea;
      return myProjects("businessPlan", "Open a project, then Earn › Business plan.");
    case "comment":
      return { label: "Find a project to comment on", href: phone ? "/m" : "/innovations" };
    case "network":
      return myProjects("network", phone ? "Open a project, then Network." : "Open a project, then its Network tab.");
    case "quote":
      return phone ? webOnly("Ask for a quote") : myProjects("quote", "Open a project, then ⋯ › Send to manufacturing.");
    case "pictures":
      if (phone) return f.picks.pictures.length > 0 ? webOnly("Add your own pictures") : idea;
      return myProjects("pictures", "Open a project, then its Media tab.");
  }
}

/** The pill's border: a quiet ring with a light running round it at an even pace (an outline of the
 *  pill with pathLength 100, so a dash is the same share of any width): a tail that brightens in
 *  steps, and a white head with its own small light. `radius` = half the pill's height less half
 *  the line. Styles: .ix-journey-orbit in globals.css. */
export function OrbitBorder({ radius }: { radius: number }) {
  const outline = (l: number | null, className?: string) => (
    <rect
      key={l ?? "base"}
      className={className}
      data-l={l ?? undefined}
      width="100%"
      height="100%"
      rx={radius}
      pathLength={100}
    />
  );
  return (
    <>
      <svg aria-hidden className="ix-journey-orbit">
        {outline(null, "ix-journey-orbit-base")}
        {TAIL.map((l) => outline(l))}
      </svg>
      <svg aria-hidden className="ix-journey-orbit ix-journey-orbit-head-light">
        {outline(2, "ix-journey-orbit-head")}
      </svg>
    </>
  );
}

/** The tail's strokes, longest first; laid over each other they brighten towards the head. */
const TAIL = [40, 33, 27, 21, 16, 11, 7, 4] as const;

/** The ring round the coin: how far the stage is. */
export function Ring({ part, size, className, children }: { part: number; size: number; className?: string; children?: React.ReactNode }) {
  const r = size / 2 - 2;
  const c = 2 * Math.PI * r;
  return (
    <span className={cn("relative inline-flex shrink-0 items-center justify-center", className)} style={{ width: size, height: size }}>
      <svg aria-hidden viewBox={`0 0 ${size} ${size}`} width={size} height={size} className="absolute inset-0">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeOpacity={0.28} strokeWidth={2.5} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeDasharray={`${c * Math.max(0.02, Math.min(1, part))} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      {children}
    </span>
  );
}

/** The five stages, evenly across the path (percent of its width); the ends
 *  leave room for a tab's half width. Joining is Stage 1's first line, ticked (owner 2026-12-14),
 *  not a stop. */
const STOPS = [11, 30.5, 50, 69.5, 89] as const;
/** The path's line runs at this height; every stop's mark is centred on it. */
const LINE = 28;

type Settled = (s: JourneyStage) => boolean;

/** The five stages, the line filled as far as the user has come. The stages are tabs:
 *  each shows its steps below (←/→ move between them). A prize stage shows its credits; a stage
 *  without one is a small mark. */
function RewardPath({
  facts,
  settled,
  current,
  selected,
  onSelect,
  tabId,
  panelId,
}: {
  facts: JourneyFacts;
  settled: Settled;
  current: JourneyStage | null;
  selected: JourneyStage;
  onSelect: (s: JourneyStage) => void;
  tabId: (s: JourneyStage) => string;
  panelId: string;
}) {
  const tabs = React.useRef<Array<HTMLButtonElement | null>>([]);
  const i = current ? JOURNEY_STAGES.indexOf(current) : JOURNEY_STAGES.length - 1;
  const part = current ? current.steps.filter((s) => s.done(facts)).length / current.steps.length : 1;
  // The line runs from Stage 1 and fills towards the stage the user is on as its steps get done.
  const fill = !current ? STOPS[STOPS.length - 1] : i === 0 ? STOPS[0] : STOPS[i - 1] + (STOPS[i] - STOPS[i - 1]) * part;
  const move = (e: React.KeyboardEvent, k: number) => {
    const to = e.key === "ArrowRight" ? k + 1 : e.key === "ArrowLeft" ? k - 1 : e.key === "Home" ? 0 : e.key === "End" ? JOURNEY_STAGES.length - 1 : null;
    if (to === null) return;
    e.preventDefault();
    const n = (to + JOURNEY_STAGES.length) % JOURNEY_STAGES.length;
    onSelect(JOURNEY_STAGES[n]);
    tabs.current[n]?.focus();
  };
  const last = STOPS[STOPS.length - 1];
  return (
    // The path reaches a little into the head's side padding, so the picked stage's box keeps
    // clear of its neighbours' marks on a phone too.
    <div className="relative -mx-6 mt-5 h-[104px]">
      <span aria-hidden className="absolute h-[var(--border-width-3)] rounded-full bg-[color:color-mix(in_srgb,var(--color-white)_calc(var(--opacity-pressed)*100%),transparent)]" style={{ left: `${STOPS[0]}%`, right: `${100 - last}%`, top: LINE - 1.5 }} />
      <span aria-hidden className="absolute h-[var(--border-width-3)] rounded-full bg-[color:var(--color-white)]" style={{ left: `${STOPS[0]}%`, width: `${fill - STOPS[0]}%`, top: LINE - 1.5 }} />
      <div role="tablist" aria-label="Stages" className="absolute inset-0">
        {JOURNEY_STAGES.map((s, k) => {
          const done = settled(s);
          const cur = s === current;
          const on = s === selected;
          const locked = !isOpen(s, facts);
          const prize = s.prize > 0;
          const icon = done ? Tick02Icon : locked ? SquareLock02Icon : GiftIcon;
          return (
            <button
              key={s.n}
              ref={(el) => {
                tabs.current[k] = el;
              }}
              type="button"
              role="tab"
              id={tabId(s)}
              aria-selected={on}
              aria-controls={panelId}
              aria-label={`Stage ${s.n}${prize ? `, ${s.prize} credits` : ", no prize"}${locked ? ", locked" : done ? ", done" : ""}`}
              tabIndex={on ? 0 : -1}
              onClick={() => onSelect(s)}
              onKeyDown={(e) => move(e, k)}
              className={cn(
                "group absolute flex -translate-x-1/2 flex-col items-center rounded-xl pb-3 pt-3 transition-colors duration-interaction focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-white)]",
                // One width for every stage, so a picked stage's box has the same room round its name.
                "w-[64px] px-2",
                // Only the picked stage has a box: five 64 px boxes leave 1 px between them on the web
                // and overlap on a phone, so a hovered box sat glued to the picked one (owner 2026-12-14).
                // Hover lights the stage's mark and name instead.
                on && GLASS,
              )}
              style={{ left: `${STOPS[k]}%`, top: LINE - 26 }}
            >
              <span className="flex h-[40px] items-center justify-center">
                <span
                  className={cn(
                    "inline-flex items-center justify-center rounded-full",
                    !prize
                      ? cn("size-[24px]", done ? "bg-[color:var(--color-button-inverse-bg)] text-[color:var(--color-button-inverse-text)]" : cn(GLASS, NODE_HOVER, cur ? ON_STAGE : ON_STAGE_SOFT))
                      : cur
                        ? "ix-journey-node size-[40px] bg-[color:var(--color-button-inverse-bg)] text-[color:var(--color-button-inverse-text)]"
                        : done
                          ? "size-[32px] bg-[color:var(--color-button-inverse-bg)] text-[color:var(--color-button-inverse-text)]"
                          : cn("size-[32px]", GLASS, NODE_HOVER, ON_STAGE_SOFT),
                  )}
                >
                  {prize || done || locked ? <Icon icon={icon} size={!prize ? 12 : cur ? 20 : 16} /> : <span aria-hidden className="size-[6px] rounded-full bg-current" />}
                </span>
              </span>
              {prize ? (
                <span className={cn(DISPLAY, "mt-1 leading-sm", cur ? "text-lg" : "text-md", on || cur || done ? ON_STAGE : ON_STAGE_SOFT)}>{s.prize}</span>
              ) : (
                // The prize line's height, so every stage's name sits on one line.
                <span aria-hidden className={cn(DISPLAY, "invisible mt-1 text-md leading-sm")}>
                  0
                </span>
              )}
              {/* Five names don't fit side by side in a 300 px path: the picked stage is spelled out, the
                  others keep their number (each tab's own name says "Stage n" to a screen reader). */}
              <span aria-hidden className={cn("whitespace-nowrap text-sm leading-xs", on ? cn(ON_STAGE, "font-semibold") : ON_STAGE_FAINT, !on && "group-hover:text-[color:var(--color-white)]")}>
                {on ? `Stage ${s.n}` : s.n}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** What a stage gives, in one line under its name. */
function givesOf(s: JourneyStage): string {
  if (s.prize <= 0) {
    const next = nextPrizeStage(s.n);
    return next ? `No prize here. It opens Stage ${next.n}: ${next.prize} credits.` : "No prize here.";
  }
  if (s.feeFree) return `${s.prize} credits, and no IDEEZA fee on your first sale`;
  if (s.badge) return `${s.prize} credits, and a ${FOUNDING_BADGE} badge on your profile`;
  return `${s.prize} credits`;
}

export function JourneyPanel({
  journey,
  celebrate,
  phone,
  onAct,
  onClaim,
  onClose,
  headingId,
}: {
  journey: Journey;
  /** The stage just claimed: the head celebrates it. */
  celebrate: JourneyStage | null;
  phone: boolean;
  /** A step's button was used (the host closes, and focuses the prompt box for a "focus" one). */
  onAct: (a: JourneyAction) => void;
  /** Claim the prize of a stage whose three steps are done. */
  onClaim: (stage: JourneyStage) => void;
  onClose: () => void;
  headingId?: string;
}) {
  const { facts, now } = journey;
  const rec = journey.record;
  const settled: Settled = rec ? settledOf(rec, facts) : () => false;
  // Where the user is: a finished stage waiting for its claim first; right after a claim, the next.
  const home = (celebrate ? null : now.claimable) ?? now.stage;
  const current = settled(home) ? null : home;
  // The stage picked on the path; a claim starts the view again on where the user is.
  const [viewing, setViewing] = React.useState<{ stage: JourneyStage; after: JourneyStage | null } | null>(null);
  const selected = viewing && viewing.after === celebrate ? viewing.stage : home;
  const uid = React.useId();
  const panelId = `${uid}-stage`;
  const tabId = (s: JourneyStage) => `${uid}-tab-${s.n}`;

  const locked = !isOpen(selected, facts);
  const done = settled(selected);
  const prize = selected.prize > 0;
  const left = selected.steps.filter((st) => !st.done(facts)).length;
  const next = selected.steps.find((st) => !st.done(facts)) ?? null;
  const ready = !locked && !done && prize && complete(selected, facts);
  const action = !locked && !done && next ? actionOf(next, facts, phone) : null;
  const status = locked
    ? "Locked"
    : done
      ? !prize
        ? "Done"
        : rec?.claimed[selected.n] != null
          ? "Claimed"
          : "Done earlier"
      : ready
        ? "Ready to claim"
        : left === 1
          ? "Almost there: 1 step left"
          : `${left} steps left`;
  const opens = !prize && done && !locked ? `Stage ${selected.n} done. Stage ${selected.n + 1} is open.` : null;
  const finished = !!celebrate && now.finished;
  const head = journeyHeadline(now);
  const coupon = selected.coupon && !locked ? journey.coupon : null;
  const claimedAt = rec?.claimed[selected.n];
  // A prize's credits last 12 months from the claim (owner 2026-12-16): said beside the prize.
  const lasts = !prize ? null : claimedAt != null ? prizeLastsLine(selected.prize, claimedAt) : done ? null : PRIZE_LASTS;
  // "Needs room for 4 published projects. Free has 3.": a fact about the step, never a nudge.
  const room = done ? null : roomLineOf(selected, journey.plan);
  const reported = done ? null : reportedLineOf(selected, facts.reported);

  return (
    <div className="flex flex-col">
      <div className={cn("ix-offer-stage relative px-10 pb-4 pt-10", ON_STAGE, phone ? "rounded-xl" : "rounded-t-xl")}>
        {celebrate ? (
          <>
            <p className={cn("m-0 text-sm", ON_STAGE_SOFT)}>
              Stage {celebrate.n} done{celebrate.badge ? ` · ${FOUNDING_BADGE} badge added to your profile` : ""}
            </p>
            <p id={headingId} className="m-0 text-md font-semibold leading-md">
              <span className={cn(DISPLAY, "text-4xl tracking-close")}>+{celebrate.prize}</span> AI credits
              added
            </p>
          </>
        ) : (
          <>
            <p className={cn("m-0 text-sm", ON_STAGE_SOFT)}>{phone ? `Stage ${home.n} of ${JOURNEY_STAGES.length}` : `Creator journey · Stage ${home.n} of ${JOURNEY_STAGES.length}`}</p>
            <p id={headingId} className="m-0 text-md font-semibold leading-md">
              <span className={cn(DISPLAY, "text-xl")}>{head.n.toLocaleString("en-US")}</span>{" "}
              {head.more ? "more AI credits are waiting for you" : `AI credits · ${JOURNEY_SIGNUP} already yours from sign-up`}
            </p>
          </>
        )}
        <RewardPath facts={facts} settled={settled} current={current} selected={selected} onSelect={(stage) => setViewing({ stage, after: celebrate })} tabId={tabId} panelId={panelId} />
      </div>

      <div className={cn("flex flex-col", phone ? "px-2 pb-2 pt-10" : "bg-bg-surface p-10")}>
        <section id={panelId} role="tabpanel" aria-labelledby={tabId(selected)} className="flex flex-col">
          <div className="flex items-baseline justify-between gap-6">
            <p className="m-0 text-md leading-md text-text-primary">
              <span className="font-semibold">Stage {selected.n}</span> · {selected.name}
            </p>
            <span className={cn("shrink-0 text-sm", done || locked ? "text-text-tertiary" : "font-semibold text-text-brand")}>{status}</span>
          </div>
          <p className="m-0 text-sm leading-xs text-text-tertiary">{givesOf(selected)}</p>
          {lasts && <p className="m-0 text-sm leading-xs text-text-tertiary">{lasts}</p>}
          {selected.coupon && locked && <p className="m-0 text-sm leading-xs text-text-tertiary">{COUPON_COMES}</p>}
          <ul className="m-0 mt-6 flex list-none flex-col gap-4 p-0">
            {/* Joining is Stage 1's first line, always done (sign-up's credits are already theirs);
                it isn't one of the three steps the stage counts. */}
            {selected.n === 1 && (
              <li className="flex items-start gap-4">
                <span className="inline-flex h-[20px] w-[18px] shrink-0 items-center justify-center">
                  <Icon icon={Tick02Icon} size={18} className="text-icon-brand" />
                </span>
                <span className="min-w-0 flex-1 text-md leading-md text-text-tertiary line-through">
                  <span className="sr-only">Done: </span>
                  Join IDEEZA
                </span>
              </li>
            )}
            {selected.steps.map((st) => {
              // A locked stage shows what it holds, but nothing as done yet: it counts once it opens.
              const isDone = !locked && st.done(facts);
              const cur = !locked && !done && st === next;
              const have = Math.min(haveOf(st.track, facts), st.goal);
              return (
                <li key={st.id} className="flex items-start gap-4">
                  <span className="inline-flex h-[20px] w-[18px] shrink-0 items-center justify-center">
                    {isDone || cur ? (
                      <Icon icon={isDone ? Tick02Icon : GiftIcon} size={18} className="text-icon-brand" />
                    ) : (
                      <span aria-hidden className="size-[14px] rounded-full border-[length:var(--border-width-1-5)] border-solid border-border-strong" />
                    )}
                  </span>
                  <span
                    className={cn(
                      "min-w-0 flex-1 text-md leading-md",
                      locked ? "text-text-tertiary" : isDone ? "text-text-tertiary line-through" : "text-text-primary",
                      cur && "font-semibold",
                    )}
                  >
                    <span className="sr-only">{locked ? "Locked: " : isDone ? "Done: " : cur ? "Next: " : "To do: "}</span>
                    {stepTitle(st, phone)}
                  </span>
                  {!locked && !isDone && st.goal > 1 && (
                    <span className="shrink-0 text-sm leading-md text-text-tertiary">
                      {have} of {st.goal}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          {room && <p className="m-0 mt-5 text-sm leading-xs text-text-secondary">{room}</p>}
          {reported && <p className="m-0 mt-5 text-sm leading-xs text-text-secondary">{reported}</p>}
          {/* Stages open one after another, so a locked stage names the one right before it (owner
              2026-12-14: the old line named Stage 1 under every locked stage). */}
          {locked && selected.n > 1 && (
            <p className="m-0 mt-5 flex items-center gap-3 text-sm leading-xs text-text-tertiary">
              <Icon icon={SquareLock02Icon} size={14} className="shrink-0 text-icon-secondary" />
              Opens when Stage {selected.n - 1} is done.
            </p>
          )}
          {opens && <p className="m-0 mt-5 text-sm font-semibold leading-xs text-text-brand">{opens}</p>}
          {selected.feeFree && journey.feeFree && (
            <p className="m-0 mt-5 text-sm leading-xs text-text-secondary">
              {journey.feeFree === "waiting" ? "Your next sale keeps the whole price: IDEEZA takes no fee from it." : "Your first sale kept the whole price: no IDEEZA fee."}
            </p>
          )}
          {coupon && (
            <div className="mt-6 flex flex-col gap-2 rounded-xl border border-dashed border-border-strong p-6">
              <p className="m-0 text-sm leading-xs text-text-tertiary">Your coupon · until {couponLastDay(coupon)}</p>
              <p className="m-0 text-md leading-md text-text-primary">
                <span className="font-semibold">{coupon.code}</span> · {COUPON_WORDS}
              </p>
              <Link href={couponCheckoutHref()} onClick={() => onAct({ label: "Use it", href: couponCheckoutHref() })} className="self-start text-sm font-semibold leading-md text-text-link hover:text-text-link-hover">
                Use it
              </Link>
            </div>
          )}
          {ready ? (
            <button type="button" onClick={() => onClaim(selected)} className={cn(buttonVariants({ hierarchy: "primary", size: "lg" }), "mt-6 w-full")}>
              Claim {selected.prize} credits
            </button>
          ) : action ? (
            "href" in action ? (
              <>
                <Link href={action.href} onClick={() => onAct(action)} className={cn(buttonVariants({ hierarchy: "primary", size: "lg" }), "mt-6 w-full")}>
                  {action.label}
                </Link>
                {action.how && <p className="m-0 mt-3 text-center text-sm leading-xs text-text-tertiary">{action.how}</p>}
              </>
            ) : "web" in action ? (
              <p className="m-0 mt-6 text-sm leading-xs text-text-tertiary">{action.label} on the IDEEZA website, on a computer.</p>
            ) : (
              <button type="button" onClick={() => onAct(action)} className={cn(buttonVariants({ hierarchy: "primary", size: "lg" }), "mt-6 w-full")}>
                {action.label}
              </button>
            )
          ) : null}
        </section>
        {finished && (
          <button type="button" onClick={onClose} className={cn(buttonVariants({ hierarchy: "secondary", size: "lg" }), "mt-6 w-full")}>
            Close
          </button>
        )}
        <div className="mt-6 flex items-center justify-between gap-6 border-t border-solid border-border-subtle pt-6">
          <span className="text-sm text-text-tertiary">Each stage opens the next. Every feature stays open.</span>
          {journey.hidden ? (
            <button type="button" onClick={journey.unhide} className="text-sm text-text-tertiary underline underline-offset-2 hover:text-text-primary">
              Show it again
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                journey.hide();
                onClose();
              }}
              className="shrink-0 text-sm text-text-tertiary underline underline-offset-2 hover:text-text-primary"
            >
              Hide for 7 days
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

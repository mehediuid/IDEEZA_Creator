"use client";

// The creator journey on Home (owner 2026-12-14): one small card in Home's empty top-right corner —
// "Earn 1,000 AI credits" with a ring of the stage's progress, under it the next step in a few words,
// and an arrow — that opens the journey under it. 10 px inside all round and between its parts. Only for Free (use-journey.ts `show`). Nothing on Home
// moves: the pill sits on top of the hero's corner. A prize to claim makes it brighter and says so.

import * as React from "react";
import { createPortal } from "react-dom";
import { ArrowRight01Icon, Coins01Icon, GiftIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { JOURNEY_STAGES, journeyHeadline, stepsToGo, type JourneyStage } from "@/lib/journey/steps";
import { cn } from "@/lib/utils";
import { DISPLAY, JourneyPanel, ON_STAGE, ON_STAGE_SOFT, OrbitBorder, Ring, type JourneyAction } from "./journey-panel";
import { useJourney, type Journey } from "./use-journey";

const GAP = 8;
const WIDTH = 384;
const EDGE = 16;
const COMPOSER = '[data-tour~="home-composer"] textarea';
const NUMBER = cn(DISPLAY, "tracking-close");

/** What the pill says: the amount in the display face between its words, long from 768 px and
 *  short below; its second line (the next step, in a few words); the Claim chip; the whole sentence
 *  for a screen reader. */
export type PillWords = { pre: string; n: string; post: string; shortPre: string; next: string; chip: string; label: string; hot: boolean };

export function pillWords(j: Journey): PillWords {
  const { now } = j;
  if (now.claimable) {
    const n = String(now.claimable.prize);
    return {
      pre: "",
      n,
      post: " AI credits are yours",
      shortPre: "Claim ",
      next: `Stage ${now.claimable.n} is done`,
      chip: "Claim",
      label: `Creator journey: ${n} AI credits are yours to claim`,
      hot: true,
    };
  }
  // Every stage settled: shown only while the last claim's celebration is open (QA 2026-12-15: it read
  // "earn 0 more AI credits, 0 steps to 500").
  if (now.finished) {
    const n = String(JOURNEY_STAGES.length);
    return {
      pre: "All ",
      n,
      post: " stages done",
      shortPre: "All ",
      next: "The creator journey is complete",
      chip: "",
      label: `Creator journey: all ${n} stages done`,
      hot: false,
    };
  }
  // What is still there to earn (a stage finished before the journey counted the account has no prize).
  const head = journeyHeadline(now);
  const n = head.n.toLocaleString("en-US");
  const more = head.more ? " more" : "";
  const chip = stepsToGo(now);
  return {
    pre: "Earn ",
    n,
    post: `${more} AI credits`,
    shortPre: "Earn ",
    next: now.next ? `Next: ${now.next.short}` : "Every stage is done",
    chip,
    label: `Creator journey: earn ${n}${more} AI credits, ${chip}`,
    hot: false,
  };
}

function focusComposer() {
  const el = document.querySelector<HTMLTextAreaElement>(COMPOSER);
  if (!el) return;
  el.scrollIntoView({ block: "center", behavior: "smooth" });
  el.focus({ preventScroll: true });
}

export function JourneyPill() {
  const journey = useJourney();
  const [open, setOpen] = React.useState(false);
  const [celebrate, setCelebrate] = React.useState<JourneyStage | null>(null);
  const trigger = React.useRef<HTMLButtonElement>(null);
  const panel = React.useRef<HTMLDivElement>(null);
  const [place, setPlace] = React.useState<{ top: number; right: number; width: number } | null>(null);
  const headingId = React.useId();
  const close = React.useCallback((refocus: boolean) => {
    setOpen(false);
    setCelebrate(null);
    if (refocus) trigger.current?.focus();
  }, []);

  // Under the pill, its right edge on the pill's, kept inside the window.
  React.useLayoutEffect(() => {
    if (!open) return;
    const measure = () => {
      const r = trigger.current?.getBoundingClientRect();
      if (!r) return;
      const width = Math.min(WIDTH, window.innerWidth - EDGE * 2);
      const right = Math.max(EDGE, Math.min(window.innerWidth - r.right, window.innerWidth - width - EDGE));
      setPlace({ top: r.bottom + GAP, right, width });
    };
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open]);

  // The keyboard goes into it once it is on screen: it renders only after its place is measured, so
  // focusing it when `open` turns true found nothing and Tab went on behind it.
  const placed = place !== null;
  React.useEffect(() => {
    if (open && placed) panel.current?.focus({ preventScroll: true });
  }, [open, placed]);

  // Escape and a click outside close it.
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close(true);
      }
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (panel.current?.contains(t) || trigger.current?.contains(t)) return;
      close(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open, close]);

  // The last claim settles the journey, and `show` turns off at once: stay until its celebration
  // (Stage 5 done, the badge) is closed (QA 2026-12-15: it vanished before it could say so).
  if (!journey.show && !celebrate) return null;

  const words = pillWords(journey);
  const part = journey.now.claimable ? 1 : journey.now.doneInStage / journey.now.stage.steps.length;
  const dot = journey.now.news && !open && !journey.hidden;

  const onAct = (a: JourneyAction) => {
    close(false);
    if ("focus" in a) requestAnimationFrame(focusComposer);
  };
  const onClaim = (stage: JourneyStage) => {
    if (journey.claim(stage)) setCelebrate(stage);
  };
  const toggle = () => {
    if (open) return close(false);
    journey.markSeen();
    setOpen(true);
  };

  return (
    // From 1280 px it floats in the hero's empty corner, the page inset from the top and from the right
    // (the same distance both ways). Narrower, the heading would run under it, so it takes its own
    // line at the top, right-aligned, and the hero comes up under it.
    <div className="relative z-sticky -mb-16 flex justify-end px-[var(--layout-page-inset)] pt-[var(--layout-page-inset)] xl:absolute xl:right-[var(--layout-page-inset)] xl:top-[var(--layout-page-inset)] xl:mb-0 xl:block xl:p-0">
      {journey.hidden ? (
        // Hidden for 7 days: only the ring, quiet, so the journey can still be opened.
        <button
          ref={trigger}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={`${words.label} (hidden for now)`}
          onClick={toggle}
          className="inline-flex size-[40px] items-center justify-center rounded-full border border-solid border-border bg-bg-surface text-icon-secondary transition-colors duration-interaction hover:text-icon-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
        >
          <Ring part={part} size={28} className="text-icon-brand">
            <Icon icon={Coins01Icon} size={14} className="text-icon-secondary" />
          </Ring>
        </button>
      ) : (
        <button
          ref={trigger}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={words.label}
          onClick={toggle}
          className={cn(
            "ix-offer-stage group relative inline-flex items-center gap-5 rounded-2xl p-5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-white)]",
            ON_STAGE,
            words.hot && "ix-journey-hot",
          )}
        >
          <OrbitBorder radius={15.25} />
          <Ring part={part} size={36}>
            <Icon icon={words.hot ? GiftIcon : Coins01Icon} size={16} />
          </Ring>
          {/* Two lines in the card (owner 2026-12-14: the next step inside the card, not an open
              tooltip): what there is to earn, and under it the next step in a few words. */}
          <span aria-hidden className="relative flex min-w-0 flex-col whitespace-nowrap">
            <span className="text-md font-semibold leading-md">
              <span className="max-md:hidden">
                {words.pre}
                <span className={NUMBER}>{words.n}</span>
                {words.post}
              </span>
              <span className="md:hidden">
                {words.shortPre}
                <span className={NUMBER}>{words.n}</span>
              </span>
            </span>
            <span className={cn("max-w-[240px] truncate text-sm leading-xs", ON_STAGE_SOFT)}>{words.next}</span>
          </span>
          {words.hot ? (
            <span
              aria-hidden
              className="relative inline-flex h-[36px] items-center whitespace-nowrap rounded-full bg-[color:var(--color-button-inverse-bg)] px-6 text-sm font-semibold text-[color:var(--color-button-inverse-text)]"
            >
              {words.chip}
            </span>
          ) : (
            // It opens the journey: the arrow says so, and moves a step on hover.
            <Icon
              icon={ArrowRight01Icon}
              size={16}
              className={cn("relative shrink-0 transition-transform duration-interaction group-hover:translate-x-1", ON_STAGE_SOFT)}
            />
          )}
          {dot && (
            <span
              aria-hidden
              className="absolute -right-1 -top-1 size-[10px] rounded-full bg-[color:var(--color-bg-warning)] ring-2 ring-[color:var(--color-bg-page)]"
            />
          )}
        </button>
      )}

      {open &&
        place &&
        createPortal(
          <div
            ref={panel}
            role="dialog"
            aria-modal="false"
            aria-labelledby={headingId}
            tabIndex={-1}
            className="ds-scroll fixed z-popover overflow-y-auto overscroll-contain rounded-xl border border-solid border-border bg-bg-surface shadow-3 outline-none motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 motion-safe:duration-normal motion-safe:ease-decelerate"
            style={{ top: place.top, right: place.right, width: place.width, maxHeight: `calc(100dvh - ${place.top + EDGE}px)`, transformOrigin: "top right" }}
          >
            <JourneyPanel
              journey={journey}
              celebrate={celebrate}
              phone={false}
              onAct={onAct}
              onClaim={onClaim}
              onClose={() => close(true)}
              headingId={headingId}
            />
          </div>,
          document.body,
        )}
    </div>
  );
}

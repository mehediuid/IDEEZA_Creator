"use client";

// Landing — "Manufacturing Network", Figma IDEEZA Website V-2 18836:45562: the
// section header over the blurred workshop glow, the four-step tab bar (its
// icons and its active arrow shapes), and the step shown under it.
//
// 2026-12-06 (website study; owner: "use the design scale and the UX scale to
// decide what these sections should really be, and build it"). The study's
// finding: the four tabs were right, but each step was a drawn card with an
// invented reviewer ("Piter Anderson"), price ($12.40 / unit), score (94 / 100)
// and speeds ("0.8 s"). Each step is now the real IDEEZA screen of that step of
// Send to Manufacture, in the order a creator meets them:
//   1. Your Design — PCB Details, where every field starts at a standard setting
//      and the estimate follows the choices.
//   2. Choose a Manufacturer — who meets the board's spec, lead time, minimum
//      order, estimated cost (the manufacturers are samples, and say so).
//   3. Compare Quotes — the quotes side by side, lowest cost and shortest lead
//      time marked.
//   4. Production — the order's seven steps; IDEEZA holds the payment until the
//      creator confirms delivery.
// Steps 2 and 3 take the names of what they show (they were "Prototype" and
// "Review & Approve").
//
// From 1280 (the DS wide breakpoint) the tab bar and the step pin under the
// nav while the section scrolls by, and the step follows the scroll: a line
// fills under each tab through its stretch (the study's "pinned scroll"). A tab
// still picks its step, by scrolling to it. Narrower (tablet and phone), the
// same four tabs pick the step in place, one step and its screen at a time
// (they used to stack, four screens tall, which read huge on a tablet).
// Nothing moves on its own.

import * as React from "react";
import { WIDE, useMediaQuery } from "@/components/landing/use-media";
import { cn } from "@/lib/utils";
import { LandingSectionHeader } from "./section-header";

const A = "/landing/manufacturing";

type Step = {
  id: string;
  label: string;
  /** 24 px tab icon — Figma 18836:45578 / 45587 / 45595 / 45602. */
  icon: string;
  /** 14 px icon in the step's chip — Figma 18836:45838 / 45231 / 45538 / 46212. */
  chipIcon: string;
  /** The active tab's arrow shape at this position (Figma "image 482"). */
  shape: { src: string; width: number };
  title: string;
  body: string;
  /** The real IDEEZA screen of this step (public/landing/real), 1600 × 1000. */
  screen: { src: string; alt: string };
};

const STEPS: Step[] = [
  {
    id: "design",
    label: "Your Design",
    icon: `${A}/icon-design.svg`,
    chipIcon: `${A}/pill-design.svg`,
    shape: { src: `${A}/tab-active-1.svg`, width: 302 },
    title: "Set Up Your Board for Manufacturing",
    body: "Send any project to manufacturing from its menu. Every field starts at a standard setting, and the estimate follows as you change the material, the layers or the quantity.",
    screen: {
      src: "/landing/real/mfg-design.webp",
      alt: "PCB Details for Desk Companion Robot in IDEEZA: the 66 × 49 mm board's top and bottom, base material FR-4, 2 layers from the design, the board size, and Charge Details with a calculated price of $70.00.",
    },
  },
  {
    id: "choose",
    label: "Choose a Manufacturer",
    icon: `${A}/icon-prototype.svg`,
    chipIcon: `${A}/pill-prototype.svg`,
    shape: { src: `${A}/tab-active-2.svg`, width: 300.851 },
    title: "See Who Can Build It",
    body: "Each manufacturer shows whether it meets your board's spec, its lead time, its minimum order and an estimated cost, so you ask for quotes where it fits. The manufacturers shown are samples.",
    screen: {
      src: "/landing/real/mfg-choose.webp",
      alt: "Select Manufacturer in IDEEZA: sample manufacturers with Meets Board Spec or Partial fit, their layers and trace limits, services, lead time, minimum order, estimated cost and on-time rate, each with View Details and Request Quote.",
    },
  },
  {
    id: "quotes",
    label: "Compare Quotes",
    icon: `${A}/icon-review.svg`,
    chipIcon: `${A}/pill-review.svg`,
    shape: { src: `${A}/tab-active-3.svg`, width: 300.851 },
    title: "Compare Quotes, Then Accept One",
    body: "Quotes come in side by side, with the lowest cost and the shortest lead time marked. Message a manufacturer, ask for a revision, or accept.",
    screen: {
      src: "/landing/real/mfg-quotes.webp",
      alt: "The Quotes page for Desk Companion Robot in IDEEZA: quotes from sample manufacturers for 100 pieces, PrecisionCircuit Co. at $2,085 with the shortest lead time and Pearl River Manufacturing at $2,026 with the lowest cost, and Mekong Electronics declined, with Message, Reject, Request Revise and Review Parts or View & Accept.",
    },
  },
  {
    id: "production",
    label: "Production",
    icon: `${A}/icon-production.svg`,
    chipIcon: `${A}/pill-production.svg`,
    shape: { src: `${A}/tab-active-4.svg`, width: 300.851 },
    title: "Follow the Order to Your Door",
    body: "Seven steps from order to delivery, each with its date. IDEEZA holds your payment until you confirm delivery.",
    screen: {
      src: "/landing/real/mfg-production.webp",
      alt: "The Desk Companion Robot order's Production Progress in IDEEZA: order confirmed, parts sourcing, PCB fabrication, assembly, testing, shipped and delivered, each with its date, and a note to confirm delivery to release the payment.",
    },
  },
];

/** True from the DS wide breakpoint (1280), where the steps pin and follow the scroll. */
/** Figma 18836:45837 "Overlay+Border" — the step's chip. */
function StepChip({ step }: { step: Step }) {
  return (
    <span className="flex h-[36px] items-center justify-center gap-2 self-start rounded-full border border-solid border-[var(--color-text-ai)] px-8 py-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={step.chipIcon} alt="" width={14} height={14} className="size-[14px] shrink-0" />
      <span className="whitespace-nowrap font-display text-md font-medium leading-md tracking-normal text-[color:var(--color-text-primary)]">{step.label}</span>
    </span>
  );
}

/** The step's real screen, in the Events card frame (the inner frame with the strong ring). */
function StepScreen({ step, className }: { step: Step; className?: string }) {
  return (
    <div className={cn("aspect-[16/10] overflow-hidden rounded-2xl border border-solid border-[var(--color-border-strong)] bg-[var(--color-bg-page)]", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={step.screen.src} alt={step.screen.alt} width={1600} height={1000} loading="lazy" decoding="async" className="block size-full object-cover object-left-top" />
    </div>
  );
}

export function Manufacturing() {
  const wide = useMediaQuery(WIDE);
  const [active, setActive] = React.useState(0);
  /** Below 1280: the step the tabs show in place (no scroll). */
  const [shown, setShown] = React.useState(0);
  const stepRefs = React.useRef<Array<HTMLButtonElement | null>>([]);
  const track = React.useRef<HTMLDivElement>(null);
  const pinned = React.useRef<HTMLDivElement>(null);
  const tabRefs = React.useRef<Array<HTMLButtonElement | null>>([]);
  const lineRefs = React.useRef<Array<HTMLSpanElement | null>>([]);

  /** How far the pinned block has travelled through the track, 0–1, and how far it can. */
  const measure = React.useCallback(() => {
    const t = track.current;
    const p = pinned.current;
    if (!t || !p) return null;
    const stick = Number.parseFloat(getComputedStyle(p).top) || 0;
    const travel = t.offsetHeight - p.offsetHeight;
    const top = t.getBoundingClientRect().top;
    return { stick, travel, top, done: travel > 0 ? Math.min(1, Math.max(0, (stick - top) / travel)) : 0 };
  }, []);

  // From 1280 the step follows the scroll, and each tab's line fills through its stretch.
  React.useEffect(() => {
    if (!wide) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const m = measure();
      if (!m) return;
      const at = m.done * STEPS.length;
      const i = Math.min(STEPS.length - 1, Math.floor(at));
      setActive(i);
      lineRefs.current.forEach((line, k) => {
        if (line) line.style.transform = `scaleX(${k < i ? 1 : k === i ? Math.min(1, at - i) : 0})`;
      });
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [wide, measure]);

  /** A tab scrolls to the middle of its step's stretch. */
  const go = (i: number, focus = false) => {
    const next = (i + STEPS.length) % STEPS.length;
    const m = measure();
    if (m) {
      const trackTop = m.top + window.scrollY;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: trackTop - m.stick + ((next + 0.5) / STEPS.length) * m.travel, behavior: reduce ? "auto" : "smooth" });
    }
    setActive(next);
    if (focus) tabRefs.current[next]?.focus();
  };

  /** Below 1280: a tab shows its step where it is. */
  const show = (i: number, focus = false) => {
    const next = (i + STEPS.length) % STEPS.length;
    setShown(next);
    if (focus) stepRefs.current[next]?.focus();
  };

  const onStepKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, i: number) => {
    const keys: Record<string, number> = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: STEPS.length - 1 };
    if (e.key in keys) {
      e.preventDefault();
      show(keys[e.key], true);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, i: number) => {
    const keys: Record<string, number> = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: STEPS.length - 1 };
    if (e.key in keys) {
      e.preventDefault();
      go(keys[e.key], true);
    }
  };

  return (
    <section
      id="manufacturing"
      aria-labelledby="manufacturing-title"
      className="relative overflow-clip bg-[var(--color-bg-page)] py-40 xl:py-48"
    >
      {/* Figma 18836:45563 "image 374" — the photo (crop from Figma), blur 74 → CSS 37, 20 % (DS pressed 12 %) */}
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-0 flex h-[1215px] w-[1440px] -translate-x-1/2 items-center justify-center">
        <div className="relative h-[1440px] w-[1215px] shrink-0 rotate-90 -scale-y-100 overflow-hidden opacity-[var(--opacity-pressed)] blur-[37px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${A}/section-glow.png`} alt="" width={683} height={1024} className="absolute left-0 top-[-9.95%] h-[126.58%] w-full max-w-none" />
        </div>
      </div>

      <div className="relative mx-auto flex w-full max-w-[1260px] flex-col gap-24 px-8 xl:gap-32 xl:px-0">
        {/* Figma 18836:45566 */}
        <LandingSectionHeader
          id="manufacturing-title"
          eyebrow="Manufacturing Network"
          title="From Design to Delivery, Fully Connected"
          lead="Production-ready manufacturing partners, globally connected to IDEEZA."
        />

        {/* From 1280: the tab bar and the step pin under the nav; the step follows the scroll. */}
        <div ref={track} className="relative hidden xl:block xl:h-[300vh]">
          <div ref={pinned} className="sticky top-[104px] flex flex-col gap-24">
            {/* Figma 18836:45573 — the four steps */}
            <div
              role="tablist"
              aria-label="From design to delivery"
              className="flex h-[84px] gap-6 rounded-2xl border-2 border-solid border-[var(--color-glass-border-subtle)] bg-[color-mix(in_srgb,var(--color-bg-surface)_calc(var(--opacity-hover)*100%),transparent)] p-4"
            >
              {STEPS.map((s, i) => {
                const on = i === active;
                return (
                  <button
                    key={s.id}
                    ref={(el) => {
                      tabRefs.current[i] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`manufacturing-tab-${s.id}`}
                    aria-selected={on}
                    aria-controls={`manufacturing-panel-${s.id}`}
                    tabIndex={on ? 0 : -1}
                    onClick={() => go(i)}
                    onKeyDown={(e) => onKeyDown(e, i)}
                    className="group relative flex h-[68px] w-[302px] shrink-0 cursor-pointer items-center justify-center gap-4 rounded-xl outline-none focus-visible:shadow-focus-brand"
                  >
                    {on ? (
                      // Figma 18836:45576 (and 45156 / 45465 / 46077) — "image 482", the active arrow
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={s.shape.src} alt="" width={s.shape.width} height={68} className="pointer-events-none absolute left-0 top-0 h-[68px] max-w-none" />
                    ) : (
                      <span aria-hidden className="absolute inset-0 rounded-xl transition-colors duration-normal ease-decelerate group-hover:bg-[color-mix(in_srgb,var(--color-text-primary)_calc(var(--opacity-hover)*100%),transparent)]" />
                    )}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={s.icon} alt="" width={24} height={24} className="relative size-[24px] shrink-0" />
                    <span className="relative whitespace-nowrap font-display text-2xl font-medium leading-2xl tracking-normal text-[color:var(--color-text-primary)]">
                      {s.label}
                    </span>
                    {/* Fills as the section scrolls through this step. */}
                    <span
                      aria-hidden
                      ref={(el) => {
                        lineRefs.current[i] = el;
                      }}
                      className="pointer-events-none absolute inset-x-12 bottom-2 h-[var(--border-width-2)] origin-left scale-x-0 rounded-full bg-[var(--color-text-primary)]"
                    />
                  </button>
                );
              })}
            </div>

            {/* The step shown: its words beside its real screen, one at a time. */}
            <div className="relative h-[min(500px,calc(100vh-240px))]">
              {STEPS.map((s, i) => (
                <div
                  key={s.id}
                  role="tabpanel"
                  id={`manufacturing-panel-${s.id}`}
                  aria-labelledby={`manufacturing-tab-${s.id}`}
                  aria-hidden={i !== active}
                  inert={i !== active}
                  className={cn(
                    "absolute inset-0 grid grid-cols-[400px_minmax(0,1fr)] items-center gap-40 transition-opacity duration-normal ease-decelerate motion-reduce:transition-none",
                    i === active ? "opacity-100" : "opacity-0",
                  )}
                >
                  <div className="flex flex-col gap-16">
                    <StepChip step={s} />
                    <div className="flex flex-col gap-12">
                      <h3 className="font-display text-5xl font-semibold leading-5xl tracking-close text-[color:var(--color-text-primary)]">{s.title}</h3>
                      <p className="font-display text-xl font-regular leading-xl tracking-normal text-[color:var(--color-text-secondary)]">{s.body}</p>
                    </div>
                  </div>
                  <div className="flex h-full items-center justify-end">
                    <StepScreen step={s} className="h-full max-w-full" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Below 1280: the same four tabs (2 × 2 on a phone), the step they pick shown in place. */}
        <div className="flex flex-col gap-16 xl:hidden">
          <div
            role="tablist"
            aria-label="From design to delivery"
            className="grid grid-cols-2 gap-4 rounded-2xl border-2 border-solid border-[var(--color-glass-border-subtle)] bg-[color-mix(in_srgb,var(--color-bg-surface)_calc(var(--opacity-hover)*100%),transparent)] p-4 md:grid-cols-4"
          >
            {STEPS.map((s, i) => {
              const on = i === shown;
              return (
                <button
                  key={s.id}
                  ref={(el) => {
                    stepRefs.current[i] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`manufacturing-step-${s.id}`}
                  aria-selected={on}
                  aria-controls={`manufacturing-step-panel-${s.id}`}
                  tabIndex={on ? 0 : -1}
                  onClick={() => show(i)}
                  onKeyDown={(e) => onStepKeyDown(e, i)}
                  className={cn(
                    "flex min-h-[48px] cursor-pointer items-center justify-center gap-4 rounded-xl border border-solid px-6 py-4 outline-none transition-colors duration-normal ease-decelerate focus-visible:shadow-focus-brand",
                    on
                      ? "border-[var(--color-text-ai)] bg-[var(--color-bg-surface)]"
                      : "border-transparent hover:bg-[color-mix(in_srgb,var(--color-text-primary)_calc(var(--opacity-hover)*100%),transparent)]",
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s.icon} alt="" width={20} height={20} className="size-[20px] shrink-0" />
                  <span
                    className={cn(
                      "text-left font-display text-md font-medium leading-md tracking-normal",
                      on ? "text-[color:var(--color-text-primary)]" : "text-[color:var(--color-text-secondary)]",
                    )}
                  >
                    {s.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Every step in the same place, so the section keeps one height while the tabs change it. */}
          <div className="grid">
            {STEPS.map((s, i) => (
              <div
                key={s.id}
                role="tabpanel"
                id={`manufacturing-step-panel-${s.id}`}
                aria-labelledby={`manufacturing-step-${s.id}`}
                aria-hidden={i !== shown}
                inert={i !== shown}
                className={cn(
                  "col-start-1 row-start-1 flex flex-col gap-12 transition-opacity duration-normal ease-decelerate motion-reduce:transition-none",
                  i === shown ? "opacity-100" : "opacity-0",
                )}
              >
                <div className="flex flex-col gap-8">
                  <h3 className="font-display text-3xl font-semibold leading-3xl tracking-close text-[color:var(--color-text-primary)]">{s.title}</h3>
                  <p className="font-display text-lg font-regular leading-lg tracking-normal text-[color:var(--color-text-secondary)] md:max-w-[640px]">{s.body}</p>
                </div>
                <StepScreen step={s} className="w-full" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

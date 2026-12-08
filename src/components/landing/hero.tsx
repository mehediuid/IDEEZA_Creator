"use client";

// The landing page's hero — Figma IDEEZA Website V-2, "Desktop - 41"
// 18532:46269 (1440 x 2194). The fixed nav (18559:65842) is drawn by
// nav.tsx over the top 80px; the glows run on behind it.
//
// Every decorative layer is laid out in Figma's own coordinates on a
// 1440-wide canvas centred on the page, so at 1440 it lands exactly where the
// frame draws it. The hero is two stacked blocks so the stage (drone, globe,
// second prompt window) follows the headline when the headline wraps on a
// narrow screen: block 1 is hero y 0–669, block 2 is hero y 669–2194 and its
// layers are placed at (Figma y − 669).
//
// Glows Figma draws with Linear dodge are drawn with mix-blend-mode
// plus-lighter. The vector-heavy layers (Glow Light, the globe art, the star
// texture) and the right chip were exported from Figma flattened on the
// frame's #020513 fill; the files hold only the light those layers add (the
// export minus that fill), so plus-lighter puts back exactly the Figma pixel
// over the page background. The drone keeps its transparency: its raw image
// carries the Figma image adjustments (saturation −0.39, tint, exposure,
// shadows), fitted from the Figma render.
//
// The glass window (Figma's empty window with the second prompt bar) now holds
// the product itself and sits right under the prompt bar, so the first screen
// already shows it (website plan 2026-12-06). It is one real screen of the AI
// workspace — a run of "A desk lamp you dim by touch, powered over USB-C" —
// in one frame with the DS glass rim. The drone over the globe, every glow and
// the chips are kept; the drone stage follows the window.
// Owner on that window (2026-12-06): first "messy, what are all these lines"
// (it had four frames and the star texture's edges showed as lines), then
// "there is a prompt box above, why another one?", "why say 'real screens'?"
// and the stage buttons under the prompt box "are very weird" — but the stages
// themselves stay ("it may come lower, or be shown another way"). So: no
// second prompt bar, no caption; the window is just the screen, and the run's
// six stages (Idea · Schematic · Board · Code · 3D Module · Marketplace; owner:
// "Picture should be Idea", "drop Parts, keep the 3D Module there") sit under
// it as names over a thin line each (no numbers: "remove
// the numbers"; the line is the timeline he asked for: the shown stage's line
// fills over 4 s and the next stage comes when it is full). The fill runs only
// while the window is on screen, holds while the pointer or focus is on the
// stages and carries on from there, stops for good once one is picked (that
// line stays full), and never moves with reduced motion.
//
// The prompt bar is real: typing an idea and pressing Enter or the button
// opens the app Home with the idea filled in (/?prompt=…) — signed out, by way
// of Sign up or Sign in, which then carry on to it (useEntry); an empty submit
// only puts the cursor in the field.

import * as React from "react";
import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { AiMagicIcon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ideeza/button";
import { useEntry } from "@/components/auth/use-entry";
import { cn } from "@/lib/utils";
import { TABLET, useMediaQuery } from "./use-media";

const ASSET = "/landing/hero/";
const PLACEHOLDER = "Describe your hardware idea...";
/** On a phone the bar is narrow beside Generate: the same ask, short enough to show whole. */
const PLACEHOLDER_PHONE = "Describe your idea...";

/** One stage of the run in the glass window: a real screen of the app (public/landing/real). */
type Stage = { id: string; label: string; src: string; alt: string };

const STAGES: readonly Stage[] = [
  {
    id: "idea",
    label: "Idea",
    src: "/landing/real/idea.webp",
    alt: "The IDEEZA AI workspace for Touch-Dim USB-C Lamp: IDEEZA AI's conversation on the left, the AI's concept picture of the lamp in the middle, lit on a dark desk, Ready to explore and Downloads on the right.",
  },
  {
    id: "schematic",
    label: "Schematic",
    src: "/landing/real/schematic.webp",
    alt: "The workspace's Schematic tab: USB-C power, an LED driver, a microcontroller, a capacitive touch sensor and an LED array, wired together.",
  },
  {
    id: "board",
    label: "Board",
    src: "/landing/real/board.webp",
    alt: "The workspace's Board tab: a two-layer board, 61 × 45 mm, with five parts placed and routed.",
  },
  {
    id: "code",
    label: "Code",
    src: "/landing/real/code.webp",
    alt: "The workspace's Code tab: the lamp's firmware, touch_dim_usb.ino.",
  },
  {
    id: "model",
    label: "3D Module",
    src: "/landing/real/model.webp",
    alt: "The workspace's 3D model tab: the same lamp as a 3D model, its shade, arm and base, on a grid.",
  },
  {
    id: "market",
    label: "Marketplace",
    src: "/landing/real/market.webp",
    alt: "A project's page on the IDEEZA Marketplace with its buy box: Main NFT, Physical NFT and Virtual NFT.",
  },
];

/** How long each stage stays before the next one comes, while nobody has picked one. */
const STAGE_MS = 4000;

/** Whether the visitor asked for less motion. */
function usePrefersReducedMotion() {
  const [reduced, setReduced] = React.useState(false);
  React.useEffect(() => {
    const q = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduced(q.matches);
    on();
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return reduced;
}

/** Whether a good part of the element is on screen. */
function useOnScreen(ref: React.RefObject<HTMLElement | null>) {
  const [on, setOn] = React.useState(false);
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setOn(entry.isIntersecting), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  return on;
}

/** Sends a typed idea to the app Home; an empty submit focuses the field instead. */
function usePromptSubmit() {
  const router = useRouter();
  const { into } = useEntry();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const onSubmit = React.useCallback(
    (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const idea = inputRef.current?.value.trim() ?? "";
      if (!idea) {
        inputRef.current?.focus();
        return;
      }
      router.push(into(`/?prompt=${encodeURIComponent(idea)}`));
    },
    [router, into],
  );
  return { inputRef, onSubmit };
}

/**
 * One exported glow layer as Figma's code draws it: the layer's box, and its
 * image bleeding past the box by the blur (`bleed` insets). Plus-lighter
 * stands in for Figma's Linear dodge; `flip` is the mirrored right-hand copy.
 */
function Glow({
  className,
  bleed = "inset-0",
  src,
  w,
  h,
  flip,
}: {
  className: string;
  bleed?: string;
  src: string;
  w: number;
  h: number;
  flip?: boolean;
}) {
  return (
    <div className={cn("absolute mix-blend-plus-lighter", flip && "-scale-x-100", className)}>
      <div className={cn("absolute", bleed)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={ASSET + src} alt="" width={w} height={h} className="block size-full max-w-none" />
      </div>
    </div>
  );
}

/** Figma "Light Beam" 18532:50398 — the light streak and halo around the first prompt bar. */
function LightBeam() {
  // Figma 18532:50399 / 18532:50415 — the two streaks (the right one mirrored).
  const streak = (flip: boolean) => (
    <>
      {/* Figma 18532:50400 / 18532:50416 "Vector" — Vector 459 ×5, 460, 461 */}
      {[0, 1, 2, 3, 4].map((i) => (
        <Glow
          key={`a${i}`}
          flip={flip}
          className={flip ? "left-[850px] top-[42px] h-0 w-[420px]" : "-left-5 top-[42px] h-0 w-[420px]"}
          bleed="inset-[-15px_-3.1%]"
          src="beam-line-a.svg"
          w={446}
          h={30}
        />
      ))}
      <Glow
        flip={flip}
        className={flip ? "left-[850px] top-[42px] h-0 w-[420px]" : "-left-5 top-[42px] h-0 w-[420px]"}
        bleed="inset-[-15px_-3.1%]"
        src="beam-line-b.svg"
        w={446}
        h={30}
      />
      <Glow
        flip={flip}
        className={flip ? "left-[850px] top-[42px] h-0 w-[420px]" : "-left-5 top-[42px] h-0 w-[420px]"}
        bleed="inset-[-5px_-0.71%]"
        src="beam-line-c.svg"
        w={426}
        h={10}
      />
      {/* Figma 18532:50408 / 18532:50424 "REC" — Rectangle 42374–42377 (image) and 42378–42379 (gradient) */}
      {[0, 1, 2, 3].map((i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={`r${i}`}
          src={`${ASSET}beam-rec.png`}
          alt=""
          width={564}
          height={21}
          className={cn(
            "absolute top-[32px] h-[20px] w-[564px] max-w-none object-cover opacity-[var(--opacity-disabled)] blur-[15px] mix-blend-plus-lighter",
            flip ? "left-[797px] -scale-x-100" : "left-[-101px]",
          )}
        />
      ))}
      {[0, 1].map((i) => (
        <div
          key={`g${i}`}
          className={cn(
            "absolute top-[32px] h-[20px] w-[564px] bg-[linear-gradient(90deg,var(--color-bg-page)_8.654%,var(--color-bg-brand))] opacity-[var(--opacity-disabled)] blur-[15px] mix-blend-plus-lighter",
            flip ? "left-[797px] -scale-x-100" : "left-[-101px]",
          )}
        />
      ))}
    </>
  );

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute left-[calc(50%-630px)] top-0 h-[80px] w-[1260px] max-md:hidden"
    >
      {streak(false)}
      {streak(true)}
      {/* Figma 18532:50431 "Rec 2" — the halo behind the bar (Rectangle 42380–42386) */}
      <div className="absolute left-[326px] top-[3px] h-[80px] w-[611px] rounded-full bg-[var(--color-icon-brand)] opacity-[var(--opacity-disabled)] blur-[10px] mix-blend-plus-lighter" />
      <div className="absolute left-[326px] top-[3px] h-[80px] w-[611px] rounded-full bg-[var(--color-icon-brand)] opacity-[var(--opacity-disabled)] blur-[10px] mix-blend-plus-lighter" />
      <div className="absolute left-[326px] top-[3px] h-[80px] w-[611px] rounded-full bg-[linear-gradient(78.966deg,var(--color-text-blue)_0.591%,var(--color-bg-info)_95.409%)] opacity-[var(--opacity-disabled)] blur-[20px]" />
      <div className="absolute left-[326px] top-[3px] h-[80px] w-[611px] rounded-full bg-[var(--color-bg-info)] opacity-[var(--opacity-disabled)] blur-[10px] mix-blend-plus-lighter" />
      {/* Figma 18532:50436 Rectangle 42384 */}
      <Glow className="left-[326px] top-0 h-[80px] w-[611px]" bleed="inset-[-11.9%_-1.64%]" src="beam-ring.svg" w={631} h={104} />
      <div className="absolute left-[326px] top-[3px] h-[80px] w-[611px] rounded-full bg-[var(--color-icon-brand)] opacity-[var(--opacity-disabled)] blur-[5px] mix-blend-plus-lighter" />
      <div className="absolute left-[326px] top-[3px] h-[80px] w-[611px] rounded-full bg-[var(--color-bg-brand)] blur-[5px] mix-blend-plus-lighter" />
      {/* Figma 18532:50439 "Oval" — the left end of the halo (Ellipse 1646–1654) */}
      <Glow className="left-[306.54px] top-[23.88px] h-[40px] w-[44px]" bleed="inset-[-409.09%_-360%]" src="beam-oval-1646.svg" w={360} h={355} />
      <Glow className="left-[306.54px] top-[24.76px] h-[36px] w-[40px]" bleed="inset-[-428.57%_-391.3%]" src="beam-oval-1647.svg" w={357} h={353} />
      <Glow className="left-[296px] top-[29.15px] h-[28px] w-[48px]" bleed="inset-[-562.5%_-310.34%]" src="beam-oval-1649.svg" w={367} h={344} />
      <Glow className="left-[299.18px] top-[27px] h-[32px] w-[48px]" bleed="inset-[-562.5%_-310.34%]" src="beam-oval-1654.svg" w={406} h={381} />
      <Glow className="left-[303.9px] top-[23.88px] h-[40px] w-[48px]" bleed="inset-[-409.09%_-310.34%]" src="beam-oval-1652.svg" w={367} h={355} />
      <Glow className="left-[304.36px] top-[26px] h-[32px] w-[44px]" bleed="inset-[-51.66%_-40.84%]" src="beam-oval-1653.svg" w={78} h={69} />
      <Glow className="left-[315.32px] top-[23px] h-[40px] w-[40px]" bleed="inset-[-42.55%_-43.48%]" src="beam-oval-1651.svg" w={76} h={76} />
      {/* Figma 18532:50447 "Oval" — the right end, mirrored */}
      <Glow flip className="left-[909.27px] top-[23.88px] h-[40px] w-[44px]" bleed="inset-[-409.09%_-360%]" src="beam-oval-1646.svg" w={360} h={355} />
      <Glow flip className="left-[912.78px] top-[24.76px] h-[36px] w-[40px]" bleed="inset-[-428.57%_-391.3%]" src="beam-oval-1647.svg" w={357} h={353} />
      <Glow flip className="left-[912.78px] top-[29.15px] h-[28px] w-[48px]" bleed="inset-[-562.5%_-310.34%]" src="beam-oval-1649.svg" w={367} h={344} />
      <Glow flip className="left-[904.18px] top-[27px] h-[32px] w-[48px]" bleed="inset-[-562.5%_-310.34%]" src="beam-oval-1654.svg" w={406} h={381} />
      <Glow flip className="left-[904.88px] top-[23.88px] h-[40px] w-[48px]" bleed="inset-[-409.09%_-310.34%]" src="beam-oval-1652.svg" w={367} h={355} />
      <Glow flip className="left-[912.36px] top-[26px] h-[32px] w-[44px]" bleed="inset-[-51.66%_-40.84%]" src="beam-oval-1653.svg" w={78} h={69} />
      <Glow flip className="left-[904px] top-[23px] h-[40px] w-[40px]" bleed="inset-[-42.55%_-43.48%]" src="beam-oval-1651.svg" w={76} h={76} />
    </div>
  );
}

/**
 * Figma's hard line break. Figma keeps the space at the end of the broken
 * line, and in centred text that space shifts the line half a space left, so
 * it is kept here as a no-break space. Below md the copy wraps on its own.
 */
function FigmaBreak() {
  return (
    <>
      <span className="max-md:hidden">
        &nbsp;
        <br />
      </span>
      <span className="md:hidden"> </span>
    </>
  );
}

const FOCUS_RING =
  "has-[input:focus-visible]:outline has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-[var(--color-border-focus)]";

/** Figma "Frame 1171276462" 18532:50455 — the first prompt bar with the Generate button. */
function HeroPromptBar() {
  const { inputRef, onSubmit } = usePromptSubmit();
  const tablet = useMediaQuery(TABLET);
  return (
    <form
      aria-label="Describe your hardware idea"
      onSubmit={onSubmit}
      className={cn(
        "absolute left-1/2 top-4 flex h-[64px] w-[602px] max-w-full -translate-x-1/2 items-center gap-4 rounded-full border-2 border-solid border-[color-mix(in_srgb,var(--color-border-brand)_calc(var(--opacity-disabled)*100%),transparent)] bg-[var(--color-bg-page)] py-4 pl-16 pr-6 shadow-[inset_0px_4px_12px_0px_color-mix(in_srgb,var(--color-border-brand)_calc(var(--opacity-disabled)*100%),transparent),inset_0px_-3px_12px_0px_color-mix(in_srgb,var(--color-border-brand)_calc(var(--opacity-disabled)*100%),transparent)]",
        FOCUS_RING,
      )}
    >
      {/* Figma 18532:50458 — Body/LG Medium, color/text/primary */}
      <input
        ref={inputRef}
        type="text"
        name="prompt"
        autoComplete="off"
        enterKeyHint="go"
        aria-label="Describe your hardware idea"
        placeholder={tablet ? PLACEHOLDER : PLACEHOLDER_PHONE}
        className="h-[28px] min-w-0 flex-1 bg-transparent font-display text-lg font-medium leading-lg tracking-normal md:text-xl md:leading-xl text-[color:var(--color-text-primary)] outline-none placeholder:text-[color:var(--color-text-primary)]"
      />
      {/* Figma 18532:50459 — A01 Button, Primary XL, icon/ai-magic */}
      <Button
        type="submit"
        hierarchy="primary"
        size="xl"
        className="shrink-0 rounded-full"
        iconTrailing={<HugeiconsIcon icon={AiMagicIcon} strokeWidth={1.5} className="[&_path]:fill-current" />}
      >
        Generate
      </Button>
    </form>
  );
}

/**
 * The glass window — one frame with the DS glass rim, the stage's screen
 * inside and nothing over it — and under it the run's six stages as a quiet
 * numbered line of words (a tab list: arrows, Home and End move along it).
 */
function ProductStages() {
  const wrapRef = React.useRef<HTMLDivElement>(null);
  const tabRefs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const onScreen = useOnScreen(wrapRef);
  const reduced = usePrefersReducedMotion();
  const [active, setActive] = React.useState(0);
  const [picked, setPicked] = React.useState(false);
  const [hovered, setHovered] = React.useState(false);
  const [focused, setFocused] = React.useState(false);

  const fillRefs = React.useRef<(HTMLSpanElement | null)[]>([]);
  const runRef = React.useRef<Animation | null>(null);

  // The shown stage's line fills over STAGE_MS, and the fill is the clock: when
  // it is full the next stage comes. Once a stage is picked, or with reduced
  // motion, the shown stage's line is simply full and nothing moves on.
  React.useEffect(() => {
    const fill = fillRefs.current[active];
    if (!fill || reduced || picked) return;
    const run = fill.animate([{ transform: "translateX(-100%)" }, { transform: "translateX(0)" }], {
      duration: STAGE_MS,
      easing: "linear",
      fill: "forwards",
    });
    run.pause();
    run.onfinish = () => setActive((i) => (i + 1) % STAGES.length);
    runRef.current = run;
    return () => {
      run.onfinish = null;
      run.cancel();
      runRef.current = null;
    };
  }, [active, reduced, picked]);

  // The clock runs only while the window is on screen and nobody is pointing at
  // or focused on it; it picks up where it stopped.
  const running = onScreen && !hovered && !focused;
  React.useEffect(() => {
    const run = runRef.current;
    if (!run) return;
    if (running) run.play();
    else run.pause();
  }, [running, active, reduced, picked]);

  const pick = (i: number, focus = false) => {
    setActive(i);
    setPicked(true);
    if (focus) tabRefs.current[i]?.focus();
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const last = STAGES.length - 1;
    const to =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? (active + 1) % STAGES.length
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? (active + last) % STAGES.length
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : null;
    if (to === null) return;
    event.preventDefault();
    pick(to, true);
  };

  const stage = STAGES[active];

  return (
    <div
      ref={wrapRef}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
      }}
    >
      <div
        id="hero-stage-panel"
        role="tabpanel"
        aria-labelledby={`hero-stage-tab-${stage.id}`}
        className="relative aspect-video w-full overflow-hidden rounded-2xl bg-[var(--color-bg-page)] shadow-6 md:rounded-3xl"
      >
        {STAGES.map((s, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={s.id}
            src={s.src}
            alt={i === active ? s.alt : ""}
            aria-hidden={i === active ? undefined : true}
            width={1800}
            height={1013}
            decoding="async"
            loading={i === 0 ? "eager" : "lazy"}
            className={cn(
              "absolute inset-0 block size-full object-cover object-top transition-opacity duration-slow ease-standard motion-reduce:transition-none",
              i === active ? "opacity-100" : "opacity-0",
            )}
          />
        ))}
        {/* The Glass effect's lit rim (light from the top left), a 1px DS glass border */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-[inherit] border border-solid border-b-[color:var(--color-glass-border-default)] border-l-[color:var(--color-glass-border-strong)] border-r-[color:var(--color-glass-highlight)] border-t-[color:var(--color-glass-border-default)]"
        />
      </div>

      {/* The run's stages under the screen: a name over a thin line each, no boxes. The shown
          stage's line fills with violet while it waits, so you can see when the next one comes. */}
      <div
        role="tablist"
        aria-label="One IDEEZA AI run, stage by stage"
        onKeyDown={onKeyDown}
        className="mt-12 grid grid-cols-3 gap-x-8 gap-y-8 md:mt-16 md:grid-cols-6"
      >
        {STAGES.map((s, i) => {
          const on = i === active;
          return (
            <button
              key={s.id}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              id={`hero-stage-tab-${s.id}`}
              type="button"
              role="tab"
              aria-selected={on}
              aria-controls="hero-stage-panel"
              tabIndex={on ? 0 : -1}
              onClick={() => pick(i)}
              className="group flex flex-col gap-6 rounded-sm pb-2 text-left font-display focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-border-focus)]"
            >
              <span aria-hidden className="relative block h-1 w-full overflow-hidden rounded-full bg-[var(--color-border-default)]">
                <span
                  ref={(el) => {
                    fillRefs.current[i] = el;
                  }}
                  className={cn(
                    "absolute inset-0 block rounded-full bg-[var(--color-bg-brand)]",
                    on && (picked || reduced) ? "translate-x-0" : "-translate-x-full",
                  )}
                />
              </span>
              <span
                className={cn(
                  "text-lg font-medium leading-lg transition-colors duration-fast ease-standard motion-reduce:transition-none",
                  on
                    ? "text-[color:var(--color-text-primary)]"
                    : "text-[color:var(--color-text-tertiary)] group-hover:text-[color:var(--color-text-secondary)]",
                )}
              >
                {s.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function LandingHero() {
  return (
    <section aria-labelledby="landing-hero-title" className="relative isolate overflow-hidden bg-[var(--color-bg-page)]">
      {/* ── Block 1: hero y 0–669 ─────────────────────────────────────── */}
      <div className="relative">
        {/* Layers under the headline, in Figma coordinates */}
        <div aria-hidden className="pointer-events-none absolute left-[calc(50%-720px)] top-0 h-full w-[1440px]">
          {/* Figma 18532:49420 "Glow Light" (group, 70%, rotated 57.39°) — exported, clipped to the frame.
              From xl the frame's left edge is near or on screen, so the cut-off ray fades out there. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`${ASSET}glow-light.png`}
            alt=""
            width={1081}
            height={880.5}
            className="absolute left-0 top-0 h-[880.5px] w-[1081px] max-w-none mix-blend-plus-lighter xl:[mask-image:linear-gradient(90deg,transparent,var(--color-bg-page)_160px)]"
          />
          {/* Figma 18532:50391 "Chip" (right) — Linear dodge 80%, blur 12, rotated −9.32°, image adjustments; exported */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`${ASSET}chip-right.png`}
            alt=""
            width={232}
            height={232}
            className="absolute left-[1164px] top-[187px] size-[232px] max-w-none mix-blend-plus-lighter max-xl:hidden"
          />
        </div>

        {/* Figma 18532:50392 "Frame 2147225495" — headline, lead and the first prompt bar */}
        <div className="relative mx-auto w-full max-w-[1260px] px-8 pt-[136px] md:pt-[180px] xl:px-0 xl:pt-[227px]">
          {/* Figma 18532:50394 */}
          <div className="flex flex-col items-center gap-12 text-center">
            {/* Figma 18532:50395 — Display/XL */}
            <h1
              id="landing-hero-title"
              className="w-full max-w-[1066px] font-display text-8xl font-bold leading-8xl tracking-tighter text-[color:var(--color-text-primary)]"
            >
              Build Hardware at the<FigmaBreak />
              Speed of Software
            </h1>
            {/* Figma 18532:50396 — Body/XL Medium */}
            <p className="w-full max-w-[708px] font-display text-2xl font-medium leading-2xl tracking-normal text-[color:var(--color-text-secondary)]">
              Describe your idea in plain language. IDEEZA AI generates a full 3D<FigmaBreak />
              hardware prototype, PCB, and the code that runs it, all from<FigmaBreak />
              one prompt. No engineering background needed.
            </p>
          </div>
          {/* Figma 18532:50397 "Frame 2147224624" — 80 under the copy */}
          <div className="relative mt-40 h-[80px] w-full">
            <LightBeam />
            <HeroPromptBar />
          </div>
        </div>

        {/* Layers over the headline, in Figma coordinates */}
        <div aria-hidden className="pointer-events-none absolute left-[calc(50%-720px)] top-0 h-full w-[1440px]">
          {/* Figma 18532:50460 "Ellipse 1656" — #022457, blur 334 */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`${ASSET}ellipse-1656.svg`}
            alt=""
            width={947}
            height={796}
            className="absolute left-[-300px] top-[-17px] h-[796px] w-[947px] max-w-none"
          />
          {/* Figma 18532:50461 "Chip" (left) — Linear dodge 80%, progressive blur 0→12, skewed −13.42°; exported */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`${ASSET}chip-left.png`}
            alt=""
            width={295.5}
            height={272}
            className="absolute left-[28.08px] top-[238.16px] h-[272px] w-[295.5px] max-w-none mix-blend-plus-lighter max-xl:hidden"
          />
        </div>
      </div>

      {/* ── Block 2: the product window, right under the prompt bar ─────────
          (it was at Figma y 1245, under the drone; website plan 2026-12-06 puts the
          product on the first screen). Its two glows come along with it. */}
      <div className="relative pt-16 md:pt-24">
        <div aria-hidden className="pointer-events-none absolute left-[calc(50%-720px)] top-0 h-full w-[1440px]">
          {/* Figma 18532:50465 "image 302" — 842 × 1440 laid on its side (Figma matrix), blur 64, 30%; from the window's top edge */}
          <div className="absolute left-0 top-0 h-[1440px] w-[842px] origin-top-left overflow-hidden opacity-[var(--opacity-disabled)] blur-[32px] [transform:matrix(0,1,1,0,0,0)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`${ASSET}image-302.jpg`}
              alt=""
              width={1200}
              height={2134}
              className="absolute left-[-0.02%] top-[-2.01%] h-[104.03%] w-[100.04%] max-w-none"
            />
          </div>
          {/* Figma 18532:50467 "image 297" — lavender 40% and black 50% over the photo, blur 164, 30%; behind the window */}
          <div className="absolute left-[372px] top-[215px] h-[412px] w-[686px] opacity-[var(--opacity-disabled)] blur-[82px]">
            <div className="absolute inset-0 overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`${ASSET}image-297.png`}
                alt=""
                width={2000}
                height={1121}
                className="absolute left-[-9.93%] top-[-11.97%] h-[111.97%] w-[119.86%] max-w-none"
              />
            </div>
            <div className="absolute inset-0 bg-[color-mix(in_srgb,var(--color-text-ai)_calc(var(--opacity-disabled)*100%),transparent)]" />
            <div className="absolute inset-0 bg-[color-mix(in_srgb,var(--color-bg-overlay)_calc(var(--opacity-disabled)*100%),transparent)]" />
          </div>
        </div>

        {/* Figma 18532:50469 "Frame 2147224631" — the glass window, now the product's screen
            itself, with the run's stages under it. Its second prompt bar, star texture and
            colour balls are not drawn: the page's prompt bar is right above it (owner,
            2026-12-06: "there is a prompt box above, why another one here?"). */}
        <div className="relative mx-auto w-[1058px] max-w-[calc(100%-32px)]">
          <ProductStages />
        </div>
      </div>

      {/* ── Block 3: the drone over the globe, now after the window (Figma y 669–1245,
          layers at Figma y − 669). Its glows sit under everything, so they reach up
          behind the window without covering it. ─────────────────────────────── */}
      <div aria-hidden className="pointer-events-none relative h-[640px]">
        <div className="absolute left-[calc(50%-720px)] top-0 h-full w-[1440px]">
          {/* Figma 18532:46270 "Frame 2147224629" / Layer_1 — the globe line art (70%), exported.
              The frame's bottom layer, so it sits under everything (below z 0 in the section). */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`${ASSET}globe-art.png`}
            alt=""
            width={1440}
            height={598}
            className="absolute left-0 top-[52px] -z-sticky h-[598px] w-[1440px] max-w-none mix-blend-plus-lighter"
          />
          {/* Figma 18532:50462 "Ellipse 1655" — #063883, blur 270 */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`${ASSET}ellipse-1655.svg`}
            alt=""
            width={1009}
            height={938}
            className="absolute left-[217px] top-[-139px] -z-sticky h-[938px] w-[1009px] max-w-none"
          />
          {/* Figma 18532:50463 "Ellipse 1657" — #030612, blur 270 */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`${ASSET}ellipse-1657.svg`}
            alt=""
            width={1823}
            height={938}
            className="absolute left-[-203px] top-[291px] -z-sticky h-[938px] w-[1823px] max-w-none"
          />
          {/* Figma 18532:50464 — the drone, 482 × 482 rotated −6.37° about its top-left */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`${ASSET}drone.png`}
            alt=""
            width={482}
            height={482}
            className="absolute left-[497.455px] top-[9px] size-[482px] max-w-none origin-top-left rotate-[6.367deg]"
          />
          {/* Figma 18532:50466 "Rectangle 42389" — dark band, 70%, blur 34 (its 3px background blur is not drawn) */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`${ASSET}band-42389.svg`}
            alt=""
            width={1508}
            height={456.5}
            className="absolute left-[-34px] top-[523.5px] h-[456.5px] w-[1508px] max-w-none"
          />
        </div>
      </div>
    </section>
  );
}

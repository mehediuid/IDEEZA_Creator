"use client";

// Client module: the deck below plays with the page's scroll from 1280.
//
// Ownership & Monetization — Figma IDEEZA Website V-2, 18714:24830: the
// centred section heading over the section's glows and photo texture, and the
// two calls to action at the foot.
//
// 2026-12-06 (website study; owner: "use the design scale and the UX scale to
// decide what these sections should really be, and build it"). The study's
// finding: the section sold "Passive Income" and "Protected IP" beside an
// "Enter The IDZ NFT" art card, and never said what IDEEZA actually sells. The
// three ways to sell are what sets it apart, so the section shows them as
// three cards:
//   - Main NFT: the whole project; the buyer gets it as their own project.
//   - Physical NFT: a copy others can build (1 unit for personal use, 50 for
//     business, IDEEZA's rule); the units left go with a copy sold on.
//   - Virtual NFT: the 3D model and preview, for visual use.
// Each says who buys it and what happens when it sells again (the royalty),
// and one plain line says selling runs on a test network today. Figma's
// feature list, its tags and the art card with its rings gave way to the
// cards; the heading, the glows and the two buttons stay.
//
// Then (owner: "make it more beautiful; the interaction is weird: two cards
// lie there while the third slides over them. The first card should land, the
// second land on it, the third on top, and then all three slide on together").
// Each card's picture is a render made for this page in the page's own art
// style (public/landing/ownership/kind-*.webp: the whole project in a glass
// case, a finished lamp beside a stack of its boards, the lamp as a 3D
// wireframe), with the real buy box on that tab standing on it.
// 2026-12-09 (owner: one innovative product through the whole site, not a
// lamp): the renders and buy boxes are Desk Companion Robot's, the hero's run
// and the Marketplace stage's listing (context/samples/website-generated-2026-12-09). From 1280,
// with motion allowed, the deck is pinned while you scroll: the second card
// rises from below and lands on the first, then the third on the second (the
// cards under it step back a little and dim, so the stack shows), and once
// the third has landed the whole deck scrolls on as one. Narrower, or with
// reduced motion, the cards simply stack down the page: words beside the
// render from a tablet, the render under the words on a phone.

import * as React from "react";
import Link from "next/link";
import { buttonVariants } from "@/components/ideeza/button";
import { Icon } from "@/components/dashboard/icon";
import { KIND_ICON } from "@/components/marketplace/kind-icon";
import { LandingSectionHeader } from "@/components/landing/section-header";
import { CARD_GLASS } from "@/components/landing/what-you-can-do";
import { LANDING_SECONDARY } from "@/components/landing/buttons";
import { REDUCED_MOTION, WIDE, useMediaQuery } from "@/components/landing/use-media";
import { cn } from "@/lib/utils";

const ASSETS = "/landing/ownership";

type Kind = {
  kind: "main" | "physical" | "virtual";
  name: string;
  title: string;
  body: string;
  facts: { term: string; detail: string }[];
  /** The render the buy box stands on (made for this page, no words or people in it). */
  picture: string;
  /** The top of the Marketplace buy box on this kind's tab (public/landing/real), 2× of a 360 box. */
  screen: { src: string; height: number; alt: string };
};

const KINDS: Kind[] = [
  {
    kind: "main",
    name: "Main NFT",
    title: "The Whole Project",
    body: "Sell the project itself, with every product and file in it. The buyer gets it as their own project.",
    facts: [
      { term: "Who buys it", detail: "Someone who wants to own and run the project" },
      { term: "How you sell it", detail: "At your price, or as an auction" },
    ],
    picture: `${ASSETS}/kind-main.webp`,
    screen: {
      src: "/landing/real/own-main.webp",
      height: 466,
      alt: "The Marketplace buy box of Desk Companion Robot on the Main NFT tab: the whole project, 0.2 ETH, Buy now.",
    },
  },
  {
    kind: "physical",
    name: "Physical NFT",
    title: "A Copy Others Can Build",
    body: "Each copy gives its buyer the files to build it: the board, the firmware, the wiring and the 3D model. A copy makes up to 1 unit for personal use, or 50 for business.",
    facts: [
      { term: "Who buys it", detail: "Makers and companies who want to build it" },
      { term: "When it sells again", detail: "You get a royalty, and the units left go with the copy" },
    ],
    picture: `${ASSETS}/kind-physical.webp`,
    screen: {
      src: "/landing/real/own-physical.webp",
      height: 740,
      alt: "The Marketplace buy box on the Physical NFT tab: a licence to build the robot, Personal use at 0.03 ETH making up to 1 unit, Business use at 0.04 ETH making up to 50 units.",
    },
  },
  {
    kind: "virtual",
    name: "Virtual NFT",
    title: "The 3D Model, for Visual Use",
    body: "The 3D model and its preview, for games, films, renders and showcases. It holds no board or firmware files.",
    facts: [
      { term: "Who buys it", detail: "Studios, game makers and anyone who needs the model" },
      { term: "When it sells again", detail: "You get a royalty" },
    ],
    picture: `${ASSETS}/kind-virtual.webp`,
    screen: {
      src: "/landing/real/own-virtual.webp",
      height: 866,
      alt: "The Marketplace buy box on the Virtual NFT tab: a licence to the robot's digital twin with its 3D model and preview, Personal use at 0.01 ETH, Business use at 0.02 ETH, and Buy now.",
    },
  },
];

/** How far each card under the top one steps back: up (so its edge shows above), smaller, darker. */
const STEP_PX = 24;
const STEP_SCALE = 0.05;
/** Where in the pinned scroll each card after the first rises and lands (share of the travel). */
const LAND = [
  [0, 0],
  [0.06, 0.42],
  [0.5, 0.86],
] as const;

const easeOut = (t: number) => 1 - (1 - t) ** 3;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** One kind's card: words on the left, the render with the real buy box on the right (from a tablet; on a phone the render under the words). */
function KindCard({ k, cardRef, shadeRef }: { k: Kind; cardRef?: (el: HTMLElement | null) => void; shadeRef?: (el: HTMLDivElement | null) => void }) {
  return (
    <article
      ref={cardRef}
      aria-labelledby={`ownership-${k.kind}`}
      className={cn(
        "relative isolate grid overflow-hidden rounded-3xl bg-[var(--color-bg-page)] md:grid-cols-[minmax(0,1fr)_minmax(0,44%)] xl:h-full xl:grid-cols-[minmax(0,1fr)_minmax(0,560px)]",
        CARD_GLASS,
      )}
    >
      <div className="flex flex-col items-start justify-center gap-8 p-12 md:gap-12 md:p-16 xl:py-16 xl:pl-24 xl:pr-16">
        <span className="flex items-center gap-4 rounded-full border border-solid border-[var(--color-border-default)] bg-[var(--color-bg-surface)] px-6 py-2">
          <Icon icon={KIND_ICON[k.kind]} size={16} className="text-[color:var(--color-icon-brand)]" />
          <span className="font-display text-md font-semibold leading-md tracking-normal text-[color:var(--color-text-primary)]">{k.name}</span>
        </span>
        <h3 id={`ownership-${k.kind}`} className="font-display text-3xl font-semibold leading-3xl tracking-close text-[color:var(--color-text-primary)] xl:text-5xl xl:leading-5xl">
          {k.title}
        </h3>
        <p className="font-display text-lg font-regular leading-lg tracking-normal text-[color:var(--color-text-secondary)] xl:text-xl xl:leading-xl">{k.body}</p>
        <dl className="m-0 grid w-full gap-8 border-t border-solid border-[var(--color-border-subtle)] pt-12 xl:grid-cols-2">
          {k.facts.map((f) => (
            <div key={f.term} className="flex flex-col gap-2">
              <dt className="font-display text-md font-medium leading-md tracking-normal text-[color:var(--color-text-tertiary)]">{f.term}</dt>
              <dd className="m-0 font-display text-lg font-regular leading-lg tracking-normal text-[color:var(--color-text-primary)]">{f.detail}</dd>
            </div>
          ))}
        </dl>
      </div>

      {/* The render, faded into the card (on its left beside the words, at its top under them), with
          the real buy box standing on it. Held 1px inside the card so the card's lit edge stays whole. */}
      <div className="relative m-px min-h-[340px] overflow-hidden rounded-[inherit] md:min-h-[440px] xl:min-h-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={k.picture} width={1024} height={1280} alt="" aria-hidden="true" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover object-[50%_30%]" />
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,var(--color-bg-page),transparent_20%,transparent_60%,var(--color-bg-page))] md:bg-[linear-gradient(to_right,var(--color-bg-page),transparent_30%)]" />
        <div className="absolute bottom-0 left-1/2 w-[min(300px,72%)] -translate-x-1/2 translate-y-[12%] overflow-hidden rounded-xl border border-solid border-[var(--color-border-strong)] bg-[var(--color-bg-page)] shadow-6 [mask-image:linear-gradient(to_bottom,var(--color-bg-page)_76%,transparent)] md:w-[min(300px,80%)] xl:left-auto xl:right-24 xl:translate-x-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={k.screen.src} width={716} height={k.screen.height} alt={k.screen.alt} loading="lazy" decoding="async" className="block w-full" />
        </div>
      </div>

      {/* Darkens the card while others lie on it (set while the deck plays). */}
      <div ref={shadeRef} aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit] bg-[var(--color-bg-page)] opacity-0" />
    </article>
  );
}

/** From 1280 with motion: the deck pinned while the cards land one on another, then scrolling on as one. */
function Deck() {
  const track = React.useRef<HTMLDivElement>(null);
  const cards = React.useRef<Array<HTMLElement | null>>([]);
  const shades = React.useRef<Array<HTMLDivElement | null>>([]);

  React.useEffect(() => {
    let raf = 0;
    const draw = () => {
      raf = 0;
      const t = track.current;
      if (!t) return;
      const vh = window.innerHeight;
      const travel = t.offsetHeight - vh;
      const p = travel > 0 ? clamp01(-t.getBoundingClientRect().top / travel) : 0;
      const landed = LAND.map(([from, to], i) => (i === 0 ? 1 : easeOut(clamp01((p - from) / (to - from)))));
      cards.current.forEach((card, i) => {
        if (!card) return;
        const above = landed.slice(i + 1).reduce((sum, e) => sum + e, 0);
        const rise = i === 0 ? 0 : (1 - landed[i]) * vh;
        card.style.transform = `translate3d(0, ${rise - above * STEP_PX}px, 0) scale(${1 - above * STEP_SCALE})`;
        const shade = shades.current[i];
        if (shade) shade.style.opacity = String(Math.min(0.6, above * 0.32));
      });
    };
    const ask = () => {
      if (!raf) raf = window.requestAnimationFrame(draw);
    };
    draw();
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", ask);
    return () => {
      window.removeEventListener("scroll", ask);
      window.removeEventListener("resize", ask);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  return (
    // The track's extra height is the scroll the cards land over; the stage stays pinned through it.
    <div ref={track} className="relative h-[300vh] w-full">
      <div className="sticky top-0 flex h-screen items-center pt-40">
        <ol className="relative m-0 h-[min(560px,calc(100vh-180px))] w-full list-none p-0">
          {KINDS.map((k, i) => (
            <li key={k.kind} className="absolute inset-0 origin-top will-change-transform" style={{ zIndex: i + 1 }}>
              <KindCard
                k={k}
                cardRef={(el) => {
                  cards.current[i] = el?.parentElement ?? null;
                }}
                shadeRef={(el) => {
                  shades.current[i] = el;
                }}
              />
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export function Ownership() {
  const wide = useMediaQuery(WIDE);
  const reduce = useMediaQuery(REDUCED_MOTION);
  const deck = wide && !reduce;

  return (
    // Figma 18714:24830 — fill color/bg/page.
    <section aria-labelledby="ownership-title" className="relative isolate overflow-clip bg-[var(--color-bg-page)]">
      {/* Decoration: a 1440 stage centred on the viewport, layers at their Figma x/y, in Figma order. */}
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-0 -z-sticky ml-[-720px] h-full w-[1440px]">
        {/* Figma 18714:24831 "Color Ball" — two blurred ellipses added onto the page. */}
        <div className="hidden xl:block">
          {/* Figma 18714:24832 Ellipse 1665 */}
          <div className="absolute left-[761.39px] top-[407.14px] flex h-[420.857px] w-[419.797px] items-center justify-center mix-blend-plus-lighter">
            <div className="flex-none rotate-[40.74deg]">
              <div className="relative h-[303.082px] w-[293px] opacity-[var(--opacity-overlay)]">
                <div className="absolute inset-[-73.91%_-76.45%]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`${ASSETS}/color-ball-1.svg`} alt="" width={741} height={751} className="block size-full max-w-none" />
                </div>
              </div>
            </div>
          </div>
          {/* Figma 18714:24833 Ellipse 1666 */}
          <div className="absolute left-[1061.22px] top-[581.14px] flex h-[403.56px] w-[399.556px] items-center justify-center mix-blend-plus-lighter">
            <div className="flex-none -scale-y-100 rotate-[-152.49deg]">
              <div className="relative h-[302.421px] w-[293px] opacity-[var(--opacity-overlay)]">
                <div className="absolute inset-[-74.07%_-76.45%]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`${ASSETS}/color-ball-2.svg`} alt="" width={741} height={751} className="block size-full max-w-none" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Figma 18714:24834 "2026-04-11_17-45-17 2" — the photo texture, a quarter turn, layer blur 54, 16 %.
            Its metadata y=1465 is the rotation origin: the layer covers the whole frame (0–1465). */}
        <div className="absolute left-0 top-0 flex h-[1465px] w-[1440px] items-center justify-center">
          <div className="flex-none -rotate-90">
            <div className="relative h-[1440px] w-[1465px] opacity-[var(--opacity-pressed)] blur-[27px]">
              <div className="absolute inset-0 overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`${ASSETS}/bg-texture.webp`}
                  alt=""
                  width={1199}
                  height={685}
                  className="absolute left-[-95.37%] top-[-12.08%] h-[112.05%] w-[195.37%] max-w-none"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Figma 18714:24835 "Rectangle 2336" — turned 180°, so it sits at x 5 / y −106
            (its metadata x=1445 is the rotation origin, not off-canvas). */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`${ASSETS}/glow-top.svg`}
          alt=""
          width={2020}
          height={1026}
          className="absolute left-[-285px] top-[-396px] h-[1026px] w-[2020px] max-w-none rotate-180"
        />

        {/* Figma 18714:24836 "Rectangle 2337" — the dark fade into the next section (mirrored). */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`${ASSETS}/glow-bottom.svg`}
          alt=""
          width={1960}
          height={1030}
          className="absolute bottom-[-601px] left-[-260px] h-[1030px] w-[1960px] max-w-none -scale-x-100"
        />
      </div>

      <div className="relative mx-auto flex w-full max-w-[1260px] flex-col items-center gap-24 px-8 py-40 xl:gap-32 xl:px-0 xl:py-48">
        {/* Figma 18714:24859 — eyebrow, Display/MD title, Heading/H4 lead, centred. */}
        <LandingSectionHeader
          id="ownership-title"
          eyebrow="Ownership & Monetization"
          title="Your Design. Your Product. Your Revenue."
          lead={
            <span className="mx-auto block max-w-[790px]">
              IDEEZA gives you real ownership of what you create, and three ways to sell it.
            </span>
          }
        />

        {deck ? (
          <Deck />
        ) : (
          <ol className="m-0 flex w-full list-none flex-col gap-12 p-0">
            {KINDS.map((k) => (
              <li key={k.kind}>
                <KindCard k={k} />
              </li>
            ))}
          </ol>
        )}

        <div className="flex flex-col items-center gap-12">
          <p className="text-center font-display text-lg font-regular leading-lg tracking-normal text-[color:var(--color-text-tertiary)]">
            Selling runs on a test network today.
          </p>
          {/* Figma 18714:24909 — A01 Button 2XL pair, 16 apart. */}
          <div className="flex flex-wrap items-center justify-center gap-8">
            {/* Figma 18714:24910 — Primary. Publishing starts from one of your projects. */}
            <Link
              href="/projects"
              className={cn(
                buttonVariants({ hierarchy: "primary", size: "2xl" }),
                // color/button/primary-bg (+ hover, pressed) by their role tokens: the page pins
                // data-theme="dark" on its wrapper, so the component aliases on :root read light.
                "rounded-full bg-[var(--color-bg-brand)] hover:bg-[var(--color-bg-brand-hover)] active:bg-[var(--color-bg-brand-pressed)]",
              )}
            >
              Publish as Digital Product
            </Link>
            {/* Figma 18714:24911 */}
            <Link href="/marketplace" className={cn(buttonVariants({ hierarchy: "secondary", size: "2xl" }), LANDING_SECONDARY)}>
              Explore Marketplace
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

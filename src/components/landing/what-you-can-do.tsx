"use client";

// "What You Can Do" — Figma IDEEZA Website V-2, 18532:51957: the section
// header, the haze over it, and the capability cards in the glass card frame.
//
// 2026-12-06 (website study; owner: "use the design scale and the UX scale to
// decide what these sections should really be, and build it", then: "why only
// 3 cards? we have 6; the presentation should feel big; generate images that
// match the platform if that helps, don't just paste screenshots").
//   - Six cards, one per thing IDEEZA does: AI Design Generation, Engineer Mode
//     and Digital Ownership (Figma's three), then Sell on the Marketplace, Hire
//     Freelancers and Get It Manufactured (the app's Explore marketplace,
//     Freelance and Manufacturing).
//   - Laid out as a bento: AI Design Generation wide beside Engineer Mode, the
//     three middle cards in a row, Get It Manufactured across the foot.
//   - Each card's picture is a stage: a render made for this page in the
//     page's own art style (public/landing/what-you-can-do/stage-*.webp, made
//     with ChatGPT from the hero's 3D art and the lamp IDEEZA AI drew), with
//     the real IDEEZA screen of that capability standing on it
//     (public/landing/real/ui-*.webp). The render sets the mood; the screen is
//     the proof.
//   - 2026-12-09 (owner: one innovative product through the whole site, not
//     a lamp): AI Design Generation's and the Marketplace's renders, and the
//     AI, Digital Ownership and Marketplace screens, are Desk Companion
//     Robot's — the hero's run and its listing.
//   - Digital Ownership's words no longer promise that nobody can copy a
//     design (an NFT proves who holds it; it doesn't stop copies). The fix to
//     Figma's words: "firmware a matching" → "firmware and a matching".
// Figma's slider and pager went with the grid: nothing hides off to the side.
//
// 2026-12-08 (owner: "too text heavy, the paragraphs look bold and are hard to
// read"): every card's words are Regular (were Medium), one or two short
// sentences, at most 560 px wide; the screens carry the detail.

import { FactoryIcon, LaptopIcon, ShoppingBag01Icon } from "@hugeicons/core-free-icons";
import { Icon, type IconValue } from "@/components/dashboard/icon";
import { LandingSectionHeader } from "@/components/landing/section-header";
import { cn } from "@/lib/utils";

const ASSETS = "/landing/what-you-can-do";

type Picture = { src: string; width: number; height: number };

type Card = {
  id: string;
  /** Figma node of the card frame (Figma draws the first three). */
  node?: string;
  /** Figma's icon file, or the app's own icon for the capability (as the sidebar shows it). */
  icon: { file: string } | { app: IconValue };
  title: string;
  body: string;
  /** The render the screen stands on (made for this page, no words or people in it). */
  stage: Picture & { position?: string };
  /** The real IDEEZA screen, and where it stands on the stage (share of the stage's width). */
  screen: Picture & { alt: string; place: string };
};

const CARDS: Card[] = [
  {
    id: "ai",
    node: "18532:51968",
    icon: { file: "icon-ai-design.svg" }, // Figma 18532:51970
    title: "AI Design Generation", // Figma 18532:51975
    body: "Create complete hardware designs using AI. Describe your idea and instantly generate PCB layouts, firmware and a matching 3D enclosure.", // Figma's words
    stage: { src: `${ASSETS}/stage-ai.webp`, width: 1672, height: 941, position: "object-right" },
    screen: {
      src: "/landing/real/ui-ai.webp",
      width: 938,
      height: 1040,
      alt: "The IDEEZA AI conversation for Desk Companion Robot: the creator asks “Make the head 10 mm bigger so the face is easier to see”, and IDEEZA AI answers that it will draw a new look and redo the 3D Module and assembly, keeping the schematic, PCB, BOM and firmware, nothing charged until they say go, with Make the change for 4 credits and Cancel.",
      place: "left-[6%] top-[12%] w-[34%]",
    },
  },
  {
    id: "engineer",
    node: "18532:51978",
    icon: { file: "icon-engineer-mode.svg" }, // Figma 18532:51980
    title: "Engineer Mode", // Figma 18532:51987
    body: "Take full control with advanced engineering tools. Edit schematics, modify firmware, and fine-tune every component as needed.", // Figma 18532:51989
    stage: { src: `${ASSETS}/stage-engineer.webp`, width: 1536, height: 1024 },
    screen: {
      src: "/landing/real/ui-engineer.webp",
      width: 1746,
      height: 1500,
      alt: "The IDEEZA editor, editing Desk Companion Robot's schematic by hand: the Project, Edit, Insert, Design, Arrange, View and Export menus, Schematic and PCB, the toolbar and drawing tools, and the sheet's Connectors, Power, Controller and Peripherals blocks, with Cancel and Save.",
      place: "left-[6%] top-[20%] w-[104%]",
    },
  },
  {
    id: "ownership",
    node: "18532:51990",
    icon: { file: "icon-digital-ownership.svg" }, // Figma 18532:51992
    title: "Digital Ownership", // Figma 18532:51997
    body: "Mint your project as an NFT. Its record on the blockchain shows who holds it, and goes with it when it sells.",
    stage: { src: `${ASSETS}/stage-ownership.webp`, width: 1536, height: 1024 },
    screen: {
      src: "/landing/real/ui-ownership.webp",
      width: 1024,
      height: 630,
      alt: "On the blockchain, for the Main NFT of Desk Companion Robot: Base Sepolia (Testnet), collection My IDEEZA Collection, token #1 minted when it's bought, held by Maya Karim, no transaction yet, and a note that this testnet demo is not on a real blockchain.",
      place: "left-[6%] top-[46%] w-[128%]",
    },
  },
  {
    id: "marketplace",
    icon: { app: ShoppingBag01Icon },
    title: "Sell on the Marketplace",
    body: "Sell the whole project or its copies as Main, Physical or Virtual NFTs, and earn a royalty on every resale.",
    stage: { src: `${ASSETS}/stage-marketplace.webp`, width: 1536, height: 1024 },
    screen: {
      // Owner 2026-12-09: the robot's big picture on the robot renders read as "just images"; like the other
      // cards, the screen is the part of the page you read: its marketplace page's header.
      src: "/landing/real/ui-market.webp",
      width: 1248,
      height: 468,
      alt: "Desk Companion Robot's page on the IDEEZA Marketplace: Explore marketplace, the name, Listed, Buy now at 0.2 ETH, created by Maya Karim with 1 product and 2 builds, and what the robot does.",
      place: "left-[6%] top-[42%] w-[128%]",
    },
  },
  {
    id: "freelance",
    icon: { app: LaptopIcon },
    title: "Hire Freelancers",
    body: "Post a job, compare the proposals, and pay through escrow one milestone at a time.",
    stage: { src: `${ASSETS}/stage-freelance.webp`, width: 1536, height: 1024 },
    screen: {
      src: "/landing/real/ui-freelance.webp",
      width: 1597,
      height: 604,
      alt: "The creator's job posts: Solar Charger Board Redesign at $30 to $60 an hour with 2 proposals, Four-Layer Motor Driver Board at $1,500 to $2,500 fixed with 3, Companion App Screens for a Plant Pot, and LoRa Gateway Schematic at $1,100 in milestones with 2.",
      place: "left-[6%] top-[46%] w-[150%]",
    },
  },
  {
    id: "manufacturing",
    icon: { app: FactoryIcon },
    title: "Get It Manufactured",
    body: "Compare quotes from manufacturers side by side, then follow your order until it reaches your door.", // the screen marks each one a sample manufacturer
    stage: { src: `${ASSETS}/stage-manufacturing.webp`, width: 1672, height: 941, position: "object-right" },
    screen: {
      src: "/landing/real/ui-mfg.webp",
      width: 1640,
      height: 453,
      alt: "Two manufacturing quotes for Desk Companion Robot, 100 pieces: PrecisionCircuit Co. at $2,085 with the shortest lead time and Pearl River Manufacturing at $2,026 with the lowest cost, each marked as a sample manufacturer with Message, Reject, Request Revise and a way to accept.",
      place: "left-[4%] top-[30%] w-[64%]",
    },
  },
];

/** What one prompt makes, as the AI workspace names its pieces. */
const MAKES = ["Picture", "Schematic", "Board", "Code", "Parts list", "3D model"];

// Figma 18532:51968 / 51978 / 51990 — the card frame: a 1px
// light-violet stroke at 20 %, radius 20, 32 padding, no fill (drawn here in
// DS colours, opacities and radius). Figma's glass
// effect on it (it has no CSS export) lights the stroke from the left and
// shades the inner edge dark at top-left, light at bottom-right. The ring
// (::before, masked to 1px so it takes no layout room, like Figma's inside
// stroke) rebuilds the stroke; the DS inner elevation stands in for Figma's
// inner shading.
export const CARD_GLASS = cn(
  "before:pointer-events-none before:absolute before:inset-0 before:rounded-[inherit] before:p-px before:content-['']",
  "before:[background:linear-gradient(100deg,color-mix(in_srgb,var(--color-text-primary)_calc(var(--opacity-disabled)*100%),transparent)_0%,color-mix(in_srgb,var(--color-text-primary)_calc(var(--opacity-disabled)*100%),transparent)_17%,color-mix(in_srgb,var(--color-text-primary)_calc(var(--opacity-pressed)*100%),transparent)_42%,color-mix(in_srgb,var(--color-text-primary)_calc(var(--opacity-hover)*100%),transparent)_58%,color-mix(in_srgb,var(--color-text-primary)_calc(var(--opacity-pressed)*100%),transparent)_80%,color-mix(in_srgb,var(--color-text-primary)_calc(var(--opacity-pressed)*100%),transparent)_100%),linear-gradient(color-mix(in_srgb,var(--color-text-ai)_calc(var(--opacity-pressed)*100%),transparent),color-mix(in_srgb,var(--color-text-ai)_calc(var(--opacity-pressed)*100%),transparent))]",
  "before:[mask:linear-gradient(var(--color-bg-page)_0_0)_content-box_exclude,linear-gradient(var(--color-bg-page)_0_0)]",
  "shadow-inner",
);

/** The card's picture: the render, with the real screen standing on it and running on past its foot. */
function Stage({ card, className }: { card: Card; className?: string }) {
  const { stage, screen } = card;
  return (
    <div className={cn("relative isolate overflow-hidden rounded-xl bg-[var(--color-bg-page)]", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={stage.src}
        width={stage.width}
        height={stage.height}
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
        className={cn(
          "absolute inset-0 size-full object-cover transition-transform duration-slower ease-decelerate motion-safe:group-hover:scale-[1.04]",
          stage.position,
        )}
      />
      <div
        className={cn(
          "absolute overflow-hidden rounded-lg border border-solid border-[var(--color-border-strong)] bg-[var(--color-bg-page)] shadow-6",
          "[mask-image:linear-gradient(to_bottom,var(--color-bg-page)_70%,transparent)]",
          "transition-transform duration-slow ease-decelerate motion-safe:group-hover:-translate-y-4",
          screen.place,
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={screen.src} width={screen.width} height={screen.height} alt={screen.alt} loading="lazy" decoding="async" className="block w-full" />
      </div>
      {/* The foot of the picture fades into the card, so the screen runs on rather than stops. */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-[linear-gradient(to_top,var(--color-bg-page),transparent)]" />
    </div>
  );
}

/** The card's icon and title on one line. */
function CardHead({ card, size }: { card: Card; size: "lg" | "md" }) {
  return (
    <div className="flex items-center gap-6">
      {"file" in card.icon ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`${ASSETS}/${card.icon.file}`} width={32} height={32} alt="" className="size-[32px] shrink-0" />
      ) : (
        <Icon icon={card.icon.app} size={32} strokeWidth={1} className="shrink-0 text-[color:var(--color-text-primary)]" />
      )}
      <h3
        className={cn(
          "font-display font-semibold text-[color:var(--color-text-primary)]",
          size === "lg" ? "text-5xl leading-5xl tracking-close" : "text-3xl leading-3xl tracking-slight",
        )}
      >
        {card.title}
      </h3>
    </div>
  );
}

/** A card's words: Regular, one or two short sentences, kept to a readable measure. */
const BODY = "max-w-[560px] font-display text-lg font-regular leading-lg tracking-normal text-[color:var(--color-text-secondary)]";
const FRAME = "group relative flex flex-col gap-12 rounded-2xl p-8 md:p-12";

export function WhatYouCanDo() {
  const [ai, engineer, ...rest] = CARDS;
  const manufacturing = rest[rest.length - 1];
  const middle = rest.slice(0, -1);

  return (
    <section aria-labelledby="what-you-can-do-title" className="relative overflow-hidden bg-[var(--color-bg-page)]">
      {/* Figma 18532:51958 — "Rectangle 2336", the blurred violet haze turned
          180° over the top of the section (export of its visible 1440 x 647,
          drawn on the page colour). */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`${ASSETS}/glow.png`}
        width={1440}
        height={647}
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
        className="pointer-events-none absolute left-1/2 top-0 h-[647px] w-[1440px] max-w-none -translate-x-1/2 select-none"
      />

      <div className="relative mx-auto flex w-full max-w-[1260px] flex-col gap-24 px-8 py-40 xl:gap-32 xl:px-0 xl:py-48">
        {/* Figma 18532:51960 */}
        <LandingSectionHeader
          id="what-you-can-do-title"
          eyebrow="What You Can Do"
          title="Everything You Need to Build, Own & Sell"
          lead={
            <>
              From idea to product — design, develop, protect, and manufacture your hardware in{" "}
              <br className="hidden xl:inline" />
              one seamless workflow.
            </>
          }
        />

        <ul aria-label="What you can do" className="m-0 grid list-none grid-cols-1 gap-12 p-0 md:grid-cols-2 xl:grid-cols-3">
          {/* AI Design Generation — two columns wide: the picture, then its words beside what one prompt makes
              (side by side from a tablet; the picture a wide band there so the card isn't a screen tall).
              No button here: owner 2026-12-09, Try It With Your Idea "does nothing for the user, nobody sees it,
              and sits in a weird place"; the hero's prompt box and Start Project are the way in. */}
          <li data-figma={ai.node} className={cn(FRAME, "md:col-span-2", CARD_GLASS)}>
            <Stage card={ai} className="aspect-[16/10] md:aspect-[21/9] xl:aspect-[2/1]" />
            <div className="grid gap-12 px-2 md:grid-cols-[minmax(0,1fr)_280px] md:gap-16">
              <div className="flex flex-col gap-8">
                <CardHead card={ai} size="lg" />
                <p className={BODY}>{ai.body}</p>
              </div>
              <div className="flex flex-col items-start gap-8">
                <p className="font-display text-md font-medium leading-md tracking-normal text-[color:var(--color-text-tertiary)]">What one prompt makes</p>
                <ul aria-label="What one prompt makes" className="m-0 flex list-none flex-wrap gap-4 p-0">
                  {MAKES.map((m) => (
                    <li
                      key={m}
                      className="rounded-full border border-solid border-[var(--color-border-default)] bg-[var(--color-bg-page)] px-6 py-2 font-display text-md font-medium leading-md tracking-normal text-[color:var(--color-text-primary)]"
                    >
                      {m}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </li>

          {/* Engineer Mode beside it: its picture takes the height the row leaves. */}
          <li data-figma={engineer.node} className={cn(FRAME, CARD_GLASS)}>
            <Stage card={engineer} className="aspect-[16/10] xl:aspect-auto xl:min-h-[240px] xl:flex-1" />
            <div className="flex flex-col gap-8 px-2">
              <CardHead card={engineer} size="md" />
              <p className={BODY}>{engineer.body}</p>
            </div>
          </li>

          {middle.map((card) => (
            <li key={card.id} data-figma={card.node} className={cn(FRAME, CARD_GLASS)}>
              <Stage card={card} className="aspect-[16/10] xl:aspect-[4/3]" />
              <div className="flex flex-col gap-8 px-2">
                <CardHead card={card} size="md" />
                <p className={BODY}>{card.body}</p>
              </div>
            </li>
          ))}

          {/* Get It Manufactured across the foot: its words beside the picture from a tablet. */}
          <li className={cn(FRAME, "md:col-span-2 md:flex-row md:items-center md:gap-16 xl:col-span-3 xl:gap-24", CARD_GLASS)}>
            <div className="order-2 flex flex-col gap-8 px-2 md:order-1 md:w-[38%] md:shrink-0 xl:w-[380px] xl:pl-6">
              <CardHead card={manufacturing} size="lg" />
              <p className={BODY}>{manufacturing.body}</p>
            </div>
            <Stage card={manufacturing} className="order-1 aspect-[16/10] md:order-2 md:flex-1 md:aspect-[4/3] xl:aspect-[21/9]" />
          </li>
        </ul>
      </div>
    </section>
  );
}

"use client";

// One Explore marketplace card (P2-MARKETPLACE-6, -19) — the design system's
// Asset Card, M25 (owner, 2026-11-16: "the card's information isn't right;
// the design system has its cut"). Top to bottom, as M25 draws it:
// - Media: the cover in a 16 px-rounded frame inside the card's 12 px edge,
//   the status badge on it, top right, on a dark overlay fill with white words in
//   either theme ("Buy now", "Auction · 2h left", "Copies", "Resale", "Sold",
//   "Purchased"); and, on a For sale card whose Main NFT is on sale, a
//   second badge of the same look top left saying where its token stands:
//   "Minted" (on the blockchain) or "Lazy mint" (minted when it first sells)
//   — while the Main NFT tag is the lit one (design gap 37, 2026-12-06).
//   The two share one row across the picture, each cut short with "…" before
//   they could meet on the narrowest card;
// - a copy a holder sells on (design gap 36) is a card of its own: "Resale",
//   its kind's tag lit, "Current price", and a Physical copy's "Units left"
//   ("40 of 50") in the End block; it opens the details page on that kind's
//   tab (its product's page for a product's copy), where "From holders"
//   lists it — the page has no way to pick one holder's copy by address;
// - the title (Heading/H4), then the creator (Body/MD) with the stats beside
//   it, views and appreciations in Code/MD — only where they are real (an
//   Innovations sample, or a project shared there); M25's plays count is left
//   out: nothing counts plays;
// - the NFT tags (A18 Tag, Caption/MD): Main NFT, Physical NFT, Virtual NFT,
//   only what is on sale, the one the price is for lit (Selected). They are
//   buttons (owner, 2026-11-16: "the tags are clickable and the price
//   changes"): a click lights that tag and shows its lowest price, and the
//   card's links then open the details page on that tab (?nft=). They sit
//   above the title link's cover, so a click picks, never navigates;
// - a hairline, then the price block: its label, the amount (Heading/H4) and
//   the token apart (Code/MD), and beside it what M25's End block holds — an
//   auction's end, the buyer, a share. They sit at the card's foot, so a row
//   of cards lines its prices up;
// - M25 Hover: the picture gets 60 px shorter and the action button ("View
//   details", "View auction") rises from the card's foot beneath the price.
//   Done with transforms and a clip only (owner, 2026-11-16: the cards jumped,
//   and a hover must touch no other card): the picture's foot is clipped off
//   and the picture re-centred, the words slide up 60 px, the button slides up
//   from below the card's edge, all on one clock — the card's box never
//   changes size, so its row and its neighbours never move. The button is a
//   real one with A01's hover and pressed states, going where the card goes;
//   the title link stays the card's one Tab stop.
// The facts are `listingCardFacts`'s (market-list.ts).

import * as React from "react";
import Link from "next/link";
import { CpuIcon, FavouriteIcon, ImageNotFound01Icon, ViewIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Tag, buttonVariants } from "@/components/ideeza";
import { formatCount } from "@/lib/feed";
import { cardHrefOf, listingCardFacts, type CardTagKind, type MarketItem, type MarketQuery } from "@/lib/market/market-list";
import { NFT_PARAM } from "./offer-tab";
import { cn } from "@/lib/utils";

/* One clock for every part of the hover (duration-normal, ease-decelerate), so the picture, the words and
   the button move as one. Written into each class string so every transition names its DS duration. */

export type CardStats = { views: number; appreciations: number };

/** M25's badge on the picture. */
const BADGE =
  "inline-flex h-[28px] min-w-0 items-center overflow-hidden rounded-[var(--radius-2xl)] bg-[color-mix(in_srgb,var(--color-bg-overlay)_calc(var(--opacity-muted)*100%),transparent)] px-6 text-md font-medium leading-md text-text-on-brand";

export function ListingCard({
  item,
  tab,
  now,
  heldPct,
  creator,
  stats,
}: {
  item: MarketItem;
  tab: MarketQuery["tab"];
  /** The page's minute clock. */
  now: number;
  /** For sale only: the share the active buyer already holds of this project, or null. */
  heldPct: number | null;
  /** Who made it: a sample's creator, else this browser's creator by name. */
  creator: string;
  /** Its Innovations counts, when it has them. */
  stats: CardStats | null;
}) {
  const [imgOk, setImgOk] = React.useState(true);
  const [picked, setPicked] = React.useState<CardTagKind | null>(null);
  const hasCover = Boolean(item.cover);
  const f = listingCardFacts(item, now, tab, heldPct, picked);
  // Clickable only where there is a choice: a card for sale with more than one kind on it.
  const pickable = f.tags.length > 1 && tab === "forSale" && !item.sale;
  const href = cardHrefOf(item, picked, NFT_PARAM);

  return (
    <article
      className={cn(
        // overflow-hidden: the button waits below the card's edge until a hover brings it up.
        "group relative flex h-full flex-col gap-10 overflow-hidden rounded-[var(--radius-2xl)] border border-solid bg-bg-surface px-6 pb-10 pt-6 [container-type:inline-size]",
        // M25's border is the card-glow paint style (brand border at the DS disabled opacity); its hover is the brand border.
        "border-[color-mix(in_srgb,var(--color-border-brand)_calc(var(--opacity-disabled)*100%),transparent)] transition-colors duration-fast motion-reduce:transition-none [@media(hover:hover)]:hover:border-border-brand",
      )}
    >
      {/* M25's media, 372 × 233 at a 372 px content width. Its box keeps that height; a hover clips 60 px off
          its foot (rounded like the frame) and lifts the picture 30 px, so it re-centres as M25's does. */}
      <div
        className={cn(
          "relative h-[62.63cqw] w-full shrink-0 overflow-hidden rounded-[var(--radius-2xl)] bg-bg-surface-raised",
          "[clip-path:inset(0_0_0_0_round_var(--radius-2xl))] transition-[clip-path] duration-normal ease-decelerate motion-reduce:transition-none",
          // Hover only where a pointer hovers: a tap never leaves a card half-open.
          "[@media(hover:hover)]:group-hover:[clip-path:inset(0_0_60px_0_round_var(--radius-2xl))]",
        )}
      >
        {hasCover && imgOk ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.cover!}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setImgOk(false)}
            className={cn("absolute inset-0 h-full w-full object-cover transition-transform duration-normal ease-decelerate motion-reduce:transition-none", "[@media(hover:hover)]:group-hover:-translate-y-[30px]")}
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-text-tertiary">
            <Icon icon={hasCover ? ImageNotFound01Icon : CpuIcon} size={20} strokeWidth={1.4} />
            {hasCover && <span className="px-3 text-center text-sm leading-xs">Image didn&apos;t load</span>}
          </div>
        )}
        {/* M25's status badge, top right, and the Main NFT's mint badge, top left: a dark overlay fill and white
            words over any picture, in either theme. One row, so on the narrowest card they shorten, never meet. */}
        <div className="pointer-events-none absolute inset-x-6 top-6 flex items-center gap-4">
          {f.mint && (
            <span className={BADGE}>
              <span className="truncate">
                <span className="sr-only">Main NFT: </span>
                {f.mint}
              </span>
            </span>
          )}
          <span className={cn(BADGE, "ml-auto")}>
            <span className="truncate">{f.badge}</span>
          </span>
        </div>
      </div>

      {/* The words: on hover they slide up the 60 px the picture gave (16 gap + the 44 px button). */}
      <div className={cn("flex min-w-0 flex-1 flex-col px-4 transition-transform duration-normal ease-decelerate motion-reduce:transition-none", "[@media(hover:hover)]:group-hover:-translate-y-[60px]")}>
        <div className="flex flex-col gap-8">
          <div className="flex flex-col gap-4">
            <h3 className="truncate text-2xl font-semibold leading-2xl text-text-primary">
              <Link
                href={href}
                title={item.name}
                // The reset colours every a:hover as a link; M25's title stays the title's ink. The ring is drawn
                // inside the card, which clips what leaves it.
                className="rounded-sm outline-none after:absolute after:inset-0 after:rounded-[var(--radius-2xl)] hover:text-[color:var(--color-text-primary)] focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-border-focus"
              >
                {item.name}
              </Link>
            </h3>
            <div className="flex min-w-0 items-center justify-between gap-6">
              <p className="m-0 min-w-0 truncate text-lg leading-lg text-text-secondary">{creator}</p>
              {stats && (
                <p className="m-0 flex shrink-0 items-center gap-8 font-mono text-md leading-md text-text-secondary">
                  <span className="inline-flex items-center gap-3">
                    <Icon icon={ViewIcon} size={16} />
                    <span className="sr-only">Views </span>
                    {formatCount(stats.views)}
                  </span>
                  <span className="inline-flex items-center gap-3">
                    <Icon icon={FavouriteIcon} size={16} />
                    <span className="sr-only">Appreciations </span>
                    {formatCount(stats.appreciations)}
                  </span>
                </p>
              )}
            </div>
          </div>
          <ul role="list" aria-label="On sale" className="m-0 flex list-none flex-wrap gap-4 p-0">
            {f.tags.map((t) => (
              // Above the title link's cover (its ::after), so the tag takes the click.
              <li key={t.kind} className="relative z-sticky">
                {pickable ? (
                  <Tag size="md" selected={t.on} onClick={() => setPicked(t.kind)}>
                    {t.label}
                  </Tag>
                ) : (
                  <Tag size="md" selected={t.on}>
                    {t.label}
                  </Tag>
                )}
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-auto flex flex-col gap-4 pt-6">
          <div aria-hidden className="h-px w-full bg-border opacity-[var(--opacity-disabled)]" />
          <div className="flex items-end justify-between gap-6">
            <div className="flex min-w-0 flex-col">
              <span className="text-lg leading-lg text-text-tertiary">{f.price.label}</span>
              <span className="flex items-end gap-2">
                <span className="text-2xl font-semibold leading-2xl tabular-nums text-text-primary">{f.price.amount}</span>
                {f.price.token && <span className="font-mono text-md leading-md text-text-secondary">{f.price.token}</span>}
              </span>
            </div>
            {f.side && (
              <div className="flex min-w-0 flex-col items-end text-right">
                <span className="text-lg leading-lg text-text-tertiary">{f.side.label}</span>
                <span className="truncate font-mono text-md leading-md text-text-primary">{f.side.value}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* M25 Hover's action button, at the card's foot under the price: it waits 64 px down (its 44 px and the
          card's 20 px edge), below the card's edge, and rises with the words. A real button with A01's own hover,
          pressed and pointer (owner, 2026-11-16: "where is the button's hover?"), going where the card goes. The
          title link is the card's one Tab stop, so this one is out of the Tab order and hidden from a screen reader. */}
      <Link
        href={href}
        tabIndex={-1}
        aria-hidden
        className={cn(
          buttonVariants({ hierarchy: "primary", size: "lg" }),
          // The reset colours every a:hover as a link; the button keeps A01's ink.
          "absolute inset-x-[20px] bottom-[20px] h-[44px] translate-y-[64px] transition-[transform,background-color] duration-normal ease-decelerate motion-reduce:transition-none hover:text-[color:var(--color-button-primary-text)]",
          "[@media(hover:hover)]:group-hover:translate-y-0",
        )}
      >
        {f.action}
      </Link>
    </article>
  );
}

/** Loading (P2-MARKETPLACE-7): M25's shape. Still under reduced motion (`motion-safe:animate-pulse`). */
export function ListingCardSkeleton() {
  return (
    <div
      aria-hidden
      className="flex flex-col gap-10 rounded-[var(--radius-2xl)] border border-solid border-border bg-bg-surface px-6 pb-10 pt-6"
    >
      <div className="aspect-[372/233] rounded-[var(--radius-2xl)] bg-bg-surface-raised motion-safe:animate-pulse" />
      <div className="flex flex-col gap-6 px-4">
        <div className="h-[20px] w-3/4 rounded-sm bg-bg-surface-raised motion-safe:animate-pulse" />
        <div className="h-[16px] w-1/2 rounded-sm bg-bg-surface-raised motion-safe:animate-pulse" />
        <div className="h-[28px] w-2/3 rounded-full bg-bg-surface-raised motion-safe:animate-pulse" />
        <div className="h-[44px] w-2/5 rounded-sm bg-bg-surface-raised motion-safe:animate-pulse" />
      </div>
    </div>
  );
}

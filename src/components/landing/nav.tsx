"use client";

// The landing page's top bar — Figma IDEEZA Website V-2, "NAV Bar Style"
// 18559:65842 (NAV For Waitlist 18559:65583). It stays over the page while
// it scrolls: clear at the top, on the page colour at the DS overlay opacity
// once the page scrolls under it (Figma blurs it 32px; the DS has no blur).
//
// Grouped (owner 2026-12-08, Proposal A of the grouping sample on the Design
// canvas DZ7tyNbwxxFyc6gxq2MAgq): eight links and four buttons no longer fit
// one row (Join Us ran 100 px off a 1280 screen), so the bar holds five things
// and keeps every link: NFT Marketplace on its own and first (owner: the
// marketplace matters, never inside a menu) · IDZ Token ▾ (ICO, Airdrop) ·
// Hackathons · Pricing · Resources ▾ (Tutorials, Blog, About Us, I'm
// Manufacturer). The menus are the DS Menu with real link rows and a line
// under each. Measured at 1280: 976 of 1,120 px.
//
// Where a link has no page in the app yet (Airdrop, I'm Manufacturer, About
// Us) its row stays in the list, greyed, with "Coming soon" under it, rather
// than leading to a 404.
//
// The way in (owner 2026-11-04: one domain, website and platform together;
// useEntry). One main button (owner 2026-12-08: Start Project and Join Us went
// to the same place in every state, so Join Us is gone): signed out, Log in →
// Sign in and Start Project → Sign up (Sign in once this browser has an
// account), each going on into the app; signed in, Log in goes and the button
// reads Open IDEEZA, straight to Home.
//
// From 768 the bar shows as many of its five as fit beside the logo and the
// right side (owner 2026-12-08: on a ~1000 px screen the links had all gone
// into ☰): it measures them (a hidden copy of the row) and keeps them in order,
// so NFT Marketplace stays the longest; whatever doesn't fit waits in the ☰
// menu, which is only there then. Below 1280 the items sit closer (8 px sides,
// the Figma's 12 from 1280), so all five fit from about 960 px. On a phone the
// ☰ menu holds everything in the same groups (two columns; four on a tablet,
// each group under its caps label), with Log in, EN and the main button at its
// foot.

import * as React from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowDown01Icon, Menu01Icon, Cancel01Icon } from "@hugeicons/core-free-icons";
import { buttonVariants } from "@/components/ideeza/button";
import { Menu, type MenuItem } from "@/components/ideeza/menu";
import { useEntry } from "@/components/auth/use-entry";
import { cn } from "@/lib/utils";

/** A link; no `href` = no page yet ("Coming soon"). `hint` is its line in a menu. */
type NavLink = { label: string; href?: string; hint?: string };
type NavGroup = { label: string; links: NavLink[] };

const MARKETPLACE: NavLink = { label: "NFT Marketplace", href: "/marketplace" };
const HACKATHONS: NavLink = { label: "Hackathons", href: "/hackathons" };
// The public price page; /settings/plan asked a visitor to sign up first.
const PRICING: NavLink = { label: "Pricing", href: "/pricing" };

const TOKEN: NavGroup = {
  label: "IDZ Token",
  links: [{ label: "ICO", href: "/balance/buy", hint: "Buy IDZ in the presale" }, { label: "Airdrop" }],
};

const RESOURCES: NavGroup = {
  label: "Resources",
  links: [
    { label: "Tutorials", href: "/tutorials", hint: "Learn IDEEZA step by step" },
    { label: "Blog", href: "/blog", hint: "Updates and stories" },
    { label: "About Us" },
    { label: "I'm Manufacturer" },
  ],
};

/** The bar, left to right. */
const BAR: (NavLink | NavGroup)[] = [MARKETPLACE, TOKEN, HACKATHONS, PRICING, RESOURCES];

const isGroup = (x: NavLink | NavGroup): x is NavGroup => "links" in x;

const SOON_WORDS = "Coming soon";

// Figma "Navigation Item": 44 tall, 12/8 padding, Body/MD Medium.
const ITEM =
  "flex h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-full px-6 py-4 font-display text-lg font-medium leading-lg tracking-normal text-[color:var(--color-text-primary)] transition-colors duration-fast ease-standard hover:bg-[var(--color-glass-border-subtle)] focus-visible:outline-none focus-visible:shadow-focus-brand";

/** A link with no page yet, in the ☰ menu: its name, "Coming soon" under it. */
const SOON = "h-auto min-h-[44px] cursor-default flex-col items-start gap-0 py-1 hover:bg-transparent";

function NavItem({ link, className }: { link: NavLink; className?: string }) {
  if (!link.href) {
    return (
      <span role="link" aria-disabled="true" className={cn(ITEM, SOON, className)}>
        {link.label}
        <span className="text-sm font-regular leading-xs text-[color:var(--color-text-tertiary)]">{SOON_WORDS}</span>
      </span>
    );
  }
  return (
    <Link href={link.href} className={cn(ITEM, className)}>
      {link.label}
    </Link>
  );
}

function Chevron({ open, size = 20 }: { open: boolean; size?: number }) {
  return (
    <HugeiconsIcon
      icon={ArrowDown01Icon}
      size={size}
      color="currentColor"
      strokeWidth={1.5}
      aria-hidden
      className={cn("shrink-0 transition-transform duration-fast ease-standard motion-reduce:transition-none", open && "rotate-180")}
    />
  );
}

const rowsOf = (group: NavGroup): MenuItem[] =>
  group.links.map((l) => ({
    id: l.label,
    label: l.label,
    href: l.href,
    disabled: !l.href,
    hint: l.href ? l.hint : SOON_WORDS,
  }));

/** IDZ Token ▾ / Resources ▾ — Figma 18559:65807: semibold with a 20px chevron. */
function GroupMenu({ group, className }: { group: NavGroup; className?: string }) {
  return (
    <Menu
      label={group.label}
      items={rowsOf(group)}
      trigger={(props, { open }) => (
        <button
          type="button"
          {...props}
          className={cn(ITEM, className, "border-solid border-0 bg-transparent font-semibold", open && "bg-[var(--color-glass-border-subtle)]")}
        >
          {group.label}
          <Chevron open={open} />
        </button>
      )}
    />
  );
}

/** EN ▾ — Figma 18586:13555: A01 ghost, 48 tall, label then a 24px chevron. `row`: in the ☰ menu. */
function LanguageMenu({ row = false }: { row?: boolean }) {
  return (
    <Menu
      label="Language"
      align={row ? "start" : "end"}
      items={[{ id: "en", label: "English", selected: true }]}
      trigger={(props, { open }) => (
        <button
          type="button"
          {...props}
          aria-label="Language: English"
          className={
            row
              ? cn(ITEM, "justify-start border-solid border-0 bg-transparent font-semibold", open && "bg-[var(--color-glass-border-subtle)]")
              : "flex h-[48px] items-center justify-center gap-2 rounded-full border-solid border-0 bg-transparent py-6 pl-6 pr-0 font-display text-lg font-semibold leading-lg tracking-wide text-[color:var(--color-button-secondary-text)] focus-visible:outline-none focus-visible:shadow-focus-brand"
          }
        >
          EN
          <Chevron open={open} size={row ? 20 : 24} />
        </button>
      )}
    />
  );
}

/** The ☰ menu's columns (two on a phone, four on a tablet), and the DS caps label over a group (SelectMenu's group label). */
const GRID = "grid grid-cols-2 gap-2 md:grid-cols-4";
const GROUP_LABEL =
  "m-0 px-6 pb-2 pt-4 text-[length:var(--font-size-2xs)] font-[var(--font-weight-semibold)] uppercase leading-2xs tracking-caps text-[color:var(--color-text-tertiary)]";

/** A bar item's sides: 8 px below 1280, the Figma's 12 from there. */
const BAR_ITEM = "px-4 xl:px-6";

/** The slot's own sides, so a first or last item's focus ring isn't clipped. */
const SLOT_PAD = 8;

const useIsoLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

/** The ☰ button's size (it shows only while something waits in its menu). */
const BURGER = 44;

/**
 * How many of BAR fit in `slot`, in order, measured on `ghost` (the same items,
 * hidden): again whenever either changes size (a resize, the font arriving).
 * Worked out the same whichever way the width came: all five when they fit
 * with no ☰ beside them, else as many as fit with the ☰ there. Hidden below
 * 768, the slot is 0 wide, so none: the ☰ menu has them all.
 */
function useFit(
  slot: React.RefObject<HTMLDivElement | null>,
  ghost: React.RefObject<HTMLDivElement | null>,
  burger: React.RefObject<HTMLButtonElement | null>,
) {
  const [shown, setShown] = React.useState(BAR.length);
  useIsoLayoutEffect(() => {
    const s = slot.current;
    const g = ghost.current;
    const b = burger.current;
    if (!s || !g || !b) return;
    const fit = () => {
      if (s.clientWidth === 0) return setShown(0);
      const gap = parseFloat(getComputedStyle(b.parentElement ?? b).columnGap) || 0;
      const burgerRoom = BURGER + gap;
      const noBurger = s.clientWidth - SLOT_PAD + (b.offsetWidth > 0 ? burgerRoom : 0);
      const widths = Array.from(g.children, (c) => c.getBoundingClientRect().width);
      if (widths.reduce((a, w) => a + w, 0) <= noBurger) return setShown(widths.length);
      const room = noBurger - burgerRoom;
      let used = 0;
      let n = 0;
      for (const w of widths) {
        used += w;
        if (used > room) break;
        n += 1;
      }
      setShown(n);
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(s);
    watch.observe(g);
    return () => watch.disconnect();
  }, [slot, ghost, burger]);
  return shown;
}

// The bar's one main button: the A01 primary, round like the Figma's Join Us.
const MAIN = cn(buttonVariants({ hierarchy: "primary", size: "2xl" }), "rounded-full");

/**
 * `hidden`: the bar slides up out of view (a hackathon page hands the top to
 * its own section bar while scrolling down); never while its menu is open.
 */
export function LandingNav({ hidden = false }: { hidden?: boolean } = {}) {
  const [menuWanted, setMenuWanted] = React.useState(false);
  // Clear over the hero at the top of the page (Figma draws it over the art), the DS fill once
  // anything scrolls under it.
  const [under, setUnder] = React.useState(false);
  React.useEffect(() => {
    const onScroll = () => setUnder(window.scrollY > 0);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const { signedIn, into, signInHref } = useEntry();
  const main = signedIn ? { label: "Open IDEEZA", href: "/" } : { label: "Start Project", href: into() };
  const slotRef = React.useRef<HTMLDivElement>(null);
  const ghostRef = React.useRef<HTMLDivElement>(null);
  const burgerRef = React.useRef<HTMLButtonElement>(null);
  const shown = useFit(slotRef, ghostRef, burgerRef);
  // Everything fits from 768: no ☰ there, and a ☰ menu opened on a narrower screen goes with it.
  // Below 768 `shown` is 0, so this only bites from 768.
  const allShown = shown >= BAR.length;
  const mobileOpen = menuWanted && !allShown;
  const away = hidden && !mobileOpen;
  /** In the ☰ menu from 768, only what the bar couldn't hold. */
  const inBar = (x: NavLink | NavGroup) => BAR.indexOf(x) < shown;

  return (
    <header inert={away} className={cn("fixed inset-x-0 top-0 z-sticky transition-[transform,background-color] duration-slow ease-standard", (under || mobileOpen) && "bg-[color-mix(in_srgb,var(--color-bg-page)_calc(var(--opacity-overlay)*100%),transparent)]", away && "-translate-y-full")}>
      <nav
        aria-label="Main"
        className="mx-auto flex h-[80px] w-full max-w-[1440px] items-center justify-between px-8 py-8 xl:px-40"
      >
        {/* Figma "logo 3" 18586:11566 — 48 tall, the mark inset 3.765. */}
        <Link href="/landing" aria-label="IDEEZA home" className="flex h-[48px] shrink-0 items-start p-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/landing/nav/logo.svg" alt="IDEEZA" width={80.941} height={33.962} className="mt-2 block h-auto w-[80px]" />
        </Link>

        <div ref={slotRef} className="mx-6 hidden min-w-0 flex-1 items-center justify-center overflow-x-clip px-2 md:flex">
          {BAR.slice(0, shown).map((x) =>
            isGroup(x) ? <GroupMenu key={x.label} group={x} className={BAR_ITEM} /> : <NavItem key={x.label} link={x} className={BAR_ITEM} />,
          )}
        </div>
        {/* The row measured for useFit: every item as the bar draws it, never seen or reached. */}
        <div ref={ghostRef} aria-hidden inert className="pointer-events-none invisible absolute left-0 top-0 hidden md:flex">
          {BAR.map((x) => (
            <span key={x.label} className={cn(ITEM, BAR_ITEM, isGroup(x) && "font-semibold")}>
              {x.label}
              {isGroup(x) ? <Chevron open={false} /> : null}
            </span>
          ))}
        </div>

        <div className="flex shrink-0 items-center justify-end gap-4 xl:gap-6">
          <div className="hidden md:block">
            <LanguageMenu />
          </div>
          <div className="hidden items-center gap-4 md:flex xl:gap-6">
            {!signedIn ? (
              <Link href={signInHref} className={cn(ITEM, BAR_ITEM)}>
                Log in
              </Link>
            ) : null}
            <Link href={main.href} className={MAIN}>
              {main.label}
            </Link>
          </div>
          <button
            ref={burgerRef}
            type="button"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            onClick={() => setMenuWanted(!mobileOpen)}
            className={cn(
              "flex size-[44px] items-center justify-center rounded-full border-solid border-0 bg-transparent text-[color:var(--color-text-primary)] focus-visible:outline-none focus-visible:shadow-focus-brand",
              allShown && "md:hidden",
            )}
          >
            <HugeiconsIcon icon={mobileOpen ? Cancel01Icon : Menu01Icon} size={24} color="currentColor" strokeWidth={1.5} />
          </button>
        </div>
      </nav>

      {mobileOpen ? (
        <div className={cn("border-solid border-0 border-t border-[var(--color-glass-border-subtle)] bg-[var(--color-bg-page)] px-8 pb-8", allShown && "md:hidden")}>
          <div className="flex flex-col gap-6 py-4">
            <div className={cn(GRID, [MARKETPLACE, HACKATHONS, PRICING].every(inBar) && "md:hidden")}>
              {[MARKETPLACE, HACKATHONS, PRICING].map((l) => (
                <NavItem key={l.label} link={l} className={cn("justify-start", inBar(l) && "md:hidden")} />
              ))}
            </div>
            {[TOKEN, RESOURCES].map((g) => (
              <div key={g.label} role="group" aria-label={g.label} className={cn(inBar(g) && "md:hidden")}>
                <p className={GROUP_LABEL}>{g.label}</p>
                <div className={GRID}>
                  {g.links.map((l) => (
                    <NavItem key={l.label} link={l} className="justify-start" />
                  ))}
                </div>
              </div>
            ))}
            <div className="flex flex-col gap-6 md:hidden">
              <div aria-hidden className="h-[var(--border-width-1)] bg-[var(--color-glass-border-subtle)]" />
              <div className={GRID}>
                {!signedIn ? <NavItem link={{ label: "Log in", href: signInHref }} className="justify-start" /> : null}
                <LanguageMenu row />
              </div>
            </div>
          </div>
          <Link href={main.href} className={cn(MAIN, "w-full md:hidden")}>
            {main.label}
          </Link>
        </div>
      ) : null}
    </header>
  );
}

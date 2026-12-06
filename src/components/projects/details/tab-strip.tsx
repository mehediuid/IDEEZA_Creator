"use client";

// The page tab strip (COR-19, COR-20, COR-21; P2-TABS-1, P2-TABS-2): the
// project page's "Project sections" and the product page's "Product sections".
// - It is an ARIA tablist with one Tab stop, the selected tab.
// - ←/→/Home/End go through the shared moveTab, across every group.
// - Groups are split by an `aria-hidden` hairline that is never a tab stop:
//   the product page's "what it is" (Media and the build's pieces) against
//   "who it's for" (Contributors, Customers). An empty group draws nothing.
// - The selected style is neutral: the subtle fill plus a text-primary
//   underline, which is ≥ 3:1 where the fill alone isn't. Never violet.
// - It is one row that scrolls and never wraps, and a tab it has to scroll to
//   is brought into view. The product page's eight tabs don't fit its column
//   at 1366 px with the sidebar open, so the strip says there is more: the
//   edge it can scroll past fades out, and a pointer gets a ‹ / › there that
//   scrolls it (as a scrolling tab bar does elsewhere). The chevrons are for
//   the mouse only — never Tab stops and hidden from assistive tech, since
//   the arrow keys already reach every tab — and absent on a touch screen,
//   where the strip is swiped.
// - No scroll bar under the tabs (owner 2026-12-06: "the scroll bar isn't even
//   needed, the mouse scrolls it"): the fade and the chevrons say there is
//   more, and a mouse wheel over the strip moves it sideways while it can go
//   that way (at an end the page scrolls as usual); a trackpad swipes it.
// - The page owns the URL and the one tabpanel: tabs are id="tab-{id}" and
//   the panel is id="panel-{id}".
// - Its tab, selected and fade classes are exported for a strip of page links
//   that looks the same: the Earn tabs (earn/earn-nav.tsx).

import * as React from "react";
import { ArrowLeft01Icon, ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { moveTab, revealDelta } from "@/lib/ui/tab-keys";
import { cn } from "@/lib/utils";
import { motionReduced } from "@/lib/settings/appearance";

/** `icon` is a picture before the label (the Innovations post's locked pieces wear a lock); the label stays the name.
 *  `mark` sits after the label: the AI workspace's piece state (✓ ready, a spinner while it builds), with its words for
 *  a screen reader inside it. */
export type TabDef<T extends string> = {
  id: T;
  label: string;
  icon?: React.ReactNode;
  mark?: React.ReactNode;
};

export const TAB =
  "inline-flex h-[36px] shrink-0 items-center whitespace-nowrap rounded-t-lg border-b-2 border-solid px-8 text-md font-semibold leading-md outline-none transition-colors duration-normal ease-decelerate motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus max-md:h-[var(--touch-min)] [@media(pointer:coarse)]:h-[var(--touch-min)]";
export const TAB_ON = "border-text-primary bg-bg-subtle text-text-primary";
export const TAB_OFF = "border-transparent text-text-secondary hover:bg-bg-subtle hover:text-text-primary";

/** The fade over an edge the strip can scroll past (a mask, so it reads on any surface). */
export const FADE = {
  start: "[mask-image:linear-gradient(to_left,black_calc(100%_-_var(--spacing-24)),transparent)]",
  end: "[mask-image:linear-gradient(to_right,black_calc(100%_-_var(--spacing-24)),transparent)]",
  both: "[mask-image:linear-gradient(to_right,transparent,black_var(--spacing-24),black_calc(100%_-_var(--spacing-24)),transparent)]",
} as const;

const CHEVRON =
  "absolute inset-y-0 z-sticky hidden w-[var(--spacing-16)] items-center justify-center bg-bg-page text-text-secondary transition-colors duration-fast hover:text-text-primary [@media(hover:hover)_and_(pointer:fine)]:flex";

/** A revealed tab clears the chevron that sits over the edge (32 px) with room to spare. */
const REVEAL_PAD = 44;

type Edges = { start: boolean; end: boolean };

/** One tab button, as the strip draws it. */
function TabButton<T extends string>({
  tab,
  on,
  idOf,
  panelOf,
  onSelect,
}: {
  tab: TabDef<T>;
  on: boolean;
  idOf: (id: T) => string;
  panelOf: (id: T) => string;
  onSelect: (id: T) => void;
}) {
  const { id, label: text, icon, mark } = tab;
  return (
    <button
      id={idOf(id)}
      type="button"
      role="tab"
      aria-selected={on}
      aria-controls={on ? panelOf(id) : undefined}
      tabIndex={on ? 0 : -1}
      data-tab={id}
      onClick={() => onSelect(id)}
      className={cn(TAB, on ? TAB_ON : TAB_OFF, icon || mark ? "gap-2" : null)}
    >
      {icon ? (
        <span aria-hidden className="inline-flex shrink-0">
          {icon}
        </span>
      ) : null}
      {text}
      {mark}
    </button>
  );
}

/** One row that scrolls, with fades and ‹ › for a pointer, no scroll bar, and a mouse wheel that moves it sideways. */
export function TabStrip<T extends string>({
  label,
  groups,
  active,
  onSelect,
  tour,
  className,
  rowClassName,
  idOf = (id) => `tab-${id}`,
  panelOf = (id) => `panel-${id}`,
}: {
  /** The tablist's accessible name: "Project sections", "Product sections". */
  label: string;
  /** The strip's own box: the AI workspace runs it edge to edge in a row of its own (no hairline of its own). */
  className?: string;
  /** The scrolling row: the AI workspace insets the tabs by the page gutter. */
  rowClassName?: string;
  /** Each tab's id and the panel it controls: `tab-{id}` / `panel-{id}` on a page, the workspace's own ids there. */
  idOf?: (id: T) => string;
  panelOf?: (id: T) => string;
  /** The Tour Guide's id for the strip (components/tour). */
  tour?: string;
  /** The tabs in strip order, in groups; a hairline sits between two non-empty groups. */
  groups: readonly (readonly TabDef<T>[])[];
  active: T;
  onSelect: (id: T) => void;
}) {
  const stripRef = React.useRef<HTMLDivElement | null>(null);
  const shown = groups.filter((g) => g.length > 0);
  const ids = shown.flatMap((g) => g.map((t) => t.id));
  const idsKey = ids.join("|");
  const [edges, setEdges] = React.useState<Edges>({ start: false, end: false });

  // Which edges hide a tab: read on scroll and whenever the strip or a tab
  // changes size (the first observation lands before the first paint).
  const measure = React.useCallback(() => {
    const strip = stripRef.current;
    if (!strip) return;
    const max = strip.scrollWidth - strip.clientWidth;
    const next = { start: strip.scrollLeft > 1, end: strip.scrollLeft < max - 1 };
    setEdges((prev) => (prev.start === next.start && prev.end === next.end ? prev : next));
  }, []);
  React.useLayoutEffect(() => {
    const strip = stripRef.current;
    if (!strip || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(strip);
    for (const tab of strip.querySelectorAll<HTMLElement>("[data-tab]")) ro.observe(tab);
    return () => ro.disconnect();
  }, [measure, idsKey]);

  // COR-21: keep the selected tab in view when the strip is scrolled, on
  // arrival (a deep link to ?tab=network) and on every change. Only the strip
  // scrolls sideways; the page never moves.
  React.useEffect(() => {
    const strip = stripRef.current;
    const tab = strip?.querySelector<HTMLElement>(`[data-tab="${active}"]`);
    if (!strip || !tab) return;
    const delta = revealDelta(tab.getBoundingClientRect(), strip.getBoundingClientRect(), REVEAL_PAD);
    if (delta === 0) return;
    const still = motionReduced();
    strip.scrollBy({ left: delta, behavior: still ? "auto" : "smooth" });
  }, [active]);

  // A mouse wheel moves the strip sideways while it can go that way; at an end, or on a strip that fits, the wheel
  // scrolls the page as usual. A sideways swipe (trackpad, Shift + wheel) is the browser's own.
  React.useEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
      const max = strip.scrollWidth - strip.clientWidth;
      if (max <= 0) return;
      const step = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? strip.clientWidth : 1);
      const next = Math.max(0, Math.min(max, strip.scrollLeft + step));
      if (Math.abs(next - strip.scrollLeft) < 1) return;
      e.preventDefault();
      strip.scrollLeft = next;
    };
    strip.addEventListener("wheel", onWheel, { passive: false });
    return () => strip.removeEventListener("wheel", onWheel);
  }, []);

  const page = (dir: 1 | -1) => {
    const strip = stripRef.current;
    if (!strip) return;
    const still = motionReduced();
    strip.scrollBy({ left: dir * Math.round(strip.clientWidth * 0.7), behavior: still ? "auto" : "smooth" });
  };

  const fade = edges.start && edges.end ? FADE.both : edges.start ? FADE.start : edges.end ? FADE.end : null;

  return (
    <div className={cn("relative border-b border-solid border-border", className)}>
      {edges.start && (
        <button
          type="button"
          aria-hidden
          tabIndex={-1}
          // A click scrolls; it never takes the focus off the selected tab.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => page(-1)}
          className={cn(CHEVRON, "left-0")}
        >
          <Icon icon={ArrowLeft01Icon} size={16} />
        </button>
      )}
      <div
        ref={stripRef}
        role="tablist"
        aria-label={label}
        data-tour={tour}
        onKeyDown={(e) => moveTab(e, ids, active, onSelect)}
        onScroll={measure}
        className={cn(
          // relative: a tab's screen-reader words (sr-only, absolute) stay inside the scrolling row; without it they sit
          // past its end and gave the page around it a sideways scroll bar (owner 2026-12-06).
          "relative flex flex-nowrap items-end gap-2 overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          fade,
          rowClassName,
        )}
      >
        {shown.map((group, g) => (
          <React.Fragment key={g}>
            {g > 0 && <span aria-hidden data-divider className="mx-4 mb-3 h-[20px] w-px shrink-0 self-end bg-border-strong" />}
            {group.map((t) => (
              <TabButton key={t.id} tab={t} on={t.id === active} idOf={idOf} panelOf={panelOf} onSelect={onSelect} />
            ))}
          </React.Fragment>
        ))}
      </div>
      {edges.end && (
        <button
          type="button"
          aria-hidden
          tabIndex={-1}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => page(1)}
          className={cn(CHEVRON, "right-0")}
        >
          <Icon icon={ArrowRight01Icon} size={16} />
        </button>
      )}
    </div>
  );
}

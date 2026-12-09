"use client";

// Every mobile popup rises from the bottom, in one style (owner rule,
// Shared kit KIT-RB / KIT-CF):
//
// Owner 2026-12-01 ("the modals look like a junior designer made them; change it in the one
// component so it changes everywhere", then "the colour and the font size are the problem"):
// one panel for both, drawn here only, on bg/page with modal/border at opacity/muted (owner:
// "show it on bg page", "make the border darker", "only DS colours") and in
// the app's own type sizes (a sheet's or a menu's title as a screen title, Heading/H6 16; a
// menu's rows as the app's list rows, Body/SM 14) —
// · Sheet — the M09 Bottom Sheet: radius/3xl on top, Elevation/3 — Modal. A 40 × 4 handle in
//   border/strong 8 from the top, then the header — the title and a plain ✕ (the top bar's
//   ghost icon) on one line, the Body/SM description under them; 24 to the sides — the content
//   (24 to the sides, 12 apart; it scrolls inside the sheet), and the actions (Stacked, XL, full
//   width, the action on top; no line above them), then the home indicator. Pick-one sheets
//   have no actions.
// · ActionSheet — the M12 menu on the same panel, attached at the foot like the Sheet: the
//   handle, the title on the left, then the rows — 48 tall, a plain 20 px icon and the label, as
//   a Settings row. The destructive row (Block, Delete) is red. No Cancel: as on every sheet
//   (owner 2026-11-15), the scrim, a swipe down and Escape close it. Every row and the ✕ show
//   the pressed layer (kit/press.ts).
//   A sheet whose content scrolls draws a hairline under its header once it
//   has scrolled (kit/scroll-edge.tsx).
//
// One scrim, however many layers: color/modal/overlay at opacity/overlay (the
// --color-modal-scrim token), no blur, drawn by the bottom layer only — a
// sheet opened from a sheet sits on the same scrim. Tapping outside and Escape
// close the top layer, Tab stays inside it, and the app behind is inert.
// Dragging the handle down closes it too. With the keyboard up a layer fits
// the part of the screen above it, so a sheet's actions ride on the keyboard
// (KIT-RB-12, KIT-CF-03). Each layer's foot (its actions, composer or home
// indicator) is marked, so a toast stands above it, over the sheet.

import * as React from "react";
import { createPortal } from "react-dom";
import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { Icon, type IconValue } from "@/components/dashboard/icon";
import { useDialogFocus } from "@/components/create/use-dialog-focus";
import { cn } from "@/lib/utils";
import { useFramed, useVisibleViewport } from "../device";
import { HomeIndicator } from "../home-indicator";
import { T } from "../type";
import { PRESSED } from "./press";
import { ScrollEdge } from "./scroll-edge";
import { FOOT_ATTR, LAYER_ATTR } from "./toast";

/** A screen that wears one theme whatever the phone's (the way-in screens are
 *  always on the night): its sheets open in that theme too, though they are
 *  portalled out of it. */
export const ForcedThemeContext = React.createContext<"dark" | null>(null);

const APP_ID = "m-app";

/** Open layers, oldest first: only the top one answers Escape. One scrim, drawn by the lowest
 *  sheet — or, over a full-screen layer (the image viewer covers what is under it), by the
 *  lowest sheet above that. */
const layers: { id: number; opaque: boolean }[] = [];
let nextLayer = 0;
const watchers = new Set<() => void>();
const changed = () => watchers.forEach((w) => w());

function scrimOwner(): number | undefined {
  let owner: number | undefined;
  for (const l of layers) {
    if (l.opaque) owner = undefined;
    else if (owner === undefined) owner = l.id;
  }
  return owner;
}

/** Registers an open layer: the app behind goes inert, Escape closes the top layer only.
 *  True while it is the layer that draws the scrim. `opaque`: a full-screen layer with a
 *  ground of its own (kit/image-viewer.tsx). */
export function useLayer(open: boolean, onClose: () => void, opaque = false): boolean {
  const close = React.useRef(onClose);
  const [base, setBase] = React.useState(true);
  React.useEffect(() => {
    close.current = onClose;
  }, [onClose]);

  React.useLayoutEffect(() => {
    if (!open) return;
    const id = ++nextLayer;
    layers.push({ id, opaque });
    const watch = () => setBase(scrimOwner() === id);
    watchers.add(watch);
    changed();
    const app = document.getElementById(APP_ID);
    if (layers.length === 1) app?.setAttribute("inert", "");
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && layers[layers.length - 1]?.id === id) {
        e.stopPropagation();
        close.current();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      watchers.delete(watch);
      layers.splice(
        layers.findIndex((l) => l.id === id),
        1,
      );
      changed();
      if (layers.length === 0) app?.removeAttribute("inert");
    };
  }, [open, opaque]);
  return base;
}

/** Pulling the handle down: the panel follows the finger, and past a third of
 *  its height (or a flick) it closes. */
function useDragToClose(panel: React.RefObject<HTMLElement | null>, onClose: () => void) {
  const start = React.useRef<{ y: number; t: number } | null>(null);
  const [dy, setDy] = React.useState(0);

  const onPointerDown = (e: React.PointerEvent) => {
    start.current = { y: e.clientY, t: performance.now() };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!start.current) return;
    setDy(Math.max(0, e.clientY - start.current.y));
  };
  const onPointerUp = (e: React.PointerEvent) => {
    if (!start.current) return;
    const moved = Math.max(0, e.clientY - start.current.y);
    const fast = moved / Math.max(1, performance.now() - start.current.t) > 0.6;
    const height = panel.current?.offsetHeight ?? 0;
    start.current = null;
    setDy(0);
    if (moved > height / 3 || (fast && moved > 24)) onClose();
  };
  return {
    offset: dy,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp },
  };
}

function Layer({
  open,
  onClose,
  label,
  initialFocus,
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  initialFocus?: React.RefObject<HTMLElement | null>;
  children: (panel: React.RefObject<HTMLDivElement | null>) => React.ReactNode;
}) {
  const panel = React.useRef<HTMLDivElement>(null);
  const forced = React.useContext(ForcedThemeContext);
  const base = useLayer(open, onClose);
  const keyboard = useVisibleViewport();
  useDialogFocus(open, panel, initialFocus);
  if (!open) return null;
  return createPortal(
    <div
      {...{ [LAYER_ATTR]: "" }}
      data-theme={forced ?? undefined}
      className="fixed inset-0 z-sheet flex flex-col justify-end font-sans"
      style={keyboard ? { top: keyboard.top, height: keyboard.height, bottom: "auto" } : undefined}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close"
        className={cn(
          "absolute inset-0 cursor-default",
          base && "bg-[var(--color-modal-scrim)] motion-safe:animate-in motion-safe:fade-in motion-safe:duration-normal",
        )}
        onClick={onClose}
      />
      <div ref={panel} role="dialog" aria-modal="true" aria-label={label} className="relative flex max-h-full flex-col">
        {children(panel)}
      </div>
    </div>,
    document.body,
  );
}

const RISE = "motion-safe:animate-in motion-safe:slide-in-from-bottom motion-safe:duration-normal motion-safe:ease-decelerate";
/** Both panels: the surface, rounded on top, lifted by the modal shadow (no outline). */
/** Both panels (owner 2026-12-01: "only the design system's colours, nothing of your own"): on
 *  bg/page (the darkest the app uses), edged by modal/border (border/default, the DS's darkest
 *  border) at opacity/muted — DS tokens only, mixed as the DS mixes its own modal/scrim. */
const PANEL =
  "rounded-t-[var(--radius-3xl)] border-[length:var(--border-width-1)] border-b-0 border-solid border-[color:color-mix(in_srgb,var(--color-modal-border)_calc(var(--opacity-muted)*100%),transparent)] bg-bg-page pt-4 shadow-modal";

/** The panel and the handle, for the one panel that isn't a modal layer (the 3D part sheet,
 *  product/model-view.tsx): it looks the same as every sheet. */
export const SHEET_PANEL = PANEL;
export const SHEET_GRIP = "h-[4px] w-[40px] rounded-full bg-[var(--color-border-strong)]";

function Handle({ drag }: { drag: ReturnType<typeof useDragToClose> }) {
  return (
    <div className="flex shrink-0 touch-none justify-center pb-4" {...drag.handlers}>
      <span aria-hidden className={SHEET_GRIP} />
    </div>
  );
}

export function Sheet({
  open,
  onClose,
  title,
  description,
  actions,
  hideClose,
  footer,
  fill,
  initialFocus,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: React.ReactNode;
  /** _Modal actions: the one primary (XL). The ✕, a swipe down and the scrim close the sheet, so
   *  no Cancel button under it (owner 2026-11-15: stacked buttons wasted the thumb zone). A
   *  reason or helper line (`<p>`) sits above the button, whatever its order here. Left out on
   *  pick-one sheets. */
  actions?: React.ReactNode;
  /** No ✕: a step that can't be left (a submitted transaction confirming). */
  hideClose?: boolean;
  /** Pinned under the content in place of the actions (a comment composer): 8 / 24 / 10 / 24. */
  footer?: React.ReactNode;
  /** The tall sheet: as high as a sheet goes (61 under the top), the content filling it. */
  fill?: boolean;
  /** What takes focus when the sheet opens (a composer the sheet was opened to type in); the
   *  first control when left out. */
  initialFocus?: React.RefObject<HTMLElement | null>;
  children?: React.ReactNode;
}) {
  return (
    <Layer open={open} onClose={onClose} label={title} initialFocus={initialFocus}>
      {(panel) => <SheetPanel panel={panel} {...{ onClose, title, description, actions, hideClose, footer, fill, children }} />}
    </Layer>
  );
}

function SheetPanel({
  panel,
  onClose,
  title,
  description,
  actions,
  hideClose,
  footer,
  fill,
  children,
}: {
  panel: React.RefObject<HTMLDivElement | null>;
  onClose: () => void;
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  hideClose?: boolean;
  footer?: React.ReactNode;
  fill?: boolean;
  children?: React.ReactNode;
}) {
  const framed = useFramed();
  const drag = useDragToClose(panel, onClose);
  const body = React.useRef<HTMLDivElement>(null);
  // Only rows (a pick-one sheet, a list): the whole sheet is its foot, so a toast stands above it.
  const rowsOnly = !actions && !footer;
  return (
    <div
      {...(rowsOnly ? { [FOOT_ATTR]: "" } : {})}
      className={cn(
        "flex min-h-0 flex-col",
        PANEL,
        RISE,
        // Clear of the status bar: Figma's tallest sheet stops 61 under the top (8 under the bar).
        framed ? "max-h-[calc(100dvh_-_61px)]" : "max-h-[calc(100dvh_-_env(safe-area-inset-top)_-_var(--spacing-4))]",
        fill && (framed ? "h-[calc(100dvh_-_61px)]" : "h-[calc(100dvh_-_env(safe-area-inset-top)_-_var(--spacing-4))]"),
      )}
      style={drag.offset ? { transform: `translateY(${drag.offset}px)` } : undefined}
    >
      <Handle drag={drag} />
      <div className="flex shrink-0 flex-col gap-2 px-16 pb-8 pt-2">
        <div className="flex min-h-[44px] items-center gap-4">
          {/* Heading/H6, as a screen's own title: a sheet never speaks louder than the screen under it. */}
          <h2 className={cn(T.section, "min-w-0 flex-1")}>{title}</h2>
          {!hideClose && (
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className={cn(
                // The top bar's plain icon: 44 to tap, its ✕ on the 24 px gutter.
                "-mr-5 inline-flex size-[44px] shrink-0 items-center justify-center rounded-full text-[color:var(--color-icon-default)] outline-none transition-colors duration-fast hover:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-border-focus",
                PRESSED,
              )}
            >
              <Icon icon={Cancel01Icon} size={22} />
            </button>
          )}
        </div>
        {description && <p className={T.body}>{description}</p>}
      </div>
      {children != null && <ScrollEdge target={body} />}
      {children != null && (
        // Children never shrink to fit: the body scrolls instead. A card that clips its corners
        // (`overflow: hidden`) would otherwise be squeezed below its rows when the sheet is full
        // (owner 2026-11-15: the second product's row was cut off in "Add to marketplace").
        <div ref={body} className={cn("flex min-h-0 flex-col gap-6 overflow-y-auto overscroll-contain px-16 pb-4 [&>*]:shrink-0", fill && "flex-1")}>
          {children}
        </div>
      )}
      {footer && (
        <div {...{ [FOOT_ATTR]: "" }} className="shrink-0 px-16 pb-5 pt-4">
          {footer}
        </div>
      )}
      {actions && (
        <div {...{ [FOOT_ATTR]: "" }} className="shrink-0">
          <div className="flex flex-col gap-4 px-16 pb-6 pt-6 [&>p]:order-first">{actions}</div>
        </div>
      )}
      <div {...{ [FOOT_ATTR]: "" }} className="shrink-0">
        <HomeIndicator />
      </div>
    </div>
  );
}

export type ActionSheetItem = {
  label: string;
  icon: IconValue;
  onSelect: () => void;
  /** The one red row (Block, Delete) — always last, above Cancel. */
  destructive?: boolean;
};

export function ActionSheet({
  open,
  onClose,
  title,
  items,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  items: ActionSheetItem[];
}) {
  return (
    <Layer open={open} onClose={onClose} label={title ?? "Actions"}>
      {(panel) => <ActionPanel panel={panel} onClose={onClose} title={title} items={items} />}
    </Layer>
  );
}

function ActionPanel({
  panel,
  onClose,
  title,
  items,
}: {
  panel: React.RefObject<HTMLDivElement | null>;
  onClose: () => void;
  title?: string;
  items: ActionSheetItem[];
}) {
  const drag = useDragToClose(panel, onClose);
  return (
    <div
      {...{ [FOOT_ATTR]: "" }}
      className={cn("flex flex-col", PANEL, RISE)}
      style={drag.offset ? { transform: `translateY(${drag.offset}px)` } : undefined}
    >
      <Handle drag={drag} />
      {title && (
        <div className="px-16 pb-4 pt-2">
          <p className={cn(T.screenTitle, "truncate")}>{title}</p>
        </div>
      )}
      <ul className="flex flex-col px-4 pb-6">
        {items.map((it) => (
          <li key={it.label}>
            <button
              type="button"
              onClick={() => {
                onClose();
                it.onSelect();
              }}
              className={cn(
                "flex min-h-[48px] w-full items-center gap-6 rounded-[var(--radius-xl)] px-8 text-left outline-none transition-colors duration-fast hover:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-border-focus",
                PRESSED,
              )}
            >
              <span className={cn("inline-flex shrink-0", it.destructive ? "text-text-error" : "text-[color:var(--color-icon-secondary)]")}>
                <Icon icon={it.icon} size={20} />
              </span>
              {/* A Settings row's label: Body/SM in text/primary. */}
              <span className={cn(T.body, "min-w-0 flex-1", it.destructive ? "text-text-error" : "text-text-primary")}>{it.label}</span>
            </button>
          </li>
        ))}
      </ul>
      <HomeIndicator />
    </div>
  );
}

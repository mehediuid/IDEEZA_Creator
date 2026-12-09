"use client";

// The canvas round a piece in the agent view (owner 2026-12-06, the dev team's agent screen): the piece fills the
// product column. Two places, each with one job (owner 2026-12-06: "why must Edit manually, zoom and the percentage
// all sit in one place? It gets congested — zoom can go at the bottom, there is plenty of room; Edit manually stays on
// its own"):
//   - the top right: Edit manually, alone; the top left: a quiet mark ("Edited by hand") and, on the Schematic, Jump to
//     section;
//   - the bottom centre: ONE view bar — the piece's own view switch (the PCB's 2D · 3D), zoom (− % +) and full screen;
//     over it, on a drawing, what a picked part offers (part-bar.tsx); at the bottom left the drawing's facts, at the
//     bottom right how to pick a part (never over the zoom: owner 2026-12-08, "nothing to do above zoom").
// Zoom is either the frame's own (a picture: it widens inside a scroll box, so a closer look scrolls instead of being
// cut off; the percentage puts it back to 100 %), or the piece's own controls passed in `tools` (the editor's drawing
// zooms itself), or none (a 3D viewer orbits and zooms with the mouse): then the bar carries only full screen, and
// where the viewer keeps its own card at the bottom centre (the 3D Module's Explode) it sits at the bottom right.
// A piece may open a panel at the canvas's right, the full height (the PCB's design check, owner 2026-12-08, as the dev
// team's DRC panel): docked beside the canvas while the frame has room for both, so full screen keeps it; narrower, a
// drawer over the page.

import * as React from "react";
import { Cancel01Icon, FullScreenIcon, MinimizeScreenIcon, MinusSignIcon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, Divider, Drawer, IconButton } from "@/components/ideeza";
import { cn } from "@/lib/utils";

const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;
const START = ZOOMS.indexOf(1);
/** The frame width a docked panel needs: its own 280 px and at least 440 px of canvas beside it. */
const PANEL_ROOM = 720;

/** `body` is drawn docked beside the canvas or in a drawer over it (`docked` false): a drawer covers the canvas, so
 *  what shows something on it closes the drawer first. */
export type FramePanel = { title: string; onClose: () => void; body: (docked: boolean) => React.ReactNode };

export function ZoomFrame({
  label,
  start,
  end,
  tools,
  zoom = true,
  fill = false,
  barAt = "center",
  above,
  foot,
  side,
  panel,
  wideBar = false,
  children,
}: {
  /** What is in view, for the bar's words: "the picture". */
  label: string;
  /** At the top left: a quiet mark about the piece. */
  start?: React.ReactNode;
  /** At the top right, on its own: Edit manually. */
  end?: React.ReactNode;
  /** The view bar's start: the piece's view switch and, for a piece that zooms itself, its zoom. */
  tools?: React.ReactNode;
  /** The frame's own zoom (a picture). Off for a piece that zooms itself or a 3D viewer. */
  zoom?: boolean;
  /** The piece takes the canvas's height as well as its width. */
  fill?: boolean;
  /** Where the view bar sits: the bottom centre, or the bottom right when the piece has its own card in the centre. */
  barAt?: "center" | "end";
  /** Over the view bar, centred: what a picked part offers, or how to pick one. */
  above?: React.ReactNode;
  /** At the bottom left, beside the view bar: the drawing's facts. */
  foot?: React.ReactNode;
  /** At the bottom right, beside a centred view bar: a quiet line (how to pick a part). Left out on a narrow canvas. */
  side?: React.ReactNode;
  /** At the right, the full height: a panel the piece opened (the PCB's design check), with its title and ✕. */
  panel?: FramePanel | null;
  /** The view bar is wide (the 3D Module's Explode and zoom): below a 1024 px canvas, not 768, the facts take their own
   *  line over it and the quiet line at the right folds away. */
  wideBar?: boolean;
  children: React.ReactNode;
}) {
  const frame = React.useRef<HTMLDivElement>(null);
  const titleId = React.useId();
  const [roomy, setRoomy] = React.useState(true);
  React.useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setRoomy(e.contentRect.width >= PANEL_ROOM));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // Esc closes a docked panel (a drawer closes itself), unless the key is a field's, a menu's or a dialog's.
  const closePanel = React.useEffectEvent(() => panel?.onClose());
  const docked = !!panel && roomy;
  React.useEffect(() => {
    if (!docked) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.closest("[role=dialog],[role=menu]"))) return;
      closePanel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [docked]);
  const [at, setAt] = React.useState<number>(START);
  const [full, setFull] = React.useState(false);
  React.useEffect(() => {
    const sync = () => setFull(!!frame.current && document.fullscreenElement === frame.current);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  const scale = zoom ? ZOOMS[at] : 1;
  const pct = `${Math.round(scale * 100)}%`;
  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void frame.current?.requestFullscreen?.();
  };

  return (
    <div ref={frame} className="relative flex min-h-0 min-w-0 flex-1 bg-bg-page">
    <div className="relative flex min-h-0 min-w-0 flex-1 flex-col [container-type:inline-size]">
      {/* Top: a mark at the left, Edit manually at the right. Over the canvas; the piece scrolls under it. */}
      {(start || end) && (
        <div className="pointer-events-none absolute inset-x-0 top-0 z-sticky flex items-start justify-between gap-4 p-4">
          <div className="pointer-events-auto">{start}</div>
          <div className="pointer-events-auto">{end}</div>
        </div>
      )}

      {zoom ? (
        <div className={cn("ds-scroll isolate flex min-h-0 flex-1 overflow-auto", fill ? "p-0" : "px-8 pb-20 pt-20")}>
          {/* Wider than the canvas once zoomed in: the scroll box scrolls both ways. */}
          <div
            className={cn("m-auto flex shrink-0 flex-col", fill && "relative")}
            style={{ width: `${scale * 100}%`, ...(fill ? { height: `${scale * 100}%` } : null) }}
          >
            {children}
          </div>
        </div>
      ) : (
        // Its own layer: what the piece stacks inside it never rises over the bars round it.
        <div className="relative isolate flex min-h-0 flex-1 flex-col">{children}</div>
      )}

      {/* Bottom centre (or right): the one view bar; over it what a picked part offers; at its left the facts, at its
          right a quiet line. */}
      <div
        className={cn(
          "pointer-events-none absolute inset-x-0 bottom-0 z-sticky flex flex-col gap-2 p-4",
          barAt === "end" ? "items-end" : "items-center",
        )}
      >
        {above && <div className="pointer-events-auto flex max-w-full justify-center">{above}</div>}
        {/* Side by side down to a 768 px canvas (1024 beside a wide bar): the facts at 12 px need it (owner 2026-12-09);
            narrower the facts take their own line over it. */}
        <div
          className={cn(
            "grid w-full items-center gap-x-4 gap-y-2",
            wideBar ? "[@container(max-width:1023px)]:grid-cols-1" : "[@container(max-width:767px)]:grid-cols-1",
            barAt === "end" ? "grid-cols-[1fr_auto]" : "grid-cols-[1fr_auto_1fr]",
          )}
        >
        <div
          className={cn(
            "pointer-events-auto min-w-0 justify-self-start",
            wideBar
              ? "[@container(max-width:1023px)]:justify-self-center [@container(max-width:1023px)]:empty:hidden"
              : "[@container(max-width:767px)]:justify-self-center [@container(max-width:767px)]:empty:hidden",
          )}
        >
          {foot}
        </div>
        <div
          role="toolbar"
          aria-label={`View of ${label}`}
          className={cn(
            "pointer-events-auto flex items-center gap-1 rounded-lg border border-solid border-border bg-bg-surface p-1",
            barAt === "end" ? "justify-self-end" : "justify-self-center",
          )}
        >
          {tools && (
            <>
              {tools}
              <Divider orientation="vertical" className="mx-1" />
            </>
          )}
          {zoom && (
            <>
              <IconButton
                size="sm"
                hierarchy="ghost"
                aria-label="Zoom out"
                icon={<Icon icon={MinusSignIcon} />}
                disabled={at === 0}
                onClick={() => setAt((i) => Math.max(0, i - 1))}
              />
              <Button
                type="button"
                size="sm"
                hierarchy="ghost"
                aria-label={`Zoom ${pct}. Back to 100%`}
                className="min-w-[48px] tabular-nums"
                onClick={() => setAt(START)}
              >
                {pct}
              </Button>
              <IconButton
                size="sm"
                hierarchy="ghost"
                aria-label="Zoom in"
                icon={<Icon icon={PlusSignIcon} />}
                disabled={at === ZOOMS.length - 1}
                onClick={() => setAt((i) => Math.min(ZOOMS.length - 1, i + 1))}
              />
            </>
          )}
          <IconButton
            size="sm"
            hierarchy="ghost"
            aria-label={full ? "Leave full screen" : `Show ${label} full screen`}
            icon={<Icon icon={full ? MinimizeScreenIcon : FullScreenIcon} />}
            onClick={toggleFull}
          />
        </div>
        {barAt === "center" && (
          <div
            className={cn(
              "pointer-events-auto min-w-0 justify-self-end",
              wideBar ? "[@container(max-width:1023px)]:hidden" : "[@container(max-width:767px)]:hidden",
            )}
          >
            {side}
          </div>
        )}
        </div>
      </div>
    </div>

      {/* At the right, the full height: the panel the piece opened. */}
      {panel && docked && (
        <aside
          aria-labelledby={titleId}
          className="flex w-[var(--layout-card-min)] shrink-0 flex-col border-l border-solid border-border bg-bg-surface"
        >
          <header className="flex h-[40px] shrink-0 items-center gap-2 border-b border-solid border-border pl-6 pr-2">
            <h2 id={titleId} className="min-w-0 flex-1 truncate text-sm font-semibold text-text-primary">
              {panel.title}
            </h2>
            <IconButton
              size="sm"
              aria-label={`Close ${panel.title.toLowerCase()}`}
              icon={<Icon icon={Cancel01Icon} />}
              onClick={panel.onClose}
            />
          </header>
          <div className="ds-scroll relative min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable]">{panel.body(true)}</div>
        </aside>
      )}
      {panel && !roomy && (
        <Drawer open onClose={panel.onClose} title={panel.title} width={360}>
          {panel.body(false)}
        </Drawer>
      )}
    </div>
  );
}

"use client";

// The conversation column is as wide as the maker drags it (owner 2026-12-06: "drag the chat box left and right to
// make it smaller or bigger"). A handle on its right edge, from 768 px where the columns sit side by side: drag it,
// or focus it and use the arrow keys; a double click (or Enter) puts it back to the panel's rail width. The width is
// kept in this browser, so the workspace opens as the maker left it.

import * as React from "react";

const KEY = "ideeza:ai:chat-width";
/** Never narrower than the DS card minimum (--layout-card-min). */
const MIN = 280;
/** One arrow key, and Page Up / Page Down. */
const STEP = 16;
const PAGE = 64;

/** Said on this page when the width changes (the browser's own "storage" event is for other tabs). */
const CHANGED = "ideeza:ai:chat-width-changed";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

function snapshot(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/** The column's width in px, or null for the DS rail width (--layout-rail). */
export function useChatWidth() {
  const raw = React.useSyncExternalStore(subscribe, snapshot, () => null);
  const n = Number(raw);
  const width = raw && Number.isFinite(n) && n >= MIN ? n : null;
  const setWidth = React.useCallback((next: number | null) => {
    try {
      if (next == null) window.localStorage.removeItem(KEY);
      else window.localStorage.setItem(KEY, String(Math.round(next)));
    } catch {
      // Storage full or blocked: nothing to keep it in.
    }
    window.dispatchEvent(new Event(CHANGED));
  }, []);
  return { width, setWidth };
}

/** The widest the conversation may go: the product keeps at least as much room as the conversation has. */
function maxOf(column: HTMLElement): number {
  const grid = column.parentElement;
  const product = grid?.querySelector<HTMLElement>('[aria-label="Product"]');
  if (!grid || !product) return MIN;
  // What the conversation and the product share now; the right rail (if any) keeps its own width.
  const shared = column.getBoundingClientRect().width + product.getBoundingClientRect().width;
  return Math.max(MIN, Math.floor(shared / 2));
}

/** The handle on the conversation column's right edge: a separator the mouse, touch and keyboard can move. */
export function ChatResizeHandle({
  column,
  width,
  onWidth,
}: {
  column: React.RefObject<HTMLElement | null>;
  width: number | null;
  onWidth: (n: number | null) => void;
}) {
  const [active, setActive] = React.useState(false);
  const [now, setNow] = React.useState<{ value: number; max: number } | null>(null);
  const clamp = (n: number, max: number) => Math.min(max, Math.max(MIN, Math.round(n)));
  const measure = () => {
    const el = column.current;
    if (!el) return null;
    return { value: Math.round(el.getBoundingClientRect().width), max: maxOf(el) };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const m = measure();
    if (!m) return;
    e.preventDefault();
    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);
    const startX = e.clientX;
    setActive(true);
    setNow(m);
    // The whole page shows the resize cursor and selects no text while dragging.
    const body = document.body.style;
    const before = { cursor: body.cursor, userSelect: body.userSelect };
    body.cursor = "col-resize";
    body.userSelect = "none";
    const move = (ev: PointerEvent) => {
      const next = clamp(m.value + ev.clientX - startX, m.max);
      onWidth(next);
      setNow({ value: next, max: m.max });
    };
    const up = () => {
      setActive(false);
      body.cursor = before.cursor;
      body.userSelect = before.userSelect;
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", up);
      handle.removeEventListener("pointercancel", up);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
    handle.addEventListener("pointercancel", up);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const m = measure();
    if (!m) return;
    const by: Record<string, number> = { ArrowRight: STEP, ArrowLeft: -STEP, PageUp: PAGE, PageDown: -PAGE };
    let next: number | null | undefined;
    if (e.key in by) next = clamp(m.value + by[e.key], m.max);
    else if (e.key === "Home") next = MIN;
    else if (e.key === "End") next = m.max;
    else if (e.key === "Enter") next = null;
    if (next === undefined) return;
    e.preventDefault();
    onWidth(next);
    setNow(next == null ? null : { value: next, max: m.max });
  };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize the conversation"
      aria-valuemin={MIN}
      aria-valuemax={now?.max}
      aria-valuenow={now?.value ?? width ?? undefined}
      title="Drag to resize · double-click to reset"
      tabIndex={0}
      onPointerDown={onPointerDown}
      onDoubleClick={() => {
        onWidth(null);
        setNow(null);
      }}
      onKeyDown={onKeyDown}
      onFocus={() => setNow(measure())}
      // An 8 px grip over the column's edge; its line shows on hover, while dragging and on keyboard focus.
      className="group absolute inset-y-0 right-0 z-sticky hidden w-[8px] translate-x-1/2 cursor-col-resize touch-none outline-none md:block"
    >
      <span
        aria-hidden
        className={[
          "absolute inset-y-0 left-1/2 w-[var(--border-width-2)] -translate-x-1/2 transition-colors duration-fast motion-reduce:transition-none",
          active
            ? "bg-[var(--color-border-focus)]"
            : "bg-transparent group-hover:bg-[var(--color-border-focus)] group-focus-visible:bg-[var(--color-border-focus)]",
        ].join(" ")}
      />
    </div>
  );
}

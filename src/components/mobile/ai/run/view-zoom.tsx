"use client";

// A flat drawing you look at closely on a phone (Screen 8): pinch to zoom, drag to pan, double-tap to fit (or to look
// closer where you tapped), the mouse wheel on a computer. The drawing is laid out at the size it is shown, not scaled
// with a transform, so an SVG stays sharp however close you go. At the fitted size a sideways swipe is not a pan (the
// drawing already fits), so it goes to `onSwipe`: the viewer moves to the next piece. A single tap goes to `onTap`
// (landscape brings its bars back with it).
//
// The caller can drive it too, the gestures' visible twins: zoom in, zoom out, fit, and show one part of the drawing
// (the schematic opens on its first titled block).

import * as React from "react";
import { cn } from "@/lib/utils";

export type ZoomBox = { x: number; y: number; w: number; h: number };

export type ZoomHandle = {
  zoomIn: () => void;
  zoomOut: () => void;
  fit: () => void;
  /** Frames this part of the drawing, in the drawing's own units. */
  show: (box: ZoomBox) => void;
};

/** How close you can go, as times the fitted size. */
const MAX = 8;
const STEP = 1.6;
/** Movement under this is a tap; a sideways swipe past this at the fitted size changes the piece. */
const TAP_PX = 8;
const SWIPE_PX = 56;
const DOUBLE_MS = 280;

type At = { z: number; x: number; y: number };

export const ZoomView = React.forwardRef<
  ZoomHandle,
  {
    /** The drawing's own size (any unit: the SVG's viewBox, an image's pixels). */
    width: number;
    height: number;
    label: string;
    /** Where it opens: this part framed; the whole drawing when left out. */
    initial?: ZoomBox | null;
    onTap?: () => void;
    onSwipe?: (dir: 1 | -1) => void;
    className?: string;
    children: React.ReactNode;
  }
>(function ZoomView({ width, height, label, initial, onTap, onSwipe, className, children }, ref) {
  const box = React.useRef<HTMLDivElement>(null);
  const [size, setSize] = React.useState<{ w: number; h: number } | null>(null);
  const [at, setAt] = React.useState<At>({ z: 1, x: 0, y: 0 });
  // The latest values, for the pointer handlers (they run between renders).
  const live = React.useRef({ at, size });
  live.current = { at, size };

  const fitOf = React.useCallback((s: { w: number; h: number }) => Math.min(s.w / width, s.h / height), [width, height]);

  /** Keeps the drawing on screen: centred while it is smaller than the box, its edges at the box's once larger. */
  const clamp = React.useCallback(
    (next: At, s: { w: number; h: number }): At => {
      const z = Math.min(MAX, Math.max(1, next.z));
      const f = fitOf(s) * z;
      const dw = width * f;
      const dh = height * f;
      const x = dw <= s.w ? (s.w - dw) / 2 : Math.min(0, Math.max(s.w - dw, next.x));
      const y = dh <= s.h ? (s.h - dh) / 2 : Math.min(0, Math.max(s.h - dh, next.y));
      return { z, x, y };
    },
    [fitOf, width, height],
  );

  /** Zoom to `z` keeping the drawing's point under (px, py) where it is. */
  const zoomAt = React.useCallback(
    (z: number, px: number, py: number) => {
      const { at: cur, size: s } = live.current;
      if (!s) return;
      const f = fitOf(s);
      const ux = (px - cur.x) / (f * cur.z);
      const uy = (py - cur.y) / (f * cur.z);
      const nz = Math.min(MAX, Math.max(1, z));
      setAt(clamp({ z: nz, x: px - ux * f * nz, y: py - uy * f * nz }, s));
    },
    [fitOf, clamp],
  );

  const showBox = React.useCallback(
    (b: ZoomBox) => {
      const s = live.current.size;
      if (!s || b.w <= 0 || b.h <= 0) return;
      const f = fitOf(s);
      // A little air round the part framed.
      const z = Math.min(s.w / (b.w * f), s.h / (b.h * f)) * 0.94;
      const nz = Math.min(MAX, Math.max(1, z));
      setAt(clamp({ z: nz, x: s.w / 2 - (b.x + b.w / 2) * f * nz, y: s.h / 2 - (b.y + b.h / 2) * f * nz }, s));
    },
    [fitOf, clamp],
  );

  React.useImperativeHandle(
    ref,
    () => ({
      zoomIn: () => {
        const s = live.current.size;
        if (s) zoomAt(live.current.at.z * STEP, s.w / 2, s.h / 2);
      },
      zoomOut: () => {
        const s = live.current.size;
        if (s) zoomAt(live.current.at.z / STEP, s.w / 2, s.h / 2);
      },
      fit: () => {
        const s = live.current.size;
        if (s) setAt(clamp({ z: 1, x: 0, y: 0 }, s));
      },
      show: showBox,
    }),
    [zoomAt, clamp, showBox],
  );

  // The box's size, kept as it changes (rotating the phone, the bars hiding in landscape).
  React.useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const read = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  // Opens fitted, or on the part asked for, once its box is known (again for a new drawing).
  const opened = React.useRef<string | null>(null);
  React.useLayoutEffect(() => {
    if (!size) return;
    const key = `${width}:${height}:${initial ? `${initial.x},${initial.y},${initial.w},${initial.h}` : "fit"}`;
    if (opened.current === key) {
      setAt((cur) => clamp(cur, size));
      return;
    }
    opened.current = key;
    if (initial) showBox(initial);
    else setAt(clamp({ z: 1, x: 0, y: 0 }, size));
  }, [size, width, height, initial, clamp, showBox]);

  // ── the gestures ──
  const pointers = React.useRef(new Map<number, { x: number; y: number }>());
  const gesture = React.useRef<{
    start: { x: number; y: number; t: number };
    from: At;
    moved: boolean;
    pinch: { d: number; mx: number; my: number; from: At } | null;
  } | null>(null);
  const lastTap = React.useRef<{ t: number; x: number; y: number } | null>(null);
  const tapTimer = React.useRef<number | null>(null);
  React.useEffect(() => () => {
    if (tapTimer.current) window.clearTimeout(tapTimer.current);
  }, []);

  const local = (e: { clientX: number; clientY: number }) => {
    const r = box.current?.getBoundingClientRect();
    return { x: e.clientX - (r?.left ?? 0), y: e.clientY - (r?.top ?? 0) };
  };
  const pinchOf = () => {
    const [a, b] = [...pointers.current.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = local(e);
    pointers.current.set(e.pointerId, p);
    if (pointers.current.size === 1) {
      gesture.current = { start: { ...p, t: performance.now() }, from: live.current.at, moved: false, pinch: null };
    } else if (pointers.current.size === 2 && gesture.current) {
      gesture.current.moved = true;
      gesture.current.pinch = { ...pinchOf(), from: live.current.at };
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const g = gesture.current;
    const s = live.current.size;
    if (!g || !s || !pointers.current.has(e.pointerId)) return;
    const p = local(e);
    pointers.current.set(e.pointerId, p);
    if (g.pinch && pointers.current.size >= 2) {
      const now = pinchOf();
      if (g.pinch.d <= 0) return;
      const f = fitOf(s);
      const from = g.pinch.from;
      const nz = Math.min(MAX, Math.max(1, (from.z * now.d) / g.pinch.d));
      // The drawing's point under the fingers' first middle follows the fingers' middle now.
      const ux = (g.pinch.mx - from.x) / (f * from.z);
      const uy = (g.pinch.my - from.y) / (f * from.z);
      setAt(clamp({ z: nz, x: now.mx - ux * f * nz, y: now.my - uy * f * nz }, s));
      return;
    }
    const dx = p.x - g.start.x;
    const dy = p.y - g.start.y;
    if (!g.moved && Math.hypot(dx, dy) > TAP_PX) g.moved = true;
    if (g.moved && g.from.z > 1.01) setAt(clamp({ z: g.from.z, x: g.from.x + dx, y: g.from.y + dy }, s));
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const g = gesture.current;
    const p = local(e);
    pointers.current.delete(e.pointerId);
    if (pointers.current.size > 0) {
      // One finger of a pinch lifted: the other carries on as a pan from here.
      if (g) {
        const [rest] = [...pointers.current.values()];
        gesture.current = { start: { ...rest, t: performance.now() }, from: live.current.at, moved: true, pinch: null };
      }
      return;
    }
    gesture.current = null;
    if (!g) return;
    const dx = p.x - g.start.x;
    const dy = p.y - g.start.y;
    if (g.moved) {
      // At the fitted size nothing pans, so a sideways swipe moves to the next piece.
      if (!g.pinch && g.from.z <= 1.01 && Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.5) onSwipe?.(dx < 0 ? 1 : -1);
      return;
    }
    const now = performance.now();
    const prev = lastTap.current;
    if (prev && now - prev.t < DOUBLE_MS && Math.hypot(p.x - prev.x, p.y - prev.y) < 32) {
      lastTap.current = null;
      if (tapTimer.current) window.clearTimeout(tapTimer.current);
      tapTimer.current = null;
      // Double-tap: back to the whole drawing, or closer where you tapped.
      if (live.current.at.z > 1.05) {
        const s = live.current.size;
        if (s) setAt(clamp({ z: 1, x: 0, y: 0 }, s));
      } else zoomAt(2.5, p.x, p.y);
      return;
    }
    lastTap.current = { t: now, x: p.x, y: p.y };
    if (onTap) {
      if (tapTimer.current) window.clearTimeout(tapTimer.current);
      tapTimer.current = window.setTimeout(() => {
        tapTimer.current = null;
        onTap();
      }, DOUBLE_MS);
    }
  };

  const onPointerCancel = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) gesture.current = null;
  };

  // The wheel (a computer, the desktop's phone frame): zoom round the pointer. Not passive, so the page doesn't scroll.
  React.useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(live.current.at.z * Math.exp(-e.deltaY * 0.002), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const s = live.current.size;
    if (!s) return;
    if (e.key === "+" || e.key === "=") zoomAt(live.current.at.z * STEP, s.w / 2, s.h / 2);
    else if (e.key === "-") zoomAt(live.current.at.z / STEP, s.w / 2, s.h / 2);
    else if (e.key === "0") setAt(clamp({ z: 1, x: 0, y: 0 }, s));
    else return;
    e.preventDefault();
  };

  const f = size ? fitOf(size) * at.z : 0;
  return (
    <div
      ref={box}
      role="region"
      aria-label={`${label}. Pinch or use + and − to zoom, double-tap to fit.`}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onKeyDown={onKeyDown}
      className={cn("relative size-full touch-none select-none overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus", className)}
    >
      {size && (
        <div className="absolute left-0 top-0" style={{ width: width * f, height: height * f, transform: `translate(${at.x}px, ${at.y}px)` }}>
          {children}
        </div>
      )}
    </div>
  );
});

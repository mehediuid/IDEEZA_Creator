"use client";

// The canvas while IDEEZA AI reads an idea (owner 2026-12-08, on the old "Reading your idea" card in an empty canvas:
// "a weird screen; make it innovative, futuristic, the whole layout if needed, a dot animation that looks aesthetic").
// The whole canvas is a field of dots — a board's grid, IDEEZA's hardware — quiet at the edges and under the words;
// rings of the brand colour leave the middle one after another, nudging the dots they pass, and a few dots light up
// on their own; the dots answer the pointer too (they lean away from it and light, and a tap sends a ring). In the
// middle the idea itself is read: its letters light in turn, as a cursor reading them.
//
// Every colour, size and level is the design system's, read from its CSS variables (so the field follows the theme
// as it changes): dots in border/strong, the light in icon/brand, the grid at spacing-12, a dot at border-width-1,
// the quiet level at opacity muted. The motion is art, as the landing's hero is: its loop is its own. With
// "reduce motion" the field is drawn once, still, and the words light once and stay lit.

import * as React from "react";
import { Tick02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Spinner } from "@/components/ideeza";

type Tone = { dot: string; light: string; gap: number; r: number; peak: number };

function toneOf(el: Element): Tone {
  const s = getComputedStyle(el);
  const v = (name: string) => s.getPropertyValue(name).trim();
  const num = (name: string, fallback: number) => {
    const n = parseFloat(v(name));
    return Number.isFinite(n) && n > 0 ? n : fallback;
  };
  return {
    dot: v("--color-border-strong") || "gray",
    light: v("--color-icon-brand") || "violet",
    gap: num("--spacing-12", 24),
    r: num("--border-width-1", 1),
    peak: num("--opacity-muted", 0.6),
  };
}

/** 0 below `a`, 1 above `b`, smooth between. */
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** A steady 0–1 number per dot, so its sparkle keeps its own rhythm. */
const seedOf = (i: number, j: number) => {
  const x = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** One ring leaves the middle every RING seconds; each lives two of them. */
const RING = 2.2;
/** A tap's ring lives this long, in seconds. */
const TAP = 1.6;

/** The field; `around` is the words' block: the rings leave its middle and the dots go quiet round it. Under the
 *  pointer (owner 2026-12-08: "it animates by itself, fine; when the mouse moves over it, it should answer — a real
 *  feel, better feedback") the dots near it lean away and light, more when it sweeps fast, and a tap sends a ring of
 *  its own. Every move is eased, frame by frame, so nothing jumps. Also the drawing cards' field (drawing-card.tsx):
 *  `phase` (seconds) keeps cards side by side from pulsing as one, and `rest` draws it once, still — a card that
 *  didn't draw has nothing going on. */
export function DotField({
  around,
  phase = 0,
  rest = false,
}: {
  around: React.RefObject<HTMLElement | null>;
  phase?: number;
  rest?: boolean;
}) {
  const ref = React.useRef<HTMLCanvasElement>(null);

  React.useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    const host = canvas?.parentElement;
    if (!canvas || !ctx || !host) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    // Drawn once, still: with "reduce motion", or when the field is at rest.
    const still = () => rest || reduced.matches;
    let tone = toneOf(canvas);
    let w = 0;
    let h = 0;
    // The words' room, in the canvas's own pixels: its middle and half its width and height.
    let room = { x: 0, y: 0, hw: 1, hh: 1 };
    let raf = 0;
    let last = 0;
    // The pointer: where it is aimed (tx, ty), where the field feels it (x, y, eased after it), how present it is
    // (0–1, fading in and out as it comes and goes) and how fast it moves.
    const pointer = { tx: 0, ty: 0, x: 0, y: 0, inside: false, on: 0, speed: 0 };
    let taps: { x: number; y: number; at: number }[] = [];

    const draw = (t: number, moving: boolean) => {
      ctx.clearRect(0, 0, w, h);
      if (!w || !h) return;
      const { gap, r } = tone;
      const cx = room.x;
      const cy = room.y;
      const far = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy));
      // The words' room: the dots go quiet in a rounded box a dot's step wider than the words all round.
      const ex = room.hw + gap;
      const ey = room.hh + gap;
      const cols = Math.ceil(w / gap) + 1;
      const rows = Math.ceil(h / gap) + 1;
      const ox = (w - (cols - 1) * gap) / 2;
      const oy = (h - (rows - 1) * gap) / 2;
      const band = gap * 1.6;
      // The rings, worked out once a frame: each grows from the middle, slowing as it goes, fading in then out.
      const rings: { at: number; strength: number }[] = [];
      if (moving)
        for (let k = 0; k < 2; k += 1) {
          const p = (((t + phase) / RING + k) / 2) % 1;
          const grow = 1 - (1 - p) ** 2;
          rings.push({ at: grow * far * 1.05, strength: smooth(0, 0.1, p) * (1 - p) ** 1.5 });
        }
      const live = moving ? taps.filter((tap) => t - tap.at < TAP) : [];
      const reach = gap * 5;
      const sweep = 0.55 + 0.45 * Math.min(1, pointer.speed / 900);
      const near = moving && pointer.on > 0.01;
      for (let i = 0; i < cols; i += 1) {
        for (let j = 0; j < rows; j += 1) {
          const x0 = ox + i * gap;
          const y0 = oy + j * gap;
          const dx = x0 - cx;
          const dy = y0 - cy;
          const d = Math.hypot(dx, dy) || 1;
          const edge = 1 - smooth(0.55, 1.02, d / far);
          const clear = smooth(1, 1.5, ((dx / ex) ** 4 + (dy / ey) ** 4) ** 0.25);
          let lit = 0;
          let mx = 0;
          let my = 0;
          let push = 0;
          for (const ring of rings) {
            const on = Math.exp(-(((d - ring.at) / band) ** 2)) * ring.strength;
            lit = Math.max(lit, on);
            push += on;
          }
          // A passing ring nudges the dots outward a little.
          mx += (dx / d) * push * gap * 0.12;
          my += (dy / d) * push * gap * 0.12;
          // The pointer: the dots near it lean away from it and light, more when it sweeps fast.
          let felt = 0;
          if (near) {
            const px = x0 - pointer.x;
            const py = y0 - pointer.y;
            const pd = Math.hypot(px, py) || 1;
            felt = Math.exp(-((pd / reach) ** 2)) * pointer.on;
            if (felt > 0.002) {
              mx += (px / pd) * felt * gap * 0.45 * sweep;
              my += (py / pd) * felt * gap * 0.45 * sweep;
              lit = Math.max(lit, felt * (0.45 + 0.45 * sweep));
            }
          }
          // A tap: its own ring, from where it landed.
          for (const tap of live) {
            const p = (t - tap.at) / TAP;
            const tx = x0 - tap.x;
            const ty = y0 - tap.y;
            const td = Math.hypot(tx, ty) || 1;
            const on = Math.exp(-(((td - (1 - (1 - p) ** 2) * gap * 16) / band) ** 2)) * smooth(0, 0.06, p) * (1 - p) ** 1.5;
            if (on > 0.002) {
              lit = Math.max(lit, on);
              mx += (tx / td) * on * gap * 0.2;
              my += (ty / td) * on * gap * 0.2;
            }
          }
          // The pointer reaches past the field's quiet edge, so a dot it lights there still shows.
          const shown = Math.max(edge, felt);
          if (shown <= 0) continue;
          // A few dots light up on their own, each in its own time, swelling and fading softly.
          if (moving) {
            const seed = seedOf(i, j);
            if (seed < 0.14) lit = Math.max(lit, (0.5 - 0.5 * Math.cos(t * (0.4 + seed * 4) + seed * 90)) ** 10);
          }
          const x = x0 + mx;
          const y = y0 + my;
          const quiet = edge * clear;
          if (quiet > 0.01) {
            ctx.globalAlpha = tone.peak * quiet;
            ctx.fillStyle = tone.dot;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
          }
          const glow = lit * shown * (0.35 + 0.65 * clear);
          if (glow > 0.02) {
            ctx.globalAlpha = Math.min(1, glow * 1.25);
            ctx.fillStyle = tone.light;
            ctx.beginPath();
            ctx.arc(x, y, r * (1 + glow * 1.2), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.globalAlpha = 1;
    };

    const size = () => {
      const box = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = box.width;
      h = box.height;
      const words = around.current?.getBoundingClientRect();
      room = words
        ? { x: words.left + words.width / 2 - box.left, y: words.top + words.height / 2 - box.top, hw: words.width / 2, hh: words.height / 2 }
        : { x: w / 2, y: h / 2, hw: Math.min(w * 0.34, 320), hh: Math.min(h * 0.2, 120) };
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (still()) draw(0, false);
    };
    const loop = (now: number) => {
      const t = now / 1000;
      // Time since the last frame, held short so a frame after a pause doesn't leap.
      const dt = last ? Math.min(0.05, t - last) : 1 / 60;
      last = t;
      // The field follows the pointer softly, and feels it come and go.
      const was = { x: pointer.x, y: pointer.y };
      const follow = 1 - Math.exp(-dt * 10);
      pointer.x += (pointer.tx - pointer.x) * follow;
      pointer.y += (pointer.ty - pointer.y) * follow;
      const moved = Math.hypot(pointer.x - was.x, pointer.y - was.y) / Math.max(dt, 1e-3);
      pointer.speed += (moved - pointer.speed) * (1 - Math.exp(-dt * 6));
      pointer.on += ((pointer.inside ? 1 : 0) - pointer.on) * (1 - Math.exp(-dt * (pointer.inside ? 6 : 3)));
      if (taps.length) taps = taps.filter((tap) => t - tap.at < TAP);
      draw(t, true);
      raf = window.requestAnimationFrame(loop);
    };
    const run = () => {
      window.cancelAnimationFrame(raf);
      last = 0;
      if (still()) draw(0, false);
      else raf = window.requestAnimationFrame(loop);
    };

    const at = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      return { x: e.clientX - box.left, y: e.clientY - box.top };
    };
    const onMove = (e: PointerEvent) => {
      const p = at(e);
      pointer.tx = p.x;
      pointer.ty = p.y;
      // Coming in: the field feels it where it is, not swept in from where it left.
      if (pointer.on < 0.05) {
        pointer.x = p.x;
        pointer.y = p.y;
      }
      pointer.inside = true;
    };
    const onLeave = () => {
      pointer.inside = false;
    };
    const onDown = (e: PointerEvent) => {
      const p = at(e);
      taps = [...taps.slice(-2), { ...p, at: performance.now() / 1000 }];
    };

    size();
    run();
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerleave", onLeave);
    host.addEventListener("pointerdown", onDown);
    const resized = new ResizeObserver(size);
    resized.observe(canvas);
    if (around.current) resized.observe(around.current);
    // The theme switches by a class on <html>: read the colours again.
    const themed = new MutationObserver(() => {
      tone = toneOf(canvas);
      if (still()) draw(0, false);
    });
    themed.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme", "style"] });
    reduced.addEventListener("change", run);
    return () => {
      window.cancelAnimationFrame(raf);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      host.removeEventListener("pointerdown", onDown);
      resized.disconnect();
      themed.disconnect();
      reduced.removeEventListener("change", run);
    };
  }, [around, phase, rest]);

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 size-full" />;
}

/** The idea, its letters lit in turn as they are read (a word never breaks across lines). */
function ReadWords({ text }: { text: string }) {
  const words = text.replace(/\s+/g, " ").trim().split(" ");
  const total = words.reduce((n, w) => n + w.length, 0) || 1;
  // A letter every 45 ms at most, the whole idea in under 2.2 s; the loop is long enough that the
  // last letter has dimmed (70 % of it) before the first is read again (4 %), and the idea rests lit between.
  const step = Math.min(45, 2200 / total);
  const read = total * step;
  const cycle = Math.round(read * 2 + 2400);
  let at = 0;
  return (
    <p className="text-2xl font-medium leading-2xl text-text-primary [overflow-wrap:anywhere]">
      {words.map((word, wi) => (
        <React.Fragment key={wi}>
          {wi > 0 && " "}
          <span className="inline-block">
            {[...word].map((ch, ci) => {
              const delay = Math.round((at += 1) * step);
              return (
                <span
                  key={ci}
                  className="ix-ai-read"
                  style={{ animationDelay: `${delay}ms`, animationDuration: `${cycle}ms` }}
                >
                  {ch}
                </span>
              );
            })}
          </span>
        </React.Fragment>
      ))}
    </p>
  );
}

/** The whole canvas while IDEEZA AI works on the idea with you, before anything is drawn (owner 2026-12-08: the canvas
 *  is the field, and only its words change with each step): the dot field, and in its middle the idea — read letter by
 *  letter while it reads or thinks (`busy`), still while it waits for your answers in the chat — then, once the plan is
 *  ready (`done`), the product it will make, `lead` naming the others with it. `label` says which step, `line` what
 *  comes next or what you chose. */
export function ReadingField({
  idea,
  label = "Reading your idea",
  line = "Next, IDEEZA AI draws its concept, then builds the 3D Module, schematic, PCB, BOM, firmware and assembly.",
  lead,
  busy = true,
  done = false,
}: {
  idea: string;
  label?: string;
  line?: string;
  lead?: string;
  busy?: boolean;
  done?: boolean;
}) {
  const shown = idea.length > 160 ? `${idea.slice(0, 157).trimEnd()}…` : idea;
  const words = React.useRef<HTMLDivElement>(null);
  return (
    <div className="relative flex min-h-[100cqh] w-full items-center justify-center overflow-hidden p-[var(--layout-gutter)]">
      <DotField around={words} />
      <div ref={words} role="status" className="relative flex max-w-[560px] flex-col items-center gap-4 text-center">
        <p className="flex items-center gap-3 text-sm font-medium leading-sm text-text-brand">
          {busy && !done && <Spinner size={16} />}
          {done && <Icon icon={Tick02Icon} size={16} />}
          {label}
        </p>
        <span className="sr-only">{lead ? `${idea}, ${lead}` : idea}</span>
        <div aria-hidden className="flex flex-col items-center gap-2">
          {busy && !done ? (
            <ReadWords text={shown} />
          ) : (
            <p className="text-2xl font-medium leading-2xl text-text-primary [overflow-wrap:anywhere]">{shown}</p>
          )}
          {lead && <p className="text-md leading-md text-text-secondary">{lead}</p>}
        </div>
        {line && <p className="max-w-[400px] text-sm leading-sm text-text-tertiary">{line}</p>}
      </div>
    </div>
  );
}

"use client";

// The demography maps (Figma Super Admin V2 › Analythics › User Demography, and Service Provider ›
// Analythics › Manufacturer and Freelancer Demography: their MapWorld instances): a world of dots, drawn
// here from Natural Earth's countries (lib/admin/world-dots.ts, D6: no map library).
//
// Land with nobody on it is a quiet border ink; a country with people takes the brand, one hue in four
// steps from fewer to more (the key under the map says so), never another colour. Pointing at a country
// lights all its dots and the bubble names it with its count and their share of everyone (D8: the
// Figma's "Team Name" rows are left out: IDEEZA users have no teams). The keyboard reads the same: the
// map is one Tab stop, ← → (Home, End) go through the countries with people, most first. The list
// beside the map is the same figures in words, so nothing is read from colour alone. `unit` names who is
// counted ("users", "manufacturers").

import * as React from "react";
import { countWords } from "@/lib/admin/dashboard-data";
import type { CountryCount } from "@/lib/admin/users-data";
import { DOT_COLS, DOT_ROWS, WORLD_DOTS, WORLD_NAMES } from "@/lib/admin/world-dots";
import { cn } from "@/lib/utils";
import { ChartTip, SERIES } from "../dashboard/charts";

/** A cell is 10 units square in the map's own units; a dot sits in its middle. */
const CELL = 10;
const DOT_R = 3.4;

type Land = { code: string; cells: [number, number][]; cx: number; cy: number };

/** The land cells by country, worked out once. */
const LAND: Map<string, Land> = (() => {
  const out = new Map<string, Land>();
  WORLD_DOTS.forEach((row, r) => {
    for (let c = 0; c < DOT_COLS; c++) {
      const code = row.slice(c * 2, c * 2 + 2);
      if (code === "--") continue;
      const land = out.get(code) ?? { code, cells: [], cx: 0, cy: 0 };
      land.cells.push([c, r]);
      out.set(code, land);
    }
  });
  for (const land of out.values()) {
    land.cx = land.cells.reduce((a, [c]) => a + c, 0) / land.cells.length;
    land.cy = land.cells.reduce((a, [, r]) => a + r, 0) / land.cells.length;
  }
  return out;
})();

/** The country at a cell, or at the nearest land cell around it (a coast's dot is easy to miss). */
function codeAt(c: number, r: number): string | null {
  for (const [dc, dr] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
    const row = WORLD_DOTS[r + dr];
    const col = c + dc;
    if (!row || col < 0 || col >= DOT_COLS) continue;
    const code = row.slice(col * 2, col * 2 + 2);
    if (code !== "--") return code;
  }
  return null;
}

/** The four steps of the brand, fewer to more: DS opacities over the brand fill. */
const STEPS = ["var(--opacity-disabled)", "var(--opacity-muted)", "var(--opacity-overlay)", "1"] as const;
const STEP_WORDS = ["Fewest", "Fewer", "More", "Most"];

/** A country's step by its rank among the countries with users: the top quarter is the darkest. */
function stepsOf(countries: CountryCount[]): Map<string, number> {
  const withUsers = countries.filter((c) => c.value > 0);
  const out = new Map<string, number>();
  withUsers.forEach((c, i) => out.set(c.code, 3 - Math.min(3, Math.floor((i / withUsers.length) * 4))));
  return out;
}

/** Land with no users: the strong border ink on the light theme (the default one all but vanishes on
 *  white), the default one on the dark theme (the strong one there reads like the brand's lightest step). */
const NO_USERS = "fill-[color:var(--color-border-strong)] dark:fill-[color:var(--color-border-default)]";
const NO_USERS_SWATCH = "bg-[color:var(--color-border-strong)] dark:bg-[color:var(--color-border-default)]";

const Country = React.memo(function Country({ land, fill, opacity }: { land: Land; fill: string | null; opacity: string }) {
  return (
    <g className={fill ? undefined : NO_USERS} style={fill ? { fill, fillOpacity: opacity } : undefined}>
      {land.cells.map(([c, r]) => (
        <circle key={`${c}-${r}`} cx={c * CELL + CELL / 2} cy={r * CELL + CELL / 2} r={DOT_R} />
      ))}
    </g>
  );
});

export function DotMap({
  title,
  unit,
  countries,
  total,
  active,
  onActive,
}: {
  /** The card's title, for the map's name ("User Demography"). */
  title: string;
  /** Who is counted, in the plural ("users", "manufacturers"). */
  unit: string;
  countries: CountryCount[];
  total: number;
  /** The country lit from outside (the list beside the map), by code. */
  active: string | null;
  onActive: (code: string | null) => void;
}) {
  const byCode = React.useMemo(() => new Map(countries.map((c) => [c.code, c])), [countries]);
  const steps = React.useMemo(() => stepsOf(countries), [countries]);
  const ranked = React.useMemo(() => countries.filter((c) => c.value > 0).map((c) => c.code), [countries]);
  const boxRef = React.useRef<HTMLDivElement>(null);
  const [pointer, setPointer] = React.useState<{ x: number; y: number } | null>(null);

  const pick = (e: React.PointerEvent) => {
    const r = boxRef.current?.getBoundingClientRect();
    if (!r) return;
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const code = codeAt(Math.floor((x / r.width) * DOT_COLS), Math.floor((y / r.height) * DOT_ROWS));
    setPointer({ x: (x / r.width) * 100, y: (y / r.height) * 100 });
    onActive(code);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const at = active ? ranked.indexOf(active) : -1;
    const next =
      e.key === "ArrowRight" || e.key === "ArrowDown"
        ? Math.min(ranked.length - 1, at + 1)
        : e.key === "ArrowLeft" || e.key === "ArrowUp"
          ? Math.max(0, at < 0 ? 0 : at - 1)
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? ranked.length - 1
              : null;
    if (next === null) {
      if (e.key === "Escape") onActive(null);
      return;
    }
    e.preventDefault();
    setPointer(null);
    onActive(ranked[next] ?? null);
  };

  const lit = active ? LAND.get(active) : undefined;
  const count = active ? byCode.get(active) : undefined;
  // The bubble sits at the pointer, or over the country's middle when the keyboard or the list lit it.
  const at = pointer ?? (lit ? { x: ((lit.cx + 0.5) / DOT_COLS) * 100, y: ((lit.cy + 0.5) / DOT_ROWS) * 100 } : null);

  return (
    <figure className="m-0 flex flex-col gap-4">
      <div
        ref={boxRef}
        role="group"
        tabIndex={0}
        aria-label={`${title} map: use the arrow keys to read each country with ${unit}, most first`}
        onKeyDown={onKeyDown}
        onFocus={() => !active && ranked[0] && onActive(ranked[0])}
        onBlur={() => onActive(null)}
        onPointerMove={pick}
        onPointerLeave={() => {
          setPointer(null);
          onActive(null);
        }}
        className="relative w-full touch-pan-y rounded-md outline-none focus-visible:ring-2 focus-visible:ring-border-focus focus-visible:ring-offset-4 focus-visible:ring-offset-bg-surface"
        style={{ aspectRatio: `${DOT_COLS} / ${DOT_ROWS}` }}
      >
        <svg viewBox={`0 0 ${DOT_COLS * CELL} ${DOT_ROWS * CELL}`} aria-hidden className="absolute inset-0 size-full">
          {[...LAND.values()].map((land) => {
            const step = steps.get(land.code);
            const on = land.code === active;
            return (
              <Country
                key={land.code}
                land={land}
                fill={step === undefined && !on ? null : SERIES[0]}
                opacity={on ? "1" : step === undefined ? "1" : STEPS[step]}
              />
            );
          })}
          {lit && (
            // The lit country's dots ringed in the text ink, so they stand off their neighbours.
            <g style={{ fill: "none", stroke: "var(--color-text-primary)", strokeWidth: 1 }}>
              {lit.cells.map(([c, r]) => (
                <circle key={`${c}-${r}`} cx={c * CELL + CELL / 2} cy={r * CELL + CELL / 2} r={DOT_R + 1} />
              ))}
            </g>
          )}
        </svg>
        {active && at && (
          <ChartTip
            title={count?.name ?? WORLD_NAMES[active] ?? active}
            rows={
              count && count.value > 0
                ? [
                    { label: unit, value: countWords(count.value), color: SERIES[0] },
                    { label: `of all ${unit}`, value: `${Math.round((count.value / Math.max(1, total)) * 1000) / 10}%`, color: SERIES[0] },
                  ]
                : [{ label: `No ${unit} yet`, value: "", color: "var(--color-border-strong)" }]
            }
            className={cn(at.x < 20 ? "translate-x-0" : at.x > 80 ? "-translate-x-full" : "-translate-x-1/2", "mb-3")}
            style={{ left: `${at.x}%`, bottom: `${100 - at.y}%` }}
          />
        )}
      </div>
      <figcaption className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm leading-sm text-text-tertiary">
        <span className="flex items-center gap-2">
          <span aria-hidden className={cn("size-[8px] rounded-full", NO_USERS_SWATCH)} />
          No {unit}
        </span>
        <span className="flex items-center gap-2">
          Fewer
          {STEPS.map((o, i) => (
            <span key={o} aria-hidden title={`${STEP_WORDS[i]} ${unit}`} className="size-[8px] rounded-full" style={{ background: SERIES[0], opacity: o }} />
          ))}
          More
        </span>
      </figcaption>
    </figure>
  );
}

"use client";

// The run's results as pictures (owner 2026-12-10, direction B of https://claude.ai/artifact/Q2eT1dZp5CqxWxMxsveK5W):
// a 3 × 2 grid where every piece is its own real picture with its name, Concept first, then the five pieces in the
// web's order. A tile opens the piece in the viewer. One full grid is on the screen at a time: what you have now, at
// the newest point of the conversation; an older version folds to one row (FoldedVersion), and a change being made
// is a small card of only the pieces it redoes (ChangeProgress). Several products: a switcher over the same grid.
//
// Pictures: the Concept is the drawing; the Schematic and the PCB are the drawings the viewer makes (worked out once
// per version, after the screen has drawn); the BOM and the Firmware are their real first lines; the 3D Module is a
// still taken once per version by an off-screen 3D view (ModelStillCapture) and kept in this browser.

import * as React from "react";
import Image from "next/image";
import { AlertCircleIcon, Cancel01Icon, Image01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Spinner } from "@/components/ideeza";
import { DotField } from "@/components/ai-workspace/reading-field";
import { AssemblyViewer } from "@/components/create/model-panel/assembly-viewer";
import type { Run } from "@/components/ai-workspace/use-run";
import type { WorkspaceProduct } from "@/components/ai-workspace/types";
import { PIECE_NAME, PIECE_ORDER } from "@/lib/ai-run/status";
import { versionsOf, type RunChange, type RunVersion } from "@/lib/ai-run/store";
import { handViewOf, readHandViews } from "@/lib/ai-run/hand-views";
import { productsOf, type BuildItemKind, type BuildJob, type BuildProduct } from "@/lib/create/history";
import { firmwareProjectOf } from "@/lib/code/firmware-project";
import { boardPictureOf } from "@/lib/pcb/board-svg";
import { sheetPictureOf } from "@/lib/pcb/sheet-svg";
import { deriveAssembly, enclosureOnly } from "@/lib/three/assembly";
import { cn } from "@/lib/utils";
import { T } from "../../type";
import { PIECE_ICON } from "../build";
import { HIT } from "./buttons";
import { drawingOf } from "./run-view";
import type { ViewerPiece } from "./viewer";

/** The pieces a grid shows after the Concept: the web's order, Assembly being a step, not a piece. */
const GRID_ORDER = PIECE_ORDER.filter((k) => k !== "assembly");

type TileKind = "concept" | BuildItemKind;
type TileState =
  | { kind: "ready" }
  | { kind: "issue"; n: number }
  | { kind: "drawing"; since: number }
  | { kind: "building"; progress: number }
  | { kind: "waiting"; words: string }
  | { kind: "stopped"; progress: number }
  | { kind: "failed"; words: string };

const nameOf = (k: TileKind) => (k === "concept" ? "Concept" : PIECE_NAME[k]);
const svgUrl = (svg: string) => (svg.startsWith("data:") ? svg : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
const NO_HIDDEN: ReadonlySet<never> = new Set();

// ─────────────────────────── the pictures ───────────────────────────

/** Worked-out drawings by build, product and version: seeding a board routes it, which a phone feels, so once each. */
const drawn = new Map<string, { sheet: string | null; board: string | null }>();

function drawingsOf(job: BuildJob, bp: BuildProduct, version: number) {
  const key = `${job.id}\u0000${bp.id}\u0000${version}`;
  let d = drawn.get(key);
  if (!d) {
    let sheet: string | null = null;
    let board: string | null = null;
    try {
      sheet = sheetPictureOf(job, bp, version)?.svg ?? null;
    } catch {
      sheet = null;
    }
    try {
      board = boardPictureOf(job, bp, version)?.svg ?? null;
    } catch {
      board = null;
    }
    d = { sheet: sheet && svgUrl(sheet), board: board && svgUrl(board) };
    drawn.set(key, d);
  }
  return d;
}

/** The Schematic's and the PCB's pictures for a version, worked out after the screen has drawn (never in the way of a
 *  tap). A hand edit saved on the web shows instead, as the viewer shows it. */
function useDrawings(r: Run, bp: BuildProduct | null, version: number, ready: boolean) {
  const job = r.job;
  const key = job && bp && ready ? `${job.id}\u0000${bp.id}\u0000${version}` : null;
  const [got, setGot] = React.useState<{ key: string; sheet: string | null; board: string | null } | null>(null);
  React.useEffect(() => {
    if (!key || !job || !bp) return;
    const cached = drawn.get(key);
    // Same pictures, same state: no new render.
    const run = () => setGot((prev) => (prev && prev.key === key ? prev : { key, ...drawingsOf(job, bp, version) }));
    if (cached) {
      run();
      return;
    }
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number; cancelIdleCallback?: (id: number) => void };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(run);
      return () => w.cancelIdleCallback?.(id);
    }
    const t = window.setTimeout(run, 60);
    return () => window.clearTimeout(t);
  }, [key, job, bp, version]);
  const chatId = r.chat?.id ?? "";
  const productId = bp?.id ?? "";
  const newestAt = Math.max(0, ...versionsOf(r.run, productId).map((v) => v.at));
  const hand = React.useMemo(() => {
    try {
      return chatId ? readHandViews(window.localStorage, chatId) : {};
    } catch {
      return {};
    }
  }, [chatId]);
  const handPic = (p: "wiring" | "pcb" | "3d") => {
    const pic = handViewOf(hand, productId, p, newestAt)?.picture;
    return pic ? svgUrl(pic) : null;
  };
  const mine = got && got.key === key ? got : null;
  return {
    sheet: handPic("wiring") ?? mine?.sheet ?? null,
    board: handPic("pcb") ?? mine?.board ?? null,
    model: handPic("3d"),
  };
}

// The 3D Module's still, one per build, product and version, kept in this browser (a small WebP each; the newest 16).
const STILLS_KEY = "ideeza:m:model-stills";
const STILLS_MAX = 16;
const STILLS_EVENT = "ideeza:m:model-stills";

function readStills(): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(STILLS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function keepStill(key: string, url: string) {
  try {
    const all = readStills();
    delete all[key];
    all[key] = url;
    const keys = Object.keys(all);
    for (const k of keys.slice(0, Math.max(0, keys.length - STILLS_MAX))) delete all[k];
    window.localStorage.setItem(STILLS_KEY, JSON.stringify(all));
  } catch {
    // A full store keeps the tile on its icon; nothing else depends on it.
  }
  window.dispatchEvent(new Event(STILLS_EVENT));
}

function useStill(key: string | null): string | null {
  const [, setTick] = React.useState(0);
  React.useEffect(() => {
    const on = () => setTick((n) => n + 1);
    window.addEventListener(STILLS_EVENT, on);
    return () => window.removeEventListener(STILLS_EVENT, on);
  }, []);
  if (!key || typeof window === "undefined") return null;
  return readStills()[key] ?? null;
}

/** The 3D model drawn once off screen, to keep a still of it for the 3D Module tile (D3: a still per version; the
 *  tile shows the piece's icon until it comes). Unseen, untouchable; gone once the still is kept. */
function ModelStillCapture({ job, bp, stillKey }: { job: BuildJob; bp: BuildProduct; stillKey: string }) {
  const assembly = React.useMemo(() => {
    const a = deriveAssembly({ title: bp.title, parts: bp.parts, spec: bp.spec, meshUrl: bp.id === "primary" ? job.modelGlbUrl : undefined });
    const hasAssembly = bp.items.some((i) => i.kind === "assembly" && i.status !== "skipped");
    const assemblyReady = bp.items.some((i) => i.kind === "assembly" && i.status === "ready");
    return hasAssembly && !assemblyReady ? enclosureOnly(a) : a;
  }, [job, bp]);
  return (
    <div aria-hidden className="pointer-events-none invisible fixed left-0 top-0 -z-sticky size-[240px]">
      <AssemblyViewer
        assembly={assembly}
        explode={0}
        hidden={NO_HIDDEN}
        isolatedId={null}
        hoverId={null}
        selectedId={null}
        preset="iso"
        look="solid"
        cameraNonce={0}
        cameraCommand={null}
        panWithLeft={false}
        onHover={() => undefined}
        onPick={() => undefined}
        onBoxes={() => undefined}
        onMounted={() => undefined}
        onReady={() => undefined}
        onSnapshot={(url) => keepStill(stillKey, url)}
        onError={() => undefined}
      />
    </div>
  );
}

// ─────────────────────────── one tile ───────────────────────────

function Tile({
  kind,
  state,
  picture,
  lines,
  updated,
  now,
  onOpen,
}: {
  kind: TileKind;
  state: TileState;
  /** The piece's picture (a URL), when it has one. */
  picture?: string | null;
  /** The BOM's and the Firmware's real first lines, in place of a picture. */
  lines?: string[];
  /** Redone in the version shown (D5). */
  updated?: boolean;
  now: number;
  onOpen: () => void;
}) {
  const field = React.useRef<HTMLSpanElement>(null);
  const name = nameOf(kind);
  const words =
    state.kind === "issue"
      ? state.n === 1
        ? "1 issue to review"
        : `${state.n} issues to review`
      : state.kind === "drawing"
        ? "Drawing"
        : state.kind === "building"
          ? `Building, ${Math.round(state.progress)} %`
          : state.kind === "stopped"
            ? `Stopped at ${Math.round(state.progress)} %`
            : state.kind === "waiting" || state.kind === "failed"
              ? state.words
              : "Ready";
  const shown = state.kind === "ready" || state.kind === "issue";
  const preview = (() => {
    if (state.kind === "drawing") {
      const s = Math.max(0, Math.round((now - state.since) / 1000));
      return (
        <>
          <DotField around={field} />
          <span ref={field} className={cn(T.meta, "relative text-text-secondary")}>
            {s < 60 ? `${s} s` : `${Math.floor(s / 60)} min`}
          </span>
        </>
      );
    }
    if (state.kind === "building" || state.kind === "stopped") {
      return (
        <>
          <DotField around={field} rest={state.kind === "stopped"} />
          <span ref={field} className={cn(T.meta, "relative text-text-secondary")}>
            {Math.round(state.progress)} %
          </span>
        </>
      );
    }
    if (state.kind === "failed") {
      return (
        <span className="flex flex-col items-center gap-1 px-3 text-center">
          <Icon icon={Cancel01Icon} size={16} className="text-[color:var(--color-icon-error)]" />
          <span className={T.meta}>{state.words}</span>
        </span>
      );
    }
    if (state.kind === "waiting") {
      return <Icon icon={kind === "concept" ? Image01Icon : PIECE_ICON[kind]} size={20} className="text-[color:var(--color-icon-disabled)]" />;
    }
    if (picture) {
      return kind === "concept" ? (
        <Image src={picture} alt="" fill sizes="120px" className="object-cover" unoptimized />
      ) : (
        // A drawing made here, as a data URL: next/image can't optimise it.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={picture} alt="" draggable={false} className="absolute inset-0 size-full select-none object-cover" />
      );
    }
    if (lines?.length) {
      return (
        <span className="absolute inset-0 flex flex-col gap-1 overflow-hidden px-3 py-3">
          {lines.slice(0, 4).map((l, i) => (
            <span key={i} className={cn(T.meta, "truncate text-text-secondary")}>
              {l}
            </span>
          ))}
        </span>
      );
    }
    return <Icon icon={kind === "concept" ? Image01Icon : PIECE_ICON[kind]} size={20} className="text-[color:var(--color-icon-default)]" />;
  })();
  return (
    <li className="min-w-0">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Open the ${name}. ${words}${updated ? ". Updated in this version" : ""}`}
        className="flex w-full flex-col overflow-hidden rounded-xl border-[length:var(--border-width-1)] border-solid border-border bg-bg-surface text-left outline-none transition-colors duration-fast active:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-border-focus"
      >
        <span className="relative isolate flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-bg-subtle">
          {preview}
          {updated && shown && (
            <Badge tone="brand" className="absolute left-3 top-3">
              Updated
            </Badge>
          )}
        </span>
        <span className="flex min-h-[28px] items-center gap-2 px-4 py-2">
          <span className={cn(T.meta, "min-w-0 flex-1 truncate", shown ? "text-text-primary" : undefined)}>{name}</span>
          {state.kind === "issue" && <Icon icon={AlertCircleIcon} size={16} className="shrink-0 text-[color:var(--color-icon-warning)]" />}
          {state.kind === "building" && <Spinner size={16} aria-hidden />}
        </span>
      </button>
    </li>
  );
}

// ─────────────────────────── the grid ───────────────────────────

/** The version a done change made: its product's newest version made at or after the change was said yes to. */
export function versionOfChange(r: Run, c: RunChange): number | null {
  const vs = (r.run?.versions ?? []).filter((v) => v.productId === c.productId && v.at >= c.at).sort((a, b) => a.at - b.at);
  return vs[0]?.n ?? null;
}

/** The change running for a product, if one is. */
function runningFor(r: Run, productId: string): RunChange | null {
  return (r.run?.changes ?? []).find((c) => c.productId === productId && c.status === "running") ?? null;
}

/** The BOM's and the Firmware's first lines, worked out once per build product (the grid draws every second while a
 *  picture is on its way). */
const linesCache = new Map<string, { parts: string[]; files: string[] }>();
function linesOf(job: BuildJob, bp: BuildProduct): { parts: string[]; files: string[] } {
  const key = `${job.id}\u0000${bp.id}\u0000${job.updatedAt ?? 0}\u0000${bp.parts.length}`;
  let l = linesCache.get(key);
  if (!l) {
    let files: string[] = [];
    try {
      files = (firmwareProjectOf(bp) ?? []).map((f) => f.name.split("/").pop() ?? f.name);
    } catch {
      files = [];
    }
    l = { parts: bp.parts.map((p) => p.name), files };
    linesCache.set(key, l);
  }
  return l;
}

const bpOf = (r: Run, productId: string) => (r.job ? (productsOf(r.job).find((p) => p.id === productId) ?? null) : null);

/** The product as it is now: its six tiles. While a change is being made, the version you have stays as it was (D4):
 *  the pieces the change redoes keep their pictures until the new version is ready. */
export function PieceGrid({
  r,
  product,
  now,
  onPiece,
  updated = [],
}: {
  r: Run;
  product: WorkspaceProduct;
  now: number;
  onPiece: (piece: ViewerPiece) => void;
  /** What the version shown redid (D5): marked "Updated". */
  updated?: TileKind[];
}) {
  // One record per build, not per render: the pictures' effect and the 3D capture key off it.
  const job = r.job;
  const productId = product.id;
  const bp = React.useMemo(() => (job ? (productsOf(job).find((p) => p.id === productId) ?? null) : null), [job, productId]);
  const version = r.run?.current[product.id] ?? 1;
  const own = versionsOf(r.run, product.id).find((v) => v.n === version) ?? null;
  const running = runningFor(r, product.id);
  const items = (bp?.items ?? []).filter((i) => i.status !== "skipped");
  const kinds = items.length ? GRID_ORDER.filter((k) => items.some((i) => i.kind === k)) : GRID_ORDER;
  const frozen = (k: BuildItemKind) => !!running && !!own && running.redoes.includes(k);
  const readyOf = (k: BuildItemKind) => frozen(k) || items.find((i) => i.kind === k)?.status === "ready";
  const pics = useDrawings(r, bp, version, readyOf("wiring") || readyOf("pcb"));
  const stillKey = r.job && bp ? `${r.job.id}:${bp.id}:${version}` : null;
  const still = useStill(stillKey);
  const issuesOn = (k: BuildItemKind) =>
    r.openIssues.filter((i) => i.productId === product.id && (i.piece === k || (k === "3d" && i.piece === "assembly"))).length;
  const lines = job && bp ? linesOf(job, bp) : { parts: [], files: [] };

  const conceptState = (): TileState => {
    if (own && running?.drawing) return { kind: "ready" };
    if (product.conceptStatus === "pending" || product.conceptStatus === "none") return { kind: "drawing", since: drawingOf(r, product.id)?.ts ?? now };
    if (product.conceptStatus === "failed") return { kind: "failed", words: "Didn't come out" };
    return { kind: "ready" };
  };
  const pieceState = (k: BuildItemKind): TileState => {
    if (frozen(k)) return issuesOn(k) ? { kind: "issue", n: issuesOn(k) } : { kind: "ready" };
    const it = items.find((i) => i.kind === k);
    if (!it) return { kind: "waiting", words: "Waiting" };
    if (it.status === "failed") return { kind: "failed", words: "Didn't finish" };
    if (it.status !== "ready") {
      if (r.paused) return { kind: "stopped", progress: it.progress };
      return it.status === "building" ? { kind: "building", progress: it.progress } : { kind: "waiting", words: "Waiting" };
    }
    const n = issuesOn(k);
    return n ? { kind: "issue", n } : { kind: "ready" };
  };
  const pictureOf = (k: TileKind): string | null => {
    if (k === "concept") return (own?.conceptImageUrl || product.imageUrl) ?? null;
    if (k === "wiring") return pics.sheet;
    if (k === "pcb") return pics.board;
    if (k === "3d") return pics.model ?? still;
    return null;
  };
  const capture = !!(r.job && bp && stillKey && !still && !pics.model && readyOf("3d"));
  return (
    <>
      <ul aria-label={`${product.name}: the pieces`} className="grid grid-cols-3 gap-4">
        <Tile
          kind="concept"
          state={conceptState()}
          picture={pictureOf("concept")}
          updated={updated.includes("concept")}
          now={now}
          onOpen={() => onPiece("concept")}
        />
        {kinds.map((k) => (
          <Tile
            key={k}
            kind={k}
            state={pieceState(k)}
            picture={pictureOf(k)}
            lines={k === "parts" ? lines.parts : k === "code" ? lines.files : undefined}
            updated={updated.includes(k)}
            now={now}
            onOpen={() => onPiece(k)}
          />
        ))}
      </ul>
      {capture && r.job && bp && stillKey && <ModelStillCapture job={r.job} bp={bp} stillKey={stillKey} />}
    </>
  );
}

// ─────────────────────────── several products ───────────────────────────

/** Which product the grid shows (D2): one segment each, its name and what waits on it; "v2" once it has been changed. */
export function ProductSwitch({ r, focus, onFocus }: { r: Run; focus: string; onFocus: (id: string) => void }) {
  if (r.products.length < 2) return null;
  return (
    <div
      role="radiogroup"
      aria-label="Products"
      className="flex gap-2 overflow-x-auto rounded-xl border-[length:var(--border-width-1)] border-solid border-border bg-bg-surface p-2 [scrollbar-width:none]"
    >
      {r.products.map((p, i) => {
        const on = p.id === focus;
        const v = r.run?.current[p.id] ?? 1;
        const waits = p.openQuestions || p.issues;
        const failed = p.line.phase === "failed" || p.line.phase === "concept-failed";
        const busy = !failed && p.line.phase !== "ready" && !waits;
        return (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onFocus(p.id)}
            className={cn(
              T.meta,
              HIT,
              "flex h-[40px] min-w-[96px] flex-[1_0_auto] items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 outline-none focus-visible:ring-2 focus-visible:ring-border-focus",
              on ? "bg-bg-brand-subtle font-semibold text-text-primary" : "text-text-secondary",
            )}
          >
            <span className="max-w-[240px] truncate">{p.name}</span>
            {i === 0 && <span className="sr-only">, main product</span>}
            {v > 1 && <span className="shrink-0 text-text-brand">v{v}</span>}
            {waits ? (
              <Icon icon={AlertCircleIcon} size={16} className={cn("shrink-0", p.openQuestions ? "text-[color:var(--color-icon-brand)]" : "text-[color:var(--color-icon-warning)]")} />
            ) : failed ? (
              <Icon icon={AlertCircleIcon} size={16} className="shrink-0 text-[color:var(--color-icon-error)]" />
            ) : busy ? (
              <Spinner size={16} aria-label={p.line.text} />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

// ─────────────────────────── an older version, folded ───────────────────────────

/** A version that is no longer what you have now: one row in its place in time, its picture, Restore (free) when it
 *  isn't the current one, and View (the Versions sheet). */
export function FoldedVersion({
  picture,
  title,
  line,
  onRestore,
  onView,
}: {
  picture: string | null;
  title: string;
  line: string;
  onRestore?: () => void;
  onView: () => void;
}) {
  return (
    <div className="flex items-center gap-4 rounded-xl border-[length:var(--border-width-1)] border-solid border-border bg-bg-surface py-3 pl-3 pr-2">
      <span className="relative size-[40px] shrink-0 overflow-hidden rounded-lg bg-bg-subtle">
        {picture ? (
          <Image src={picture} alt="" fill sizes="40px" className="object-cover" unoptimized />
        ) : (
          <Icon icon={Image01Icon} size={16} className="absolute inset-0 m-auto text-[color:var(--color-icon-default)]" />
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn(T.body, "truncate text-text-primary")}>{title}</span>
        <span className={cn(T.meta, "truncate")}>{line}</span>
      </span>
      {onRestore && <FoldAction onClick={onRestore}>Restore</FoldAction>}
      <FoldAction onClick={onView}>View</FoldAction>
    </div>
  );
}

function FoldAction({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(T.meta, "inline-flex min-h-[44px] shrink-0 items-center rounded-lg px-3 font-semibold text-text-secondary outline-none focus-visible:ring-2 focus-visible:ring-border-focus")}
    >
      {children}
    </button>
  );
}

/** How many tiles a version of a product has: the Concept and its pieces. */
export function pieceCountOf(r: Run, productId: string): number {
  const bp = bpOf(r, productId);
  const items = (bp?.items ?? []).filter((i) => i.status !== "skipped" && i.kind !== "assembly");
  return 1 + (items.length || GRID_ORDER.length);
}

export const versionOf = (r: Run, productId: string, n: number): RunVersion | null => versionsOf(r.run, productId).find((v) => v.n === n) ?? null;

// ─────────────────────────── a change being made ───────────────────────────

/** A change at work (D4): a small card of only the pieces it redoes, under the version you still have. */
export function ChangeProgress({ r, change: c, now, onPiece }: { r: Run; change: RunChange; now: number; onPiece: (piece: ViewerPiece) => void }) {
  const product = r.products.find((p) => p.id === c.productId);
  const bp = bpOf(r, c.productId);
  if (!product) return null;
  const next = Math.max(1, ...versionsOf(r.run, c.productId).map((v) => v.n)) + 1;
  const total = pieceCountOf(r, c.productId);
  const redo = GRID_ORDER.filter((k) => c.redoes.includes(k));
  const tiles: TileKind[] = [...(c.drawing ? (["concept"] as TileKind[]) : []), ...redo];
  const drawingNow = c.phase === "drawing";
  const stateOf = (k: TileKind): TileState => {
    if (k === "concept") return drawingNow ? { kind: "drawing", since: c.at } : { kind: "ready" };
    if (drawingNow) return { kind: "waiting", words: "Waits for the new look" };
    const it = bp?.items.find((i) => i.kind === k);
    if (!it || it.status === "ready") return { kind: "ready" };
    if (it.status === "failed") return { kind: "failed", words: "Didn't finish" };
    return { kind: "building", progress: it.progress };
  };
  const several = r.products.length > 1;
  const left = total - tiles.length;
  return (
    <section aria-label={`Version ${next}, being made`} className="flex flex-col gap-4 rounded-xl border-[length:var(--border-width-1)] border-solid border-border bg-bg-surface p-6">
      <div className="flex items-baseline gap-3">
        <h3 className={cn(T.body, "font-semibold text-text-primary")}>
          {several ? `${product.name} · ` : ""}Version {next}
        </h3>
        <span className={cn(T.meta, "ml-auto")}>
          {tiles.length} of {total} pieces being redone
        </span>
      </div>
      <ul className="grid grid-cols-3 gap-4">
        {tiles.map((k) => (
          <Tile key={k} kind={k} state={stateOf(k)} picture={k === "concept" ? product.imageUrl : null} now={now} onOpen={() => onPiece(k as ViewerPiece)} />
        ))}
      </ul>
      {left > 0 && <p className={T.meta}>The other {left === 1 ? "piece stays as it is" : `${left} pieces stay as they are`}.</p>}
    </section>
  );
}

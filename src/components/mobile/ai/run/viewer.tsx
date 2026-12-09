"use client";

// Screen 8 of the phone's AI run: one piece, full screen, to look at closely or to show someone. View only: nothing
// here changes the piece; the one edit mention is "Edit on a computer", with this run's web address to copy.
//
// It opens over the run screen as a layer of its own (the run screen keeps its scroll under it): ✕, or a swipe down on
// the bars, closes it. Top: ✕ · the product's name · ⋯; with several products the name is the product switcher
// ("RC Car ▾", M12). Under it the pieces as tabs (M14 Line, owner 2026-12-10: "PCB ▾" made every switch two taps),
// scrolling sideways when they don't fit, each with its state's mark; a sideways swipe on the bars still moves one,
// stopping at the ends. The drawing in the middle — pinch and
// drag a flat drawing, turn a 3D one, double-tap to fit. The foot, in the thumb's reach (round 3 S21–S22): a row for an
// issue the piece has, its check's verdict on a 48-pt row (tapped: the check), its numbers each under a label, its one
// control (PCB 2D · 3D, Explode) and "Ask about the PCB" on the right, which puts the piece in the run's chat box. On
// the 3D Module a tapped part is ringed in the selection colour and takes that row: "U1 · ESP32-C3 module", what it
// does, and "Ask about U1". Parts are never picked on the PCB or the Schematic. Rotated wide, the bars hide and a tap
// brings them back.
//
// The pieces come in the web's order and names (status.ts STEP_ORDER, PIECE_NAME): Schematic · PCB · 3D Module ·
// Concept · BOM · Firmware (Assembly is a build step, with its check on the 3D Module). Each is drawn without an editor: the Schematic and the PCB as pictures from the
// product's own documents (lib/pcb/sheet-svg.ts, board-svg.ts), the 3D ones in the phone's WebGL viewer, the BOM as a
// list, the Firmware as its project's files. A piece still being made takes shape on its canvas as on the web
// (piece-forming.tsx); one that didn't finish says so, with Try again; one edited by hand on the web shows the picture
// its editor saved, marked "Edited by hand".

import * as React from "react";
import { createPortal } from "react-dom";
import {
  Alert02Icon,
  ArrowDown01Icon,
  ArrowRight01Icon,
  Cancel01Icon,
  CenterFocusIcon,
  Image01Icon,
  Copy01Icon,
  Download04Icon,
  Exchange01Icon,
  LaptopIcon,
  Layers01Icon,
  MoreHorizontalIcon,
  PaintBoardIcon,
  SearchAddIcon,
  SearchMinusIcon,
  ThreeDViewIcon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button } from "@/components/ideeza/button";
import { Spinner } from "@/components/ideeza/spinner";
import { Checkbox } from "@/components/ideeza/checkbox";
import { IconButton } from "@/components/ideeza/icon-button";
import { Segmented } from "@/components/ideeza/segmented";
import { Slider } from "@/components/ideeza/slider";
import { useDialogFocus } from "@/components/create/use-dialog-focus";
import { useSecondClock } from "@/components/create/use-clock";
import type { CameraCommand, ModelLook, ViewPreset } from "@/components/create/model-panel/viewer-types";
import type { Run } from "@/components/ai-workspace/use-run";
import { tagOf, type PickedPart } from "@/components/ai-workspace/part-pick";
import { PIECE_DOING, PieceForming, pieceLabelOf, type FormingState } from "@/components/ai-workspace/piece-forming";
import { DRAW_FAIL, DRAW_FAIL_ANY, drawingWordsOf } from "@/components/ai-workspace/drawing-card";
import { DotField } from "@/components/ai-workspace/reading-field";
import { downloadFile, fileRowsOf } from "@/components/ai-workspace/downloads";
import { issuesWords } from "@/components/ai-workspace/needs";
import { saveBlob } from "@/components/projects/product/product-deliverables";
import { PIECE_NAME, STEP_ORDER } from "@/lib/ai-run/status";
import { versionsOf } from "@/lib/ai-run/store";
import { boardCheckOf } from "@/lib/ai-run/board-check";
import { handViewOf, readHandViews, type HandViews } from "@/lib/ai-run/hand-views";
import { productsOf, type BuildItem, type BuildItemKind, type BuildJob, type BuildProduct } from "@/lib/create/history";
import { firmwareProjectOf, projectFactsOf } from "@/lib/code/firmware-project";
import { boardPictureOf, type BoardLayer } from "@/lib/pcb/board-svg";
import { sheetPictureOf } from "@/lib/pcb/sheet-svg";
import { DEFAULT_PCB_LAYERS } from "@/lib/pcb/types";
import { boardOnly, deriveAssembly, enclosureOnly, type Assembly } from "@/lib/three/assembly";
import { mm3 } from "@/lib/spec/units";
import { cn } from "@/lib/utils";
import { HomeIndicator } from "../../home-indicator";
import { StatusBar } from "../../status-bar";
import { T } from "../../type";
import { ActionSheet, Sheet, useLayer, type ActionSheetItem } from "../../kit/sheet";
import { MobileTabs, tabPanelProps, type MobileTab } from "../../kit/tabs";
import { FOOT_ATTR, LAYER_ATTR, useToast } from "../../kit/toast";
import { PRESSED_DIM } from "../../kit/press";
import { PartsList } from "../deliverables";
import { HIT } from "./buttons";
import { AssemblyCheckSheet, DesignCheckSheet, ElectricalCheckSheet, VerdictRow, boardCheckListOf, headOf } from "./view-check";
import { CodeScreen, FirmwareFiles } from "./view-firmware";
import { ModelStage, type ModelCamera } from "./view-model";
import { ZoomView, type ZoomHandle } from "./view-zoom";

export type ViewerPiece = BuildItemKind | "concept";

export type PieceViewerProps = {
  r: Run;
  productId: string;
  piece: ViewerPiece;
  open: boolean;
  onClose: () => void;
  /** The switcher or a sideways swipe moved to another piece. */
  onPiece: (piece: ViewerPiece) => void;
  /** "Ask about U1" on a tapped 3D part, or "Ask about the PCB" with nothing picked: the run screen closes the viewer
   *  and puts the part or the piece in its chat box as a chip (S23), as the web's "/" piece tag. */
  onAsk: (what: { part: PickedPart } | { piece: ViewerPiece }) => void;
  /** The slim issue row at the foot: the run screen opens the Decision sheet on that issue. */
  onIssue: (issueKey: string) => void;
  /** ⋯ › Switch product (several products): the same piece of another product. Left out: no such row. */
  onProduct?: (productId: string) => void;
};

export function PieceViewer(props: PieceViewerProps) {
  if (!props.open) return null;
  // Assembly has no view of its own (as on the web): it is a build step, and its check shows on the 3D Module.
  return <ViewerLayer {...props} piece={props.piece === "assembly" ? "3d" : props.piece} />;
}

// ── what the viewer reads off the run ──────────────────────────────────────────

type WsProduct = Run["products"][number];

/** A piece's name as the web's tabs say it, and what it is in their words. */
const nameOf = (piece: ViewerPiece): string => (piece === "concept" ? "Concept" : PIECE_NAME[piece]);

/** The pieces this product has, in the web's order: a piece once it is booked, the picture once it draws. */
function piecesOf(bp: BuildProduct | null, wp: WsProduct | null): ViewerPiece[] {
  return STEP_ORDER.filter((k) =>
    k === "assembly"
      ? false
      : k === "concept"
      ? !!wp && (!!wp.imageUrl || wp.conceptStatus === "pending" || wp.conceptStatus === "failed")
      : !!bp?.items.some((i) => i.kind === k && i.status !== "skipped"),
  );
}

/** A piece's state in a word, for the switcher's list (marks always have words). */
function stateWordOf(piece: ViewerPiece, bp: BuildProduct | null, wp: WsProduct | null, job: BuildJob | null, issues: number): string {
  if (piece === "concept") return wp?.conceptStatus === "failed" ? "Didn't come out" : wp?.conceptStatus === "pending" ? "Drawing" : "Ready";
  const it = bp?.items.find((i) => i.kind === piece);
  if (!it) return "";
  if (it.status === "failed") return "Didn't finish";
  if (it.status !== "ready") return job?.pausedAt ? "Stopped" : it.status === "building" ? `Building · ${Math.round(it.progress)} %` : "Starts soon";
  return issues ? issuesWords(issues) : "Ready";
}

const slugOf = (p: { title?: string; name: string }) =>
  (p.title || p.name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "product";

/** A part as a person reads it (round 3 audit M9): a case part or the board by its name ("Enclosure lid"), never its
 *  internal reference (MECH-02, PCB-01); an electronic part by its BOM reference first ("U1 · ESP32-S3 module"), as the
 *  BOM, the Schematic and the PCB name it. `label` heads the picked row and the chip; `short` follows "Ask about".
 *  Only the words: the tag the chat box gets keeps its ref, which the engine reads. */
export function partWordsOf(part: { name: string; ref?: string }): { label: string; short: string } {
  const ref = part.ref?.trim() ?? "";
  if (!ref || isBodyRef(ref)) return { label: part.name, short: `the ${part.name}` };
  return { label: `${ref} · ${part.name}`, short: ref };
}

/** The 3D model's own pieces that are no BOM line: the enclosure's (MECH-01, MECH-02) and the board itself (PCB-01). */
const isBodyRef = (ref: string) => /^(MECH|PCB)-\d+$/i.test(ref);

const svgUrl = (svg: string) => (svg.startsWith("data:") ? svg : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);

/** An SVG's own size, read off its markup (a hand edit's picture), else a sheet's shape. */
function svgSizeOf(svg: string): { w: number; h: number } {
  const vb = /viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(svg);
  if (vb) return { w: Number(vb[1]) || 1600, h: Number(vb[2]) || 1000 };
  const w = /\swidth\s*=\s*["']([\d.]+)/i.exec(svg);
  const h = /\sheight\s*=\s*["']([\d.]+)/i.exec(svg);
  return { w: Number(w?.[1]) || 1600, h: Number(h?.[1]) || 1000 };
}

/** A picture's own size once it has loaded (the concept, a 3D Module saved as an image); a 16:10 frame until then. */
function useImageSize(src: string | null): { w: number; h: number } {
  const [size, setSize] = React.useState<{ src: string; w: number; h: number } | null>(null);
  React.useEffect(() => {
    if (!src) return;
    const img = new window.Image();
    img.onload = () => setSize({ src, w: img.naturalWidth || 1600, h: img.naturalHeight || 1000 });
    img.src = src;
  }, [src]);
  return size && size.src === src ? size : { w: 1600, h: 1000 };
}

function useLandscape(): boolean {
  return React.useSyncExternalStore(
    (on) => {
      const mq = window.matchMedia("(orientation: landscape)");
      mq.addEventListener("change", on);
      return () => mq.removeEventListener("change", on);
    },
    () => window.matchMedia("(orientation: landscape)").matches,
    () => false,
  );
}

/** A swipe on the bars: down closes the viewer, sideways moves a piece. A button under the finger still takes a tap.
 *  A drag that starts on a control of its own (the Explode slider, a field) is that control's, never a swipe: dragging
 *  Explode to 100 % moved the viewer to the PCB (owner 2026-12-09). */
function barSwipe(onDown: () => void, onSide: (dir: 1 | -1) => void) {
  return {
    onPointerDown: (e: React.PointerEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select, [role="slider"], [data-no-swipe]')) return;
      const start = { x: e.clientX, y: e.clientY };
      const up = (u: PointerEvent) => {
        window.removeEventListener("pointerup", up);
        const dx = u.clientX - start.x;
        const dy = u.clientY - start.y;
        if (dy > 80 && dy > Math.abs(dx) * 1.5) onDown();
        else if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.5) onSide(dx < 0 ? 1 : -1);
      };
      window.addEventListener("pointerup", up);
    },
  };
}

const VIEWS: Array<{ value: ViewPreset; label: string }> = [
  { value: "iso", label: "3/4" },
  { value: "front", label: "Front" },
  { value: "side", label: "Side" },
  { value: "top", label: "Top" },
];
const LOOKS: Array<{ value: ModelLook; label: string }> = [
  { value: "solid", label: "Solid" },
  { value: "glass", label: "Glass" },
  { value: "wireframe", label: "Wireframe" },
  { value: "outline", label: "Outline" },
];
/** The PCB's layers the view shows or hides, in the PCB software's own names (as part-bar.tsx lists them). */
const VIEW_LAYERS: BoardLayer[] = ["top", "bottom", "topSilk", "bottomSilk", "outline"];
const layerName = (id: BoardLayer) => DEFAULT_PCB_LAYERS.find((l) => l.id === id)?.name ?? id;

type Popup = null | "more" | "views" | "looks" | "sections" | "layers" | "products" | "computer" | "check";

// ── the layer ───────────────────────────────────────────────────────────────

function ViewerLayer({ r, productId, piece, onClose, onPiece, onAsk, onIssue, onProduct }: PieceViewerProps) {
  const panel = React.useRef<HTMLDivElement>(null);
  const titleId = React.useId();
  useLayer(true, onClose, true);
  useDialogFocus(true, panel);
  const toast = useToast();
  const landscape = useLandscape();
  // Rotated wide, the bars start hidden each time; a tap brings them back.
  const [bars, setBars] = React.useState(false);
  const [wide, setWide] = React.useState(landscape);
  if (wide !== landscape) {
    setWide(landscape);
    setBars(false);
  }

  const job = r.job;
  const bp = React.useMemo(() => (job ? (productsOf(job).find((p) => p.id === productId) ?? null) : null), [job, productId]);
  const wp = r.products.find((p) => p.id === productId) ?? null;
  const pieces = piecesOf(bp, wp);
  // The Concept is not a tab of its own once there is a 3D Module (owner 2026-12-10): it opens from a small button on
  // the 3D Module's view, and the 3D Module's tab stays lit while it shows.
  const hasModule = pieces.includes("3d");
  const tabPieces = hasModule ? pieces.filter((p) => p !== "concept") : pieces;
  const tabValue: ViewerPiece = piece === "concept" && hasModule ? "3d" : piece;
  const hasConcept = pieces.includes("concept");
  const at = tabPieces.indexOf(tabValue);
  const product = wp?.name ?? bp?.name ?? "";
  const version = r.run?.current[productId] ?? 1;
  const newestAt = Math.max(0, ...versionsOf(r.run, productId).map((v) => v.at));
  const chatId = r.chat?.id ?? "";

  // What the web's editors saved of a hand edit (read when a piece opens; the web writes it, never this screen).
  const hand = React.useMemo<HandViews>(() => {
    void piece;
    try {
      return chatId ? readHandViews(window.localStorage, chatId) : {};
    } catch {
      return {};
    }
  }, [chatId, piece]);
  const handOf = (p: ViewerPiece) => (p === "concept" || p === "parts" || p === "assembly" ? null : handViewOf(hand, productId, p, newestAt));
  const handNow = handOf(piece);

  // The piece's own view state, from the foot and the ⋯: how you look at it, never saved.
  const [boardView, setBoardView] = React.useState<"2d" | "3d">("2d");
  const [hidden, setHidden] = React.useState<BoardLayer[]>([]);
  const [explode, setExplode] = React.useState(0);
  const [preset, setPreset] = React.useState<ViewPreset>("iso");
  const [look, setLook] = React.useState<ModelLook>("solid");
  const [camera, setCamera] = React.useState<ModelCamera>({ n: 0, c: null });
  const [pickedId, setPickedId] = React.useState<string | null>(null);
  const [file, setFile] = React.useState<string | null>(null);
  const [popup, setPopup] = React.useState<Popup>(null);
  // The flat drawing's zoom, for the ⋯ menu's visible twins of pinch and double-tap.
  const [zoom, setZoom] = React.useState<ZoomHandle | null>(null);
  const command = (c: CameraCommand) => setCamera((x) => ({ n: x.n + 1, c }));
  // Another piece starts fresh: no part held, no file open, put together.
  const pieceKey = `${productId}:${piece}`;
  const [seenPiece, setSeenPiece] = React.useState(pieceKey);
  if (seenPiece !== pieceKey) {
    setSeenPiece(pieceKey);
    setPickedId(null);
    setFile(null);
    setExplode(0);
  }

  const go = (dir: 1 | -1) => {
    const next = tabPieces[at + dir];
    if (next) onPiece(next);
  };
  const swipe = barSwipe(onClose, go);

  // ── the piece's data ──
  const item: BuildItem | null = piece === "concept" ? null : (bp?.items.find((i) => i.kind === piece) ?? null);
  const ready = piece === "concept" ? !!wp?.imageUrl && wp.conceptStatus !== "pending" && wp.conceptStatus !== "failed" : item?.status === "ready";
  const assembly = React.useMemo<Assembly | null>(
    () =>
      bp && job
        ? deriveAssembly({ title: bp.title, parts: bp.parts, spec: bp.spec, meshUrl: bp.id === "primary" ? job.modelGlbUrl : undefined })
        : null,
    [bp, job],
  );
  const hasAssembly = !!bp?.items.some((i) => i.kind === "assembly" && i.status !== "skipped");
  const assemblyReady = !!bp?.items.some((i) => i.kind === "assembly" && i.status === "ready");
  // As the web's agent view: the 3D Module shows the board inside once the Assembly is built, the case alone till then.
  const shown3d = assembly
    ? piece === "pcb"
      ? boardOnly(assembly)
      : piece === "3d" && hasAssembly && !assemblyReady
        ? enclosureOnly(assembly)
        : assembly
    : null;

  const sheet = React.useMemo(() => {
    if (piece !== "wiring" || !ready || !job || !bp) return null;
    try {
      return sheetPictureOf(job, bp, version);
    } catch {
      return null;
    }
  }, [piece, ready, job, bp, version]);
  const board = React.useMemo(() => {
    if (piece !== "pcb" || !ready || !job || !bp) return null;
    try {
      return boardPictureOf(job, bp, version, hidden);
    } catch {
      return null;
    }
  }, [piece, ready, job, bp, version, hidden]);
  const check = React.useMemo(
    () => (piece === "pcb" && ready && job && bp && !handNow ? boardCheckListOf(job, bp, version) : null),
    [piece, ready, job, bp, version, handNow],
  );
  // A board edited by hand is checked on the web: what that check reported, as the run keeps it.
  const reported = piece === "pcb" && handNow ? (boardCheckOf(r.run, productId)?.problems ?? null) : null;
  const firmware = React.useMemo(() => (piece === "code" && ready && bp ? firmwareProjectOf(bp) : null), [piece, ready, bp]);

  // An issue the piece has: the PCB's design rules; the Assembly's fit and power (on the 3D Module when the product has
  // no Assembly piece, as the web's tab shows it).
  const issuesOf = (p: ViewerPiece) =>
    r.openIssues.filter(
      (i) => i.productId === productId && (p === "pcb" ? i.piece === "pcb" : p === "assembly" || p === "3d" ? i.piece === "assembly" : false),
    );
  const issues = issuesOf(piece);
  const assemblyRows = r.issues.filter((i) => i.productId === productId && i.piece === "assembly");
  const assemblyNotRun = assemblyRows.some((i) => i.notRun && i.state === "open");
  const assemblyProblems = assemblyRows.filter((i) => !i.notRun && (i.state === "open" || i.state === "fixing"));

  const is3d = (piece === "3d" || piece === "assembly" || (piece === "pcb" && boardView === "3d")) && !handNow && ready;
  // Parts are picked on the 3D Module only (S21: never on the PCB or the Schematic).
  const pickable = is3d && piece !== "pcb";
  const picked = pickable && pickedId && shown3d ? (shown3d.parts.find((p) => p.id === pickedId) ?? null) : null;
  // What the picked part does, from its BOM line; its material when the BOM has none.
  // A case part says it is one, with what it is printed in; the board says it is the PCB.
  const pickedWhat = picked
    ? isBodyRef(picked.ref)
      ? [picked.system === "board" ? "The PCB" : "Case part", picked.material].filter(Boolean).join(" · ")
      : bp?.parts.find((x) => x.name === picked.name)?.role?.trim() || picked.material || null
    : null;
  const pickedWords = picked ? partWordsOf(picked) : null;
  // Show mode (rotated wide) is for drawings; a list keeps its bars.
  const drawing = piece !== "parts" && piece !== "code";
  const barsOn = !landscape || !drawing || bars;
  const toggleBars = landscape && drawing ? () => setBars((b) => !b) : undefined;

  const title = nameOf(piece);
  const several = !!onProduct && r.products.length > 1;
  const tabsId = React.useId();

  // ── ⋯ › Download this file ──
  const slug = bp ? slugOf(bp) : wp ? slugOf(wp) : "product";
  const failedDownload = () => toast({ title: "Couldn't download it. Try again.", lead: "error" });
  const fileRow = (key: string) => (job && bp ? (fileRowsOf(job, bp, (wp?.openQuestions ?? 0) > 0).find((x) => x.key === key) ?? null) : null);
  const downloadThis: (() => void) | null = (() => {
    if (!ready) return null;
    if (piece === "concept" && wp?.imageUrl) {
      const url = wp.imageUrl;
      return () =>
        void fetch(url)
          .then((res) => (res.ok ? res.blob() : Promise.reject(new Error(String(res.status)))))
          .then((b) => saveBlob(b, `${slug}-concept.${b.type.includes("png") ? "png" : b.type.includes("webp") ? "webp" : "jpg"}`))
          .catch(failedDownload);
    }
    const svg = handNow?.picture && !handNow.picture.startsWith("data:") ? handNow.picture : piece === "wiring" ? sheet?.svg : piece === "pcb" ? board?.svg : null;
    if ((piece === "wiring" || piece === "pcb") && svg) {
      return () => saveBlob(new Blob([svg], { type: "image/svg+xml" }), `${slug}-${piece === "pcb" ? "pcb" : "schematic"}.svg`);
    }
    const row = piece === "parts" ? fileRow("parts") : piece === "code" ? fileRow("code") : null;
    if (row && (row.text || row.bundle)) return () => void downloadFile(row).then((ok) => !ok && failedDownload());
    return null;
  })();

  // ── the ⋯ menu, per piece ──
  const flat = ready && !is3d && (piece === "concept" || piece === "wiring" || piece === "pcb" || !!handNow?.picture);
  const more: ActionSheetItem[] = [];
  if (flat && (piece === "concept" || sheet || board || handNow?.picture)) {
    more.push(
      { label: "Zoom in", icon: SearchAddIcon, onSelect: () => zoom?.zoomIn() },
      { label: "Zoom out", icon: SearchMinusIcon, onSelect: () => zoom?.zoomOut() },
      { label: "Fit to screen", icon: CenterFocusIcon, onSelect: () => zoom?.fit() },
    );
  }
  if (is3d) {
    more.push(
      { label: "Zoom in", icon: SearchAddIcon, onSelect: () => command("zoom-in") },
      { label: "Zoom out", icon: SearchMinusIcon, onSelect: () => command("zoom-out") },
    );
    if (piece !== "pcb") {
      more.push(
        { label: `View · ${VIEWS.find((v) => v.value === preset)?.label}`, icon: ThreeDViewIcon, onSelect: () => setPopup("views") },
        { label: `Materials · ${LOOKS.find((l) => l.value === look)?.label}`, icon: PaintBoardIcon, onSelect: () => setPopup("looks") },
      );
    }
  }
  if (piece === "wiring" && ready && !handNow && (sheet?.sections.length ?? 0) > 0)
    more.push({ label: "Jump to section", icon: CenterFocusIcon, onSelect: () => setPopup("sections") });
  if (piece === "pcb" && ready && !handNow && boardView === "2d")
    more.push({ label: hidden.length ? `Layers · ${hidden.length} hidden` : "Layers", icon: Layers01Icon, onSelect: () => setPopup("layers") });
  if (downloadThis) more.push({ label: piece === "code" ? "Download this file (.zip)" : "Download this file", icon: Download04Icon, onSelect: downloadThis });
  if ((piece === "wiring" || piece === "pcb" || piece === "3d" || piece === "assembly" || piece === "code") && chatId)
    more.push({ label: "Edit on a computer", icon: LaptopIcon, onSelect: () => setPopup("computer") });

  // ── the facts (S21): the check's verdict on a 48-pt row of its own, then the piece's numbers, each under its label
  // (owner 2026-12-09: "5 parts · 60.0 × 31.0 mm · ✓ Design check" was one glued, cut-off line).
  let verdict: { name: string; problems: number | "not-run"; open: () => void } | null = null;
  let numbers: Array<{ label: string; value: string }> = [];
  if (ready && !handNow) {
    if (piece === "wiring" && sheet) {
      numbers = [
        { label: "Parts", value: String(sheet.parts) },
        { label: "Nets", value: String(sheet.nets) },
      ];
      if (sheet.checkNotes) verdict = { name: "Electrical check", problems: sheet.checkNotes.length, open: () => setPopup("check") };
    } else if (piece === "pcb" && boardView === "2d") {
      if (board)
        numbers = [
          { label: "Parts", value: String(board.parts) },
          { label: "Size", value: `${board.widthMm.toFixed(1)} × ${board.heightMm.toFixed(1)} mm` },
        ];
      if (check) verdict = { name: "Design check", problems: check.problems.length, open: () => setPopup("check") };
    } else if ((piece === "3d" || piece === "assembly" || piece === "pcb") && shown3d) {
      const sz = shown3d.size;
      // Round 3 audit M8: "Parts" counts what the BOM, the Schematic and the PCB count (the electronic parts, one per
      // unit); the enclosure's own pieces are counted apart as the case, so the numbers never contradict each other.
      const electronic = shown3d.parts.filter((p) => !isBodyRef(p.ref)).length;
      const casing = shown3d.parts.filter((p) => p.system === "enclosure").length;
      numbers = [
        ...(electronic ? [{ label: "Parts", value: String(electronic) }] : []),
        ...(casing ? [{ label: "Case", value: casing === 1 ? "1 piece" : `${casing} pieces` }] : []),
        { label: "Size", value: mm3({ l: Math.round(sz.l), w: Math.round(sz.w), h: Math.round(sz.h) }) },
      ];
      if (piece !== "pcb") verdict = { name: "Assembly check", problems: assemblyNotRun ? "not-run" : assemblyProblems.length, open: () => setPopup("check") };
    } else if (piece === "code" && firmware && !file) {
      const facts = projectFactsOf(firmware);
      numbers = [
        { label: "Files", value: String(facts.files) },
        ...(facts.board ? [{ label: "Board", value: facts.board }] : []),
      ];
    }
  } else if (ready && handNow && piece === "pcb" && reported) {
    verdict = { name: "Design check", problems: reported.length, open: () => setPopup("check") };
  }

  // ── the drawing ──
  const stage = (() => {
    if (piece === "concept") return <ConceptStage r={r} productId={productId} wp={wp} zoom={setZoom} onTap={toggleBars} onSwipe={go} />;
    if (!item || !bp || !job) return <Plain title={`The ${pieceLabelOf(piece)} isn't here`} body="It wasn't made for this product." />;
    if (item.status !== "ready") return <Forming job={job} item={item} onRetry={() => void r.talk("try again", { productId })} />;
    if (handNow?.picture) return <HandStage picture={handNow.picture} name={nameOf(piece)} product={product} zoom={setZoom} onTap={toggleBars} onSwipe={go} />;
    if (is3d && shown3d) {
      return (
        <ModelStage
          key={`${productId}-${piece}`}
          assembly={shown3d}
          explode={piece === "pcb" ? 0 : explode}
          preset={piece === "pcb" ? "iso" : preset}
          look={piece === "pcb" ? "solid" : look}
          camera={camera}
          selectedId={pickable ? pickedId : null}
          label={`${nameOf(piece)} of ${product}. Drag to turn it, pinch to zoom${pickable ? ", tap a part to pick it" : ""}.`}
          onPick={(id) => {
            if (pickable && id) setPickedId(id === pickedId ? null : id);
            else if (pickedId) setPickedId(null);
            else toggleBars?.();
          }}
        />
      );
    }
    if (piece === "wiring") {
      if (!sheet) return <Plain title="The Schematic can't be shown here yet" body="See it on a computer: ⋯ › Edit on a computer has this run's link." />;
      return (
        <ZoomView ref={setZoom} width={sheet.width} height={sheet.height} initial={null} label={`Schematic of ${product}`} onTap={toggleBars} onSwipe={go}>
          <SvgPicture svg={sheet.svg} alt={`Schematic of ${product}`} />
        </ZoomView>
      );
    }
    if (piece === "pcb") {
      if (!board) return <Plain title="The PCB can't be shown flat here yet" body="Turn it in 3D, or see it on a computer: ⋯ › Edit on a computer." />;
      return (
        <ZoomView
          ref={setZoom}
          width={board.widthMm}
          height={board.heightMm}
          label={`PCB of ${product}, ${board.widthMm.toFixed(1)} by ${board.heightMm.toFixed(1)} mm`}
          onTap={toggleBars}
          onSwipe={go}
        >
          <SvgPicture svg={board.svg} alt={`PCB of ${product}`} />
        </ZoomView>
      );
    }
    if (piece === "parts") {
      return (
        <div className="size-full overflow-y-auto overscroll-contain px-8 py-6">
          <PartsList job={bp} plain />
        </div>
      );
    }
    if (piece === "code") {
      if (!firmware) return <Plain title="No firmware for this product" body="It has no microcontroller to run code on." />;
      const open = file ? firmware.find((f) => f.name === file) : null;
      if (open) return <CodeScreen file={open} onBack={() => setFile(null)} />;
      return (
        <div className="size-full overflow-y-auto overscroll-contain">
          {handOf("code") && (
            <div className="flex flex-col gap-2 px-8 pt-4">
              <EditedByHand />
              <p className={T.meta}>These are the files IDEEZA AI wrote. The edited code opens on a computer.</p>
            </div>
          )}
          <FirmwareFiles files={firmware} onOpen={setFile} />
        </div>
      );
    }
    return <Plain title={`The ${pieceLabelOf(piece)} can't be shown here yet`} body="See it on a computer: ⋯ › Edit on a computer." />;
  })();

  // ── the foot ──
  const control =
    ready && !handNow ? (
      piece === "pcb" ? (
        <Segmented
          tone="tint"
          size="md"
          label="How to look at the PCB"
          value={boardView}
          options={[
            { value: "2d", label: "2D" },
            { value: "3d", label: "3D" },
          ]}
          onChange={(v) => {
            setBoardView(v);
            setPickedId(null);
          }}
        />
      ) : piece === "3d" || piece === "assembly" ? (
        <ExplodeSlider value={explode} onChange={setExplode} />
      ) : null
    ) : null;

  // A piece held where the build was stopped (round 3 audit M12: the viewer was a dead end): its foot says where it
  // stopped and offers Continue, the run's own resume, as the strip on the run screen does.
  const stoppedAt = item && item.status !== "ready" && item.status !== "failed" && !!job?.pausedAt ? Math.round(item.progress) : null;

  // "Ask about the PCB" (nothing picked) or "Ask about U1": a secondary button that puts the piece or the part in the
  // chat box as a chip (S21–S23), never a field of its own. Only on a piece that is there to ask about.
  const askPiece = ready ? (
    <Button hierarchy="secondary" size="sm" className={cn(HIT, "ml-auto shrink-0")} onClick={() => onAsk({ piece })}>
      {`Ask about the ${nameOf(piece)}`}
    </Button>
  ) : null;

  // The pieces as tabs, each with its state's mark (always said in words too).
  const pieceTabs: MobileTab<ViewerPiece>[] = tabPieces.map((p) => {
    const word = stateWordOf(p, bp, wp, job, issuesOf(p).length);
    const failed = word === "Didn't finish" || word === "Didn't come out";
    const busy = word === "Drawing" || word.startsWith("Building");
    const issue = issuesOf(p).length > 0;
    return {
      value: p,
      label: nameOf(p),
      mark: failed ? (
        <Icon icon={Alert02Icon} size={16} className="text-[color:var(--color-icon-error)]" />
      ) : issue ? (
        <Icon icon={Alert02Icon} size={16} className="text-[color:var(--color-icon-warning)]" />
      ) : busy ? (
        <Spinner size={16} />
      ) : undefined,
      markLabel: failed || issue || busy ? word : undefined,
    };
  });

  return createPortal(
    <div
      ref={panel}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      {...{ [LAYER_ATTR]: "" }}
      className="fixed inset-0 z-sheet flex flex-col bg-bg-page font-sans motion-safe:animate-in motion-safe:fade-in motion-safe:duration-normal"
    >
      {barsOn ? (
        <div className="shrink-0" {...swipe}>
          <StatusBar />
          <header className="flex min-h-[48px] items-center gap-2">
            <IconButton hierarchy="ghost" size="xl" aria-label="Close" icon={<Icon icon={Cancel01Icon} size={22} />} onClick={onClose} />
            <div className="flex min-w-0 flex-1 flex-col items-center text-center">
              {/* The product's name; with several, the product switcher (M12). The pieces are the tabs under it. */}
              <h2 id={titleId} className="max-w-full">
                {several ? (
                  <button
                    type="button"
                    onClick={() => setPopup("products")}
                    aria-label={`${product}. Pick another product`}
                    className={cn(
                      T.screenTitle,
                      "inline-flex min-h-[44px] max-w-full items-center gap-2 rounded-md px-2 outline-none focus-visible:ring-2 focus-visible:ring-border-focus",
                      PRESSED_DIM,
                    )}
                  >
                    <span className="truncate">{product}</span>
                    <span aria-hidden className="inline-flex shrink-0 text-[color:var(--color-icon-secondary)]">
                      <Icon icon={ArrowDown01Icon} size={16} />
                    </span>
                  </button>
                ) : (
                  <span className={cn(T.screenTitle, "block truncate px-2")}>{product || title}</span>
                )}
              </h2>
            </div>
            <IconButton
              hierarchy="ghost"
              size="xl"
              aria-label={`More for the ${nameOf(piece)}`}
              icon={<Icon icon={MoreHorizontalIcon} size={22} />}
              disabled={more.length === 0}
              onClick={() => setPopup("more")}
            />
          </header>
          {tabPieces.length > 1 && (
            // A sideways scroll of the tabs is the tabs', never the bars' swipe to another piece.
            <div data-no-swipe>
              <MobileTabs
                label={product ? `Pieces of ${product}` : "Pieces"}
                idBase={tabsId}
                value={tabValue}
                onChange={onPiece}
                tabs={pieceTabs}
                width="hug"
                scroll
                size="sm"
                className="px-8"
              />
            </div>
          )}
        </div>
      ) : (
        <h2 id={titleId} className="sr-only">
          {title}
        </h2>
      )}

      <div className="relative min-h-0 flex-1" {...(barsOn && tabPieces.length > 1 ? tabPanelProps(tabsId, tabValue) : {})}>
        {stage}
        {barsOn && hasModule && hasConcept && (piece === "3d" || piece === "concept") && (
          // The Concept lives inside the 3D Module's tab: one small button, top right, and back again.
          <div className="absolute right-8 top-4">
            {piece === "3d" ? (
              <Button hierarchy="secondary" size="sm" className={HIT} iconLeading={<Icon icon={Image01Icon} size={14} />} onClick={() => onPiece("concept")}>
                Concept
              </Button>
            ) : (
              <Button hierarchy="secondary" size="sm" className={HIT} iconLeading={<Icon icon={ThreeDViewIcon} size={14} />} onClick={() => onPiece("3d")}>
                3D Module
              </Button>
            )}
          </div>
        )}
        {handNow && piece !== "code" && (
          <div className="pointer-events-none absolute left-8 top-4">
            <EditedByHand />
          </div>
        )}
        {!barsOn && (
          // Show mode keeps a way out on screen.
          <div className="absolute left-4 top-4">
            <IconButton hierarchy="ghost" size="xl" aria-label="Close" icon={<Icon icon={Cancel01Icon} size={22} />} onClick={onClose} />
          </div>
        )}
      </div>

      {barsOn && (
        <footer {...{ [FOOT_ATTR]: "" }} {...swipe} className="flex shrink-0 flex-col gap-4 px-8 pb-2 pt-4">
          {stoppedAt !== null && (
            <div className="flex min-h-[48px] items-center gap-4">
              <p className={cn(T.meta, "min-w-0 flex-1 tabular-nums")}>{`Stopped at ${stoppedAt} %`}</p>
              <Button hierarchy="secondary" size="sm" className={cn(HIT, "shrink-0")} onClick={() => r.resume("Continue")}>
                Continue
              </Button>
            </div>
          )}
          {issues.length > 0 && (
            <button
              type="button"
              onClick={() => onIssue(issues[0].key)}
              className={cn(
                "flex min-h-[48px] w-full items-center gap-4 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-border-focus",
                PRESSED_DIM,
              )}
            >
              <span className="inline-flex shrink-0 text-[color:var(--color-icon-warning)]">
                <Icon icon={Alert02Icon} size={16} />
              </span>
              <span className={cn(T.meta, "min-w-0 flex-1 truncate text-text-warning")}>
                {issuesWords(issues.length)} · {headOf(issues[0])}
              </span>
              <span className="inline-flex shrink-0 text-[color:var(--color-icon-secondary)]">
                <Icon icon={ArrowRight01Icon} size={16} />
              </span>
            </button>
          )}
          {verdict && <VerdictRow name={verdict.name} problems={verdict.problems} onOpen={verdict.open} />}
          {numbers.length > 0 && (
            <dl className={cn("grid gap-x-8", numbers.length > 2 ? "grid-cols-[auto_auto_minmax(0,1fr)]" : "grid-cols-2")}>
              {numbers.map((n) => (
                <div key={n.label} className="flex min-w-0 flex-col">
                  <dt className={cn(T.meta, "text-text-tertiary")}>{n.label}</dt>
                  <dd className={cn(T.meta, "truncate tabular-nums text-text-primary")}>{n.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {control && piece !== "pcb" && control}
          {picked ? (
            // S22: the part picked on the 3D Module, what it does, and Ask about it.
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-6">
                <div className="flex min-w-0 flex-1 flex-col">
                  <p className={cn(T.meta, "truncate text-text-primary")}>{pickedWords?.label}</p>
                  {pickedWhat && <p className={cn(T.meta, "truncate")}>{pickedWhat}</p>}
                </div>
                <Button hierarchy="secondary" size="sm" className={cn(HIT, "shrink-0")} onClick={() => onAsk({ part: tagOf(picked, productId, "3d") })}>
                  {`Ask about ${pickedWords?.short}`}
                </Button>
              </div>
              <p className={cn(T.meta, "text-text-tertiary")}>Tap empty space to let it go.</p>
            </div>
          ) : (
            (control || askPiece || pickable) && (
              <div className="flex min-h-[48px] items-center gap-4">
                {control && piece === "pcb" ? control : null}
                {pickable && <p className={cn(T.meta, "min-w-0 flex-1 text-text-tertiary")}>Tap a part to ask about it.</p>}
                {askPiece}
              </div>
            )
          )}
        </footer>
      )}
      {barsOn && <HomeIndicator />}

      <ActionSheet open={popup === "more"} onClose={() => setPopup(null)} title={nameOf(piece)} items={more} />
      <ActionSheet
        open={popup === "views"}
        onClose={() => setPopup(null)}
        title="View"
        items={VIEWS.map((v) => ({
          label: v.value === preset ? `${v.label} · In view` : v.label,
          icon: v.value === preset ? Tick02Icon : ThreeDViewIcon,
          onSelect: () => {
            setPreset(v.value);
            command("view");
          },
        }))}
      />
      <ActionSheet
        open={popup === "looks"}
        onClose={() => setPopup(null)}
        title="Materials"
        items={LOOKS.map((l) => ({
          label: l.value === look ? `${l.label} · In use` : l.label,
          icon: l.value === look ? Tick02Icon : PaintBoardIcon,
          onSelect: () => setLook(l.value),
        }))}
      />
      <ActionSheet
        open={popup === "sections"}
        onClose={() => setPopup(null)}
        title="Jump to section"
        items={[
          { label: "Whole sheet", icon: CenterFocusIcon, onSelect: () => zoom?.fit() },
          ...(sheet?.sections ?? []).map((s) => ({ label: s.label, icon: CenterFocusIcon, onSelect: () => zoom?.show(s.box) })),
        ]}
      />
      <ActionSheet
        open={popup === "products"}
        onClose={() => setPopup(null)}
        title="Products"
        items={r.products.map((p) => ({
          label: p.id === productId ? `${p.name} · In view` : p.name,
          icon: p.id === productId ? Tick02Icon : Exchange01Icon,
          onSelect: () => onProduct?.(p.id),
        }))}
      />
      <LayersSheet open={popup === "layers"} onClose={() => setPopup(null)} hidden={hidden} onChange={setHidden} />
      <EditOnComputerSheet open={popup === "computer"} onClose={() => setPopup(null)} chatId={chatId} />
      {piece === "pcb" && <DesignCheckSheet open={popup === "check"} onClose={() => setPopup(null)} check={check} reported={reported} />}
      {piece === "wiring" && <ElectricalCheckSheet open={popup === "check"} onClose={() => setPopup(null)} notes={sheet?.checkNotes ?? []} />}
      {(piece === "3d" || piece === "assembly") && (
        <AssemblyCheckSheet open={popup === "check"} onClose={() => setPopup(null)} rows={assemblyProblems} onIssue={onIssue} />
      )}
    </div>,
    document.body,
  );
}

// ── the pieces' stages ──────────────────────────────────────────────────────

/** The web's mark for a piece changed by hand in its editor (12, never an 11 px badge: S1). */
function EditedByHand() {
  return (
    <span title="Changed by hand in the editor on a computer." className={cn(T.meta, "inline-flex rounded-full bg-bg-subtle px-4")}>
      Edited by hand
    </span>
  );
}

/** Ready SVG markup (or an image's data URL) as a picture: no markup goes into the page itself. */
function SvgPicture({ svg, alt }: { svg: string; alt: string }) {
  const url = React.useMemo(() => svgUrl(svg), [svg]);
  return (
    // A drawing made here, as a data URL: next/image can't optimise it.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt={alt} draggable={false} className="block size-full select-none" />
  );
}

/** A plain state in the drawing's place: what would show here, and why it doesn't. */
function Plain({ title, body }: { title: string; body: string }) {
  return (
    <div role="status" className="flex size-full flex-col items-center justify-center gap-2 px-12 text-center">
      <p className={cn(T.body, "text-text-primary")}>{title}</p>
      <p className={T.meta}>{body}</p>
    </div>
  );
}

/** What a hand edit saved: the editor's SVG (Schematic, PCB) or the 3D Module as an image. */
function HandStage({
  picture,
  name,
  product,
  zoom,
  onTap,
  onSwipe,
}: {
  picture: string;
  name: string;
  product: string;
  zoom: React.Ref<ZoomHandle>;
  onTap?: () => void;
  onSwipe: (dir: 1 | -1) => void;
}) {
  const image = picture.startsWith("data:");
  const loaded = useImageSize(image ? picture : null);
  const size = image ? loaded : svgSizeOf(picture);
  const alt = `${name} of ${product}, as you edited it`;
  return (
    <ZoomView ref={zoom} width={size.w} height={size.h} label={alt} onTap={onTap} onSwipe={onSwipe}>
      <SvgPicture svg={picture} alt={alt} />
    </ZoomView>
  );
}

/** The Concept: the picture to pinch; while it draws, the dot field and its words; or why it didn't come out. */
function ConceptStage({
  r,
  productId,
  wp,
  zoom,
  onTap,
  onSwipe,
}: {
  r: Run;
  productId: string;
  wp: WsProduct | null;
  zoom: React.Ref<ZoomHandle>;
  onTap?: () => void;
  onSwipe: (dir: 1 | -1) => void;
}) {
  const words = React.useRef<HTMLDivElement>(null);
  const turn = React.useMemo(() => {
    const want = productId === "primary" ? undefined : productId;
    const turns = r.chat?.turns ?? [];
    for (let i = turns.length - 1; i >= 0; i -= 1) {
      const t = turns[i];
      if (t.role === "assistant" && (t.companionOf ?? undefined) === want) return t;
    }
    return null;
  }, [r.chat, productId]);
  const url = wp?.imageUrl ?? null;
  const now = useSecondClock(!url || wp?.conceptStatus === "pending");
  const size = useImageSize(url);
  if (wp?.conceptStatus === "failed") {
    const reason = turn?.role === "assistant" && turn.failReason ? DRAW_FAIL[turn.failReason] : DRAW_FAIL_ANY;
    return (
      <div className="relative flex size-full flex-col items-center justify-center gap-6 overflow-hidden px-12 text-center">
        <DotField around={words} rest />
        <div ref={words} role="status" className="relative flex flex-col items-center gap-2">
          <p className={cn(T.body, "text-text-primary")}>Couldn&apos;t draw the picture.</p>
          <p className={T.meta}>{reason}</p>
        </div>
        <Button hierarchy="secondary" size="sm" className={HIT} onClick={() => r.redraw(productId)}>
          Try again
        </Button>
      </div>
    );
  }
  if (!url || wp?.conceptStatus === "pending") {
    return (
      <div className="relative flex size-full items-center justify-center overflow-hidden px-12 text-center">
        <DotField around={words} />
        <div ref={words} role="status" className="relative flex flex-col items-center gap-2">
          <p className={cn(T.body, "text-text-primary")}>{drawingWordsOf(turn?.ts ?? now, now)}</p>
          <p className={T.meta}>It shows here as soon as it&apos;s drawn.</p>
        </div>
      </div>
    );
  }
  const alt = `Concept of ${wp?.name ?? "the product"}`;
  return (
    <ZoomView ref={zoom} width={size.w} height={size.h} label={alt} onTap={onTap} onSwipe={onSwipe}>
      {/* A build's picture (a URL from the image service, or kept here): next/image can't optimise it. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt={alt} draggable={false} className="block size-full select-none object-contain" />
    </ZoomView>
  );
}

/** A piece on its way, or one that didn't finish: the piece taking shape on its canvas as the web draws it, and its
 *  words under it. Stopped, it holds still; failed, it says why and offers Try again (no more credits). */
function Forming({ job, item, onRetry }: { job: BuildJob; item: BuildItem; onRetry: () => void }) {
  const stage = React.useRef<HTMLDivElement>(null);
  const words = React.useRef<HTMLDivElement>(null);
  const name = pieceLabelOf(item.kind);
  const failed = item.status === "failed";
  const busy = item.status === "building";
  const stopped = !failed && !!job.pausedAt;
  const state: FormingState = failed ? "failed" : stopped ? "stopped" : busy ? "building" : "waiting";
  const whole = failed && job.failure === "system";
  const pct = Math.round(item.progress);
  const title = failed
    ? whole
      ? "The build didn't finish."
      : `The ${name} didn't finish.`
    : stopped
      ? `The ${name} so far`
      : busy
        ? `Building the ${name}`
        : `The ${name} starts soon`;
  const body = failed
    ? whole
      ? job.creditsRefunded
        ? "It stopped on our side. Your credits are back."
        : "It stopped on our side. Your credits go back to you."
      : "The other pieces aren't affected. Trying it again uses no more credits."
    : stopped
      ? "Nothing more runs or is charged until you continue."
      : PIECE_DOING[item.kind];
  return (
    <div className="relative flex size-full flex-col items-center justify-center gap-8 overflow-hidden px-8 py-8">
      <PieceForming kind={item.kind} progress={item.progress} state={state} stage={stage} words={words} />
      <div
        ref={stage}
        className="relative aspect-[20/11] w-full max-w-[520px] shrink-0"
        {...(busy || stopped
          ? { role: "progressbar", "aria-label": title, "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": pct }
          : { "aria-hidden": true })}
      />
      <div ref={words} role="status" className="relative flex max-w-[400px] flex-col items-center gap-2 text-center">
        <p className={cn(T.body, "text-text-primary")}>
          {title}
          {busy && !stopped && <span className="tabular-nums text-text-tertiary"> · {pct} %</span>}
        </p>
        <p className={T.meta}>{body}</p>
      </div>
      {failed && (
        <Button hierarchy="secondary" size="sm" className={HIT} onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

function ExplodeSlider({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const id = React.useId();
  return (
    <div className="flex min-h-[44px] items-center gap-6">
      <span id={id} className={cn(T.meta, "shrink-0")}>
        Explode
      </span>
      <Slider value={value} onValueChange={onChange} min={0} max={100} step={5} valueLabel={(v) => `${v}%`} aria-labelledby={id} className="min-w-0 flex-1" />
    </div>
  );
}

/** The PCB's layers, on or off while you look (nothing is saved): the phone's Layers sheet, as the 3D model's. */
function LayersSheet({
  open,
  onClose,
  hidden,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  hidden: BoardLayer[];
  onChange: (next: BoardLayer[]) => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Layers" description="Show or hide each layer of the PCB while you look. Nothing is saved.">
      <ul className="flex flex-col rounded-xl border-[length:var(--border-width-1)] border-solid border-border-subtle">
        {VIEW_LAYERS.map((id, i) => {
          const shown = !hidden.includes(id);
          return (
            <li key={id} className={cn(i > 0 && "border-t-[length:var(--border-width-1)] border-solid border-border-subtle")}>
              <label className="flex min-h-[48px] cursor-pointer items-center gap-5 px-6">
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={shown}
                  onChange={() => onChange(shown ? [...hidden, id] : hidden.filter((h) => h !== id))}
                  aria-label={`Show ${layerName(id)}`}
                />
                <Checkbox checked={shown} decorative />
                <span className={cn(T.body, "flex-1 text-text-primary")}>{layerName(id)}</span>
              </label>
            </li>
          );
        })}
      </ul>
      {hidden.length > 0 && (
        <Button hierarchy="secondary" size="lg" className="w-full" onClick={() => onChange([])}>
          Show all
        </Button>
      )}
    </Sheet>
  );
}

/** Edit on a computer (M09): the only edit mention on the phone. The sheet's title, one line of what to do (Body 14),
 *  this run's web address, and Copy link as the sheet's one primary (round 3 audit L4: no EmptyState, whose 24-pt title
 *  and 80-pt disc outweighed the sheet's own title). Exported so the run screen's ⋯ › Edit on a computer is this one. */
export function EditOnComputerSheet({ open, onClose, chatId }: { open: boolean; onClose: () => void; chatId: string }) {
  const toast = useToast();
  // Shown only after a tap, so always in the browser, where the origin is known.
  const href = open && typeof window !== "undefined" ? `${window.location.origin}/ai/${encodeURIComponent(chatId)}` : "";
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(href);
      toast({ title: "Link copied. Open it on your computer." });
      onClose();
    } catch {
      toast({ title: "Couldn't copy. Select the address above and copy it.", lead: "error" });
    }
  };
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Edit on a computer"
      description="Open this run in IDEEZA on a computer and choose Edit manually to change the Schematic, PCB, 3D Module or Firmware by hand."
      actions={
        <Button hierarchy="primary" size="lg" className="w-full" iconLeading={<Icon icon={Copy01Icon} size={18} />} onClick={() => void copy()}>
          Copy link
        </Button>
      }
    >
      {href && (
        <div className="flex flex-col gap-2">
          <span className={T.meta}>This run on the web</span>
          <p className={cn(T.body, "select-all break-all rounded-md border-[length:var(--border-width-1)] border-solid border-border px-6 py-4 text-text-primary")}>{href}</p>
        </div>
      )}
    </Sheet>
  );
}

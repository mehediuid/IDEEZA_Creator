// IDEEZA PCB Software — editor state types.
// Mirrors the prototype's class `state` shape exactly.

import { defaultSchRulesConfig, type SchRulesConfig } from "./design-rules-data";
import type { PcbDrcConfig } from "./drc";
import { DEFAULT_MEASUREMENT_UNIT, type MeasurementUnit } from "./measurement-unit";

export type Mode = "schematic" | "pcb" | "2d" | "3d";
export type LeftMain = "project" | "library";
export type LeftSub = "page" | "net" | "component" | "object";
export type RightTab = "properties" | "filter" | "layer";
export type BottomTab = "logs" | "device" | "drc" | "find" | "prop";

// A single Find Result row (populated by the Ctrl+F Find & Replace "Find All").
export interface FindMatch {
  id: string;          // canvas object id (for select-on-click)
  objectId: string;    // display id, e.g. $1I10
  page: string;
  device: string;
  symbol: string;
  name: string;
  globalNet: string;
  pinName: string;
  kind: string;        // drives the object-type filter chips
}
export type MenuId =
  | "edit"
  | "view"
  | "place"
  | "design"
  | "layout"
  | "tools"
  | "export"
  | "import"
  | "setting"
  | "help";
import type { ImportedModel } from "./gltf-import";

export type GridType = "lines" | "dots" | "none";

export type ModalId =
  | "newProject"
  | "sutureVias"
  | "importImage"
  | "newPart"
  | "newModule"
  | "importGltf"
  | "deleteObjects"
  | "array"
  | "findReplace"
  | "tableProps"
  | "designRules"
  | "annotate"
  | "importDfx"
  | "importAltium"
  | "importKicad"
  | "exportAltium"
  | "exportKicad"
  | "exportEagle"
  | "export3dFile"
  | "export3dShell"
  | "textEdit"
  | "jlcpcb"
  | "genBlock"
  | "boolOp"
  | "distribute"
  | "convertConfirm"
  | "importChanges"
  // Phase 3 — PCB Tools menu modals
  | "layerManager"
  | "stackup"
  | "netClass"
  | "diffPair"
  | "equalLength"
  | "padPair"
  | "copper"
  | "tearDrop"
  | "removeUnusedPad"
  | "pcbDrc"
  // Phase 5 — IT-569 Reannotate
  | "reannotate"
  // Phase 6 — 2D File / Edit / Export menus
  | "exportDxf2D"
  | "exportPdf2D"
  // UIUX-67 — the schematic sheet's own export dialog (PDF · PNG · SVG)
  | "exportSheet"
  // UIUX-82 — Design files: pick which of schematic / board / 3D to write
  | "exportDesignFiles"
  | "exportGerber2D"
  | "exportPickPlace"
  | "exportBom"
  | "chamferFillet"
  | "editOutline"
  | "cutout"
  // Phase 7 — Route + Design extras
  | "autoRoute"
  | "routingWidth"
  // All-Popups spec — File / Place dialogs
  | "openProject"
  | "devicePicker"
  // 3D-view standalone Setting dialogs (Ideeza_PCB3D_Dialogs spec)
  | "set3dSysGeneral"
  | "set3dSysCommon"
  | "set3dSysLib"
  | "set3dPanelGeneral"
  | "set3dPanelTheme"
  | "set3dFont"
  | "set3dDrawing"
  | "set3dProperty"
  | null;

// Tools-menu manager overlays.
export type ManagerId = "device" | "footprint" | null;

// Left-panel library: which library + common-library sub-tab + all-library filter.
export type LibView = "common" | "all";
export type LibCommonTab = "schematic" | "pcb" | "panel";
export type LibFilter = "all" | "public" | "private" | "ai";
// Verification is its own dimension (PRD 2026-08-30): a part's origin and its
// review state are independent, so "Verified" left the tab row for this control.
export type LibVerif = "all" | "verified" | "unverified";
export type LibPrice = "all" | "free" | "premium";

/**
 * Grid presets for the board, in the document's unit. One list: the toolbar's
 * grid-size dropdown and View ▸ Grid Size both read it, so the two surfaces
 * can't offer different sizes (UIUX-57).
 */
export const GRID_PRESETS: string[] = ["0.001", "0.005", "0.01", "0.05", "0.1", "0.5", "1"];

export type SettingsPage =
  | "system"
  | "drawing"
  | "hotkey"
  | "property"
  | "save"
  | "font"
  | "footprint"
  | "panel"
  | "symbol"
  | "toptools";

export type DelObjName =
  | "Symbol"
  | "Wire and Bus"
  | "Text"
  | "Arc"
  | "Rectangle"
  | "Circle"
  | "Polyline"
  | "Image";

export interface Annot {
  existing: boolean;
  op: string;
  range: string;
  hierarchical: boolean;
  order: string;
  desRule: string;
  customStart: string;
}

// Object placed on the canvas via a toolbar tool. `kind` matches the toolbar
// tool key (resistor, capacitor, wire, text, track, pad, via, component, …).
// All PCB-specific fields are optional so the same shape works for both modes.
export interface CanvasObject {
  id: string;
  kind: string;
  x: number;
  y: number;
  endX?: number;
  endY?: number;
  text?: string;
  rotation?: number;
  color?: string;
  layer?: string;
  // ── PCB-specific ─────────────────────────────────────────────────────
  net?: string;                       // net name (tracks, pads, vias)
  width?: number;                     // track width / pad width / via diameter (mil)
  height?: number;                    // pad height (mil) — round = ignored
  drill?: number;                     // pad / via drill hole (mil), 0 = none
  padShape?: "round" | "rect" | "oval"; // pad geometry
  padType?: "smd" | "tht" | "test";   // pad mount type
  startLayer?: string;                // via start layer id
  endLayer?: string;                  // via end layer id
  // ── PCB component (footprint) ────────────────────────────────────────
  footprint?: string;                 // footprint library reference
  comment?: string;                   // value / part number / annotation
  side?: "top" | "bottom";            // which side of the board
  locked?: boolean;                   // movement lock
  // ── Generic property bag ─────────────────────────────────────────────
  // Holds every inspector field that has no dedicated typed column above
  // (Manufacturer, Pin Type, mask/thermal, font, etc.). Bound in the
  // inspector via `prop:<key>` and edited through actions.setObjectProp.
  props?: Record<string, unknown>;
  // Editing context: "schematic" objects render only in Schematic mode,
  // "pcb" only in PCB/2D. Undefined = shown in every mode (back-compat).
  scope?: "schematic" | "pcb";
  // Multi-sheet: which schematic sheet this object lives on (undefined = the
  // first sheet, for back-compat with pre-multi-sheet documents).
  sheetId?: string;
  // Cross-probe link: for a PCB footprint generated by Convert, the id of the
  // schematic symbol it came from (so Cross Probe can jump between them).
  sourceId?: string;
  // Real polygon geometry (rings, LOCAL coords relative to x,y) — produced by a
  // boolean Combine op. Ring[0] is the outer contour; extra rings are holes.
  points?: { x: number; y: number }[][];
}

// ERC severity — the 5-level scale from the EasyEDA-Pro ERC/DRC spec.
// ("ignore" rules are simply never emitted, so findings use the four visible
// levels.)
export type ErcSeverity = "note" | "warning" | "error" | "fatal";

// One Electrical Rule Check finding (computed live from schematic connectivity).
export interface ErcIssue {
  severity: ErcSeverity;
  title: string;
  detail: string;
  rule?: string; // rule id in the ERC catalog (nets.ts ERC_RULES)
  x?: number;
  y?: number;
  /** UIUX-81 — the objects the finding is about, so the canvas can ring them. */
  ids?: string[];
}

// PCB net — minimal model for Phase 2 (coloring + assignment).
export interface PcbNet {
  name: string;
  color: string;
  cls?: string; // net class reference
}

export const DEFAULT_PCB_NETS: PcbNet[] = [
  { name: "GND",  color: "#34d399", cls: "Power" },
  { name: "VCC",  color: "#f87171", cls: "Power" },
  { name: "+3V3", color: "#facc15", cls: "Power" },
  { name: "+5V",  color: "#fb923c", cls: "Power" },
];

// One layer in the PCB stack. Order in the array = physical stack order
// (top → bottom). Color drives the visible tint; transparency 0..100 (%)
// adds extra alpha on top of theme alpha; visible/locked are toggles.
export type PcbLayerType =
  | "signal"
  | "plane"
  | "silkscreen"
  | "paste"
  | "soldermask"
  | "drill"
  | "mechanical";

/** What a physical stack row is, which decides which fields it carries. */
export type StackRole = "mask" | "copper" | "dielectric";
export const STACK_MATERIALS: Record<StackRole, string[]> = {
  mask: ["Liquid photoimageable", "Dry film"],
  copper: ["Copper"],
  dielectric: ["FR-4", "FR-4 high-Tg", "Rogers 4350B", "Polyimide", "Aluminium core"],
};
/** Copper weights, in ounces — the thickness a fab actually plates. */
export const COPPER_WEIGHTS = ["0.5 oz", "1 oz", "2 oz", "3 oz"];
/** The role a stack row plays, inferred from its name when it isn't stored. */
export function stackRoleOf(name: string): StackRole {
  const n = name.toLowerCase();
  if (n.includes("mask")) return "mask";
  if (n.includes("dielectric") || n.includes("core") || n.includes("prepreg")) return "dielectric";
  return "copper";
}

export interface PcbLayer {
  id: string;
  name: string;
  color: string;
  type: PcbLayerType;
  visible: boolean;
  locked: boolean;
  transparency: number; // 0..100
}

/** Is a PCB layer drawn now: shown in the document, and not hidden for looking (`viewHiddenLayers`). */
export function layerShown(s: { viewHiddenLayers?: string[] }, l: { id: string; visible: boolean }): boolean {
  return l.visible && !(s.viewHiddenLayers ?? []).includes(l.id);
}

export const DEFAULT_PCB_LAYERS: PcbLayer[] = [
  // Colors reference design tokens (see tokens.css --color-pcb-*). Copper hue
  // is a locked identity: Top = red, Bottom = blue.
  { id: "top",        name: "Top Layer",        color: "var(--color-pcb-top-copper)",    type: "signal",     visible: true, locked: false, transparency: 0 },
  { id: "inner1",     name: "Inner1",           color: "var(--color-pcb-inner1)",        type: "signal",     visible: true, locked: false, transparency: 0 },
  { id: "inner2",     name: "Inner2",           color: "var(--color-pcb-inner2)",        type: "signal",     visible: true, locked: false, transparency: 0 },
  { id: "bottom",     name: "Bottom Layer",     color: "var(--color-pcb-bottom-copper)", type: "signal",     visible: true, locked: false, transparency: 0 },
  { id: "topSilk",    name: "Top Silkscreen",   color: "var(--color-pcb-silk-top)",      type: "silkscreen", visible: true, locked: false, transparency: 0 },
  { id: "bottomSilk", name: "Bottom Silkscreen",color: "var(--color-pcb-silk-bottom)",   type: "silkscreen", visible: true, locked: false, transparency: 0 },
  { id: "topPaste",   name: "Top Paste Mask",   color: "var(--color-pcb-paste-top)",     type: "paste",      visible: true, locked: false, transparency: 30 },
  { id: "bottomPaste",name: "Bottom Paste Mask",color: "var(--color-pcb-paste-bottom)",  type: "paste",      visible: true, locked: false, transparency: 30 },
  { id: "topMask",    name: "Top Solder Mask",  color: "var(--color-pcb-mask)",          type: "soldermask", visible: false, locked: false, transparency: 60 },
  { id: "bottomMask", name: "Bottom Solder Mask", color: "var(--color-pcb-mask)",        type: "soldermask", visible: false, locked: false, transparency: 60 },
  { id: "drill",      name: "Drill Layer",      color: "var(--color-pcb-drill)",         type: "drill",      visible: true, locked: false, transparency: 0 },
  { id: "outline",    name: "Board Outline",    color: "var(--color-pcb-outline)",       type: "mechanical", visible: true, locked: false, transparency: 0 },
];

// Tool keys that place a one-shot object on click (no draft).
export const PLACE_TOOLS: ReadonlyArray<string> = [
  "resistor",
  "capacitor",
  "diode",
  "inductor",
  "vcc5v",
  "agnd",
  "pgnd",
  "pin",
  "netLabel",
  "globalLabel",
  "hierLabel",
  "netFlag",
  "shortFlag",
  "netTie",
  "port",
  "noConnect",
  "text",
  "note",
  "field",
  "table",
  "pad",
  "via",
  "sutureVias",
  // PCB place tools (Phase 1) — placeholder glyphs from icons.tsx are reused.
  "polygon",
  "fillRegion",
  "slot",
  "component",
  "boardOutline",
  // Main Toolbar Comparison parity — every toolbar/menu tool must actually
  // place. Unknown kinds render the generic dot glyph until they get one.
  "net",
  "gnd",
  "junction",
  "image",
  "circle",
  "rectangle",
  "ellipse",
  "arc",
  "bezier",
  "mountingHole",
  "prohibitedRegion",
  "constraintRegion",
  // PDF §10 Place-menu inventory (panels pending doc capture)
  "testPoint",
  "shapedPad",
  "canvasOrigin",
  // Schematic objects with dedicated property panels — now placeable.
  "offPageConnector",
  "maskRegion",
  "componentMask",
  "diffPairFlag",
  "reuseBlock",
  "netBusLabel",
];

// Tool keys that need two clicks (start + end) — wire-like.
// ── Shaped areas (UIUX-86/87/92/97) ─────────────────────────────────────────
// Every area on the board — copper, fill, slot, keep-out, constraint, cutout —
// can be drawn as a rectangle, a circle or a polygon, the way the board outline
// already could. One vocabulary instead of six copies: the tool id carries the
// kind and the shape (`area:polygon:circle`), the drafting flow is the board
// outline's (drag for rect/circle, click-click-Enter for polygon), and the
// committed object stores `props.shape` + its geometry.
export type AreaShape = "rect" | "circle" | "polygon";
export const AREA_KINDS: ReadonlyArray<{ kind: string; label: string }> = [
  { kind: "polygon", label: "Copper Area" },
  { kind: "fillRegion", label: "Fill Area" },
  { kind: "slot", label: "Slot Region" },
  { kind: "prohibitedRegion", label: "Prohibited Region" },
  { kind: "constraintRegion", label: "Constraint Region" },
  { kind: "cutout", label: "Cutout" },
];
export const areaTool = (kind: string, shape: AreaShape) => `area:${kind}:${shape}`;
export function parseAreaTool(tool: string): { kind: string; shape: AreaShape } | null {
  const m = /^area:([A-Za-z]+):(rect|circle|polygon)$/.exec(tool);
  return m ? { kind: m[1], shape: m[2] as AreaShape } : null;
}
// UIUX-95 — Suture Vias is a shape you draw, not a blind whole-board action:
// Rectangle and Polygon enclose the area to stitch, Line draws the path a via
// fence follows. The drawn geometry lands in `state.sutureShape` and the
// stitching dialog opens on it.
export type SutureDrawShape = "rect" | "polygon" | "line";
export const sutureTool = (s: SutureDrawShape) => `suture:${s}`;
export function parseSutureTool(tool: string): SutureDrawShape | null {
  const m = /^suture:(rect|polygon|line)$/.exec(tool);
  return m ? (m[1] as SutureDrawShape) : null;
}

/** Tools drawn by dragging two points (rect/circle areas + the listed kinds). */
export const isDraftTool = (tool: string) => {
  const a = parseAreaTool(tool);
  if (a) return a.shape !== "polygon";
  if (parseSutureTool(tool)) return parseSutureTool(tool) === "rect";
  return DRAFT_TOOLS.includes(tool);
};
/** Tools drawn by clicking vertex after vertex (board outline + area polygons). */
export const isPolyTool = (tool: string) =>
  tool === "boardOutlinePoly" ||
  parseAreaTool(tool)?.shape === "polygon" ||
  parseSutureTool(tool) === "polygon" ||
  parseSutureTool(tool) === "line";

export const DRAFT_TOOLS: ReadonlyArray<string> = [
  // Board cutout — drag the two corners of the area to remove.
  "cutout",
  // #122 — board outline shapes: drag a rectangle, or drag a circle's radius.
  "boardOutlineRect",
  "boardOutlineCircle",
  "wire",
  "bus",
  "busEntry",
  "track",
  "dimension",
  "diffPair",
  "lengthTune",
  "polyline",
  "line",
];

// Right-panel "Selection Filter" — maps a placed-object `kind` to the
// boardSettings toggle key that governs whether it can be selected on the
// canvas. Shared by the click-select path (canvas-area.tsx) and the
// rubber-band path (store.tsx commitRubberBand) so both honour the same
// filter. Keys match the EasyEDA PCB(2D) "Selection Filter" panel (PDF §01b).
export const FILTER_KEY_FOR_KIND: Record<string, string> = {
  component: "fComponent", resistor: "fComponent", capacitor: "fComponent",
  inductor: "fComponent", diode: "fComponent", ic: "fComponent",
  pad: "fPad", via: "fVia", sutureVias: "fSutureHole",
  track: "fTrack", diffPair: "fTrack",
  text: "fText", image: "fImage", dimension: "fDimension",
  net: "fNet", netLabel: "fNet", netFlag: "fNet",
  boardOutline: "fOutline",
  // PDF §10 place-menu objects
  testPoint: "fTestPoint", shapedPad: "fPad",
};

// Filter keys whose default state is OFF (must be explicitly enabled via
// `bag[key] === true`); everything else defaults ON (`bag[key] !== false`).
export const DEFAULT_OFF_FILTERS = new Set<string>([
  "fNet", "fPadPair", "fDrcMarking", "fGroup", "fComponentSilk",
]);

// Right-click "Filter ▸" — restricts the selectable set to ONE category ("Only
// X"). Category id → predicate over object kind. "all"/"common" means no
// restriction. The active category is stashed in boardSettings under
// selFilterSchematic / selFilterPcb so both select paths honour it for free.
const SCHEM_SYMBOL_KINDS = new Set<string>([
  "resistor", "resistorBox", "capacitor", "inductor", "diode", "opamp",
  "currentSource", "ic", "component", "transistor", "vcc5v", "gnd", "agnd", "pgnd",
]);
// ── Schematic Selection Filter ──────────────────────────────────────────────
// The schematic's own category list, in its own vocabulary — the board filter
// (FILTER_KEY_FOR_KIND) speaks of pads and copper, which never appear on a
// sheet. Each row gates what the pointer can pick, and the panel counts come
// from the live objects. Categories the app has no object for (hierarchical
// sheet symbols / sheet entries) are deliberately absent rather than shipped as
// rows that can never match; "Agile modules" is IDEEZA's reusable block.
export const PANEL_LIMITS = {
  left: { min: 240, max: 520 },
  right: { min: 232, max: 560 },
  bottom: { min: 120, max: 620 },
} as const;

/**
 * Schematic Selection Filter. A row that bundles several entity types carries
 * `sub`, so the bundle can be opened and each type switched on its own
 * (UIUX-28) — you could hide "Power & ground" but never just the grounds. The
 * row's own checkbox still toggles the whole bundle.
 */
export const SCHEM_FILTER_ROWS: ReadonlyArray<{
  key: string;
  label: string;
  kinds: readonly string[];
  sub?: ReadonlyArray<{ key: string; label: string; kinds: readonly string[] }>;
}> = [
  { key: "fsPart", label: "Components", kinds: ["resistor", "resistorBox", "capacitor", "inductor", "diode", "crystal", "opamp", "currentSource", "ic", "component", "transistor"] },
  { key: "fsWire", label: "Wires", kinds: ["wire"] },
  { key: "fsBus", label: "Buses", kinds: ["bus", "busEntry"] },
  { key: "fsPower", label: "Power & ground", kinds: ["vcc5v", "power", "gnd", "agnd", "pgnd"], sub: [
    { key: "fsPowerSym", label: "Power symbol", kinds: ["vcc5v", "power"] },
    { key: "fsGroundSym", label: "Ground symbol", kinds: ["gnd", "agnd", "pgnd"] },
  ] },
  { key: "fsNetLabel", label: "Net labels", kinds: ["netLabel", "globalLabel", "hierLabel", "netBusLabel", "net"], sub: [
    { key: "fsLabelLocal", label: "Local label", kinds: ["netLabel", "net"] },
    { key: "fsLabelGlobal", label: "Global label", kinds: ["globalLabel"] },
    { key: "fsLabelHier", label: "Hierarchical label", kinds: ["hierLabel"] },
    { key: "fsLabelBus", label: "Bus label", kinds: ["netBusLabel"] },
  ] },
  { key: "fsPort", label: "Ports & flags", kinds: ["port", "offPageConnector", "netFlag", "shortFlag", "diffPairFlag"], sub: [
    { key: "fsPortSym", label: "Port", kinds: ["port"] },
    { key: "fsOffPage", label: "Off-sheet link", kinds: ["offPageConnector"] },
    { key: "fsNetFlag", label: "Net flag", kinds: ["netFlag", "shortFlag"] },
    { key: "fsDiffFlag", label: "Diff-pair tag", kinds: ["diffPairFlag"] },
  ] },
  { key: "fsPin", label: "Pins", kinds: ["pin", "netTie"] },
  // No Connect lives here and only here — it used to sit in this row *and* in
  // Ports & flags, so one flag answered to two switches (UIUX-28).
  { key: "fsJunction", label: "Junctions & no-connect", kinds: ["junction", "noConnect"], sub: [
    { key: "fsJunctionDot", label: "Junction", kinds: ["junction"] },
    { key: "fsNoConnect", label: "No Connect", kinds: ["noConnect"] },
  ] },
  { key: "fsAgile", label: "Agile modules", kinds: ["reuseBlock"] },
  { key: "fsText", label: "Text, tables & images", kinds: ["text", "note", "field", "table", "image"], sub: [
    { key: "fsTextObj", label: "Text & note", kinds: ["text", "note", "field"] },
    { key: "fsTable", label: "Table", kinds: ["table"] },
    { key: "fsImage", label: "Image", kinds: ["image"] },
  ] },
  { key: "fsDrawing", label: "Drawing objects", kinds: ["rectangle", "circle", "ellipse", "arc", "bezier", "line", "polyline", "polygon", "maskRegion", "componentMask"], sub: [
    { key: "fsDrawLine", label: "Line & polyline", kinds: ["line", "polyline"] },
    { key: "fsDrawRect", label: "Rectangle", kinds: ["rectangle"] },
    { key: "fsDrawCircle", label: "Circle & ellipse", kinds: ["circle", "ellipse"] },
    { key: "fsDrawArc", label: "Arc & bezier", kinds: ["arc", "bezier"] },
    { key: "fsDrawPoly", label: "Polygon", kinds: ["polygon"] },
    { key: "fsDrawMask", label: "Keep-out & part mask", kinds: ["maskRegion", "componentMask"] },
  ] },
];

/** Every filter row that can be opened, by row key. */
export const SCHEM_FILTER_SUB: Record<string, ReadonlyArray<{ key: string; label: string; kinds: readonly string[] }>> =
  Object.fromEntries(SCHEM_FILTER_ROWS.filter((r) => r.sub).map((r) => [r.key, r.sub!]));

// Object families for the navigator tree — the vocabulary the Objects tab groups
// by. Finer than SCHEM_FILTER_ROWS on purpose: a filter is a control surface
// (fewer rows = fewer decisions), a tree is a list you scan, so "Net flag" and
// "Net label" earn separate branches there while the filter keeps them together.
export const OBJECT_FAMILIES: ReadonlyArray<{ label: string; kinds: readonly string[] }> = [
  { label: "Component", kinds: ["resistor", "resistorBox", "capacitor", "inductor", "diode", "crystal", "opamp", "currentSource", "ic", "component", "transistor"] },
  { label: "Wire", kinds: ["wire"] },
  { label: "Bus", kinds: ["bus", "busEntry"] },
  { label: "Net label", kinds: ["netLabel", "globalLabel", "hierLabel", "netBusLabel", "net"] },
  // Supplies are their own families (UIUX-69): they used to hide inside "Net
  // flag", so a sheet full of power and ground symbols showed none of them.
  { label: "Power symbol", kinds: ["vcc5v", "power"] },
  { label: "Ground symbol", kinds: ["gnd", "agnd", "pgnd"] },
  { label: "Net flag", kinds: ["netFlag", "shortFlag", "diffPairFlag"] },
  { label: "Port", kinds: ["port", "offPageConnector"] },
  { label: "Pin", kinds: ["pin", "netTie"] },
  { label: "Junction", kinds: ["junction"] },
  { label: "No Connect", kinds: ["noConnect"] },
  { label: "Agile module", kinds: ["reuseBlock"] },
  { label: "Text & table", kinds: ["text", "note", "field", "table"] },
  { label: "Drawing", kinds: ["rectangle", "circle", "ellipse", "arc", "bezier", "line", "polyline", "image", "maskRegion", "componentMask"] },
  // A dimension is a measurement, not a drawn shape — it was counted as
  // "Drawing", so a board full of them showed none by name (UIUX-35).
  { label: "Dimension", kinds: ["dimension"] },
  // board side
  { label: "Track", kinds: ["track", "diffPair", "ratsnest"] },
  { label: "Pad & via", kinds: ["pad", "via", "sutureVias", "testPoint", "shapedPad", "mountingHole"] },
  // Each area kind is its own row (UIUX-35). They were one "Copper" bucket, so
  // a prohibited area and a poured plane were the same line in the tree. The
  // list is derived from AREA_KINDS, the same source the menus and the drawing
  // tools read, so the tree can't fall behind when an area kind is added.
  ...AREA_KINDS.map((a) => ({ label: a.label, kinds: [a.kind] as readonly string[] })),
  { label: "Outline", kinds: ["boardOutline"] },
  { label: "Footprint", kinds: ["fp0805", "fpSOD123", "fpSOT23", "fpSOIC8", "fpLand"] },
];
export const familyOf = (kind: string): string =>
  OBJECT_FAMILIES.find((f) => f.kinds.includes(kind))?.label ?? "Other";

// Designator prefix → the group name the Parts tree shows.
export const PART_PREFIX_GROUPS: Record<string, string> = {
  R: "Resistors", C: "Capacitors", L: "Inductors", D: "Diodes", U: "ICs",
  Q: "Transistors", Y: "Crystals", J: "Connectors", SW: "Switches", TP: "Test points",
  F: "Fuses", K: "Relays", M: "Modules", T: "Transformers",
};

/** Kinds that carry a designator, with their prefix letter. Shared by the
 *  auto-designator (placement) and the Annotate dialog, so the two can't
 *  disagree about which kinds get numbered. */
export const ANNOT_PREFIX: Record<string, string> = {
  resistor: "R",
  // The schematic's box-style resistor — it was missing from the dialog's own
  // copy of this map, so annotation silently skipped every one of them.
  resistorBox: "R",
  transistor: "Q",
  opamp: "U",
  capacitor: "C",
  inductor: "L",
  diode: "D",
  connector: "J",
  ic: "U",
  component: "U",
  crystal: "Y",
};

/** The next free designator for `kind` (R1, R2, C1 …), counted per prefix over
 *  the whole schematic so two sheets can't both hold an R1. Returns undefined
 *  for kinds that don't take a designator. */
export function nextDesignator(objects: CanvasObject[], kind: string): string | undefined {
  const prefix = ANNOT_PREFIX[kind];
  if (!prefix) return undefined;
  const re = new RegExp(`^${prefix}(\\d+)$`);
  let max = 0;
  for (const o of objects) {
    if (o.scope === "pcb") continue;
    const m = re.exec((o.text ?? "").trim());
    if (m) max = Math.max(max, Number(m[1]) || 0);
  }
  return `${prefix}${max + 1}`;
}

export const SCHEM_FILTER_KEY_FOR_KIND: Record<string, string> = Object.fromEntries(
  SCHEM_FILTER_ROWS.flatMap((r) => r.kinds.map((k) => [k, r.key])),
);
/** A kind's own switch, where its row was opened into per-entity rows. */
export const SCHEM_FILTER_SUBKEY_FOR_KIND: Record<string, string> = Object.fromEntries(
  SCHEM_FILTER_ROWS.flatMap((r) => (r.sub ?? []).flatMap((s) => s.kinds.map((k) => [k, s.key]))),
);

export const SEL_FILTER_KINDS: Record<string, (kind: string) => boolean> = {
  // schematic
  pin: (k) => k === "pin",
  symbol: (k) => SCHEM_SYMBOL_KINDS.has(k),
  wirebus: (k) => k === "wire" || k === "bus",
  pinpair: (k) => k === "netTie" || k === "pin",
  net: (k) => k === "net" || k === "netLabel" || k === "netFlag" || k === "globalLabel" || k === "hierLabel" || k === "netBusLabel",
  // pcb
  track: (k) => k === "track" || k === "diffPair",
  padvia: (k) => k === "pad" || k === "via" || k === "sutureVias",
  copper: (k) => k === "polygon" || k === "fillRegion",
};

// `mode` gates the PCB Selection Filter (a PCB-only key filter). On top of that,
// the right-click "Only X" category filter applies in BOTH modes: if a category
// is active and this kind isn't in it, the object is unselectable.
export function isSelectable(kind: string, bag: Record<string, unknown>, mode?: string): boolean {
  const cat = (mode === "schematic" ? bag.selFilterSchematic : bag.selFilterPcb) as string | undefined;
  if (cat && cat !== "all") {
    const test = SEL_FILTER_KINDS[cat];
    if (test && !test(kind)) return false;      // "Only X" active and kind is not X
  }
  if (mode === "schematic") {
    // Schematic has its own key filter (SCHEM_FILTER_ROWS); unmapped kinds stay
    // selectable, and every category defaults ON. A kind must pass both its row
    // and — where the row was opened into per-entity switches — its own.
    const sk = SCHEM_FILTER_KEY_FOR_KIND[kind];
    if (sk && bag[sk] === false) return false;
    const sub = SCHEM_FILTER_SUBKEY_FOR_KIND[kind];
    return !sub || bag[sub] !== false;
  }
  const key = FILTER_KEY_FOR_KIND[kind];
  if (!key) return true;                        // unmapped kinds always selectable
  const on = DEFAULT_OFF_FILTERS.has(key) ? bag[key] === true : bag[key] !== false;
  return on;
}

export interface PcbState {
  mode: Mode;
  /** Where the Schematic→PCB confirm dialog should land on Confirm. Session-only:
   *  it exists only while that dialog is open. */
  pendingMode?: Mode;
  leftMain: LeftMain;
  leftSub: LeftSub;
  netSub: "net" | "component";
  compSub: "designator" | "name" | "device" | "footprint";
  // Which per-component floating text sub-object is selected on the canvas
  // ("none" = the component body itself). Drives the Designator inspector.
  selSub: "none" | "designator" | "name";
  rightTab: RightTab;
  openMenu: MenuId | null;
  ctx: boolean | null;
  ctxX: string;
  ctxY: string;
  settingsOpen: boolean;
  // 3D-view controls (session-only) — driven by the 3D top toolbar cluster and
  // consumed by the three.js viewer (camera preset/fit, projection, explode).
  pcb3d: {
    projection: "perspective" | "orthographic";
    explode: boolean;
    preset: "iso" | "top" | "bottom" | "front" | "back" | "left" | "right";
    fitNonce: number;
    presetNonce: number;
    /** The camera's distance from the board against the fitted view's (1 = fitted), as the viewer last stood: the
     *  view bar's zoom percentage in 3D. */
    zoom: number;
    /** A zoom step asked of the viewer (− or + in the view bar): the factor, and a nonce so a repeat step runs again. */
    zoomStep: number;
    zoomNonce: number;
  };
  settingsPage: SettingsPage;
  notif: number;
  tool: string;
  bottomTab: BottomTab;
  findResults: FindMatch[];
  bottomOpen: boolean;
  modal: ModalId;
  delObj: Record<DelObjName, boolean>;
  arr: { row: string; col: string; rowSp: string; colSp: string };
  tbl: { row: string; col: string };
  annot: Annot;
  frScope: "page" | "object";
  frRegex: boolean;
  frMatch: boolean;
  frExt: boolean;
  floatPos: { x: number; y: number };
  /** Name stamped on the next placed object, overriding the per-kind default
   *  (Insert ▸ Power & Ground places one supply kind under several names). */
  placeText: string | null;
  /** Tab the part library opens on (Parts · Agile Module). */
  pickerTab: string | null;
  /** Draw ERC/DRC findings on the canvas (the DRC tab owns the toggle). */
  drcMarkers: boolean;
  /** Index of the finding the user picked, highlighted in both places. */
  focusedIssue: number | null;
  /** Cross Probe — the object just jumped to, pulsed briefly so the eye finds
   *  it in the other view. `nonce` restarts the pulse on a repeat probe. */
  probe: { id: string; nonce: number; at?: { x: number; y: number } } | null;
  /** A design-check finding picked on the drawing (the AI workspace's Design check panel): the copper it picked, and the
   *  place it is about framed the way a picked part is (a dashed line in the selection colour). Drawn while that pick
   *  holds; any other pick, a click on nothing or Esc ends it. Never saved. */
  findingMark: {
    ids: string[];
    box: { minX: number; minY: number; maxX: number; maxY: number };
    frame: boolean;
    /** What it is about: the bar under the drawing names it as it names a picked part. */
    about?: FindingAbout;
  } | null;
  /** Save feedback. The document auto-saves (debounced) to this browser; the
   *  chip in the toolbar reads these, so "saved" is never a guess. */
  /** Draggable panel sizes (px). One source: the panels use them, and the canvas
   *  and toolbar derive their insets from them, so nothing goes out of step. */
  panelSizes: { left: number; right: number; bottom: number };
  /** Projects created in the manual flow, newest first — feeds the
   *  Project ▸ Open Project submenu. Session-only, read from
   *  `ideeza:manual:projects` on mount. */
  /** #140 — dim everything that isn't on the active layer. */
  focusActiveLayer: boolean;
  /** #122 — click-click polygon draft: the vertices placed so far. */
  // `pourOnClose` is the Polygon Pour flow: fill the copper area the moment
  // its ring closes, instead of leaving an empty outline behind (UIUX-87).
  /** UIUX-89 — how the board is drawn: solid, or every filled thing reduced
   *  to its outline. Independent of the 2D/3D view mode — it applies to both. */
  renderStyle: "normal" | "outline";
  draftPoly: { tool: string; points: { x: number; y: number }[]; pourOnClose?: boolean } | null;
  /** UIUX-95 — the rectangle, polygon or path just drawn for Suture Vias. The
   *  stitching dialog plans against this, so "where" is what you drew. */
  sutureShape: { shape: SutureDrawShape; points: { x: number; y: number }[] } | null;
  /** Polygon Pour armed — the next closed copper ring pours itself. */
  pourOnClose: boolean;
  /** #110 — Ratsnest (airwire) visibility, driven from the top toolbar. */
  showRatsnest: boolean;
  recentProjects: { id: string; slug: string; name: string; updatedAt: number }[];
  /** Which of them is open — lets the title block name the project (UIUX-68). */
  activeProjectId: string | null;
  saveState: "saved" | "saving" | "dirty" | "failed";
  lastSavedAt: number | null;
  /** Imported glTF/GLB models shown in the 3D view (session-only — the parsed
   *  geometry lives in the gltf-import registry, never in the saved doc). */
  importedModels: ImportedModel[];
  viewTog: Record<string, boolean>;
  expanded: Record<string, boolean>;
  selectedTree?: string;
  // canvas object selection / editing (double-click + connection-line editing)
  selected: "none" | "comp" | "wire" | "pin";
  editingText: boolean;
  editText: string;
  netColor: string;
  colorPickerOpen: boolean;
  textStyle: { b: boolean; i: boolean; u: boolean };
  wireLineStyle: string;
  wireLineWidth: string;
  // Tools-menu manager overlays (Device Manager / Footprint Manager)
  manager: ManagerId;
  // Left-panel library browser
  libView: LibView;
  libCommonTab: LibCommonTab;
  libFilter: LibFilter;
  libVerif: LibVerif;
  libPrice: LibPrice;
  /** All-Library category picked in the sidebar tree (family, optional package). */
  libCat: { family: string; pkg: string | null } | null;
  libSelected: string | null;
  libCtx: { x: string; y: string } | null;
  // Right-panel Filter tab interactions
  filterExpanded: boolean;
  filterDropdownOpen: boolean;
  // Layer tab visibility / lock toggles
  layerVis: Record<string, boolean>;
  layerLock: Record<string, boolean>;
  // Canvas viewport (Zoom In/Out, Fit, mouse wheel)
  zoom: number;
  pan: { x: number; y: number };
  // PCB "Flip Board" — mirror the view to inspect the bottom of the board.
  boardFlipped: boolean;
  // Net highlight (right-click "Highlight Net" / "Unhighlight All"): objects
  // whose `net` matches glow; null = nothing highlighted.
  highlightedNet: string | null;
  // Object ids on the highlighted net (computed from live connectivity, since
  // schematic objects don't carry a stored `net`).
  highlightedMembers: string[];
  // Electrical Rule Check results (schematic); shown in the bottom DRC/ERC tab.
  ercResults: ErcIssue[];
  // Design Rule Check results (PCB); shown in the bottom DRC tab.
  pcbDrcResults: ErcIssue[];
  // Design Rules config (per-rule enable+severity, pin-conflict matrix, master
  // toggle) — edited in the Design Rules dialog, read by the ERC engine.
  designRules: SchRulesConfig;
  // Tuned PCB DRC config from the PCB Design Rules dialog; null = engine defaults.
  pcbDrcConfig: PcbDrcConfig | null;
  // Multi-sheet schematic — the sheet list + which one is showing. Schematic
  // objects filter by activeSheetId; PCB is a single board (unaffected).
  schematicSheets: { id: string; name: string }[];
  activeSheetId: string;
  // Grab-move (right-click Move): the selected objects follow the cursor until
  // the next click; null = not moving.
  moveMode: { ids: string[] } | null;
  /**
   * Move was invoked with nothing selected, so the next canvas click picks what
   * to move (UIUX-94). Session-only; Esc clears it.
   */
  movePick: boolean;
  // Toolbar — grid, unit, visibility
  gridSize: string;
  unit: string;
  /** Canvas grid rendering: ruled lines, dots, or off. Single source of
   *  truth — "none" is how the grid is hidden. */
  gridType: GridType;
  // Selected canvas object transform (U12 in CanvasObjects)
  compRot: number;
  compFlipV: boolean;
  compFlipH: boolean;
  compZ: "front" | "back";
  // Placed objects on the canvas (from clicking with a tool active)
  objects: CanvasObject[];
  selectedIds: string[];
  clipboardObjects: CanvasObject[];
  draftWire: { startX: number; startY: number; kind: string } | null;
  rubberBand: { x1: number; y1: number; x2: number; y2: number } | null;
  // Freeform lasso selection path (canvas coords) while the Lasso tool drags.
  lasso: { x: number; y: number }[] | null;
  // PCB layer stack — Phase 1 foundation
  pcbLayers: PcbLayer[];
  /** Layers hidden for looking only (IDEEZA AI's PCB tab, its Layers menu): never part of the document, so the board,
   *  its 3D view and Edit manually still show every layer as saved. */
  viewHiddenLayers: string[];
  activePcbLayer: string;
  pcbBoard: { width: number; height: number };
  // PCB nets (Phase 2) — coloring + class assignment
  pcbNets: PcbNet[];
  // Default values for newly placed PCB objects (Phase 2)
  pcbDefaults: {
    trackWidth: number;
    viaSize: number;
    viaDrill: number;
    padWidth: number;
    padHeight: number;
    padDrill: number;
    padShape: "round" | "rect" | "oval";
  };
  // 2D editor — board fabrication properties (drive the 2D canvas board render)
  twoD: {
    material: string;
    side: string;
    silkTech: string;
    bgColor: string;
    boardColor: string;
    padColor: string;
    silkscreen: string;
  };
  // 3D editor — board properties + layer stacking (drive the 3D canvas render)
  threeD: {
    material: string;
    silkTech: string;
    bgColor: string;
    boardColor: string;
    padColor: string;
    pcbHeightFromTop: string;
    boardThickness: string;
    layerExpose: string;
    /** UIUX-84 — the board's physical stack: what each layer is made of, how
     *  thick it is, and (for the dielectrics) its Dk. One list — the 3D view
     *  reads the thicknesses from it, the stackup editor edits the rest, so
     *  the two can't disagree. `material`/`dk`/`copper` are optional so a
     *  board saved before this still loads. */
    layers: Array<{ name: string; thickness: string; role?: StackRole; material?: string; dk?: string; copper?: string }>;
  };
  // Right panel — Schematic Properties (default-no-selection view)
  schemBasic: { name: string; template: string };
  schemBorder: {
    show: boolean;
    showTitleBlock: boolean;
    drawing: string;
    size: string;
    orientation: string;
    drawingHeight: string;
    drawingHeightAlt: string;
    regionStart: string;
    zoneRefOn: boolean;
    xRegion: string;
    yRegion: string;
    color: string;
  };
  schemTitleShow: boolean;
  schemTitleFields: Array<{ key: string; label: string; on: boolean; valueOn: boolean; value: string }>;
  schemSectionOpen: { basic: boolean; border: boolean; title: boolean };
  // Settings — Phase B
  hotkeys: Hotkey[];
  drawings: Drawing[];
  fonts: { common: string[]; selected: string };
  saveSettings: { interval: number; backups: number; location: string; compress: boolean; onExit: boolean };
  // System Settings (Phase C)
  systemSettings: SystemSettingsState;
  // Property Settings (Phase C)
  propertySettings: { rows: PropertyRow[]; selectedId: string | null };
  // Phase D — deep settings pages
  schemSymbolSettings: SchemSymbolSettings;
  pcbFootprintSettings: PcbFootprintSettings;
  panelLibSettings: PanelLibSettings;
  // Phase E — Top toolbar customization
  toolbarCustomization: ToolbarCustomization;
  // The editor's settings record (`ideeza:pcb:appSettings`, lib/pcb/app-settings.ts):
  // the slices above, the one Measurement Unit default, and the 3D Setting
  // dialogs' own values. Global, not per product. `appSettingsLoaded` turns
  // true once the record is read, so nothing is written over it before then.
  measurementUnit: MeasurementUnit;
  dialogSettings: Record<string, PcbDialogValue>;
  appSettingsLoaded: boolean;
  // Phase 3 — PCB Tools manager modals
  pcbNetClasses: NetClass[];
  pcbDiffPairs: DiffPair[];
  pcbEqualLength: EqualLengthGroup[];
  pcbPadPairs: PadPairGroup[];
  pcbCoppers: Copper[];
  pcbTearDrop: TearDropSettings;
  pcbDrcRules: DrcRule[];
  removeUnusedPadOpts: { topLayer: boolean; bottomLayer: boolean; innerLayer: boolean; keepConnected: boolean };
  // Phase 5 — toolbar toast
  toast: string | null;
  // Phase 6 — 2D snap + chamfer/fillet
  snapEnabled: boolean;
  cornerOp: { mode: "chamfer" | "fillet"; radius: number };
  // Phase 7 — Route options
  /** Route ▸ Routing Mode — what a drafted track does about copper in the way. */
  routingMode: "ignore" | "walkaround" | "push";
  /** Route ▸ Routing Corner — the shape of a corner (any angle · 45° · 90°). */
  routingCorner: import("./route-path").CornerStyle;
  routingWidth: number;
  // Task 4 — board-wide settings bag (2D Canvas Document / Common Setting / Selection Filter fields)
  boardSettings: Record<string, unknown>;
}

// Hotkey row — `id` is a stable sort handle, `key` is the displayed combo.
export interface Hotkey {
  id: number;
  function: string;
  key: string;
  comment?: string;
}

/** A 3D Setting dialog field's stored value (select/text, toggle, pills). */
export type PcbDialogValue = string | boolean | string[];

// Drawing template (referenced from "Drawing Setting" page).
export interface Drawing {
  id: string;
  name: string;
  selected: boolean;
}

export const DEFAULT_HOTKEYS: Hotkey[] = [
  { id: 1,  function: "Save",                 key: "Ctrl+S" },
  { id: 2,  function: "Open Project",          key: "Ctrl+O" },
  { id: 3,  function: "New File",              key: "Ctrl+N" },
  { id: 4,  function: "Undo",                  key: "Ctrl+Z" },
  { id: 5,  function: "Redo",                  key: "Ctrl+Y" },
  { id: 6,  function: "Cut",                   key: "Ctrl+X" },
  { id: 7,  function: "Copy",                  key: "Ctrl+C" },
  { id: 8,  function: "Paste",                 key: "Ctrl+V" },
  { id: 9,  function: "Delete",                key: "Del" },
  { id: 10, function: "Select All",            key: "Ctrl+A" },
  { id: 11, function: "Find / Replace",        key: "Ctrl+F" },
  { id: 12, function: "Zoom In",               key: "Ctrl++" },
  { id: 13, function: "Zoom Out",              key: "Ctrl+-" },
  { id: 14, function: "Fit to Window",         key: "Ctrl+0" },
  { id: 15, function: "Rotate Right",          key: "R" },
  { id: 16, function: "Rotate Left",           key: "Shift+R" },
  { id: 17, function: "Flip Vertical",         key: "F" },
  { id: 18, function: "Flip Horizontal",       key: "Shift+F" },
  { id: 19, function: "Pan (Hand tool)",       key: "H" },
  { id: 20, function: "Select Tool",           key: "V" },
  { id: 21, function: "Place Wire",            key: "W" },
  { id: 22, function: "Place Bus",             key: "B" },
  { id: 23, function: "Place Resistor",        key: "R" },
  { id: 24, function: "Place Capacitor",       key: "C" },
  { id: 25, function: "Place Inductor",        key: "L" },
  { id: 26, function: "Place Diode",           key: "D" },
  { id: 27, function: "Place Net Label",       key: "N" },
  { id: 28, function: "Place Track (PCB)",     key: "T" },
  { id: 29, function: "Place Via",             key: "Shift+V" },
  { id: 30, function: "Place Pad",             key: "P" },
  { id: 31, function: "Toggle Grid",           key: "G" },
  { id: 32, function: "Toggle Bottom Panel",   key: "Ctrl+`" },
  { id: 33, function: "Open Settings",         key: "Ctrl+," },
  { id: 34, function: "Convert Schematic → PCB", key: "Ctrl+Shift+P" },
];

export const DEFAULT_DRAWINGS: Drawing[] = [
  { id: "schematic", name: "Schematic Drawing",  selected: true  },
  { id: "pcb",       name: "PCB Drawing",        selected: true  },
  { id: "mech",      name: "Mechanical Drawing", selected: false },
  { id: "border",    name: "Border Drawing",     selected: true  },
  { id: "title",     name: "Title Block",        selected: true  },
];

export const DEFAULT_FONTS: string[] = [
  "Inter",
  "Roboto",
  "SF Pro Display",
  "Helvetica Neue",
  "Arial",
  "Segoe UI",
  "Source Code Pro",
  "JetBrains Mono",
  "Times New Roman",
  "Georgia",
];

// ── System Settings (Phase C) ────────────────────────────────────────────────
export type SystemSubPage = "general" | "category" | "libDevice" | "libPanel";

export interface SystemSettingsState {
  subPage: SystemSubPage;
  // General — System Document Management
  docMode: "easy" | "professional";
  showWelcomeScreen: boolean;
  enableExtension: boolean;
  // General — Project
  openProjectsInNewWindow: boolean;
  duplicateOnOpen: boolean;
  rememberLastOpen: boolean;
  // General — Make Page Duplication
  copyTabSwitch: boolean;
  copyComponentColor: boolean;
  resetCanvasZoom: boolean;
  // General — Place
  showMouseButton: boolean;
  rightClickAsAlt: boolean;
  alignSnap: boolean;
  // General — Coordinate
  showCoordinateRuler: boolean;
  yAxisUpward: boolean;
  // General — Object Move
  moveDeviceForce: boolean;
  showMoveGhost: boolean;
  showGuideLines: boolean;
  alignWhileMoving: boolean;
  // General — Pasting Update Module
  promptOnPaste: boolean;
  syncOnPaste: boolean;
  // General — Canvas & Interaction
  canvasZoomType: string;
  autoPanning: string;
  sidePanelAutoHide: string;
  // Category — checkbox list of category groups (drives left panel filter)
  categories: Array<{ id: string; label: string; on: boolean }>;
  // Common Library — Device
  libDeviceShow: boolean;
  libDeviceAutoLoad: boolean;
  libDeviceSource: string;
  // Common Library — Panel Lib
  libPanelShow: boolean;
  libPanelAutoLoad: boolean;
  libPanelFormat: string;
}

export const DEFAULT_SYSTEM_SETTINGS: SystemSettingsState = {
  subPage: "general",
  docMode: "easy",
  showWelcomeScreen: false,
  enableExtension: true,
  openProjectsInNewWindow: true,
  duplicateOnOpen: false,
  rememberLastOpen: true,
  copyTabSwitch: true,
  copyComponentColor: false,
  resetCanvasZoom: true,
  showMouseButton: true,
  rightClickAsAlt: false,
  alignSnap: true,
  showCoordinateRuler: true,
  yAxisUpward: false,
  moveDeviceForce: false,
  showMoveGhost: true,
  showGuideLines: true,
  alignWhileMoving: true,
  promptOnPaste: true,
  syncOnPaste: false,
  canvasZoomType: "Scroll",
  autoPanning: "Uniform",
  sidePanelAutoHide: "Right",
  categories: [
    { id: "resistor",  label: "Resistors",  on: true },
    { id: "capacitor", label: "Capacitors", on: true },
    { id: "diode",     label: "Diodes",     on: true },
    { id: "inductor",  label: "Inductors",  on: true },
    { id: "ic",        label: "ICs",        on: true },
    { id: "connector", label: "Connectors", on: true },
    { id: "switch",    label: "Switches",   on: false },
    { id: "led",       label: "LEDs",       on: true },
    { id: "crystal",   label: "Crystals",   on: false },
    { id: "transformer", label: "Transformers", on: false },
  ],
  libDeviceShow: true,
  libDeviceAutoLoad: true,
  libDeviceSource: "Cloud + Local",
  libPanelShow: true,
  libPanelAutoLoad: false,
  libPanelFormat: "IDEEZA Panel",
};

// ── Property Settings (Phase C) ──────────────────────────────────────────────
export interface PropertyRow {
  id: string;
  property: string;
  object: string;          // e.g. "Schematic Default" / "PCB Default"
  displayInCanvas: string; // e.g. "Show" / "Hide" / "Auto"
}

export const DEFAULT_PROPERTY_ROWS: PropertyRow[] = [
  { id: "p_1", property: "Name",        object: "Schematic Default", displayInCanvas: "Show" },
  { id: "p_2", property: "Designator",  object: "Schematic Default", displayInCanvas: "Show" },
  { id: "p_3", property: "Comment",     object: "Schematic Default", displayInCanvas: "Hide" },
  { id: "p_4", property: "Footprint",   object: "PCB Default",       displayInCanvas: "Show" },
  { id: "p_5", property: "Value",       object: "PCB Default",       displayInCanvas: "Show" },
  { id: "p_6", property: "Net",         object: "PCB Default",       displayInCanvas: "Auto" },
];

// ── Schematic / Symbol Settings (Phase D) ────────────────────────────────────
export type SchemSymbolSubPage = "general" | "theme";
export interface ThemeColor { id: string; label: string; color: string }

export interface SchemSymbolSettings {
  subPage: SchemSymbolSubPage;
  general: {
    designatorSize: string;
    pinNumberSize: string;
    autoIncrement: boolean;
    showInvisiblePins: boolean;
    snapToGrid: boolean;
    showPinNames: boolean;
    showGuideLines: boolean;
  };
  theme: ThemeColor[];
}

export const DEFAULT_SCHEM_SYMBOL_SETTINGS: SchemSymbolSettings = {
  subPage: "general",
  general: {
    designatorSize: "1.5mm",
    pinNumberSize: "1.0mm",
    autoIncrement: true,
    showInvisiblePins: false,
    snapToGrid: true,
    showPinNames: true,
    showGuideLines: true,
  },
  theme: [
    { id: "wire",       label: "Wire",            color: "#1890FF" },
    { id: "bus",        label: "Bus",             color: "#52C41A" },
    { id: "component",  label: "Component body",  color: "#7C2DB9" },
    { id: "pin",        label: "Pin",             color: "#F5222D" },
    { id: "pinName",    label: "Pin name",        color: "#262626" },
    { id: "pinNumber",  label: "Pin number",      color: "#595959" },
    { id: "netLabel",   label: "Net label",       color: "#FA8C16" },
    { id: "netFlag",    label: "Net flag",        color: "#FAAD14" },
    { id: "power",      label: "Power",           color: "#F5222D" },
    { id: "gnd",        label: "Ground",          color: "#000000" },
    { id: "noConnect",  label: "No-connect",      color: "#FF4D4F" },
    { id: "junction",   label: "Junction",        color: "#1890FF" },
    { id: "designator", label: "Designator",      color: "#F5222D" },
    { id: "value",      label: "Value",           color: "#52C41A" },
    { id: "text",       label: "Text",            color: "#262626" },
    { id: "selection",  label: "Selection",       color: "#722ED1" },
    { id: "background", label: "Background",      color: "#FFFFFF" },
    { id: "grid",       label: "Grid",            color: "#D9D9D9" },
    { id: "ruler",      label: "Ruler",           color: "#BFBFBF" },
    { id: "guide",      label: "Guide line",      color: "#13C2C2" },
  ],
};

// ── PCB / Footprint Settings (Phase D) ───────────────────────────────────────
export type PcbFpSubPage =
  | "general"
  | "theme"
  | "layer"
  | "gridCart"
  | "gridPolar"
  | "trackWidth"
  | "snap";

export interface PcbFootprintSettings {
  subPage: PcbFpSubPage;
  general: {
    showPadNames: boolean;
    showPadNumbers: boolean;
    showVias: boolean;
    showTrackClearance: boolean;
    showNetNames: boolean;
    showHidden: boolean;
    autoRipUp: boolean;
    snapToCopper: boolean;
    fillerPolygons: boolean;
    rats: boolean;
    showRuler: boolean;
    drcLive: boolean;
    showOrigin: boolean;
    angularResolution: string;
    routeMode: string;
  };
  theme: ThemeColor[];
  gridCart: { gridSize: string; snapSize: string; gridStyle: string; showOrigin: boolean };
  gridPolar: { angleStep: string; radialStep: string; polarOrigin: string };
  trackWidths: number[];
  snap: { gridSnap: boolean; objectSnap: boolean; axisSnap: boolean; angleSnap: boolean; tolerance: number };
}

export const DEFAULT_PCB_FOOTPRINT_SETTINGS: PcbFootprintSettings = {
  subPage: "general",
  general: {
    showPadNames: true,
    showPadNumbers: true,
    showVias: true,
    showTrackClearance: false,
    showNetNames: true,
    showHidden: false,
    autoRipUp: true,
    snapToCopper: true,
    fillerPolygons: true,
    rats: true,
    showRuler: true,
    drcLive: false,
    showOrigin: true,
    angularResolution: "45°",
    routeMode: "Walk-around",
  },
  theme: [
    { id: "top",        label: "Top Copper",     color: "#E34C4C" },
    { id: "bottom",     label: "Bottom Copper",  color: "#E3B23B" },
    { id: "innerLayer", label: "Inner Layer",    color: "#3BB56F" },
    { id: "topSilk",    label: "Top Silkscreen", color: "#F5F5F5" },
    { id: "bottomSilk", label: "Bottom Silk",    color: "#BFBFBF" },
    { id: "topMask",    label: "Top Mask",       color: "#1B6B43" },
    { id: "bottomMask", label: "Bottom Mask",    color: "#1B6B43" },
    { id: "topPaste",   label: "Top Paste",      color: "#C060C0" },
    { id: "bottomPaste",label: "Bottom Paste",   color: "#3BB5B5" },
    { id: "drill",      label: "Drill Holes",    color: "#555555" },
    { id: "outline",    label: "Board Outline",  color: "#7C2DB9" },
    { id: "via",        label: "Via",            color: "#FAAD14" },
    { id: "pad",        label: "Pad",            color: "#F5222D" },
    { id: "track",      label: "Track",          color: "#1890FF" },
    { id: "ratLine",    label: "Rat Line",       color: "#FA541C" },
    { id: "background", label: "Background",     color: "#0d3b24" },
    { id: "selection",  label: "Selection",      color: "#722ED1" },
    { id: "drc",        label: "DRC Violation",  color: "#FF4D4F" },
  ],
  gridCart: { gridSize: "5 mil", snapSize: "5 mil", gridStyle: "Dotted", showOrigin: true },
  gridPolar: { angleStep: "15°", radialStep: "10 mil", polarOrigin: "Selection center" },
  trackWidths: [4, 6, 8, 10, 12, 15, 20, 25, 30],
  snap: { gridSnap: true, objectSnap: true, axisSnap: false, angleSnap: true, tolerance: 5 },
};

// ── Panel / Panel Lib Settings (Phase D) ─────────────────────────────────────
export type PanelLibSubPage = "general" | "theme" | "themeLine" | "themeStroke";

export interface LineStyleEntry { id: string; label: string; style: "Solid" | "Dashed" | "Dotted" | "Dash-Dot" }
export interface StrokeWidthEntry { id: string; label: string; width: number }

export interface PanelLibSettings {
  subPage: PanelLibSubPage;
  general: {
    showPanelBoundary: boolean;
    showFiducials: boolean;
    showVCutLines: boolean;
    showMouseBites: boolean;
    snapToBoundary: boolean;
    multiBoardLayout: boolean;
  };
  theme: ThemeColor[];
  lineStyles: LineStyleEntry[];
  strokeWidths: StrokeWidthEntry[];
}

// ── Top Toolbar Customization (Phase E) ──────────────────────────────────────
export type ToolbarScope = "schematic" | "symbol" | "pcb" | "panel";

export interface ToolbarCatalogItem {
  id: string;
  label: string;
}

// Master catalog per scope — mirrors the Figma "Top Toolbar Setting" frame.
// Selected subsets in state drive which icons render in the actual toolbar.
export const TOOLBAR_CATALOGS: Record<ToolbarScope, ToolbarCatalogItem[]> = {
  schematic: [
    // Shared nav/select tools (present on every mode's strip).
    { id: "select",         label: "Select" },
    { id: "hand",           label: "Hand / Pan" },
    { id: "selectVisible",  label: "Select Visible Parts" },
    { id: "snap",           label: "Snap" },
    { id: "component",      label: "Component" },
    // Main Toolbar Comparison parity — distinct placement tools.
    { id: "bus",            label: "Bus" },
    { id: "net",            label: "Net" },
    { id: "junction",       label: "Junction" },
    { id: "port",           label: "Port Out" },
    { id: "rectangle",      label: "Rectangle" },
    { id: "shortcutDevice", label: "Shortcut Device" },
    { id: "resistor",       label: "Resistor" },
    { id: "capacitor",      label: "Capacitor" },
    { id: "inductor",       label: "Inductor" },
    { id: "diode",          label: "Diode" },
    { id: "wire",           label: "Wire" },
    { id: "netLabel",       label: "Net Label" },
    { id: "pin",            label: "Pin" },
    { id: "shortFlag",      label: "Short Flag" },
    { id: "netFlag",        label: "Net flag" },
    { id: "netPort",        label: "Net Port" },
    { id: "vcc",            label: "VCC" },
    { id: "agnd",           label: "AGND" },
    { id: "gnd",            label: "GND" },
    { id: "vcc5v",          label: "+5V" },
    { id: "pgnd",           label: "PGND" },
    { id: "in",             label: "IN" },
    { id: "out",            label: "OUT" },
    { id: "si",             label: "SI" },
    { id: "noConnect",      label: "No connect Flag" },
    { id: "testPoint",      label: "Test Point" },
    { id: "reuseBlock",     label: "Reuse Block" },
    { id: "drawingTools",   label: "Drawing Tools" },
    { id: "polyline",       label: "Polyline" },
    { id: "arc",            label: "Arc" },
    { id: "bezier",         label: "Bezier" },
    { id: "circle",         label: "Circle" },
    { id: "ellipse",        label: "Ellipse" },
    { id: "rect",           label: "Rect" },
    { id: "text",           label: "Text" },
    { id: "image",          label: "Image" },
    { id: "table",          label: "Table" },
    { id: "backToUpper",    label: "Back to the upper" },
    { id: "openTemplate",   label: "Open Template page" },
    { id: "convertPcb",     label: "Update / Convert Schematic to PCB" },
    { id: "annotate",       label: "Ref Designator Annotate" },
    { id: "align",          label: "Align" },
    { id: "alignLeft",      label: "Align Left" },
    { id: "alignRight",     label: "Align Right" },
    { id: "alignTop",       label: "Align Top" },
    { id: "alignBottom",    label: "Align Bottom" },
    { id: "alignHorz",      label: "Align Horizontal centers" },
    { id: "alignVert",      label: "Align Vertical Center" },
    { id: "alignGrid",      label: "Align Grid" },
    { id: "distribute",     label: "Distribute" },
    { id: "distH",          label: "Distribute Horizontally" },
    { id: "distV",          label: "Distribute Vertically" },
    { id: "rotateLeft",     label: "Rotate Left" },
    { id: "rotateRight",    label: "Rotate Right" },
    { id: "flipH",          label: "Flip Horizontal" },
    { id: "flipV",          label: "Flip Vertical" },
    { id: "bringFront",     label: "Bring to Front" },
    { id: "sendBack",       label: "Send to Back" },
    { id: "bom",            label: "Bill of Materials (BOM)" },
    { id: "netlist",        label: "Netlist" },
    { id: "setting",        label: "Setting" },
  ],
  symbol: [
    { id: "wire",        label: "Wire" },
    { id: "polyline",    label: "Polyline" },
    { id: "arc",         label: "Arc" },
    { id: "circle",      label: "Circle" },
    { id: "rect",        label: "Rectangle" },
    { id: "text",        label: "Text" },
    { id: "pin",         label: "Pin" },
    { id: "pinCluster",  label: "Pin Cluster" },
    { id: "image",       label: "Image" },
    { id: "rotate",      label: "Rotate" },
    { id: "flipH",       label: "Flip Horizontal" },
    { id: "flipV",       label: "Flip Vertical" },
    { id: "alignLeft",   label: "Align Left" },
    { id: "alignRight",  label: "Align Right" },
    { id: "alignTop",    label: "Align Top" },
    { id: "alignBottom", label: "Align Bottom" },
    { id: "distH",       label: "Distribute Horizontally" },
    { id: "distV",       label: "Distribute Vertically" },
    { id: "bringFront",  label: "Bring to Front" },
    { id: "sendBack",    label: "Send to Back" },
    { id: "settings",    label: "Settings" },
  ],
  pcb: [
    // Shared nav/select tools (present on every mode's strip).
    { id: "select",         label: "Select" },
    { id: "hand",           label: "Hand / Pan" },
    { id: "selectVisible",  label: "Select Visible Parts" },
    // Main Toolbar Comparison parity — placement / routing tools.
    { id: "prohibitedRegion", label: "Prohibited Region" },
    { id: "routingCorner",  label: "Routing Corner" },
    { id: "mountingHole",   label: "Mounting Hole" },
    { id: "polyline",       label: "Polyline" },
    { id: "track",          label: "Track" },
    { id: "diffPair",       label: "Differential Pair" },
    { id: "via",            label: "Via" },
    { id: "sutureVias",     label: "Suture Vias" },
    { id: "pad",            label: "Pad" },
    { id: "component",      label: "Component / Footprint" },
    { id: "polygon",        label: "Copper Pour Polygon" },
    { id: "fillRegion",     label: "Filled Region" },
    { id: "boardOutline",   label: "Board Outline" },
    { id: "slot",           label: "Slot" },
    { id: "cutout",         label: "Cut-out" },
    { id: "dimension",      label: "Dimension" },
    { id: "ruler",          label: "Ruler" },
    { id: "text",           label: "Text" },
    { id: "image",          label: "Image" },
    { id: "table",          label: "Table" },
    { id: "lengthTune",     label: "Length Tune" },
    { id: "autoRoute",      label: "Auto Route" },
    { id: "interactiveRoute", label: "Interactive Route" },
    { id: "tearDrop",       label: "Tear Drop" },
    { id: "rotateLeft",     label: "Rotate Left" },
    { id: "rotateRight",    label: "Rotate Right" },
    { id: "flipH",          label: "Flip Horizontal" },
    { id: "flipV",          label: "Flip Vertical" },
    { id: "alignLeft",      label: "Align Left" },
    { id: "alignRight",     label: "Align Right" },
    { id: "alignTop",       label: "Align Top" },
    { id: "alignBottom",    label: "Align Bottom" },
    { id: "alignHorz",      label: "Align Horizontal centers" },
    { id: "alignVert",      label: "Align Vertical Center" },
    { id: "distH",          label: "Distribute Horizontally" },
    { id: "distV",          label: "Distribute Vertically" },
    { id: "bringFront",     label: "Bring to Front" },
    { id: "sendBack",       label: "Send to Back" },
    { id: "drc",            label: "Design Rule Check" },
    { id: "layerStack",     label: "Layer Stack" },
    { id: "netClass",       label: "Net Class" },
    { id: "settings",       label: "Settings" },
  ],
  panel: [
    { id: "panelOutline",  label: "Panel Outline" },
    { id: "boardSlot",     label: "Board Slot" },
    { id: "vCut",          label: "V-cut" },
    { id: "mouseBite",     label: "Mouse Bite" },
    { id: "fiducial",      label: "Fiducial" },
    { id: "toolingHole",   label: "Tooling Hole" },
    { id: "label",         label: "Panel Label" },
    { id: "text",          label: "Text" },
    { id: "ruler",         label: "Ruler" },
    { id: "image",         label: "Image" },
    { id: "table",         label: "Table" },
    { id: "rotateLeft",    label: "Rotate Left" },
    { id: "rotateRight",   label: "Rotate Right" },
    { id: "flipH",         label: "Flip Horizontal" },
    { id: "flipV",         label: "Flip Vertical" },
    { id: "alignLeft",     label: "Align Left" },
    { id: "alignRight",    label: "Align Right" },
    { id: "distH",         label: "Distribute Horizontally" },
    { id: "distV",         label: "Distribute Vertically" },
    { id: "settings",      label: "Settings" },
  ],
};

export interface ToolbarCustomization {
  scope: ToolbarScope;
  // Initial sensible defaults: select ~half of items per scope so the page
  // shows both columns populated on first open.
  schematic: string[];
  symbol: string[];
  pcb: string[];
  panel: string[];
}

// Phase 5 (IT-692) — widened schematic default to expose the newly added
// drawing tools (bezier / image / table / component). The toolbar itself
// drops items whose tool id isn't in this set.
// Main Toolbar Comparison — the "Final, Sub-Grouped" spec expects every tool
// row visible by default, so schematic/pcb whitelist the FULL catalog (the
// Top Tools Bar Settings page can still trim them per user). symbol/panel are
// untouched by that audit and keep their partial defaults.
export const DEFAULT_TOOLBAR_CUSTOMIZATION: ToolbarCustomization = {
  scope: "schematic",
  schematic: TOOLBAR_CATALOGS.schematic.map((t) => t.id),
  symbol: TOOLBAR_CATALOGS.symbol.slice(0, 14).map((t) => t.id),
  pcb: TOOLBAR_CATALOGS.pcb.map((t) => t.id),
  panel: TOOLBAR_CATALOGS.panel.slice(0, 12).map((t) => t.id),
};

export const DEFAULT_PANEL_LIB_SETTINGS: PanelLibSettings = {
  subPage: "general",
  general: {
    showPanelBoundary: true,
    showFiducials: true,
    showVCutLines: true,
    showMouseBites: true,
    snapToBoundary: true,
    multiBoardLayout: false,
  },
  theme: [
    { id: "panelBoundary", label: "Panel boundary", color: "#7C2DB9" },
    { id: "boardOutline",  label: "Board outline",  color: "#1890FF" },
    { id: "fiducial",      label: "Fiducial",       color: "#52C41A" },
    { id: "vCut",          label: "V-cut",          color: "#FAAD14" },
    { id: "mouseBite",     label: "Mouse bite",     color: "#FA8C16" },
    { id: "tooling",       label: "Tooling hole",   color: "#722ED1" },
    { id: "label",         label: "Panel label",    color: "#262626" },
    { id: "selection",     label: "Selection",      color: "#722ED1" },
  ],
  lineStyles: [
    { id: "boardOutline",  label: "Board outline",  style: "Solid"    },
    { id: "panelBoundary", label: "Panel boundary", style: "Solid"    },
    { id: "vCut",          label: "V-cut line",     style: "Dashed"   },
    { id: "guide",         label: "Guide line",     style: "Dotted"   },
    { id: "constraint",    label: "Constraint",     style: "Dash-Dot" },
  ],
  strokeWidths: [
    { id: "outline",     label: "Outline",      width: 6 },
    { id: "vCut",        label: "V-cut",        width: 4 },
    { id: "guide",       label: "Guide",        width: 2 },
    { id: "fiducial",    label: "Fiducial dot", width: 3 },
    { id: "mouseBite",   label: "Mouse bite",   width: 3 },
  ],
};

export const DEFAULT_SCHEM_TITLE_FIELDS: Array<{ key: string; label: string; on: boolean; valueOn: boolean; value: string }> = [
  { key: "title", label: "Title", on: true, valueOn: true, value: "" },
  { key: "docNo", label: "Doc. No.", on: true, valueOn: true, value: "SB-001" },
  { key: "revision", label: "Revision", on: true, valueOn: true, value: "C" },
  { key: "date", label: "Date", on: true, valueOn: true, value: "2026-07-16" },
  { key: "author", label: "Author", on: true, valueOn: true, value: "Ayaan K." },
  { key: "company", label: "Company", on: false, valueOn: true, value: "IDEEZA" },
  { key: "sheetNo", label: "Sheet No.", on: true, valueOn: true, value: "1 / 2" },
  { key: "project", label: "Project", on: true, valueOn: true, value: "" },
  // Sheet size follows the border's paper size (the panel shows it read-only) —
  // two places claiming the sheet's size would be one place too many.
  { key: "sheetSize", label: "Sheet size", on: true, valueOn: true, value: "" },
];

// ── Default schematic showcase ───────────────────────────────────────────────
// A realistic, fully-editable MCU circuit seeded onto the schematic sheet so
// every symbol type is present (IC, R/C/L, diode/LED, crystal, power rails,
// net labels, junctions, no-connect, pins) wired together. Rendered by
// <PlacedObjects/>, so each element is select / move / delete / rotate-able and
// shows in the Properties inspector. Objects are scope:"schematic" so they only
// appear in Schematic mode (never leak into PCB/2D).
function so(kind: string, x: number, y: number, extra: Partial<CanvasObject> = {}): CanvasObject {
  return { id: `sch-${kind}-${x}-${y}`, kind, x, y, scope: "schematic", ...extra };
}
function sw(x: number, y: number, endX: number, endY: number): CanvasObject {
  return { id: `sch-w-${x}-${y}-${endX}-${endY}`, kind: "wire", x, y, endX, endY, scope: "schematic" };
}
export const DEFAULT_SCHEM_OBJECTS: CanvasObject[] = [
  // ── Front-end: Vbus · I_LOAD · Rshunt · Rload → GND ──
  so("text", 112, 116, { text: "Vbus" }),
  so("currentSource", 140, 180, { text: "I_LOAD" }),
  sw(140, 160, 140, 132),
  so("resistorBox", 140, 300, { text: "Rshunt", rotation: 90 }),
  sw(140, 200, 140, 276),
  so("junction", 140, 276),
  so("resistorBox", 140, 420, { text: "Rload", rotation: 90 }),
  sw(140, 324, 140, 396),
  so("junction", 140, 324),
  so("gnd", 140, 472),
  sw(140, 444, 140, 464),
  // ── Differential input: R1/R2 + C2/C1/C3 filter + Rgain ──
  so("resistorBox", 250, 276, { text: "R1" }),
  sw(140, 276, 226, 276),
  sw(274, 276, 485, 276),
  so("resistorBox", 250, 324, { text: "R2" }),
  sw(140, 324, 226, 324),
  sw(274, 324, 485, 324),
  so("junction", 340, 276),
  so("junction", 340, 324),
  so("capacitor", 340, 300, { text: "C1", rotation: 90 }),
  sw(340, 276, 340, 282),
  sw(340, 318, 340, 324),
  so("junction", 300, 276),
  so("capacitor", 300, 232, { text: "C2", rotation: 90 }),
  sw(300, 250, 300, 276),
  so("gnd", 300, 196),
  sw(300, 214, 300, 188),
  so("junction", 300, 324),
  so("capacitor", 300, 392, { text: "C3", rotation: 90 }),
  sw(300, 324, 300, 374),
  so("gnd", 300, 436),
  sw(300, 410, 300, 428),
  so("resistorBox", 430, 300, { text: "Rgain", rotation: 90 }),
  so("junction", 430, 276),
  so("junction", 430, 324),
  // ── U1 instrumentation amp ──
  so("opamp", 505, 300, { text: "U1" }),
  sw(485, 276, 485, 292),
  sw(485, 324, 485, 308),
  // ── U1 supply decoupling: +5V · C6 · GND ──
  so("vcc5v", 470, 175),
  so("capacitor", 470, 222, { text: "C6", rotation: 90 }),
  sw(470, 181, 470, 204),
  so("gnd", 470, 262),
  sw(470, 240, 470, 254),
  // ── Rail decoupling: +5V · C8 · C9 · GND ──
  so("vcc5v", 700, 150),
  sw(700, 156, 700, 180),
  sw(650, 180, 750, 180),
  so("junction", 700, 180),
  so("junction", 680, 180),
  so("junction", 740, 180),
  so("capacitor", 680, 205, { text: "C8", rotation: 90 }),
  sw(680, 223, 680, 243),
  so("gnd", 680, 251),
  so("capacitor", 740, 205, { text: "C9", rotation: 90 }),
  sw(740, 223, 740, 243),
  so("gnd", 740, 251),
  // ── Output: U1 → R3 → Vout (C4 to GND) ──
  sw(528, 300, 560, 300),
  so("junction", 560, 300),
  so("resistorBox", 600, 300, { text: "R3" }),
  sw(560, 300, 576, 300),
  sw(624, 300, 700, 300),
  so("text", 712, 294, { text: "Vout" }),
  so("junction", 670, 300),
  so("capacitor", 670, 350, { text: "C4", rotation: 90 }),
  sw(670, 300, 670, 332),
  so("gnd", 670, 398),
  sw(670, 368, 670, 390),
  // ── Reference stage: R4 · C5 → U2 (Vref) · C7 → U1 ref ──
  so("opamp", 690, 478, { text: "U2" }),
  so("text", 760, 464, { text: "Vref" }),
  sw(670, 470, 755, 470),
  so("resistorBox", 600, 486, { text: "R4" }),
  sw(624, 486, 670, 486),
  sw(560, 300, 560, 486),
  so("junction", 560, 486),
  sw(560, 486, 576, 486),
  so("capacitor", 560, 530, { text: "C5", rotation: 90 }),
  sw(560, 486, 560, 512),
  so("gnd", 560, 578),
  sw(560, 548, 560, 570),
  so("vcc5v", 770, 500),
  so("capacitor", 770, 539, { text: "C7", rotation: 90 }),
  sw(770, 506, 770, 521),
  so("gnd", 770, 583),
  sw(770, 557, 770, 575),
  sw(713, 478, 505, 478),
  sw(505, 478, 505, 320),
];

// A tiny demo the schematic sheet ships with so a new board is never blank — a
// simple RC low-pass: Vin → R1 → node(Vout) → C1 → GND. The full current-sense
// amp still loads on demand via File ▸ "Load Sample Circuit".
export const DEMO_SCHEM_OBJECTS: CanvasObject[] = [
  so("text", 150, 214, { text: "Vin" }),
  so("resistorBox", 280, 240, { text: "R1" }),
  sw(176, 240, 256, 240),
  sw(304, 240, 400, 240),
  so("junction", 400, 240),
  so("text", 470, 234, { text: "Vout" }),
  sw(400, 240, 456, 240),
  so("capacitor", 400, 300, { text: "C1", rotation: 90 }),
  sw(400, 240, 400, 282),
  so("gnd", 400, 362),
  sw(400, 318, 400, 354),
];

// ── Phase 3 — PCB manager modals ─────────────────────────────────────────────

export interface NetClass {
  id: string;
  name: string;
  trackWidth: number;      // mil
  clearance: number;       // mil
  viaSize: number;         // mil
  viaDrill: number;        // mil
  color: string;
  // Nets assigned to this class (Popup 6 transfer list).
  nets?: string[];
}

export interface DiffPair {
  id: string;
  name: string;
  netA: string;
  netB: string;
  gap: number;             // mil
  width: number;           // mil
}

export interface EqualLengthGroup {
  id: string;
  name: string;
  nets: string[];          // free-form net list (space- or comma-separated entered)
  target: number;          // mil
  tolerance: number;       // mil
}

export interface PadPairGroup {
  id: string;
  name: string;
  pads: string;            // free-form: "U1:1 - U2:3"
  spacing: number;         // mil
}

export interface Copper {
  id: string;
  name: string;
  layer: string;           // layer id
  net: string;
  clearance: number;
  thermal: boolean;
  hatched: boolean;
}

export interface TearDropSettings {
  enabled: boolean;
  shape: "Curve" | "Line";
  ratio: number;           // %
  applyToVia: boolean;
  applyToPad: boolean;
  applyToTrack: boolean;
}

export interface DrcRule {
  id: string;
  name: string;
  severity: "Error" | "Warning" | "Off";
  scope: string;
}

export const DEFAULT_NET_CLASSES: NetClass[] = [
  { id: "nc1", name: "Default",  trackWidth: 8,  clearance: 6,  viaSize: 24, viaDrill: 12, color: "#7C2DB9" },
  { id: "nc2", name: "Power",    trackWidth: 20, clearance: 10, viaSize: 32, viaDrill: 16, color: "#E34C4C" },
  { id: "nc3", name: "Signal",   trackWidth: 6,  clearance: 6,  viaSize: 20, viaDrill: 10, color: "#3BB56F" },
  { id: "nc4", name: "Clock",    trackWidth: 8,  clearance: 8,  viaSize: 24, viaDrill: 12, color: "#F59E0B" },
];

export const DEFAULT_DIFF_PAIRS: DiffPair[] = [
  { id: "dp1", name: "USB_D",  netA: "USB_DP", netB: "USB_DN", gap: 6,  width: 6 },
  { id: "dp2", name: "HDMI_0", netA: "HDMI_0P", netB: "HDMI_0N", gap: 5, width: 5 },
];

export const DEFAULT_EQUAL_LENGTH_GROUPS: EqualLengthGroup[] = [
  { id: "el1", name: "DDR_DQ", nets: ["DQ0", "DQ1", "DQ2", "DQ3"], target: 1500, tolerance: 50 },
];

export const DEFAULT_PAD_PAIRS: PadPairGroup[] = [
  { id: "pp1", name: "Decoupling_U1", pads: "U1:1 - C1:1", spacing: 100 },
];

export const DEFAULT_COPPERS: Copper[] = [
  { id: "cu1", name: "GND_Plane_Top",    layer: "top",    net: "GND", clearance: 8, thermal: true, hatched: false },
  { id: "cu2", name: "GND_Plane_Bottom", layer: "bottom", net: "GND", clearance: 8, thermal: true, hatched: false },
];

export const DEFAULT_TEAR_DROP: TearDropSettings = {
  enabled: true,
  shape: "Curve",
  ratio: 100,
  applyToVia: true,
  applyToPad: true,
  applyToTrack: false,
};

export const DEFAULT_DRC_RULES: DrcRule[] = [
  { id: "dr1", name: "Clearance: Track to Track",     severity: "Error",   scope: "All" },
  { id: "dr2", name: "Clearance: Track to Pad",       severity: "Error",   scope: "All" },
  { id: "dr3", name: "Clearance: Via to Via",         severity: "Error",   scope: "All" },
  { id: "dr4", name: "Minimum Track Width (4 mil)",   severity: "Warning", scope: "All" },
  { id: "dr5", name: "Minimum Annular Ring",          severity: "Warning", scope: "All" },
  { id: "dr6", name: "IPC-A-610: Pad placement",      severity: "Warning", scope: "All" },
  { id: "dr7", name: "IPC-2552 / DAC-2552 compliance", severity: "Warning", scope: "All" },
  { id: "dr8", name: "Unused Pad detection",          severity: "Off",     scope: "All" },
];

export const ZOOM_MIN = 0.25;
export const ZOOM_MAX = 4;
export const ZOOM_STEP = 1.2;

export const DEL_OBJ_NAMES: DelObjName[] = [
  "Symbol",
  "Wire and Bus",
  "Text",
  "Arc",
  "Rectangle",
  "Circle",
  "Polyline",
  "Image",
];

export const initialState: PcbState = {
  mode: "schematic",
  leftMain: "project",
  leftSub: "page",
  netSub: "net",
  compSub: "designator",
  selSub: "none",
  rightTab: "properties",
  openMenu: null,
  ctx: null,
  ctxX: "0px",
  ctxY: "0px",
  settingsOpen: false,
  pcb3d: { projection: "perspective", explode: false, preset: "iso", fitNonce: 0, presetNonce: 0, zoom: 1, zoomStep: 1, zoomNonce: 0 },
  settingsPage: "system",
  notif: 3,
  tool: "select",
  bottomTab: "logs",
  findResults: [],
  bottomOpen: false,
  modal: null,
  delObj: {
    Symbol: true,
    "Wire and Bus": true,
    Text: true,
    Arc: false,
    Rectangle: true,
    Circle: false,
    Polyline: false,
    Image: false,
  },
  arr: { row: "1", col: "1", rowSp: "1", colSp: "1" },
  tbl: { row: "2", col: "2" },
  annot: {
    existing: true,
    op: "Annotate Designator",
    range: "Annotate Designator",
    hierarchical: true,
    order: "Across Then Down",
    desRule: "",
    customStart: "0",
  },
  frScope: "page",
  frRegex: true,
  frMatch: true,
  frExt: true,
  floatPos: { x: 230, y: 74 },
  selected: "none",
  editingText: false,
  editText: "HB-PH3-25414PB2GOP",
  netColor: "#1890FF",
  colorPickerOpen: false,
  textStyle: { b: false, i: false, u: false },
  wireLineStyle: "Solid (Default)",
  wireLineWidth: "5",
  manager: null,
  libView: "common",
  libCommonTab: "schematic",
  libFilter: "all",
  libVerif: "all",
  libPrice: "all",
  libCat: null,
  libSelected: null,
  libCtx: null,
  filterExpanded: false,
  filterDropdownOpen: false,
  layerVis: {},
  layerLock: {},
  placeText: null,
  pickerTab: null,
  drcMarkers: true,
  focusedIssue: null,
  probe: null,
  findingMark: null,
  panelSizes: { left: 292, right: 292, bottom: 248 },
  focusActiveLayer: false,
  renderStyle: "normal",
  draftPoly: null,
  sutureShape: null,
  pourOnClose: false,
  showRatsnest: true,
  recentProjects: [],
  activeProjectId: null,
  saveState: "saved",
  lastSavedAt: null,
  importedModels: [],
  viewTog: {
    "Top Toolbar": true,
    "Left-Side panel": true,
    "Right-Side Panel": true,
    "Bottom-Side Panel": false,
    "Floating Tool": true,
  },
  expanded: { Testing: true, "Board-1": true, "Board-2": true },
  zoom: 1,
  pan: { x: 0, y: 0 },
  boardFlipped: false,
  highlightedNet: null,
  highlightedMembers: [],
  ercResults: [],
  pcbDrcResults: [],
  designRules: defaultSchRulesConfig(),
  pcbDrcConfig: null,
  schematicSheets: [
    { id: "sheet-1", name: "Sheet 1" },
    { id: "sheet-2", name: "Sheet 2" },
  ],
  activeSheetId: "sheet-1",
  moveMode: null,
  movePick: false,
  gridSize: "0.05",
  unit: "Inch",
  gridType: "lines",
  compRot: 0,
  compFlipV: false,
  compFlipH: false,
  compZ: "front",
  // New boards ship with a small demo (RC low-pass) so the sheet is never
  // blank; the full current-sense-amp sample loads on demand via File ▸
  // "Load Sample Circuit" (actions.loadSampleSchematic).
  objects: DEMO_SCHEM_OBJECTS,
  selectedIds: [],
  clipboardObjects: [],
  draftWire: null,
  rubberBand: null,
  lasso: null,
  pcbLayers: DEFAULT_PCB_LAYERS,
  viewHiddenLayers: [],
  activePcbLayer: "top",
  pcbBoard: { width: 720, height: 480 },
  pcbNets: DEFAULT_PCB_NETS,
  pcbDefaults: {
    trackWidth: 8,
    viaSize: 24,
    viaDrill: 12,
    padWidth: 60,
    padHeight: 60,
    padDrill: 30,
    padShape: "round",
  },
  twoD: {
    material: "FR-4",
    side: "Top Side",
    silkTech: "Standard silkscreen",
    bgColor: "#1E1E1E",
    boardColor: "Blue",
    padColor: "Gold",
    silkscreen: "Visible",
  },
  threeD: {
    material: "FR-4",
    silkTech: "Standard silkscreen",
    bgColor: "#1E1E1E",
    boardColor: "Blue",
    padColor: "Gold",
    pcbHeightFromTop: "0mm",
    boardThickness: "1.2mm",
    layerExpose: "0.5mm",
    layers: [
      { name: "Top Solder Mask", thickness: "0.01", role: "mask", material: "Liquid photoimageable" },
      { name: "Top Layer", thickness: "0.035", role: "copper", material: "Copper", copper: "1 oz" },
      { name: "Dielectric1", thickness: "1.13", role: "dielectric", material: "FR-4", dk: "4.3" },
      { name: "Bottom Layer", thickness: "0.035", role: "copper", material: "Copper", copper: "1 oz" },
      { name: "Bottom Solder Mask", thickness: "0.01", role: "mask", material: "Liquid photoimageable" },
    ],
  },
  schemBasic: { name: "Main MCU", template: "A4 Landscape" },
  schemBorder: {
    show: true,
    showTitleBlock: true,
    drawing: "Left Bottom",
    size: "A4",
    orientation: "Landscape",
    drawingHeight: "11.7in",
    drawingHeightAlt: "11.7in",
    regionStart: "Left Top",
    zoneRefOn: true,
    xRegion: "4",
    yRegion: "4",
    // empty = follow the theme's ink (see resolveStroke); a hex here is a real
    // user choice
    color: "",
  },
  schemTitleShow: true,
  schemTitleFields: DEFAULT_SCHEM_TITLE_FIELDS,
  schemSectionOpen: { basic: true, border: true, title: true },
  hotkeys: DEFAULT_HOTKEYS,
  drawings: DEFAULT_DRAWINGS,
  fonts: { common: DEFAULT_FONTS, selected: "Inter" },
  saveSettings: {
    interval: 5,
    backups: 3,
    location: "Cloud + Local",
    compress: true,
    onExit: true,
  },
  systemSettings: DEFAULT_SYSTEM_SETTINGS,
  propertySettings: { rows: DEFAULT_PROPERTY_ROWS, selectedId: null },
  schemSymbolSettings: DEFAULT_SCHEM_SYMBOL_SETTINGS,
  pcbFootprintSettings: DEFAULT_PCB_FOOTPRINT_SETTINGS,
  panelLibSettings: DEFAULT_PANEL_LIB_SETTINGS,
  toolbarCustomization: DEFAULT_TOOLBAR_CUSTOMIZATION,
  measurementUnit: DEFAULT_MEASUREMENT_UNIT,
  dialogSettings: {},
  appSettingsLoaded: false,
  pcbNetClasses: DEFAULT_NET_CLASSES,
  pcbDiffPairs: DEFAULT_DIFF_PAIRS,
  pcbEqualLength: DEFAULT_EQUAL_LENGTH_GROUPS,
  pcbPadPairs: DEFAULT_PAD_PAIRS,
  pcbCoppers: DEFAULT_COPPERS,
  pcbTearDrop: DEFAULT_TEAR_DROP,
  pcbDrcRules: DEFAULT_DRC_RULES,
  removeUnusedPadOpts: { topLayer: true, bottomLayer: true, innerLayer: false, keepConnected: true },
  toast: null,
  snapEnabled: true,
  cornerOp: { mode: "fillet", radius: 5 },
  routingMode: "walkaround",
  routingCorner: "line45",
  routingWidth: 10,
  boardSettings: {},
};

/** A design-check finding picked on the drawing, in the words the bar under it needs: what it found and where ("Net
 *  DIN"), its part or net, its spot (mm from the board's corner) and the copper it names — enough to show it again on
 *  the other drawing. */
export type FindingAbout = {
  key: string;
  title: string;
  place?: string;
  net?: string;
  partId?: string;
  at?: { x: number; y: number };
  ids?: string[];
};

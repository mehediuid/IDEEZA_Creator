"use client";

// IDEEZA PCB Software — editor store.
// Holds the editor state and every handler, ported 1:1 from the prototype's
// class methods. `merge` reproduces React class `setState` (shallow merge,
// partial or updater-function), so the ported handlers read identically.

import * as React from "react";
import { modeAllowed, modeLockReason } from "./mode-lock";
import { sheetPageOf } from "./sheet-page";
import { planTeardrops, teardropIds } from "./teardrops";
import { convertSchematicToPcb, planImportChanges, routeRatsnest, unrouteGenerated } from "./schematic-to-pcb";
import { booleanRings, shapeToPolygon, isCombinable, ringArea, chamferRing, filletRing } from "./shape-boolean";
import { planSutureVias, type SutureConfig } from "./suture-vias";
import { planTrackPath, CORNER_STYLES } from "./route-path";
import { pourCopper, POURABLE } from "./pour";
import { computeNets, runErc, buildNetlist, netlistText } from "./nets";
import { designCheckOf, type PcbDrcConfig } from "./drc";
import { downloadBlob, downloadDataUrl } from "./exporters";
import { recordExport } from "../create/export-count";
import { dropImportedGroup, type ImportedModel } from "./gltf-import";
import { delCategoryOf } from "./del-objects";
import { defaultSchRulesConfig, type SchRulesConfig } from "./design-rules-data";
import { DocSaveQueue, readEditorDoc, writeEditorDoc, type DocHandle } from "../manual/editor-docs";
import { registerSaveFlusher, reportSave, saveNow } from "../manual/save-status";
import { onProjectDeleted } from "../manual/events";
import { reportWrite } from "../storage-status";
import {
  OVERLAY_KEYS,
  appSettingsOf,
  appSettingsPatch,
  normalizePcbAppSettings,
  readPcbAppSettings,
  writePcbAppSettings,
  type AppSettingsFields,
} from "./app-settings";
import { DEFAULT_MEASUREMENT_UNIT, PCB_APP_SETTINGS_KEY, boardUnitFor, docUnitOf, type MeasurementUnit } from "./measurement-unit";
import { editorDocKey } from "../manual/editor-scope";
import type { EditorScope } from "../manual/p2-types";
import { PANEL_LIMITS,
  AREA_KINDS,
  areaTool,
  parseAreaTool,
  sutureTool,
  parseSutureTool,
  type SutureDrawShape,
  DEFAULT_SCHEM_OBJECTS,
  DEL_OBJ_NAMES,
  TOOLBAR_CATALOGS,
  nextDesignator,
  ZOOM_MAX,
  ZOOM_MIN,
  ZOOM_STEP,
  initialState,
  type BottomTab,
  type FindMatch,
  type CanvasObject,
  type Copper,
  type DiffPair,
  type DrcRule,
  type EqualLengthGroup,
  type FindingAbout,
  type LeftMain,
  type LeftSub,
  type LibCommonTab,
  type LibFilter,
  type LibPrice,
  type LibVerif,
  type GridType,
  type LibView,
  type ManagerId,
  type MenuId,
  type ModalId,
  type Mode,
  type NetClass,
  type PadPairGroup,
  type PcbState,
  type RightTab,
  type SettingsPage,
  type TearDropSettings,
  isSelectable,
} from "./types";

const clampZoom = (z: number) => Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z));

type Merge = (
  patch: Partial<PcbState> | ((s: PcbState) => Partial<PcbState>),
) => void;

/** What the Auto Routing dialog decides about a run. */
export type AutoRouteOpts = {
  /** `unrouted` (default) routes the remaining airwires, `selected` only the
   *  nets in the selection, `all` gives back previously routed copper first. */
  scope?: "unrouted" | "selected" | "all";
  /** Use each net's class track width instead of the board default. */
  respectClass?: boolean;
  /** 45° mitred corners instead of right angles. */
  mitre?: boolean;
};

export interface PcbActions {
  merge: Merge;
  toggleMenu: (id: MenuId) => void;
  closeAll: () => void;
  /** `ask: false` switches straight to the board, without the first Schematic → PCB convert prompt (the AI
   *  workspace's views: the build's board is already there). */
  setMode: (m: Mode, opts?: { ask?: boolean }) => void;
  openSettings: (page?: SettingsPage) => void;
  closeSettings: () => void;
  setSettingsPage: (page: SettingsPage) => void;
  // 3D-view controls — drive the three.js camera / render (real, no stubs).
  pcb3dFit: () => void;
  pcb3dPreset: (view: PcbState["pcb3d"]["preset"]) => void;
  pcb3dToggleProjection: () => void;
  pcb3dToggleExplode: () => void;
  /** Zoom the 3D view in (factor > 1) or out, about the point it looks at. */
  pcb3dZoomBy: (factor: number) => void;
  /** What the 3D viewer reports of its zoom (1 = fitted), for the view bar. */
  pcb3dSetZoom: (zoom: number) => void;
  export3dPng: () => void;
  /** Board 3D model as binary glTF (.glb). */
  exportGlb: () => void;
  /** The visible schematic sheet as PNG or SVG. */
  /** Add objects as one undoable step (bulk import). */
  addObjects: (objs: CanvasObject[]) => void;
  toggleDrcMarkers: () => void;
  /** Focus a finding: highlight it and centre the canvas on it. */
  focusIssue: (i: number | null) => void;
  addImportedModel: (m: ImportedModel) => void;
  removeImportedModel: (id: string) => void;
  openModal: (m: Exclude<ModalId, null>) => void;
  /** Open the part library on a specific tab (Parts · Agile Module). */
  openPicker: (tab: string) => void;
  closeModal: () => void;
  toggleDelObj: (n: string) => void;
  toggleDelAll: () => void;
  setArr: (k: keyof PcbState["arr"], v: string) => void;
  setTbl: (k: keyof PcbState["tbl"], v: string) => void;
  startFloatDrag: (e: React.MouseEvent) => void;
  setLeftMain: (k: LeftMain) => void;
  setLeftSub: (k: LeftSub) => void;
  setNetSub: (k: PcbState["netSub"]) => void;
  setCompSub: (k: PcbState["compSub"]) => void;
  setRightTab: (k: RightTab) => void;
  clickBottomTab: (k: BottomTab) => void;
  /** Populate the Find Result tab and open it (from Ctrl+F → Find All). */
  runFind: (matches: FindMatch[]) => void;
  clearFind: () => void;
  closeBottom: () => void;
  toggleBottom: () => void;
  setTool: (t: string) => void;
  /** UIUX-87 — draw a copper polygon and pour it the moment the ring closes. */
  armPolygonPour: () => void;
  armSutureShape: (shape: SutureDrawShape) => void;
  /** Arm a place tool whose object carries a specific name (VCC / -5V / …). */
  setToolAs: (t: string, text: string) => void;
  setSelectedTree: (label: string) => void;
  toggleExpanded: (label: string) => void;
  toggleExpandedKey: (key: string) => void;
  toggleView: (label: string) => void;
  /** Sets a View ▸ flag (a side panel shown or folded) to a given state, where toggleView flips it. */
  setView: (label: string, on: boolean) => void;
  openCanvasCtx: (e: React.MouseEvent) => void;
  setAnnot: (patch: Partial<PcbState["annot"]>) => void;
  setFr: (patch: Partial<Pick<PcbState, "frScope" | "frRegex" | "frMatch" | "frExt">>) => void;
  selectObject: (o: PcbState["selected"]) => void;
  startTextEdit: () => void;
  setEditText: (v: string) => void;
  stopTextEdit: () => void;
  setNetColor: (hex: string) => void;
  toggleColorPicker: (open?: boolean) => void;
  toggleTextStyle: (k: "b" | "i" | "u") => void;
  setWireLineStyle: (v: string) => void;
  setWireLineWidth: (v: string) => void;
  openManager: (id: Exclude<ManagerId, null>) => void;
  closeManager: () => void;
  setLibView: (v: LibView) => void;
  setLibCommonTab: (v: LibCommonTab) => void;
  setLibFilter: (v: LibFilter) => void;
  setLibVerif: (v: LibVerif) => void;
  setLibPrice: (v: LibPrice) => void;
  setLibCat: (v: { family: string; pkg: string | null } | null) => void;
  setLibSelected: (id: string | null) => void;
  openLibCtx: (e: React.MouseEvent) => void;
  closeLibCtx: () => void;
  toggleFilterExpanded: () => void;
  toggleFilterDropdown: (open?: boolean) => void;
  toggleLayerVis: (name: string) => void;
  toggleLayerLock: (name: string) => void;
  // Canvas viewport
  zoomIn: (focus?: { x: number; y: number }) => void;
  zoomOut: (focus?: { x: number; y: number }) => void;
  zoomReset: () => void;
  /** Fit the view to all in-scope objects, or just the current selection; `drawing` = every object and, on the PCB,
   *  the whole board with its edge (the AI workspace). `pad`: the room left round it, both sides together (80). */
  /** Fit the view. "view" is a read-only view's own fit (the AI workspace): the whole drawing, or — while a
   *  design-check finding is picked (`findingMark`) — the place it is about, never nearer than 28 mm across. */
  zoomFit: (target?: "all" | "selection" | "drawing" | "view", pad?: number) => void;
  /** Fit the view to a box of the drawing (the AI workspace's Jump to section): `pad` as zoomFit's. */
  zoomToBox: (box: { minX: number; minY: number; maxX: number; maxY: number }, pad?: number) => void;
  /** Pick a part and ring it once where it is, the view left as it is (the AI workspace's View on PCB). */
  showPart: (id: string) => void;
  /** Ring a spot of the drawing once (canvas px), as showPart rings a part: where a design-check finding is. */
  probeAt: (x: number, y: number) => void;
  /** Pick a design-check finding: its copper selected, the place it is about framed as a picked part is. */
  selectFinding: (
    ids: string[],
    box: { minX: number; minY: number; maxX: number; maxY: number },
    frame?: boolean,
    about?: FindingAbout,
  ) => void;
  /** Force-write the current document to localStorage now (toolbar Save). */
  /** Drag a panel edge. Clamped by PANEL_LIMITS; view state, so no undo entry. */
  setPanelSize: (which: "left" | "right" | "bottom", px: number) => void;
  saveDoc: () => void;
  /** The same write as saveDoc without its toast, for Save project (the editors' saved
   *  dialog says it instead): true when the board was written, false when the write was
   *  refused, null when no product's board is held. */
  flushDoc: () => boolean | null;
  /** Mirror the PCB view to inspect the board from the bottom (Flip Board). */
  toggleBoardFlip: () => void;
  /** Net highlight — glow every object on `net` (null clears / Unhighlight All). */
  highlightNet: (net: string | null) => void;
  unhighlightAll: () => void;
  /** Electrical Rule Check (schematic) — compute issues + show in the ERC/DRC tab. */
  runErcCheck: () => void;
  /** Design Rule Check (PCB) — compute clearance violations + show in the DRC tab. */
  runDrcCheck: () => void;
  setDesignRules: (cfg: SchRulesConfig) => void;
  setPcbDrcConfig: (cfg: PcbDrcConfig) => void;
  /** Auto-number component designators (R1, C1, U1…) in reading order. */
  reannotate: () => void;
  /** Export a project netlist (.net) — nets → component pins, merged across sheets. */
  exportNetlist: () => void;
  /** Multi-sheet page navigation. */
  prevSheet: () => void;
  nextSheet: () => void;
  gotoSheet: (id: string) => void;
  addSheet: () => void;
  renameSheet: (id: string, name: string) => void;
  deleteSheet: (id: string) => void;
  /** Navigator (Nets/Parts/Objects tabs) helpers. */
  renameNet: (oldName: string, newName: string) => void;
  selectByNet: (net: string) => void;
  removeObjects: (ids: string[]) => void;
  /** Cross Probe — jump from a schematic symbol to its linked PCB footprint. */
  crossProbe: (id: string) => void;
  /** Boolean/Combine on 2+ selected shapes/regions → one real polygon result. */
  combineSelected: (op: "union" | "intersect" | "difference" | "xor") => void;
  /** Edit ▸ Add Chamfer / Add Fillet — real corner geometry on the selection. */
  applyCornerOp: (mode: "chamfer" | "fillet", size: number) => void;
  /** Insert ▸ Suture Vias — stitch a real via lattice into a region / the board. */
  generateSutureVias: (cfg: SutureConfig) => void;
  /** Remove the stitching vias of a region (or every one on the board). */
  removeSutureVias: (groupId: string) => void;
  /** Grab-move: pick up the selection so it follows the cursor (right-click Move). */
  startMoveSelected: () => void;
  /** Answer Move's pick-the-object prompt; true when it consumed the click. */
  pickMoveTarget: (id: string) => boolean;
  /** Drop Move's pick-the-object prompt without moving anything. */
  cancelMovePick: () => void;
  translateMove: (dx: number, dy: number) => void;
  commitMove: () => void;
  cancelMove: () => void;
  setZoom: (z: number, focus?: { x: number; y: number }) => void;
  panBy: (dx: number, dy: number) => void;
  // Toolbar — grid / unit / visibility / transforms / z-order / undo-redo
  setGridSize: (s: string) => void;
  setUnit: (u: string) => void;
  setGridType: (t: GridType) => void;
  /** Grid button click — steps lines → dots → off → lines. */
  toggleGridVisible: () => void;
  rotateSelBy: (deg: number) => void;
  flipSelV: () => void;
  flipSelH: () => void;
  bringFront: () => void;
  sendBack: () => void;
  undo: () => void;
  redo: () => void;
  // Canvas object placement (tools acting on canvas)
  placeObject: (kind: string, x: number, y: number) => void;
  startWire: (kind: string, x: number, y: number) => void;
  finishWire: (x: number, y: number) => void;
  cancelDraft: () => void;
  selectPlaced: (id: string | null, additive?: boolean) => void;
  selectDesignator: (compId: string, sub: "designator" | "name") => void;
  selectMany: (ids: string[]) => void;
  selectAll: () => void;
  deleteSelected: () => void;
  deleteObjectsByCategory: () => void;
  /** Replace the schematic sheet with the built-in current-sense-amp sample. */
  loadSampleSchematic: () => void;
  /** Derive footprints + ratsnest from the schematic and switch to PCB 2D. */
  convertSchematicToPcb: () => void;
  /** #93 — pull schematic changes into the existing board, keeping placement. */
  importChangesFromSchematic: () => void;
  /** #79 — create the board document for a project that has none yet. */
  createPcbDoc: () => void;
  /** #122 — polygon board outline: add a vertex / close / cancel. */
  polyAddPoint: (x: number, y: number) => void;
  polyClose: () => void;
  polyCancel: () => void;
  /** #140 — dim the layers that aren't active, so the active one reads. */
  toggleFocusActiveLayer: () => void;
  /** #110 — show/hide the ratsnest airwires (top toolbar). */
  toggleRatsnest: () => void;
  /** #94/95 — pour every copper region (or the selection) for real. */
  pourRegions: (onlySelected?: boolean) => void;
  /** UIUX-88 — re-pour every copper region on the board in one action. */
  fillAllPlanes: () => void;
  /** UIUX-88 — copper fillets where tracks meet pads/vias. */
  addTeardrops: (onlySelected?: boolean) => void;
  removeTeardrops: () => void;
  /** #94/95 — throw the poured copper away, keeping the outlines. */
  clearPours: () => void;
  /** Turn the ratsnest airwires into copper tracks (simple L-route). */
  /** Auto Routing — the dialog's options, or defaults when called from a menu. */
  autoRoute: (opts?: AutoRouteOpts) => void;
  /** Re-pull the selected track runs along the planner's path (Route ▸ Gloss). */
  glossSelectedTracks: () => void;
  /** Selected tracks → airwires/deleted; nothing selected → all generated copper. */
  unrouteTracks: () => void;
  /** Place a real table object carrying the live BOM (Insert ▸ BOM Table). */
  insertBomTable: () => void;
  /** Assign the current selection to a new group (selects together after). */
  groupSelection: () => void;
  ungroupSelection: () => void;
  /** Widen the selection to every object sharing a group with the current one. */
  selectGroupMembers: () => void;
  /** Open a manual project's PCB editor (Project ▸ Open Project): its
   *  legacy `/project/<slug>/pcb` address resumes the product it was left on. */
  openManualProject: (id: string, slug: string, newWindow?: boolean) => void;
  /**
   * P2-EDITOR-4 — the product whose board this store holds. On a change, in
   * order: the pending autosave is written to the key it was scheduled for;
   * undo/redo, the selection and every open modal are cleared; the new
   * product's document (or the initial one) is loaded and the id counter
   * re-seeded past its `obj_` ids; then the scope is published
   * (`usePcbDocScope`). Null holds no document. `headRowId` is the project's
   * first row — the only one that may adopt the legacy per-project doc.
   * The same scope again is a no-op.
   */
  setDocScope: (scope: EditorScope | null, headRowId?: string) => void;
  /**
   * P2-EDITOR-4 (BUILDLOAD C6) — Load / Restore: when this store holds
   * `scope`, flush its pending save, then clear it, so an old in-memory board
   * can't be saved over the documents about to be written. True when it did.
   */
  releaseScope: (scope: EditorScope) => boolean;
  /** Clear style props on the selection back to defaults. */
  resetObjectStyle: () => void;
  /** Add an empty custom property row to the primary selected object. */
  addCustomProp: () => void;
  moveObject: (id: string, x: number, y: number) => void;
  setObjectField: (id: string, patch: Partial<CanvasObject>) => void;
  setObjectProp: (id: string, key: string, value: unknown) => void;
  setBoardSetting: (key: string, value: unknown) => void;
  setObjectText: (id: string, text: string) => void;
  rotateSelectedPlaced: (deg: number) => void;
  flipSelectedV: () => void;
  flipSelectedH: () => void;
  copySelection: () => void;
  cutSelection: () => void;
  pasteClipboard: () => void;
  startRubberBand: (x: number, y: number) => void;
  updateRubberBand: (x: number, y: number) => void;
  commitRubberBand: (additive: boolean) => void;
  cancelRubberBand: () => void;
  startLasso: (x: number, y: number) => void;
  updateLasso: (x: number, y: number) => void;
  commitLasso: (additive: boolean) => void;
  cancelLasso: () => void;
  // PCB layer stack management
  setActivePcbLayer: (id: string) => void;
  togglePcbLayerVis: (id: string) => void;
  /** Hide or show a layer for looking only (`viewHiddenLayers`); nothing is saved. Null shows every layer again. */
  setViewLayerHidden: (id: string | null, hidden?: boolean) => void;
  togglePcbLayerLock: (id: string) => void;
  setPcbLayerColor: (id: string, color: string) => void;
  setPcbLayerTransparency: (id: string, transparency: number) => void;
  setPcbLayerName: (id: string, name: string) => void;
  setPcbBoard: (patch: Partial<PcbState["pcbBoard"]>) => void;
  // PCB nets (Phase 2)
  addPcbNet: (name: string, color?: string, cls?: string) => void;
  setPcbNetColor: (name: string, color: string) => void;
  setPcbNetClass: (name: string, cls: string) => void;
  removePcbNet: (name: string) => void;
  setPcbDefaults: (patch: Partial<PcbState["pcbDefaults"]>) => void;
  // 2D editor board properties (drive the 2D canvas render)
  setTwoD: (patch: Partial<PcbState["twoD"]>) => void;
  // 3D editor board properties (drive the 3D canvas render)
  setThreeD: (patch: Partial<PcbState["threeD"]>) => void;
  // Schematic right-panel properties
  setSchemBasic: (patch: Partial<PcbState["schemBasic"]>) => void;
  setSchemBorder: (patch: Partial<PcbState["schemBorder"]>) => void;
  toggleSchemTitleShow: () => void;
  toggleSchemTitleField: (key: string, which: "on" | "valueOn") => void;
  setSchemTitleFieldValue: (key: string, value: string) => void;
  toggleSchemSection: (key: keyof PcbState["schemSectionOpen"]) => void;
  // Settings — Phase B
  setHotkey: (id: number, key: string) => void;
  resetHotkeys: () => void;
  toggleDrawingSelected: (id: string) => void;
  setSelectedFont: (font: string) => void;
  setSaveSettings: (patch: Partial<PcbState["saveSettings"]>) => void;
  // System Settings — Phase C
  setSystemSubPage: (sub: PcbState["systemSettings"]["subPage"]) => void;
  setSystemSettings: (patch: Partial<PcbState["systemSettings"]>) => void;
  toggleSystemCategory: (id: string) => void;
  // Property Settings — Phase C
  addPropertyRow: () => void;
  removePropertyRow: (id: string) => void;
  setPropertyRow: (id: string, patch: Partial<PcbState["propertySettings"]["rows"][number]>) => void;
  selectPropertyRow: (id: string | null) => void;
  movePropertyRow: (id: string, dir: -1 | 1) => void;
  // Phase D — deep settings pages
  setSchemSymSubPage: (sub: PcbState["schemSymbolSettings"]["subPage"]) => void;
  setSchemSymGeneral: (patch: Partial<PcbState["schemSymbolSettings"]["general"]>) => void;
  setSchemSymThemeColor: (id: string, color: string) => void;
  setPcbFpSubPage: (sub: PcbState["pcbFootprintSettings"]["subPage"]) => void;
  setPcbFpGeneral: (patch: Partial<PcbState["pcbFootprintSettings"]["general"]>) => void;
  setPcbFpThemeColor: (id: string, color: string) => void;
  setPcbFpGridCart: (patch: Partial<PcbState["pcbFootprintSettings"]["gridCart"]>) => void;
  setPcbFpGridPolar: (patch: Partial<PcbState["pcbFootprintSettings"]["gridPolar"]>) => void;
  setPcbFpTrackWidths: (widths: number[]) => void;
  setPcbFpSnap: (patch: Partial<PcbState["pcbFootprintSettings"]["snap"]>) => void;
  setPanelLibSubPage: (sub: PcbState["panelLibSettings"]["subPage"]) => void;
  setPanelLibGeneral: (patch: Partial<PcbState["panelLibSettings"]["general"]>) => void;
  setPanelLibThemeColor: (id: string, color: string) => void;
  setPanelLibLineStyle: (id: string, style: "Solid" | "Dashed" | "Dotted" | "Dash-Dot") => void;
  setPanelLibStrokeWidth: (id: string, width: number) => void;
  // Phase E — Top toolbar customization
  setToolbarScope: (scope: PcbState["toolbarCustomization"]["scope"]) => void;
  toggleToolbarItem: (scope: PcbState["toolbarCustomization"]["scope"], id: string) => void;
  selectAllToolbarItems: (scope: PcbState["toolbarCustomization"]["scope"]) => void;
  clearAllToolbarItems: (scope: PcbState["toolbarCustomization"]["scope"]) => void;
  resetToolbarCustomization: () => void;
  /** The one Measurement Unit default (settings record), also applied to the
   *  open board — both Setting surfaces call this. */
  setMeasurementUnit: (u: MeasurementUnit) => void;
  /** The default alone, for new boards and parts (Settings › Appearance &
   *  accessibility › Default units): an open board keeps its own unit. */
  setDefaultMeasurementUnit: (u: MeasurementUnit) => void;
  /** A 3D Setting dialog's own fields, saved into the settings record. */
  saveDialogSettings: (patch: PcbState["dialogSettings"]) => void;
  // Phase F — settings export / import + per-page reset
  exportSettingsJson: () => string;
  importSettingsJson: (json: string) => boolean;
  resetSettingsPage: (page: SettingsPage) => void;
  // Phase 3 — PCB Tools manager actions
  addNetClass: () => void;
  removeNetClass: (id: string) => void;
  setNetClassField: (id: string, patch: Partial<NetClass>) => void;
  addDiffPair: () => void;
  removeDiffPair: (id: string) => void;
  setDiffPairField: (id: string, patch: Partial<DiffPair>) => void;
  addEqualLengthGroup: () => void;
  removeEqualLengthGroup: (id: string) => void;
  setEqualLengthField: (id: string, patch: Partial<EqualLengthGroup>) => void;
  addPadPair: () => void;
  removePadPair: (id: string) => void;
  setPadPairField: (id: string, patch: Partial<PadPairGroup>) => void;
  addCopper: () => void;
  removeCopper: (id: string) => void;
  setCopperField: (id: string, patch: Partial<Copper>) => void;
  setTearDrop: (patch: Partial<TearDropSettings>) => void;
  setDrcRuleSeverity: (id: string, severity: DrcRule["severity"]) => void;
  setRemoveUnusedPadOpts: (patch: Partial<PcbState["removeUnusedPadOpts"]>) => void;
  addPcbLayer: () => void;
  removePcbLayer: (id: string) => void;
  movePcbLayer: (id: string, dir: -1 | 1) => void;
  // Phase 5 — IT-692 / IT-569 toolbar additions
  flashToast: (msg: string) => void;
  alignSelectedToGrid: () => void;
  /** Align / distribute the current multi-selection (left/right/top/bottom/hcenter/vcenter/distH/distV). */
  alignSelected: (mode: string) => void;
  /** Move the selection so its bounding-box min on the axis equals `value`. */
  setSelectionPos: (axis: "x" | "y", value: number) => void;
  /** Set every selected object's rotation to an absolute degree. */
  setSelectionRotation: (deg: number) => void;
  // Phase 6 — 2D File / Edit / Export menu helpers
  toggleSnap: () => void;
  setCornerOp: (patch: Partial<PcbState["cornerOp"]>) => void;
  // Phase 7 — Route options
  setRoutingMode: (m: PcbState["routingMode"]) => void;
  setRoutingCorner: (c: PcbState["routingCorner"]) => void;
  setRenderStyle: (v: PcbState["renderStyle"]) => void;
  setRoutingWidth: (w: number) => void;
}

const StateCtx = React.createContext<PcbState | null>(null);
const ActionsCtx = React.createContext<PcbActions | null>(null);
const DocScopeCtx = React.createContext<EditorScope | null>(null);

// Bounding-box centre of a set of placed objects (including wire endpoints).
// This is the pivot for group rotate / flip — so a multi-selection turns and
// mirrors as one unit, not each object spinning in place.
function selCenter(objs: CanvasObject[]): { cx: number; cy: number } {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const o of objs) {
    const pts: Array<[number, number]> = [[o.x, o.y]];
    if (o.endX != null && o.endY != null) pts.push([o.endX, o.endY]);
    for (const [x, y] of pts) {
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
  }
  return { cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
}

// Fields captured by Undo/Redo (the "model" — not transient UI like menu open).
type Snapshot = Pick<
  PcbState,
  | "editText"
  | "netColor"
  | "wireLineStyle"
  | "wireLineWidth"
  | "textStyle"
  | "compRot"
  | "compFlipV"
  | "compFlipH"
  | "compZ"
  | "gridSize"
  | "unit"
  | "schemBasic"
  | "schemBorder"
  | "schemTitleShow"
  | "schemTitleFields"
  | "objects"
  | "selectedIds"
  // Rule sets are model data — an accidental delete in the Net-Class or
  // Pad-Pair dialog has to be undoable like anything else on the board.
  | "pcbNetClasses"
  | "pcbEqualLength"
  | "pcbPadPairs"
  | "pcbDiffPairs"
>;

const SNAP_KEYS: (keyof Snapshot)[] = [
  "editText",
  "netColor",
  "wireLineStyle",
  "wireLineWidth",
  "textStyle",
  "compRot",
  "compFlipV",
  "compFlipH",
  "compZ",
  "gridSize",
  "unit",
  "schemBasic",
  "schemBorder",
  "schemTitleShow",
  "schemTitleFields",
  "objects",
  "selectedIds",
  "pcbNetClasses",
  "pcbEqualLength",
  "pcbPadPairs",
  "pcbDiffPairs",
];

function snap(s: PcbState): Snapshot {
  const out = {} as Snapshot;
  for (const k of SNAP_KEYS) {
    // @ts-expect-error — TS can't narrow heterogeneous key writes here, runtime is correct.
    out[k] = s[k];
  }
  return out;
}

// ── Document persistence ────────────────────────────────────────────────
// The user's actual work (placed objects, board dims, 2D/3D settings) is a
// "document" persisted to localStorage, one per PRODUCT (P2-EDITOR-3):
// `ideeza:pcb:doc:<projectId>:<productId>`, which the store learns from
// `setDocScope` — never from `ideeza:manual:active`. This provider sits at
// the app root and outlives every route, so it holds no document until an
// editor route names one (P2-EDITOR-4, v1 COR-94/104), and each debounced
// save carries the key it was made for. UI flags (menus, panels, zoom) are
// not part of the document and reset with it.

/** Debounce for the autosave. */
const SAVE_DELAY_MS = 300;

/** The browser's storage, or null where site data is blocked (reading the
 *  accessor itself throws there). */
function docStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const sameScope = (a: EditorScope | null, b: EditorScope | null) =>
  a === b || (!!a && !!b && a.projectId === b.projectId && a.productId === b.productId);

/** Project ▸ Open Project's list: the projects that exist, newest first. */
function readRecentProjects(): PcbState["recentProjects"] {
  try {
    // Same key the manual-projects provider writes.
    const arr = JSON.parse(window.localStorage.getItem("ideeza:manual:projects") || "null");
    if (!Array.isArray(arr)) return [];
    return arr
      .filter((p): p is { id: string; slug: string; name: string; updatedAt?: number } =>
        !!p && typeof p.id === "string" && typeof p.slug === "string" && typeof p.name === "string")
      .map((p) => ({ id: p.id, slug: p.slug, name: p.name, updatedAt: typeof p.updatedAt === "number" ? p.updatedAt : 0 }))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

/** The settings record's fields of a state: they are global, so a board
 *  switch or a project delete never resets them. */
function settingsFieldsOf(s: PcbState): AppSettingsFields & Pick<PcbState, "appSettingsLoaded"> {
  const out = {} as Record<string, unknown>;
  for (const k of OVERLAY_KEYS) out[k] = s[k];
  return {
    ...(out as Pick<PcbState, (typeof OVERLAY_KEYS)[number]>),
    measurementUnit: s.measurementUnit,
    dialogSettings: s.dialogSettings,
    appSettingsLoaded: s.appSettingsLoaded,
  };
}

/** The only clock read in this module — save stamps. */
const stamp = () => Date.now();

type PcbDoc = Pick<
  PcbState,
  | "objects"
  | "pcbBoard"
  | "twoD"
  | "threeD"
  | "gridSize"
  | "gridType"
  | "unit"
  | "snapEnabled"
  | "designRules"
  | "pcbDrcConfig"
  | "pcbLayers"
  | "pcbNets"
  | "pcbDefaults"
  | "boardSettings"
  | "panelSizes"
  // Rule sets that really drive the DRC (net classes, length groups, pad pairs,
  // diff pairs) plus the routing policy that changes what geometry a draft
  // commits. These were session-only while the dialogs said "saved as you go",
  // so a reload silently cleared the rules and the board reported clean.
  | "pcbNetClasses"
  | "pcbEqualLength"
  | "pcbPadPairs"
  | "pcbDiffPairs"
  | "routingMode"
  | "routingCorner"
  | "renderStyle"
  // The schematic's sheet: its name, border, title block and the sheet info written in it. Session-only before, so
  // a sheet's title or author was lost on a reload and Save in the AI workspace saw nothing to keep.
  | "schemBasic"
  | "schemBorder"
  | "schemTitleShow"
  | "schemTitleFields"
>;

/** Every field the document is made of. */
const DOC_FIELDS: readonly (keyof PcbDoc)[] = [
  "objects", "pcbBoard", "twoD", "threeD", "gridSize", "gridType", "renderStyle", "unit",
  "snapEnabled", "designRules", "pcbDrcConfig", "pcbLayers", "pcbNetClasses", "pcbEqualLength",
  "pcbPadPairs", "pcbDiffPairs", "routingMode", "routingCorner", "pcbNets", "pcbDefaults",
  "boardSettings", "panelSizes", "schemBasic", "schemBorder", "schemTitleShow", "schemTitleFields",
];

/** The document a state holds — what one save writes. */
function docOf(s: PcbState): PcbDoc {
  const doc = {} as Record<keyof PcbDoc, unknown>;
  for (const k of DOC_FIELDS) doc[k] = s[k];
  return doc as PcbDoc;
}

// Rebuild a safe document from persisted storage — stale or hand-edited data
// must never crash the editor.
function sanitizePcbDoc(raw: unknown): Partial<PcbDoc> | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const out: Partial<PcbDoc> = {};
  if (Array.isArray(r.objects)) {
    out.objects = r.objects.filter(
      (o): o is PcbState["objects"][number] =>
        typeof o === "object" &&
        o !== null &&
        typeof (o as { id?: unknown }).id === "string" &&
        typeof (o as { kind?: unknown }).kind === "string" &&
        typeof (o as { x?: unknown }).x === "number" &&
        typeof (o as { y?: unknown }).y === "number",
    );
  }
  const b = r.pcbBoard as { width?: unknown; height?: unknown } | undefined;
  if (
    typeof b === "object" &&
    b !== null &&
    typeof b.width === "number" &&
    b.width > 0 &&
    typeof b.height === "number" &&
    b.height > 0
  ) {
    out.pcbBoard = { width: b.width, height: b.height };
  }
  // Settings objects: shallow-merge over defaults so missing/new fields keep
  // their default values instead of becoming undefined.
  if (typeof r.twoD === "object" && r.twoD !== null) {
    out.twoD = { ...initialState.twoD, ...(r.twoD as Partial<PcbState["twoD"]>) };
  }
  if (typeof r.threeD === "object" && r.threeD !== null) {
    out.threeD = { ...initialState.threeD, ...(r.threeD as Partial<PcbState["threeD"]>) };
  }
  // Panel sizes: clamp on the way in, so a hand-edited document can't hide a
  // panel or push the canvas off screen.
  if (typeof r.panelSizes === "object" && r.panelSizes !== null) {
    const ps = r.panelSizes as Record<string, unknown>;
    const clamp = (v: unknown, k: "left" | "right" | "bottom") =>
      typeof v === "number" && Number.isFinite(v)
        ? Math.round(Math.min(PANEL_LIMITS[k].max, Math.max(PANEL_LIMITS[k].min, v)))
        : initialState.panelSizes[k];
    out.panelSizes = { left: clamp(ps.left, "left"), right: clamp(ps.right, "right"), bottom: clamp(ps.bottom, "bottom") };
  }
  // Rule sets: keep only well-formed rows, so a hand-edited document can't
  // crash the DRC phases that now read them.
  const named = (v: unknown) =>
    Array.isArray(v) ? v.filter((x) => !!x && typeof (x as { name?: unknown }).name === "string") : null;
  const nc = named(r.pcbNetClasses); if (nc) out.pcbNetClasses = nc as PcbState["pcbNetClasses"];
  const el = named(r.pcbEqualLength); if (el) out.pcbEqualLength = el as PcbState["pcbEqualLength"];
  const pp = named(r.pcbPadPairs); if (pp) out.pcbPadPairs = pp as PcbState["pcbPadPairs"];
  const dp = named(r.pcbDiffPairs); if (dp) out.pcbDiffPairs = dp as PcbState["pcbDiffPairs"];
  if (r.routingMode === "ignore" || r.routingMode === "walkaround" || r.routingMode === "push") out.routingMode = r.routingMode;
  // UIUX-91 — the six corner styles, with the old three-value ids migrated.
  const CORNER_OLD: Record<string, PcbState["routingCorner"]> = { any: "lineFree", "45": "line45", "90": "line90" };
  if (typeof r.routingCorner === "string") {
    const c = CORNER_OLD[r.routingCorner] ?? r.routingCorner;
    if (CORNER_STYLES.some((x) => x.id === c)) out.routingCorner = c as PcbState["routingCorner"];
  }
  if (typeof r.gridSize === "string") out.gridSize = r.gridSize;
  if (r.gridType === "lines" || r.gridType === "dots" || r.gridType === "none") out.gridType = r.gridType;
  if (r.renderStyle === "normal" || r.renderStyle === "outline") out.renderStyle = r.renderStyle;
  if (typeof r.unit === "string") out.unit = r.unit;
  if (typeof r.snapEnabled === "boolean") out.snapEnabled = r.snapEnabled;
  // Design rules: accept a well-formed config, else fall back to defaults so a
  // stale/partial blob can't break ERC.
  const dr = r.designRules as Partial<SchRulesConfig> | undefined;
  if (dr && typeof dr === "object" && Array.isArray(dr.Net) && Array.isArray(dr.pinMatrix) && typeof dr.pinCheckEnabled === "boolean") {
    out.designRules = { ...defaultSchRulesConfig(), ...(dr as SchRulesConfig) };
  }
  // Tuned PCB DRC config — a well-formed config (clearance array) or null.
  if (r.pcbDrcConfig === null) out.pcbDrcConfig = null;
  else if (typeof r.pcbDrcConfig === "object" && Array.isArray((r.pcbDrcConfig as { clearance?: unknown }).clearance)) {
    out.pcbDrcConfig = r.pcbDrcConfig as PcbState["pcbDrcConfig"];
  }
  // Layer stack, net colors, place defaults, board settings — keep in-session
  // edits (colors / visibility / lock / track width …) across reloads.
  if (Array.isArray(r.pcbLayers)) {
    const ls = r.pcbLayers.filter(
      (l): l is PcbState["pcbLayers"][number] =>
        typeof l === "object" && l !== null && typeof (l as { id?: unknown }).id === "string" && typeof (l as { name?: unknown }).name === "string",
    );
    if (ls.length) out.pcbLayers = ls;
  }
  if (Array.isArray(r.pcbNets)) {
    out.pcbNets = r.pcbNets.filter(
      (n): n is PcbState["pcbNets"][number] => typeof n === "object" && n !== null && typeof (n as { name?: unknown }).name === "string",
    );
  }
  if (typeof r.pcbDefaults === "object" && r.pcbDefaults !== null) {
    out.pcbDefaults = { ...initialState.pcbDefaults, ...(r.pcbDefaults as Partial<PcbState["pcbDefaults"]>) };
  }
  if (typeof r.boardSettings === "object" && r.boardSettings !== null) {
    out.boardSettings = { ...(initialState.boardSettings ?? {}), ...(r.boardSettings as Record<string, unknown>) };
  }
  // The sheet: shallow-merged over the defaults; the title block's fields kept by key in the default order, so a
  // stale or hand-edited list can't drop or reorder a row.
  if (typeof r.schemBasic === "object" && r.schemBasic !== null) {
    out.schemBasic = { ...initialState.schemBasic, ...(r.schemBasic as Partial<PcbState["schemBasic"]>) };
  }
  if (typeof r.schemBorder === "object" && r.schemBorder !== null) {
    out.schemBorder = { ...initialState.schemBorder, ...(r.schemBorder as Partial<PcbState["schemBorder"]>) };
  }
  if (typeof r.schemTitleShow === "boolean") out.schemTitleShow = r.schemTitleShow;
  if (Array.isArray(r.schemTitleFields)) {
    const saved = r.schemTitleFields as Array<Record<string, unknown> | null>;
    out.schemTitleFields = initialState.schemTitleFields.map((f) => {
      const x = saved.find((it) => !!it && it.key === f.key);
      if (!x) return f;
      return {
        ...f,
        on: typeof x.on === "boolean" ? x.on : f.on,
        valueOn: typeof x.valueOn === "boolean" ? x.valueOn : f.valueOn,
        value: typeof x.value === "string" ? x.value : f.value,
      };
    });
  }
  return out;
}

export function PcbProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<PcbState>(initialState);
  const stateRef = React.useRef(state);
  React.useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // Undo/redo stacks of "model" snapshots. Kept outside React state to avoid
  // re-renders when history mutates.
  const historyRef = React.useRef<{ past: Snapshot[]; future: Snapshot[] }>({
    past: [],
    future: [],
  });
  const MAX_HISTORY = 50;
  // Monotonic ID generator for placed canvas objects.
  const objIdCounter = React.useRef(1);
  // Snapshot captured when a grab-move starts, so the whole move commits/undoes
  // as ONE history step (live translation uses plain merge, no per-frame history).
  const moveOrigRef = React.useRef<Snapshot | null>(null);

  // ── The product this board belongs to (P2-EDITOR-4) ──────────────────
  // `held` is where this board's saves land: the scope, and the key plus the
  // legacy key its first write moves (adopt-once, P2-EDITOR-3). `docScope`
  // publishes it, so the editor route mounts only once the store holds the
  // product in its URL. `loaded` is the document as it was just read — its
  // own "change" is not a save.
  const heldRef = React.useRef<{ scope: EditorScope; handle: DocHandle } | null>(null);
  const [docScope, setDocScopeState] = React.useState<EditorScope | null>(null);
  const loadedRef = React.useRef<PcbDoc | null>(null);

  // One debounced save, carrying the key it was made for: a flush after a
  // switch writes the old board to the old product, never the new one.
  const [saveQueue] = React.useState(
    () =>
      new DocSaveQueue<DocHandle, PcbDoc>(
        SAVE_DELAY_MS,
        (handle, doc) => {
          const storage = docStorage();
          return !!storage && writeEditorDoc(handle, JSON.stringify(doc), storage);
        },
        { set: (fn, ms) => window.setTimeout(fn, ms), clear: (t) => window.clearTimeout(t as number) },
        (handle, ok) => {
          // Only the board on screen reports its save; a flushed earlier
          // product's has no chip left to update.
          if (heldRef.current?.handle !== handle) return;
          setState((s) => (ok ? { ...s, saveState: "saved", lastSavedAt: stamp() } : { ...s, saveState: "failed" }));
          // The editors' one save status (lib/manual/save-status.ts); Retry writes the board again.
          reportSave("pcb", ok, () => actions.flushDoc() === true);
        },
      ),
  );

  // The project list (Project ▸ Open Project) is the one thing read on mount.
  // No document is: until an editor route names a product there is none.
  React.useEffect(() => {
    const recentProjects = readRecentProjects();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one read of an external store on mount
    if (recentProjects.length) setState((s) => ({ ...s, recentProjects }));
  }, []);

  // The editor's settings record (`ideeza:pcb:appSettings`, D12): read once on
  // mount — after hydration, so server and client render the same defaults —
  // and written back whenever one of its fields changes. Nothing is written
  // until it has been read, so the defaults can't overwrite a saved record;
  // the first write after the read is what moves a v1 record to v2.
  React.useEffect(() => {
    const saved = readPcbAppSettings(docStorage());
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one read of an external store on mount
    setState((s) => (s.appSettingsLoaded ? s : { ...s, ...appSettingsPatch(saved), appSettingsLoaded: true }));
  }, []);
  React.useEffect(() => {
    if (!state.appSettingsLoaded) return;
    const ok = writePcbAppSettings(appSettingsOf(state), docStorage());
    reportWrite(PCB_APP_SETTINGS_KEY, ok);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the record's fields, listed one by one
  }, [
    state.appSettingsLoaded,
    state.measurementUnit,
    state.dialogSettings,
    state.systemSettings,
    state.propertySettings,
    state.hotkeys,
    state.drawings,
    state.fonts,
    state.saveSettings,
    state.schemSymbolSettings,
    state.pcbFootprintSettings,
    state.panelLibSettings,
    state.toolbarCustomization,
  ]);

  // Debounced save — placing/dragging mutates objects frequently; one write
  // per pause keeps localStorage churn (and JSON serialization) off the
  // interaction path. Nothing is saved without a held product, and the
  // document as just loaded isn't saved back.
  React.useEffect(() => {
    const held = heldRef.current;
    if (!held || !docScope) return;
    const doc = docOf(state);
    const loaded = loadedRef.current;
    if (loaded && DOC_FIELDS.every((k) => loaded[k] === doc[k])) return;
    loadedRef.current = null;
    saveQueue.schedule(held.handle, doc);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the document fields, listed one by one
  }, [
    docScope,
    saveQueue,
    state.objects,
    state.pcbNetClasses,
    state.pcbEqualLength,
    state.pcbPadPairs,
    state.pcbDiffPairs,
    state.routingMode,
    state.routingCorner,
    state.pcbBoard,
    state.twoD,
    state.threeD,
    state.gridSize,
    state.gridType,
    state.renderStyle,
    state.unit,
    state.snapEnabled,
    state.designRules,
    state.pcbDrcConfig,
    state.pcbLayers,
    state.pcbNets,
    state.pcbDefaults,
    state.boardSettings,
    state.panelSizes,
  ]);

  // Leaving the page (a full navigation, a closed tab, a phone app switch)
  // writes the pending save instead of dropping its last 300 ms.
  React.useEffect(() => {
    const flush = () => void saveQueue.flush();
    const onHidden = () => {
      if (document.visibilityState === "hidden") saveQueue.flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onHidden);
      saveQueue.flush();
    };
  }, [saveQueue]);

  // A deleted project's documents are gone (COR-92): a save still pending for
  // it would re-create one, so it is dropped unwritten, and the board with it.
  React.useEffect(
    () =>
      onProjectDeleted((id) => {
        if (heldRef.current?.scope.projectId !== id) return;
        saveQueue.cancel();
        heldRef.current = null;
        loadedRef.current = null;
        historyRef.current = { past: [], future: [] };
        moveOrigRef.current = null;
        setState((s) => ({ ...initialState, ...settingsFieldsOf(s), recentProjects: s.recentProjects.filter((p) => p.id !== id) }));
        setDocScopeState(null);
      }),
    [saveQueue],
  );

  // Keys the persisted document is made of — a patch touching one of these means
  // a write is pending, which is how the save chip knows to say "Saving…".
  const DOC_KEY_SET = React.useMemo(
    () => new Set<string>([
      "objects", "pcbBoard", "twoD", "threeD", "gridSize", "gridType", "renderStyle", "unit",
      "snapEnabled", "designRules", "pcbDrcConfig", "pcbLayers", "pcbNets",
      "pcbDefaults", "boardSettings", "panelSizes", "schemBasic", "schemBorder", "schemTitleShow", "schemTitleFields",
    ]),
    [],
  );

  const merge = React.useCallback<Merge>((patch) => {
    setState((s) => {
      const part = typeof patch === "function" ? patch(s) : patch;
      const dirty = Object.keys(part).some((k) => DOC_KEY_SET.has(k));
      return { ...s, ...part, ...(dirty ? { saveState: "saving" as const } : null) };
    });
  }, [DOC_KEY_SET]);

  // Capture the *current* state into history.past before applying a model-changing
  // patch. Clears future (standard undo behavior).
  const mergeWithHistory = React.useCallback<Merge>(
    (patch) => {
      const before = stateRef.current;
      const beforeSnap = snap(before);
      setState((s) => {
        const part = typeof patch === "function" ? patch(s) : patch;
        const dirty = Object.keys(part).some((k) => DOC_KEY_SET.has(k));
        const next = { ...s, ...part, ...(dirty ? { saveState: "saving" as const } : null) };
        const changed = SNAP_KEYS.some((k) => beforeSnap[k] !== snap(next)[k]);
        if (changed) {
          historyRef.current.past.push(beforeSnap);
          if (historyRef.current.past.length > MAX_HISTORY) {
            historyRef.current.past.shift();
          }
          historyRef.current.future = [];
        }
        return next;
      });
    },
    [DOC_KEY_SET],
  );

  const actions = React.useMemo<PcbActions>(() => {
    return {
      merge,
      toggleMenu: (id) =>
        merge((s) => ({ openMenu: s.openMenu === id ? null : id, ctx: null })),
      closeAll: () => merge({ openMenu: null, ctx: null }),
      setMode: (m, opts) => {
        // Edit manually from IDEEZA AI on one part (mode-lock.ts): the other part stays shut.
        if (!modeAllowed(m)) {
          const why = modeLockReason();
          if (why) actions.flashToast(why);
          return;
        }
        const s = stateRef.current;
        // First Schematic → PCB entry: the tab IS the hand-off, but it does not
        // convert behind your back — it opens the confirm dialog, which lists
        // exactly what the convert will place. Confirm runs it and lands on the
        // board; Cancel leaves the sheet alone. Once a layout exists the tab
        // just switches (nothing to convert), and Design ▸ Generate PCB is the
        // deliberate re-sync.
        if (opts?.ask !== false && (m === "pcb" || m === "2d") && s.mode === "schematic") {
          const hasLayout = s.objects.some(
            (o) => o.props?.gen === "convert" || o.props?.gen === "route",
          );
          if (!hasLayout && convertSchematicToPcb(s.objects, s.schematicSheets).objects.length > 0) {
            merge({ modal: "convertConfirm", pendingMode: m, openMenu: null, ctx: null });
            return;
          }
        }
        merge({ mode: m, openMenu: null, ctx: null });
      },
      openSettings: (page) =>
        merge({ settingsOpen: true, settingsPage: page ?? "system", openMenu: null }),
      closeSettings: () => merge({ settingsOpen: false }),
      setSettingsPage: (page) => merge({ settingsPage: page }),
      pcb3dFit: () => merge((s) => ({ pcb3d: { ...s.pcb3d, fitNonce: s.pcb3d.fitNonce + 1 } })),
      pcb3dPreset: (view) =>
        merge((s) => ({ pcb3d: { ...s.pcb3d, preset: view, presetNonce: s.pcb3d.presetNonce + 1 } })),
      pcb3dToggleProjection: () =>
        merge((s) => ({
          pcb3d: {
            ...s.pcb3d,
            projection: s.pcb3d.projection === "perspective" ? "orthographic" : "perspective",
          },
        })),
      pcb3dToggleExplode: () => merge((s) => ({ pcb3d: { ...s.pcb3d, explode: !s.pcb3d.explode } })),
      pcb3dZoomBy: (factor) =>
        merge((s) => ({ pcb3d: { ...s.pcb3d, zoomStep: factor, zoomNonce: s.pcb3d.zoomNonce + 1 } })),
      pcb3dSetZoom: (zoom) => {
        if (Math.round(zoom * 100) === Math.round(stateRef.current.pcb3d.zoom * 100)) return;
        merge((s) => ({ pcb3d: { ...s.pcb3d, zoom } }));
      },
      export3dPng: () => {
        // Capture the WebGL 3D canvas (preserveDrawingBuffer is on) → PNG.
        const cvs = Array.from(document.querySelectorAll("canvas")) as HTMLCanvasElement[];
        const c = cvs.sort((a, b) => b.width * b.height - a.width * a.height)[0];
        if (!c) { actions.flashToast("3D view not ready"); return; }
        try {
          downloadDataUrl("pcb-3d.png", c.toDataURL("image/png"));
          actions.flashToast("Exported pcb-3d.png");
        } catch {
          actions.flashToast("PNG capture blocked by the browser");
        }
      },
      exportGlb: () => {
        const s = stateRef.current;
        if (!s.objects.some((o) => o.scope === "pcb")) {
          actions.flashToast("No board yet — generate the PCB first");
          return;
        }
        actions.flashToast("Building 3D model…");
        import("./glb-export")
          .then(({ exportBoardGltf }) => exportBoardGltf(s, true))
          .then((buf) => {
            downloadBlob("board.glb", buf as ArrayBuffer, "model/gltf-binary");
            actions.flashToast("Exported board.glb");
          })
          .catch(() => actions.flashToast("GLB export failed"));
      },
      addObjects: (objs) => {
        if (objs.length === 0) return;
        mergeWithHistory((s) => ({ objects: [...s.objects, ...objs], selectedIds: objs.map((o) => o.id) }));
      },
      toggleDrcMarkers: () => merge((s) => ({ drcMarkers: !s.drcMarkers })),
      focusIssue: (i) => {
        const s = stateRef.current;
        if (i === null) { merge({ focusedIssue: null }); return; }
        const list = s.mode === "schematic" ? s.ercResults : s.pcbDrcResults;
        const it = list[i];
        // Show the results next to the marker. (clickBottomTab toggles when the
        // tab is already active, which would close the panel here.)
        merge({ focusedIssue: i, drcMarkers: true, bottomTab: "drc", bottomOpen: true });
        // Centre the viewport on the finding when it carries a position. The
        // canvas measures itself — the old `innerWidth - 660` / `innerHeight -
        // 200` guesses assumed fixed panels, so a dragged panel or an open
        // bottom drawer put the finding off-centre or off-screen.
        if (it && typeof it.x === "number" && typeof it.y === "number") {
          const el = typeof document !== "undefined" ? document.querySelector("[data-canvas-wrapper]") : null;
          const box = el?.getBoundingClientRect();
          const vw = box?.width ?? 780;
          const vh = box?.height ?? 700;
          merge({ pan: { x: vw / 2 - it.x * s.zoom, y: vh / 2 - it.y * s.zoom } });
        }
      },
      addImportedModel: (m) =>
        merge((s) => ({ importedModels: [...s.importedModels, m] })),
      removeImportedModel: (id) => {
        dropImportedGroup(id);
        merge((s) => ({ importedModels: s.importedModels.filter((m) => m.id !== id) }));
      },
      openModal: (m) => merge({ modal: m, openMenu: null, ctx: null }),
      openPicker: (tab) => merge({ modal: "devicePicker", pickerTab: tab, openMenu: null, ctx: null }),
      closeModal: () => merge({ modal: null }),
      toggleDelObj: (n) =>
        merge((s) => ({ delObj: { ...s.delObj, [n]: !s.delObj[n as keyof typeof s.delObj] } })),
      toggleDelAll: () =>
        merge((s) => {
          const on = DEL_OBJ_NAMES.every((n) => s.delObj[n]);
          const next = {} as PcbState["delObj"];
          DEL_OBJ_NAMES.forEach((n) => (next[n] = !on));
          return { delObj: next };
        }),
      setArr: (k, v) => merge((s) => ({ arr: { ...s.arr, [k]: v } })),
      setTbl: (k, v) => merge((s) => ({ tbl: { ...s.tbl, [k]: v } })),
      startFloatDrag: (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        const sx = e.clientX;
        const sy = e.clientY;
        const ox = stateRef.current.floatPos.x;
        const oy = stateRef.current.floatPos.y;
        const move = (ev: MouseEvent) =>
          merge({
            floatPos: {
              x: Math.max(0, ox + ev.clientX - sx),
              y: Math.max(0, oy + ev.clientY - sy),
            },
          });
        const up = () => {
          document.removeEventListener("mousemove", move);
          document.removeEventListener("mouseup", up);
        };
        document.addEventListener("mousemove", move);
        document.addEventListener("mouseup", up);
      },
      setLeftMain: (k) => merge({ leftMain: k }),
      setLeftSub: (k) => merge({ leftSub: k }),
      setNetSub: (k) => merge({ netSub: k }),
      setCompSub: (k) => merge({ compSub: k }),
      setRightTab: (k) => merge({ rightTab: k }),
      clickBottomTab: (k) =>
        merge((s) => ({
          bottomTab: k,
          bottomOpen: s.bottomTab === k ? !s.bottomOpen : true,
        })),
      runFind: (matches) => merge({ findResults: matches, bottomTab: "find", bottomOpen: true }),
      clearFind: () => merge({ findResults: [] }),
      closeBottom: () => merge({ bottomOpen: false }),
      toggleBottom: () => merge((s) => ({ bottomOpen: !s.bottomOpen })),
      // Arming any tool clears the Polygon-Pour intent — only armPolygonPour
      // sets it, and it must not leak into the next polygon you draw.
      setTool: (t) => merge({ tool: t, placeText: null, pourOnClose: false }),
      armPolygonPour: () => merge({ tool: areaTool("polygon", "polygon"), placeText: null, pourOnClose: true }),
      // UIUX-95 — draw the area (or the fence path) the vias follow, then the
      // stitching dialog opens on that shape.
      armSutureShape: (shape) => {
        merge({ tool: sutureTool(shape), placeText: null, pourOnClose: false, sutureShape: null, draftPoly: null, openMenu: null, ctx: null });
        actions.flashToast(
          shape === "line"
            ? "Click along the fence path — Enter or double-click finishes"
            : shape === "polygon"
            ? "Click the area's corners — Enter or double-click closes it"
            : "Drag the rectangle to stitch",
        );
      },
      setToolAs: (t, text) => merge({ tool: t, placeText: text }),
      setSelectedTree: (label) => merge({ selectedTree: label }),
      toggleExpanded: (label) =>
        merge((s) => ({ expanded: { ...s.expanded, [label]: !s.expanded[label] } })),
      toggleExpandedKey: (key) =>
        merge((s) => ({ expanded: { ...s.expanded, [key]: s.expanded[key] === false ? true : false } })),
      toggleView: (label) =>
        merge((s) => ({ viewTog: { ...s.viewTog, [label]: !s.viewTog[label] } })),
      setView: (label, on) =>
        merge((s) => (s.viewTog[label] === on ? {} : { viewTog: { ...s.viewTog, [label]: on } })),
      openCanvasCtx: (e) => {
        e.preventDefault();
        // The menu lives inside `.pcb-app` (position:fixed, inset:0), so its
        // absolute top/left ARE viewport coordinates — anchor it right at the
        // cursor. (The old +366/+225 constants assumed a fixed panel/toolbar
        // layout and dropped the menu ~117px below the pointer.) The
        // ContextMenu's own layout effect then clamps it inside the viewport.
        const x = e.clientX, y = e.clientY;
        merge({ ctx: true, openMenu: null, ctxX: `${x}px`, ctxY: `${y}px` });
      },
      setAnnot: (patch) => merge((s) => ({ annot: { ...s.annot, ...patch } })),
      setFr: (patch) => merge(patch),
      selectObject: (o) => merge({ selected: o, editingText: false, colorPickerOpen: false }),
      startTextEdit: () => merge({ selected: "comp", editingText: true }),
      setEditText: (v) => merge({ editText: v }),
      stopTextEdit: () => merge({ editingText: false }),
      setNetColor: (hex) => merge({ netColor: hex }),
      toggleColorPicker: (open) => merge((s) => ({ colorPickerOpen: open ?? !s.colorPickerOpen })),
      toggleTextStyle: (k) => merge((s) => ({ textStyle: { ...s.textStyle, [k]: !s.textStyle[k] } })),
      setWireLineStyle: (v) => merge({ wireLineStyle: v }),
      setWireLineWidth: (v) => merge({ wireLineWidth: v }),
      openManager: (id) => merge({ manager: id, openMenu: null, ctx: null }),
      closeManager: () => merge({ manager: null }),
      setLibView: (v) => merge({ libView: v, libSelected: null, libCtx: null }),
      setLibCommonTab: (v) => merge({ libCommonTab: v }),
      setLibFilter: (v) => merge({ libFilter: v }),
      setLibVerif: (v) => merge({ libVerif: v }),
      setLibPrice: (v) => merge({ libPrice: v }),
      setLibCat: (v) => merge({ libCat: v, libSelected: null }),
      setLibSelected: (id) => merge({ libSelected: id }),
      openLibCtx: (e) => {
        e.preventDefault();
        merge({ libCtx: { x: `${e.clientX}px`, y: `${e.clientY}px` } });
      },
      closeLibCtx: () => merge({ libCtx: null }),
      toggleFilterExpanded: () => merge((s) => ({ filterExpanded: !s.filterExpanded })),
      toggleFilterDropdown: (open) => merge((s) => ({ filterDropdownOpen: open ?? !s.filterDropdownOpen })),
      toggleLayerVis: (name) =>
        merge((s) => ({ layerVis: { ...s.layerVis, [name]: s.layerVis[name] === false ? true : false } })),
      toggleLayerLock: (name) =>
        merge((s) => ({ layerLock: { ...s.layerLock, [name]: !s.layerLock[name] } })),
      setZoom: (z, focus) =>
        merge((s) => {
          const next = clampZoom(z);
          if (next === s.zoom) return {};
          if (!focus) return { zoom: next };
          // keep the focus point fixed while scaling: (focus - pan) / oldZoom == (focus - newPan) / newZoom
          const k = next / s.zoom;
          return {
            zoom: next,
            pan: {
              x: focus.x - (focus.x - s.pan.x) * k,
              y: focus.y - (focus.y - s.pan.y) * k,
            },
          };
        }),
      zoomIn: (focus) =>
        merge((s) => {
          const next = clampZoom(s.zoom * ZOOM_STEP);
          if (next === s.zoom) return {};
          if (!focus) return { zoom: next };
          const k = next / s.zoom;
          return {
            zoom: next,
            pan: {
              x: focus.x - (focus.x - s.pan.x) * k,
              y: focus.y - (focus.y - s.pan.y) * k,
            },
          };
        }),
      zoomOut: (focus) =>
        merge((s) => {
          const next = clampZoom(s.zoom / ZOOM_STEP);
          if (next === s.zoom) return {};
          if (!focus) return { zoom: next };
          const k = next / s.zoom;
          return {
            zoom: next,
            pan: {
              x: focus.x - (focus.x - s.pan.x) * k,
              y: focus.y - (focus.y - s.pan.y) * k,
            },
          };
        }),
      zoomReset: () => merge({ zoom: 1, pan: { x: 0, y: 0 } }),
      // Real fit: measure the canvas viewport, compute the bounding box of the
      // in-scope objects (or the selection), then set zoom + pan so the box is
      // centred with padding. Falls back to a reset when there's nothing to fit.
      zoomFit: (target = "all", room = 80) =>
        merge((s) => {
          const el = typeof document !== "undefined" ? (document.querySelector("[data-canvas-wrapper]") as HTMLElement | null) : null;
          const W = el?.clientWidth ?? 900;
          const H = el?.clientHeight ?? 600;
          const mark = target === "view" && s.findingMark && s.findingMark.ids === s.selectedIds ? s.findingMark.box : null;
          if (mark) {
            const half = 140; // never nearer than 28 mm across, so what is round it stays in view
            const hw = Math.max(half, (mark.maxX - mark.minX) / 2);
            const hh = Math.max(half, (mark.maxY - mark.minY) / 2);
            const zoom = Math.max(0.1, Math.min(4, Math.min((W - room) / (hw * 2), (H - room) / (hh * 2))));
            const mx = (mark.minX + mark.maxX) / 2, my = (mark.minY + mark.maxY) / 2;
            return { zoom, pan: { x: W / 2 - mx * zoom, y: H / 2 - my * zoom } };
          }
          const fitTo = target === "view" ? "drawing" : target;
          const modeScope = s.mode === "schematic" ? "schematic" : "pcb";
          let objs = s.objects.filter((o) => !o.scope || o.scope === modeScope);
          if (fitTo === "selection" && s.selectedIds.length > 0) {
            objs = objs.filter((o) => s.selectedIds.includes(o.id));
          }
          const withBoard = fitTo === "drawing" && modeScope === "pcb";
          const withSheet = fitTo === "drawing" && modeScope === "schematic" && s.schemBorder.show;
          if (objs.length === 0 && !withBoard && !withSheet) return { zoom: 1, pan: { x: 0, y: 0 } };
          const M = 20; // glyph half-extent so symbols aren't clipped at the edge
          let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
          for (const o of objs) {
            const xs = [o.x, o.endX ?? o.x];
            const ys = [o.y, o.endY ?? o.y];
            minX = Math.min(minX, ...xs); maxX = Math.max(maxX, ...xs);
            minY = Math.min(minY, ...ys); maxY = Math.max(maxY, ...ys);
          }
          minX -= M; minY -= M; maxX += M; maxY += M;
          if (withBoard) {
            // The board as pcb-canvas.tsx draws it: from (60, 60), its own size.
            minX = Math.min(minX, 60); minY = Math.min(minY, 60);
            maxX = Math.max(maxX, 60 + s.pcbBoard.width); maxY = Math.max(maxY, 60 + s.pcbBoard.height);
          }
          if (withSheet) {
            // The sheet as schem-canvas.tsx draws it: from (60, 60), its page size, title block inside.
            const page = sheetPageOf(s.schemBorder.size);
            minX = Math.min(minX, 60); minY = Math.min(minY, 60);
            maxX = Math.max(maxX, 60 + page.w); maxY = Math.max(maxY, 60 + page.h);
          }
          const cw = Math.max(1, maxX - minX);
          const ch = Math.max(1, maxY - minY);
          const pad = room;
          const zoom = Math.max(0.1, Math.min(4, Math.min((W - pad) / cw, (H - pad) / ch)));
          const bcx = (minX + maxX) / 2, bcy = (minY + maxY) / 2;
          return { zoom, pan: { x: W / 2 - bcx * zoom, y: H / 2 - bcy * zoom } };
        }),
      zoomToBox: (box, room = 80) =>
        merge(() => {
          const el = typeof document !== "undefined" ? (document.querySelector("[data-canvas-wrapper]") as HTMLElement | null) : null;
          const W = el?.clientWidth ?? 900;
          const H = el?.clientHeight ?? 600;
          const cw = Math.max(1, box.maxX - box.minX);
          const ch = Math.max(1, box.maxY - box.minY);
          const zoom = Math.max(0.1, Math.min(4, Math.min((W - room) / cw, (H - room) / ch)));
          const bcx = (box.minX + box.maxX) / 2, bcy = (box.minY + box.maxY) / 2;
          return { zoom, pan: { x: W / 2 - bcx * zoom, y: H / 2 - bcy * zoom } };
        }),
      showPart: (id) => {
        merge((st) => ({ selectedIds: [id], selSub: "none", probe: { id, nonce: (st.probe?.nonce ?? 0) + 1 } }));
        setTimeout(() => {
          if (stateRef.current.probe?.id === id) merge({ probe: null });
        }, 1900);
      },
      selectFinding: (ids, box, frame = true, about) =>
        merge({ selectedIds: ids, selSub: "none", findingMark: { ids, box, frame, ...(about ? { about } : null) } }),
      probeAt: (x, y) => {
        const nonce = (stateRef.current.probe?.nonce ?? 0) + 1;
        merge({ probe: { id: "", nonce, at: { x, y } } });
        setTimeout(() => {
          if (stateRef.current.probe?.nonce === nonce && stateRef.current.probe.at) merge({ probe: null });
        }, 1900);
      },
      setPanelSize: (which, px) => {
        const lim = PANEL_LIMITS[which];
        const v = Math.round(Math.min(lim.max, Math.max(lim.min, px)));
        merge((s) => ({ panelSizes: { ...s.panelSizes, [which]: v } }));
      },
      saveDoc: () => {
        if (!heldRef.current) {
          actions.flashToast("Open a product to save its board");
          return;
        }
        // File › Save saves the whole product, as Ctrl+S does: every editor's pending write.
        actions.flashToast(saveNow() ? "Saved" : "Save failed");
      },
      flushDoc: () => {
        const held = heldRef.current;
        if (!held) return null;
        saveQueue.cancel();
        const storage = docStorage();
        const ok = !!storage && writeEditorDoc(held.handle, JSON.stringify(docOf(stateRef.current)), storage);
        merge(ok ? { saveState: "saved", lastSavedAt: stamp() } : { saveState: "failed" });
        reportSave("pcb", ok, () => actions.flushDoc() === true);
        return ok;
      },
      toggleBoardFlip: () =>
        merge((s) => {
          actions.flashToast(s.boardFlipped ? "Viewing top of board" : "Viewing bottom of board");
          return { boardFlipped: !s.boardFlipped };
        }),
      highlightNet: (net) => {
        const s = stateRef.current;
        if (!net) { merge({ highlightedNet: null, highlightedMembers: [] }); return; }
        let members: string[];
        if (s.mode === "schematic") {
          const first = s.schematicSheets[0]?.id;
          const objs = s.objects.filter((o) => (!o.scope || o.scope === "schematic") && (o.sheetId ?? first) === s.activeSheetId);
          members = computeNets(objs).membersOf(net);
        } else {
          members = s.objects.filter((o) => o.net === net).map((o) => o.id);
        }
        merge({ highlightedNet: net, highlightedMembers: members });
        actions.flashToast(`Highlighting net ${net}`);
      },
      unhighlightAll: () =>
        merge((s) => {
          if (s.highlightedNet) actions.flashToast("Cleared net highlight");
          return { highlightedNet: null, highlightedMembers: [] };
        }),
      exportNetlist: () => {
        const s = stateRef.current;
        const nl = buildNetlist(s.objects, s.schematicSheets);
        if (!nl.length) { actions.flashToast("No connected pins — nothing to export"); return; }
        try {
          const blob = new Blob([netlistText(nl)], { type: "text/plain" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          recordExport(); // the plan's exports a month (upgrade plan C6)
          a.href = url; a.download = "netlist.net";
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          actions.flashToast(`Netlist exported — ${nl.length} nets`);
        } catch { actions.flashToast("Netlist export failed"); }
      },
      runErcCheck: () => {
        const s = stateRef.current;
        const first = s.schematicSheets[0]?.id;
        const objs = s.objects.filter((o) => (!o.scope || o.scope === "schematic") && (o.sheetId ?? first) === s.activeSheetId);
        const issues = runErc(objs, s.designRules);
        merge({ ercResults: issues, bottomTab: "drc", bottomOpen: true });
        actions.flashToast(issues.length ? `ERC: ${issues.length} issue(s) found` : "ERC passed — no issues");
      },
      runDrcCheck: () => {
        // The board's design rules (the PCB Design Rules dialog's config once applied, else the engine's), and #99 the
        // manager lists as rules: a net class's copper, a length group's window, a pad pair's spacing. The same check
        // IDEEZA AI's PCB tab shows (drc.ts `designCheckOf`).
        const issues = designCheckOf(stateRef.current);
        merge({ pcbDrcResults: issues, bottomTab: "drc", bottomOpen: true });
        actions.flashToast(issues.length ? `DRC: ${issues.length} violation(s) found` : "DRC passed — no violations");
      },
      setDesignRules: (cfg) => merge({ designRules: cfg }),
      setPcbDrcConfig: (cfg) => merge({ pcbDrcConfig: cfg }),
      reannotate: () =>
        mergeWithHistory((s) => {
          const prefix: Record<string, string> = { resistor: "R", resistorBox: "R", capacitor: "C", inductor: "L", diode: "D", crystal: "Y", opamp: "U", ic: "U", component: "U", currentSource: "I", transistor: "Q" };
          const counters: Record<string, number> = {};
          const idToText = new Map<string, string>();
          [...s.objects]
            .filter((o) => prefix[o.kind])
            .sort((a, b) => a.y - b.y || a.x - b.x) // reading order: top-left → bottom-right
            .forEach((o) => { const p = prefix[o.kind]; counters[p] = (counters[p] ?? 0) + 1; idToText.set(o.id, `${p}${counters[p]}`); });
          if (idToText.size) actions.flashToast(`Reannotated ${idToText.size} components`);
          return { objects: s.objects.map((o) => (idToText.has(o.id) ? { ...o, text: idToText.get(o.id) } : o)) };
        }),
      // Page navigation cycles the sheet list (clamped at the ends).
      prevSheet: () =>
        merge((s) => {
          const i = s.schematicSheets.findIndex((sh) => sh.id === s.activeSheetId);
          const ni = Math.max(0, i - 1);
          return { activeSheetId: s.schematicSheets[ni].id, selectedIds: [] };
        }),
      nextSheet: () =>
        merge((s) => {
          const i = s.schematicSheets.findIndex((sh) => sh.id === s.activeSheetId);
          const ni = Math.min(s.schematicSheets.length - 1, i + 1);
          return { activeSheetId: s.schematicSheets[ni].id, selectedIds: [] };
        }),
      gotoSheet: (id) => merge({ activeSheetId: id, selectedIds: [] }),
      addSheet: () =>
        merge((s) => {
          const id = `sheet-${Date.now()}`;
          return {
            schematicSheets: [...s.schematicSheets, { id, name: `Sheet ${s.schematicSheets.length + 1}` }],
            activeSheetId: id,
            selectedIds: [],
          };
        }),
      renameSheet: (id, name) =>
        merge((s) => ({ schematicSheets: s.schematicSheets.map((sh) => (sh.id === id ? { ...sh, name: name.trim() || sh.name } : sh)) })),
      deleteSheet: (id) => {
        const s = stateRef.current;
        if (s.schematicSheets.length <= 1) { actions.flashToast("Can't delete the last sheet"); return; }
        mergeWithHistory((st) => {
          const sheets = st.schematicSheets.filter((sh) => sh.id !== id);
          const first = st.schematicSheets[0]?.id;
          return {
            schematicSheets: sheets,
            activeSheetId: st.activeSheetId === id ? sheets[0].id : st.activeSheetId,
            objects: st.objects.filter((o) => !(o.scope === "schematic" && (o.sheetId ?? first) === id)),
            selectedIds: [],
          };
        });
      },
      renameNet: (oldName, newName) => {
        const nn = newName.trim();
        if (!nn || nn === oldName) return;
        mergeWithHistory((s) => ({
          objects: s.objects.map((o) => (o.net === oldName ? { ...o, net: nn } : o)),
          highlightedNet: s.highlightedNet === oldName ? nn : s.highlightedNet,
        }));
      },
      selectByNet: (net) => {
        const s = stateRef.current;
        let ids: string[];
        if (s.mode === "schematic") {
          const first = s.schematicSheets[0]?.id;
          const objs = s.objects.filter((o) => (!o.scope || o.scope === "schematic") && (o.sheetId ?? first) === s.activeSheetId);
          ids = computeNets(objs).membersOf(net);
        } else {
          ids = s.objects.filter((o) => o.net === net).map((o) => o.id);
        }
        merge({ selectedIds: ids, selSub: "none" });
      },
      removeObjects: (ids) => {
        const set = new Set(ids);
        mergeWithHistory((s) => ({ objects: s.objects.filter((o) => !set.has(o.id)), selectedIds: s.selectedIds.filter((x) => !set.has(x)) }));
      },
      // Cross Probe — from a schematic symbol, find the PCB footprint that
      // Convert linked to it (sourceId) and jump to it: switch to PCB, select
      // it, fit the view. Falls back to a toast when there's no link yet.
      crossProbe: (id) => {
        const s = stateRef.current;
        const from = s.objects.find((o) => o.id === id);
        // Both directions: a schematic symbol finds the footprint Convert linked
        // to it (footprint.sourceId === symbol.id); a footprint walks its own
        // sourceId back to the symbol.
        const forward = s.objects.find((o) => o.sourceId === id);
        const back = from?.sourceId ? s.objects.find((o) => o.id === from.sourceId) : undefined;
        const target = forward ?? back;
        actions.closeAll();
        if (!target) {
          actions.flashToast("No linked object — run Convert to PCB first");
          return;
        }
        const toMode = target.scope === "pcb" ? "pcb" : "schematic";
        actions.setMode(toMode);
        setTimeout(() => {
          actions.selectPlaced(target.id, false);
          actions.zoomFit("selection");
          // Selection alone doesn't answer "which one?" in a dense board, so the
          // arrival pulses; it clears itself so nothing stays lit.
          merge((st) => ({ probe: { id: target.id, nonce: (st.probe?.nonce ?? 0) + 1 } }));
          setTimeout(() => {
            if (stateRef.current.probe?.id === target.id) merge({ probe: null });
          }, 1900);
        }, 60);
      },
      combineSelected: (op) => {
        const s = stateRef.current;
        const sel = s.objects.filter((o) => s.selectedIds.includes(o.id) && isCombinable(o));
        if (sel.length < 2) { actions.flashToast("Select 2 or more shapes to combine"); return; }
        const rings = booleanRings(sel.map(shapeToPolygon), op);
        if (!rings.length) { actions.flashToast("Combine produced an empty shape"); return; }
        const pts = rings.flat();
        const minX = Math.min(...pts.map((p) => p.x)), maxX = Math.max(...pts.map((p) => p.x));
        const minY = Math.min(...pts.map((p) => p.y)), maxY = Math.max(...pts.map((p) => p.y));
        const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
        rings.sort((a, b) => Math.abs(ringArea(b)) - Math.abs(ringArea(a))); // outer ring first
        const local = rings.map((r) => r.map((p) => ({ x: p.x - cx, y: p.y - cy })));
        const first = sel[0];
        const id = `obj_${objIdCounter.current++}`;
        const result: CanvasObject = {
          id, kind: "combineShape", x: cx, y: cy, rotation: 0,
          color: first.color, layer: first.layer, scope: first.scope, sheetId: first.sheetId,
          points: local, props: { combineOp: op },
        };
        const gone = new Set(sel.map((o) => o.id));
        mergeWithHistory((st) => ({ objects: [...st.objects.filter((o) => !gone.has(o.id)), result], selectedIds: [id] }));
        actions.flashToast(`Combined ${sel.length} shapes (${op})`);
      },
      applyCornerOp: (mode, size) => {
        const s = stateRef.current;
        const sel = s.objects.filter((o) => s.selectedIds.includes(o.id) && isCombinable(o));
        if (!sel.length) { actions.flashToast("Select a shape, region or outline first"); return; }
        if (!(size > 0)) { actions.flashToast(`${mode === "chamfer" ? "Chamfer" : "Fillet"} size must be greater than 0`); return; }
        let clamped = 0;
        let changed = 0;
        const patched = new Map<string, CanvasObject>();
        for (const o of sel) {
          const abs = shapeToPolygon(o);
          const res = mode === "chamfer" ? chamferRing(abs, size) : filletRing(abs, size);
          clamped += res.clamped;
          if (res.ring.length === abs.length && res.clamped === 0 && mode === "chamfer") continue;
          if (res.ring.length < 3) continue;
          // Re-centre on the result's own bbox and store LOCAL rings, exactly
          // like a Combine result — one geometry path for real polygons.
          const xs = res.ring.map((pt) => pt.x), ys = res.ring.map((pt) => pt.y);
          const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
          const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
          patched.set(o.id, {
            ...o,
            x: cx,
            y: cy,
            rotation: 0, // rotation is baked into the ring by shapeToPolygon
            points: [res.ring.map((pt) => ({ x: pt.x - cx, y: pt.y - cy }))],
            props: { ...(o.props ?? {}), cornerOp: mode, cornerSize: size },
          });
          changed++;
        }
        if (!changed) { actions.flashToast("Nothing to round — those corners are already flat"); return; }
        mergeWithHistory((st) => ({ objects: st.objects.map((o) => patched.get(o.id) ?? o) }));
        const what = mode === "chamfer" ? "Chamfered" : "Filleted";
        actions.flashToast(
          `${what} ${changed} shape${changed > 1 ? "s" : ""}${clamped ? ` · ${clamped} corner${clamped > 1 ? "s" : ""} clamped to fit` : ""}`,
        );
      },
      generateSutureVias: (cfg) => {
        const s = stateRef.current;
        const plan = planSutureVias(s, cfg);
        if (!plan.points.length) { actions.flashToast(plan.reason ?? "Nothing to stitch"); return; }
        // Real vias — the same kind the Via tool places, so DRC, the 3D view
        // and the exporters all see them without a special case.
        const vias: CanvasObject[] = plan.points.map((p) => ({
          id: `obj_${objIdCounter.current++}`,
          kind: "via",
          x: Math.round(p.x),
          y: Math.round(p.y),
          rotation: 0,
          scope: "pcb",
          layer: "multi",
          net: cfg.net || undefined,
          width: cfg.size,
          drill: cfg.drill,
          startLayer: "top",
          endLayer: "bottom",
          props: { suture: true, sutureGroup: plan.groupId },
        }));
        mergeWithHistory((st) => ({ objects: [...st.objects, ...vias] }));
        actions.flashToast(`Stitched ${vias.length} via${vias.length > 1 ? "s" : ""}${cfg.net ? ` on ${cfg.net}` : ""}`);
      },
      removeSutureVias: (groupId) => {
        const s = stateRef.current;
        const isSuture = (o: CanvasObject) => {
          const pr = o.props as Record<string, unknown> | undefined;
          return !!pr?.suture && (groupId === "all" || pr.sutureGroup === groupId);
        };
        const gone = s.objects.filter(isSuture).length;
        if (!gone) { actions.flashToast("No stitching vias to remove"); return; }
        mergeWithHistory((st) => ({ objects: st.objects.filter((o) => !isSuture(o)) }));
        actions.flashToast(`Removed ${gone} stitching via${gone > 1 ? "s" : ""}`);
      },
      startMoveSelected: () => {
        const s = stateRef.current;
        // Nothing selected — Move used to close the menu and do nothing at all.
        // Ask for the reference point instead; the next object click starts the
        // move from there (UIUX-94).
        if (!s.selectedIds.length) {
          merge({ movePick: true, ctx: null, openMenu: null });
          actions.flashToast("Nothing selected — click the object to move, Esc to cancel");
          return;
        }
        moveOrigRef.current = snap(s);            // for one-step undo / cancel
        merge({ moveMode: { ids: [...s.selectedIds] }, ctx: null, openMenu: null });
        actions.flashToast("Moving — click to drop, Esc to cancel");
      },
      translateMove: (dx, dy) =>
        merge((s) => {
          if (!s.moveMode) return {};
          const ids = new Set(s.moveMode.ids);
          return {
            objects: s.objects.map((o) =>
              ids.has(o.id)
                ? { ...o, x: o.x + dx, y: o.y + dy, endX: o.endX != null ? o.endX + dx : undefined, endY: o.endY != null ? o.endY + dy : undefined }
                : o,
            ),
          };
        }),
      commitMove: () => {
        const orig = moveOrigRef.current;
        moveOrigRef.current = null;
        // Record the whole move as a single undo step (guard against a no-op drop).
        if (orig && SNAP_KEYS.some((k) => orig[k] !== snap(stateRef.current)[k])) {
          historyRef.current.past.push(orig);
          if (historyRef.current.past.length > MAX_HISTORY) historyRef.current.past.shift();
          historyRef.current.future = [];
        }
        merge({ moveMode: null });
      },
      cancelMove: () => {
        const orig = moveOrigRef.current;
        moveOrigRef.current = null;
        if (orig) merge({ objects: orig.objects, moveMode: null });
        else merge({ moveMode: null });
      },
      panBy: (dx, dy) => merge((s) => ({ pan: { x: s.pan.x + dx, y: s.pan.y + dy } })),
      setSchemBasic: (patch) =>
        merge((s) => ({ schemBasic: { ...s.schemBasic, ...patch } })),
      setSchemBorder: (patch) =>
        merge((s) => ({ schemBorder: { ...s.schemBorder, ...patch } })),
      toggleSchemTitleShow: () =>
        merge((s) => ({ schemTitleShow: !s.schemTitleShow })),
      toggleSchemTitleField: (key, which) =>
        merge((s) => ({
          schemTitleFields: s.schemTitleFields.map((f) =>
            f.key === key ? { ...f, [which]: !f[which] } : f,
          ),
        })),
      setSchemTitleFieldValue: (key, value) =>
        merge((s) => ({
          schemTitleFields: s.schemTitleFields.map((f) =>
            f.key === key ? { ...f, value } : f,
          ),
        })),
      toggleSchemSection: (key) =>
        merge((s) => ({
          schemSectionOpen: { ...s.schemSectionOpen, [key]: !s.schemSectionOpen[key] },
        })),
      setHotkey: (id, key) =>
        mergeWithHistory((s) => ({
          hotkeys: s.hotkeys.map((h) => (h.id === id ? { ...h, key } : h)),
        })),
      resetHotkeys: () =>
        // Defensive: import the default snapshot via initialState so the source
        // of truth remains DEFAULT_HOTKEYS in types.ts.
        mergeWithHistory(() => ({ hotkeys: initialState.hotkeys.map((h) => ({ ...h })) })),
      toggleDrawingSelected: (id) =>
        mergeWithHistory((s) => ({
          drawings: s.drawings.map((d) => (d.id === id ? { ...d, selected: !d.selected } : d)),
        })),
      setSelectedFont: (font) =>
        mergeWithHistory((s) => ({ fonts: { ...s.fonts, selected: font } })),
      setSaveSettings: (patch) =>
        mergeWithHistory((s) => ({ saveSettings: { ...s.saveSettings, ...patch } })),
      setSystemSubPage: (sub) =>
        merge((s) => ({ systemSettings: { ...s.systemSettings, subPage: sub } })),
      setSystemSettings: (patch) =>
        mergeWithHistory((s) => ({ systemSettings: { ...s.systemSettings, ...patch } })),
      toggleSystemCategory: (id) =>
        mergeWithHistory((s) => ({
          systemSettings: {
            ...s.systemSettings,
            categories: s.systemSettings.categories.map((c) =>
              c.id === id ? { ...c, on: !c.on } : c,
            ),
          },
        })),
      addPropertyRow: () =>
        mergeWithHistory((s) => {
          const id = `p_${Date.now().toString(36)}`;
          const row = { id, property: "New property", object: "Schematic Default", displayInCanvas: "Show" };
          return {
            propertySettings: {
              rows: [...s.propertySettings.rows, row],
              selectedId: id,
            },
          };
        }),
      removePropertyRow: (id) =>
        mergeWithHistory((s) => ({
          propertySettings: {
            rows: s.propertySettings.rows.filter((r) => r.id !== id),
            selectedId: null,
          },
        })),
      setPropertyRow: (id, patch) =>
        mergeWithHistory((s) => ({
          propertySettings: {
            ...s.propertySettings,
            rows: s.propertySettings.rows.map((r) => (r.id === id ? { ...r, ...patch } : r)),
          },
        })),
      selectPropertyRow: (id) =>
        merge((s) => ({ propertySettings: { ...s.propertySettings, selectedId: id } })),
      movePropertyRow: (id, dir) =>
        mergeWithHistory((s) => {
          const rows = [...s.propertySettings.rows];
          const i = rows.findIndex((r) => r.id === id);
          if (i < 0) return {};
          const j = i + dir;
          if (j < 0 || j >= rows.length) return {};
          [rows[i], rows[j]] = [rows[j], rows[i]];
          return { propertySettings: { ...s.propertySettings, rows } };
        }),
      // ── Phase D — Schematic / Symbol settings ────────────────────────────────
      setSchemSymSubPage: (sub) =>
        merge((s) => ({ schemSymbolSettings: { ...s.schemSymbolSettings, subPage: sub } })),
      setSchemSymGeneral: (patch) =>
        mergeWithHistory((s) => ({
          schemSymbolSettings: {
            ...s.schemSymbolSettings,
            general: { ...s.schemSymbolSettings.general, ...patch },
          },
        })),
      setSchemSymThemeColor: (id, color) =>
        mergeWithHistory((s) => ({
          schemSymbolSettings: {
            ...s.schemSymbolSettings,
            theme: s.schemSymbolSettings.theme.map((t) =>
              t.id === id ? { ...t, color } : t,
            ),
          },
        })),
      // ── Phase D — PCB / Footprint settings ───────────────────────────────────
      setPcbFpSubPage: (sub) =>
        merge((s) => ({ pcbFootprintSettings: { ...s.pcbFootprintSettings, subPage: sub } })),
      setPcbFpGeneral: (patch) =>
        mergeWithHistory((s) => ({
          pcbFootprintSettings: {
            ...s.pcbFootprintSettings,
            general: { ...s.pcbFootprintSettings.general, ...patch },
          },
        })),
      setPcbFpThemeColor: (id, color) =>
        mergeWithHistory((s) => ({
          pcbFootprintSettings: {
            ...s.pcbFootprintSettings,
            theme: s.pcbFootprintSettings.theme.map((t) =>
              t.id === id ? { ...t, color } : t,
            ),
          },
        })),
      setPcbFpGridCart: (patch) =>
        mergeWithHistory((s) => ({
          pcbFootprintSettings: {
            ...s.pcbFootprintSettings,
            gridCart: { ...s.pcbFootprintSettings.gridCart, ...patch },
          },
        })),
      setPcbFpGridPolar: (patch) =>
        mergeWithHistory((s) => ({
          pcbFootprintSettings: {
            ...s.pcbFootprintSettings,
            gridPolar: { ...s.pcbFootprintSettings.gridPolar, ...patch },
          },
        })),
      setPcbFpTrackWidths: (widths) =>
        mergeWithHistory((s) => ({
          pcbFootprintSettings: { ...s.pcbFootprintSettings, trackWidths: widths },
        })),
      setPcbFpSnap: (patch) =>
        mergeWithHistory((s) => ({
          pcbFootprintSettings: {
            ...s.pcbFootprintSettings,
            snap: { ...s.pcbFootprintSettings.snap, ...patch },
          },
        })),
      // ── Phase D — Panel / Panel Lib settings ─────────────────────────────────
      setPanelLibSubPage: (sub) =>
        merge((s) => ({ panelLibSettings: { ...s.panelLibSettings, subPage: sub } })),
      setPanelLibGeneral: (patch) =>
        mergeWithHistory((s) => ({
          panelLibSettings: {
            ...s.panelLibSettings,
            general: { ...s.panelLibSettings.general, ...patch },
          },
        })),
      setPanelLibThemeColor: (id, color) =>
        mergeWithHistory((s) => ({
          panelLibSettings: {
            ...s.panelLibSettings,
            theme: s.panelLibSettings.theme.map((t) => (t.id === id ? { ...t, color } : t)),
          },
        })),
      setPanelLibLineStyle: (id, style) =>
        mergeWithHistory((s) => ({
          panelLibSettings: {
            ...s.panelLibSettings,
            lineStyles: s.panelLibSettings.lineStyles.map((l) =>
              l.id === id ? { ...l, style } : l,
            ),
          },
        })),
      setPanelLibStrokeWidth: (id, width) =>
        mergeWithHistory((s) => ({
          panelLibSettings: {
            ...s.panelLibSettings,
            strokeWidths: s.panelLibSettings.strokeWidths.map((w) =>
              w.id === id ? { ...w, width } : w,
            ),
          },
        })),
      // ── Phase E — Top toolbar customization ──────────────────────────────────
      setToolbarScope: (scope) =>
        merge((s) => ({ toolbarCustomization: { ...s.toolbarCustomization, scope } })),
      toggleToolbarItem: (scope, id) =>
        mergeWithHistory((s) => {
          const current = s.toolbarCustomization[scope];
          const next = current.includes(id)
            ? current.filter((x) => x !== id)
            : [...current, id];
          return {
            toolbarCustomization: { ...s.toolbarCustomization, [scope]: next },
          };
        }),
      selectAllToolbarItems: (scope) =>
        mergeWithHistory((s) => ({
          toolbarCustomization: {
            ...s.toolbarCustomization,
            [scope]: TOOLBAR_CATALOGS[scope].map((it) => it.id),
          },
        })),
      clearAllToolbarItems: (scope) =>
        mergeWithHistory((s) => ({
          toolbarCustomization: { ...s.toolbarCustomization, [scope]: [] },
        })),
      resetToolbarCustomization: () =>
        mergeWithHistory(() => ({ toolbarCustomization: initialState.toolbarCustomization })),
      setMeasurementUnit: (u) => {
        merge({ measurementUnit: u });
        mergeWithHistory({ unit: docUnitOf(u) });
      },
      setDefaultMeasurementUnit: (u) => merge({ measurementUnit: u }),
      saveDialogSettings: (patch) =>
        merge((s) => ({ dialogSettings: { ...s.dialogSettings, ...patch } })),
      // ── Phase F — Export / Import / per-page reset ───────────────────────────
      exportSettingsJson: () => {
        const s = stateRef.current;
        const payload = {
          version: 2,
          exportedAt: "snapshot",
          measurementUnit: s.measurementUnit,
          dialogSettings: s.dialogSettings,
          systemSettings: s.systemSettings,
          propertySettings: s.propertySettings,
          schemSymbolSettings: s.schemSymbolSettings,
          pcbFootprintSettings: s.pcbFootprintSettings,
          panelLibSettings: s.panelLibSettings,
          toolbarCustomization: s.toolbarCustomization,
          hotkeys: s.hotkeys,
          drawings: s.drawings,
          fonts: s.fonts,
          saveSettings: s.saveSettings,
          pcbLayers: s.pcbLayers,
          pcbNets: s.pcbNets,
        };
        return JSON.stringify(payload, null, 2);
      },
      importSettingsJson: (json) => {
        try {
          const parsed = JSON.parse(json);
          if (typeof parsed !== "object" || parsed === null) return false;
          // An imported file now lands in the global settings record, so its
          // settings go through the same repair as a stored record: a field
          // that's missing or malformed keeps its current value.
          const cur = appSettingsOf(stateRef.current);
          const has = (k: string) => Object.prototype.hasOwnProperty.call(parsed, k);
          const overlay = { ...cur.overlay } as Record<string, unknown>;
          for (const k of OVERLAY_KEYS) if (has(k)) overlay[k] = parsed[k];
          const next = normalizePcbAppSettings({
            version: 2,
            measurementUnit: has("measurementUnit") ? parsed.measurementUnit : cur.measurementUnit,
            overlay,
            dialogs: has("dialogSettings") ? { ...cur.dialogs, ...parsed.dialogSettings } : cur.dialogs,
          });
          const patch: Partial<PcbState> = appSettingsPatch(next);
          // The board's own layer and net lists ride along (they belong to the
          // board document, not the settings record).
          if (Array.isArray(parsed.pcbLayers)) patch.pcbLayers = parsed.pcbLayers;
          if (Array.isArray(parsed.pcbNets)) patch.pcbNets = parsed.pcbNets;
          if (next.measurementUnit !== cur.measurementUnit) patch.unit = docUnitOf(next.measurementUnit);
          mergeWithHistory(patch);
          return true;
        } catch {
          return false;
        }
      },
      resetSettingsPage: (page) =>
        mergeWithHistory(() => {
          const init = initialState;
          switch (page) {
            case "system":
              return { systemSettings: init.systemSettings, measurementUnit: DEFAULT_MEASUREMENT_UNIT, unit: docUnitOf(DEFAULT_MEASUREMENT_UNIT) };
            case "property":  return { propertySettings: init.propertySettings };
            case "save":      return { saveSettings: init.saveSettings };
            case "font":      return { fonts: init.fonts };
            case "hotkey":    return { hotkeys: init.hotkeys };
            case "drawing":   return { drawings: init.drawings };
            case "symbol":    return { schemSymbolSettings: init.schemSymbolSettings };
            case "footprint": return { pcbFootprintSettings: init.pcbFootprintSettings };
            case "panel":     return { panelLibSettings: init.panelLibSettings };
            case "toptools":  return { toolbarCustomization: init.toolbarCustomization };
            default:          return {};
          }
        }),
      setGridSize: (v) => mergeWithHistory({ gridSize: v }),
      setUnit: (v) => mergeWithHistory({ unit: v }),
      setGridType: (t) => merge({ gridType: t }),
      toggleGridVisible: () =>
        merge((s) => ({ gridType: s.gridType === "lines" ? "dots" : s.gridType === "dots" ? "none" : "lines" })),
      rotateSelBy: (deg) =>
        mergeWithHistory((s) => ({ compRot: (s.compRot + deg) % 360 })),
      flipSelV: () => mergeWithHistory((s) => ({ compFlipV: !s.compFlipV })),
      flipSelH: () => mergeWithHistory((s) => ({ compFlipH: !s.compFlipH })),
      bringFront: () =>
        mergeWithHistory((s) => {
          if (s.selectedIds.length === 0) return {};
          const ids = new Set(s.selectedIds);
          // Paint order = array order (later = on top). Move selection to end.
          return { objects: [...s.objects.filter((o) => !ids.has(o.id)), ...s.objects.filter((o) => ids.has(o.id))], compZ: "front" };
        }),
      sendBack: () =>
        mergeWithHistory((s) => {
          if (s.selectedIds.length === 0) return {};
          const ids = new Set(s.selectedIds);
          return { objects: [...s.objects.filter((o) => ids.has(o.id)), ...s.objects.filter((o) => !ids.has(o.id))], compZ: "back" };
        }),
      undo: () => {
        const past = historyRef.current.past;
        if (past.length === 0) return;
        const prev = past.pop()!;
        const curSnap = snap(stateRef.current);
        historyRef.current.future.push(curSnap);
        merge(prev as Partial<PcbState>);
      },
      redo: () => {
        const future = historyRef.current.future;
        if (future.length === 0) return;
        const next = future.pop()!;
        const curSnap = snap(stateRef.current);
        historyRef.current.past.push(curSnap);
        merge(next as Partial<PcbState>);
      },
      placeObject: (kind, x, y) => {
        const id = `obj_${objIdCounter.current++}`;
        const defaultText: Record<string, string> = {
          netLabel: "NET",
          netFlag: "F1",
          vcc5v: "+5V",
          shortFlag: "S",
          port: "PORT",
          text: "Text",
          resistor: "R?",
          capacitor: "C?",
          diode: "D?",
          inductor: "L?",
          testPoint: "TP",
          offPageConnector: "PORT",
          diffPairFlag: "DP",
          reuseBlock: "REUSE",
          netBusLabel: "NET",
        };
        mergeWithHistory((s) => {
          // 2D is the same board surface as PCB — pad/via/component defaults
          // and the active-layer stamp apply in both.
          const inPcb = s.mode === "pcb" || s.mode === "2d";
          const d = s.pcbDefaults;
          // Stamp PCB defaults onto pad / via so the property panel reads them.
          const pcbExtras: Partial<CanvasObject> =
            inPcb && kind === "pad"
              ? { width: d.padWidth, height: d.padHeight, drill: d.padDrill, padShape: d.padShape, padType: "tht" }
              : inPcb && kind === "via"
              ? { width: d.viaSize, drill: d.viaDrill, startLayer: "top", endLayer: "bottom" }
              : inPcb && kind === "component"
              ? { footprint: "Generic-SO8", comment: "Component", side: "top" }
              : inPcb && (kind === "boardOutline" || kind === "slot")
              ? { layer: "outline" } // doc §07: outline objects live on the Board Outline layer
              : inPcb && kind === "polygon"
              // doc §08: copper regions get an auto name (POUR1, POUR2, …)
              ? { props: { name: `POUR${s.objects.filter((o) => o.kind === "polygon").length + 1}` } }
              // Shapes: outline on, fill off by default — so the inspector's
              // Outline/Fill toggles reflect real state from the start.
              : kind === "rectangle" || kind === "circle" || kind === "ellipse"
              ? { props: { lineOn: true, fillOn: false, fillColor: "#FFFFFF" } }
              // A table places at the size the Table dialog asked for — the
              // dialog's Row/Column really reach the object (they used to go
              // nowhere: Confirm only closed the dialog).
              : kind === "table"
              ? (() => {
                  const rows = Math.max(1, Math.min(60, Number(s.tbl.row) || 2));
                  const cols = Math.max(1, Math.min(24, Number(s.tbl.col) || 2));
                  return { width: cols * 64, height: rows * 18, props: { rows, cols } };
                })()
              : {};
          // Parts number themselves as they land (R1, R2, C1 …) — the sheet
          // shouldn't fill up with "R?" waiting for a manual pass. An explicit
          // placeText (a named supply rail, say) still wins.
          const auto = inPcb ? undefined : nextDesignator(s.objects, kind);
          const obj: CanvasObject = {
            id,
            kind,
            x,
            y,
            text: s.placeText ?? auto ?? defaultText[kind],
            rotation: 0,
            scope: inPcb ? "pcb" : undefined,
            layer: inPcb ? s.activePcbLayer : undefined,
            // Schematic placements belong to the active sheet (multi-sheet).
            sheetId: inPcb ? undefined : s.activeSheetId,
            ...pcbExtras,
          };
          return { objects: [...s.objects, obj], selectedIds: [id], placeText: null };
        });
      },
      startWire: (kind, x, y) =>
        merge({ draftWire: { startX: x, startY: y, kind } }),
      finishWire: (x, y) =>
        mergeWithHistory((s) => {
          if (!s.draftWire) return {};
          const id = `obj_${objIdCounter.current++}`;
          const isTrack = s.draftWire.kind === "track";
          // #103/#104 — the corner style and the obstacle policy are real: the
          // planner decides the polyline (and any copper to shove aside), and
          // the same planner draws the preview, so they can't disagree.
          if (isTrack) {
            const plan = planTrackPath(s, { x: s.draftWire.startX, y: s.draftWire.startY }, { x, y });
            const segs: CanvasObject[] = [];
            for (let i = 0; i + 1 < plan.points.length; i++) {
              const a = plan.points[i], b = plan.points[i + 1];
              if (Math.hypot(b.x - a.x, b.y - a.y) < 0.5) continue;
              segs.push({
                id: i === 0 ? id : `obj_${objIdCounter.current++}`,
                kind: "track",
                x: a.x, y: a.y, endX: b.x, endY: b.y,
                scope: "pcb",
                layer: s.activePcbLayer,
                width: s.pcbDefaults.trackWidth,
              });
            }
            if (!segs.length) return { draftWire: null };
            const pushed = new Map(plan.pushes.map((p) => [p.id, p]));
            const objects = s.objects.map((o) => {
              const mv = pushed.get(o.id);
              return mv ? { ...o, x: o.x + mv.dx, y: o.y + mv.dy, endX: (o.endX ?? o.x) + mv.dx, endY: (o.endY ?? o.y) + mv.dy } : o;
            });
            if (plan.note) actions.flashToast(plan.note);
            return { objects: [...objects, ...segs], draftWire: null, selectedIds: segs.map((o) => o.id) };
          }
          const inPcb = s.mode === "pcb" || s.mode === "2d";
          // A cutout is an area, not a segment: store it corner-normalised so
          // width/height are always positive downstream (2D, 3D, exports).
          const isCutout = s.draftWire.kind === "cutout";
          // UIUX-95 — the dragged rectangle for Suture Vias: geometry, not an object.
          const sut = parseSutureTool(s.draftWire.kind);
          if (sut === "rect") {
            const x0 = Math.min(s.draftWire.startX, x), x1 = Math.max(s.draftWire.startX, x);
            const y0 = Math.min(s.draftWire.startY, y), y1 = Math.max(s.draftWire.startY, y);
            if (x1 - x0 < 8 || y1 - y0 < 8) {
              actions.flashToast("Too small — drag a larger area");
              return { draftWire: null };
            }
            return {
              draftWire: null,
              tool: "",
              sutureShape: { shape: "rect" as const, points: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }] },
              modal: "sutureVias",
            };
          }
          // Any area kind drawn as a dragged rectangle or circle (UIUX-86/92/97).
          const area = parseAreaTool(s.draftWire.kind);
          if (area) {
            const dx = Math.abs(x - s.draftWire.startX), dy = Math.abs(y - s.draftWire.startY);
            const isRect = area.shape === "rect";
            if ((isRect && (dx < 8 || dy < 8)) || (!isRect && Math.hypot(dx, dy) < 8)) {
              actions.flashToast("Too small — drag a larger area");
              return { draftWire: null };
            }
            const label = AREA_KINDS.find((k) => k.kind === area.kind)?.label ?? area.kind;
            const d = Math.hypot(dx, dy) * 2;
            const obj: CanvasObject = isRect
              ? {
                  id, kind: area.kind, rotation: 0, scope: "pcb",
                  layer: area.kind === "cutout" || area.kind === "slot" ? "outline" : s.activePcbLayer,
                  x: Math.min(s.draftWire.startX, x), y: Math.min(s.draftWire.startY, y),
                  width: dx, height: dy, props: { shape: "rect" },
                }
              : {
                  id, kind: area.kind, rotation: 0, scope: "pcb",
                  layer: area.kind === "cutout" || area.kind === "slot" ? "outline" : s.activePcbLayer,
                  x: s.draftWire.startX, y: s.draftWire.startY,
                  width: d, height: d, props: { shape: "circle" },
                };
            actions.flashToast(`${label} — ${isRect ? "rectangle" : "circle"}`);
            return { objects: [...s.objects, obj], draftWire: null, selectedIds: [id] };
          }
          // #122 — the board's own edge: a dragged rectangle or circle.
          if (s.draftWire.kind === "boardOutlineRect" || s.draftWire.kind === "boardOutlineCircle") {
            const isRect = s.draftWire.kind === "boardOutlineRect";
            const dx = Math.abs(x - s.draftWire.startX), dy = Math.abs(y - s.draftWire.startY);
            if ((isRect && (dx < 8 || dy < 8)) || (!isRect && Math.hypot(dx, dy) < 8)) {
              actions.flashToast("Board outline too small — drag further");
              return { draftWire: null };
            }
            const obj: CanvasObject = isRect
              ? {
                  id, kind: "boardOutline", rotation: 0, scope: "pcb", layer: "outline",
                  x: Math.min(s.draftWire.startX, x), y: Math.min(s.draftWire.startY, y),
                  width: dx, height: dy, props: { shape: "rect" },
                }
              : {
                  id, kind: "boardOutline", rotation: 0, scope: "pcb", layer: "outline",
                  x: s.draftWire.startX, y: s.draftWire.startY,
                  width: Math.hypot(dx, dy) * 2, height: Math.hypot(dx, dy) * 2,
                  props: { shape: "circle" },
                };
            actions.flashToast(isRect ? "Board outline — rectangle" : "Board outline — circle");
            return { objects: [...s.objects, obj], draftWire: null, selectedIds: [id] };
          }
          if (isCutout && (Math.abs(x - s.draftWire.startX) < 4 || Math.abs(y - s.draftWire.startY) < 4)) {
            actions.flashToast("Cutout too small — drag a larger area");
            return { draftWire: null };
          }
          const obj: CanvasObject = {
            id,
            kind: s.draftWire.kind,
            x: isCutout ? Math.min(s.draftWire.startX, x) : s.draftWire.startX,
            y: isCutout ? Math.min(s.draftWire.startY, y) : s.draftWire.startY,
            // A cutout is an area: x/y is its top-left corner and the extent
            // lives in width/height — the same pair the Properties panel's
            // Rectangle Outline binds to, so the panel can resize it.
            endX: isCutout ? undefined : x,
            endY: isCutout ? undefined : y,
            height: isCutout ? Math.abs(y - s.draftWire.startY) : undefined,
            // Board-mode drafts belong to the board, so the 3D view and the
            // exporters (which read `scope === "pcb"`) actually see them.
            scope: inPcb ? "pcb" : undefined,
            // Tracks always live on the active PCB layer; wires/buses
            // (schematic) leave layer undefined.
            layer: isCutout ? "outline" : isTrack ? s.activePcbLayer : undefined,
            // Track width from PCB defaults; nets attach via the property panel.
            width: isCutout ? Math.abs(x - s.draftWire.startX) : isTrack ? s.pcbDefaults.trackWidth : undefined,
            sheetId: isTrack ? undefined : s.activeSheetId,
          };
          // Schematic auto-junction: drop a junction dot where an endpoint of the
          // new wire lands on the INTERIOR of an existing wire (a T-connection).
          const extra: CanvasObject[] = [];
          if (!isTrack && !isCutout) {
            const first = s.schematicSheets[0]?.id;
            const others = s.objects.filter((o) => (o.kind === "wire" || o.kind === "bus") && (!o.scope || o.scope === "schematic") && (o.sheetId ?? first) === s.activeSheetId);
            const already = (px: number, py: number) => s.objects.some((o) => o.kind === "junction" && Math.hypot(o.x - px, o.y - py) < 8);
            for (const pt of [{ x: s.draftWire.startX, y: s.draftWire.startY }, { x, y }]) {
              if (already(pt.x, pt.y)) continue;
              const hit = others.some((w) => {
                const abx = (w.endX ?? w.x) - w.x, aby = (w.endY ?? w.y) - w.y, L2 = abx * abx + aby * aby;
                if (L2 < 1) return false;
                const t = ((pt.x - w.x) * abx + (pt.y - w.y) * aby) / L2;
                if (t < 0.08 || t > 0.92) return false;
                const cx = w.x + t * abx, cy = w.y + t * aby;
                return Math.hypot(pt.x - cx, pt.y - cy) < 6;
              });
              if (hit) extra.push({ id: `obj_${objIdCounter.current++}`, kind: "junction", x: pt.x, y: pt.y, rotation: 0, scope: "schematic", sheetId: s.activeSheetId });
            }
          }
          return { objects: [...s.objects, obj, ...extra], draftWire: null, selectedIds: [id] };
        }),
      cancelDraft: () => merge({ draftWire: null }),
      selectPlaced: (id, additive) =>
        merge((s) => {
          // Any normal object selection clears the designator sub-selection.
          if (id == null) return { selectedIds: [], selSub: "none" };
          if (additive) {
            const present = s.selectedIds.includes(id);
            return {
              selectedIds: present
                ? s.selectedIds.filter((x) => x !== id)
                : [...s.selectedIds, id],
              selSub: "none",
            };
          }
          // Grouped object → select the whole group (moves/deletes together).
          const gid = (s.objects.find((o) => o.id === id)?.props as Record<string, unknown> | undefined)?.groupId;
          if (gid) {
            const members = s.objects.filter((o) => (o.props as Record<string, unknown> | undefined)?.groupId === gid).map((o) => o.id);
            return { selectedIds: members, selSub: "none" };
          }
          return { selectedIds: [id], selSub: "none" };
        }),
      cancelMovePick: () => {
        if (!stateRef.current.movePick) return;
        merge({ movePick: false });
        actions.flashToast("Move cancelled");
      },
      /**
       * The click that answers Move's "pick the object" prompt (UIUX-94).
       * Selects and grabs in ONE update: selecting first and then calling
       * startMoveSelected would read `stateRef` before React had applied the
       * selection, so the move saw an empty selection and re-asked.
       */
      pickMoveTarget: (id) => {
        const s = stateRef.current;
        if (!s.movePick) return false;
        // A grouped object moves with its group, as a normal click would.
        const gid = (s.objects.find((o) => o.id === id)?.props as Record<string, unknown> | undefined)?.groupId;
        const ids = gid
          ? s.objects.filter((o) => (o.props as Record<string, unknown> | undefined)?.groupId === gid).map((o) => o.id)
          : [id];
        moveOrigRef.current = snap(s);           // one-step undo / cancel
        merge({ movePick: false, selectedIds: ids, selSub: "none", moveMode: { ids }, ctx: null, openMenu: null });
        actions.flashToast("Moving — click to drop, Esc to cancel");
        return true;
      },
      selectDesignator: (compId, sub) =>
        merge({ selectedIds: [compId], selSub: sub, selected: "comp" }),
      selectMany: (ids) => merge({ selectedIds: ids, selSub: "none" }),
      selectAll: () => merge((s) => ({ selectedIds: s.objects.map((o) => o.id) })),
      deleteSelected: () =>
        mergeWithHistory((s) => {
          if (s.selectedIds.length === 0) return {};
          const drop = new Set(s.selectedIds);
          return {
            objects: s.objects.filter((o) => !drop.has(o.id)),
            selectedIds: [],
          };
        }),
      // Delete-Objects dialog: remove every object (in the active scope) whose
      // dialog category is checked. Undoable.
      deleteObjectsByCategory: () =>
        mergeWithHistory((s) => {
          const scope = s.mode === "schematic" ? "schematic" : "pcb";
          const before = s.objects.length;
          const objects = s.objects.filter((o) => {
            if ((o.scope ?? "schematic") !== scope) return true;
            const cat = delCategoryOf(o.kind);
            return !(cat && s.delObj[cat]);
          });
          const removed = before - objects.length;
          actions.flashToast(removed ? `Deleted ${removed} object${removed > 1 ? "s" : ""}` : "No matching objects to delete");
          return { objects, selectedIds: [] };
        }),
      groupSelection: () => {
        const s = stateRef.current;
        if (s.selectedIds.length < 2) { actions.flashToast("Select 2 or more objects to group"); return; }
        const ids = new Set(s.selectedIds);
        const gid = `grp_${Math.random().toString(36).slice(2, 8)}`;
        const existing = new Set(s.objects.map((o) => (o.props as Record<string, unknown> | undefined)?.groupId).filter(Boolean));
        const gname = `Group ${existing.size + 1}`;
        mergeWithHistory((st) => ({
          objects: st.objects.map((o) => (ids.has(o.id) ? { ...o, props: { ...(o.props ?? {}), groupId: gid, groupName: gname } } : o)),
        }));
        actions.flashToast(`Grouped ${s.selectedIds.length} objects → ${gname}`);
      },
      ungroupSelection: () => {
        const ids = new Set(stateRef.current.selectedIds);
        mergeWithHistory((st) => ({
          objects: st.objects.map((o) => {
            if (!ids.has(o.id)) return o;
            const p = { ...(o.props ?? {}) } as Record<string, unknown>;
            delete p.groupId; delete p.groupName;
            return { ...o, props: p };
          }),
        }));
        actions.flashToast("Ungrouped");
      },
      selectGroupMembers: () => {
        const s = stateRef.current;
        const gidOf = (o: (typeof s.objects)[number]) =>
          (o.props as Record<string, unknown> | undefined)?.groupId as string | undefined;
        const gids = new Set(
          s.objects.filter((o) => s.selectedIds.includes(o.id)).map(gidOf).filter(Boolean) as string[],
        );
        if (!gids.size) { actions.flashToast("Selection isn't in a group"); return; }
        const ids = s.objects.filter((o) => { const g = gidOf(o); return !!g && gids.has(g); }).map((o) => o.id);
        merge({ selectedIds: ids });
        actions.flashToast(`Selected ${ids.length} object${ids.length > 1 ? "s" : ""} in ${gids.size > 1 ? `${gids.size} groups` : "the group"}`);
      },
      openManualProject: (id, slug, newWindow) => {
        void id; // the slug's legacy address resumes the product it was left on (P2-EDITOR-2)
        // A full navigation: write the pending save first, not after the page is gone.
        saveQueue.flush();
        const url = `/project/${slug}/pcb`;
        if (newWindow) window.open(url, "_blank");
        else window.location.href = url;
      },
      setDocScope: (next, headRowId) => {
        if (sameScope(heldRef.current?.scope ?? null, next)) return;
        // 1. The pending save lands on the product it was made in.
        saveQueue.flush();
        // 2. Nothing of the old board survives: history, selection, modals.
        historyRef.current = { past: [], future: [] };
        moveOrigRef.current = null;
        let fresh: PcbState;
        // The settings record is global: it rides across the switch. When the
        // route names a product before the provider's own mount read has run
        // (a child's effect runs first), it is read here instead.
        const settings = stateRef.current.appSettingsLoaded
          ? settingsFieldsOf(stateRef.current)
          : { ...appSettingsPatch(readPcbAppSettings(docStorage())), appSettingsLoaded: true };
        if (!next) {
          heldRef.current = null;
          loadedRef.current = null;
          fresh = { ...initialState, ...settings, recentProjects: stateRef.current.recentProjects };
        } else {
          // 3. The product's own document — or, on the first row, a legacy
          //    per-project board the maker changed — else the initial one.
          const storage = docStorage();
          const read = storage
            ? readEditorDoc("pcb", next, headRowId ?? "", storage)
            : { key: editorDocKey("pcb", next), settle: null, raw: null };
          let doc: Partial<PcbDoc> | null = null;
          try {
            doc = read.raw ? sanitizePcbDoc(JSON.parse(read.raw)) : null;
          } catch {
            doc = null;
          }
          let maxId = 0;
          for (const o of doc?.objects ?? []) {
            const m = /^obj_(\d+)$/.exec(o.id);
            if (m) maxId = Math.max(maxId, Number(m[1]));
          }
          objIdCounter.current = maxId + 1;
          // A board's own unit wins; a board without one starts on the default.
          fresh = {
            ...initialState,
            ...settings,
            ...doc,
            unit: boardUnitFor(doc?.unit, settings.measurementUnit),
            recentProjects: readRecentProjects(),
            activeProjectId: next.projectId,
          };
          heldRef.current = { scope: next, handle: { key: read.key, settle: read.settle } };
          loadedRef.current = docOf(fresh);
        }
        stateRef.current = fresh;
        setState(fresh);
        // 4. Published: the editor route may mount now.
        setDocScopeState(next);
      },
      releaseScope: (scope) => {
        if (!sameScope(heldRef.current?.scope ?? null, scope)) return false;
        actions.setDocScope(null);
        return true;
      },
      resetObjectStyle: () => {
        const ids = new Set(stateRef.current.selectedIds);
        const STYLE_KEYS = ["lineStyle", "fillColor", "fillColor2", "fontSize", "style", "roundRadius", "font", "strokeColor"];
        mergeWithHistory((st) => ({
          objects: st.objects.map((o) => {
            if (!ids.has(o.id)) return o;
            const p = { ...(o.props ?? {}) } as Record<string, unknown>;
            STYLE_KEYS.forEach((k) => delete p[k]);
            return { ...o, props: p, color: undefined };
          }),
        }));
        actions.flashToast("Style reset to default");
      },
      addCustomProp: () => {
        const s = stateRef.current;
        const id = s.selectedIds[0];
        if (!id) { actions.flashToast("Select an object first"); return; }
        const obj = s.objects.find((o) => o.id === id);
        const n = Object.keys(obj?.props ?? {}).filter((k) => k.startsWith("custom:")).length + 1;
        const key = `custom:Property ${n}`;
        mergeWithHistory((st) => ({
          objects: st.objects.map((o) => (o.id === id ? { ...o, props: { ...(o.props ?? {}), [key]: "" } } : o)),
        }));
        actions.flashToast("Added custom property");
      },
      loadSampleSchematic: () =>
        // Replace the whole sheet with the built-in sample (undoable via Ctrl+Z).
        // Deep-copy so the shared module constant is never mutated by later edits.
        mergeWithHistory(() => ({
          objects: DEFAULT_SCHEM_OBJECTS.map((o) => ({ ...o })),
          selectedIds: [],
          selSub: "none",
          draftWire: null,
        })),
      convertSchematicToPcb: () => {
        const src = stateRef.current.objects;
        const { objects: generated, parts, nets, airwires } = convertSchematicToPcb(src, stateRef.current.schematicSheets);
        mergeWithHistory((s) => ({
          // Keep the schematic sheet + any hand-placed PCB objects; drop only the
          // previous auto-convert output so re-running is idempotent.
          objects: [
            ...s.objects.filter((o) => o.props?.gen !== "convert" && o.props?.gen !== "route"),
            ...generated,
          ],
          // Land where the click was headed (the PCB tab, or 2D when that was
          // the pending target), then forget the pending target.
          mode: s.pendingMode ?? "pcb",
          pendingMode: undefined,
          openMenu: null,
          ctx: null,
          selectedIds: [],
          selSub: "none",
          draftWire: null,
        }));
        actions.flashToast(
          `Converted to PCB — ${parts} footprints · ${nets} nets · ${airwires} airwires`,
        );
      },
      // #93 — Import Changes From Schematic: re-run the converter, but keep
      // where the user already put each part (matched by `sourceId`), add the
      // new ones, drop the ones whose symbol is gone, and rebuild the ratsnest.
      importChangesFromSchematic: () => {
        // UIUX-104 — the same plan the confirm dialog previews is the one
        // applied here (planImportChanges), so the popup can't promise
        // something else.
        const src = stateRef.current.objects;
        const { merged, rest, added, removedDesignators, kept } = planImportChanges(src, stateRef.current.schematicSheets);
        const removed = removedDesignators.length;
        mergeWithHistory((st) => ({
          objects: [
            // hand-placed board work (tracks, vias, regions…) survives; only the
            // previous convert output is replaced.
            ...st.objects.filter((o) => o.props?.gen !== "convert" && o.props?.gen !== "route"),
            ...merged,
            ...rest,
          ],
          mode: "pcb",
          openMenu: null,
          selectedIds: [],
          draftWire: null,
        }));
        actions.flashToast(
          added.length || removed
            ? `Imported changes — ${added.length} new part${added.length === 1 ? "" : "s"} · ${removed} removed · ${kept} kept in place`
            : `Board already matches the schematic — ${kept} part${kept === 1 ? "" : "s"} unchanged`,
        );
      },
      createPcbDoc: () => {
        const s = stateRef.current;
        if (s.objects.some((o) => o.scope === "pcb")) {
          actions.flashToast("This project already has a PCB — use Design ▸ Import Changes From Schematic");
          actions.setMode("pcb");
          return;
        }
        // A board document is the slab plus its outline; the parts arrive from
        // the schematic through Convert / Import Changes.
        const id = `obj_${objIdCounter.current++}`;
        const w = s.pcbBoard?.width ?? 720;
        const h = s.pcbBoard?.height ?? 480;
        mergeWithHistory((st) => ({
          objects: [...st.objects, { id, kind: "boardOutline", x: 60, y: 60, width: w, height: h, rotation: 0, scope: "pcb", layer: "outline" }],
          mode: "pcb",
          openMenu: null,
        }));
        actions.flashToast("PCB created — convert the schematic to bring the parts across");
      },
      // #94/95 — real copper pour: region outline minus other-net copper grown
      // by the clearance rule, via the app's own boolean engine.
      polyAddPoint: (x, y) => {
        const s = stateRef.current;
        const tool = s.tool;
        const pts = s.draftPoly?.points ?? [];
        // Clicking back on the first vertex closes the ring.
        if (pts.length > 2 && Math.hypot(pts[0].x - x, pts[0].y - y) < 10) { actions.polyClose(); return; }
        merge({ draftPoly: { tool, points: [...pts, { x, y }], pourOnClose: s.draftPoly?.pourOnClose ?? s.pourOnClose } });
      },
      polyClose: () => {
        const s = stateRef.current;
        const pts = s.draftPoly?.points ?? [];
        // UIUX-95 — a suture shape isn't a placed object: it is where the vias
        // go, so it hands off to the stitching dialog instead of committing.
        const sut = parseSutureTool(s.draftPoly?.tool ?? "");
        if (sut) {
          const need = sut === "line" ? 2 : 3;
          if (pts.length < need) {
            actions.flashToast(sut === "line" ? "A fence path needs at least 2 points" : "An area needs at least 3 points");
            return;
          }
          merge({ draftPoly: null, tool: "", sutureShape: { shape: sut, points: pts }, modal: "sutureVias" });
          return;
        }
        if (pts.length < 3) { actions.flashToast("A polygon needs at least 3 points"); return; }
        const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
        const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
        const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
        const id = `obj_${objIdCounter.current++}`;
        // The same click-click-Enter flow closes the board's own edge and any
        // area polygon (copper, fill, slot, keep-out, constraint, cutout).
        const area = parseAreaTool(s.draftPoly?.tool ?? "");
        const kind = area?.kind ?? "boardOutline";
        const label = area ? AREA_KINDS.find((k) => k.kind === area.kind)?.label ?? area.kind : "Board outline";
        const layer = !area || area.kind === "cutout" || area.kind === "slot" ? "outline" : s.activePcbLayer;
        mergeWithHistory((st) => ({
          objects: [...st.objects, {
            id, kind, x: cx, y: cy, rotation: 0, scope: "pcb", layer,
            points: [pts.map((p) => ({ x: p.x - cx, y: p.y - cy }))],
            props: { shape: "polygon" },
          }],
          draftPoly: null,
          selectedIds: [id],
        }));
        actions.flashToast(`${label} — ${pts.length}-point polygon`);
        // "Polygon Pour" is a copper area you want filled the moment it closes.
        if (s.draftPoly?.pourOnClose) window.setTimeout(() => actions.pourRegions(true), 0);
      },
      polyCancel: () => merge({ draftPoly: null }),
      toggleFocusActiveLayer: () => {
        const on = !stateRef.current.focusActiveLayer;
        merge({ focusActiveLayer: on });
        actions.flashToast(on ? "Other layers dimmed" : "All layers at full strength");
      },
      toggleRatsnest: () => {
        const on = !stateRef.current.showRatsnest;
        merge({ showRatsnest: on });
        actions.flashToast(on ? "Ratsnest shown" : "Ratsnest hidden");
      },
      // Board-wide re-pour: every region at once, rather than picking each
      // one. It runs the same engine, so the result is identical to pouring
      // them individually (UIUX-88).
      fillAllPlanes: () => {
        const s = stateRef.current;
        const planes = s.objects.filter(
          (o) => o.scope === "pcb" && (o.kind === "polygon" || o.kind === "fillRegion"),
        );
        if (!planes.length) { actions.flashToast("No copper planes on this board yet"); return; }
        actions.pourRegions(false);
      },
      addTeardrops: (onlySelected) => {
        const s = stateRef.current;
        const ids = onlySelected ? s.selectedIds : undefined;
        const plan = planTeardrops(s.objects, ids);
        if (!plan.drops.length) {
          actions.flashToast(
            plan.skipped
              ? `Every joint already has a teardrop (${plan.skipped})`
              : "No track-to-pad joints to fillet — route some tracks onto pads first",
          );
          return;
        }
        mergeWithHistory((st) => ({ objects: [...st.objects, ...plan.drops] }));
        actions.flashToast(
          `Added ${plan.drops.length} teardrop${plan.drops.length === 1 ? "" : "s"}` +
            (plan.skipped ? ` · ${plan.skipped} already had one` : ""),
        );
      },
      removeTeardrops: () => {
        const ids = new Set(teardropIds(stateRef.current.objects));
        if (!ids.size) { actions.flashToast("No teardrops to remove"); return; }
        mergeWithHistory((st) => ({ objects: st.objects.filter((o) => !ids.has(o.id)) }));
        actions.flashToast(`Removed ${ids.size} teardrop${ids.size === 1 ? "" : "s"}`);
      },
      pourRegions: (onlySelected) => {
        const s = stateRef.current;
        const ids = onlySelected ? s.selectedIds : undefined;
        const res = pourCopper(s, ids);
        if (!res.regions.length) { actions.flashToast(res.note ?? "Nothing to pour"); return; }
        const byId = new Map(res.regions.map((r) => [r.id, r]));
        mergeWithHistory((st) => ({
          objects: st.objects.map((o) => {
            const r = byId.get(o.id);
            if (!r) return o;
            const props = { ...(o.props ?? {}) } as Record<string, unknown>;
            // Keep the original outline so re-pouring never shrinks the region.
            if (!props.pourOutline) {
              const src = shapeToPolygon({ ...o, points: undefined });
              props.pourOutline = src.map((p) => ({ x: p.x - o.x, y: p.y - o.y }));
            }
            props.poured = true;
            return { ...o, x: r.cx, y: r.cy, rotation: 0, points: r.rings, props };
          }),
        }));
        actions.flashToast(
          `Poured ${res.regions.length} region${res.regions.length > 1 ? "s" : ""}${res.cleared ? ` · ${res.cleared} clearance cut${res.cleared > 1 ? "s" : ""}` : ""}`,
        );
      },
      clearPours: () => {
        const s = stateRef.current;
        const poured = s.objects.filter((o) => POURABLE.has(o.kind) && (o.props as Record<string, unknown> | undefined)?.poured);
        if (!poured.length) { actions.flashToast("No poured copper to remove"); return; }
        mergeWithHistory((st) => ({
          objects: st.objects.map((o) => {
            if (!POURABLE.has(o.kind)) return o;
            const props = { ...(o.props ?? {}) } as Record<string, unknown>;
            if (!props.poured) return o;
            delete props.poured;
            return { ...o, points: undefined, props };
          }),
        }));
        actions.flashToast(`Removed the pour from ${poured.length} region${poured.length > 1 ? "s" : ""}`);
      },
      autoRoute: (opts) => {
        const s = stateRef.current;
        // Scope: which nets this run is allowed to touch.
        const selNets = new Set(
          s.objects.filter((o) => s.selectedIds.includes(o.id) && o.net).map((o) => o.net as string),
        );
        const nets = opts?.scope === "selected" ? selNets : undefined;
        if (opts?.scope === "selected" && selNets.size === 0) {
          actions.flashToast("Select objects on the nets you want routed first");
          return;
        }
        // "All nets (re-route)": give the existing auto-routed copper back as
        // airwires so this run redoes it with the current settings.
        let base = s.objects;
        let freed = 0;
        if (opts?.scope === "all") {
          const un = unrouteGenerated(s.objects, nets);
          base = un.objects; freed = un.freed;
        }
        // Net-class widths, when the dialog asks for them.
        const classOf = new Map<string, number>();
        if (opts?.respectClass) {
          for (const c of s.pcbNetClasses) for (const n of c.nets ?? []) classOf.set(n, c.trackWidth);
        }
        const { objects: routedObjs, routed } = routeRatsnest(base, s.pcbDefaults.trackWidth, {
          nets,
          widthForNet: opts?.respectClass ? (n) => (n ? classOf.get(n) : undefined) : undefined,
          mitre: !!opts?.mitre,
        });
        if (routed === 0) {
          actions.flashToast(
            freed > 0
              ? "Nothing to re-route on those nets"
              : opts?.scope === "selected"
              ? "No unrouted connections on the selected nets"
              : "No ratsnest to route — run Convert Schematic to PCB first",
          );
          return;
        }
        mergeWithHistory(() => ({
          objects: routedObjs,
          openMenu: null,
          ctx: null,
          selectedIds: [],
          selSub: "none",
          draftWire: null,
        }));
        actions.flashToast(
          `Auto-routed ${routed} connection${routed > 1 ? "s" : ""} → copper tracks${opts?.mitre ? " (45° corners)" : ""}`,
        );
      },
      // Route ▸ Gloss Selected Track — re-pull each selected run through the
      // path planner (current corner style + obstacle policy), so a jogged or
      // stair-stepped run comes back as the clean path the planner would draw
      // today. Chains are maximal same-layer/net runs; a branch ends a chain.
      glossSelectedTracks: () => {
        const s = stateRef.current;
        const sel = new Set(s.selectedIds);
        const tracks = s.objects.filter((o) => o.kind === "track" && sel.has(o.id));
        if (!tracks.length) {
          actions.flashToast("Select the tracks to gloss first");
          return;
        }
        const key = (x: number, y: number) => `${Math.round(x)}:${Math.round(y)}`;
        const byEnd = new Map<string, CanvasObject[]>();
        for (const t of tracks) {
          for (const k of [key(t.x, t.y), key(t.endX ?? t.x, t.endY ?? t.y)]) {
            const a = byEnd.get(k) ?? [];
            a.push(t);
            byEnd.set(k, a);
          }
        }
        const used = new Set<string>();
        const chains: { segs: CanvasObject[]; from: { x: number; y: number }; to: { x: number; y: number } }[] = [];
        for (const t of tracks) {
          if (used.has(t.id)) continue;
          used.add(t.id);
          const segs = [t];
          const walk = (sx: number, sy: number) => {
            let cx = sx, cy = sy;
            for (;;) {
              const cands = (byEnd.get(key(cx, cy)) ?? []).filter(
                (o) => !used.has(o.id) && o.layer === t.layer && o.net === t.net,
              );
              if (cands.length !== 1) break; // a branch or the run's end
              const nx = cands[0];
              used.add(nx.id);
              segs.push(nx);
              const [ax, ay, bx, by] = [nx.x, nx.y, nx.endX ?? nx.x, nx.endY ?? nx.y];
              if (key(ax, ay) === key(cx, cy)) { cx = bx; cy = by; } else { cx = ax; cy = ay; }
            }
            return { x: cx, y: cy };
          };
          const to = walk(t.endX ?? t.x, t.endY ?? t.y);
          const from = walk(t.x, t.y);
          chains.push({ segs, from, to });
        }
        let before = 0, after = 0;
        const replaced = new Set<string>();
        const fresh: CanvasObject[] = [];
        for (const c of chains) {
          const plan = planTrackPath(s, c.from, c.to);
          if (plan.points.length < 2) continue;
          const t0 = c.segs[0];
          // Keep the generated-id grouping when the whole run came from the
          // router, so Unroute can still hand it back as one airwire.
          const genKey = t0.id.match(/^(pcb-trk-.+)-\d+$/)?.[1];
          const sameGen = genKey && c.segs.every((o) => o.id.startsWith(genKey + "-"));
          before += c.segs.length;
          for (const o of c.segs) replaced.add(o.id);
          for (let i = 0; i + 1 < plan.points.length; i++) {
            const a = plan.points[i], b = plan.points[i + 1];
            fresh.push({
              ...t0,
              id: sameGen ? `${genKey}-${i}` : `obj_${objIdCounter.current++}`,
              x: a.x, y: a.y, endX: b.x, endY: b.y,
            });
            after++;
          }
        }
        if (!replaced.size) {
          actions.flashToast("Nothing to gloss on that selection");
          return;
        }
        mergeWithHistory((st) => ({
          objects: [...st.objects.filter((o) => !replaced.has(o.id)), ...fresh],
          selectedIds: fresh.map((o) => o.id),
        }));
        actions.flashToast(
          `Glossed ${chains.length} track run${chains.length > 1 ? "s" : ""} — ${before} segment${before > 1 ? "s" : ""} → ${after}`,
        );
      },
      // Route ▸ Unroute — selected tracks: router-generated copper goes back to
      // airwires (whole net runs, so the ratsnest stays honest), hand-drawn
      // copper is removed. With nothing selected, every generated run unroutes.
      unrouteTracks: () => {
        const s = stateRef.current;
        const sel = new Set(s.selectedIds);
        const selTracks = s.objects.filter((o) => o.kind === "track" && sel.has(o.id));
        if (selTracks.length) {
          const genNets = new Set(
            selTracks
              .filter((o) => (o.props as Record<string, unknown> | undefined)?.gen === "route" && o.net)
              .map((o) => o.net as string),
          );
          const handIds = new Set(
            selTracks
              .filter((o) => (o.props as Record<string, unknown> | undefined)?.gen !== "route")
              .map((o) => o.id),
          );
          let freed = 0;
          mergeWithHistory((st) => {
            const un = genNets.size ? unrouteGenerated(st.objects, genNets) : { objects: st.objects, freed: 0 };
            freed = un.freed;
            return { objects: un.objects.filter((o) => !handIds.has(o.id)), selectedIds: [], selSub: "none" };
          });
          const bits = [
            freed ? `${freed} routed net${freed > 1 ? "s" : ""} back to airwires` : "",
            handIds.size ? `${handIds.size} hand-drawn segment${handIds.size > 1 ? "s" : ""} removed` : "",
          ].filter(Boolean);
          actions.flashToast(bits.length ? `Unrouted — ${bits.join(" · ")}` : "Nothing to unroute in that selection");
        } else {
          const un = unrouteGenerated(s.objects);
          if (!un.freed) {
            actions.flashToast("No routed copper to unroute — select tracks, or run Auto Route first");
            return;
          }
          mergeWithHistory(() => ({ objects: un.objects, selectedIds: [], selSub: "none" }));
          actions.flashToast(`Unrouted ${un.freed} connection${un.freed > 1 ? "s" : ""} back to airwires`);
        }
      },
      // Insert ▸ BOM Table — a real table object carrying the live BOM of the
      // active sheet (identical parts grouped with a quantity), drawn by the
      // table renderer like any placed object and kept by undo/history.
      insertBomTable: () => {
        const s = stateRef.current;
        const BOM_KINDS = new Set([
          "component", "resistor", "resistorBox", "capacitor", "inductor",
          "diode", "ic", "connector", "transistor", "opamp", "crystal",
        ]);
        const first = s.schematicSheets[0]?.id;
        const comps = s.objects.filter(
          (o) =>
            (!o.scope || o.scope === "schematic") &&
            (o.sheetId ?? first) === s.activeSheetId &&
            BOM_KINDS.has(o.kind),
        );
        if (!comps.length) {
          actions.flashToast("No parts on this sheet yet — place components first");
          return;
        }
        const groups = new Map<string, { refs: string[]; value: string; footprint: string }>();
        for (const c of comps) {
          const p = (c.props ?? {}) as Record<string, unknown>;
          const value = String(p.value ?? p.mpn ?? "");
          const fp = String(c.footprint ?? p.package ?? "");
          const k = `${c.kind}|${value}|${fp}`;
          const g = groups.get(k) ?? { refs: [], value, footprint: fp };
          g.refs.push(c.text || c.kind);
          groups.set(k, g);
        }
        const cells: string[][] = [
          ["Designator", "Qty", "Value", "Footprint"],
          ...[...groups.values()].map((g) => [
            g.refs.join(", "),
            String(g.refs.length),
            g.value || "—",
            g.footprint || "—",
          ]),
        ];
        const rows = cells.length;
        const id = `obj_${objIdCounter.current++}`;
        mergeWithHistory((st) => ({
          objects: [
            ...st.objects,
            {
              id,
              kind: "table",
              x: 340,
              y: 160 + rows * 9,
              rotation: 0,
              width: 4 * 96,
              height: rows * 18,
              sheetId: st.activeSheetId,
              props: { name: "BOM", rows, cols: 4, cells },
            },
          ],
          selectedIds: [id],
          selSub: "none",
        }));
        actions.flashToast(`BOM table placed — ${groups.size} line${groups.size > 1 ? "s" : ""}, ${comps.length} part${comps.length > 1 ? "s" : ""}`);
      },
      moveObject: (id, x, y) =>
        mergeWithHistory((s) => ({
          objects: s.objects.map((o) => (o.id === id ? { ...o, x, y } : o)),
        })),
      setObjectField: (id, patch) =>
        mergeWithHistory((s) => ({
          objects: s.objects.map((o) => (o.id === id ? { ...o, ...patch } : o)),
        })),
      setObjectProp: (id, key, value) =>
        mergeWithHistory((s) => ({
          objects: s.objects.map((o) =>
            o.id === id ? { ...o, props: { ...(o.props ?? {}), [key]: value } } : o,
          ),
        })),
      setBoardSetting: (key, value) =>
        merge((s) => ({ boardSettings: { ...s.boardSettings, [key]: value } })),
      setObjectText: (id, text) =>
        mergeWithHistory((s) => ({
          objects: s.objects.map((o) => (o.id === id ? { ...o, text } : o)),
        })),
      rotateSelectedPlaced: (deg) =>
        mergeWithHistory((s) => {
          const picked = s.objects.filter((o) => s.selectedIds.includes(o.id));
          if (picked.length === 0) return {};
          const { cx, cy } = selCenter(picked);
          const rad = (deg * Math.PI) / 180, cos = Math.cos(rad), sin = Math.sin(rad);
          // Rotate a point around the selection centre.
          const rot = (px: number, py: number): [number, number] => [
            Math.round(cx + (px - cx) * cos - (py - cy) * sin),
            Math.round(cy + (px - cx) * sin + (py - cy) * cos),
          ];
          const ids = new Set(s.selectedIds);
          return {
            objects: s.objects.map((o) => {
              if (!ids.has(o.id)) return o;
              const [nx, ny] = rot(o.x, o.y);
              const patch: Partial<CanvasObject> = {
                x: nx, y: ny,
                rotation: ((((o.rotation ?? 0) + deg) % 360) + 360) % 360,
              };
              if (o.endX != null && o.endY != null) {
                const [ex, ey] = rot(o.endX, o.endY);
                patch.endX = ex; patch.endY = ey;
              }
              return { ...o, ...patch };
            }),
          };
        }),
      flipSelectedV: () =>
        mergeWithHistory((s) => {
          const picked = s.objects.filter((o) => s.selectedIds.includes(o.id));
          if (picked.length === 0) return {};
          const { cy } = selCenter(picked);           // mirror across horizontal axis
          const ids = new Set(s.selectedIds);
          return {
            objects: s.objects.map((o) => {
              if (!ids.has(o.id)) return o;
              const p = { ...(o.props ?? {}) } as Record<string, unknown>;
              p.flipY = !p.flipY;                       // mirror the symbol itself too
              return {
                ...o,
                y: Math.round(2 * cy - o.y),
                endY: o.endY != null ? Math.round(2 * cy - o.endY) : undefined,
                props: p,
              };
            }),
          };
        }),
      flipSelectedH: () =>
        mergeWithHistory((s) => {
          const picked = s.objects.filter((o) => s.selectedIds.includes(o.id));
          if (picked.length === 0) return {};
          const { cx } = selCenter(picked);           // mirror across vertical axis
          const ids = new Set(s.selectedIds);
          return {
            objects: s.objects.map((o) => {
              if (!ids.has(o.id)) return o;
              const p = { ...(o.props ?? {}) } as Record<string, unknown>;
              p.flipX = !p.flipX;
              return {
                ...o,
                x: Math.round(2 * cx - o.x),
                endX: o.endX != null ? Math.round(2 * cx - o.endX) : undefined,
                props: p,
              };
            }),
          };
        }),
      copySelection: () =>
        merge((s) => {
          if (s.selectedIds.length === 0) return {};
          const sel = new Set(s.selectedIds);
          return { clipboardObjects: s.objects.filter((o) => sel.has(o.id)) };
        }),
      cutSelection: () =>
        mergeWithHistory((s) => {
          if (s.selectedIds.length === 0) return {};
          const sel = new Set(s.selectedIds);
          return {
            clipboardObjects: s.objects.filter((o) => sel.has(o.id)),
            objects: s.objects.filter((o) => !sel.has(o.id)),
            selectedIds: [],
          };
        }),
      pasteClipboard: () =>
        mergeWithHistory((s) => {
          if (s.clipboardObjects.length === 0) return {};
          const newIds: string[] = [];
          const cloned = s.clipboardObjects.map((o) => {
            const id = `obj_${objIdCounter.current++}`;
            newIds.push(id);
            return {
              ...o,
              id,
              x: o.x + 20,
              y: o.y + 20,
              endX: o.endX != null ? o.endX + 20 : undefined,
              endY: o.endY != null ? o.endY + 20 : undefined,
            } as CanvasObject;
          });
          return { objects: [...s.objects, ...cloned], selectedIds: newIds };
        }),
      startRubberBand: (x, y) =>
        merge({ rubberBand: { x1: x, y1: y, x2: x, y2: y } }),
      updateRubberBand: (x, y) =>
        merge((s) => (s.rubberBand ? { rubberBand: { ...s.rubberBand, x2: x, y2: y } } : {})),
      commitRubberBand: (additive) =>
        merge((s) => {
          if (!s.rubberBand) return {};
          const { x1, y1, x2, y2 } = s.rubberBand;
          const minX = Math.min(x1, x2);
          const maxX = Math.max(x1, x2);
          const minY = Math.min(y1, y2);
          const maxY = Math.max(y1, y2);
          const hits = s.objects.filter((o) => {
            const ox = o.endX != null ? (o.x + o.endX) / 2 : o.x;
            const oy = o.endY != null ? (o.y + o.endY) / 2 : o.y;
            return ox >= minX && ox <= maxX && oy >= minY && oy <= maxY;
          });
          const ids = hits
            .filter((o) => isSelectable(o.kind, s.boardSettings ?? {}, s.mode))
            .map((o) => o.id);
          return {
            rubberBand: null,
            selectedIds: additive ? Array.from(new Set([...s.selectedIds, ...ids])) : ids,
          };
        }),
      cancelRubberBand: () => merge({ rubberBand: null }),
      startLasso: (x, y) => merge({ lasso: [{ x, y }] }),
      updateLasso: (x, y) => merge((s) => (s.lasso ? { lasso: [...s.lasso, { x, y }] } : {})),
      commitLasso: (additive) =>
        merge((s) => {
          const poly = s.lasso;
          if (!poly || poly.length < 3) return { lasso: null };
          // Ray-casting point-in-polygon on each object's centre.
          const inside = (px: number, py: number) => {
            let c = false;
            for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
              const xi = poly[i].x, yi = poly[i].y, xj = poly[j].x, yj = poly[j].y;
              if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) c = !c;
            }
            return c;
          };
          const ids = s.objects
            .filter((o) => {
              const ox = o.endX != null ? (o.x + o.endX) / 2 : o.x;
              const oy = o.endY != null ? (o.y + o.endY) / 2 : o.y;
              return inside(ox, oy) && isSelectable(o.kind, s.boardSettings ?? {}, s.mode);
            })
            .map((o) => o.id);
          return {
            lasso: null,
            selectedIds: additive ? Array.from(new Set([...s.selectedIds, ...ids])) : ids,
          };
        }),
      cancelLasso: () => merge({ lasso: null }),
      setActivePcbLayer: (id) => merge({ activePcbLayer: id }),
      togglePcbLayerVis: (id) =>
        merge((s) => ({
          pcbLayers: s.pcbLayers.map((l) => (l.id === id ? { ...l, visible: !l.visible } : l)),
        })),
      setViewLayerHidden: (id, hidden = true) =>
        merge((s) => {
          if (id === null) return s.viewHiddenLayers.length ? { viewHiddenLayers: [] } : {};
          const rest = s.viewHiddenLayers.filter((x) => x !== id);
          return { viewHiddenLayers: hidden ? [...rest, id] : rest };
        }),
      togglePcbLayerLock: (id) =>
        merge((s) => ({
          pcbLayers: s.pcbLayers.map((l) => (l.id === id ? { ...l, locked: !l.locked } : l)),
        })),
      setPcbLayerColor: (id, color) =>
        mergeWithHistory((s) => ({
          pcbLayers: s.pcbLayers.map((l) => (l.id === id ? { ...l, color } : l)),
        })),
      setPcbLayerTransparency: (id, transparency) =>
        mergeWithHistory((s) => ({
          pcbLayers: s.pcbLayers.map((l) =>
            l.id === id ? { ...l, transparency: Math.max(0, Math.min(100, transparency)) } : l,
          ),
        })),
      setPcbLayerName: (id, name) =>
        mergeWithHistory((s) => ({
          pcbLayers: s.pcbLayers.map((l) => (l.id === id ? { ...l, name } : l)),
        })),
      setPcbBoard: (patch) =>
        mergeWithHistory((s) => ({ pcbBoard: { ...s.pcbBoard, ...patch } })),
      addPcbNet: (name, color, cls) =>
        mergeWithHistory((s) => {
          if (s.pcbNets.some((n) => n.name === name)) return {};
          return {
            pcbNets: [...s.pcbNets, { name, color: color ?? "#7C2DB9", cls }],
          };
        }),
      setPcbNetColor: (name, color) =>
        mergeWithHistory((s) => ({
          pcbNets: s.pcbNets.map((n) => (n.name === name ? { ...n, color } : n)),
        })),
      setPcbNetClass: (name, cls) =>
        mergeWithHistory((s) => ({
          pcbNets: s.pcbNets.map((n) => (n.name === name ? { ...n, cls } : n)),
        })),
      removePcbNet: (name) =>
        mergeWithHistory((s) => ({ pcbNets: s.pcbNets.filter((n) => n.name !== name) })),
      setPcbDefaults: (patch) =>
        mergeWithHistory((s) => ({ pcbDefaults: { ...s.pcbDefaults, ...patch } })),
      setTwoD: (patch) => merge((s) => ({ twoD: { ...s.twoD, ...patch } })),
      setThreeD: (patch) => merge((s) => ({ threeD: { ...s.threeD, ...patch } })),
      // ── Phase 3 — PCB Tools manager actions ─────────────────────────────
      addNetClass: () =>
        mergeWithHistory((s) => ({
          pcbNetClasses: [
            ...s.pcbNetClasses,
            { id: `nc${s.pcbNetClasses.length + 1}_${objIdCounter.current++}`, name: `Class ${s.pcbNetClasses.length + 1}`, trackWidth: 8, clearance: 6, viaSize: 24, viaDrill: 12, color: "#7C2DB9" },
          ],
        })),
      removeNetClass: (id) =>
        mergeWithHistory((s) => ({ pcbNetClasses: s.pcbNetClasses.filter((c) => c.id !== id) })),
      setNetClassField: (id, patch) =>
        mergeWithHistory((s) => ({
          pcbNetClasses: s.pcbNetClasses.map((c) => (c.id === id ? { ...c, ...patch } : c)),
        })),
      addDiffPair: () =>
        mergeWithHistory((s) => ({
          pcbDiffPairs: [
            ...s.pcbDiffPairs,
            { id: `dp_${objIdCounter.current++}`, name: `Pair ${s.pcbDiffPairs.length + 1}`, netA: "", netB: "", gap: 6, width: 6 },
          ],
        })),
      removeDiffPair: (id) =>
        mergeWithHistory((s) => ({ pcbDiffPairs: s.pcbDiffPairs.filter((p) => p.id !== id) })),
      setDiffPairField: (id, patch) =>
        mergeWithHistory((s) => ({
          pcbDiffPairs: s.pcbDiffPairs.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        })),
      addEqualLengthGroup: () =>
        mergeWithHistory((s) => ({
          pcbEqualLength: [
            ...s.pcbEqualLength,
            { id: `el_${objIdCounter.current++}`, name: `Group ${s.pcbEqualLength.length + 1}`, nets: [], target: 1000, tolerance: 50 },
          ],
        })),
      removeEqualLengthGroup: (id) =>
        mergeWithHistory((s) => ({ pcbEqualLength: s.pcbEqualLength.filter((g) => g.id !== id) })),
      setEqualLengthField: (id, patch) =>
        mergeWithHistory((s) => ({
          pcbEqualLength: s.pcbEqualLength.map((g) => (g.id === id ? { ...g, ...patch } : g)),
        })),
      addPadPair: () =>
        mergeWithHistory((s) => ({
          pcbPadPairs: [
            ...s.pcbPadPairs,
            { id: `pp_${objIdCounter.current++}`, name: `Pair ${s.pcbPadPairs.length + 1}`, pads: "", spacing: 100 },
          ],
        })),
      removePadPair: (id) =>
        mergeWithHistory((s) => ({ pcbPadPairs: s.pcbPadPairs.filter((p) => p.id !== id) })),
      setPadPairField: (id, patch) =>
        mergeWithHistory((s) => ({
          pcbPadPairs: s.pcbPadPairs.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        })),
      addCopper: () =>
        mergeWithHistory((s) => ({
          pcbCoppers: [
            ...s.pcbCoppers,
            { id: `cu_${objIdCounter.current++}`, name: `Copper ${s.pcbCoppers.length + 1}`, layer: s.activePcbLayer, net: "GND", clearance: 8, thermal: true, hatched: false },
          ],
        })),
      removeCopper: (id) =>
        mergeWithHistory((s) => ({ pcbCoppers: s.pcbCoppers.filter((c) => c.id !== id) })),
      setCopperField: (id, patch) =>
        mergeWithHistory((s) => ({
          pcbCoppers: s.pcbCoppers.map((c) => (c.id === id ? { ...c, ...patch } : c)),
        })),
      setTearDrop: (patch) =>
        mergeWithHistory((s) => ({ pcbTearDrop: { ...s.pcbTearDrop, ...patch } })),
      setDrcRuleSeverity: (id, severity) =>
        mergeWithHistory((s) => ({
          pcbDrcRules: s.pcbDrcRules.map((r) => (r.id === id ? { ...r, severity } : r)),
        })),
      setRemoveUnusedPadOpts: (patch) =>
        merge((s) => ({ removeUnusedPadOpts: { ...s.removeUnusedPadOpts, ...patch } })),
      addPcbLayer: () =>
        mergeWithHistory((s) => {
          const id = `layer_${objIdCounter.current++}`;
          return {
            pcbLayers: [
              ...s.pcbLayers,
              { id, name: `Layer ${s.pcbLayers.length + 1}`, color: "#7C2DB9", type: "signal", visible: true, locked: false, transparency: 0 },
            ],
          };
        }),
      removePcbLayer: (id) =>
        mergeWithHistory((s) => ({
          pcbLayers: s.pcbLayers.filter((l) => l.id !== id),
          activePcbLayer: s.activePcbLayer === id && s.pcbLayers.length > 1 ? s.pcbLayers[0].id : s.activePcbLayer,
        })),
      movePcbLayer: (id, dir) =>
        mergeWithHistory((s) => {
          const idx = s.pcbLayers.findIndex((l) => l.id === id);
          if (idx < 0) return {};
          const ni = idx + dir;
          if (ni < 0 || ni >= s.pcbLayers.length) return {};
          const next = s.pcbLayers.slice();
          [next[idx], next[ni]] = [next[ni], next[idx]];
          return { pcbLayers: next };
        }),
      // ── Phase 5 — IT-692 / IT-569 toolbar additions ────────────────────
      flashToast: (msg) => {
        merge({ toast: msg });
        setTimeout(() => {
          if (stateRef.current.toast === msg) merge({ toast: null });
        }, 2200);
      },
      toggleSnap: () => merge((s) => ({ snapEnabled: !s.snapEnabled })),
      setCornerOp: (patch) =>
        mergeWithHistory((s) => ({ cornerOp: { ...s.cornerOp, ...patch } })),
      setRoutingMode: (m) => merge({ routingMode: m }),
      setRoutingCorner: (c) => merge({ routingCorner: c }),
      // UIUX-89 — render style is a document view preference, like the grid
      // style: it applies in 2D and in 3D, and it survives a reload.
      setRenderStyle: (v) => {
        merge({ renderStyle: v });
        actions.flashToast(v === "outline" ? "Outline view — filled copper drawn as outlines" : "Normal view");
      },
      setRoutingWidth: (w) => mergeWithHistory({ routingWidth: w }),
      alignSelectedToGrid: () =>
        mergeWithHistory((s) => {
          if (s.selectedIds.length === 0) return {};
          const sel = new Set(s.selectedIds);
          // Treat gridSize as a unit-aware step; round x/y to nearest 10px so
          // placement is visually quantized. (Real-unit conversion is owned
          // by the canvas mapper — this is a coarse, undo-able snap.)
          const step = 10;
          return {
            objects: s.objects.map((o) =>
              sel.has(o.id)
                ? {
                    ...o,
                    x: Math.round(o.x / step) * step,
                    y: Math.round(o.y / step) * step,
                    endX: o.endX != null ? Math.round(o.endX / step) * step : undefined,
                    endY: o.endY != null ? Math.round(o.endY / step) * step : undefined,
                  }
                : o,
            ),
          };
        }),
      alignSelected: (mode) =>
        mergeWithHistory((s) => {
          const sel = s.objects.filter((o) => s.selectedIds.includes(o.id));
          if (sel.length < 2) return {};
          const xs = sel.map((o) => o.x), ys = sel.map((o) => o.y);
          const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
          const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
          const target = new Map<string, { x?: number; y?: number }>();
          sel.forEach((o) => {
            if (mode === "left") target.set(o.id, { x: minX });
            else if (mode === "right") target.set(o.id, { x: maxX });
            else if (mode === "hcenter") target.set(o.id, { x: cx });
            else if (mode === "top") target.set(o.id, { y: minY });
            else if (mode === "bottom") target.set(o.id, { y: maxY });
            else if (mode === "vcenter") target.set(o.id, { y: cy });
          });
          if (mode === "distH") {
            const byX = [...sel].sort((a, b) => a.x - b.x);
            const step = (maxX - minX) / (byX.length - 1);
            byX.forEach((o, i) => target.set(o.id, { x: minX + step * i }));
          }
          if (mode === "distV") {
            const byY = [...sel].sort((a, b) => a.y - b.y);
            const step = (maxY - minY) / (byY.length - 1);
            byY.forEach((o, i) => target.set(o.id, { y: minY + step * i }));
          }
          return {
            objects: s.objects.map((o) => {
              const t = target.get(o.id);
              if (!t) return o;
              const dx = t.x != null ? t.x - o.x : 0;
              const dy = t.y != null ? t.y - o.y : 0;
              return { ...o, x: o.x + dx, y: o.y + dy, endX: o.endX != null ? o.endX + dx : undefined, endY: o.endY != null ? o.endY + dy : undefined };
            }),
          };
        }),
      setSelectionPos: (axis, value) =>
        mergeWithHistory((s) => {
          const picked = s.objects.filter((o) => s.selectedIds.includes(o.id));
          if (picked.length === 0 || !Number.isFinite(value)) return {};
          // Move by the delta from the selection's current bbox-min → so a
          // multi-selection shifts as a unit rather than stacking.
          const ref = Math.min(...picked.map((o) => (axis === "x" ? o.x : o.y)));
          const d = value - ref;
          if (d === 0) return {};
          const ids = new Set(s.selectedIds);
          return {
            objects: s.objects.map((o) => {
              if (!ids.has(o.id)) return o;
              return axis === "x"
                ? { ...o, x: o.x + d, endX: o.endX != null ? o.endX + d : undefined }
                : { ...o, y: o.y + d, endY: o.endY != null ? o.endY + d : undefined };
            }),
          };
        }),
      setSelectionRotation: (deg) =>
        mergeWithHistory((s) => {
          if (s.selectedIds.length === 0 || !Number.isFinite(deg)) return {};
          const r = (((deg % 360) + 360) % 360);
          const ids = new Set(s.selectedIds);
          return { objects: s.objects.map((o) => (ids.has(o.id) ? { ...o, rotation: r } : o)) };
        }),
    };
  }, [merge, mergeWithHistory, saveQueue]);

  // Saving on purpose (Ctrl+S, File › Save, Finish) writes the board now.
  React.useEffect(() => registerSaveFlusher("pcb", () => actions.flushDoc()), [actions]);

  return (
    <StateCtx.Provider value={state}>
      <ActionsCtx.Provider value={actions}>
        <DocScopeCtx.Provider value={docScope}>{children}</DocScopeCtx.Provider>
      </ActionsCtx.Provider>
    </StateCtx.Provider>
  );
}

/** The product whose board the store holds (P2-EDITOR-4), or null. The
 *  editor route waits for it to match its URL before mounting an editor. */
export function usePcbDocScope(): EditorScope | null {
  return React.useContext(DocScopeCtx);
}

export function usePcbState(): PcbState {
  const ctx = React.useContext(StateCtx);
  if (!ctx) throw new Error("usePcbState must be used within PcbProvider");
  return ctx;
}

export function usePcbActions(): PcbActions {
  const ctx = React.useContext(ActionsCtx);
  if (!ctx) throw new Error("usePcbActions must be used within PcbProvider");
  return ctx;
}

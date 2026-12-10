// Every setting of the slicer, as the Print page lists them (owner, 2026-12-10, on the dev team's slicer: "every
// customisation option is there"). One table for the tabs, the search and the "changed" marks: each setting's tab,
// group, words, unit, and where its value lives — a value the process works out (`tune`), or one of the six the page
// shows first (material, walls, infill, supports, brim). Words are a maker's, not a slicer engineer's, and the unit
// sits beside the number, never in the label.
//
// Pure, relative imports only (node:test).

import {
  defaultSettings,
  defaultTune,
  MATERIALS,
  TUNE_CHOICE,
  TUNE_NUM,
  type Printer,
  type PrintSettings,
  type TuneKey,
} from "./profiles";

export type TabId =
  | "quality"
  | "strength"
  | "speed"
  | "fiveAxis"
  | "support"
  | "others"
  | "filament"
  | "machine";

/** The Process panel's tabs, in the dev team's slicer's order. The filament's own settings open from its row in the
 *  left panel (Filament 1 · Edit), as theirs do. */
export const TABS: readonly { id: TabId; label: string }[] = [
  { id: "quality", label: "Quality" },
  { id: "strength", label: "Strength" },
  { id: "speed", label: "Speed" },
  { id: "fiveAxis", label: "5-Axis" },
  { id: "support", label: "Support" },
  { id: "others", label: "Others" },
  { id: "machine", label: "Machine" },
];

export const TAB_LABEL: Record<TabId, string> = {
  quality: "Quality",
  strength: "Strength",
  speed: "Speed",
  fiveAxis: "5-Axis",
  support: "Support",
  others: "Others",
  filament: "Filament",
  machine: "Machine",
};

/** The settings shown only with Advanced on: the expert ones (line widths, size corrections, patterns, gaps). With
 *  it off each tab keeps what a maker sets. */
export const ADVANCED_KEYS: ReadonlySet<string> = new Set([
  "widthDefault",
  "widthFirst",
  "widthOuter",
  "widthInner",
  "widthTop",
  "widthSparse",
  "widthSolid",
  "widthSupport",
  "holeComp",
  "contourComp",
  "elephantFoot",
  "topPattern",
  "bottomPattern",
  "infillAngle",
  "speedSolid",
  "speedTop",
  "speedSupport",
  "supportTopGap",
  "supportXYGap",
  "supportSpacing",
  "skirtDistance",
  "retractSpeed",
]);

/** The six the page shows first, kept on the settings themselves (not in `tune`). */
export type BasicKey = "material" | "walls" | "infill" | "supports" | "brim";

type Base = { tab: TabId; group: string; label: string; hint?: string };
export type Field =
  | (Base & {
      kind: "number";
      key: TuneKey | "walls" | "infill";
      unit?: string;
      min: number;
      max: number;
      step: number;
    })
  | (Base & {
      kind: "choice";
      key: TuneKey | "material";
      options: readonly { value: string; label: string }[];
    })
  | (Base & {
      kind: "switch";
      key: "supports" | "brim" | "supportPlateOnly";
      on: string;
      off: string;
    });

const n = (
  tab: TabId,
  group: string,
  key: TuneKey,
  label: string,
  unit?: string,
  hint?: string,
): Field => {
  const r = TUNE_NUM[key]!;
  return {
    tab,
    group,
    key,
    label,
    unit,
    hint,
    kind: "number",
    min: r.min,
    max: r.max,
    step: r.step,
  };
};
const choice = (
  tab: TabId,
  group: string,
  key: TuneKey,
  label: string,
  words: Record<string, string>,
  hint?: string,
): Field => ({
  tab,
  group,
  key,
  label,
  hint,
  kind: "choice",
  options: (TUNE_CHOICE[key] ?? []).map((v) => ({
    value: v,
    label: words[v] ?? v,
  })),
});

export const FIELDS: readonly Field[] = [
  // Quality
  n(
    "quality",
    "Layer height",
    "layerHeight",
    "Layer height",
    "mm",
    "Thinner layers look smoother and take longer.",
  ),
  n(
    "quality",
    "Layer height",
    "firstLayerHeight",
    "First layer height",
    "mm",
    "A thicker first layer holds to the plate better.",
  ),
  n(
    "quality",
    "Line width",
    "widthDefault",
    "Default",
    "mm",
    "Every line width below follows it unless set on its own.",
  ),
  n("quality", "Line width", "widthFirst", "First layer", "mm"),
  n("quality", "Line width", "widthOuter", "Outer wall", "mm"),
  n("quality", "Line width", "widthInner", "Inner wall", "mm"),
  n("quality", "Line width", "widthTop", "Top surface", "mm"),
  n("quality", "Line width", "widthSparse", "Sparse infill", "mm"),
  n("quality", "Line width", "widthSolid", "Solid infill", "mm"),
  n("quality", "Line width", "widthSupport", "Support", "mm"),
  choice(
    "quality",
    "Seam",
    "seam",
    "Seam position",
    { aligned: "Aligned", nearest: "Nearest", back: "Back", random: "Random" },
    "Where each wall starts and ends. Aligned keeps it on one line up the side.",
  ),
  n(
    "quality",
    "Precision",
    "holeComp",
    "Hole size",
    "mm",
    "More than 0 makes holes bigger, so screws and plugs fit.",
  ),
  n(
    "quality",
    "Precision",
    "contourComp",
    "Outline size",
    "mm",
    "More than 0 makes the part bigger all round.",
  ),
  n(
    "quality",
    "Precision",
    "elephantFoot",
    "Elephant foot",
    "mm",
    "Pulls the first layer in where it spreads under the nozzle.",
  ),
  // Strength
  {
    tab: "strength",
    group: "Walls",
    key: "walls",
    label: "Wall loops",
    kind: "number",
    min: 1,
    max: 10,
    step: 1,
    hint: "More walls make a stronger, heavier part.",
  },
  n("strength", "Top and bottom", "topLayers", "Top layers"),
  n("strength", "Top and bottom", "bottomLayers", "Bottom layers"),
  choice("strength", "Top and bottom", "topPattern", "Top surface pattern", {
    lines: "Lines",
    concentric: "Concentric",
  }),
  choice(
    "strength",
    "Top and bottom",
    "bottomPattern",
    "Bottom surface pattern",
    { lines: "Lines", concentric: "Concentric" },
  ),
  {
    tab: "strength",
    group: "Infill",
    key: "infill",
    label: "Sparse infill density",
    kind: "number",
    unit: "%",
    min: 0,
    max: 100,
    step: 5,
    hint: "How full the inside is. 15 % is plenty for a case.",
  },
  choice("strength", "Infill", "infillPattern", "Sparse infill pattern", {
    rectilinear: "Rectilinear",
    grid: "Grid",
    triangles: "Triangles",
  }),
  n("strength", "Infill", "infillAngle", "Infill direction", "°"),
  // Speed
  n(
    "speed",
    "First layer",
    "speedFirst",
    "First layer",
    "mm/s",
    "Slow, so the first layer sticks.",
  ),
  n("speed", "Other layers", "speedOuter", "Outer wall", "mm/s"),
  n("speed", "Other layers", "speedInner", "Inner wall", "mm/s"),
  n("speed", "Other layers", "speedSparse", "Sparse infill", "mm/s"),
  n("speed", "Other layers", "speedSolid", "Solid infill", "mm/s"),
  n("speed", "Other layers", "speedTop", "Top surface", "mm/s"),
  n("speed", "Other layers", "speedSupport", "Support", "mm/s"),
  n(
    "speed",
    "Travel",
    "speedTravel",
    "Travel",
    "mm/s",
    "How fast the nozzle moves between lines without printing.",
  ),
  // Support
  {
    tab: "support",
    group: "Supports",
    key: "supports",
    label: "Supports",
    kind: "switch",
    on: "Where needed",
    off: "Off",
  },
  n(
    "support",
    "Supports",
    "supportAngle",
    "Threshold angle",
    "°",
    "Anything that hangs out flatter than this gets support.",
  ),
  {
    tab: "support",
    group: "Supports",
    key: "supportPlateOnly",
    label: "From the plate only",
    kind: "switch",
    on: "On",
    off: "Off",
    hint: "No support standing on the part itself.",
  },
  n(
    "support",
    "Gaps",
    "supportTopGap",
    "Gap under the part",
    "mm",
    "A bigger gap breaks away easier; a smaller one leaves a cleaner underside.",
  ),
  n("support", "Gaps", "supportXYGap", "Gap round the part", "mm"),
  n("support", "Gaps", "supportSpacing", "Line spacing", "mm"),
  n(
    "support",
    "Raft",
    "raftLayers",
    "Raft layers",
    undefined,
    "Layers printed under the whole part first. Use for a warping material.",
  ),
  // Others
  n(
    "others",
    "Skirt",
    "skirtLoops",
    "Skirt loops",
    undefined,
    "Lines round the part, a little way off, to start the flow.",
  ),
  n("others", "Skirt", "skirtDistance", "Skirt distance", "mm"),
  {
    tab: "others",
    group: "Brim",
    key: "brim",
    label: "Brim",
    kind: "switch",
    on: "On",
    off: "Off",
    hint: "A thin rim round the first layer holds it down.",
  },
  n("others", "Brim", "brimWidth", "Brim width", "mm"),
  // Filament
  {
    tab: "filament",
    group: "Filament",
    key: "material",
    label: "Material",
    kind: "choice",
    options: MATERIALS.map((m) => ({ value: m.id, label: m.id })),
  },
  n("filament", "Filament", "density", "Density", "g/cm³"),
  n(
    "filament",
    "Filament",
    "costPerKg",
    "Cost",
    "$ / kg",
    "For the cost of each print.",
  ),
  n("filament", "Temperature", "nozzleTempFirst", "Nozzle, first layer", "°C"),
  n("filament", "Temperature", "nozzleTemp", "Nozzle, other layers", "°C"),
  n("filament", "Temperature", "bedTempFirst", "Bed, first layer", "°C"),
  n("filament", "Temperature", "bedTemp", "Bed, other layers", "°C"),
  n(
    "filament",
    "Flow and cooling",
    "flow",
    "Flow ratio",
    undefined,
    "Below 1 lays less plastic; for a spool that prints too thick.",
  ),
  n(
    "filament",
    "Flow and cooling",
    "maxSpeed",
    "Fastest it prints",
    "mm/s",
    "No line prints faster than this, whatever the Speed tab says.",
  ),
  n("filament", "Flow and cooling", "fan", "Fan", "%"),
  // Machine
  n(
    "machine",
    "Retraction",
    "retractLength",
    "Retraction length",
    "mm",
    "Pulls the filament back before a travel, so it doesn't string.",
  ),
  n("machine", "Retraction", "retractSpeed", "Retraction speed", "mm/s"),
  n(
    "machine",
    "Retraction",
    "zHop",
    "Lift on travel",
    "mm",
    "Raises the nozzle over the part between lines.",
  ),
];

/** A setting's value now (a number, a choice, or on/off). */
export function valueOf(
  f: Field,
  s: PrintSettings,
  printer: Printer | null,
): number | string | boolean {
  if (f.key === "material") return s.material;
  if (f.key === "walls") return s.walls;
  if (f.key === "infill") return s.infill;
  if (f.key === "supports") return s.supports === "auto";
  if (f.key === "brim") return s.brim;
  const k = f.key as TuneKey;
  return s.tune[k] ?? defaultTune(printer, s, s.tune)[k];
}

/** What the setting is when nothing is changed (the process, printer and material's own value). */
export function defaultOf(
  f: Field,
  s: PrintSettings,
  printer: Printer | null,
  material: string | null,
): number | string | boolean {
  const d = defaultSettings(material);
  if (f.key === "material") return d.material;
  if (f.key === "walls") return d.walls;
  if (f.key === "infill") return d.infill;
  if (f.key === "supports") return d.supports === "auto";
  if (f.key === "brim") return d.brim;
  const rest = { ...s.tune };
  delete rest[f.key as TuneKey];
  return defaultTune(printer, s, rest)[f.key as TuneKey];
}

/** The settings with one value set. */
export function withValue(
  f: Field,
  s: PrintSettings,
  v: number | string | boolean,
): PrintSettings {
  if (f.key === "material")
    return { ...s, material: v as PrintSettings["material"] };
  if (f.key === "walls") return { ...s, walls: v as number };
  if (f.key === "infill") return { ...s, infill: v as number };
  if (f.key === "supports") return { ...s, supports: v ? "auto" : "off" };
  if (f.key === "brim") return { ...s, brim: v as boolean };
  return { ...s, tune: { ...s.tune, [f.key]: v } };
}

/** The settings with one value put back to its default. */
export function withDefault(
  f: Field,
  s: PrintSettings,
  material: string | null,
): PrintSettings {
  if (isTune(f.key)) {
    const tune = { ...s.tune };
    delete tune[f.key];
    return { ...s, tune };
  }
  return withValue(f, s, defaultOf(f, s, null, material));
}

function isTune(k: string): k is TuneKey {
  return !["material", "walls", "infill", "supports", "brim"].includes(k);
}

const close = (a: unknown, b: unknown) =>
  typeof a === "number" && typeof b === "number"
    ? Math.abs(a - b) < 1e-9
    : a === b;

/** Whether the maker changed it from its default. */
export function changed(
  f: Field,
  s: PrintSettings,
  printer: Printer | null,
  material: string | null,
): boolean {
  if (isTune(f.key) && !(f.key in s.tune)) return false;
  return !close(valueOf(f, s, printer), defaultOf(f, s, printer, material));
}

/** The settings the maker changed, in the table's order. */
export function changedFields(
  s: PrintSettings,
  printer: Printer | null,
  material: string | null,
): Field[] {
  return FIELDS.filter((f) => changed(f, s, printer, material));
}

/** The settings whose words hold every word of the search. */
export function searchFields(q: string): Field[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return FIELDS.filter((f) => {
    const hay =
      `${f.label} ${f.group} ${TAB_LABEL[f.tab]} ${f.hint ?? ""}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

/** A number as the field shows it: no more decimals than its step has. */
export function numberWords(v: number, step: number): string {
  const d = step >= 1 ? 0 : Math.min(3, Math.ceil(-Math.log10(step) - 1e-9));
  return String(Number(v.toFixed(d)));
}

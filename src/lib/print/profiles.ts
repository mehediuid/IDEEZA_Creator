// Print on your own 3D printer (owner, 2026-12-10): the printers, materials and quality steps the
// Print panel and its Properties page offer. Plain filament printers only (resin is out, plan D10).
// A printer's plate is the size the parts must fit; its nozzle sets the line width.
//
// Pure, relative imports only (node:test).

export type PrinterId =
  | "bambu-a1"
  | "bambu-a1-mini"
  | "bambu-p1s"
  | "bambu-x1c"
  | "prusa-mk4s"
  | "prusa-mini"
  | "creality-ender3-v3"
  | "creality-k1"
  | "anycubic-kobra3"
  | "elegoo-neptune4"
  | "other";

export type Printer = {
  id: PrinterId;
  name: string;
  /** Build volume, millimetres: width (x) × depth (y) × height (z). */
  plate: [number, number, number];
  nozzle: number;
  /** Fastest it is asked to print walls, mm/s; infill runs 1.5× that, capped by the material. */
  speed: number;
};

export const PRINTERS: readonly Printer[] = [
  {
    id: "bambu-a1",
    name: "Bambu Lab A1",
    plate: [256, 256, 256],
    nozzle: 0.4,
    speed: 120,
  },
  {
    id: "bambu-a1-mini",
    name: "Bambu Lab A1 mini",
    plate: [180, 180, 180],
    nozzle: 0.4,
    speed: 120,
  },
  {
    id: "bambu-p1s",
    name: "Bambu Lab P1S",
    plate: [256, 256, 256],
    nozzle: 0.4,
    speed: 150,
  },
  {
    id: "bambu-x1c",
    name: "Bambu Lab X1 Carbon",
    plate: [256, 256, 256],
    nozzle: 0.4,
    speed: 150,
  },
  {
    id: "prusa-mk4s",
    name: "Prusa MK4S",
    plate: [250, 210, 220],
    nozzle: 0.4,
    speed: 100,
  },
  {
    id: "prusa-mini",
    name: "Prusa MINI+",
    plate: [180, 180, 180],
    nozzle: 0.4,
    speed: 80,
  },
  {
    id: "creality-ender3-v3",
    name: "Creality Ender-3 V3",
    plate: [220, 220, 250],
    nozzle: 0.4,
    speed: 100,
  },
  {
    id: "creality-k1",
    name: "Creality K1",
    plate: [220, 220, 250],
    nozzle: 0.4,
    speed: 150,
  },
  {
    id: "anycubic-kobra3",
    name: "Anycubic Kobra 3",
    plate: [250, 250, 260],
    nozzle: 0.4,
    speed: 120,
  },
  {
    id: "elegoo-neptune4",
    name: "Elegoo Neptune 4",
    plate: [225, 225, 265],
    nozzle: 0.4,
    speed: 120,
  },
];

/** "Another printer": the maker's own plate and nozzle. */
export type OtherPrinter = { plate: [number, number, number]; nozzle: number };
export const OTHER_DEFAULT: OtherPrinter = {
  plate: [220, 220, 250],
  nozzle: 0.4,
};

export function printerOf(
  id: PrinterId | null,
  other: OtherPrinter = OTHER_DEFAULT,
): Printer | null {
  if (!id) return null;
  if (id === "other")
    return {
      id: "other",
      name: "Another printer",
      plate: other.plate,
      nozzle: other.nozzle,
      speed: 80,
    };
  return PRINTERS.find((p) => p.id === id) ?? null;
}

export type MaterialId = "PLA" | "PETG" | "ASA" | "TPU";

export type Material = {
  id: MaterialId;
  /** g/cm³ — for the grams the print takes. */
  density: number;
  nozzleC: number;
  bedC: number;
  /** Highest speed it prints well at, mm/s (TPU is slow). */
  maxSpeed: number;
  note: string;
};

/** The spec's own materials (lib/spec/types MATERIALS), with their print temperatures. */
export const MATERIALS: readonly Material[] = [
  {
    id: "PLA",
    density: 1.24,
    nozzleC: 210,
    bedC: 60,
    maxSpeed: 150,
    note: "Easy to print, stiff",
  },
  {
    id: "PETG",
    density: 1.27,
    nozzleC: 240,
    bedC: 75,
    maxSpeed: 120,
    note: "Tough, everyday",
  },
  {
    id: "ASA",
    density: 1.07,
    nozzleC: 255,
    bedC: 95,
    maxSpeed: 110,
    note: "Takes sun and rain",
  },
  {
    id: "TPU",
    density: 1.21,
    nozzleC: 225,
    bedC: 40,
    maxSpeed: 35,
    note: "Soft and bendy",
  },
];

export function materialOf(id: string | null | undefined): Material {
  return MATERIALS.find((m) => m.id === id) ?? MATERIALS[1];
}

export type QualityId = "draft" | "standard" | "fine";

export const QUALITY: readonly {
  id: QualityId;
  label: string;
  layer: number;
}[] = [
  { id: "draft", label: "Draft", layer: 0.28 },
  { id: "standard", label: "Standard", layer: 0.2 },
  { id: "fine", label: "Fine", layer: 0.12 },
];

export function layerOf(q: QualityId): number {
  return QUALITY.find((x) => x.id === q)?.layer ?? 0.2;
}

// ───────────────────────── every setting ─────────────────────────
//
// The slicer's full set (owner, 2026-12-10, on the dev team's slicer: "every customisation option is there; ours
// will be like it, but look at its UX"): the same tabs a filament slicer has — Quality, Strength, Speed, Support,
// Others, Filament, Machine. Each value starts from the printer, the material and the Quality step (a "process"), and
// only what the maker changes is kept (`tune`), so a new printer or step moves every value they left alone, and each
// changed one can be put back on its own.

export type Seam = "aligned" | "nearest" | "back" | "random";
export type InfillPattern = "rectilinear" | "grid" | "triangles";
export type SurfacePattern = "lines" | "concentric";

export type Tune = {
  // Quality
  layerHeight: number;
  firstLayerHeight: number;
  widthDefault: number;
  widthFirst: number;
  widthOuter: number;
  widthInner: number;
  widthTop: number;
  widthSparse: number;
  widthSolid: number;
  widthSupport: number;
  seam: Seam;
  holeComp: number;
  contourComp: number;
  elephantFoot: number;
  // Strength
  topLayers: number;
  bottomLayers: number;
  topPattern: SurfacePattern;
  bottomPattern: SurfacePattern;
  infillPattern: InfillPattern;
  infillAngle: number;
  // Speed, mm/s
  speedFirst: number;
  speedOuter: number;
  speedInner: number;
  speedSparse: number;
  speedSolid: number;
  speedTop: number;
  speedSupport: number;
  speedTravel: number;
  // Support
  supportAngle: number;
  supportPlateOnly: boolean;
  supportTopGap: number;
  supportXYGap: number;
  supportSpacing: number;
  raftLayers: number;
  // Others
  skirtLoops: number;
  skirtDistance: number;
  brimWidth: number;
  // Filament
  nozzleTemp: number;
  nozzleTempFirst: number;
  bedTemp: number;
  bedTempFirst: number;
  flow: number;
  maxSpeed: number;
  fan: number;
  density: number;
  costPerKg: number;
  // Machine
  retractLength: number;
  retractSpeed: number;
  zHop: number;
};

export type TuneKey = keyof Tune;

/** What each material costs a kilogram (US dollars) and how hard its fan runs, as a slicer's filament profile has it. */
const FILAMENT: Record<MaterialId, { cost: number; fan: number }> = {
  PLA: { cost: 20, fan: 100 },
  PETG: { cost: 22, fan: 50 },
  ASA: { cost: 28, fan: 30 },
  TPU: { cost: 32, fan: 80 },
};

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Every value as the process, printer and material set it, before anything the maker changed. */
export function defaultTune(
  printer: Printer | null,
  settings: Pick<PrintSettings, "quality" | "material">,
  tune: Partial<Tune> = {},
): Tune {
  const nozzle = printer?.nozzle ?? 0.4;
  const s = printer?.speed ?? 100;
  const mat = materialOf(settings.material);
  const h = layerOf(settings.quality);
  // Line widths follow the default one unless set themselves.
  const wd = tune.widthDefault ?? r2(nozzle * 1.05);
  const layer = tune.layerHeight ?? h;
  const shells = Math.max(3, Math.ceil(0.8 / layer));
  return {
    layerHeight: h,
    firstLayerHeight: r2(Math.max(0.2, layer)),
    widthDefault: r2(nozzle * 1.05),
    widthFirst: r2(nozzle * 1.25),
    widthOuter: wd,
    widthInner: r2(wd * 1.07),
    widthTop: wd,
    widthSparse: r2(wd * 1.07),
    widthSolid: wd,
    widthSupport: wd,
    seam: "aligned",
    holeComp: 0,
    contourComp: 0,
    elephantFoot: 0,
    topLayers: shells,
    bottomLayers: shells,
    topPattern: "lines",
    bottomPattern: "lines",
    infillPattern: "rectilinear",
    infillAngle: 45,
    speedFirst: 35,
    speedOuter: Math.round(s * 0.6),
    speedInner: s,
    speedSparse: Math.round(s * 1.4),
    speedSolid: s,
    speedTop: Math.round(s * 0.8),
    speedSupport: Math.round(s * 1.2),
    speedTravel: Math.max(150, Math.round(s * 1.5)),
    supportAngle: 45,
    supportPlateOnly: false,
    supportTopGap: 0.2,
    supportXYGap: 0.35,
    supportSpacing: 2,
    raftLayers: 0,
    skirtLoops: 0,
    skirtDistance: 3,
    brimWidth: 5,
    nozzleTemp: mat.nozzleC,
    nozzleTempFirst: tune.nozzleTemp ?? mat.nozzleC,
    bedTemp: mat.bedC,
    bedTempFirst: tune.bedTemp ?? mat.bedC,
    flow: 1,
    maxSpeed: mat.maxSpeed,
    fan: FILAMENT[mat.id].fan,
    density: mat.density,
    costPerKg: FILAMENT[mat.id].cost,
    retractLength: 0.8,
    retractSpeed: 40,
    zHop: 0,
  };
}

/** The values the print uses: the defaults with what the maker changed laid over them. */
export function tuneOf(settings: PrintSettings, printer: Printer | null): Tune {
  return { ...defaultTune(printer, settings, settings.tune), ...settings.tune };
}

/** A number setting's range and step; a choice setting's options. */
type NumSpec = { min: number; max: number; step: number };
export const TUNE_NUM: { [K in TuneKey]?: NumSpec } = {
  layerHeight: { min: 0.04, max: 0.6, step: 0.02 },
  firstLayerHeight: { min: 0.08, max: 0.6, step: 0.02 },
  widthDefault: { min: 0.1, max: 2, step: 0.01 },
  widthFirst: { min: 0.1, max: 2, step: 0.01 },
  widthOuter: { min: 0.1, max: 2, step: 0.01 },
  widthInner: { min: 0.1, max: 2, step: 0.01 },
  widthTop: { min: 0.1, max: 2, step: 0.01 },
  widthSparse: { min: 0.1, max: 2, step: 0.01 },
  widthSolid: { min: 0.1, max: 2, step: 0.01 },
  widthSupport: { min: 0.1, max: 2, step: 0.01 },
  holeComp: { min: -2, max: 2, step: 0.05 },
  contourComp: { min: -2, max: 2, step: 0.05 },
  elephantFoot: { min: 0, max: 1, step: 0.05 },
  topLayers: { min: 0, max: 30, step: 1 },
  bottomLayers: { min: 0, max: 30, step: 1 },
  infillAngle: { min: 0, max: 180, step: 5 },
  speedFirst: { min: 5, max: 500, step: 5 },
  speedOuter: { min: 5, max: 500, step: 5 },
  speedInner: { min: 5, max: 500, step: 5 },
  speedSparse: { min: 5, max: 500, step: 5 },
  speedSolid: { min: 5, max: 500, step: 5 },
  speedTop: { min: 5, max: 500, step: 5 },
  speedSupport: { min: 5, max: 500, step: 5 },
  speedTravel: { min: 20, max: 1000, step: 10 },
  supportAngle: { min: 0, max: 90, step: 5 },
  supportTopGap: { min: 0, max: 1, step: 0.02 },
  supportXYGap: { min: 0, max: 3, step: 0.05 },
  supportSpacing: { min: 0.5, max: 10, step: 0.5 },
  raftLayers: { min: 0, max: 10, step: 1 },
  skirtLoops: { min: 0, max: 10, step: 1 },
  skirtDistance: { min: 0, max: 30, step: 0.5 },
  brimWidth: { min: 0, max: 30, step: 0.5 },
  nozzleTemp: { min: 150, max: 320, step: 5 },
  nozzleTempFirst: { min: 150, max: 320, step: 5 },
  bedTemp: { min: 0, max: 120, step: 5 },
  bedTempFirst: { min: 0, max: 120, step: 5 },
  flow: { min: 0.8, max: 1.2, step: 0.01 },
  maxSpeed: { min: 5, max: 500, step: 5 },
  fan: { min: 0, max: 100, step: 5 },
  density: { min: 0.8, max: 2, step: 0.01 },
  costPerKg: { min: 0, max: 200, step: 1 },
  retractLength: { min: 0, max: 10, step: 0.1 },
  retractSpeed: { min: 5, max: 100, step: 5 },
  zHop: { min: 0, max: 2, step: 0.1 },
};
export const TUNE_CHOICE: { [K in TuneKey]?: readonly string[] } = {
  seam: ["aligned", "nearest", "back", "random"],
  topPattern: ["lines", "concentric"],
  bottomPattern: ["lines", "concentric"],
  infillPattern: ["rectilinear", "grid", "triangles"],
};

/** What the maker changed, read back: each value in its range or one of its choices, the rest dropped. */
function tuneRead(raw: unknown): Partial<Tune> {
  const out: Record<string, unknown> = {};
  if (!raw || typeof raw !== "object") return out as Partial<Tune>;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const num = TUNE_NUM[k as TuneKey];
    const choice = TUNE_CHOICE[k as TuneKey];
    if (
      num &&
      typeof v === "number" &&
      Number.isFinite(v) &&
      v >= num.min &&
      v <= num.max
    )
      out[k] = v;
    else if (choice && typeof v === "string" && choice.includes(v)) out[k] = v;
    else if (k === "supportPlateOnly" && typeof v === "boolean") out[k] = v;
  }
  return out as Partial<Tune>;
}

/** A part's own changes, as a slicer's Object panel keeps them: its size along each of its axes (% of the real part)
 *  and its turn about x and y (degrees). Where each copy sits and its turn on the plate are the moves. */
export type ObjectTune = {
  scale: [number, number, number];
  rx: number;
  ry: number;
};
export const OBJECT_DEFAULT: ObjectTune = {
  scale: [100, 100, 100],
  rx: 0,
  ry: 0,
};

export const deg = (n: number) =>
  Math.round((((n % 360) + 360) % 360) * 10) / 10;

export type PrintSettings = {
  material: MaterialId;
  quality: QualityId;
  /** Sparse infill, 0–100 %. */
  infill: number;
  /** Wall loops, 1–10. */
  walls: number;
  supports: "auto" | "off";
  brim: boolean;
  /** How many of each printed part (id → count, 0 = left off the plate). */
  copies: Record<string, number>;
  /** Size, % of the real product (a part bigger than the printer is printed smaller only when asked). */
  scale: number;
  /** Parts moved or turned by hand on the plate, `<partId>#<copy>` → centre (mm) and turn about z (degrees). Empty =
   *  the slicer's own layout. */
  moves: Record<string, { x: number; y: number; rot: number }>;
  /** Each part's own size and turn about x and y (part id → change); missing = as built. */
  objects: Record<string, ObjectTune>;
  /** The settings the maker changed from the process, printer and material (every other value follows them). */
  tune: Partial<Tune>;
  /** Print mode: Auto picks the printer's own (Fast, flat layers, on every 3-axis printer); Mixed and 5-axis need a
   *  5-axis printer, which no printer in the list is. */
  mode: PrintMode;
};

export type PrintMode = "auto" | "fast" | "mixed" | "five";

/** The recommended start: the product's own material, Standard layers, 15 % infill, 2 walls. */
export function defaultSettings(
  material: string | null | undefined,
): PrintSettings {
  return {
    material: materialOf(material).id,
    quality: "standard",
    infill: 15,
    walls: 2,
    supports: "auto",
    brim: false,
    copies: {},
    scale: 100,
    moves: {},
    objects: {},
    tune: {},
    mode: "auto",
  };
}

/** Settings read back from storage, anything missing or odd put back to the default. */
export function normalizeSettings(
  raw: unknown,
  material: string | null | undefined,
): PrintSettings {
  const d = defaultSettings(material);
  if (!raw || typeof raw !== "object") return d;
  const r = raw as Partial<PrintSettings>;
  const copies: Record<string, number> = {};
  if (r.copies && typeof r.copies === "object") {
    for (const [k, v] of Object.entries(r.copies))
      if (Number.isInteger(v) && v >= 0 && v <= 20) copies[k] = v;
  }
  return {
    material: MATERIALS.some((m) => m.id === r.material)
      ? (r.material as MaterialId)
      : d.material,
    quality: QUALITY.some((q) => q.id === r.quality)
      ? (r.quality as QualityId)
      : d.quality,
    infill:
      typeof r.infill === "number" && r.infill >= 0 && r.infill <= 100
        ? Math.round(r.infill)
        : d.infill,
    walls:
      Number.isInteger(r.walls) &&
      (r.walls as number) >= 1 &&
      (r.walls as number) <= 10
        ? (r.walls as number)
        : 2,
    supports: r.supports === "off" ? "off" : "auto",
    brim: r.brim === true,
    copies,
    scale:
      typeof r.scale === "number" && r.scale >= 10 && r.scale <= 100
        ? Math.round(r.scale)
        : 100,
    moves: movesOf(r.moves),
    objects: objectsOf(r.objects),
    tune: tuneRead(r.tune),
    // A 3-axis printer prints Auto or Fast; Mixed and 5-axis read back as Auto.
    mode: r.mode === "fast" ? "fast" : "auto",
  };
}

const num = (n: unknown, lim = 2000) =>
  typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= lim;

/** Hand moves read back, anything odd dropped. */
function movesOf(raw: unknown): PrintSettings["moves"] {
  const out: PrintSettings["moves"] = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const m = v as { x?: unknown; y?: unknown; rot?: unknown } | null;
    if (m && num(m.x) && num(m.y) && num(m.rot, 3600)) {
      out[k] = {
        x: Math.round((m.x as number) * 10) / 10,
        y: Math.round((m.y as number) * 10) / 10,
        rot: deg(m.rot as number),
      };
    }
  }
  return out;
}

/** Each part's size and turn read back, anything odd dropped. */
function objectsOf(raw: unknown): PrintSettings["objects"] {
  const out: PrintSettings["objects"] = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const o = v as { scale?: unknown; rx?: unknown; ry?: unknown } | null;
    const sc = o?.scale;
    if (
      !o ||
      !Array.isArray(sc) ||
      sc.length !== 3 ||
      !sc.every((n) => num(n) && n >= 1 && n <= 1000) ||
      !num(o.rx, 3600) ||
      !num(o.ry, 3600)
    )
      continue;
    out[k] = {
      scale: [sc[0], sc[1], sc[2]].map((n) => Math.round(n * 10) / 10) as [
        number,
        number,
        number,
      ],
      rx: deg(o.rx as number),
      ry: deg(o.ry as number),
    };
  }
  return out;
}

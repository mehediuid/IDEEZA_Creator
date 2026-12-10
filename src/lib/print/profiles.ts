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
  { id: "bambu-a1", name: "Bambu Lab A1", plate: [256, 256, 256], nozzle: 0.4, speed: 120 },
  { id: "bambu-a1-mini", name: "Bambu Lab A1 mini", plate: [180, 180, 180], nozzle: 0.4, speed: 120 },
  { id: "bambu-p1s", name: "Bambu Lab P1S", plate: [256, 256, 256], nozzle: 0.4, speed: 150 },
  { id: "bambu-x1c", name: "Bambu Lab X1 Carbon", plate: [256, 256, 256], nozzle: 0.4, speed: 150 },
  { id: "prusa-mk4s", name: "Prusa MK4S", plate: [250, 210, 220], nozzle: 0.4, speed: 100 },
  { id: "prusa-mini", name: "Prusa MINI+", plate: [180, 180, 180], nozzle: 0.4, speed: 80 },
  { id: "creality-ender3-v3", name: "Creality Ender-3 V3", plate: [220, 220, 250], nozzle: 0.4, speed: 100 },
  { id: "creality-k1", name: "Creality K1", plate: [220, 220, 250], nozzle: 0.4, speed: 150 },
  { id: "anycubic-kobra3", name: "Anycubic Kobra 3", plate: [250, 250, 260], nozzle: 0.4, speed: 120 },
  { id: "elegoo-neptune4", name: "Elegoo Neptune 4", plate: [225, 225, 265], nozzle: 0.4, speed: 120 },
];

/** "Another printer": the maker's own plate and nozzle. */
export type OtherPrinter = { plate: [number, number, number]; nozzle: number };
export const OTHER_DEFAULT: OtherPrinter = { plate: [220, 220, 250], nozzle: 0.4 };

export function printerOf(id: PrinterId | null, other: OtherPrinter = OTHER_DEFAULT): Printer | null {
  if (!id) return null;
  if (id === "other") return { id: "other", name: "Another printer", plate: other.plate, nozzle: other.nozzle, speed: 80 };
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
  { id: "PLA", density: 1.24, nozzleC: 210, bedC: 60, maxSpeed: 150, note: "Easy to print, stiff" },
  { id: "PETG", density: 1.27, nozzleC: 240, bedC: 75, maxSpeed: 120, note: "Tough, everyday" },
  { id: "ASA", density: 1.07, nozzleC: 255, bedC: 95, maxSpeed: 110, note: "Takes sun and rain" },
  { id: "TPU", density: 1.21, nozzleC: 225, bedC: 40, maxSpeed: 35, note: "Soft and bendy" },
];

export function materialOf(id: string | null | undefined): Material {
  return MATERIALS.find((m) => m.id === id) ?? MATERIALS[1];
}

export type QualityId = "draft" | "standard" | "fine";

export const QUALITY: readonly { id: QualityId; label: string; layer: number }[] = [
  { id: "draft", label: "Draft", layer: 0.28 },
  { id: "standard", label: "Standard", layer: 0.2 },
  { id: "fine", label: "Fine", layer: 0.12 },
];

export function layerOf(q: QualityId): number {
  return QUALITY.find((x) => x.id === q)?.layer ?? 0.2;
}

export type PrintSettings = {
  material: MaterialId;
  quality: QualityId;
  /** Sparse infill, 0–100 %. */
  infill: number;
  walls: 2 | 3 | 4;
  supports: "auto" | "off";
  brim: boolean;
  /** How many of each printed part (id → count, 0 = left off the plate). */
  copies: Record<string, number>;
  /** Size, % of the real product (a part bigger than the printer is printed smaller only when asked). */
  scale: number;
};

/** The recommended start: the product's own material, Standard layers, 15 % infill, 2 walls. */
export function defaultSettings(material: string | null | undefined): PrintSettings {
  return { material: materialOf(material).id, quality: "standard", infill: 15, walls: 2, supports: "auto", brim: false, copies: {}, scale: 100 };
}

/** Settings read back from storage, anything missing or odd put back to the default. */
export function normalizeSettings(raw: unknown, material: string | null | undefined): PrintSettings {
  const d = defaultSettings(material);
  if (!raw || typeof raw !== "object") return d;
  const r = raw as Partial<PrintSettings>;
  const copies: Record<string, number> = {};
  if (r.copies && typeof r.copies === "object") {
    for (const [k, v] of Object.entries(r.copies)) if (Number.isInteger(v) && v >= 0 && v <= 20) copies[k] = v;
  }
  return {
    material: MATERIALS.some((m) => m.id === r.material) ? (r.material as MaterialId) : d.material,
    quality: QUALITY.some((q) => q.id === r.quality) ? (r.quality as QualityId) : d.quality,
    infill: typeof r.infill === "number" && r.infill >= 0 && r.infill <= 100 ? Math.round(r.infill) : d.infill,
    walls: r.walls === 3 || r.walls === 4 ? r.walls : 2,
    supports: r.supports === "off" ? "off" : "auto",
    brim: r.brim === true,
    copies,
    scale: typeof r.scale === "number" && r.scale >= 10 && r.scale <= 100 ? Math.round(r.scale) : 100,
  };
}

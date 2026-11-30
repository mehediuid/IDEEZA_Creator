// Every list the Send to Manufacture forms and pages show (plan PtdgLH9oLasNaaMdcNmaQP), taken
// word for word from the Figma notes (notes-SPEC, -V3D, -RQ, -CO, -ORD, -AFT) with the plan's
// fixes: F7 Layers 1 · 2 · 4 · 6; F12 every PCB colour selectable; F16 one material list per 3D
// technology; F17 each Product Desc item once, each category ending with Other; F41 spelling
// (Manufacturer, Purple, Package …); D10 no JLCPCB anywhere. Lists the Figma never draws are
// short sample lists (D9, Prototype only).
//
// A choice is `{ value, off? }`: `off` says why it is greyed (X6). Defaults are what the Figma
// shows selected. Pure, relative imports only.

import type { AssemblySpec, PcbSpec, PrintSpec, ProductDesc, ServiceId, StencilSpec } from "./types";

export type Choice = { value: string; off?: string };

const on = (values: readonly string[]): Choice[] => values.map((value) => ({ value }));

/** The value is one of the choices and not greyed. */
export function canPick(choices: readonly Choice[], value: string): boolean {
  return choices.some((c) => c.value === value && !c.off);
}

export const YES_NO: readonly Choice[] = on(["No", "Yes"]);

// ─────────────────────────────── PCB (B12–B23) ───────────────────────────────

export const BASE_MATERIALS: readonly Choice[] = on(["FR-4", "Flex", "Aluminum", "Rogers", "PTFE Teflon"]);

/** The ⓘ card beside Base Material (B12): drawn for FR-4; the other four are samples (D9). */
export type MaterialFacts = {
  name: string;
  recommended: boolean;
  subtitle: string;
  rows: readonly (readonly [string, string])[];
  advice: string;
};

export const BASE_MATERIAL_FACTS: Readonly<Record<string, MaterialFacts>> = {
  "FR-4": {
    name: "FR-4",
    recommended: true,
    subtitle: "Flame-retardant fiberglass laminate",
    rows: [
      ["Glass transition (Tg)", "130–140 °C"],
      ["Dielectric constant (Dk)", "≈ 4.5"],
      ["Rigidity", "Rigid"],
      ["Typical use", "General-purpose"],
      ["Relative cost", "$ — Lowest"],
      ["Lead time impact", "None (standard)"],
    ],
    advice: "Best default for most boards. Choose Flex for bendable, Aluminum/Rogers for high-power or RF.",
  },
  Flex: {
    name: "Flex",
    recommended: false,
    subtitle: "Polyimide film that bends",
    rows: [
      ["Glass transition (Tg)", "> 250 °C"],
      ["Dielectric constant (Dk)", "≈ 3.4"],
      ["Rigidity", "Flexible"],
      ["Typical use", "Wearables, folding parts"],
      ["Relative cost", "$$$ — High"],
      ["Lead time impact", "+3–5 days"],
    ],
    advice: "For boards that bend or fold. Keep parts off the areas that flex.",
  },
  Aluminum: {
    name: "Aluminum",
    recommended: false,
    subtitle: "Metal-core board that spreads heat",
    rows: [
      ["Glass transition (Tg)", "130 °C"],
      ["Dielectric constant (Dk)", "≈ 4.2"],
      ["Rigidity", "Rigid"],
      ["Typical use", "LED lighting, power"],
      ["Relative cost", "$$ — Medium"],
      ["Lead time impact", "+1–2 days"],
    ],
    advice: "For hot parts such as LEDs and power stages. Usually one layer.",
  },
  Rogers: {
    name: "Rogers",
    recommended: false,
    subtitle: "Low-loss laminate for high frequencies",
    rows: [
      ["Glass transition (Tg)", "> 280 °C"],
      ["Dielectric constant (Dk)", "≈ 3.5"],
      ["Rigidity", "Rigid"],
      ["Typical use", "RF, antennas, radar"],
      ["Relative cost", "$$$$ — Very high"],
      ["Lead time impact", "+5–7 days"],
    ],
    advice: "For radio and microwave boards where signal loss matters.",
  },
  "PTFE Teflon": {
    name: "PTFE Teflon",
    recommended: false,
    subtitle: "Teflon laminate for the lowest loss",
    rows: [
      ["Glass transition (Tg)", "> 300 °C"],
      ["Dielectric constant (Dk)", "≈ 2.2"],
      ["Rigidity", "Rigid"],
      ["Typical use", "Microwave, satellite"],
      ["Relative cost", "$$$$$ — Highest"],
      ["Lead time impact", "+7–10 days"],
    ],
    advice: "Only when Rogers isn't enough: microwave and satellite links.",
  },
};

/** F7: 1 · 2 · 4 · 6. */
export const LAYERS: readonly number[] = [1, 2, 4, 6];
/** The detected count, or the nearest count the form offers. */
export const layersOf = (detected: number): number =>
  LAYERS.reduce((best, n) => (Math.abs(n - detected) < Math.abs(best - detected) ? n : best), LAYERS[1]);

export const PRODUCT_TYPES: readonly Choice[] = on(["Industrial/Consumer electronics", "Aerospace", "Medical"]);
export const DIFFERENT_DESIGNS: readonly number[] = [1, 2, 3, 4];
export const DELIVERY_FORMATS: readonly Choice[] = on(["Single PCB", "Panel by customer", "Panel by Manufacturer"]);
export const THICKNESSES: readonly Choice[] = [
  { value: "0.4mm" },
  { value: "0.6mm", off: "Not offered with the standard process" },
  { value: "0.8mm" },
  { value: "1.0mm" },
  { value: "1.2mm" },
  { value: "1.6mm" },
  { value: "2.0mm" },
];

/** F12: every colour selectable, each with its DS colour token for the swatch. */
export const PCB_COLORS: readonly (Choice & { swatch: string })[] = [
  { value: "Green", swatch: "var(--color-green-700)" },
  { value: "Purple", swatch: "var(--color-violet-700)" },
  { value: "Black", swatch: "var(--color-black)" },
  { value: "White", swatch: "var(--color-white)" },
  { value: "Yellow", swatch: "var(--color-yellow-400)" },
  { value: "Red", swatch: "var(--color-red-600)" },
];
export const SILKSCREENS: readonly (Choice & { swatch: string })[] = [{ value: "White", swatch: "var(--color-white)" }];

/** D10: the laminate grades stay as drawn. */
export const MATERIAL_TYPES: readonly Choice[] = on(["FR4 TG135", "KB6164 - TG135", "Nan Ya NP-140F", "S1141 TG140", "S1000H TG155"]);
export const SURFACE_FINISHES: readonly Choice[] = on(["HASL(with lead)", "LeadFree HASL", "ENIG"]);
/** The short word a board's summary and the fit chips use for a finish. */
export const finishWord = (finish: string): string => (finish === "HASL(with lead)" ? "HASL" : finish === "LeadFree HASL" ? "Lead-free HASL" : finish);

const HEAVY = "Heavy copper isn't offered yet";
export const OUTER_COPPER: readonly Choice[] = [
  { value: "1 oz" },
  { value: "2 oz" },
  { value: "2.5 oz", off: HEAVY },
  { value: "3.5 oz", off: HEAVY },
  { value: "4.5 oz", off: HEAVY },
];
export const VIA_COVERING: readonly Choice[] = [
  { value: "Tented" },
  { value: "Untented" },
  { value: "Plugged" },
  { value: "Epoxy Filled & Capped" },
  { value: "Copper paste Filled & Capped", off: "Not offered yet" },
];
export const VIA_PLATING: readonly Choice[] = on(["Not Specified", "Conductive Adhesive", "Horizontal Electroless Copper Plating"]);
export const MIN_VIA: readonly Choice[] = on(["0.3mm/(0.4/0.45mm)", "0.25mm/(0.35/0.4mm)", "0.2mm/(0.3/0.35mm)", "0.15mm/(0.25/0.3mm)"]);
export const OUTLINE_TOLERANCE: readonly Choice[] = on(["±0.2mm(Regular)", "±0.1mm(Precision)"]);
export const MARK_ON_PCB: readonly Choice[] = on(["Remove Mark", "Order Number(Specify Position)", "2D barcode (Serial Number)", "Order Number"]);
export const ELECTRICAL_TEST: readonly Choice[] = on(["Flying Probe Fully Test"]);
export const EDGE_PLATING: readonly Choice[] = [{ value: "No" }, { value: "Yes", off: "Not offered for these boards yet" }];
const UL_OFF = "UL marking isn't offered yet";
export const UL_MARKING: readonly Choice[] = [
  { value: "No" },
  { value: "Yes (Any Position)", off: UL_OFF },
  { value: "Yes (Specify Position)", off: UL_OFF },
];

// ─────────────────────────────── assembly (B24–B30) ───────────────────────────────

export const ASSEMBLY_SIDES: readonly Choice[] = [
  { value: "Top Side" },
  { value: "Bottom Side" },
  { value: "Both Sides", off: "Assembly on both sides isn't offered yet" },
];
/** The picture cards: the same setting as the chips (F8). */
export const ASSEMBLY_SIDE_CARDS: readonly { side: AssemblySpec["side"]; label: string }[] = [
  { side: "Top Side", label: "Assemble top side" },
  { side: "Bottom Side", label: "Assemble bottom side" },
];
export const PCBA_TYPES: readonly Choice[] = on(["Economic", "Standard"]);
/** F10: "What's the difference?" is a help link with this text. */
export const PCBA_DIFFERENCE: readonly string[] = [
  "Economic: for prototypes and small runs. Parts are placed by machine on one side, with a quick visual check. Lower set-up cost.",
  "Standard: for production runs. Any side, through-hole parts by hand, full inspection, and every part type. Higher set-up cost.",
];
export const TOOLING_HOLES: readonly Choice[] = on(["Added by Manufacturer", "Added by Customer"]);
export const PARTS_SELECTION: readonly Choice[] = on(["By Customer", "By Manufacturer"]);

/** B26: the Advanced Options as drawn, Bake Components … Function test; their option lists are
 *  samples (D9). The drawn 12th select, PCBA remark, is a text box (F11): AssemblySpec.remark. */
export type AdvancedOption = { label: string; options: readonly string[]; default: string };
export const ADVANCED_OPTIONS: readonly AdvancedOption[] = [
  { label: "Bake Components", options: ["No", "Yes"], default: "No" },
  { label: "Photo Confirmation", options: ["No", "Yes"], default: "No" },
  { label: "Board Cleaning", options: ["No", "Yes"], default: "No" },
  { label: "Conformal Coating (cleaning included)", options: ["No", "Yes (Top)", "Yes (Both sides)"], default: "No" },
  { label: "Special stencil", options: ["No", "Step stencil", "Nano-coated stencil"], default: "No" },
  { label: "Packaging", options: ["Antistatic bubble film", "Antistatic bag", "Tray"], default: "Antistatic bubble film" },
  { label: "Depanel boards & edge rail before delivery", options: ["No", "Yes"], default: "No" },
  { label: "Solder Paste", options: ["High temp.", "Low temp."], default: "High temp." },
  { label: "Flying Probe Test", options: ["No", "Yes"], default: "No" },
  { label: "Nitrogen reflow soldering", options: ["Yes (for Economic)", "No"], default: "Yes (for Economic)" },
  { label: "Function test", options: ["No", "Yes"], default: "No" },
];

// ─────────────────────────────── stencil (B31) ───────────────────────────────

export const STENCIL_SIDES: readonly Choice[] = on(["Top only", "Bottom only", "Top + Bottom(On Single Stencil)", "Top + Bottom(On Separate Stencils)"]);
/** The drawn size and a few more (D9). `cents` is the size's price, the same number its label says. */
export const STENCIL_SIZES: readonly { id: string; label: string; cents: number; kg: number }[] = [
  { id: "380x280", label: "380*280(Valid Area 360mm*200mm, $7.11 ,0.8kg)", cents: 711, kg: 0.8 },
  { id: "420x520", label: "420*520(Valid Area 400mm*320mm, $9.86 ,1.4kg)", cents: 986, kg: 1.4 },
  { id: "550x650", label: "550*650(Valid Area 500mm*440mm, $15.50 ,2.3kg)", cents: 1550, kg: 2.3 },
  { id: "736x736", label: "736*736(Valid Area 590mm*590mm, $22.80 ,3.6kg)", cents: 2280, kg: 3.6 },
];
export const STENCIL_THICKNESS: readonly string[] = ["0.08mm", "0.10mm", "0.12mm", "0.13mm", "0.15mm", "0.18mm", "0.20mm"];
export const STENCIL_PROCESS: readonly Choice[] = on(["Solder paste stencil", "Red glue stencil"]);
export const FIDUCIALS: readonly Choice[] = on(["No Fiducial", "Etched Through", "Etched Half into board"]);
export const PACKAGE_BOX: readonly Choice[] = on(["With Manufacturer logo", "Blank box"]);
/** The stencil's Note (D10: the manufacturer's standard, no third-party name). */
export const STENCIL_NOTES: readonly string[] = [
  "① Stencil aperture openings follow the manufacturer's standard by default. If you request a 1:1 opening to match your paste layer, please leave a remark.",
  "② Tips to reduce engineering questions for your SMT stencil orders: upload a paste layer that matches your final board, and name any fine-pitch parts in the remark.",
];
/** "Additional charges may apply for special cases" opens this (B32, C11). */
export const SPECIAL_CASES_NOTE =
  "This is IDEEZA's estimate from a sample price table. A manufacturer may charge more for special cases: very small or very large boards, unusual outlines, extra engineering questions, parts that are hard to find, or rush handling. Its quote shows the real price before you pay.";

// ─────────────────────────────── defaults ───────────────────────────────

export function defaultAssembly(): AssemblySpec {
  return {
    side: "Top Side",
    pcbaType: "Economic",
    toolingHoles: "Added by Manufacturer",
    confirmPlacement: false,
    stencilStorage: false,
    fixtureStorage: false,
    // UX study U3 (owner approved): the manufacturer buys the parts. Someone who built a project
    // with AI has no parts to post (the Figma draws By Customer picked).
    partsSelection: "By Manufacturer",
    advanced: Object.fromEntries(ADVANCED_OPTIONS.map((o) => [o.label, o.default])),
    remark: "",
  };
}

export function defaultStencil(): StencilSpec {
  return {
    framework: false,
    stepStencil: false,
    side: "Top only",
    size: { kind: "standard", id: STENCIL_SIZES[0].id },
    qty: 1,
    thickness: { by: "manufacturer" },
    processType: "Solder paste stencil",
    fiducials: "No Fiducial",
    confirmFile: false,
    engrave: null,
    packageBox: "With Manufacturer logo",
    remark: "",
  };
}

/** A board's spec as the Figma shows it selected, with the build's layers and size (B10, B13). */
export function defaultPcbSpec(detected: { layers: number; widthMm: number; heightMm: number }): PcbSpec {
  return {
    baseMaterial: "FR-4",
    layers: layersOf(detected.layers),
    widthMm: detected.widthMm,
    heightMm: detected.heightMm,
    productType: "Industrial/Consumer electronics",
    differentDesign: 1,
    deliveryFormat: "Single PCB",
    thickness: "1.6mm",
    color: "Green",
    silkscreen: "White",
    materialType: "FR4 TG135",
    surfaceFinish: "HASL(with lead)",
    outerCopper: "1 oz",
    viaCovering: "Tented",
    viaPlating: "Not Specified",
    minVia: "0.3mm/(0.4/0.45mm)",
    outlineTolerance: "±0.2mm(Regular)",
    confirmFile: false,
    markOnPcb: "Remove Mark",
    electricalTest: "Flying Probe Fully Test",
    goldFingers: false,
    castellated: false,
    edgePlating: false,
    blindSlots: false,
    ulMarking: "No",
    humidityCard: false,
    assembly: null,
    stencil: null,
  };
}

// ─────────────────────────────── 3D parts (C03–C10) ───────────────────────────────

export const TECHNOLOGIES: readonly Choice[] = on(["SLA (Resin)", "MJF (Nylon)", "SLM (Metal)", "FDM (Plastic)", "SLS (Nylon)", "WJP (Resin)", "BJ (Metal)"]);

/** F16: one list per technology. SLA is the drawn list, "X Resin" once and no third-party resins
 *  (D10); the others are short samples (D9). */
export const MATERIALS_BY_TECH: Readonly<Record<string, readonly string[]>> = {
  "SLA (Resin)": ["9600 Resin", "Black Resin", "Image Black", "8228 Resin", "8001 Resin", "CBY Resin", "X Resin", "Grey Resin", "LEDO 60600 Resin", "9000 HE Resin"],
  "MJF (Nylon)": ["PA12 Nylon (Grey)", "PA11 Nylon", "PA12 Glass Beads"],
  "SLM (Metal)": ["316L Stainless Steel", "AlSi10Mg Aluminum", "Ti6Al4V Titanium"],
  "FDM (Plastic)": ["PLA", "PETG", "ABS", "ASA", "TPU"],
  "SLS (Nylon)": ["PA12 Nylon (White)", "PA12 Nylon (Black)", "TPU 88A"],
  "WJP (Resin)": ["Full-color Resin", "Clear Resin", "Rubber-like Resin"],
  "BJ (Metal)": ["316L Stainless Steel", "17-4PH Stainless Steel"],
};
export const materialsOf = (technology: string): readonly string[] => MATERIALS_BY_TECH[technology] ?? [];

/** The short word a 3D part's summary uses: "SLA resin", "FDM". */
export const techWord = (technology: string): string => technology.replace(/\s*\(.*\)$/, "");

export const PRINT_COLORS: readonly (Choice & { swatch: string })[] = [
  { value: "White", swatch: "var(--color-white)" },
  { value: "Purple", swatch: "var(--color-violet-600)" },
  { value: "Black", swatch: "var(--color-black)" },
];

/** F17: five categories, each item once with its HS code, each ending with Other. */
export type ProductDescCategory = { category: string; items: readonly { item: string; hs: string }[] };
export const PRODUCT_DESC: readonly ProductDescCategory[] = [
  {
    category: "Enclosure, Block, Plate, Cylinder",
    items: [
      { item: "Plastic Enclosure", hs: "392690" },
      { item: "Plastic Base", hs: "392690" },
      { item: "Plastic Connection Limit Block", hs: "392690" },
      { item: "Plastic Hollow Cylinder", hs: "392340" },
    ],
  },
  {
    category: "Connectors, Brackets, Fasteners",
    items: [
      { item: "Plastic Connectors", hs: "392690" },
      { item: "Plastic Insert Parts", hs: "392690" },
      { item: "Plastic Bracket", hs: "392690" },
      { item: "Plastic Fasteners", hs: "392690" },
      { item: "Plastic Flange", hs: "391740" },
      { item: "Plastic Pipe Joint", hs: "391740" },
      { item: "Plastic Gasket", hs: "392690" },
    ],
  },
  {
    category: "Irregular shape",
    items: [
      { item: "Plastic Gear", hs: "848390" },
      { item: "Plastic Sprocket", hs: "848390" },
      { item: "Plastic Knob", hs: "392690" },
      { item: "Spectacle frame", hs: "900311" },
      { item: "Spectacle frame parts", hs: "900390" },
      { item: "Plastic Ring", hs: "711790" },
    ],
  },
  {
    category: "Office Appliance and Accessories",
    items: [
      { item: "Plastic Keyboard Enclosure", hs: "847330" },
      { item: "Plastic Keycaps", hs: "392690" },
      { item: "Plastic Button", hs: "392690" },
      { item: "Plastic Mouse Shell", hs: "847330" },
      { item: "Plastic Mouse Wheel", hs: "847330" },
      { item: "Computer Enclosure", hs: "847330" },
    ],
  },
  {
    category: "Toy and Entertainment",
    items: [
      { item: "Toys Part", hs: "950300" },
      { item: "Doll", hs: "950300" },
      { item: "Plastic Animal Dolls", hs: "950300" },
      { item: "Plastic Doll Body Parts", hs: "950300" },
      { item: "Plastic Decorations", hs: "392640" },
      { item: "Plastic Dice", hs: "950490" },
    ],
  },
];
export const OTHER = "Other";
/** "Plastic Enclosure – HS Code 392690" (a menu item and the field once picked). */
export const productDescItemLabel = (item: string, hs: string): string => `${item} – HS Code ${hs}`;
/** What the Product Desc field shows (F17: the pick; "Other" for words of your own). */
export function productDescText(d: ProductDesc | null): string {
  if (!d) return "";
  return "other" in d ? OTHER : productDescItemLabel(d.item, d.hs);
}

export function defaultPrintSpec(): PrintSpec {
  return {
    technology: "SLA (Resin)",
    material: "9600 Resin",
    color: "White",
    surfaceFinish: true,
    productDesc: { category: PRODUCT_DESC[0].category, item: "Plastic Enclosure", hs: "392690" },
    remark: "",
  };
}

// ─────────────────────────────── the request (D11–D19) ───────────────────────────────

export type Service = { id: ServiceId; title: string; subtitle: string; short: string };
export const SERVICES: readonly Service[] = [
  { id: "fabrication", title: "PCB Fabrication", subtitle: "Bare board manufacturing", short: "Fabrication" },
  { id: "sourcing", title: "Parts Sourcing", subtitle: "Manufacturer buys the components", short: "Parts sourcing" },
  { id: "assembly", title: "PCB Assembly (PCBA)", subtitle: "Populate the board with parts", short: "Assembly" },
  { id: "printing", title: "3D Printing / Enclosure", subtitle: "Box build, case, mechanical parts", short: "3D printing" },
  { id: "stencil", title: "Stencil", subtitle: "Solder paste stencil", short: "Stencil" },
  { id: "testing", title: "Testing", subtitle: "AOI, X-ray, functional test", short: "Testing" },
];
export const SERVICE_IDS: readonly ServiceId[] = SERVICES.map((s) => s.id);
export const serviceOf = (id: ServiceId): Service => SERVICES.find((s) => s.id === id) ?? SERVICES[0];
export const ASSEMBLY_PROCESSES = ["SMT", "Through-hole (THT)", "Mixed"] as const;
export const ASSEMBLY_SIDE_OPTIONS = ["Single-side", "Double-side"] as const;

// ─────────────────────────────── choosing manufacturers (D01–D10) ───────────────────────────────

/** Filter lists (D9 samples, drawn from the sample manufacturers). */
export const CAPABILITY_FILTERS: readonly string[] = [
  "PCB Fabrication",
  "PCB Assembly",
  "Parts Sourcing",
  "3D Printing",
  "Stencil",
  "Testing",
  "Impedance control",
  "ENIG finish",
  "6+ layers",
];
export const LEAD_TIME_FILTERS: readonly { label: string; maxDays: number }[] = [
  { label: "Up to 5 days", maxDays: 5 },
  { label: "Up to 7 days", maxDays: 7 },
  { label: "Up to 10 days", maxDays: 10 },
  { label: "Up to 14 days", maxDays: 14 },
];
export const REGION_FILTERS: readonly string[] = ["China", "Taiwan", "Vietnam", "Malaysia", "India", "Europe", "United States"];
export const CERTIFICATION_FILTERS: readonly string[] = ["ISO 9001", "ISO 13485", "IATF 16949", "UL", "IPC-A-600 Class 3", "RoHS"];

/** D10 / F19: the 14 Compare rows, in order. */
export type CompareKey =
  | "moq"
  | "leadTime"
  | "iso9001"
  | "ceRohs"
  | "prototyping"
  | "packaging"
  | "ipProtection"
  | "engineering"
  | "finishes"
  | "inspection"
  | "samples"
  | "exportRegions"
  | "capacity"
  | "afterSales";
export const COMPARE_ROWS: readonly { key: CompareKey; label: string }[] = [
  { key: "moq", label: "Min. Order Quantity" },
  { key: "leadTime", label: "Standard Lead Time" },
  { key: "iso9001", label: "ISO 9001 Certified" },
  { key: "ceRohs", label: "CE / RoHS Compliant" },
  { key: "prototyping", label: "Prototyping Support" },
  { key: "packaging", label: "Custom Packaging" },
  { key: "ipProtection", label: "IP Protection" },
  { key: "engineering", label: "Engineering Support" },
  { key: "finishes", label: "Surface Finish Options" },
  { key: "inspection", label: "Quality Inspection" },
  { key: "samples", label: "Sample Production" },
  { key: "exportRegions", label: "Export Regions" },
  { key: "capacity", label: "Monthly Capacity" },
  { key: "afterSales", label: "After-sales Support" },
];

// ─────────────────────────────── checkout (F01–F19) ───────────────────────────────

/** F26: one price per method everywhere. `days` is what the dropdown says; `maxDays` dates the
 *  estimate; `carrier` names the tracking once shipped. */
export type ShippingMethod = { id: string; name: string; days: string; minDays: number; maxDays: number; cents: number; carrier: string };
export const SHIPPING_METHODS: readonly ShippingMethod[] = [
  { id: "fedex-express", name: "FedEx Express", days: "Delivery in 3-4 days", minDays: 3, maxDays: 4, cents: 4000, carrier: "FedEx" },
  { id: "dhl-standard", name: "DHL Standard", days: "Delivery in 5-7 days", minDays: 5, maxDays: 7, cents: 2500, carrier: "DHL" },
  { id: "economy", name: "Economy Shipping", days: "Delivery in 10-15 days", minDays: 10, maxDays: 15, cents: 1500, carrier: "China Post" },
];
export const shippingMethodOf = (id: string): ShippingMethod | null => SHIPPING_METHODS.find((m) => m.id === id) ?? null;

/** F05 / F24: the quoted time costs nothing; 24 Hours costs its price, shown as Expedite. */
export type BuildTimeId = "standard" | "rush";
export const BUILD_TIMES: readonly { id: BuildTimeId; cents: number }[] = [
  { id: "standard", cents: 0 },
  { id: "rush", cents: 2000 },
];
/** "6 Days" (the quote's lead time) or "24 Hours". */
export const buildTimeLabel = (id: BuildTimeId, leadDays: number): string => (id === "rush" ? "24 Hours" : `${leadDays} ${leadDays === 1 ? "Day" : "Days"}`);
export const buildTimeCents = (id: BuildTimeId): number => BUILD_TIMES.find((b) => b.id === id)?.cents ?? 0;

export const TAX_PCT = 8.75;

/** F14: −$10.00 as drawn; its name says its value (UX study U22: was IDEEZA30). Any other code is
 *  refused with COUPON_INVALID. */
export const COUPONS: Readonly<Record<string, number>> = { IDEEZA10: 1000 };
export const COUPON_INVALID = "Sorry, this voucher is not valid.";
export function couponOf(code: string): { code: string; cents: number } | null {
  const c = code.trim().toUpperCase();
  return c in COUPONS ? { code: c, cents: COUPONS[c] } : null;
}

/** F17: the IDEEZA Wallet is the demo wallet; the others aren't connected in the prototype. */
export const WALLETS: readonly { id: string; name: string; off?: string }[] = [
  { id: "ideeza", name: "IDEEZA Wallet" },
  { id: "metamask", name: "MetaMask", off: "Not available yet" },
  { id: "walletconnect", name: "Wallet Connect", off: "Not available yet" },
  { id: "coinbase", name: "Coinbase Wallet", off: "Not available yet" },
];
export const COINS = ["USDT", "IDZ"] as const;

/** F45: the saved test card, with a valid future expiry (test mode, nothing is charged). */
export const TEST_CARD = { brand: "VISA", masked: "******** 5436", last4: "5436", expiry: "09/29" } as const;
export const TEST_MODE_NOTE = "Test mode · nothing is charged";

/** The card form's messages as drawn (CO-08, CO-09). */
export const CARD_ERRORS = {
  numberEmpty: "Please fill out a card number",
  expiryEmpty: "Fill out an expiration date",
  cvvEmpty: "Please fill out a CVV",
  numberBad: "This card number is not valid",
  expiryBad: "Expiration date is not valid",
  cvvBad: "Security code is not valid",
} as const;

// ─────────────────────────────── orders (G01–H06) ───────────────────────────────

export type ProductionStep = { id: "confirmed" | "sourcing" | "fabrication" | "assembly" | "qa" | "shipped" | "delivered"; title: string; line: string };
/** G09: the seven steps as drawn. Shipped's line names the carrier once known (rules.stepsOf). */
export const PRODUCTION_STEPS: readonly ProductionStep[] = [
  { id: "confirmed", title: "Order confirmed", line: "Payment received, sent to manufacturer" },
  { id: "sourcing", title: "Parts sourcing & DFM", line: "Components ordered, design checked" },
  { id: "fabrication", title: "PCB fabrication", line: "Bare boards manufactured" },
  { id: "assembly", title: "Assembly", line: "SMT + through-hole population" },
  { id: "qa", title: "QA & testing", line: "AOI + X-ray inspection" },
  { id: "shipped", title: "Shipped", line: "Tracked shipping" },
  { id: "delivered", title: "Delivered", line: "To your address" },
];

/** H01 as drawn. */
export const CANCEL_REASONS: readonly string[] = ["Wrong file", "Wrong Requirement", "Others"];
/** D11: manufacturing reasons. */
export const REFUND_REASONS: readonly string[] = [
  "Defective units",
  "Doesn't match the specification",
  "Wrong quantity",
  "Damaged in shipping",
  "Not delivered",
  "Late delivery",
  "Other",
];
/** H05: "(File type: jpg, png, csv, docx)". */
export const DISPUTE_FILE_TYPES: readonly string[] = ["jpg", "png", "csv", "docx"];
export const DISPUTE_FILES_MAX = 6;

/** E17: a quote is valid this long (30 days, the market standard; owner-approved in the UX study). */
export const QUOTE_VALID_DAYS = 30;
/** D5: a delivered order you don't confirm releases the money this long after delivery. */
export const AUTO_RELEASE_DAYS = 14;
/** D12: a dispute waits for IDEEZA. */
export const DISPUTE_ANSWER_LINE = "IDEEZA answers within 7 business days.";

/** The line under the main button (F06, F41: grammar fixed). */
export const TERMS_LINE = "By continuing, you agree to the IDEEZA Terms & Conditions and IDEEZA AI Product Specific terms.";

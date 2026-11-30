// The sample manufacturers (X21, Prototype only: the UI marks each "Sample manufacturer").
// PrecisionCircuit Co. is the Figma's; the other seven are varied so every fit and filter state
// shows: one makes only 1–2 layers, one has no ENIG, one no 3D printing, one no assembly, one no
// testing, one no metal printing; regions, lead times, MOQs and certifications all differ.
// Pure, relative imports only.

import type { CompareKey } from "./catalog";
import type { ServiceId } from "./types";

export type Manufacturer = {
  id: string;
  name: string;
  initials: string;
  /** The avatar colour, a DS token. */
  tone: string;
  city: string;
  /** "CN" — the card's "Shenzhen, CN". */
  country: string;
  /** The Region filter's word. */
  region: string;
  tagline: string;
  /** Who answers the chat ("Message with Lena Zhou"). */
  contact: string;
  rating: number;
  reviews: number;
  ordersDone: number;
  onTimePct: number;
  leadDays: number;
  moq: number;
  /** Its price against IDEEZA's estimate (quotePriceFor): 1 = the estimate. */
  costFactor: number;
  maxLayers: number;
  minTraceMil: number;
  impedance: boolean;
  ipcClass: 2 | 3;
  /** Surface finishes it offers (catalog.SURFACE_FINISHES values). */
  finishes: readonly string[];
  services: readonly ServiceId[];
  /** 3D technologies it prints (catalog.TECHNOLOGIES values); empty = no 3D printing. */
  techs: readonly string[];
  certifications: readonly string[];
  compare: Readonly<Record<CompareKey, string>>;
};

const ALL_FINISHES = ["HASL(with lead)", "LeadFree HASL", "ENIG"] as const;
const ALL_SERVICES: readonly ServiceId[] = ["fabrication", "sourcing", "assembly", "printing", "stencil", "testing"];

export const MANUFACTURERS: readonly Manufacturer[] = [
  {
    id: "precision-circuit",
    name: "PrecisionCircuit Co.",
    initials: "PC",
    tone: "var(--color-violet-600)",
    city: "Shenzhen",
    country: "CN",
    region: "China",
    tagline: "Boards, assembly and enclosures under one roof, from 5 prototypes to 50,000 units.",
    contact: "Lena Zhou",
    rating: 4.9,
    reviews: 214,
    ordersDone: 1380,
    onTimePct: 98,
    leadDays: 6,
    moq: 5,
    costFactor: 1,
    maxLayers: 12,
    minTraceMil: 4,
    impedance: true,
    ipcClass: 3,
    finishes: ALL_FINISHES,
    services: ALL_SERVICES,
    techs: ["SLA (Resin)", "MJF (Nylon)", "FDM (Plastic)", "SLS (Nylon)"],
    certifications: ["ISO 9001", "UL", "IPC-A-600 Class 3", "RoHS"],
    compare: {
      moq: "5 units",
      leadTime: "6 days",
      iso9001: "Yes",
      ceRohs: "Yes",
      prototyping: "Full",
      packaging: "Yes",
      ipProtection: "NDA available",
      engineering: "Dedicated team",
      finishes: "12 options",
      inspection: "AQL 1.0",
      samples: "5–10 days",
      exportRegions: "Global",
      capacity: "50,000 units",
      afterSales: "6 months",
    },
  },
  {
    id: "pearl-river",
    name: "Pearl River Manufacturing",
    initials: "PR",
    tone: "var(--color-blue-600)",
    city: "Guangzhou",
    country: "CN",
    region: "China",
    tagline: "Volume production at a fair price, with engineers who check every file.",
    contact: "Wei Chen",
    rating: 4.7,
    reviews: 168,
    ordersDone: 2210,
    onTimePct: 95,
    leadDays: 9,
    moq: 10,
    costFactor: 0.9,
    maxLayers: 16,
    minTraceMil: 3,
    impedance: true,
    ipcClass: 3,
    finishes: ALL_FINISHES,
    services: ALL_SERVICES,
    techs: ["SLA (Resin)", "MJF (Nylon)", "SLM (Metal)", "FDM (Plastic)", "SLS (Nylon)", "WJP (Resin)", "BJ (Metal)"],
    certifications: ["ISO 9001", "IATF 16949", "UL", "RoHS"],
    compare: {
      moq: "10 units",
      leadTime: "9 days",
      iso9001: "Yes",
      ceRohs: "Yes",
      prototyping: "Limited",
      packaging: "Yes",
      ipProtection: "NDA available",
      engineering: "On request",
      finishes: "8 options",
      inspection: "AQL 1.5",
      samples: "7–10 days",
      exportRegions: "Global",
      capacity: "120,000 units",
      afterSales: "3 months",
    },
  },
  {
    id: "mekong",
    name: "Mekong Electronics",
    initials: "ME",
    tone: "var(--color-green-600)",
    city: "Ho Chi Minh City",
    country: "VN",
    region: "Vietnam",
    tagline: "Fast, simple boards for first prototypes.",
    contact: "Linh Tran",
    rating: 4.5,
    reviews: 74,
    ordersDone: 410,
    onTimePct: 93,
    leadDays: 4,
    moq: 1,
    costFactor: 0.85,
    maxLayers: 2,
    minTraceMil: 6,
    impedance: false,
    ipcClass: 2,
    finishes: ALL_FINISHES,
    services: ["fabrication", "sourcing", "assembly", "printing", "stencil"],
    techs: ["FDM (Plastic)"],
    certifications: ["ISO 9001", "RoHS"],
    compare: {
      moq: "1 unit",
      leadTime: "4 days",
      iso9001: "Yes",
      ceRohs: "Yes",
      prototyping: "Full",
      packaging: "No",
      ipProtection: "Standard NDA",
      engineering: "On request",
      finishes: "3 options",
      inspection: "AQL 2.5",
      samples: "3–5 days",
      exportRegions: "Asia, US",
      capacity: "8,000 units",
      afterSales: "3 months",
    },
  },
  {
    id: "formosa",
    name: "Formosa Boardworks",
    initials: "FB",
    tone: "var(--color-orange-600)",
    city: "Taoyuan",
    country: "TW",
    region: "Taiwan",
    tagline: "High-layer, fine-pitch boards and careful assembly. No enclosures.",
    contact: "Kevin Lin",
    rating: 4.8,
    reviews: 132,
    ordersDone: 960,
    onTimePct: 97,
    leadDays: 7,
    moq: 5,
    costFactor: 1.15,
    maxLayers: 20,
    minTraceMil: 3,
    impedance: true,
    ipcClass: 3,
    finishes: ALL_FINISHES,
    services: ["fabrication", "sourcing", "assembly", "stencil", "testing"],
    techs: [],
    certifications: ["ISO 9001", "ISO 13485", "UL", "IPC-A-600 Class 3"],
    compare: {
      moq: "5 units",
      leadTime: "7 days",
      iso9001: "Yes",
      ceRohs: "Yes",
      prototyping: "Full",
      packaging: "Yes",
      ipProtection: "NDA available",
      engineering: "Dedicated team",
      finishes: "10 options",
      inspection: "AQL 1.0",
      samples: "5–7 days",
      exportRegions: "Global",
      capacity: "40,000 units",
      afterSales: "12 months",
    },
  },
  {
    id: "deccan",
    name: "Deccan PCB Works",
    initials: "DP",
    tone: "var(--color-yellow-700)",
    city: "Pune",
    country: "IN",
    region: "India",
    tagline: "Honest prices on everyday boards, assembled and boxed.",
    contact: "Priya Sharma",
    rating: 4.4,
    reviews: 58,
    ordersDone: 320,
    onTimePct: 90,
    leadDays: 10,
    moq: 25,
    costFactor: 0.8,
    maxLayers: 8,
    minTraceMil: 5,
    impedance: false,
    ipcClass: 2,
    finishes: ["HASL(with lead)", "LeadFree HASL"],
    services: ALL_SERVICES,
    techs: ["FDM (Plastic)", "SLA (Resin)"],
    certifications: ["ISO 9001", "RoHS"],
    compare: {
      moq: "25 units",
      leadTime: "10 days",
      iso9001: "Yes",
      ceRohs: "CE only",
      prototyping: "Limited",
      packaging: "No",
      ipProtection: "NDA available",
      engineering: "On request",
      finishes: "2 options",
      inspection: "AQL 2.5",
      samples: "10–15 days",
      exportRegions: "Asia, Europe",
      capacity: "30,000 units",
      afterSales: "3 months",
    },
  },
  {
    id: "isar",
    name: "Isar Elektronik GmbH",
    initials: "IE",
    tone: "var(--color-gray-700)",
    city: "Munich",
    country: "DE",
    region: "Europe",
    tagline: "German-made bare boards and printed parts. Assembly is done by your own team.",
    contact: "Jonas Weber",
    rating: 4.8,
    reviews: 96,
    ordersDone: 640,
    onTimePct: 99,
    leadDays: 8,
    moq: 1,
    costFactor: 1.4,
    maxLayers: 12,
    minTraceMil: 4,
    impedance: true,
    ipcClass: 3,
    finishes: ALL_FINISHES,
    services: ["fabrication", "printing", "stencil", "testing"],
    techs: ["SLA (Resin)", "MJF (Nylon)", "SLM (Metal)", "SLS (Nylon)"],
    certifications: ["ISO 9001", "ISO 13485", "IATF 16949", "RoHS"],
    compare: {
      moq: "1 unit",
      leadTime: "8 days",
      iso9001: "Yes",
      ceRohs: "Yes",
      prototyping: "Full",
      packaging: "Yes",
      ipProtection: "NDA available",
      engineering: "Dedicated team",
      finishes: "9 options",
      inspection: "AQL 0.65",
      samples: "5–8 days",
      exportRegions: "Europe, US",
      capacity: "15,000 units",
      afterSales: "24 months",
    },
  },
  {
    id: "lone-star",
    name: "Lone Star Proto",
    initials: "LS",
    tone: "var(--color-red-600)",
    city: "Austin",
    country: "US",
    region: "United States",
    tagline: "Quick-turn prototypes made in Texas, shipped the same week.",
    contact: "James Wilson",
    rating: 4.6,
    reviews: 81,
    ordersDone: 530,
    onTimePct: 96,
    leadDays: 5,
    moq: 1,
    costFactor: 1.6,
    maxLayers: 6,
    minTraceMil: 5,
    impedance: false,
    ipcClass: 2,
    finishes: ALL_FINISHES,
    services: ALL_SERVICES,
    techs: ["SLA (Resin)", "FDM (Plastic)"],
    certifications: ["ISO 9001", "UL"],
    compare: {
      moq: "1 unit",
      leadTime: "5 days",
      iso9001: "Yes",
      ceRohs: "Yes",
      prototyping: "Full",
      packaging: "No",
      ipProtection: "Standard NDA",
      engineering: "Dedicated team",
      finishes: "6 options",
      inspection: "AQL 1.5",
      samples: "2–4 days",
      exportRegions: "US, Canada",
      capacity: "5,000 units",
      afterSales: "12 months",
    },
  },
  {
    id: "penang",
    name: "Penang Precision Assembly",
    initials: "PA",
    tone: "var(--color-violet-800)",
    city: "Penang",
    country: "MY",
    region: "Malaysia",
    tagline: "Assembly lines for consumer electronics. We build; you test.",
    contact: "Aisha Rahman",
    rating: 4.6,
    reviews: 109,
    ordersDone: 870,
    onTimePct: 94,
    leadDays: 8,
    moq: 50,
    costFactor: 0.95,
    maxLayers: 10,
    minTraceMil: 4,
    impedance: true,
    ipcClass: 2,
    finishes: ALL_FINISHES,
    services: ["fabrication", "sourcing", "assembly", "printing", "stencil"],
    techs: ["MJF (Nylon)", "SLS (Nylon)", "FDM (Plastic)"],
    certifications: ["ISO 9001", "IATF 16949", "RoHS"],
    compare: {
      moq: "50 units",
      leadTime: "8 days",
      iso9001: "Yes",
      ceRohs: "Yes",
      prototyping: "Limited",
      packaging: "Yes",
      ipProtection: "NDA available",
      engineering: "On request",
      finishes: "7 options",
      inspection: "AQL 1.5",
      samples: "7–12 days",
      exportRegions: "Asia, Europe",
      capacity: "80,000 units",
      afterSales: "6 months",
    },
  },
];

export const manufacturerOf = (id: string): Manufacturer | null => MANUFACTURERS.find((m) => m.id === id) ?? null;

/** Its Messages person id (the chat with its contact). */
export const MANUFACTURER_PREFIX = "mf:";
export const manufacturerPersonId = (id: string): string => `${MANUFACTURER_PREFIX}${id}`;
export const manufacturerIdOfPerson = (personId: string): string | null =>
  personId.startsWith(MANUFACTURER_PREFIX) ? personId.slice(MANUFACTURER_PREFIX.length) : null;

/** "Shenzhen, CN". */
export const placeOf = (m: Manufacturer): string => `${m.city}, ${m.country}`;

/** The Capability filter's words a manufacturer matches. */
export function capabilitiesOf(m: Manufacturer): string[] {
  const out: string[] = [];
  const has = (s: ServiceId) => m.services.includes(s);
  if (has("fabrication")) out.push("PCB Fabrication");
  if (has("assembly")) out.push("PCB Assembly");
  if (has("sourcing")) out.push("Parts Sourcing");
  if (has("printing") && m.techs.length) out.push("3D Printing");
  if (has("stencil")) out.push("Stencil");
  if (has("testing")) out.push("Testing");
  if (m.impedance) out.push("Impedance control");
  if (m.finishes.includes("ENIG")) out.push("ENIG finish");
  if (m.maxLayers >= 6) out.push("6+ layers");
  return out;
}

export type ManufacturerFilters = {
  query?: string;
  capabilities?: readonly string[];
  /** Lead Time: at most this many days. */
  maxLeadDays?: number | null;
  regions?: readonly string[];
  certifications?: readonly string[];
};

/** D01: search by name and the four filters (each list = any of its picks). */
export function matchesFilters(m: Manufacturer, f: ManufacturerFilters): boolean {
  const q = (f.query ?? "").trim().toLowerCase();
  if (q && !m.name.toLowerCase().includes(q)) return false;
  if (f.capabilities?.length && !f.capabilities.every((c) => capabilitiesOf(m).includes(c))) return false;
  if (f.maxLeadDays != null && m.leadDays > f.maxLeadDays) return false;
  if (f.regions?.length && !f.regions.includes(m.region)) return false;
  if (f.certifications?.length && !f.certifications.some((c) => m.certifications.includes(c))) return false;
  return true;
}

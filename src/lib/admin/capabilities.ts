// Service Provider › Capabilities (Figma Super Admin V2 › Manufectuere capability Management, 15188:25571).
//
// What each manufacturer says it can make — PCB manufacturing, PCB assembly, 3D printing, CNC machining
// — one row for each manufacturer and kind, with its key specs, the parameters behind them and the
// papers that back them. IDEEZA checks each one: Pending until the admin looks, then Verified or
// Rejected. A verified one can lose its verification (back to Pending) or be rejected.
//
// Prototype only: the rows are made of the creator side's eight sample manufacturers and what they
// already offer on Send to Manufacture (lib/manufacturing/manufacturers.ts): every service a
// manufacturer offers there is a Verified capability here, with its own layers, trace, finishes,
// impedance, IPC class, services, 3D technologies, certifications and lead time. What they asked to
// add and the creator side doesn't show yet waits as Pending (Formosa's 3D printing, Isar's assembly,
// CNC machining at three of them); two CNC requests were Rejected. What the admin decides is kept in
// this browser (ideeza:admin:capabilities); it doesn't change what creators see on Send to Manufacture.
// Days are worked out against one fixed day, never the clock.
//
// Fixed from the Figma (owner 2026-12-17 "capabilities"; the decisions are in HANDOFF):
// - The page is "Manufacturer Capabilities" (the Figma's "Manufacture Capabilities").
// - One status word everywhere: the details said "Unverified" for a Pending row; the verified frame's
//   "Unverified" button reads "Remove verification", which takes it back to Pending.
// - The details count the parameters they list (the Figma said 7 over 8 rows), each parameter once
//   (the Figma had Impedance twice, once with copper weights), and a parameter is never "Undefined":
//   one the manufacturer didn't give isn't listed.
// - A file says its kind, size and the day it came ("PDF · 2.1 MB · 20 Feb 2026"; the Figma's
//   "2.1MB. V2.3.1 2026-02-20").
// - Each row is its own manufacturer and kind (the Figma repeated PCB Way on every row).
//
// Relative imports only (node:test loads this).

import { addDays, dateOf, type DayKey, type DayRange } from "../blog/date-range";
import { materialsOf } from "../manufacturing/catalog";
import { MANUFACTURERS, type Manufacturer } from "../manufacturing/manufacturers";
import { unit } from "./dashboard-data";
import { FORMER_WORKERS, recordStartOf } from "./provider-work";
import { SAMPLE_ANCHOR } from "./sample-day";
import { EMPTY_PROVIDERS, providersOf, type AdminProvidersStore } from "./service-providers";

export { momentWords } from "./reports";
import { initialsOf } from "./words";

export { dayWords } from "./words";

// ── Words ────────────────────────────────────────────────────────────────────

export type CapabilityKind = "fabrication" | "assembly" | "printing" | "cnc";
/** The Figma's Capability type menu order. */
export const CAPABILITY_KINDS: readonly CapabilityKind[] = ["fabrication", "assembly", "printing", "cnc"];
export const KIND_WORD: Record<CapabilityKind, string> = {
  fabrication: "PCB Manufacturing",
  assembly: "PCB Assembly",
  printing: "3D Printing",
  cnc: "CNC Machining",
};

export type CapabilityStatus = "pending" | "verified" | "rejected";
/** The Figma's Status menu order. */
export const STATUSES: readonly CapabilityStatus[] = ["verified", "pending", "rejected"];
export const STATUS_WORD: Record<CapabilityStatus, string> = { pending: "Pending", verified: "Verified", rejected: "Rejected" };

export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

/** "1.2 MB", "48 KB". */
export function sizeWords(bytes: number): string {
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1).replace(/\.0$/, "")} MB`;
  return `${Math.max(1, Math.round(bytes / 1_000))} KB`;
}

// ── A capability ─────────────────────────────────────────────────────────────

/** One parameter: its name and one value or several (chips). */
export type Parameter = { label: string; values: readonly string[] };
/** A paper sent with it. A sample's has nothing in it to download. */
export type CapabilityFile = { name: string; size: number; on: DayKey };

export type Capability = {
  id: string;
  kind: CapabilityKind;
  manufacturerId: string;
  name: string;
  initials: string;
  color: string;
  /** "Shenzhen, CN". */
  place: string;
  /** The row's Key Specs, short. */
  keySpecs: string;
  parameters: readonly Parameter[];
  files: readonly CapabilityFile[];
  /** When the manufacturer sent it for checking. */
  submittedAt: number;
  submittedOn: DayKey;
  status: CapabilityStatus;
  /** When it was last decided (verified or rejected), if it was. */
  decidedOn: DayKey | null;
  /** What the panel's samples had, before the admin did anything here. */
  sampleStatus: CapabilityStatus;
};

// ── The samples ──────────────────────────────────────────────────────────────

/** The day the samples count back from (the panel's other samples use it too). */
const ANCHOR = SAMPLE_ANCHOR;

const short = (tech: string) => tech.split(" ")[0];
const hasEnig = (m: Maker) => m.finishes.includes("ENIG");
/** The finishes in the words a fab uses. */
const finishWords = (m: Maker) => m.finishes.map((f) => (f === "HASL(with lead)" ? "HASL" : f === "LeadFree HASL" ? "Lead-free HASL" : f));
const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;
/** Smallest drilled hole a fab with this trace makes. */
const holeOf = (mil: number) => (mil <= 3 ? "0.15 mm" : mil <= 4 ? "0.2 mm" : "0.3 mm");

function fabrication(m: Maker): { keySpecs: string; parameters: Parameter[] } {
  return {
    keySpecs: `Up to ${m.maxLayers} layers, ${m.minTraceMil} mil, ${hasEnig(m) ? "ENIG" : "HASL"}`,
    parameters: [
      { label: "Layers", values: [`Up to ${m.maxLayers}`] },
      { label: "Min trace and space", values: [`${m.minTraceMil} mil`] },
      { label: "Min hole size", values: [holeOf(m.minTraceMil)] },
      { label: "Surface finish", values: finishWords(m) },
      { label: "Material", values: m.maxLayers >= 8 ? ["FR-4", "High-Tg FR-4"] : ["FR-4"] },
      { label: "Copper weight", values: m.maxLayers >= 12 ? ["1 oz", "2 oz", "3 oz"] : ["1 oz", "2 oz"] },
      { label: "Impedance control", values: [m.impedance ? "±10%" : "No"] },
      { label: "IPC class", values: [`Class ${m.ipcClass}`] },
      { label: "Build time", values: [days(m.leadDays)] },
    ],
  };
}

function assembly(m: Maker): { keySpecs: string; parameters: Parameter[] } {
  const has = (s: string) => m.services.includes(s as never);
  const extras = [has("sourcing") ? "parts sourcing" : null, has("testing") ? "testing" : null].filter(Boolean);
  return {
    keySpecs: ["SMT + THT", ...extras].join(", "),
    parameters: [
      { label: "Placement", values: ["SMT", "Through-hole"] },
      { label: "Sides", values: ["Top", "Bottom"] },
      { label: "Smallest part", values: [m.ipcClass === 3 ? "0201" : "0402"] },
      { label: "Parts sourcing", values: [has("sourcing") ? "Yes" : "No"] },
      { label: "Stencil", values: [has("stencil") ? "Yes" : "No"] },
      { label: "Testing", values: has("testing") ? ["AOI", "X-ray", "Functional"] : ["AOI"] },
      { label: "Minimum order", values: [plural(m.moq, "unit")] },
      { label: "Build time", values: [days(m.leadDays + 2)] },
    ],
  };
}

function printing(m: Maker, techs: readonly string[]): { keySpecs: string; parameters: Parameter[] } {
  const materials = techs.flatMap((t) => materialsOf(t).slice(0, 1));
  return {
    keySpecs: techs.map(short).join(", "),
    parameters: [
      { label: "Technologies", values: techs },
      { label: "Materials", values: materials },
      { label: "Build time", values: [days(Math.max(3, m.leadDays - 2))] },
    ],
  };
}

type Cnc = { axes: number; tolerance: string; size: string; materials: readonly string[] };
function cnc(m: Maker, c: Cnc): { keySpecs: string; parameters: Parameter[] } {
  return {
    keySpecs: `${c.axes}-axis, ${c.tolerance}`,
    parameters: [
      { label: "Axes", values: [`${c.axes}-axis`] },
      { label: "Tolerance", values: [c.tolerance] },
      { label: "Largest part", values: [c.size] },
      { label: "Materials", values: c.materials },
      { label: "Build time", values: [days(m.leadDays + 3)] },
    ],
  };
}

/** The two manufacturers creators can't find any more (Service Providers has them suspended and closed),
 *  as they were checked when they joined. */
type FormerSpec = Pick<Manufacturer, "maxLayers" | "minTraceMil" | "impedance" | "ipcClass" | "finishes" | "services" | "techs" | "certifications" | "leadDays" | "moq" | "city" | "country">;
const FORMER_SPECS: Readonly<Record<string, FormerSpec>> = {
  "sp-nordic-proto": {
    maxLayers: 6,
    minTraceMil: 5,
    impedance: false,
    ipcClass: 2,
    finishes: ["LeadFree HASL", "ENIG"],
    services: ["fabrication", "printing"],
    techs: ["SLA (Resin)", "FDM (Plastic)"],
    certifications: ["ISO 9001", "RoHS"],
    leadDays: 8,
    moq: 5,
    city: "Oslo",
    country: "NO",
  },
  "sp-gulf-circuits": {
    maxLayers: 8,
    minTraceMil: 5,
    impedance: true,
    ipcClass: 2,
    finishes: ["HASL(with lead)", "LeadFree HASL"],
    services: ["fabrication", "assembly"],
    techs: [],
    certifications: ["ISO 9001"],
    leadDays: 9,
    moq: 20,
    city: "Dubai",
    country: "AE",
  },
};
type Maker = Omit<Manufacturer, "region" | "tagline" | "contact" | "rating" | "reviews" | "ordersDone" | "onTimePct" | "costFactor" | "compare">;
const FORMER_MAKERS: readonly Maker[] = FORMER_WORKERS.flatMap((x) => (FORMER_SPECS[x.id] ? [{ id: x.id, name: x.name, initials: initialsOf(x.name), tone: x.tone, ...FORMER_SPECS[x.id] }] : []));

/** What each asked to add that creators don't see yet, and what was turned down. */
type Request =
  | { id: string; kind: "printing"; techs: readonly string[]; status: CapabilityStatus; back: number }
  | { id: string; kind: "assembly"; status: CapabilityStatus; back: number }
  | { id: string; kind: "cnc"; cnc: Cnc; status: CapabilityStatus; back: number; certified: boolean };

const REQUESTS: readonly Request[] = [
  { id: "formosa", kind: "printing", techs: ["SLA (Resin)", "MJF (Nylon)"], status: "pending", back: 4 },
  { id: "isar", kind: "assembly", status: "pending", back: 2 },
  { id: "pearl-river", kind: "cnc", cnc: { axes: 5, tolerance: "±0.025 mm", size: "600 × 400 × 300 mm", materials: ["Aluminum 6061", "Stainless steel 304", "Brass", "POM"] }, status: "pending", back: 1, certified: true },
  { id: "penang", kind: "cnc", cnc: { axes: 3, tolerance: "±0.05 mm", size: "400 × 300 × 150 mm", materials: ["Aluminum 6061", "ABS", "POM"] }, status: "pending", back: 6 },
  { id: "deccan", kind: "cnc", cnc: { axes: 3, tolerance: "±0.1 mm", size: "300 × 200 × 100 mm", materials: ["Aluminum 6061", "ABS"] }, status: "pending", back: 9, certified: false },
  { id: "mekong", kind: "cnc", cnc: { axes: 3, tolerance: "±0.05 mm", size: "250 × 200 × 100 mm", materials: ["Aluminum 6061"] }, status: "rejected", back: 34, certified: false },
  { id: "lone-star", kind: "cnc", cnc: { axes: 4, tolerance: "±0.02 mm", size: "500 × 300 × 200 mm", materials: ["Aluminum 7075", "Titanium"] }, status: "rejected", back: 51, certified: false },
].map((r) => ({ certified: true, ...r }) as Request);

/** The papers a capability came with: its sheet, then the certificates that speak for it. */
const CERTS_FOR: Record<CapabilityKind, readonly string[]> = {
  fabrication: ["ISO 9001", "UL", "IPC-A-600 Class 3", "RoHS"],
  assembly: ["ISO 9001", "IATF 16949", "ISO 13485"],
  printing: ["ISO 9001"],
  cnc: ["ISO 9001"],
};

function filesOf(m: Maker, kind: CapabilityKind, on: DayKey, certified: boolean): CapabilityFile[] {
  const sheet = { name: `${KIND_WORD[kind]} capability sheet.pdf`, size: Math.round(300_000 + unit(`${m.id}:${kind}:sheet`) * 1_500_000), on };
  const certs = certified ? m.certifications.filter((c) => CERTS_FOR[kind].includes(c)) : [];
  return [sheet, ...certs.map((c) => ({ name: `${c} certificate.pdf`, size: Math.round(600_000 + unit(`${m.id}:${c}`) * 1_800_000), on }))];
}

/** A working hour on a day, as ms. */
const atOn = (day: DayKey, seed: string) => dateOf(day).getTime() + (9 * 60 + Math.floor(unit(`${seed}:time`) * 36) * 15) * 60_000;

function sampleCapabilities(): Capability[] {
  const out: Omit<Capability, "id">[] = [];
  const add = (m: Maker, kind: CapabilityKind, spec: { keySpecs: string; parameters: Parameter[] }, status: CapabilityStatus, on: DayKey, certified = true) => {
    const decidedOn = status === "pending" ? null : addDays(on, 2 + Math.floor(unit(`${m.id}:${kind}:decided`) * 5));
    out.push({
      kind,
      manufacturerId: m.id,
      name: m.name,
      initials: m.initials,
      color: m.tone,
      place: `${m.city}, ${m.country}`,
      ...spec,
      files: filesOf(m, kind, on, certified),
      submittedAt: atOn(on, `${m.id}:${kind}`),
      submittedOn: on,
      status,
      decidedOn,
      sampleStatus: status,
    });
  };
  for (const m of [...MANUFACTURERS, ...FORMER_MAKERS]) {
    // What it offers on Send to Manufacture: verified when it joined (Documents' agreement pack day).
    const joined = recordStartOf(m.id);
    if (m.services.includes("fabrication")) add(m, "fabrication", fabrication(m), "verified", joined);
    if (m.services.includes("assembly")) add(m, "assembly", assembly(m), "verified", addDays(joined, 1));
    if (m.services.includes("printing") && m.techs.length) add(m, "printing", printing(m, m.techs), "verified", addDays(joined, 2));
  }
  for (const r of REQUESTS) {
    const m = MANUFACTURERS.find((x) => x.id === r.id);
    if (!m) continue;
    const on = addDays(ANCHOR, -r.back);
    if (r.kind === "printing") add(m, "printing", printing(m, r.techs), r.status, on);
    else if (r.kind === "assembly") add(m, "assembly", assembly(m), r.status, on);
    else add(m, "cnc", cnc(m, r.cnc), r.status, on, r.certified);
  }
  out.sort((a, b) => a.submittedAt - b.submittedAt);
  return out.map((c, i) => ({ ...c, id: `cap-${101 + i}` }));
}

let samples: Capability[] | null = null;
const SAMPLES = () => (samples ??= sampleCapabilities());

// ── What the admin decided, kept in this browser ─────────────────────────────

export type CapabilityChange = { status: CapabilityStatus; on: DayKey };
export type AdminCapabilitiesStore = { v: 1; changes: Record<string, CapabilityChange> };
export const EMPTY_CAPABILITIES: AdminCapabilitiesStore = { v: 1, changes: {} };
export const STORE_KEY = "ideeza:admin:capabilities";

export function storeOf(raw: unknown): AdminCapabilitiesStore {
  if (!raw || typeof raw !== "object" || (raw as { v?: unknown }).v !== 1) return EMPTY_CAPABILITIES;
  const given = (raw as { changes?: unknown }).changes;
  const changes: Record<string, CapabilityChange> = {};
  if (given && typeof given === "object")
    for (const [id, c] of Object.entries(given as Record<string, unknown>)) {
      const s = (c as CapabilityChange | null)?.status;
      const on = (c as CapabilityChange | null)?.on;
      if (STATUSES.includes(s as CapabilityStatus) && typeof on === "string") changes[id] = { status: s as CapabilityStatus, on };
    }
  return { v: 1, changes };
}

/** Every capability, newest sent first, as the admin left it. A manufacturer whose account is closed on
 *  Service Providers has none here until it is reopened; a suspended one keeps its own. */
export function capabilitiesOf(store: AdminCapabilitiesStore, providers: AdminProvidersStore = EMPTY_PROVIDERS, today: DayKey = SAMPLE_ANCHOR): Capability[] {
  const here = new Set(providersOf(providers, today).filter((p) => p.status !== "closed").map((p) => p.id));
  return SAMPLES()
    .filter((c) => here.has(c.manufacturerId))
    .map((c) => {
      const ch = store.changes[c.id];
      if (!ch) return c;
      return { ...c, status: ch.status, decidedOn: ch.status === "pending" ? null : ch.on };
    })
    .sort((a, b) => b.submittedAt - a.submittedAt);
}

export const capabilityOf = (rows: readonly Capability[], id: string) => rows.find((c) => c.id === id) ?? null;

// ── What the admin can do ────────────────────────────────────────────────────

export type CapabilityAction = "details" | "verify" | "reject" | "unverify";

/** The ⋮ menu (the Figma's: a Pending row can be verified or rejected from it; the others only open). */
export const menuActionsOf = (c: Pick<Capability, "status">): CapabilityAction[] => (c.status === "pending" ? ["details", "verify", "reject"] : ["details"]);

/** The details' foot, main last (the Figma's pair: Reject · Verify, and Reject · Unverified once verified). */
export function detailActionsOf(c: Pick<Capability, "status">): Exclude<CapabilityAction, "details">[] {
  if (c.status === "pending") return ["reject", "verify"];
  if (c.status === "verified") return ["reject", "unverify"];
  return ["verify"];
}

/** The change an action writes, or null to take the row back to its sample state. */
export function changeFor(c: Pick<Capability, "sampleStatus">, action: Exclude<CapabilityAction, "details">, today: DayKey): CapabilityChange | null {
  const status: CapabilityStatus = action === "verify" ? "verified" : action === "reject" ? "rejected" : "pending";
  return status === c.sampleStatus ? null : { status, on: today };
}

export const ACTION_WORD: Record<CapabilityAction, string> = {
  details: "View details",
  verify: "Verify",
  reject: "Reject",
  unverify: "Remove verification",
};

/** What a toast says once it is done: "PCB Assembly at Isar Elektronik GmbH verified." */
export function doneWords(c: Pick<Capability, "kind" | "name">, action: Exclude<CapabilityAction, "details">): string {
  const what = `${KIND_WORD[c.kind]} at ${c.name}`;
  return action === "verify" ? `${what} verified.` : action === "reject" ? `${what} rejected.` : `${what} is pending again.`;
}

// ── Search and filters ───────────────────────────────────────────────────────

export type CapabilityFilters = { q: string; kind: CapabilityKind | "all"; status: CapabilityStatus | "all"; range: DayRange | null };
export const NO_CAPABILITY_FILTERS: CapabilityFilters = { q: "", kind: "all", status: "all", range: null };
export const isFiltered = (f: CapabilityFilters) => !!f.q.trim() || f.kind !== "all" || f.status !== "all" || !!f.range;

/** By the manufacturer's name (or its city), then the kind, the status and the day it was sent. */
export function filterCapabilities(rows: readonly Capability[], f: CapabilityFilters): Capability[] {
  const q = f.q.trim().toLowerCase();
  return rows.filter(
    (c) =>
      (!q || c.name.toLowerCase().includes(q) || c.place.toLowerCase().includes(q)) &&
      (f.kind === "all" || c.kind === f.kind) &&
      (f.status === "all" || c.status === f.status) &&
      (!f.range || (c.submittedOn >= f.range.from && c.submittedOn <= f.range.to)),
  );
}

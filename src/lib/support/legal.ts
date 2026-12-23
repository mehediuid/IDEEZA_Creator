// IDEEZA's legal agreements as the IDEEZA team left them on Super Admin › Legal: the agreements, their
// versions, and which version is in force (the newest). lib/admin/legal.ts is the admin page's side (its
// forms and rules, and the decisions behind these samples); this part is what creators read, so it stays
// light: the phone's Terms & Conditions sheet draws `inForceOf(record, "terms")` over the same record in this browser
// (ideeza:admin:legal), an edit or a new version made there included.
//
// Relative imports only (node:test loads this).

import type { DayKey } from "../blog/date-range";
import { normalizeDoc } from "../blog/doc";
import { TITLE_MAX, type BlogDoc, type BlogNode } from "../blog/types";

export const LEGAL_KEY = "ideeza:admin:legal";
export const NAME_MAX = 80;

// ── Records ──────────────────────────────────────────────────────────────────

export type Agreement = {
  id: string;
  name: string;
  /** The editor's title and page text. */
  title: string;
  doc: BlogDoc;
  published: boolean;
  /** The creator screens it is the one for; empty for one made here. */
  shownAt: string[];
  createdOn: DayKey;
  updatedAt: number | null;
};

export type Point = { heading: string; description: string };

/** A version's PDF: the file kept in this browser (blog file store key), or none for a sample. */
export type VersionFile = { key: string; name: string; size: number };

export type Version = {
  id: string;
  agreementId: string;
  /** "v1.4.0". */
  name: string;
  points: Point[];
  file: VersionFile | null;
  createdOn: DayKey;
  updatedOn: DayKey | null;
};

export type LegalStore = { v: 1; agreements: Agreement[]; versions: Version[] };
export const EMPTY_LEGAL: LegalStore = { v: 1, agreements: [], versions: [] };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isDay = (v: unknown): v is DayKey => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

function agreementFrom(v: unknown): Agreement | null {
  if (!isObj(v) || typeof v.id !== "string" || typeof v.name !== "string" || typeof v.title !== "string" || !isDay(v.createdOn)) return null;
  return {
    id: v.id,
    name: v.name.slice(0, NAME_MAX),
    title: v.title.slice(0, TITLE_MAX),
    doc: normalizeDoc(v.doc),
    published: v.published === true,
    shownAt: Array.isArray(v.shownAt) ? v.shownAt.filter((s): s is string => typeof s === "string") : [],
    createdOn: v.createdOn,
    updatedAt: isNum(v.updatedAt) ? v.updatedAt : null,
  };
}

function versionFrom(v: unknown): Version | null {
  if (!isObj(v) || typeof v.id !== "string" || typeof v.agreementId !== "string" || typeof v.name !== "string" || !isDay(v.createdOn)) return null;
  const f = v.file;
  return {
    id: v.id,
    agreementId: v.agreementId,
    name: v.name,
    points: Array.isArray(v.points) ? v.points.filter(isObj).map((x) => ({ heading: String(x.heading ?? ""), description: String(x.description ?? "") })) : [],
    file: isObj(f) && typeof f.key === "string" && typeof f.name === "string" && isNum(f.size) ? { key: f.key, name: f.name, size: f.size } : null,
    createdOn: v.createdOn,
    updatedOn: isDay(v.updatedOn) ? v.updatedOn : null,
  };
}

export function legalStoreOf(raw: unknown): LegalStore {
  if (!isObj(raw) || raw.v !== 1) return EMPTY_LEGAL;
  return {
    v: 1,
    agreements: Array.isArray(raw.agreements) ? raw.agreements.map(agreementFrom).filter((x): x is Agreement => x !== null) : [],
    versions: Array.isArray(raw.versions) ? raw.versions.map(versionFrom).filter((x): x is Version => x !== null) : [],
  };
}

// ── Version names ────────────────────────────────────────────────────────────

/** [major, minor, patch] from "v1.4.0", "1.4.0" or the Figma's "V 1. 4. 0"; null when it isn't one. */
export function versionParts(name: string): [number, number, number] | null {
  const m = /^v?\s*(\d{1,3})\s*\.\s*(\d{1,3})\s*\.\s*(\d{1,3})$/i.exec(name.trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** The one form: "v1.4.0". */
export function versionName(name: string): string | null {
  const p = versionParts(name);
  return p ? `v${p.join(".")}` : null;
}

export function compareVersions(a: string, b: string): number {
  const pa = versionParts(a) ?? [0, 0, 0];
  const pb = versionParts(b) ?? [0, 0, 0];
  return pa[0] - pb[0] || pa[1] - pb[1] || pa[2] - pb[2];
}

/** The name a new version would take: the latest's next minor ("v1.5.0"), or "v1.0.0". */
export function nextVersionName(versions: readonly Version[]): string {
  const latest = [...versions].sort((a, b) => compareVersions(b.name, a.name))[0];
  const p = latest ? versionParts(latest.name) : null;
  return p ? `v${p[0]}.${p[1] + 1}.0` : "v1.0.0";
}

// ── The samples ──────────────────────────────────────────────────────────────

const para = (text: string): BlogNode => ({ type: "paragraph", content: [{ type: "text", text }] });
const docOf = (...texts: string[]): BlogDoc => ({ type: "doc", content: texts.map(para) });
const LAUNCH_DAY: DayKey = "2025-01-01";
export const SIGN_UP = "Sign up's consent box (web and phone)";
export const FOOTER = "the website footer's Legal links";

type SampleAgreement = Omit<Agreement, "updatedAt" | "doc"> & { intro: string[] };

const SAMPLE_AGREEMENT_LIST: readonly SampleAgreement[] = [
  {
    id: "terms",
    name: "Terms & Conditions",
    title: "Terms & Conditions",
    intro: [
      "These terms are the agreement between you and IDEEZA when you make an account, build with the AI workspace, share on Innovations or buy and sell on the Marketplace.",
      "Read the points below. By ticking the box on Sign up you agree to them.",
    ],
    published: true,
    shownAt: [SIGN_UP, "the phone's Terms & Conditions sheet", FOOTER],
    createdOn: LAUNCH_DAY,
  },
  {
    id: "privacy",
    name: "Privacy Policy",
    title: "Privacy Policy",
    intro: ["What IDEEZA keeps about you, why, and how you get it back or delete it."],
    published: true,
    shownAt: [SIGN_UP, FOOTER],
    createdOn: LAUNCH_DAY,
  },
  {
    id: "community",
    name: "Community Guidelines",
    title: "Community Guidelines",
    intro: ["How to share projects, products and comments on Innovations so everyone can learn from them."],
    published: true,
    shownAt: [FOOTER],
    createdOn: "2025-06-10",
  },
  {
    id: "dmca",
    name: "Copyright & DMCA Policy",
    title: "Copyright & DMCA Policy",
    intro: ["What to do when you think a project on IDEEZA copies your work, and what happens to it."],
    published: true,
    shownAt: [FOOTER],
    createdOn: "2025-06-10",
  },
  {
    id: "api",
    name: "API License Agreement",
    title: "API License Agreement",
    intro: ["The terms for using IDEEZA's API in your own software. IDEEZA has no public API yet."],
    published: false,
    shownAt: [FOOTER],
    createdOn: "2026-11-20",
  },
];

export const SAMPLE_AGREEMENTS: readonly Agreement[] = SAMPLE_AGREEMENT_LIST.map(({ intro, ...a }) => ({ ...a, doc: docOf(...intro), updatedAt: null }));

const pt = (heading: string, description: string): Point => ({ heading, description });

const TERMS_POINTS: readonly Point[] = [
  pt("Your account", "One account per person. Keep your sign-in details safe, and tell us at support@ideeza.com if someone else gets in."),
  pt("What you make", "Projects, products and designs you make on IDEEZA stay yours. You choose what to share to the Feed and what to sell."),
  pt("Buying and selling", "Copies are sold as Physical or Virtual NFTs, for Personal use or Business use. The listing shows what each copy includes."),
  pt("Testnet demo", "Money actions run on a test network for now. Test funds only; nothing is written to a real blockchain."),
  pt("AI credits", "Building with AI uses credits. The price is shown before anything starts, and credits for a build that fails come back."),
  pt("Manufacturing", "When you order from a manufacturer, IDEEZA holds the payment until you confirm the delivery."),
];

const PRIVACY_POINTS: readonly Point[] = [
  pt("What we keep", "Your name, email and date of birth, and the projects you make. We never sell them."),
  pt("Why we keep it", "To run your account, show your work where you share it, and pay you for what you sell."),
  pt("Your copy", "Settings › Download your information gives you everything we keep about you as one file."),
  pt("Leaving", "When you delete your account, it is kept for 30 days in case you change your mind, then deleted for good."),
];

const COMMUNITY_POINTS: readonly Point[] = [
  pt("Share what you made", "Post your own projects and products. Name the people and the work you built on."),
  pt("Be kind in comments", "Say what could be better and why. No insults, spam or advertising."),
  pt("Reports", "Anyone can report a project or a comment. IDEEZA reads every report and may warn, pause or remove."),
];

const DMCA_POINTS: readonly Point[] = [
  pt("Tell us", "Send the project's address, what it copies and proof the work is yours to support@ideeza.com."),
  pt("What happens", "We pause the project while we look, tell its creator, and remove it if the claim holds."),
];

const API_POINTS: readonly Point[] = [pt("Who may use it", "Creators with an IDEEZA account, for their own projects, within the limits of their plan.")];

type SampleVersion = { agreementId: string; name: string; points: readonly Point[]; on: DayKey };

const SAMPLE_VERSION_LIST: readonly SampleVersion[] = [
  { agreementId: "terms", name: "v1.0.0", points: TERMS_POINTS.slice(0, 2), on: LAUNCH_DAY },
  { agreementId: "terms", name: "v1.1.0", points: TERMS_POINTS.slice(0, 3), on: "2025-06-24" },
  { agreementId: "terms", name: "v1.2.0", points: TERMS_POINTS.slice(0, 4), on: "2025-11-24" },
  { agreementId: "terms", name: "v1.3.0", points: [...TERMS_POINTS.slice(0, 4), TERMS_POINTS[4]], on: "2026-03-30" },
  { agreementId: "terms", name: "v1.4.0", points: TERMS_POINTS, on: "2026-10-01" },
  { agreementId: "privacy", name: "v1.0.0", points: PRIVACY_POINTS.slice(0, 2), on: LAUNCH_DAY },
  { agreementId: "privacy", name: "v1.1.0", points: PRIVACY_POINTS.slice(0, 3), on: "2025-07-11" },
  { agreementId: "privacy", name: "v1.2.0", points: PRIVACY_POINTS, on: "2026-03-21" },
  { agreementId: "community", name: "v1.0.0", points: COMMUNITY_POINTS.slice(0, 2), on: "2025-06-10" },
  { agreementId: "community", name: "v1.1.0", points: COMMUNITY_POINTS, on: "2025-10-14" },
  { agreementId: "dmca", name: "v1.0.0", points: DMCA_POINTS, on: "2025-06-10" },
  { agreementId: "api", name: "v1.0.0", points: API_POINTS, on: "2026-11-20" },
];

export const SAMPLE_VERSIONS: readonly Version[] = SAMPLE_VERSION_LIST.map((v) => ({
  id: `${v.agreementId}-${v.name}`,
  agreementId: v.agreementId,
  name: v.name,
  points: [...v.points],
  file: null,
  createdOn: v.on,
  updatedOn: null,
}));

// ── The page's records ───────────────────────────────────────────────────────

/** Every agreement: the samples (as edited here) and those added here, in the Figma's list order then
 *  newest. */
export function agreementsOf(store: LegalStore): Agreement[] {
  const saved = new Map(store.agreements.map((a) => [a.id, a] as const));
  const ids = new Set(SAMPLE_AGREEMENTS.map((a) => a.id));
  return [
    ...SAMPLE_AGREEMENTS.map((a) => saved.get(a.id) ?? a),
    ...store.agreements.filter((a) => !ids.has(a.id)).sort((a, b) => a.createdOn.localeCompare(b.createdOn)),
  ];
}

export const agreementOf = (rows: readonly Agreement[], id: string) => rows.find((a) => a.id === id) ?? null;

/** An agreement's versions, newest first. */
export function versionsOf(store: LegalStore, agreementId: string): Version[] {
  const saved = new Map(store.versions.map((v) => [v.id, v] as const));
  const ids = new Set(SAMPLE_VERSIONS.map((v) => v.id));
  return [...SAMPLE_VERSIONS.map((v) => saved.get(v.id) ?? v), ...store.versions.filter((v) => !ids.has(v.id))]
    .filter((v) => v.agreementId === agreementId)
    .sort((a, b) => compareVersions(b.name, a.name));
}

/** The version in force: the newest. */
export const latestOf = (versions: readonly Version[]) => versions[0] ?? null;

/** An agreement as creators read it: its title and the version in force; null while it isn't published. */
export function inForceOf(store: LegalStore, agreementId: string): { title: string; version: Version } | null {
  const a = agreementOf(agreementsOf(store), agreementId);
  const version = latestOf(versionsOf(store, agreementId));
  return a?.published && version ? { title: a.title, version } : null;
}

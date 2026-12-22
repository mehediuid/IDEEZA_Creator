// Legal (Figma Super Admin V2 › "Legal", 715:10457): IDEEZA's legal agreements. The Legal page holds the
// editor at the top (an agreement's title and page text, Cancel · Update) and the Legal Agreements List
// (each agreement Published or not; ⋮ Edit · Publish / Unpublish; + Add New Agreement). An agreement's
// own page lists its versions (+ Create Latest Version: Version Name, points with a Heading and a
// Description, + Add Another Point, Upload PDF; ⋮ Edit → Edit Version).
//
// Decisions (each departs from the Figma on purpose; owner rule "build what is in Figma"):
// 1. The agreements are the ones the creator side already names, with its names (one name per thing):
//    Privacy Policy and Terms & Conditions (Sign up's consent box on the web and the phone, the phone's
//    Terms sheet, the website footer), API License Agreement, Community Guidelines and Copyright & DMCA
//    Policy (the website footer's Legal column). The Figma's "Privacy & Policy", "DCMA" and its "Test"
//    row are fixed or left out. Each row says which creator screens it is the one for.
// 2. A row with no status in the Figma reads "Not published": API License Agreement, because IDEEZA has
//    no public API yet. The action is a verb, "Unpublish" (the Figma's "Unpublished"). Publish is held
//    while an agreement has no version (there is nothing to agree to).
// 3. The editor at the top edits one agreement's page text: its title and the words above its points
//    (Terms & Conditions to begin with, the Figma's "Legal › Terms"); a row's Edit opens that agreement
//    in it. The versions hold what people agree to: the points and the PDF. The newest version is the
//    one in force ("Latest").
// 4. Version names in one form, "v1.4.0" (the Figma's "V 1. 4. 0"), never repeated, and a new version is
//    higher than the latest (it is "Create Latest Version"). The Figma's duplicate v1.3.0 / v1.4.0 rows
//    and its "Type Contract Name" placeholder are fixed.
// 5. Version Name, Point 01 (its heading and description) and the PDF are required, said from the start
//    (the Figma showed the asterisks only once filled); a later point left empty is left out. The PDF is
//    one file, PDF only, up to 5 MB, kept in this browser (Prototype only: a real one goes to a server).
//    The sample versions keep no file: "Sample: no file kept"; an uploaded one opens.
// 6. What the admin does is kept in this browser (ideeza:admin:legal): agreements and versions added or
//    edited, publish states.
//
// Relative imports only (node:test loads this).

import { addDays, type DayKey } from "../blog/date-range";
import { normalizeDoc, docKey } from "../blog/doc";
import { TITLE_MAX, type BlogDoc, type BlogNode } from "../blog/types";
import { unit } from "./dashboard-data";
import { dayWords } from "./payroll-actions";

export { dayWords, TITLE_MAX };

export const LEGAL_KEY = "ideeza:admin:legal";
export const NAME_MAX = 80;
export const HEADING_MAX = 160;
export const DESCRIPTION_MAX = 2000;
/** The largest PDF this browser keeps (Prototype only). */
export const PDF_MAX_BYTES = 5 * 1024 * 1024;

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
/** A day a while after `from` for a sample, the same on every load. */
const dayAfter = (from: DayKey, id: string, upTo: number): DayKey => addDays(from, 20 + Math.floor(unit(`legal:${id}`) * upTo));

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
    shownAt: [SIGN_UP, "the phone's Terms of Service sheet", FOOTER],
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
  { agreementId: "terms", name: "v1.1.0", points: TERMS_POINTS.slice(0, 3), on: dayAfter("2025-06-01", "terms-1.1", 40) },
  { agreementId: "terms", name: "v1.2.0", points: TERMS_POINTS.slice(0, 4), on: dayAfter("2025-10-01", "terms-1.2", 50) },
  { agreementId: "terms", name: "v1.3.0", points: [...TERMS_POINTS.slice(0, 4), TERMS_POINTS[4]], on: dayAfter("2026-03-01", "terms-1.3", 60) },
  { agreementId: "terms", name: "v1.4.0", points: TERMS_POINTS, on: "2026-10-01" },
  { agreementId: "privacy", name: "v1.0.0", points: PRIVACY_POINTS.slice(0, 2), on: LAUNCH_DAY },
  { agreementId: "privacy", name: "v1.1.0", points: PRIVACY_POINTS.slice(0, 3), on: dayAfter("2025-05-01", "privacy-1.1", 60) },
  { agreementId: "privacy", name: "v1.2.0", points: PRIVACY_POINTS, on: dayAfter("2026-02-01", "privacy-1.2", 60) },
  { agreementId: "community", name: "v1.0.0", points: COMMUNITY_POINTS.slice(0, 2), on: "2025-06-10" },
  { agreementId: "community", name: "v1.1.0", points: COMMUNITY_POINTS, on: dayAfter("2025-09-01", "community-1.1", 90) },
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

export const withAgreement = (s: LegalStore, a: Agreement): LegalStore => ({ ...s, agreements: [...s.agreements.filter((x) => x.id !== a.id), a] });
export const withVersion = (s: LegalStore, v: Version): LegalStore => ({ ...s, versions: [...s.versions.filter((x) => x.id !== v.id), v] });

/** Why Publish can't act now (null = it can). */
export function publishHeldOf(versions: readonly Version[]): string | null {
  return versions.length ? null : "Create a version first: there is nothing to agree to yet.";
}

/** "Shown at Sign up's consent box (web and phone) and the website footer's Legal links." */
export function shownAtWords(a: Pick<Agreement, "shownAt">): string {
  const s = a.shownAt;
  if (!s.length) return "Not linked from a creator screen yet.";
  const list = s.length === 1 ? s[0] : `${s.slice(0, -1).join(", ")} and ${s[s.length - 1]}`;
  return `Shown at ${list}.`;
}

// ── New Agreement ────────────────────────────────────────────────────────────

const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "agreement";

export function agreementNameProblem(name: string, rows: readonly Agreement[], self?: string): string | null {
  const t = name.trim();
  if (!t) return "Type the agreement's name.";
  if (t.length > NAME_MAX) return `Up to ${NAME_MAX} characters.`;
  if (rows.some((a) => a.id !== self && a.name.trim().toLowerCase() === t.toLowerCase())) return "An agreement with this name already exists.";
  return null;
}

/** A new agreement: not published, no versions, its name as its title. */
export function newAgreementOf(name: string, rows: readonly Agreement[], today: DayKey): Agreement | null {
  if (agreementNameProblem(name, rows)) return null;
  const base = slug(name.trim());
  let id = base;
  for (let n = 2; rows.some((a) => a.id === id); n++) id = `${base}-${n}`;
  return { id, name: name.trim(), title: name.trim(), doc: { type: "doc", content: [] }, published: false, shownAt: [], createdOn: today, updatedAt: null };
}

// ── The editor at the top ────────────────────────────────────────────────────

export type PageForm = { title: string; doc: BlogDoc };
export const pageFormOf = (a: Agreement): PageForm => ({ title: a.title, doc: a.doc });
export const samePageForm = (a: PageForm, b: PageForm) => a.title === b.title && docKey(a.doc) === docKey(b.doc);

export function pageHeldReason(f: PageForm, start: PageForm): string | null {
  if (!f.title.trim()) return "To update, add a title.";
  if (samePageForm(f, start)) return "Nothing changed yet.";
  return null;
}

export const withPage = (a: Agreement, f: PageForm, now: number): Agreement => ({
  ...a,
  title: f.title.trim().slice(0, TITLE_MAX),
  doc: normalizeDoc(f.doc),
  updatedAt: now,
});

// ── Create Latest Version / Edit Version ─────────────────────────────────────

/** What the dialog holds. `file` is the kept file, or a chosen one waiting to be kept (`pending`). */
export type VersionForm = {
  name: string;
  points: Point[];
  file: VersionFile | null;
  /** A sample's version keeps no file; editing it may leave it so. */
  sampleNoFile: boolean;
};

export const EMPTY_POINT: Point = { heading: "", description: "" };
export const newVersionForm = (): VersionForm => ({ name: "", points: [{ ...EMPTY_POINT }], file: null, sampleNoFile: false });
export const versionFormOf = (v: Version): VersionForm => ({
  name: v.name,
  points: v.points.length ? v.points.map((x) => ({ ...x })) : [{ ...EMPTY_POINT }],
  file: v.file,
  sampleNoFile: !v.file,
});

export function sameVersionForm(a: VersionForm, b: VersionForm): boolean {
  return a.name.trim() === b.name.trim() && JSON.stringify(a.points) === JSON.stringify(b.points) && JSON.stringify(a.file) === JSON.stringify(b.file);
}

export type VersionProblems = { name?: string; heading?: string; description?: string; later?: Record<number, string>; file?: string };

/** What is wrong, field by field. `editing` = the version being edited (its own name is fine). */
export function versionProblemsOf(f: VersionForm, versions: readonly Version[], editing: Version | null): VersionProblems {
  const out: VersionProblems = {};
  const name = versionName(f.name);
  const others = versions.filter((v) => v.id !== editing?.id);
  if (!f.name.trim()) out.name = "Type the version name, like v1.5.0.";
  else if (!name) out.name = "Write it as three numbers, like v1.5.0.";
  else if (others.some((v) => v.name === name)) out.name = `${name} already exists. Use another number.`;
  else if (!editing && others[0] && compareVersions(name, others[0].name) <= 0)
    out.name = `The latest is ${others[0].name}. A new version goes higher, like ${nextVersionName(versions)}.`;
  const first = f.points[0] ?? EMPTY_POINT;
  if (!first.heading.trim()) out.heading = "Type the point's heading.";
  else if (first.heading.length > HEADING_MAX) out.heading = `Up to ${HEADING_MAX} characters.`;
  if (!first.description.trim()) out.description = "Type the point's description.";
  else if (first.description.length > DESCRIPTION_MAX) out.description = `Up to ${DESCRIPTION_MAX} characters.`;
  f.points.slice(1).forEach((p, i) => {
    const h = p.heading.trim();
    const d = p.description.trim();
    if ((h && !d) || (!h && d)) (out.later ??= {})[i + 1] = h ? "Add its description, or clear the heading." : "Add its heading, or clear the description.";
  });
  if (!f.file && !f.sampleNoFile) out.file = "Upload the version as a PDF.";
  return out;
}

export const hasProblems = (p: VersionProblems) => !!(p.name || p.heading || p.description || p.file || (p.later && Object.keys(p.later).length));

/** The one line under the held button. */
export function versionHeldReason(p: VersionProblems, editing: boolean): string | null {
  const need: string[] = [];
  if (p.name) need.push("a version name");
  if (p.heading || p.description) need.push("Point 01");
  if (p.later && Object.keys(p.later).length) need.push("the points you started");
  if (p.file) need.push("the PDF");
  if (!need.length) return null;
  const list = need.length === 1 ? need[0] : `${need.slice(0, -1).join(", ")} and ${need[need.length - 1]}`;
  return `To ${editing ? "update" : "create"} it, finish ${list}.`;
}

/** A PDF the dialog will keep, or why not. */
export function pdfProblem(file: { name: string; type: string; size: number }): string | null {
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  if (!isPdf) return `${file.name} isn't a PDF. Upload a PDF file.`;
  if (file.size > PDF_MAX_BYTES) return `${file.name} is larger than 5 MB.`;
  return null;
}

/** "256 KB", "1.2 MB" (the Figma's "(256kb)"). */
export function sizeWords(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** The version to keep, or null while something is wrong. Empty later points are left out. */
export function versionOf(f: VersionForm, agreementId: string, versions: readonly Version[], editing: Version | null, today: DayKey): Version | null {
  if (hasProblems(versionProblemsOf(f, versions, editing))) return null;
  const name = versionName(f.name) as string;
  const points = f.points
    .map((p) => ({ heading: p.heading.trim(), description: p.description.trim() }))
    .filter((p, i) => i === 0 || p.heading || p.description);
  if (editing) return { ...editing, name, points, file: f.file, updatedOn: today };
  return { id: `${agreementId}-${name}-${today}`, agreementId, name, points, file: f.file, createdOn: today, updatedOn: null };
}

/** "Point 01". */
export const pointLabel = (i: number) => `Point ${String(i + 1).padStart(2, "0")}`;

/** "Created 1-Oct-2026 · 6 points". */
export function versionLineOf(v: Version): string {
  const n = v.points.length;
  const parts = [`Created ${dayWords(v.createdOn)}`, `${n} ${n === 1 ? "point" : "points"}`];
  if (v.updatedOn) parts.push(`Edited ${dayWords(v.updatedOn)}`);
  return parts.join(" · ");
}

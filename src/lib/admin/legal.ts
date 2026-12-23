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

import type { DayKey } from "../blog/date-range";
import { normalizeDoc, docKey } from "../blog/doc";
import { TITLE_MAX, type BlogDoc } from "../blog/types";
import { NAME_MAX, compareVersions, nextVersionName, versionName, type Agreement, type LegalStore, type Point, type Version, type VersionFile } from "../support/legal";
import { panelDayWords as dayWords } from "./words";

// The records, the samples and the version in force: shared with the creator's Terms & Conditions sheet.
export * from "../support/legal";

export { dayWords, TITLE_MAX };

export const HEADING_MAX = 160;
export const DESCRIPTION_MAX = 2000;
/** The largest PDF this browser keeps (Prototype only). */
export const PDF_MAX_BYTES = 5 * 1024 * 1024;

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

// Members Manage › Agreement Management (Figma "Onboarding Requirements (Agreement Management) — V1",
// section 16743:28407). The papers a new member accepts or uploads while onboarding: an Agreement they read
// and sign (NDA, Trial Agreement, Employment Contract…) or a Document they upload for the team to review
// (Government Issued ID, Utility Bill, Photo…). Each requirement is a rule (which countries, which employee
// type) with versions; a member is held to the version they signed, a new version never changes a past
// signature (the Figma's words).
//
// One set of numbers with the Members pages: the people are Finance › Payroll's staff (all in IDEEZA's
// Bangladesh offices, Full Time on the monthly Payroll, unless an admin edited their country or type on
// Members) and the new members on Members (their country, employee type, trial and ticked papers from Add New
// Member, their papers' states from Review Verification). A requirement reaches a person when it was live
// on the day they joined (staff) or were invited (new members), in their country and employee type; when
// two rules of one family both fit (a Global "Trial Agreement" and a "Trial Agreement — 1 Week" for three
// countries), the more specific one wins: a country beats Global, an employee type beats All. So "In Use"
// = the people holding a signed copy, worked out from those records, never typed.
//
// Departures from the Figma, as decisions:
//  - Employee types are the Members pages' (Full Time · Part Time · Contract · Intern) with All: the Figma's
//    "Contractor" / "Full-Time" are one name per thing here.
//  - The countries are the create picker's seven (the list filter lacked Vietnam): one list everywhere.
//  - A requirement's version history is its own: the Figma's V1–V8 table beside "v3 published" can't both be.
//  - Restore copies an older version into a new draft (history is never rewritten).
//  - Delete is allowed when nobody holds the requirement (signed or mid-onboarding); otherwise Archive.
//  - The sample staff never had a trial, so a trial-only rule reaches new members on a trial only.
//
// Pure: relative imports only (node:test compiles it).

import { addDays, type DayKey } from "../blog/date-range";
import { unit } from "./dashboard-data";
import type { EmployeeType, HiredPapers, PaperState, Step } from "./staff-members";

// ── Words ────────────────────────────────────────────────────────────────────

export type Category = "agreement" | "document";
export const CATEGORIES: readonly Category[] = ["agreement", "document"];
/** Step 1's Category select and Review's summary. */
export const CATEGORY_WORD: Record<Category, string> = { agreement: "Agreement (signable)", document: "Document (upload)" };
/** The Category list's line beside each option (Figma frame 09). */
export const CATEGORY_LINE: Record<Category, string> = {
  agreement: "Company writes the text, member reads and signs — NDA, Trial, Employment.",
  document: "Member uploads a file, your team reviews it — Gov ID, Utility Bill, Photo.",
};
/** The list's Document Type column. */
export const DOCUMENT_TYPE_WORD: Record<Category, string> = { agreement: "Signable", document: "Uploaded Document" };

/** The create picker's countries (Figma frame 10), in its order. */
export const RULE_COUNTRIES: readonly string[] = ["Bangladesh", "Germany", "India", "Poland", "United Kingdom", "United States", "Vietnam"];
export const GLOBAL_WORD = "Global";
export const GLOBAL_LABEL = "Global (all countries)";
export const GLOBAL_LINE = "Applies when no country rule matches";

export type TypeRule = "All" | EmployeeType;
export const TYPE_RULES: readonly TypeRule[] = ["All", "Full Time", "Part Time", "Contract", "Intern"];

export type Countries = "global" | string[];

/** "Global" · "Bangladesh" · "Bangladesh +2" (the list's Country cell). */
export function countriesShortOf(c: Countries): string {
  if (c === "global") return GLOBAL_WORD;
  return c.length > 1 ? `${c[0]} +${c.length - 1}` : (c[0] ?? "");
}
/** "Bangladesh, India, United States" (Overview, Review). */
export const countriesLongOf = (c: Countries) => (c === "global" ? GLOBAL_WORD : c.join(", "));
/** "Bangladesh, India and United States" (the override notice). */
export function countriesAndOf(c: readonly string[]): string {
  if (c.length < 2) return c[0] ?? "";
  return `${c.slice(0, -1).join(", ")} and ${c[c.length - 1]}`;
}

// ── Content ──────────────────────────────────────────────────────────────────

/** A section's body: paragraphs split by a blank line. Marks the editor's toolbar writes: **bold**, *italic*,
 *  __underline__, a line starting "# " (H1) or "## " (H2), "- " (• List), "1. " (1. List), [words](https://…)
 *  (Link), and {{variables}}. */
export type Section = { id: string; title: string; body: string; signature?: true };
export type AgreementContent = { kind: "agreement"; title: string; sections: Section[] };

export type FileFormat = "PDF" | "JPG" | "PNG" | "HEIC" | "DOCX";
export const FILE_FORMATS: readonly FileFormat[] = ["PDF", "JPG", "PNG", "HEIC", "DOCX"];
export const MAX_SIZES: readonly string[] = ["2 MB", "5 MB", "10 MB", "25 MB"];
export const FILES_REQUIRED: readonly string[] = ["1 — one file", "2 — front and back", "3 — three pages"];
export const VALIDITY: readonly string[] = ["No minimum", "1 month from upload", "3 months from upload", "6 months from upload", "12 months from upload"];
export const REVIEW_SLA: readonly string[] = ["24 hours", "24–72 hours", "3–5 days"];
export type DocumentContent = {
  kind: "document";
  formats: FileFormat[];
  maxSize: string;
  files: string;
  validity: string;
  sla: string;
  /** "Requirements shown to the member". */
  lines: string[];
};
export type Content = AgreementContent | DocumentContent;

/** The editor's "Insert variable" menu (Figma frame 16), grouped; payment.method joins Compensation (the
 *  Figma's own text uses it). */
export const VARIABLE_GROUPS: readonly { group: string; keys: readonly string[] }[] = [
  { group: "Member", keys: ["employee.full_name", "employee.email", "employee.designation", "employee.country"] },
  { group: "Company", keys: ["company.legal_name"] },
  { group: "Dates", keys: ["trial.start_date", "trial.end_date"] },
  { group: "Compensation", keys: ["salary.amount", "salary.currency", "payment.method"] },
];
export const COMPANY_LEGAL_NAME = "IDEEZA Inc.";
const VAR_RE = /\{\{\s*([a-z_.]+)\s*\}\}/g;
export const variablesIn = (text: string) => [...text.matchAll(VAR_RE)].map((m) => m[1]);
/** Every {{variable}} written in a version's text, counted each time it is used ("10 variables"). */
export const variableUsesOf = (c: Content) => (c.kind === "agreement" ? c.sections.reduce((n, s) => n + variablesIn(s.body).length, 0) : 0);

// ── Requirements and versions ────────────────────────────────────────────────

export type Rules = { countries: Countries; employeeType: TypeRule };
/** Who a new version reaches (the publish modal). */
export type Audience = "new" | "everyone";
export const AUDIENCE_WORD: Record<Audience, string> = { new: "New members only", everyone: "For everyone" };

export type Version = {
  n: number;
  rules: Rules;
  content: Content;
  /** null while it is a draft. */
  publishedOn: DayKey | null;
  /** Live from (the modal's Effective from); = publishedOn when Immediately. */
  effective: DayKey | null;
  audience: Audience;
  /** "super-admin" or an EMP id. */
  by: string;
  summary: string;
  editedOn: DayKey;
};

/** The onboarding paper a requirement stands for; rules of one family replace each other. */
export type Family =
  | "offer"
  | "kyc"
  | "nda"
  | "trial"
  | "contract"
  | "ip"
  | "dpa"
  | "sla"
  | "id"
  | "utility"
  | "photo"
  | "payment"
  | "tax"
  | "right-to-work"
  | (string & {});

/** The Review Verification step a family's papers are on (other families go with the NDA). */
export const STEP_OF_FAMILY: Partial<Record<string, Step>> = {
  offer: "offer",
  kyc: "kyc",
  nda: "agreement",
  trial: "trial",
  id: "id",
  utility: "utility",
  photo: "photo",
  payment: "payment",
};
/** Rule details' "Type" (Figma: "Trial Agreement"). */
export const FAMILY_WORD: Record<string, string> = {
  offer: "Offer Letter",
  kyc: "Identity Verification",
  nda: "Non-Disclosure Agreement",
  trial: "Trial Agreement",
  contract: "Employment Contract",
  ip: "IP Assignment",
  dpa: "Data Processing Agreement",
  sla: "Service Level Agreement",
  id: "Government Issued ID",
  utility: "Utility Bill",
  photo: "Photo",
  payment: "Payment Details",
  tax: "Tax Form",
  "right-to-work": "Right to Work",
};
/** Families ticked per member in Add New Member (IP Assignment on by default; DPA and SLA optional). */
export const TICKED: ReadonlySet<string> = new Set(["ip", "dpa", "sla"]);

export type Requirement = {
  id: string;
  name: string;
  family: Family;
  category: Category;
  /** Reaches new members on a trial period only. */
  trialOnly: boolean;
  versions: Version[];
  archivedOn: DayKey | null;
  createdOn: DayKey;
};

export type RequirementStatus = "published" | "draft" | "archived";
export const STATUS_WORD: Record<RequirementStatus, string> = { published: "Published", draft: "Draft", archived: "Archived" };
export const STATUS_FILTERS: readonly RequirementStatus[] = ["published", "draft", "archived"];

export type VersionState = "current" | "draft" | "scheduled" | "superseded";
export const VERSION_STATE_WORD: Record<VersionState, string> = { current: "Current", draft: "Draft", scheduled: "Scheduled", superseded: "Superseded" };

const published = (r: Requirement) => r.versions.filter((v) => v.publishedOn !== null);
/** The version live on a day (the newest published one whose Effective from has come). */
export function liveVersionOn(r: Requirement, day: DayKey): Version | null {
  let best: Version | null = null;
  for (const v of published(r)) if (v.effective! <= day && (!best || v.n > best.n)) best = v;
  return best;
}
export const draftOf = (r: Requirement) => r.versions.find((v) => v.publishedOn === null) ?? null;
export const latestOf = (r: Requirement) => r.versions.reduce((a, b) => (b.n > a.n ? b : a));
export function statusOf(r: Requirement, today: DayKey): RequirementStatus {
  if (r.archivedOn && r.archivedOn <= today) return "archived";
  return published(r).some((v) => v.effective! <= today) ? "published" : "draft";
}
export function versionStateOf(r: Requirement, v: Version, today: DayKey): VersionState {
  if (v.publishedOn === null) return "draft";
  if (v.effective! > today) return "scheduled";
  return liveVersionOn(r, today)?.n === v.n ? "current" : "superseded";
}
/** The rules in force (the live version's, else the newest version's). */
export const rulesOf = (r: Requirement, today: DayKey) => (liveVersionOn(r, today) ?? latestOf(r)).rules;
/** The list's Version cell: the live version, else the newest (a draft's "v1"). */
export const versionWordOf = (r: Requirement, today: DayKey) => `v${(liveVersionOn(r, today) ?? latestOf(r)).n}`;

// ── Who holds what ───────────────────────────────────────────────────────────

/** A person a requirement can reach: Payroll's staff and Members' new members. */
export type Person = {
  id: string;
  name: string;
  kind: "staff" | "candidate";
  country: string;
  employeeType: EmployeeType;
  /** The day they joined (staff) or were invited (new members, and staff hired from them). */
  since: DayKey;
  /** Staff who left (their signed copies stay on record). */
  left?: DayKey | null;
  trial: boolean;
  ticks: { ip: boolean; dpa: boolean; sla: boolean };
  /** A new member's papers by Review Verification step; the day they sent them (kept once they're hired). */
  steps?: Partial<Record<Step, PaperState>>;
  sentOn?: DayKey | null;
};

const fitsCountry = (c: Countries, country: string) => c === "global" || c.includes(country);
const fitsType = (t: TypeRule, type: EmployeeType) => t === "All" || t === type;
const specificity = (r: Rules) => (r.countries === "global" ? 0 : 2) + (r.employeeType === "All" ? 0 : 1);
function ticked(family: string, p: Person) {
  if (family === "ip") return p.ticks.ip;
  if (family === "dpa") return p.ticks.dpa;
  if (family === "sla") return p.ticks.sla;
  return true;
}

/** The requirement of a family that reached a person on a day (the most specific live rule that fits). */
export function ruleFor(family: string, p: Person, reqs: readonly Requirement[], day: DayKey): Requirement | null {
  if (!ticked(family, p)) return null;
  let best: { r: Requirement; s: number } | null = null;
  for (const r of reqs) {
    if (r.family !== family || (r.archivedOn && r.archivedOn <= day)) continue;
    if (r.trialOnly && !p.trial) continue;
    const v = liveVersionOn(r, day);
    if (!v || !fitsCountry(v.rules.countries, p.country) || !fitsType(v.rules.employeeType, p.employeeType)) continue;
    const s = specificity(v.rules);
    if (!best || s > best.s) best = { r, s };
  }
  return best?.r ?? null;
}

export type HoldState = "signed" | "pending" | "rejected";
export const HOLD_WORD: Record<HoldState, string> = { signed: "Signed", pending: "Pending", rejected: "Rejected" };
export type Holding = {
  person: Person;
  version: number;
  state: HoldState;
  signedOn: DayKey | null;
  /** Moved to this version by a "For everyone" publish (signed an older one). */
  movedFrom: number | null;
};

function stateOfPaper(s: PaperState | undefined, readOnly: boolean): HoldState {
  if (s === "approved") return "signed";
  if (s === "rejected") return "rejected";
  if (s === "submitted" && readOnly) return "signed";
  return "pending";
}

/** Everyone who holds a requirement (or is asked for it now), with the version they hold. */
export function holdingsOf(r: Requirement, people: readonly Person[], reqs: readonly Requirement[], today: DayKey): Holding[] {
  const out: Holding[] = [];
  for (const p of people) {
    if (ruleFor(r.family, p, reqs, p.since)?.id !== r.id) continue;
    const at = liveVersionOn(r, p.since);
    if (!at) continue;
    let state: HoldState = "signed";
    let signedOn: DayKey | null;
    if (p.kind === "candidate") {
      const step = STEP_OF_FAMILY[r.family] ?? "agreement";
      state = stateOfPaper(p.steps?.[step], step === "offer" || step === "kyc");
      signedOn = state === "signed" ? (p.sentOn ?? p.since) : null;
    } else {
      // Staff signed while onboarding: a few days before their first day, never before the version was live.
      const d = p.sentOn ?? addDays(p.since, -1 - Math.floor(unit(`signed:${r.id}:${p.id}`) * 6));
      const from = d < at.effective! ? at.effective! : d;
      signedOn = from > today ? today : from;
    }
    // A later version published "For everyone" moves those who signed an older one onto it.
    let version = at.n;
    let movedFrom: number | null = null;
    if (state === "signed") {
      for (const v of published(r)) {
        if (v.n > version && v.audience === "everyone" && v.effective! <= today) {
          movedFrom = movedFrom ?? at.n;
          version = v.n;
        }
      }
    }
    out.push({ person: p, version, state, signedOn, movedFrom });
  }
  return out;
}

export type Usage = {
  /** Signed copies held by people still here, any version (the list's In Use). */
  signed: number;
  /** Every signed copy on record, people who left included (what Delete would destroy). */
  copies: number;
  onCurrent: number;
  onOlder: number;
  awaiting: number;
  rejected: number;
  /** Signed copies by people who have left (in `copies`, not in `signed`). */
  copiesLeft: number;
  /** How many versions hold a signed copy ("248 signed copies across 3 versions"). */
  versionsSigned: number;
  /** Signed copies per version number: the version each person SIGNED (a copy stays locked to it, even after a
   *  "For everyone" publish moves the person onto a newer version). */
  byVersion: Record<number, number>;
};
export function usageOf(r: Requirement, holdings: readonly Holding[], today: DayKey): Usage {
  const current = liveVersionOn(r, today)?.n ?? -1;
  const byVersion: Record<number, number> = {};
  const copiesBy = new Set<number>();
  let signed = 0;
  let copies = 0;
  let awaiting = 0;
  let rejected = 0;
  for (const h of holdings) {
    const here = !h.person.left || h.person.left >= today;
    if (h.state === "signed") {
      const signedOn = h.movedFrom ?? h.version;
      copies += 1;
      copiesBy.add(signedOn);
      if (!here) continue;
      signed += 1;
      byVersion[signedOn] = (byVersion[signedOn] ?? 0) + 1;
    } else if (!here) continue;
    else if (h.state === "pending") awaiting += 1;
    else rejected += 1;
  }
  const onCurrent = byVersion[current] ?? 0;
  return { signed, copies, copiesLeft: copies - signed, onCurrent, onOlder: signed - onCurrent, awaiting, rejected, versionsSigned: copiesBy.size, byVersion };
}

/** Delete only what nobody holds; anything signed or asked for is archived instead. */
export const canDelete = (u: Usage) => u.copies + u.awaiting + u.rejected === 0;

// ── Step 1 rules ─────────────────────────────────────────────────────────────

const base = (name: string) =>
  name
    .replace(/\s+[—–-]\s+.*$/, "")
    .replace(/\s*\(.*\)\s*$/, "")
    .trim()
    .toLowerCase();
/** The family a new requirement joins: one whose name shares its base ("Trial Agreement — 1 Week" →
 *  "Trial Agreement"), else a family of its own. */
export function familyOfName(name: string, reqs: readonly Requirement[], category: Category): string {
  const b = base(name);
  const same = reqs.find((r) => base(r.name) === b || base(FAMILY_WORD[r.family] ?? "") === b);
  if (same && same.category === category) return same.family;
  return `own:${b.replace(/[^a-z0-9]+/g, "-")}`;
}

export type RulesForm = { name: string; category: Category | null; countries: Countries | null; employeeType: TypeRule | null };
export type RulesProblems = Partial<Record<"name" | "category" | "countries" | "employeeType", string>>;
export function rulesProblemsOf(f: RulesForm, reqs: readonly Requirement[], selfId?: string): RulesProblems {
  const p: RulesProblems = {};
  const name = f.name.trim();
  if (!name) p.name = "Write the requirement's name.";
  else if (name.length > 80) p.name = "Keep the name to 80 characters.";
  else if (reqs.some((r) => r.id !== selfId && !r.archivedOn && r.name.trim().toLowerCase() === name.toLowerCase())) p.name = "A requirement with this name already exists.";
  if (!f.category) p.category = "Pick what the member does with it.";
  if (!f.countries || (f.countries !== "global" && f.countries.length === 0)) p.countries = "Pick the countries, or Global.";
  if (!f.employeeType) p.employeeType = "Pick the employee type.";
  return p;
}

/** The amber "Overrides an existing rule" notice (Figma frame 12), or a clash with a rule that covers the
 *  very same people. */
export function overrideOf(f: RulesForm, reqs: readonly Requirement[], today: DayKey, selfId?: string): { kind: "overrides" | "same"; title: string; text: string } | null {
  if (!f.name.trim() || !f.category || !f.countries || !f.employeeType) return null;
  const family = familyOfName(f.name, reqs, f.category);
  const mine: Rules = { countries: f.countries, employeeType: f.employeeType };
  for (const r of reqs) {
    if (r.id === selfId || r.family !== family || statusOf(r, today) !== "published") continue;
    const v = liveVersionOn(r, today)!;
    const theirs = v.rules;
    const shared = mine.countries === "global" ? (theirs.countries === "global" ? RULE_COUNTRIES : theirs.countries) : theirs.countries === "global" ? mine.countries : mine.countries.filter((c) => (theirs.countries as string[]).includes(c));
    const typesMeet = mine.employeeType === "All" || theirs.employeeType === "All" || mine.employeeType === theirs.employeeType;
    if (!shared.length || !typesMeet) continue;
    const sameScope = JSON.stringify(theirs.countries) === JSON.stringify(mine.countries) && theirs.employeeType === mine.employeeType;
    if (sameScope)
      return { kind: "same", title: "This rule already exists", text: `“${r.name}” (v${v.n}) covers the same countries and employee type. Edit it instead, or change the countries.` };
    if (specificity(mine) > specificity(theirs)) {
      const where = theirs.countries === "global" ? `A Global “${r.name}”` : `“${r.name}”`;
      return { kind: "overrides", title: "Overrides an existing rule", text: `${where} (v${v.n}) already exists. For ${countriesAndOf(shared as string[])} this new rule will be used instead.` };
    }
  }
  return null;
}

// ── Step 2 checks ────────────────────────────────────────────────────────────

/** Section ids with no text (Figma frame 18a), and the banner's words. */
export function emptySectionsOf(c: AgreementContent): string[] {
  return c.sections.filter((s) => !s.body.trim()).map((s) => s.id);
}
export const emptySectionsWords = (n: number) => `${n} ${n === 1 ? "section has" : "sections have"} no text yet. Add text or remove ${n === 1 ? "it" : "them"} before continuing.`;
export function contentProblemsOf(c: Content): string | null {
  if (c.kind === "document") {
    if (!c.formats.length) return "Pick at least one file format.";
    if (!c.lines.some((l) => l.trim())) return "Write at least one line for the member.";
    return null;
  }
  if (!c.title.trim()) return "Write the agreement's title.";
  if (!c.sections.length) return "Add at least one section.";
  if (c.sections.some((s) => !s.title.trim())) return "Every section needs a name.";
  const empty = emptySectionsOf(c).length;
  return empty ? emptySectionsWords(empty) : null;
}

// ── Compare ──────────────────────────────────────────────────────────────────

export type DiffRow = { left: string | null; right: string | null; kind: "same" | "changed" | "removed" | "added" };
/** A version's text as lines (title, then each section's name and paragraphs). Headings carry no number, so a
 *  section added in the middle doesn't make every later heading look changed. */
export function linesOf(c: Content): string[] {
  if (c.kind === "document")
    return [
      `Accepted file formats: ${c.formats.join(", ")}`,
      `Maximum file size: ${c.maxSize}`,
      `Files required: ${c.files}`,
      `Must stay valid for at least: ${c.validity}`,
      `Review SLA: ${c.sla}`,
      ...c.lines.filter((l) => l.trim()),
    ];
  const out = [c.title];
  c.sections.forEach((s) => {
    out.push(s.title.toUpperCase());
    for (const para of s.body.split(/\n\s*\n/)) if (para.trim()) out.push(para.trim());
  });
  return out;
}
/** Two versions side by side: equal lines line up, a changed paragraph shows removed beside added. */
export function diffOf(a: Content, b: Content): { rows: DiffRow[]; additions: number; removals: number } {
  const x = linesOf(a);
  const y = linesOf(b);
  const L: number[][] = Array.from({ length: x.length + 1 }, () => new Array(y.length + 1).fill(0));
  for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const rows: DiffRow[] = [];
  let i = 0;
  let j = 0;
  const gone: string[] = [];
  const come: string[] = [];
  const flush = () => {
    while (gone.length || come.length) {
      const l = gone.shift() ?? null;
      const r = come.shift() ?? null;
      rows.push({ left: l, right: r, kind: l !== null && r !== null ? "changed" : l !== null ? "removed" : "added" });
    }
  };
  while (i < x.length || j < y.length) {
    if (i < x.length && j < y.length && x[i] === y[j]) {
      flush();
      rows.push({ left: x[i], right: y[j], kind: "same" });
      i++;
      j++;
    } else if (j < y.length && (i >= x.length || L[i][j + 1] >= L[i + 1][j])) come.push(y[j++]);
    else gone.push(x[i++]);
  }
  flush();
  const additions = rows.filter((r) => r.kind === "added" || r.kind === "changed").length;
  const removals = rows.filter((r) => r.kind === "removed" || r.kind === "changed").length;
  return { rows, additions, removals };
}

// ── The admin's record ───────────────────────────────────────────────────────

export const AGREEMENTS_KEY = "ideeza:admin:agreements";
export type AgreementsStore = {
  /** Requirements made here, and samples as edited here (by id). */
  made: Requirement[];
  edits: Record<string, Requirement>;
  deleted: string[];
  /** Reminders sent to a member about a requirement ("REQ:person" → when). */
  reminders: Record<string, number>;
  seq: number;
};
export const EMPTY_AGREEMENTS: AgreementsStore = { made: [], edits: {}, deleted: [], reminders: {}, seq: 0 };
export function agreementsStoreOf(raw: unknown): AgreementsStore {
  const o = (raw && typeof raw === "object" ? raw : {}) as Partial<AgreementsStore>;
  return {
    made: Array.isArray(o.made) ? o.made : [],
    edits: o.edits && typeof o.edits === "object" ? o.edits : {},
    deleted: Array.isArray(o.deleted) ? o.deleted : [],
    reminders: o.reminders && typeof o.reminders === "object" ? o.reminders : {},
    seq: typeof o.seq === "number" ? o.seq : 0,
  };
}
export function requirementsIn(s: AgreementsStore, samples: readonly Requirement[]): Requirement[] {
  const gone = new Set(s.deleted);
  return [...samples, ...s.made].filter((r) => !gone.has(r.id)).map((r) => s.edits[r.id] ?? r);
}
export const nextRequirementId = (s: AgreementsStore) => `REQ-${String(SAMPLE_COUNT + s.seq + 1).padStart(3, "0")}`;
export const withRequirement = (s: AgreementsStore, r: Requirement): AgreementsStore => ({ ...s, made: [...s.made, r], seq: s.seq + 1 });
export const withEdit = (s: AgreementsStore, r: Requirement): AgreementsStore =>
  s.made.some((m) => m.id === r.id) ? { ...s, made: s.made.map((m) => (m.id === r.id ? r : m)) } : { ...s, edits: { ...s.edits, [r.id]: r } };
export const withoutRequirement = (s: AgreementsStore, id: string): AgreementsStore => ({ ...s, deleted: [...s.deleted, id] });
export const withReminder = (s: AgreementsStore, req: string, person: string, at: number): AgreementsStore => ({ ...s, reminders: { ...s.reminders, [`${req}:${person}`]: at } });

/** A draft of the next version, from the live one (or the version to restore). */
export function withDraft(r: Requirement, from: Version, by: string, today: DayKey, summary = ""): Requirement {
  const n = latestOf(r).n + 1;
  const copy: Version = { ...structuredCopy(from), n, publishedOn: null, effective: null, audience: "new", by, summary, editedOn: today };
  return { ...r, versions: [...r.versions.filter((v) => v.publishedOn !== null), copy] };
}
export const withDraftSaved = (r: Requirement, v: Version): Requirement => ({ ...r, versions: [...r.versions.filter((x) => x.publishedOn !== null), v] });
export const withoutDraft = (r: Requirement): Requirement => ({ ...r, versions: r.versions.filter((v) => v.publishedOn !== null) });
export function withPublished(r: Requirement, audience: Audience, effective: DayKey, today: DayKey, by: string): Requirement {
  return { ...r, versions: r.versions.map((v) => (v.publishedOn === null ? { ...v, publishedOn: today, effective, audience, by, editedOn: today } : v)) };
}
export const withArchived = (r: Requirement, today: DayKey): Requirement => ({ ...r, archivedOn: today });
export const withUnarchived = (r: Requirement): Requirement => ({ ...r, archivedOn: null });
export function duplicateOf(r: Requirement, id: string, today: DayKey, by: string, names: readonly string[]): Requirement {
  const from = latestOf(r);
  let name = `${r.name} (copy)`;
  for (let k = 2; names.includes(name); k++) name = `${r.name} (copy ${k})`;
  return {
    id,
    name,
    family: r.family,
    category: r.category,
    trialOnly: r.trialOnly,
    archivedOn: null,
    createdOn: today,
    versions: [{ ...structuredCopy(from), n: 1, publishedOn: null, effective: null, audience: "new", by, summary: `Copied from ${r.name} v${from.n}`, editedOn: today }],
  };
}
function structuredCopy(v: Version): Version {
  return JSON.parse(JSON.stringify(v)) as Version;
}

/** Effective from (the publish modal): today, tomorrow, a week on, the 1st of next month. */
export function effectiveChoicesOf(today: DayKey): { label: string; day: DayKey }[] {
  const [y, m] = today.split("-").map(Number);
  const first = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
  return [
    { label: "Immediately", day: today },
    { label: "Tomorrow", day: addDays(today, 1) },
    { label: "In a week", day: addDays(today, 7) },
    { label: "1st of next month", day: first },
  ];
}

// ── Samples ──────────────────────────────────────────────────────────────────

const S = (id: string, title: string, body: string, signature?: true): Section => (signature ? { id, title, body, signature } : { id, title, body });
const SIGN = (who: string) =>
  S("sign", "Execution & Signature", `Signed by {{employee.full_name}} (${who}) on the day of signing.\n\nFor {{company.legal_name}}: ____________________`, true);

const NDA_V1: AgreementContent = {
  kind: "agreement",
  title: "NON-DISCLOSURE AGREEMENT",
  sections: [
    S("intro", "Introduction", "This Agreement is made between {{company.legal_name}} (the “Company”) and {{employee.full_name}}, {{employee.designation}}."),
    S("conf", "Confidentiality", "The Member keeps every product design, schematic, PCB layout, firmware and customer detail they see at the Company confidential, during their work and after it ends."),
    S("use", "Use of information", "Confidential information is used only to do the Member's work for the Company and is never shared with anyone outside it."),
    SIGN("the Member"),
  ],
};
const NDA_V2: AgreementContent = {
  ...NDA_V1,
  sections: [
    NDA_V1.sections[0],
    NDA_V1.sections[1],
    NDA_V1.sections[2],
    S("return", "Return of materials", "When their work ends, the Member returns or deletes every file, sample and device that holds confidential information."),
    SIGN("the Member"),
  ],
};
const NDA_V3: AgreementContent = {
  ...NDA_V2,
  sections: [
    NDA_V2.sections[0],
    S(
      "conf",
      "Confidentiality",
      "The Member keeps every product design, schematic, PCB layout, firmware, AI prompt and customer detail they see at the Company confidential, during their work and for three years after it ends.",
    ),
    NDA_V2.sections[2],
    NDA_V2.sections[3],
    SIGN("the Member"),
  ],
};

const TRIAL_GLOBAL: AgreementContent = {
  kind: "agreement",
  title: "TRIAL AGREEMENT",
  sections: [
    S("intro", "Introduction", "This Agreement is made on {{trial.start_date}} between {{company.legal_name}} and {{employee.full_name}}."),
    S("purpose", "Purpose", "The trial period lets both sides see whether the {{employee.designation}} role is the right fit before the appointment is confirmed."),
    S("term", "Term of Agreement", "Start Date: {{trial.start_date}}\nEnd Date: {{trial.end_date}}"),
    SIGN("the Candidate"),
  ],
};
const W1 = (intro: string, purpose: string, term: string, pay: string, end?: string): AgreementContent => ({
  kind: "agreement",
  title: "ONE-WEEK TRIAL AGREEMENT",
  sections: [
    S("intro", "Introduction", intro),
    S("purpose", "Purpose", purpose),
    S("term", "Term of Agreement", term),
    S("pay", "Compensation", pay),
    ...(end ? [S("end", "Termination", end)] : []),
    SIGN("the Candidate"),
  ],
});
// The Figma's own versions of the one-week trial (frames 21 and 23), v4 the draft in progress.
const WEEK_V1 = W1(
  "This Agreement is made between {{company.legal_name}} and {{employee.full_name}}.",
  "The purpose of this 1-week trial period is to evaluate the Candidate’s suitability for the role.",
  "Start Date: ____________     End Date: ____________",
  "The Candidate will not be paid for the trial period.",
);
const WEEK_V2 = W1(
  "This Agreement is made on {{trial.start_date}} between {{company.legal_name}} and {{employee.full_name}}.",
  "The purpose of this 1-week trial period is to evaluate the Candidate’s suitability for the role.",
  "Start Date: ____________     End Date: ____________",
  "The Candidate will be compensated for the trial period.",
);
const WEEK_V3 = W1(
  "This Agreement is made on {{trial.start_date}} between {{company.legal_name}} and {{employee.full_name}} for the freelance position of {{employee.designation}}.",
  "The purpose of this 1-week trial period is to evaluate the Candidate’s suitability for the {{employee.designation}} freelance role, and allows both parties to assess compatibility for a longer-term working relationship.",
  "Start Date: {{trial.start_date}}\nEnd Date: {{trial.end_date}}",
  "The Candidate will be compensated {{salary.amount}} {{salary.currency}} for the trial period, payable via {{payment.method}}.",
  "Either party may end this trial with 24 hours’ written notice. Work completed up to the termination date remains payable.",
);
const WEEK_V4 = W1(
  WEEK_V3.sections[0].body,
  WEEK_V3.sections[1].body,
  WEEK_V3.sections[2].body,
  "The Candidate will be compensated {{salary.amount}} {{salary.currency}} for the trial period, payable via {{payment.method}} within 7 days of its end.",
  WEEK_V3.sections[4].body,
);

const simple = (title: string, parts: [string, string][], who = "the Member"): AgreementContent => ({
  kind: "agreement",
  title,
  sections: [...parts.map(([t, b], i) => S(`s${i + 1}`, t, b)), SIGN(who)],
});
const OFFER = simple("OFFER LETTER", [
  ["Offer", "{{company.legal_name}} is pleased to offer {{employee.full_name}} the position of {{employee.designation}}."],
  ["Compensation", "Your monthly salary is {{salary.amount}} {{salary.currency}}, paid through {{payment.method}} at the end of each month."],
  ["Acceptance", "Accept this offer to continue onboarding; the offer stands until your joining date."],
]);
const EMPLOYMENT = simple("EMPLOYMENT CONTRACT", [
  ["Appointment", "{{company.legal_name}} employs {{employee.full_name}} as {{employee.designation}}, Full Time, in {{employee.country}}."],
  ["Hours", "Working hours are eight a day, five days a week; time is tracked in the IDEEZA desktop app."],
  ["Salary", "The salary is {{salary.amount}} {{salary.currency}} a month, paid through {{payment.method}}."],
  ["Notice", "Either side may end this contract with 30 days’ written notice."],
]);
const EMPLOYMENT_EU = simple("EMPLOYMENT CONTRACT (EU)", [
  ...EMPLOYMENT.sections.slice(0, 4).map((s) => [s.title, s.body] as [string, string]),
  ["Personal data", "Personal data is handled under the General Data Protection Regulation; see the Data Processing Agreement."],
]);
const CONTRACTOR = simple("CONTRACTOR AGREEMENT", [
  ["Services", "{{employee.full_name}} provides services to {{company.legal_name}} as an independent contractor, not as an employee."],
  ["Fees", "Fees are {{salary.amount}} {{salary.currency}} a month, invoiced and paid through {{payment.method}}."],
  ["Independent relationship", "The Contractor sets their own hours and tools, and pays their own taxes."],
]);
const IP = simple("IP ASSIGNMENT", [
  ["Assignment", "Every design, schematic, PCB, firmware and 3D model {{employee.full_name}} makes for {{company.legal_name}} belongs to the Company."],
  ["Moral rights", "The Member waives any moral rights in that work to the extent the law allows."],
]);
const IP_ADDENDUM = simple("IP ASSIGNMENT ADDENDUM", [["AI-made work", "Designs made with IDEEZA AI during the Member's work belong to the Company like any other work."]]);
const DPA = simple("DATA PROCESSING AGREEMENT", [
  ["Scope", "{{employee.full_name}} may see creators' personal data while supporting them; it is processed only to do that work."],
  ["Safeguards", "Personal data never leaves IDEEZA's systems and is deleted when the work that needed it ends."],
]);
const SLA_TEXT = simple("SERVICE LEVEL AGREEMENT", [
  ["Response times", "Support tickets get a first answer within 24 hours on working days."],
  ["Escalation", "Anything that blocks a creator's build goes to the team lead the same day."],
]);
const NDA_DE = simple("NON-DISCLOSURE AGREEMENT (GDPR)", [
  ["Confidentiality", NDA_V3.sections[1].body],
  ["Personal data", "Personal data in confidential information is processed under the GDPR, Articles 28 and 32."],
]);
const TRIAL_PL = simple("TRIAL AGREEMENT — POLAND", [
  ["Term", "Start Date: {{trial.start_date}}\nEnd Date: {{trial.end_date}}"],
  ["Polish labour code", "The trial follows Article 25 of the Polish Labour Code."],
]);

const doc = (formats: FileFormat[], maxSize: string, files: string, validity: string, sla: string, lines: string[]): DocumentContent => ({ kind: "document", formats, maxSize, files, validity, sla, lines });
const GOV_ID = doc(["PDF", "JPG", "PNG"], "5 MB", "2 — front and back", "3 months from upload", "24–72 hours", [
  "Photo or scan of a government-issued ID",
  "All four corners visible, nothing cropped",
  "Text must be readable — no glare or blur",
  "Must not be expired",
  "Front and back both required",
]);
const KYC = doc(["JPG", "PNG"], "5 MB", "2 — front and back", "No minimum", "24 hours", ["A photo of your ID and a selfie, checked by the identity check", "Your face must be clearly visible"]);
const UTILITY = doc(["PDF", "JPG", "PNG"], "5 MB", "1 — one file", "3 months from upload", "24–72 hours", ["A utility bill in your name", "Dated within the last 3 months", "Your address must be readable"]);
const PROOF_EU = doc(["PDF", "JPG", "PNG"], "5 MB", "1 — one file", "3 months from upload", "24–72 hours", ["A bank statement or utility bill in your name", "Dated within the last 3 months"]);
const PHOTO = doc(["JPG", "PNG"], "2 MB", "1 — one file", "No minimum", "24 hours", ["A recent photo of your face on a plain background", "No hat or sunglasses"]);
const PAYMENT = doc(["PDF", "JPG", "PNG"], "5 MB", "1 — one file", "No minimum", "24–72 hours", ["A bank statement page, a PayPal or a Payoneer screen showing your account name and number"]);
const PAYMENT_BANK = doc(["PDF"], "5 MB", "1 — one file", "No minimum", "24–72 hours", ["A bank statement page showing the account name and number"]);
const W9 = doc(["PDF"], "5 MB", "1 — one file", "No minimum", "3–5 days", ["Form W-9, signed and dated", "Your Taxpayer Identification Number must be readable"]);
const TIN = doc(["PDF", "JPG", "PNG"], "5 MB", "1 — one file", "No minimum", "24–72 hours", ["Your e-TIN certificate from the National Board of Revenue"]);
const RTW = doc(["PDF", "JPG", "PNG"], "5 MB", "1 — one file", "No minimum", "24–72 hours", ["A share code from the UK government's right to work service, or a passport"]);
const NID = doc(["JPG", "PNG"], "5 MB", "2 — front and back", "No minimum", "24 hours", ["Both sides of your Bangladesh National ID card"]);

const G: Rules = { countries: "global", employeeType: "All" };
type V = [n: number, rules: Rules, content: Content, publishedOn: DayKey | null, by: string, summary: string, audience?: Audience];
function req(id: string, name: string, family: Family, category: Category, versions: V[], extra: { trialOnly?: boolean; archivedOn?: DayKey } = {}): Requirement {
  const vs: Version[] = versions.map(([n, rules, content, publishedOn, by, summary, audience]) => ({
    n,
    rules,
    content,
    publishedOn,
    effective: publishedOn,
    audience: audience ?? "new",
    by,
    summary,
    editedOn: publishedOn ?? "2026-12-08",
  }));
  return { id, name, family, category, trialOnly: !!extra.trialOnly, versions: vs, archivedOn: extra.archivedOn ?? null, createdOn: vs[0].publishedOn ?? vs[0].editedOn };
}

// Authors: the Super Admin or an Admin on Payroll (EMP ids of department heads).
const SA = "super-admin";
const HR = "EMP-0003";
const LEGAL = "EMP-0007";
/** The requirements IDEEZA onboards with (25): every name the Figma draws, sorted into families, plus the Add
 *  New Member dialog's IP Assignment, Data Processing Agreement and Service Level Agreement. Version days run
 *  from before launch (everyone on Payroll signed v1 while onboarding) to this month. */
export const SAMPLE_REQUIREMENTS: readonly Requirement[] = [
  req("REQ-001", "Identity Verification (KYC)", "kyc", "document", [[1, G, KYC, "2024-12-02", SA, "Initial identity check"]]),
  req("REQ-002", "Non-Disclosure Agreement", "nda", "agreement", [
    [1, G, NDA_V1, "2024-12-02", SA, "Initial NDA"],
    [2, G, NDA_V2, "2025-08-04", LEGAL, "Added return of materials"],
    [3, G, NDA_V3, "2026-03-09", LEGAL, "Three years after leaving"],
  ]),
  req("REQ-003", "Trial Agreement — 1 Week", "trial", "agreement", [
    [1, { countries: ["Bangladesh", "India", "United States"], employeeType: "Contract" }, WEEK_V1, "2025-06-02", SA, "Initial trial terms"],
    [2, { countries: ["Bangladesh", "India", "United States"], employeeType: "Contract" }, WEEK_V2, "2025-11-04", HR, "Trial is paid"],
    [3, { countries: ["Bangladesh", "India", "United States"], employeeType: "Contract" }, WEEK_V3, "2026-01-12", HR, "Added termination, filled dates"],
    [4, { countries: ["Bangladesh", "India", "United States"], employeeType: "Contract" }, WEEK_V4, null, HR, "Payment within 7 days"],
  ], { trialOnly: true }),
  req("REQ-004", "Employment Contract", "contract", "agreement", [
    [1, { countries: ["Bangladesh", "India", "Vietnam"], employeeType: "Full Time" }, EMPLOYMENT, "2024-12-02", SA, "Initial contract"],
  ]),
  req("REQ-005", "Offer Letter", "offer", "agreement", [
    [1, G, OFFER, "2024-12-02", SA, "Initial offer letter"],
    [2, G, OFFER, "2025-04-07", HR, "Payment method named"],
  ]),
  req("REQ-006", "Government Issued ID", "id", "document", [
    [1, G, GOV_ID, "2024-12-02", SA, "Initial ID rules"],
    [2, G, GOV_ID, "2025-10-13", HR, "Front and back both required"],
  ]),
  req("REQ-007", "Utility Bill", "utility", "document", [[1, G, UTILITY, "2024-12-02", SA, "Initial address proof"]]),
  req("REQ-008", "Passport-style Photo", "photo", "document", [[1, G, PHOTO, "2024-12-02", SA, "Initial photo rules"]]),
  req("REQ-009", "Payment Details", "payment", "document", [
    [1, G, PAYMENT, "2024-12-02", SA, "Initial payment proof"],
    [2, G, PAYMENT, "2025-05-19", HR, "PayPal and Payoneer accepted"],
  ]),
  req("REQ-010", "W-9 Tax Form", "tax", "document", [[1, { countries: ["United States"], employeeType: "Contract" }, W9, null, LEGAL, "Initial W-9 rules"]]),
  req("REQ-011", "Trial Agreement", "trial", "agreement", [
    [1, G, TRIAL_GLOBAL, "2024-12-02", SA, "Initial trial terms"],
    [2, G, TRIAL_GLOBAL, "2025-07-14", HR, "Dates from Add New Member", "everyone"],
  ], { trialOnly: true }),
  req("REQ-012", "IP Assignment", "ip", "agreement", [
    [1, G, IP, "2024-12-02", SA, "Initial IP assignment"],
    [2, G, IP, "2025-09-01", LEGAL, "3D models named"],
  ]),
  req("REQ-013", "IP Assignment Addendum", "ip", "agreement", [[1, G, IP_ADDENDUM, null, LEGAL, "AI-made work"]]),
  req("REQ-014", "Data Processing Agreement", "dpa", "agreement", [[1, G, DPA, "2024-12-02", SA, "Initial DPA"]]),
  req("REQ-015", "Service Level Agreement", "sla", "agreement", [[1, G, SLA_TEXT, "2025-02-03", SA, "Initial support times"]]),
  req("REQ-016", "NDA — Germany (GDPR)", "nda", "agreement", [[1, { countries: ["Germany"], employeeType: "All" }, NDA_DE, "2025-10-06", LEGAL, "GDPR wording"]]),
  req("REQ-017", "NDA — Legacy 2023", "nda", "agreement", [[1, G, NDA_V1, "2023-11-01", SA, "First NDA"]], { archivedOn: "2024-12-02" }),
  req("REQ-018", "Trial Agreement — Poland", "trial", "agreement", [
    [1, { countries: ["Poland"], employeeType: "All" }, TRIAL_PL, "2025-09-15", HR, "Polish labour code"],
  ], { trialOnly: true }),
  req("REQ-019", "Employment Contract (EU)", "contract", "agreement", [
    [1, { countries: ["Germany", "Poland"], employeeType: "Full Time" }, EMPLOYMENT_EU, "2025-10-06", LEGAL, "EU contract"],
  ]),
  req("REQ-020", "Contractor Agreement", "contract", "agreement", [[1, { countries: "global", employeeType: "Contract" }, CONTRACTOR, "2025-03-03", LEGAL, "Initial contractor terms"]]),
  req("REQ-021", "National ID (NID)", "id", "document", [[1, { countries: ["Bangladesh"], employeeType: "All" }, NID, null, HR, "NID instead of other IDs"]]),
  req("REQ-022", "Proof of Address (EU)", "utility", "document", [[1, { countries: ["Germany", "Poland"], employeeType: "All" }, PROOF_EU, "2025-10-06", HR, "EU address proof"]]),
  req("REQ-023", "Payment Details — Bank", "payment", "document", [[1, { countries: ["Bangladesh"], employeeType: "All" }, PAYMENT_BANK, "2024-06-03", SA, "Bank only"]], {
    archivedOn: "2024-12-02",
  }),
  req("REQ-024", "TIN Certificate", "tax", "document", [[1, { countries: ["Bangladesh"], employeeType: "All" }, TIN, "2025-01-06", LEGAL, "e-TIN for Bangladesh"]]),
  req("REQ-025", "Right to Work Check", "right-to-work", "document", [[1, { countries: ["United Kingdom"], employeeType: "All" }, RTW, "2025-10-06", HR, "UK share code"]]),
];
const SAMPLE_COUNT = SAMPLE_REQUIREMENTS.length;

/** Staff as people a requirement reaches: Bangladesh, Full Time (unless edited on Members), no trial; IP
 *  Assignment ticked for all, the optional agreements for some (by role in the hash, as Add New Member's ticks). Someone hired on Members keeps
 *  their own trial, ticks and signing day. */
export function staffPersonOf(m: { id: string; name: string; joined: DayKey; left: DayKey | null }, edit?: { country?: string; employeeType?: EmployeeType; papers?: HiredPapers }): Person {
  const own = edit?.papers;
  return {
    id: m.id,
    name: m.name,
    kind: "staff",
    country: edit?.country ?? "Bangladesh",
    employeeType: edit?.employeeType ?? "Full Time",
    since: own?.invitedOn ?? m.joined,
    left: m.left,
    ...(own ? { sentOn: own.sentOn } : {}),
    trial: own?.trial ?? false,
    ticks: own ? { ip: own.ip, dpa: own.dpa, sla: own.sla } : { ip: true, dpa: unit(`dpa:${m.id}`) < 0.4, sla: unit(`sla:${m.id}`) < 0.15 },
  };
}

// ── The list's filters and a version's summary (added with the pages) ──────────

/** The list's toolbar: name search, the Country picker (Global and/or countries), Employee Type and Status. */
export type RequirementFilters = { q: string; countries: string[]; type: EmployeeType | null; status: RequirementStatus | null };
export const NO_REQUIREMENT_FILTERS: RequirementFilters = { q: "", countries: [], type: null, status: null };
export const isRequirementFiltered = (f: RequirementFilters) => !!f.q.trim() || f.countries.length > 0 || f.type !== null || f.status !== null;
/** A rule matches a Country pick when it is Global and "Global" is picked, or names a picked country; an
 *  Employee Type pick keeps the rules that reach that type (its own, and All). */
export function filterRequirements(reqs: readonly Requirement[], f: RequirementFilters, today: DayKey): Requirement[] {
  const q = f.q.trim().toLowerCase();
  return reqs.filter((r) => {
    if (q && !r.name.toLowerCase().includes(q)) return false;
    const rules = rulesOf(r, today);
    if (f.countries.length) {
      const hit = rules.countries === "global" ? f.countries.includes(GLOBAL_WORD) : rules.countries.some((c) => f.countries.includes(c));
      if (!hit) return false;
    }
    if (f.type && rules.employeeType !== "All" && rules.employeeType !== f.type) return false;
    if (f.status && statusOf(r, today) !== f.status) return false;
    return true;
  });
}

/** A new version's Change summary, worked out from what changed since the version it was made from
 *  ("Changed Compensation; added Termination"). */
export function changeSummaryOf(prev: Version | null, next: Pick<Version, "rules" | "content">): string {
  if (!prev) return "First publish";
  const parts: string[] = [];
  if (JSON.stringify(prev.rules.countries) !== JSON.stringify(next.rules.countries)) parts.push("changed countries");
  if (prev.rules.employeeType !== next.rules.employeeType) parts.push("changed employee type");
  const a = prev.content;
  const b = next.content;
  if (a.kind === "agreement" && b.kind === "agreement") {
    if (a.title.trim() !== b.title.trim()) parts.push("renamed the agreement");
    const before = new Map(a.sections.map((s) => [s.id, s]));
    const after = new Set(b.sections.map((s) => s.id));
    const changed = b.sections.filter((s) => before.has(s.id) && (before.get(s.id)!.body !== s.body || before.get(s.id)!.title !== s.title)).map((s) => s.title);
    const added = b.sections.filter((s) => !before.has(s.id)).map((s) => s.title);
    const removed = a.sections.filter((s) => !after.has(s.id)).map((s) => s.title);
    if (changed.length) parts.push(`changed ${changed.join(", ")}`);
    if (added.length) parts.push(`added ${added.join(", ")}`);
    if (removed.length) parts.push(`removed ${removed.join(", ")}`);
    if (!changed.length && !added.length && !removed.length && a.sections.map((s) => s.id).join() !== b.sections.map((s) => s.id).join()) parts.push("new section order");
  } else if (JSON.stringify(a) !== JSON.stringify(b)) parts.push("changed the upload rules");
  if (!parts.length) return "No changes to the text";
  const words = parts.join("; ");
  return words[0].toUpperCase() + words.slice(1);
}

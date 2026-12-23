// Super Admin › Career (Figma Super Admin V2 › "Career", 2054:72355): IDEEZA's own job posts.
//
// A job post holds every field of the Figma's long Add form (frames 2054:75107 / 2054:75353): Job Title,
// Job Type, Recruiter Department, Work Model, Skill Level, Compensation Range and Type, Deadline, Location,
// Country Restriction (optional), Job Description, Skills Requirement, Extra Benefits (optional) and
// Required Documents (optional). Edit is the same form.
//
// One name per thing, from Finance › Payroll:
// - Recruiter Department: Members Manage's departments (staff.ts DEPARTMENT_GROUPS: Admin's, the
//   technicians' PCB · Code · 3D Module, the employees').
// - A sample's Job Title is a Payroll designation, its Skill Level that designation's level (a head of a
//   department is Lead), its Compensation Range that designation's pay band on Payroll in US dollars a year
//   (Payroll's band is a month's CTC: × 12), Compensation Type Yearly, and Extra Benefits the allowances of
//   its Payroll salary group.
// - Job Type, Work Model, Skill Level and Compensation Type are one set of words for the form, the table and
//   the filters (the Figma's filter said "Full time / Part Time / Contractual" and "Mid " beside the form's
//   "Full-Time / Part-Time / Freelance" and "Mid Level").
// - Location: IDEEZA's offices or Remote, as Payroll's staff work (Dhaka Office, Chattogram Office, Remote).
//   Country Restriction (where a remote hire may live) only for Remote.
//
// Status: Active; Inactive once deactivated (the faded row); Closed once its Deadline has passed (still
// active: Edit moves the deadline). Samples (Prototype only) are posted on days counted back from today by a
// hash, so a load shows the same list all day. The record `ideeza:admin:career` holds only the admin's
// changes (posts added, edited, deactivated, deleted). Pure; relative imports only (node:test loads this).

import { addDays, dateOf, type DayKey } from "../blog/date-range";
import { normalizeDoc, isEmptyDoc } from "../blog/doc";
import type { BlogDoc, BlogNode } from "../blog/types";
import { COUNTRIES } from "../account/countries";
import { unit } from "./dashboard-data";
import { GROUPS, ROLES, type Level, type Role } from "./payroll";
import { DEPARTMENT_GROUPS, DEPARTMENT_OPTIONS } from "./staff";

// ── Words ────────────────────────────────────────────────────────────────────

export type JobType = "full-time" | "part-time" | "freelance";
export const JOB_TYPES: readonly JobType[] = ["full-time", "part-time", "freelance"];
export const JOB_TYPE_WORD: Record<JobType, string> = { "full-time": "Full-Time", "part-time": "Part-Time", freelance: "Freelance" };

export type WorkModel = "on-site" | "remote" | "hybrid";
export const WORK_MODELS: readonly WorkModel[] = ["on-site", "remote", "hybrid"];
export const WORK_MODEL_WORD: Record<WorkModel, string> = { "on-site": "On-Site", remote: "Remote", hybrid: "Hybrid" };

export type SkillLevel = "internship" | "junior" | "mid" | "senior" | "lead";
export const SKILL_LEVELS: readonly SkillLevel[] = ["internship", "junior", "mid", "senior", "lead"];
export const SKILL_LEVEL_WORD: Record<SkillLevel, string> = { internship: "Internship", junior: "Junior", mid: "Mid", senior: "Senior", lead: "Lead" };

export type CompType = "yearly" | "monthly" | "weekly" | "project";
export const COMP_TYPES: readonly CompType[] = ["yearly", "monthly", "weekly", "project"];
export const COMP_TYPE_WORD: Record<CompType, string> = { yearly: "Yearly", monthly: "Monthly", weekly: "Weekly", project: "Project Based" };

export const LOCATIONS = ["Dhaka Office", "Chattogram Office", "Remote"] as const;
export type JobLocation = (typeof LOCATIONS)[number];

export { DEPARTMENT_GROUPS, DEPARTMENT_OPTIONS };

const has = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === "string" && (list as readonly string[]).includes(v);

/** A country's English name ("BD" → "Bangladesh"). */
export const countryName = (code: string) => COUNTRIES.find((c) => c.code === code)?.name ?? code;

// ── A job post ───────────────────────────────────────────────────────────────

export type Job = {
  id: string;
  title: string;
  jobType: JobType;
  department: string;
  workModel: WorkModel;
  level: SkillLevel;
  /** As typed: "$7,200-$9,840". */
  range: string;
  compType: CompType;
  deadline: DayKey;
  location: JobLocation;
  /** Country codes a remote hire may live in; empty = anywhere. */
  countries: string[];
  description: BlogDoc;
  skills: string[];
  benefits: BlogDoc;
  documents: BlogDoc;
  postedOn: DayKey;
  /** The day it was last edited, or null. */
  updatedOn: DayKey | null;
  active: boolean;
};

export type JobStatus = "active" | "inactive" | "closed";
export const JOB_STATUS_WORD: Record<JobStatus, string> = { active: "Active", inactive: "Inactive", closed: "Closed" };
/** Inactive once deactivated (whatever its deadline); Closed once its deadline has passed. */
export const jobStatusOf = (j: Pick<Job, "active" | "deadline">, today: DayKey): JobStatus =>
  !j.active ? "inactive" : j.deadline < today ? "closed" : "active";

// ── Writing a doc ────────────────────────────────────────────────────────────

const text = (t: string): BlogNode => ({ type: "text", text: t });
/** A bold line over a list, as the Figma writes "Educational Qualification:" (a heading would read at the blog's size). */
const heading = (t: string): BlogNode => ({ type: "paragraph", content: [{ type: "text", text: `${t}:`, marks: [{ type: "bold" }] }] });
const bullets = (items: readonly string[]): BlogNode => ({
  type: "bulletList",
  content: items.map((i) => ({ type: "listItem", content: [{ type: "paragraph", content: [text(i)] }] })),
});
const doc = (...content: BlogNode[]): BlogDoc => ({ type: "doc", content });
export const EMPTY_DOC: BlogDoc = { type: "doc", content: [] };

// ── Samples ──────────────────────────────────────────────────────────────────

/** What a kind of work asks for: qualification, responsibilities, skills and the papers to send. */
type Brief = { qualification: string[]; duties: string[]; skills: string[]; documents: string[] };

const BRIEFS: Record<string, Brief> = {
  design: {
    qualification: [
      "A degree in design, human-computer interaction or a related field, or the same experience.",
      "A portfolio that shows how you got from a problem to a design.",
      "Fluent in Figma and in building with a design system.",
    ],
    duties: [
      "Design the screens creators use to turn an idea into a product: IDEEZA AI, the editors and the marketplace.",
      "Test designs with makers and change them from what you learn.",
      "Keep every screen on IDEEZA's design system.",
    ],
    skills: ["UI Design", "UX Design", "Figma", "Design systems"],
    documents: ["Your CV", "A link to your portfolio"],
  },
  frontend: {
    qualification: ["A degree in computer science or the same experience.", "Experience with React, Next.js and TypeScript."],
    duties: [
      "Build the creator panel and the Super Admin panel from their designs.",
      "Keep pages fast, accessible and right on a phone.",
      "Review code with the team and write tests for what you build.",
    ],
    skills: ["React", "Next.js", "TypeScript", "Accessibility"],
    documents: ["Your CV", "A link to your GitHub or code you wrote"],
  },
  backend: {
    qualification: ["A degree in computer science or the same experience.", "Experience building APIs and working with databases."],
    duties: [
      "Build the services behind builds, the marketplace, payments and payouts.",
      "Keep the data safe and the services up.",
      "Work with the frontend team on every API change.",
    ],
    skills: ["Node.js", "PostgreSQL", "API design"],
    documents: ["Your CV"],
  },
  engineering: {
    qualification: ["A degree in electrical or electronic engineering.", "Experience designing PCBs and choosing parts."],
    duties: [
      "Check the schematics and boards IDEEZA AI makes, and improve the rules it builds with.",
      "Work with manufacturers on what they can make.",
      "Help technicians with the hardest boards.",
    ],
    skills: ["PCB design", "Circuit design", "DFM"],
    documents: ["Your CV", "Certificates"],
  },
  pcb: {
    qualification: ["A diploma or degree in electronics.", "Experience with a PCB editor."],
    duties: ["Fix the schematics and PCBs creators send for review.", "Finish boards so they pass the design check.", "Log your work on each task."],
    skills: ["PCB layout", "Schematics", "Soldering"],
    documents: ["Your CV", "National ID or passport"],
  },
  code: {
    qualification: ["A diploma or degree in computer science or electronics.", "Experience writing firmware for microcontrollers."],
    duties: ["Fix and finish the firmware of creators' products.", "Test firmware on real boards.", "Log your work on each task."],
    skills: ["C/C++", "Arduino", "ESP32"],
    documents: ["Your CV", "National ID or passport"],
  },
  "3d": {
    qualification: ["A diploma or degree in mechanical or product design.", "Experience with a 3D CAD tool."],
    duties: ["Model and fix the enclosures of creators' products.", "Get models ready for 3D printing and manufacturing.", "Log your work on each task."],
    skills: ["3D modelling", "CAD", "3D printing"],
    documents: ["Your CV", "National ID or passport"],
  },
  research: {
    qualification: ["A degree in engineering, science or economics.", "Good at reading data and writing it up plainly."],
    duties: ["Study the products makers build and the parts market.", "Turn what you find into notes the product team can use."],
    skills: ["Research", "Data analysis", "Writing"],
    documents: ["Your CV", "A piece of research you wrote"],
  },
  office: {
    qualification: ["A degree in business, finance, law or a related field.", "Experience in the same work at a company."],
    duties: ["Keep IDEEZA's office work running in your area.", "Work with every department and keep records right."],
    skills: ["Microsoft Excel", "Communication"],
    documents: ["Your CV", "Certificates"],
  },
};

const BRIEF_OF_DEPARTMENT: Record<string, string> = {
  "UX Design": "design",
  "Frontend Development": "frontend",
  "Backend Development": "backend",
  Engineering: "engineering",
  PCB: "pcb",
  Code: "code",
  "3D Module": "3d",
  Research: "research",
};

const LEVEL_OF: Record<Level, SkillLevel> = { junior: "junior", mid: "mid", senior: "senior", head: "lead" };

/** "$7,200-$9,840": Payroll's band (a month's CTC) for a year. */
export const yearBandWords = (band: readonly [number, number]) => `$${(band[0] * 12).toLocaleString("en-US")}-$${(band[1] * 12).toLocaleString("en-US")}`;

/** A Payroll salary group's allowances, as a job's Extra Benefits. */
function benefitsOf(role: Role): BlogDoc {
  const group = GROUPS.find((g) => g.id === role.group);
  if (!group) return EMPTY_DOC;
  const lines = group.components
    .filter((c) => c.type === "earning")
    .map((c) => (c.value === "percent" ? `${c.name}: ${c.amount / 100}% of the basic salary` : `${c.name}: $${c.amount / 100} a month`));
  const pf = group.components.find((c) => c.name === "Provident Fund");
  if (pf) lines.push(`Provident Fund: IDEEZA keeps ${pf.amount / 100}% of the basic salary for you`);
  return doc(bullets(lines));
}

type SampleJob = {
  id: string;
  title: string;
  /** Members Manage's department (a technician's craft). */
  department: string;
  jobType: JobType;
  workModel: WorkModel;
  location: JobLocation;
  countries?: string[];
  /** Days before today it was posted. */
  ago: number;
  /** Days it stays open. */
  open: number;
  active?: false;
  /** No extra benefits or documents written. */
  short?: true;
};

const SAMPLE_JOBS: readonly SampleJob[] = [
  { id: "JOB-1001", title: "Product Designer", department: "UX Design", jobType: "full-time", workModel: "hybrid", location: "Dhaka Office", ago: 4, open: 30 },
  {
    id: "JOB-1002",
    title: "Frontend Developer",
    department: "Frontend Development",
    jobType: "part-time",
    workModel: "hybrid",
    location: "Dhaka Office",
    ago: 9,
    open: 30,
    active: false,
  },
  {
    id: "JOB-1003",
    title: "Sr. Frontend Developer",
    department: "Frontend Development",
    jobType: "full-time",
    workModel: "remote",
    location: "Remote",
    countries: ["BD", "IN", "LK", "NP"],
    ago: 12,
    open: 45,
  },
  {
    id: "JOB-1004",
    title: "Backend Developer",
    department: "Backend Development",
    jobType: "full-time",
    workModel: "on-site",
    location: "Dhaka Office",
    ago: 16,
    open: 30,
  },
  {
    id: "JOB-1005",
    title: "Jr. Backend Developer",
    department: "Backend Development",
    jobType: "freelance",
    workModel: "remote",
    location: "Remote",
    ago: 20,
    open: 30,
    short: true,
  },
  { id: "JOB-1006", title: "Technician", department: "PCB", jobType: "full-time", workModel: "on-site", location: "Dhaka Office", ago: 3, open: 21 },
  { id: "JOB-1007", title: "Technician", department: "Code", jobType: "full-time", workModel: "on-site", location: "Chattogram Office", ago: 6, open: 21 },
  {
    id: "JOB-1008",
    title: "Technician",
    department: "3D Module",
    jobType: "part-time",
    workModel: "remote",
    location: "Remote",
    countries: ["BD"],
    ago: 8,
    open: 21,
    short: true,
  },
  { id: "JOB-1009", title: "Super Technician", department: "PCB", jobType: "full-time", workModel: "hybrid", location: "Dhaka Office", ago: 25, open: 30 },
  {
    id: "JOB-1010",
    title: "Electrical Engineer",
    department: "Engineering",
    jobType: "full-time",
    workModel: "on-site",
    location: "Chattogram Office",
    ago: 30,
    open: 45,
  },
  {
    id: "JOB-1011",
    title: "Sr. Electrical Engineer",
    department: "Engineering",
    jobType: "full-time",
    workModel: "hybrid",
    location: "Dhaka Office",
    ago: 52,
    open: 30,
  },
  {
    id: "JOB-1012",
    title: "Research Analyst",
    department: "Research",
    jobType: "full-time",
    workModel: "remote",
    location: "Remote",
    ago: 40,
    open: 30,
    short: true,
  },
  {
    id: "JOB-1013",
    title: "Accountant",
    department: "Legal & Finance",
    jobType: "full-time",
    workModel: "on-site",
    location: "Dhaka Office",
    ago: 61,
    open: 30,
  },
  {
    id: "JOB-1014",
    title: "Supply Chain Analyst",
    department: "Operations",
    jobType: "full-time",
    workModel: "on-site",
    location: "Chattogram Office",
    ago: 75,
    open: 30,
    active: false,
  },
  { id: "JOB-1015", title: "HRM", department: "Administration", jobType: "full-time", workModel: "on-site", location: "Dhaka Office", ago: 34, open: 45 },
  { id: "JOB-1016", title: "Head of Design", department: "UX Design", jobType: "full-time", workModel: "on-site", location: "Dhaka Office", ago: 90, open: 45 },
];

const roleOf = (title: string, roles: readonly Role[] = ROLES) => roles.find((r) => r.name === title) ?? null;

function sampleJobOf(s: SampleJob, today: DayKey): Job {
  const role = roleOf(s.title) as Role;
  const brief = BRIEFS[BRIEF_OF_DEPARTMENT[s.department] ?? "office"];
  // A day or two either way, from the post's own hash, so the samples don't all line up.
  const ago = s.ago + Math.floor(unit(`career:${s.id}`) * 3);
  const postedOn = addDays(today, -ago);
  return {
    id: s.id,
    title: s.title,
    jobType: s.jobType,
    department: s.department,
    workModel: s.workModel,
    level: LEVEL_OF[role.level],
    range: yearBandWords(role.band),
    compType: "yearly",
    deadline: addDays(postedOn, s.open),
    location: s.location,
    countries: s.countries ?? [],
    description: doc(heading("Educational Qualification"), bullets(brief.qualification), heading("Responsibilities"), bullets(brief.duties)),
    skills: brief.skills,
    benefits: s.short ? EMPTY_DOC : benefitsOf(role),
    documents: s.short ? EMPTY_DOC : doc(bullets(brief.documents)),
    postedOn,
    updatedOn: null,
    active: s.active !== false,
  };
}

/** The sample posts as they stand today. */
export const sampleJobsOf = (today: DayKey): Job[] => SAMPLE_JOBS.map((s) => sampleJobOf(s, today));
export const SAMPLE_JOB_IDS: readonly string[] = SAMPLE_JOBS.map((s) => s.id);
/** A sample's designation on Payroll (the tests check the bands). */
export const sampleRoleOf = (id: string) => {
  const s = SAMPLE_JOBS.find((x) => x.id === id);
  return s ? roleOf(s.title) : null;
};

// ── The admin's record ───────────────────────────────────────────────────────

export const CAREER_KEY = "ideeza:admin:career";
export type CareerStore = { v: 1; added: Job[]; edits: Record<string, Job>; inactive: Record<string, boolean>; deleted: string[] };
export const EMPTY_CAREER: CareerStore = { v: 1, added: [], edits: {}, inactive: {}, deleted: [] };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isDay = (v: unknown): v is DayKey => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
export const TITLE_MAX = 80;
export const RANGE_MAX = 40;
export const SKILL_MAX = 30;
export const SKILLS_MAX = 12;

function jobOf(v: unknown): Job | null {
  if (!isObj(v) || typeof v.id !== "string") return null;
  const title = typeof v.title === "string" ? v.title.trim().slice(0, TITLE_MAX) : "";
  if (!title || !has(JOB_TYPES, v.jobType) || !has(WORK_MODELS, v.workModel) || !has(SKILL_LEVELS, v.level) || !has(COMP_TYPES, v.compType)) return null;
  if (!isDay(v.deadline) || !isDay(v.postedOn) || !has(LOCATIONS, v.location) || typeof v.department !== "string") return null;
  return {
    id: v.id,
    title,
    jobType: v.jobType,
    department: v.department,
    workModel: v.workModel,
    level: v.level,
    range: typeof v.range === "string" ? v.range.slice(0, RANGE_MAX) : "",
    compType: v.compType,
    deadline: v.deadline,
    location: v.location,
    countries: Array.isArray(v.countries) ? v.countries.filter((c): c is string => typeof c === "string" && COUNTRIES.some((x) => x.code === c)) : [],
    description: normalizeDoc(v.description),
    skills: Array.isArray(v.skills) ? v.skills.filter((s): s is string => typeof s === "string").slice(0, SKILLS_MAX) : [],
    benefits: normalizeDoc(v.benefits),
    documents: normalizeDoc(v.documents),
    postedOn: v.postedOn,
    updatedOn: isDay(v.updatedOn) ? v.updatedOn : null,
    active: v.active !== false,
  };
}

export function careerStoreOf(raw: unknown): CareerStore {
  if (!isObj(raw)) return EMPTY_CAREER;
  const added = Array.isArray(raw.added) ? raw.added.map(jobOf).filter((j): j is Job => !!j) : [];
  const edits: Record<string, Job> = {};
  if (isObj(raw.edits))
    for (const [k, v] of Object.entries(raw.edits)) {
      const j = jobOf(v);
      if (j && j.id === k) edits[k] = j;
    }
  const inactive: Record<string, boolean> = {};
  if (isObj(raw.inactive)) for (const [k, v] of Object.entries(raw.inactive)) if (typeof v === "boolean") inactive[k] = v;
  const deleted = Array.isArray(raw.deleted) ? [...new Set(raw.deleted.filter((d): d is string => typeof d === "string"))] : [];
  return { v: 1, added, edits, inactive, deleted };
}

/** Every post the list shows, newest posted first: the samples and those added here, with the admin's
 *  edits and Activate / Deactivate, less the deleted. */
export function jobsOf(s: CareerStore, today: DayKey): Job[] {
  const gone = new Set(s.deleted);
  return [...sampleJobsOf(today), ...s.added]
    .filter((j) => !gone.has(j.id))
    .map((j) => s.edits[j.id] ?? j)
    .map((j) => (j.id in s.inactive ? { ...j, active: !s.inactive[j.id] } : j))
    .sort((a, b) => (a.postedOn < b.postedOn ? 1 : a.postedOn > b.postedOn ? -1 : b.id.localeCompare(a.id)));
}

export const withActive = (s: CareerStore, id: string, active: boolean): CareerStore => ({ ...s, inactive: { ...s.inactive, [id]: !active } });
export const withoutJob = (s: CareerStore, id: string): CareerStore => (s.deleted.includes(id) ? s : { ...s, deleted: [...s.deleted, id] });

// ── What the row menu offers ─────────────────────────────────────────────────

export type JobAction = "view" | "edit" | "deactivate" | "activate" | "delete";
/** The Figma's menus: an active post View Details · Edit · Deactivate · Delete; an inactive one the same
 *  rows with Edit and Delete held, with why (the Figma greys View Details too; reading changes nothing). */
export function jobActionsOf(j: Pick<Job, "active">): { action: JobAction; held: string | null }[] {
  if (j.active)
    return [
      { action: "view", held: null },
      { action: "edit", held: null },
      { action: "deactivate", held: null },
      { action: "delete", held: null },
    ];
  const why = "Activate the post first.";
  return [
    { action: "view", held: null },
    { action: "edit", held: why },
    { action: "activate", held: null },
    { action: "delete", held: why },
  ];
}
export const JOB_ACTION_WORD: Record<JobAction, string> = {
  view: "View Details",
  edit: "Edit",
  deactivate: "Deactivate",
  activate: "Activate",
  delete: "Delete",
};

// ── The form ─────────────────────────────────────────────────────────────────

export type JobForm = {
  title: string;
  jobType: JobType | null;
  department: string | null;
  workModel: WorkModel | null;
  level: SkillLevel | null;
  range: string;
  compType: CompType | null;
  deadline: DayKey | "";
  location: JobLocation | null;
  countries: string[];
  description: BlogDoc;
  skills: string[];
  benefits: BlogDoc;
  documents: BlogDoc;
};
export const EMPTY_JOB_FORM: JobForm = {
  title: "",
  jobType: null,
  department: null,
  workModel: null,
  level: null,
  range: "",
  compType: null,
  deadline: "",
  location: null,
  countries: [],
  description: EMPTY_DOC,
  skills: [],
  benefits: EMPTY_DOC,
  documents: EMPTY_DOC,
};
export const jobFormOf = (j: Job): JobForm => ({
  title: j.title,
  jobType: j.jobType,
  department: j.department,
  workModel: j.workModel,
  level: j.level,
  range: j.range,
  compType: j.compType,
  deadline: j.deadline,
  location: j.location,
  countries: j.countries,
  description: j.description,
  skills: j.skills,
  benefits: j.benefits,
  documents: j.documents,
});

export type JobField =
  "title" | "jobType" | "department" | "workModel" | "level" | "range" | "compType" | "deadline" | "location" | "countries" | "description" | "skills";
export type JobProblems = Partial<Record<JobField, string>>;
export const JOB_FIELDS: readonly JobField[] = [
  "title",
  "jobType",
  "department",
  "workModel",
  "level",
  "range",
  "compType",
  "deadline",
  "location",
  "countries",
  "description",
  "skills",
];

/** "$40k-$80k", "$7,200-$9,840", "$500": dollars, a k, a dash between two. */
const RANGE_RE = /^\$\s?\d[\d,.]*\s?[kK]?(\s?[-–]\s?\$?\s?\d[\d,.]*\s?[kK]?)?$/;

/** Everything that holds Add Now / Update. A new post's deadline must be after today; an edited one may keep
 *  its passed deadline (it then stays Closed). */
export function jobProblemsOf(f: JobForm, today: DayKey, original: Job | null): JobProblems {
  const out: JobProblems = {};
  if (!f.title.trim()) out.title = "Write the job title.";
  if (!f.jobType) out.jobType = "Pick a job type.";
  if (!f.department) out.department = "Pick the department that hires.";
  if (!f.workModel) out.workModel = "Pick a work model.";
  if (!f.level) out.level = "Pick a skill level.";
  if (!f.range.trim()) out.range = "Write the compensation range, e.g. $7,200-$9,840.";
  else if (!RANGE_RE.test(f.range.trim())) out.range = "Write it in dollars, e.g. $40k-$80k.";
  if (!f.compType) out.compType = "Pick how the pay is counted.";
  if (!f.deadline) out.deadline = "Set a deadline.";
  else if (f.deadline <= today && !(original && original.deadline === f.deadline)) out.deadline = "Pick a day after today.";
  if (!f.location) out.location = "Pick a location.";
  else if (f.location !== "Remote" && f.workModel === "remote") out.location = "A remote job's location is Remote.";
  if (f.location !== "Remote" && f.countries.length) out.countries = "Only a remote job can name countries.";
  if (isEmptyDoc(f.description)) out.description = "Write the job description.";
  if (!f.skills.length) out.skills = "Add at least one skill.";
  return out;
}
export const firstJobProblemOf = (p: JobProblems): string | null => JOB_FIELDS.map((k) => p[k]).find(Boolean) ?? null;

/** What a skill chip can't be, or null. */
export function skillProblemOf(raw: string, skills: readonly string[]): string | null {
  const s = raw.trim();
  if (!s) return null;
  if (s.length > SKILL_MAX) return `Keep a skill to ${SKILL_MAX} characters.`;
  if (skills.length >= SKILLS_MAX) return `${SKILLS_MAX} skills at most.`;
  if (skills.some((x) => x.toLowerCase() === s.toLowerCase())) return `${s} is already there.`;
  return null;
}

const norm = (f: JobForm) => JSON.stringify({ ...f, title: f.title.trim(), range: f.range.trim() });
export const sameJobForm = (a: JobForm, b: JobForm) => norm(a) === norm(b);

/** A new post from the form, or null while it has a problem. */
export function addJobOf(s: CareerStore, f: JobForm, today: DayKey): { store: CareerStore; job: Job } | null {
  const job = jobOfForm(f, null, today, nextJobId(s));
  return job ? { store: { ...s, added: [...s.added, job] }, job } : null;
}
/** The post with the form's values, or null while it has a problem. */
export function editJobOf(s: CareerStore, original: Job, f: JobForm, today: DayKey): { store: CareerStore; job: Job } | null {
  const job = jobOfForm(f, original, today, original.id);
  return job ? { store: { ...s, edits: { ...s.edits, [job.id]: job } }, job } : null;
}

function nextJobId(s: CareerStore): string {
  const used = new Set([...SAMPLE_JOB_IDS, ...s.added.map((j) => j.id)]);
  let n = 1001 + SAMPLE_JOB_IDS.length + s.added.length;
  while (used.has(`JOB-${n}`)) n += 1;
  return `JOB-${n}`;
}

/** The id the next post added here gets (the editor stores its pictures under it). */
export const nextJobIdOf = nextJobId;

function jobOfForm(f: JobForm, original: Job | null, today: DayKey, id: string): Job | null {
  if (firstJobProblemOf(jobProblemsOf(f, today, original))) return null;
  if (!f.jobType || !f.department || !f.workModel || !f.level || !f.compType || !f.deadline || !f.location) return null;
  return {
    id,
    title: f.title.trim().replace(/\s+/g, " "),
    jobType: f.jobType,
    department: f.department,
    workModel: f.workModel,
    level: f.level,
    range: f.range.trim(),
    compType: f.compType,
    deadline: f.deadline,
    location: f.location,
    countries: f.location === "Remote" ? f.countries : [],
    description: f.description,
    skills: f.skills,
    benefits: f.benefits,
    documents: f.documents,
    postedOn: original?.postedOn ?? today,
    updatedOn: original ? today : null,
    active: original?.active ?? true,
  };
}

/** A Payroll designation's band for a typed title, to help fill Compensation Range ("Product Designer" →
 *  "$7,200-$9,840 a year on Payroll"). `roles`: Payroll's designations with the ones added there. */
export function payrollBandOf(title: string, roles: readonly Role[] = ROLES): string | null {
  const role = roleOf(title.trim(), roles);
  return role ? `${yearBandWords(role.band)} a year on Payroll` : null;
}
export const DESIGNATIONS: readonly string[] = ROLES.map((r) => r.name);

// ── Search and filters ───────────────────────────────────────────────────────

export type JobFilters = { q: string; title: string | "all"; jobType: JobType | "all"; levels: SkillLevel[]; deadline: { from: DayKey; to: DayKey } | null };
export const NO_JOB_FILTERS: JobFilters = { q: "", title: "all", jobType: "all", levels: [], deadline: null };
export const isJobFiltered = (f: JobFilters) => f.q.trim() !== "" || f.title !== "all" || f.jobType !== "all" || f.levels.length > 0 || f.deadline !== null;

/** Search reads the job title; Job Title keeps that title; Job Type that type; Skill Level any of the
 *  levels picked; Deadline the posts whose deadline falls in the range. */
export function filterJobs(list: readonly Job[], f: JobFilters): Job[] {
  const q = f.q.trim().toLowerCase();
  return list.filter(
    (j) =>
      (!q || j.title.toLowerCase().includes(q)) &&
      (f.title === "all" || j.title === f.title) &&
      (f.jobType === "all" || j.jobType === f.jobType) &&
      (!f.levels.length || f.levels.includes(j.level)) &&
      (!f.deadline || (j.deadline >= f.deadline.from && j.deadline <= f.deadline.to)),
  );
}
/** The Job Title filter's choices: the titles posted, A to Z. */
export const titlesOf = (list: readonly Job[]) => [...new Set(list.map((j) => j.title))].sort((a, b) => a.localeCompare(b));

// ── Words ────────────────────────────────────────────────────────────────────

const DAY = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" });
/** "12-Mar-2025", the panel's day form (payroll-actions dayWords). */
export const jobDayWords = (d: DayKey) => DAY.format(dateOf(d)).replace(/ /g, "-").replace("Sept", "Sep");
/** "Product Design · Dhaka Office" under a title. */
export const placeWords = (j: Pick<Job, "department" | "location" | "countries">) =>
  `${j.department} · ${j.location}${j.location === "Remote" && j.countries.length ? ` (${j.countries.map(countryName).join(", ")})` : ""}`;

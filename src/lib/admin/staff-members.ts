// Members Manage › Members: who is on the list and in which state, new members on their way in, and what
// the Super Admin changes here (Figma Super Admin V2 › Members Manage › Members 15554:127610).
//
// Prototype only.
//  - Staff (Finance › Payroll's people): Active while they work here; In Active once they left IDEEZA or the
//    admin deactivated them (Activate brings back only those the admin deactivated). Delete takes someone
//    off the list: they leave IDEEZA that day, so Payroll stops paying them after it.
//  - New members: Add New Member sends an invitation (Invited). The person opens it and starts sending
//    their papers (Onboarding), then sends the last one (Pending Review). The admin reads each paper on
//    Review Verification and approves or rejects it; "Approved 2/4" counts the papers approved, with a red
//    dot while one is rejected and waiting to be sent again. With every paper approved they're Active: a
//    monthly-paid member joins Payroll from their joining day. A joining day that passes before that
//    happens leaves the invitation Expired (Edit sets a new day).
//  - The samples were invited in the two weeks before SAMPLE_ANCHOR and keep their joining days: as the days
//    pass, the ones never approved read Expired.
//  - Someone who becomes Active keeps what they gave while onboarding (hiredFactsOf): their e-mail, crafts,
//    country, employee type, permissions, payout method and the papers they ticked.
//  - New members move by themselves in this browser: someone invited here opens the invitation a
//    minute later, has sent everything three minutes after the invitation, and sends a rejected paper again
//    two minutes after the rejection.
// Relative imports only (node:test loads this).

import { addDays, dateOf, dayKey, isDayKey, type DayKey } from "../blog/date-range";
import { unit } from "./dashboard-data";
import { ADMIN, EMPLOYEES, SUPER_ADMIN, SUPER_TECHNICIAN, TECHNICIAN, monthKeyOf, type Employee, type Role, type SalaryEdit } from "./payroll";
import { SAMPLE_ANCHOR } from "./sample-day";
import { isRoleType, type Craft, type RoleType } from "./staff";

// ── Papers ───────────────────────────────────────────────────────────────────

/** The steps on Review Verification, in order. Offer Letter and KYC are read only; Payment Details is
 *  edited, never approved; the others are approved or rejected. Trial Agreement only for a trial period. */
export type Step = "offer" | "kyc" | "agreement" | "trial" | "id" | "utility" | "photo" | "payment";
export const STEPS: readonly Step[] = ["offer", "kyc", "agreement", "trial", "id", "utility", "photo", "payment"];
export const STEP_WORD: Record<Step, string> = {
  offer: "Offer Letter",
  kyc: "Identity Verification (KYC)",
  agreement: "NDA Review & Sign",
  trial: "Trial Agreement",
  id: "Government Issued ID",
  utility: "Utility Bill Submission",
  photo: "Photo Submission",
  payment: "Payment Details",
};
export const APPROVABLE: ReadonlySet<Step> = new Set(["agreement", "trial", "id", "utility", "photo"]);

export type PaperState = "waiting" | "submitted" | "approved" | "rejected";

export type PayoutMethod = "bank" | "paypal" | "payoneer";
export const PAYOUT_WORD: Record<PayoutMethod, string> = { bank: "Direct Bank", paypal: "PayPal", payoneer: "Payoneer" };
export type Payout = {
  method: PayoutMethod;
  country: string;
  bank: string;
  holder: string;
  account: string;
  swift: string;
  currency: string;
  email: string;
};

// ── New members ──────────────────────────────────────────────────────────────

export type EmployeeType = "Full Time" | "Part Time" | "Contract" | "Intern";
export const EMPLOYEE_TYPES: readonly EmployeeType[] = ["Full Time", "Part Time", "Contract", "Intern"];
export type PaidType = "Monthly" | "Hourly";
export const PAID_TYPES: readonly PaidType[] = ["Monthly", "Hourly"];
export type Schedule = "Weekly" | "Bi-weekly";
export const SCHEDULES: readonly Schedule[] = ["Weekly", "Bi-weekly"];

/** The Department choices by role type (a technician picks one or more crafts). */
export const DEPARTMENTS_BY_ROLE: Record<RoleType, readonly string[]> = {
  admin: ["Administration", "Legal & Finance", "Operations", "Research", "Technical Support"],
  "super-technician": ["PCB", "Code", "3D Module"],
  technician: ["PCB", "Code", "3D Module"],
  employee: ["UX Design", "Frontend Development", "Backend Development", "Engineering"],
};
export const MANY_DEPARTMENTS: ReadonlySet<RoleType> = new Set(["super-technician", "technician"]);

export type Papers = {
  ip: boolean;
  dataProcessing: boolean;
  serviceLevel: boolean;
  trial: { from: DayKey; to: DayKey } | null;
  extra: { name: string; type: "JPEG" | "PNG" | "PDF" }[];
};

export type Salary = { group: string; ctc: number; basic: number; bonus: number };

export type Candidate = {
  id: string;
  firstName: string;
  lastName: string;
  country: string;
  email: string;
  roleType: RoleType;
  departments: string[];
  employeeType: EmployeeType;
  paidType: PaidType;
  hourlyRate: number | null;
  schedule: Schedule | null;
  designation: string;
  joining: DayKey;
  papers: Papers;
  salary: Salary | null;
  permissions: string[];
  invitedAt: number;
  /** A sample's progress (minutes after the invitation it opened it and sent everything); null: it moves as
   *  a new one does (1 and 3 minutes). */
  openedAfter: number | null;
  sentAfter: number | null;
  payout: Payout;
};

/** A paper's state: the admin's decision, else submitted once the person sent everything. */
export type Decision = { state: "approved" | "rejected"; reason: string | null; at: number; /** A sample's rejection the person hasn't answered. */ held?: true };

export const nameOf = (c: Pick<Candidate, "firstName" | "lastName">) => `${c.firstName} ${c.lastName}`.trim();

const MINUTE = 60_000;

/** The steps a new member goes through (Trial Agreement only with a trial period). */
export const stepsOf = (c: Pick<Candidate, "papers">): Step[] => STEPS.filter((s) => s !== "trial" || !!c.papers.trial);
export const approvableOf = (c: Pick<Candidate, "papers">): Step[] => stepsOf(c).filter((s) => APPROVABLE.has(s));

export type Stage = "invited" | "onboarding" | "review" | "approving" | "active" | "expired";

export type CandidateView = {
  stage: Stage;
  /** Papers approved, of those to approve, and whether one is rejected and not sent again yet. */
  approved: number;
  total: number;
  waitingAgain: boolean;
  papers: Record<Step, PaperState>;
};

/** Where a new member stands at a moment, with the admin's decisions. */
export function candidateViewOf(c: Candidate, decisions: Record<string, Decision>, now: number, today: DayKey): CandidateView {
  const opened = c.invitedAt + (c.openedAfter ?? 1) * MINUTE;
  const sent = c.invitedAt + (c.sentAfter ?? 3) * MINUTE;
  const papers = {} as Record<Step, PaperState>;
  let approved = 0;
  let waitingAgain = false;
  const total = approvableOf(c).length;
  for (const s of stepsOf(c)) {
    if (s === "offer" || s === "kyc") {
      papers[s] = now >= opened ? "approved" : "waiting";
      continue;
    }
    if (now < sent) {
      papers[s] = now >= opened && unit(`early:${c.id}:${s}`) < 0.5 ? "submitted" : "waiting";
      continue;
    }
    const d = decisions[`${c.id}:${s}`];
    if (!d || !APPROVABLE.has(s)) papers[s] = "submitted";
    else if (d.state === "approved") {
      papers[s] = "approved";
      approved += 1;
    } else if (!d.held && now >= d.at + 2 * MINUTE) papers[s] = "submitted";
    else {
      papers[s] = "rejected";
      waitingAgain = true;
    }
  }
  let stage: Stage;
  if (total > 0 && approved === total) stage = "active";
  else if (c.joining < today) stage = "expired";
  else if (now < opened) stage = "invited";
  else if (now < sent) stage = "onboarding";
  else stage = approved > 0 || waitingAgain ? "approving" : "review";
  return { stage, approved, total, waitingAgain, papers };
}

// ── Samples ──────────────────────────────────────────────────────────────────

const PAYOUT_SAMPLE = (holder: string, i: number): Payout => ({
  method: (["bank", "bank", "paypal", "payoneer"] as PayoutMethod[])[i % 4],
  country: "Bangladesh",
  bank: ["Sonali Bank", "Dutch-Bangla Bank", "BRAC Bank", "Eastern Bank"][i % 4],
  holder,
  account: `${String(1000 + i * 37).slice(0, 4)}-${String(20000000 + i * 7919).slice(0, 8)}-${String(10 + i).padStart(2, "0")}`,
  swift: ["SBLBBDDH", "DBBLBDDH", "BRAKBDDH", "EBLDBDDH"][i % 4],
  currency: "BDT",
  email: "",
});

/** New members on their way in (people who don't work here yet: not on Payroll). */
const SAMPLE_PEOPLE: readonly [string, string, RoleType, string, string[], number, number | null, number | null, boolean][] = [
  // first, last, role type, designation, departments, joining in (days from SAMPLE_ANCHOR), opened after, sent after (minutes; null: not yet), trial
  ["Tanzila", "Haque", "technician", "Technician", ["PCB"], 12, null, null, false],
  ["Rakibul", "Hasan", "technician", "Technician", ["Code", "3D Module"], 19, null, null, true],
  ["Mehjabin", "Chowdhury", "employee", "Frontend Developer", ["Frontend Development"], 26, 10, null, false],
  ["Sajid", "Karim", "technician", "Technician", ["3D Module"], 15, 20, null, true],
  ["Farhana", "Sultana", "employee", "Product Designer", ["UX Design"], 11, 30, 90, false],
  ["Ashraful", "Alam", "super-technician", "Super Technician", ["PCB", "Code"], 33, 30, 120, true],
  ["Nabila", "Rahman", "employee", "Backend Developer", ["Backend Development"], 22, 15, 60, false],
  ["Imtiaz", "Ahmed", "technician", "Technician", ["Code"], 9, 5, 40, false],
  ["Sumaiya", "Akter", "employee", "Accountant", ["Legal & Finance"], 40, 25, 70, false],
  ["Rezaul", "Islam", "technician", "Technician", ["PCB"], -6, null, null, false],
];

export const SAMPLE_CANDIDATE_COUNT = SAMPLE_PEOPLE.length;

/** The samples invited by a day: over the two weeks before SAMPLE_ANCHOR, joining in the weeks after it (one
 *  already passed). Ids NEW-0001 on. */
export function sampleCandidatesOf(today: DayKey): Candidate[] {
  const anchorStart = dateOf(SAMPLE_ANCHOR).getTime();
  const all = SAMPLE_PEOPLE.map(([firstName, lastName, roleType, designation, departments, joinIn, opened, sent, trial], i): Candidate => {
    const id = `NEW-${String(i + 1).padStart(4, "0")}`;
    const daysAgo = 3 + Math.floor(unit(`invited:${id}`) * 12);
    const invitedAt = anchorStart - daysAgo * 86_400_000 + (9 * 60 + Math.floor(unit(`invited-at:${id}`) * 300)) * MINUTE;
    const joining = addDays(SAMPLE_ANCHOR, joinIn);
    const name = `${firstName} ${lastName}`;
    return {
      id,
      firstName,
      lastName,
      country: "Bangladesh",
      email: `${firstName}.${lastName}@ideeza.com`.toLowerCase(),
      roleType,
      departments,
      // Two on a trial come in on Contract (Agreement Management's one-week trial rule is theirs).
      employeeType: trial && (i === 1 || i === 3) ? "Contract" : "Full Time",
      paidType: "Monthly",
      hourlyRate: null,
      schedule: null,
      designation,
      joining,
      papers: {
        ip: true,
        dataProcessing: unit(`dpa:${id}`) < 0.5,
        serviceLevel: false,
        trial: trial ? { from: joining, to: addDays(joining, 90) } : null,
        extra: [],
      },
      salary: null,
      permissions: [],
      invitedAt,
      // A sample that hasn't opened or sent yet stays so (long after).
      openedAfter: opened ?? 60 * 24 * 365,
      sentAfter: sent ?? 60 * 24 * 365,
      payout: PAYOUT_SAMPLE(name, i),
    };
  });
  return all.filter((c) => dayKey(c.invitedAt) <= today);
}

/** Sample decisions already made on the samples (some papers approved, one rejected). */
export function sampleDecisionsOf(candidates: Candidate[]): Record<string, Decision> {
  const out: Record<string, Decision> = {};
  const at = (c: Candidate) => c.invitedAt + ((c.sentAfter ?? 0) + 30) * MINUTE;
  const byName = (first: string) => candidates.find((c) => c.firstName === first);
  const ashraful = byName("Ashraful");
  if (ashraful) {
    out[`${ashraful.id}:agreement`] = { state: "approved", reason: null, at: at(ashraful) };
    out[`${ashraful.id}:id`] = { state: "approved", reason: null, at: at(ashraful) };
  }
  const nabila = byName("Nabila");
  if (nabila) {
    out[`${nabila.id}:agreement`] = { state: "approved", reason: null, at: at(nabila) };
    out[`${nabila.id}:photo`] = { state: "approved", reason: null, at: at(nabila) };
    out[`${nabila.id}:utility`] = { state: "rejected", reason: "The bill is older than three months. Please send one from the last three months.", at: at(nabila), held: true };
  }
  const sumaiya = byName("Sumaiya");
  if (sumaiya) out[`${sumaiya.id}:agreement`] = { state: "approved", reason: null, at: at(sumaiya) };
  return out;
}

// ── The record (this browser) ────────────────────────────────────────────────

/** What someone hired here signed while onboarding: the papers ticked for them, and the days. */
export type HiredPapers = { trial: boolean; ip: boolean; dpa: boolean; sla: boolean; invitedOn: DayKey; sentOn: DayKey };
export type MemberEdit = {
  name?: string;
  email?: string;
  employeeType?: EmployeeType;
  paidType?: PaidType;
  country?: string;
  crafts?: Craft[];
  payout?: PayoutMethod;
  papers?: HiredPapers;
};

export type MembersStore = {
  v: 1;
  candidates: Candidate[];
  candidateEdits: Record<string, Candidate>;
  candidateDeleted: string[];
  decisions: Record<string, Decision>;
  /** Staff the admin deactivated (from a day), took off the list, edited, and gave their own permissions. */
  deactivated: Record<string, DayKey>;
  /** The days someone was deactivated before being activated again. */
  paused: Record<string, { from: DayKey; to: DayKey }[]>;
  deleted: Record<string, DayKey>;
  edits: Record<string, MemberEdit>;
  permissions: Record<string, string[]>;
  /** New members who became Active here, by the payroll id they were given. */
  hired: Record<string, string>;
  seq: number;
};

export const MEMBERS_KEY = "ideeza:admin:members";
export const EMPTY_MEMBERS: MembersStore = {
  v: 1,
  candidates: [],
  candidateEdits: {},
  candidateDeleted: [],
  decisions: {},
  deactivated: {},
  paused: {},
  deleted: {},
  edits: {},
  permissions: {},
  hired: {},
  seq: 0,
};

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === "string";
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const recordOf = <T>(v: unknown, ok: (x: unknown) => x is T): Record<string, T> =>
  isObj(v) ? (Object.fromEntries(Object.entries(v).filter(([, x]) => ok(x))) as Record<string, T>) : {};
const strList = (v: unknown) => (Array.isArray(v) ? v.filter(isStr) : []);

const isCandidate = (v: unknown): v is Candidate =>
  isObj(v) &&
  isStr(v.id) &&
  isStr(v.firstName) &&
  isStr(v.lastName) &&
  isStr(v.email) &&
  isRoleType(v.roleType) &&
  Array.isArray(v.departments) &&
  isStr(v.designation) &&
  isDayKey(v.joining) &&
  isObj(v.papers) &&
  isNum(v.invitedAt) &&
  isObj(v.payout);
const isDecision = (v: unknown): v is Decision => isObj(v) && (v.state === "approved" || v.state === "rejected") && isNum(v.at);
const isEdit = (v: unknown): v is MemberEdit => isObj(v);

export function membersStoreOf(raw: unknown): MembersStore {
  if (!isObj(raw) || raw.v !== 1) return EMPTY_MEMBERS;
  return {
    v: 1,
    candidates: Array.isArray(raw.candidates) ? raw.candidates.filter(isCandidate) : [],
    candidateEdits: recordOf(raw.candidateEdits, isCandidate),
    candidateDeleted: strList(raw.candidateDeleted),
    decisions: recordOf(raw.decisions, isDecision),
    deactivated: recordOf(raw.deactivated, isDayKey),
    paused: recordOf(raw.paused, (x): x is { from: DayKey; to: DayKey }[] => Array.isArray(x) && x.every((p) => isObj(p) && isDayKey(p.from) && isDayKey(p.to))),
    deleted: recordOf(raw.deleted, isDayKey),
    edits: recordOf(raw.edits, isEdit),
    permissions: Object.fromEntries(Object.entries(recordOf(raw.permissions, (x): x is string[] => Array.isArray(x) && x.every(isStr))).map(([id, list]) => [id, keysNow(list)])),
    hired: recordOf(raw.hired, isStr),
    seq: isNum(raw.seq) ? raw.seq : 0,
  };
}

/** Every new member (samples and those added here), with the admin's edits, minus those deleted. */
export function candidatesIn(s: MembersStore, samples: Candidate[]): Candidate[] {
  const gone = new Set(s.candidateDeleted);
  return [...samples, ...s.candidates].filter((c) => !gone.has(c.id)).map((c) => s.candidateEdits[c.id] ?? c);
}

/** Every decision: the samples' and the admin's. */
export const decisionsIn = (s: MembersStore, samples: Record<string, Decision>) => ({ ...samples, ...s.decisions });

export const nextCandidateId = (s: MembersStore, samples: number) => `NEW-${String(samples + s.seq + 1).padStart(4, "0")}`;
export const withCandidate = (s: MembersStore, c: Candidate): MembersStore => ({ ...s, candidates: [...s.candidates, c], seq: s.seq + 1 });
export const withCandidateEdit = (s: MembersStore, c: Candidate): MembersStore => ({ ...s, candidateEdits: { ...s.candidateEdits, [c.id]: c } });
export const withoutCandidate = (s: MembersStore, id: string): MembersStore => ({ ...s, candidateDeleted: [...s.candidateDeleted, id] });
export const withDecision = (s: MembersStore, key: string, d: Decision): MembersStore => ({ ...s, decisions: { ...s.decisions, [key]: d } });
export const withDeactivated = (s: MembersStore, id: string, day: DayKey): MembersStore => ({ ...s, deactivated: { ...s.deactivated, [id]: day } });
/** Active again from today: the days they were deactivated stay untracked. */
export function withActivated(s: MembersStore, id: string, today: DayKey): MembersStore {
  const rest = { ...s.deactivated };
  const from = rest[id];
  delete rest[id];
  const paused = from && from < today ? { ...s.paused, [id]: [...(s.paused[id] ?? []), { from, to: addDays(today, -1) }] } : s.paused;
  return { ...s, deactivated: rest, paused };
}
/** The days each person was, or is, deactivated. */
export function pausesOf(s: MembersStore): Record<string, { from: DayKey; to: DayKey | null }[]> {
  const out: Record<string, { from: DayKey; to: DayKey | null }[]> = { ...s.paused };
  for (const [id, from] of Object.entries(s.deactivated)) out[id] = [...(out[id] ?? []), { from, to: null }];
  return out;
}
export const withDeleted = (s: MembersStore, id: string, day: DayKey): MembersStore => ({ ...s, deleted: { ...s.deleted, [id]: day } });
export const withMemberEdit = (s: MembersStore, id: string, e: MemberEdit): MembersStore => ({ ...s, edits: { ...s.edits, [id]: { ...s.edits[id], ...e } } });
export const withPermissions = (s: MembersStore, id: string, list: string[]): MembersStore => ({ ...s, permissions: { ...s.permissions, [id]: list } });
/** What a new member's record carries over to their staff record when they're hired. */
export function hiredFactsOf(c: Candidate): MemberEdit {
  const crafts = craftsOfDepartments(c.departments);
  return {
    email: c.email,
    employeeType: c.employeeType,
    paidType: c.paidType,
    country: c.country,
    ...(crafts.length ? { crafts } : {}),
    payout: c.payout.method,
    papers: {
      trial: !!c.papers.trial,
      ip: c.papers.ip,
      dpa: c.papers.dataProcessing,
      sla: c.papers.serviceLevel,
      invitedOn: dayKey(c.invitedAt),
      sentOn: dayKey(c.invitedAt + (c.sentAfter ?? 3) * MINUTE),
    },
  };
}
/** They're on Payroll now, as `employee`, with what they gave while onboarding. */
export const withHiredFacts = (s: MembersStore, c: Candidate, employee: string): MembersStore =>
  withPermissions(withMemberEdit(withHired(s, c.id, employee), employee, hiredFactsOf(c)), employee, [...c.permissions]);
export const withHired = (s: MembersStore, candidate: string, employee: string): MembersStore => ({ ...s, hired: { ...s.hired, [candidate]: employee } });

// ── The list ─────────────────────────────────────────────────────────────────

export type ListStatus = "active" | "inactive" | "invited" | "onboarding" | "review" | "approving" | "expired";
export const LIST_STATUS_WORD: Record<ListStatus, string> = {
  active: "Active",
  inactive: "In Active",
  invited: "Invited",
  onboarding: "Onboarding",
  review: "Pending Review",
  approving: "Approved",
  expired: "Expired",
};
/** The Status filter's choices. */
export const STATUS_FILTERS: readonly ListStatus[] = ["active", "inactive", "invited", "onboarding", "review", "approving", "expired"];

/** "Approved 2/4". */
export const approvedWords = (v: Pick<CandidateView, "approved" | "total">) => `Approved ${v.approved}/${v.total}`;

// ── Problems in the Add / Edit form ──────────────────────────────────────────

export type BasicForm = {
  firstName: string;
  lastName: string;
  country: string;
  email: string;
  roleType: RoleType | null;
  departments: string[];
  employeeType: EmployeeType | null;
  paidType: PaidType | null;
  hourlyRate: string;
  schedule: Schedule | null;
  designation: string;
  joining: DayKey | "";
  papers: Papers;
};

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type BasicProblems = Partial<Record<keyof BasicForm | "trial" | "extra", string>>;

/** What stops Next on Basic Info (taken e-mails: staff and new members). */
export function basicProblemsOf(f: BasicForm, today: DayKey, takenEmails: ReadonlySet<string>, editingEmail?: string): BasicProblems {
  const p: BasicProblems = {};
  if (!f.firstName.trim()) p.firstName = "Type the first name.";
  if (!f.lastName.trim()) p.lastName = "Type the last name.";
  if (!f.country) p.country = "Choose a country.";
  const email = f.email.trim().toLowerCase();
  if (!email) p.email = "Type an e-mail address.";
  else if (!EMAIL_RE.test(email)) p.email = "This doesn't look like an e-mail address.";
  else if (takenEmails.has(email) && email !== editingEmail) p.email = "Someone on the Members list has this e-mail.";
  if (!f.roleType) p.roleType = "Choose a role type.";
  if (!f.departments.length) p.departments = "Choose a department.";
  if (!f.employeeType) p.employeeType = "Choose an employee type.";
  if (!f.paidType) p.paidType = "Choose how they're paid.";
  if (f.paidType === "Hourly") {
    const rate = Number(f.hourlyRate);
    if (!f.hourlyRate.trim() || !Number.isFinite(rate) || rate <= 0) p.hourlyRate = "Type an hourly rate above $0.";
    if (!f.schedule) p.schedule = "Choose a payment schedule.";
  }
  if (!f.designation.trim()) p.designation = "Type a designation.";
  if (!f.joining) p.joining = "Choose a joining date.";
  else if (f.joining < today) p.joining = "The joining date can't be in the past.";
  if (f.papers.trial) {
    const { from, to } = f.papers.trial;
    if (!from || !to) p.trial = "Choose both trial dates.";
    else if (to <= from) p.trial = "The trial ends after it starts.";
  }
  if (f.papers.extra.some((x) => !x.name.trim())) p.extra = "Name every extra document, or remove the empty row.";
  return p;
}

// ── Permissions ──────────────────────────────────────────────────────────────

/** The defaults each role has (always on), and what can be added. */
export const DEFAULT_PERMISSIONS: Record<RoleType, readonly string[]> = {
  admin: [],
  "super-technician": ["Task Management", "Live and Activity", "Time and Activity", "Apps & URLs", "Leave Request", "Setting Management", "Blog Writing"],
  technician: ["Task Management", "Live and Activity", "Time and Activity", "Apps & URLs", "Blog Writing"],
  employee: ["Task Management", "Live and Activity", "Time and Activity", "Apps & URLs", "Blog Writing"],
};

export type PermissionGroup = { label: string; items: readonly { name: string; children?: readonly string[] }[] };

export const ADDITIONAL_PERMISSIONS: Record<"super-technician" | "technician", readonly PermissionGroup[]> = {
  "super-technician": [
    {
      label: "Permission",
      items: [
        { name: "Member Manage", children: ["Analytics", "Members", "Teams", "Projects", "Live Activity", "Time & Activity", "Apps & URL", "Settings"] },
        { name: "Part & Agile Module Approval" },
      ],
    },
    { label: "Tracking Control", items: [{ name: "Order Tracking" }, { name: "Dispute" }, { name: "Reports" }] },
    { label: "Management", items: [{ name: "Blog Management" }, { name: "Career Management" }] },
    { label: "Feedback Management", items: [{ name: "Feedback" }, { name: "Bug" }] },
  ],
  technician: [
    { label: "Tracking Control", items: [{ name: "Order Tracking" }, { name: "Dispute" }, { name: "Reports" }] },
    { label: "Management", items: [{ name: "Blog Management" }, { name: "Career Management" }] },
    { label: "Feedback Management", items: [{ name: "Feedback" }, { name: "Bug" }] },
  ],
};

/** A row of the side menu, as components/admin/nav.ts has it. */
export type NavRow = { label: string; children?: readonly NavRow[] };
/** The groups the Figma draws as one parent over their pages, by the parent's name. */
const PARENT_OF: Record<string, string> = { Finance: "Finance", Tokens: "Tokens", "Members Manage": "Member Manage" };
/** An Admin's permissions, made from the side menu so the two never differ: one group per menu group, each
 *  page (and a parent with its pages), and one per page that stands alone. */
export function adminPermissionsOf(nav: readonly NavRow[]): PermissionGroup[] {
  return nav.map((row) => {
    const label = `${row.label} Permission`;
    if (!row.children) return { label, items: [{ name: row.label }] };
    const pages = row.children.filter((c) => !c.children).map((c) => c.label);
    const parents = row.children.flatMap((c) => (c.children ? [{ name: c.label, children: c.children.map((x) => x.label) }] : []));
    const parent = PARENT_OF[row.label];
    return { label, items: [...(parent ? [{ name: parent, children: pages }] : pages.map((name) => ({ name }))), ...parents] };
  });
}

/** Keys kept before the list followed the menu's words. */
const RENAMED: Record<string, string> = { "Users Permission › Analytics": "Users Permission › User Analytics" };
const keysNow = (list: string[]) => list.map((k) => RENAMED[k] ?? k);

/** A permission's key in a list ("Finance › Journal"): the same page name can sit in several groups. */
export const permissionKey = (group: string, name: string, parent?: string) => [group, parent, name].filter(Boolean).join(" › ");

export const MINUTES = MINUTE;

// ── Hiring: a new member who became Active joins Payroll ─────────────────────

const CRAFT_OF: Record<string, Craft> = { PCB: "pcb", Code: "code", "3D Module": "3d" };
export const craftsOfDepartments = (departments: string[]): Craft[] => departments.map((d) => CRAFT_OF[d]).filter((c): c is Craft => !!c);

/** The salary group a role type starts on when none was chosen. */
export const DEFAULT_GROUP: Record<RoleType, string> = { admin: SUPER_ADMIN, "super-technician": SUPER_TECHNICIAN, technician: TECHNICIAN, employee: ADMIN };

/** What Payroll needs to pay a new member from their joining day: the person (EMP-0327 on), their
 *  designation when Payroll doesn't have it yet, and their salary from the joining month. Null for someone
 *  paid by the hour (they're paid from their tracked hours, not the monthly payroll). */
export function hireOf(
  c: Candidate,
  staffCount: number,
  roles: readonly Role[],
  at: number,
): { employee: Employee; role: Role | null; salary: SalaryEdit } | null {
  if (c.paidType !== "Monthly") return null;
  const id = `EMP-${String(EMPLOYEES.length + staffCount + 1).padStart(4, "0")}`;
  const group = c.salary?.group ?? DEFAULT_GROUP[c.roleType];
  const ctc = c.salary?.ctc ?? 0;
  const monthly = Math.round(ctc / 12);
  const known = roles.find((r) => r.name.toLowerCase() === c.designation.trim().toLowerCase()) ?? null;
  const department = craftsOfDepartments(c.departments).length ? "Technical Support" : (c.departments[0] ?? "");
  const role: Role | null = known
    ? null
    : { name: c.designation.trim(), department, level: c.roleType === "admin" ? "head" : "mid", band: [Math.round(monthly / 100), Math.round(monthly / 100)], group, added: true };
  return {
    employee: { id, name: nameOf(c), joined: c.joining, left: null, startRole: known?.name ?? c.designation.trim(), startMonthly: monthly, bonus: c.salary?.bonus ?? 0 },
    role,
    salary: { employee: id, from: monthKeyOf(c.joining), group, ctc, bonus: c.salary?.bonus ?? 0, at },
  };
}

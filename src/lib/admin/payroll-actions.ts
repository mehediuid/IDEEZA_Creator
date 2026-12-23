// Finance › Payroll: what the admin does, on top of the sample staff (lib/admin/payroll.ts).
//
// Kept in this browser (ideeza:admin:payroll, Prototype only):
// - months: a month the admin generated (Payroll's Generate), with each payslip's edits (Edit Payroll),
//   the ones deleted, and the ones paid. A paid payslip keeps what it paid and the Journal entry it posted.
// - changes: Incr & Promotion's own adds, edits and deletes.
// - salaries: Employee Salaries' Edit Salary Details (group, Annual CTC, bonus, from a month on).
// - groups, components, roles: Salary Groups Settings' groups, new salary components, new designations.
//
// The rules (decisions where the Figma draws nothing):
// - Every month that has ended was paid by the books on its last day, from Cash in Bank, on the
//   salaries as they stood then: the changes, hires and removals made before it counted. Those payslips
//   can't be changed or deleted: the money has gone.
// - The month we're in waits for Generate, which books what its payslips cost, owed to the staff
//   (Salaries payable). They follow each person's salary until paid. Paying one posts an Expense in the
//   Journal (it clears its part of what is owed, from the bank account picked), and it is then fixed. Only an unpaid payslip can be edited or deleted.
// - A change on Incr & Promotion, an Edit Salary Details or a group's edit takes effect from the first
//   month not yet paid, never on a paid one.
//
// Pure. Relative imports only (node:test loads this).

import { addDays, dayKey, isDayKey, type DayKey } from "../blog/date-range";
import { panelDayWords } from "./words";
import { CASH, PAYROLL_PAYEE, SALARIES_PAYABLE } from "./finance-data";
import { closedWords, savedEntry, type ExpenseForm, type GeneratedMonth, type StoredEntry } from "./journal";
import {
  CHANGE_TYPES,
  CHANGE_WORD,
  EMPLOYEES,
  GROUPS,
  MOVES_CTC,
  MOVES_DESIGNATION,
  ROLES,
  SAMPLE_CHANGES,
  employeeIn,
  isMonthKey,
  isPaidMonth,
  monthEndOf,
  monthKeyOf,
  monthStartOf,
  monthWords,
  payOf,
  roleIn,
  shiftMonthKey,
  slipOf,
  slipsOf,
  splitOf,
  type Change,
  type ChangeType,
  type Component,
  type DayMove,
  type Employee,
  type MonthKey,
  type PersonFacts,
  type Role,
  type SalaryEdit,
  type SalaryGroup,
  type Slip,
  type SlipEdit,
  type World,
} from "./payroll";
import { csvOf, money, pdfOf, xlsxOf, type Cell, type PdfColumn, type PdfRow } from "./table-export";

// ── The record ───────────────────────────────────────────────────────────────

export const PAYROLL_KEY = "ideeza:admin:payroll";

/** A payslip paid here: the day, the bank account, the Journal entry it posted, and the slip as paid. */
export type PaidRecord = { on: DayKey; account: string; entry: string; at: number; slip: Slip };

export type MonthRecord = { at: number; edits: Record<string, SlipEdit>; paid: Record<string, PaidRecord>; deleted: string[] };

export type PayrollStore = {
  v: 1;
  months: Record<MonthKey, MonthRecord>;
  changes: { added: Change[]; edits: Record<string, Change>; deleted: string[] };
  salaries: SalaryEdit[];
  groups: { added: SalaryGroup[]; edits: Record<string, SalaryGroup>; deleted: string[] };
  components: Component[];
  roles: Role[];
  seq: number;
  /** People Members Manage hired (on the payroll from their joining day), and the day people Members Manage
   *  removed left IDEEZA. */
  staff: Employee[];
  left: Record<string, DayKey>;
  /** Members Manage's edits and Leave Request's decisions, put on the record when it is read (withPeople);
   *  never kept in it. */
  people?: PeopleOverlay;
};

export type PeopleOverlay = {
  edits: Readonly<Record<string, { name?: string; email?: string; crafts?: readonly string[] }>>;
  leave: ReadonlyMap<string, ReadonlyMap<DayKey, DayMove>>;
};
/** The record with Members Manage's edits and leave decisions on it, and without them (what is kept). */
export const withPeople = (s: PayrollStore, people: PeopleOverlay): PayrollStore => ({ ...s, people });
export function keptOf(s: PayrollStore): PayrollStore {
  const out = { ...s };
  delete out.people;
  return out;
}

export const EMPTY_PAYROLL: PayrollStore = {
  v: 1,
  months: {},
  changes: { added: [], edits: {}, deleted: [] },
  salaries: [],
  groups: { added: [], edits: {}, deleted: [] },
  components: [],
  roles: [],
  seq: 0,
  staff: [],
  left: {},
};

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === "string";
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const list = <T>(v: unknown, ok: (x: unknown) => x is T): T[] => (Array.isArray(v) ? v.filter(ok) : []);

const isLine = (v: unknown): v is { name: string; cents: number } => isObj(v) && isStr(v.name) && isNum(v.cents);
const isComponent = (v: unknown): v is Component =>
  isObj(v) && isStr(v.name) && (v.type === "earning" || v.type === "deduction") && (v.value === "fixed" || v.value === "percent") && isNum(v.amount);
const isEmployee = (v: unknown): v is Employee =>
  isObj(v) && isStr(v.id) && isStr(v.name) && isDayKey(v.joined) && (v.left === null || isDayKey(v.left)) && isStr(v.startRole) && isNum(v.startMonthly) && isNum(v.bonus);
const isGroup = (v: unknown): v is SalaryGroup => isObj(v) && isStr(v.id) && isStr(v.name) && Array.isArray(v.components) && v.components.every(isComponent);
const isChange = (v: unknown): v is Change =>
  isObj(v) &&
  isStr(v.id) &&
  isStr(v.employee) &&
  CHANGE_TYPES.includes(v.type as ChangeType) &&
  isDayKey(v.date) &&
  isStr(v.from) &&
  (v.to === null || isStr(v.to)) &&
  isNum(v.ctc) &&
  typeof v.applyCtc === "boolean" &&
  typeof v.applyDesignation === "boolean" &&
  isStr(v.description);
const isSalary = (v: unknown): v is SalaryEdit =>
  isObj(v) && isStr(v.employee) && isMonthKey(v.from) && isStr(v.group) && isNum(v.ctc) && isNum(v.bonus) && isNum(v.at);
const isRole = (v: unknown): v is Role => isObj(v) && isStr(v.name) && isStr(v.department) && isStr(v.level) && Array.isArray(v.band) && isStr(v.group);
const isEdit = (v: unknown): v is SlipEdit =>
  isObj(v) &&
  (v.basic === undefined || isNum(v.basic)) &&
  (v.bonus === undefined || isNum(v.bonus)) &&
  (v.earnings === undefined || (Array.isArray(v.earnings) && v.earnings.every(isLine))) &&
  (v.deductions === undefined || (Array.isArray(v.deductions) && v.deductions.every(isLine))) &&
  (v.additional === undefined || (Array.isArray(v.additional) && v.additional.every(isLine)));
const isPaid = (v: unknown): v is PaidRecord => isObj(v) && isDayKey(v.on) && isStr(v.account) && isStr(v.entry) && isNum(v.at) && isObj(v.slip);

function recordOf<T>(v: unknown, ok: (x: unknown) => x is T): Record<string, T> {
  if (!isObj(v)) return {};
  return Object.fromEntries(Object.entries(v).filter(([, x]) => ok(x))) as Record<string, T>;
}

/** What this browser holds, read safely: anything that doesn't fit is dropped, never thrown. */
export function payrollStoreOf(raw: unknown): PayrollStore {
  if (!isObj(raw) || raw.v !== 1) return EMPTY_PAYROLL;
  const months: Record<MonthKey, MonthRecord> = {};
  if (isObj(raw.months))
    for (const [m, r] of Object.entries(raw.months)) {
      if (!isMonthKey(m) || !isObj(r) || !isNum(r.at)) continue;
      months[m] = { at: r.at, edits: recordOf(r.edits, isEdit), paid: recordOf(r.paid, isPaid), deleted: list(r.deleted, isStr) };
    }
  const ch = isObj(raw.changes) ? raw.changes : {};
  const gr = isObj(raw.groups) ? raw.groups : {};
  return {
    v: 1,
    months,
    changes: { added: list(ch.added, isChange), edits: recordOf(ch.edits, isChange), deleted: list(ch.deleted, isStr) },
    salaries: list(raw.salaries, isSalary),
    groups: { added: list(gr.added, isGroup), edits: recordOf(gr.edits, isGroup), deleted: list(gr.deleted, isStr) },
    components: list(raw.components, isComponent),
    roles: list(raw.roles, isRole),
    seq: isNum(raw.seq) ? raw.seq : 0,
    staff: list(raw.staff, isEmployee),
    left: recordOf(raw.left, isDayKey),
  };
}

const worlds = new WeakMap<PayrollStore, World>();
/** The samples with the admin's own changes on top. */
export function worldOf(s: PayrollStore): World {
  const hit = worlds.get(s);
  if (hit) return hit;
  const deleted = new Set(s.changes.deleted);
  const changes = [...SAMPLE_CHANGES, ...s.changes.added].filter((c) => !deleted.has(c.id)).map((c) => s.changes.edits[c.id] ?? c);
  const goneGroups = new Set(s.groups.deleted);
  const allGroups = [...GROUPS, ...s.groups.added].map((g) => s.groups.edits[g.id] ?? g);
  const edits = s.people?.edits ?? {};
  const people = new Map<string, PersonFacts>();
  const employees = [...EMPLOYEES, ...s.staff].map((e) => {
    const edit = edits[e.id];
    if (edit) people.set(e.id, { name: edit.name, email: edit.email, crafts: edit.crafts, was: e.name });
    const left = s.left[e.id] && (!e.left || s.left[e.id] < e.left) ? s.left[e.id] : e.left;
    const name = edit?.name?.trim() || e.name;
    return left === e.left && name === e.name ? e : { ...e, name, left };
  });
  const w: World = {
    employees,
    changes,
    salaries: s.salaries,
    groups: allGroups.filter((g) => !goneGroups.has(g.id)),
    goneGroups: allGroups.filter((g) => goneGroups.has(g.id)),
    roles: [...ROLES, ...s.roles],
    people,
    leave: s.people?.leave,
  };
  worlds.set(s, w);
  return w;
}

// ── Payslips as the Payroll list shows them ─────────────────────────────────

export type SlipStatus = "generated" | "paid";
export const SLIP_STATUS_WORD: Record<SlipStatus, string> = { generated: "Generated", paid: "Paid" };

export type ShownSlip = Slip & {
  status: SlipStatus;
  paidOn: DayKey | null;
  account: string | null;
  /** Paid by the books on the month's last day (a month that ended before the admin generated it). */
  byBooks: boolean;
  /** The Journal entry a payment made here posted. */
  entry: string | null;
  edited: boolean;
};

/** Has a month's payroll been made: paid by the books, or generated here. */
export const isGenerated = (s: PayrollStore, m: MonthKey, today: DayKey) => !!s.months[m] || isPaidMonth(m, today);

/** A month's payslips, or null when it hasn't been generated yet. A month that ended before the admin
 *  generated it was paid by the books on the salaries as they stood on its last day. */
export function monthSlipsOf(s: PayrollStore, m: MonthKey, today: DayKey): ShownSlip[] | null {
  const r = s.months[m];
  if (!r) {
    if (!isPaidMonth(m, today)) return null;
    return slipsOf(m, worldOf(s)).map((x) => ({ ...x, status: "paid", paidOn: monthEndOf(m), account: CASH, byBooks: true, entry: null, edited: false }));
  }
  const w = worldOf(s);
  const gone = new Set(r.deleted);
  const out: ShownSlip[] = [];
  for (const e of w.employees) {
    if (gone.has(e.id)) continue;
    const paid = r.paid[e.id];
    if (paid) {
      out.push({ ...paid.slip, status: "paid", paidOn: paid.on, account: paid.account, byBooks: false, entry: paid.entry, edited: !!r.edits[e.id] });
      continue;
    }
    const x = slipOf(e, m, w, r.edits[e.id]);
    if (x) out.push({ ...x, status: "generated", paidOn: null, account: null, byBooks: false, entry: null, edited: !!r.edits[e.id] });
  }
  return out;
}

const generatedOf = new WeakMap<PayrollStore, ReadonlyMap<MonthKey, GeneratedMonth>>();
/** The months the books leave to the admin: a payroll the admin generated replaces the books' own month-end
 *  payment. The Journal books what its payslips come to, once, on the day it was generated (in the month),
 *  and the payments clear it. */
export function generatedMonthsOf(s: PayrollStore): ReadonlyMap<MonthKey, GeneratedMonth> {
  const hit = generatedOf.get(s);
  if (hit) return hit;
  const out = new Map<MonthKey, GeneratedMonth>();
  for (const [m, r] of Object.entries(s.months)) {
    const slips = monthSlipsOf(s, m, monthEndOf(m)) ?? [];
    const at = dayKey(r.at);
    const day = at < monthStartOf(m) ? monthStartOf(m) : at > monthEndOf(m) ? monthEndOf(m) : at;
    out.set(m, {
      day,
      count: slips.length,
      gross: slips.reduce((a, x) => a + x.gross, 0),
      net: slips.reduce((a, x) => a + x.net, 0),
      payments: new Set(Object.values(r.paid).map((p) => p.entry)),
    });
  }
  generatedOf.set(s, out);
  return out;
}

/** Why a month can't be generated, or null when it can: a month with payslips already, or one to come. */
export function generateBlockOf(s: PayrollStore, m: MonthKey, today: DayKey): string | null {
  if (isPaidMonth(m, today) && !s.months[m]) return `${monthWords(m)} was paid on ${panelDayWords(monthEndOf(m))}.`;
  if (s.months[m]) return `${monthWords(m)}'s payroll is already generated.`;
  if (m > monthKeyOf(today)) return `${monthWords(m)} hasn't started yet.`;
  return null;
}

/** What Generate makes, before it's made: every person working in the month, and what they're paid. */
export function generatePreviewOf(s: PayrollStore, m: MonthKey): { count: number; net: number; gross: number } {
  const slips = slipsOf(m, worldOf(s));
  return { count: slips.length, net: slips.reduce((a, x) => a + x.net, 0), gross: slips.reduce((a, x) => a + x.gross, 0) };
}

export const withGenerated = (s: PayrollStore, m: MonthKey, at: number): PayrollStore => ({
  ...s,
  months: { ...s.months, [m]: { at, edits: {}, paid: {}, deleted: [] } },
});

/** Why a payslip can't be edited or deleted, or null. */
export function slipLockOf(x: ShownSlip): string | null {
  if (x.byBooks) return `Paid on ${panelDayWords(x.paidOn as DayKey)} by the books. A paid payslip stays as it was paid.`;
  if (x.status === "paid") return `Paid on ${panelDayWords(x.paidOn as DayKey)}. A paid payslip stays as it was paid.`;
  return null;
}

export function withSlipEdit(s: PayrollStore, m: MonthKey, employee: string, edit: SlipEdit): PayrollStore {
  const r = s.months[m];
  if (!r) return s;
  return { ...s, months: { ...s.months, [m]: { ...r, edits: { ...r.edits, [employee]: edit } } } };
}

export function withSlipDeleted(s: PayrollStore, m: MonthKey, employee: string): PayrollStore {
  const r = s.months[m];
  if (!r) return s;
  return { ...s, months: { ...s.months, [m]: { ...r, deleted: [...r.deleted, employee] } } };
}

export function withSlipPaid(s: PayrollStore, m: MonthKey, employee: string, paid: PaidRecord): PayrollStore {
  const r = s.months[m];
  if (!r) return s;
  return { ...s, months: { ...s.months, [m]: { ...r, paid: { ...r.paid, [employee]: paid } } } };
}

/** The Journal's Expense a payslip paid here posts: the gross from the bank account picked (net to the
 *  person, income tax and provident fund to the tax office and the PF trust). */
export function payEntryOf(x: Slip, on: DayKey, account: string, at: number): StoredEntry {
  const form: ExpenseForm = {
    kind: "expense",
    payee: PAYROLL_PAYEE,
    paymentAccount: account,
    date: on,
    method: "Bank transfer",
    ref: x.id,
    tax: "none",
    lines: [
      {
        category: SALARIES_PAYABLE,
        description: `Salary, ${monthWords(x.month)}: ${x.name}, ${money(x.net)} net`,
        amount: (x.gross / 100).toFixed(2),
      },
    ],
    memo: `Payslip ${x.id} paid from Payroll. ${money(x.gross - x.net)} of it is income tax and provident fund, sent to the tax office and the PF trust.`,
    files: [],
  };
  return savedEntry(form, "post", at, null);
}

/** Why a payment can't be made yet, or null: the date and the bank account (the Figma's AFTER frame: both
 *  are needed). The date is in the payslip's month or after it, and not after today. */
export function payProblemOf(on: DayKey | "", account: string | null, m: MonthKey, today: DayKey): { date?: string; account?: string } | null {
  const p: { date?: string; account?: string } = {};
  if (!on) p.date = "Pick the day it was paid.";
  else if (on < monthStartOf(m)) p.date = `Pick a day in ${monthWords(m)} or after it.`;
  else if (on > today) p.date = "Pick today or a day before it.";
  // The payment is a Journal entry, so its day can't be in a closed month.
  else {
    const closed = closedWords(on, today);
    if (closed) p.date = closed;
  }
  if (!account) p.account = "Pick the bank account it was paid from.";
  return p.date || p.account ? p : null;
}

// ── Money in an Edit Payroll form ───────────────────────────────────────────

/** "$1,234.50" ↔ cents. Whole dollars and cents, no minus. */
export function centsOf(text: string): number | null {
  const t = text.replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  return Math.round(Number(t) * 100);
}
export const amountText = (cents: number) => (cents / 100).toFixed(2).replace(/\.00$/, "");

// ── Changes (Incr & Promotion) ──────────────────────────────────────────────

/** The first month not yet paid for someone: the month we're in, unless its payslip is paid already. */
export function firstOpenMonthOf(s: PayrollStore, employee: string, today: DayKey): MonthKey {
  let m = monthKeyOf(today);
  for (;;) {
    const r = s.months[m];
    const paid = r ? !!r.paid[employee] : isPaidMonth(m, today);
    if (!paid) return m;
    m = shiftMonthKey(m, 1);
  }
}

/** Why a change can't be edited or deleted, or null: one dated in a month already paid stays. */
export function changeLockOf(s: PayrollStore, c: Change, today: DayKey): string | null {
  const open = firstOpenMonthOf(s, c.employee, today);
  const m = monthKeyOf(c.date);
  if (m >= open) return null;
  return `Paid on the payslips since ${monthWords(m)}. Add a new change instead.`;
}

export type ChangeForm = {
  type: ChangeType;
  employee: string | null;
  to: string | null;
  ctc: string;
  date: DayKey | "";
  applyCtc: boolean;
  applyDesignation: boolean;
  description: string;
};

export const DESCRIPTION_MAX = 500;

export const emptyChangeForm = (type: ChangeType = "increment"): ChangeForm => ({
  type,
  employee: null,
  to: null,
  ctc: "",
  date: "",
  applyCtc: false,
  applyDesignation: false,
  description: "",
});

export const changeFormOf = (c: Change): ChangeForm => ({
  type: c.type,
  employee: c.employee,
  to: c.to,
  ctc: MOVES_CTC.has(c.type) ? amountText(c.ctc) : "",
  date: c.date,
  applyCtc: c.applyCtc,
  applyDesignation: c.applyDesignation,
  description: c.description,
});

/** Someone's pay on a day (before a change dated then): their designation and Annual CTC. */
export function payBeforeOf(s: PayrollStore, employee: string, day: DayKey, skip?: string): { role: string; ctc: number } {
  const e = employeeIn(worldOf(s), employee);
  if (!e) return { role: "", ctc: 0 };
  const w = worldOf(s);
  const without: World = skip ? { ...w, changes: w.changes.filter((c) => c.id !== skip) } : w;
  const p = payOf(e, monthKeyOf(addDays(monthStartOf(monthKeyOf(day)), -1)), without);
  return { role: p.role, ctc: p.ctc };
}

export type ChangeProblems = Partial<Record<"employee" | "to" | "ctc" | "date" | "description", string>>;

/** What's missing or wrong in an Incr & Promotion form, field by field. */
export function changeProblemsOf(s: PayrollStore, f: ChangeForm, today: DayKey, editing?: Change): ChangeProblems {
  const p: ChangeProblems = {};
  const e = f.employee ? employeeIn(worldOf(s), f.employee) : null;
  if (!e) p.employee = "Pick the person.";
  else if (e.left && e.left < today) p.employee = `${e.name} left IDEEZA on ${panelDayWords(e.left)}.`;
  if (!f.date) p.date = "Pick the day it takes effect.";
  else if (e) {
    const open = firstOpenMonthOf(s, e.id, today);
    if (monthKeyOf(f.date) < open) p.date = `Pick a day in ${monthWords(open)} or later: earlier payslips are paid.`;
    else if (f.date > addDays(today, 366)) p.date = "Pick a day within the next year.";
  }
  // What they have before it: on its date, or, before a date is picked, at the first month not yet paid (as the form says).
  const before = e ? payBeforeOf(s, e.id, f.date || monthStartOf(firstOpenMonthOf(s, e.id, today)), editing?.id) : null;
  if (MOVES_DESIGNATION.has(f.type)) {
    if (!f.to) p.to = f.type === "promotion" || f.type === "incr-promotion" ? "Pick the designation they move up to." : "Pick the designation they move to.";
    else if (before && f.to === before.role) p.to = `${e?.name} is a ${before.role} already.`;
  }
  if (MOVES_CTC.has(f.type)) {
    const c = centsOf(f.ctc);
    if (c === null || c <= 0) p.ctc = "Type the new Annual CTC, like 9,600.";
    else if (before && (f.type === "increment" || f.type === "incr-promotion") && c <= before.ctc)
      p.ctc = `An increment is more than their ${money(before.ctc)} a year now.`;
    else if (before && (f.type === "decrement" || f.type === "decr-demotion") && c >= before.ctc)
      p.ctc = `A decrement is less than their ${money(before.ctc)} a year now.`;
  }
  if (f.description.length > DESCRIPTION_MAX) p.description = `Keep it to ${DESCRIPTION_MAX} characters.`;
  return p;
}

export function changeOfForm(s: PayrollStore, f: ChangeForm, id: string): Change {
  const before = payBeforeOf(s, f.employee as string, f.date as DayKey, id);
  return {
    id,
    employee: f.employee as string,
    type: f.type,
    date: f.date as DayKey,
    from: before.role,
    to: MOVES_DESIGNATION.has(f.type) ? f.to : null,
    ctc: MOVES_CTC.has(f.type) ? (centsOf(f.ctc) as number) : before.ctc,
    applyCtc: MOVES_CTC.has(f.type) ? f.applyCtc : false,
    applyDesignation: MOVES_DESIGNATION.has(f.type) ? f.applyDesignation : false,
    description: f.description.trim(),
    added: true,
  };
}

export const nextChangeId = (s: PayrollStore) => `CHG-A${String(s.seq + 1).padStart(3, "0")}`;

export function withChange(s: PayrollStore, c: Change): PayrollStore {
  const isSample = SAMPLE_CHANGES.some((x) => x.id === c.id);
  if (isSample) return { ...s, changes: { ...s.changes, edits: { ...s.changes.edits, [c.id]: c } } };
  const has = s.changes.added.some((x) => x.id === c.id);
  return {
    ...s,
    seq: has ? s.seq : s.seq + 1,
    changes: { ...s.changes, added: has ? s.changes.added.map((x) => (x.id === c.id ? c : x)) : [...s.changes.added, c] },
  };
}

export const withChangeDeleted = (s: PayrollStore, id: string): PayrollStore => ({
  ...s,
  changes: { ...s.changes, deleted: [...s.changes.deleted, id] },
});

/** Every change, newest first. */
export function changesShownOf(s: PayrollStore): Change[] {
  return [...worldOf(s).changes].sort((a, b) => (a.date > b.date ? -1 : a.date < b.date ? 1 : a.id > b.id ? -1 : 1));
}

/** What a change does to the payslips, in words. */
export function effectWordsOf(c: Change): string {
  const m = monthWords(monthKeyOf(c.date));
  const ctc = c.applyCtc && MOVES_CTC.has(c.type);
  const role = c.applyDesignation && MOVES_DESIGNATION.has(c.type);
  if (ctc && role) return `Paid as ${c.to} on ${money(c.ctc)} a year from the ${m} payslip.`;
  if (ctc) return `Paid ${money(c.ctc)} a year from the ${m} payslip.`;
  if (role) return `${c.to} from the ${m} payslip.`;
  return "Kept as a record only: the payslips don't change.";
}

// ── Employee Salaries ────────────────────────────────────────────────────────

export type EmployeeRow = {
  employee: Employee;
  designation: string;
  department: string;
  group: string;
  groupName: string;
  components: string[];
  ctc: number;
  bonus: number;
  basic: number;
  net: number;
  /** Working here, left IDEEZA, or hired and not joined yet. */
  status: "active" | "inactive" | "joining";
};

/** Everyone, with what they're paid now (the month we're in; someone who left, their last month). */
export function employeeRowsOf(s: PayrollStore, today: DayKey): EmployeeRow[] {
  const w = worldOf(s);
  const now = monthKeyOf(today);
  return w.employees.map((e) => {
    const m = e.left && e.left < today ? monthKeyOf(e.left) : now;
    const pay = payOf(e, m, w);
    const g = w.groups.find((x) => x.id === pay.group) ?? null;
    const split = splitOf(pay.ctc, pay.bonus, g);
    return {
      employee: e,
      designation: pay.role,
      department: roleIn(w, pay.role)?.department ?? "",
      group: pay.group,
      groupName: g?.name ?? "No group",
      components: [...(g?.components.map((c) => c.name) ?? []), ...(pay.bonus > 0 ? ["Bonus"] : [])],
      ctc: pay.ctc,
      bonus: pay.bonus,
      basic: split.basic,
      net: split.net,
      status: e.left && e.left < today ? "inactive" : e.joined > today ? "joining" : "active",
    };
  });
}

export function withSalary(s: PayrollStore, edit: SalaryEdit): PayrollStore {
  return { ...s, salaries: [...s.salaries.filter((x) => !(x.employee === edit.employee && x.from === edit.from)), edit] };
}

// ── Salary groups ────────────────────────────────────────────────────────────

/** Who is in a group now: everyone working today whose pay is on it. */
export function membersOf(s: PayrollStore, group: string, today: DayKey): Employee[] {
  const w = worldOf(s);
  const m = monthKeyOf(today);
  return w.employees.filter((e) => (!e.left || e.left >= today) && e.joined <= today && payOf(e, m, w).group === group);
}

export const GROUP_NAME_MAX = 40;
export const COMPONENT_NAME_MAX = 40;

export type ComponentRow = { name: string; type: Component["type"] | null; value: Component["value"] | null; amount: string };

/** What's wrong in a group's form: its name and each component row. */
export function groupProblemsOf(
  s: PayrollStore,
  name: string,
  rows: readonly ComponentRow[],
  editing: string | null,
): { name?: string; rows: Partial<Record<"name" | "type" | "value" | "amount", string>>[]; list?: string } {
  const w = worldOf(s);
  const out: ReturnType<typeof groupProblemsOf> = { rows: rows.map(() => ({})) };
  const n = name.trim();
  if (!n) out.name = "Type the group's name.";
  else if (n.length > GROUP_NAME_MAX) out.name = `Keep it to ${GROUP_NAME_MAX} characters.`;
  else if (w.groups.some((g) => g.id !== editing && g.name.toLowerCase() === n.toLowerCase())) out.name = `There's a group called ${n} already.`;
  if (rows.length === 0) out.list = "Add at least one salary component.";
  const seen = new Set<string>();
  rows.forEach((r, i) => {
    const p = out.rows[i];
    const rn = r.name.trim();
    if (!rn) p.name = "Name it.";
    else if (seen.has(rn.toLowerCase())) p.name = "Named twice.";
    seen.add(rn.toLowerCase());
    if (!r.type) p.type = "Pick one.";
    if (!r.value) p.value = "Pick one.";
    const a = r.value === "percent" ? Number(r.amount.replace(/[%\s]/g, "")) : centsOf(r.amount);
    if (r.amount.trim() === "" || a === null || !Number.isFinite(a) || a <= 0) p.amount = "Type an amount.";
    else if (r.value === "percent" && (a as number) > 100) p.amount = "100% at most.";
  });
  return out;
}
export const groupHasProblems = (p: ReturnType<typeof groupProblemsOf>) => !!p.name || !!p.list || p.rows.some((r) => Object.keys(r).length > 0);

export const componentOfRow = (r: ComponentRow): Component => ({
  name: r.name.trim(),
  type: r.type as Component["type"],
  value: r.value as Component["value"],
  amount: r.value === "percent" ? Math.round(Number(r.amount.replace(/[%\s]/g, "")) * 100) : (centsOf(r.amount) as number),
});
export const rowOfComponent = (c: Component): ComponentRow => ({
  name: c.name,
  type: c.type,
  value: c.value,
  amount: c.value === "percent" ? String(c.amount / 100) : amountText(c.amount),
});

/** Save a group. `from`: an edit pays from this month on; the months paid before it keep what they had. */
export function withGroup(s: PayrollStore, group: SalaryGroup, from?: MonthKey): PayrollStore {
  const was = [...GROUPS, ...s.groups.added].map((x) => s.groups.edits[x.id] ?? x).find((x) => x.id === group.id);
  const g: SalaryGroup = was && from ? { ...group, from, before: was.from === from ? was.before : was } : group;
  if (GROUPS.some((x) => x.id === g.id)) return { ...s, groups: { ...s.groups, edits: { ...s.groups.edits, [g.id]: g } } };
  const has = s.groups.added.some((x) => x.id === g.id);
  return { ...s, groups: { ...s.groups, added: has ? s.groups.added.map((x) => (x.id === g.id ? g : x)) : [...s.groups.added, { ...g, added: true }] } };
}
export const withGroupDeleted = (s: PayrollStore, id: string): PayrollStore => ({ ...s, groups: { ...s.groups, deleted: [...s.groups.deleted, id] } });
export const groupIdOf = (name: string, s: PayrollStore) =>
  `group-${name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")}-${s.seq + 1}`;

export const withComponent = (s: PayrollStore, c: Component): PayrollStore => ({ ...s, components: [...s.components, c] });

export const DESIGNATION_MAX = 40;
export function designationProblemOf(s: PayrollStore, name: string): string | null {
  const n = name.trim();
  if (!n) return "Type the designation.";
  if (n.length > DESIGNATION_MAX) return `Keep it to ${DESIGNATION_MAX} characters.`;
  if (worldOf(s).roles.some((r) => r.name.toLowerCase() === n.toLowerCase())) return `${n} is on the list already.`;
  return null;
}
/** A new designation sits in the department of the person it was made for, on their salary group. */
export function withDesignation(s: PayrollStore, name: string, like: Role | null): PayrollStore {
  const r: Role = {
    name: name.trim(),
    department: like?.department ?? "Administration",
    level: like?.level ?? "mid",
    band: [0, 0],
    group: like?.group ?? "admin",
    added: true,
  };
  return { ...s, roles: [...s.roles, r] };
}

// ── Words and files ──────────────────────────────────────────────────────────

/** "24-Apr-2024", the Figma's form for a day in a list. */
export { panelDayWords as dayWords };
export { money as centsWords };
export const CHANGE_TITLE = (t: ChangeType) => CHANGE_WORD[t];

export type ExportKind = "pdf" | "csv" | "xlsx";

/** A list as a file: the rows shown, the columns the table has. */
export function tableFileOf(
  heads: readonly string[],
  rows: readonly (readonly Cell[])[],
  kind: ExportKind,
  title: string,
  widths: readonly number[],
): Uint8Array {
  if (kind === "csv") return new TextEncoder().encode(csvOf([heads, ...rows]));
  if (kind === "xlsx") return xlsxOf([heads, ...rows], title.slice(0, 31), new Date());
  const cols: PdfColumn[] = heads.map((h, i) => [h, widths[i] ?? 90, typeof rows[0]?.[i] === "number"]);
  const body: PdfRow[] = rows.slice(0, 1000).map((r) => ({ cells: r.map(String) }));
  return pdfOf(cols, body, title, "Nothing to list.");
}

/** A payslip as a one-page PDF (Payroll Slip). */
export function payslipPdfOf(x: ShownSlip): Uint8Array {
  const rows: PdfRow[] = [
    { cells: ["Payslip", x.id] },
    { cells: ["Month", monthWords(x.month)] },
    { cells: ["Employee", `${x.name} · ${x.employee}`] },
    { cells: ["Designation", `${x.designation}, ${x.department}`] },
    { cells: ["Salary group", x.groupName] },
    {
      cells: [
        "Days",
        `${x.days.working} working · ${x.days.present} present · ${x.days.paidLeave} paid leave · ${x.days.unpaidLeave} unpaid leave · ${x.days.holidays} holidays`,
      ],
    },
    { cells: ["Earnings", ""], bold: true },
    ...x.earnings.map((l) => ({ cells: [`  ${l.name}`, money(l.cents)] })),
    ...(x.additional.length
      ? [{ cells: ["Additional earnings", ""], bold: true }, ...x.additional.map((l) => ({ cells: [`  ${l.name}`, money(l.cents)] }))]
      : []),
    { cells: ["Deductions", ""], bold: true },
    ...x.deductions.map((l) => ({ cells: [`  ${l.name}`, `-${money(l.cents)}`] })),
    { cells: ["Net Salary", money(x.net)], bold: true },
    { cells: ["Status", x.status === "paid" ? `Paid on ${panelDayWords(x.paidOn as DayKey)} from ${x.account}` : "Generated, not paid yet"] },
  ];
  return pdfOf(
    [
      ["", 150],
      ["", 490],
    ],
    rows,
    `IDEEZA · Payslip ${x.id} · ${monthWords(x.month)}`,
    "",
  );
}
export const payslipNameOf = (x: Slip) => `ideeza-payslip-${x.id.toLowerCase()}.pdf`;

/** The payslip a change first shows on (the month of its date), if it's been made. */
export function slipOfChange(s: PayrollStore, c: Change, today: DayKey): ShownSlip | null {
  const m = monthKeyOf(c.date);
  return monthSlipsOf(s, m, today)?.find((x) => x.employee === c.employee) ?? null;
}

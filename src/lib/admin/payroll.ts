// Super Admin › Finance › Payroll (Figma Super Admin V2 › "Payroll", 6083:129740): IDEEZA's own staff.
//
// One record feeds every page that shows them, so no two pages read two ways:
// - Payroll: each month's payslips (Generated, then Paid).
// - Incr & Promotion: every change to someone's pay or designation.
// - Employee Salaries: what each person is paid now. Salary Groups Settings: what a group's pay is made of.
// - The books' month-end salaries, Finance Analytics' payroll cost and the Dashboard's head counts are
//   worked out from the same payslips.
// - Members Manage's tracked hours, calendar and leave are the payslips' own days (monthDaysOf).
//
// The staff (Prototype only, sample people): the Dashboard's 9 teams, one department each, and 300 people
// working today. That is 9 department heads, 200 technicians, 23 super technicians and 68 people in the
// offices. Another 26 have left. They joined over the two years since launch, more of them as IDEEZA grew.
// Salaries are in US dollars, sized for a team in Dhaka (the Figma's banks are Bangladeshi).
//
// Pay: a person has an Annual CTC (cost to company, 12 times a month's earnings) and a salary group.
// The group's components split the CTC into a Basic Salary and allowances. A component is Fixed (dollars a
// month) or a Basic Percent (a share of the basic). The group's deductions (income tax, provident fund)
// come off what is earned. On each work anniversary most people get an increment. Some are promoted, a
// few get a decrement or are moved down. Every change on Incr & Promotion is one of those.
//
// A month's payslip: the days in it (Sunday to Thursday are working days; Bangladesh's public holidays and
// leave come off), the earnings pro rata for a month someone joined or left, a day's pay off for each
// unpaid leave, and the group's deductions. Every month that has ended was paid on its last day from Cash
// in Bank. The month we are in waits for the admin to Generate it.
//
// Pure: money in whole cents, days as "YYYY-MM-DD", months as "YYYY-MM". The admin's own changes are
// layered on by payroll-actions.ts as a World. Relative imports only (node:test loads this).

import { addDays, dateOf, daysIn, type DayKey } from "../blog/date-range";
import { LAUNCH, changeOf, slicesOf, unit, type PartsFigures } from "./dashboard-data";

// ── Months ───────────────────────────────────────────────────────────────────

/** A calendar month, "2026-12". */
export type MonthKey = string;

export const monthKeyOf = (d: DayKey): MonthKey => d.slice(0, 7);
export const monthStartOf = (m: MonthKey): DayKey => `${m}-01`;
const yearMonth = (m: MonthKey) => ({ year: Number(m.slice(0, 4)), month: Number(m.slice(5, 7)) - 1 });
export const daysInMonth = (m: MonthKey) => daysIn(yearMonth(m));
export const monthEndOf = (m: MonthKey): DayKey => `${m}-${String(daysInMonth(m)).padStart(2, "0")}`;
export function shiftMonthKey(m: MonthKey, n: number): MonthKey {
  const { year, month } = yearMonth(m);
  const t = year * 12 + month + n;
  return `${Math.floor(t / 12)}-${String((((t % 12) + 12) % 12) + 1).padStart(2, "0")}`;
}
const MONTH_LONG = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" });
/** "December 2026". */
export const monthWords = (m: MonthKey) => MONTH_LONG.format(dateOf(monthStartOf(m)));
export const isMonthKey = (s: unknown): s is MonthKey => typeof s === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);

export const LAUNCH_MONTH: MonthKey = monthKeyOf(LAUNCH);

/** Every payroll month from the one we are in back to launch, newest first. */
export function payrollMonthsOf(today: DayKey): MonthKey[] {
  const out: MonthKey[] = [];
  for (let m = monthKeyOf(today); m >= LAUNCH_MONTH; m = shiftMonthKey(m, -1)) out.push(m);
  return out;
}

/** A month the books have already paid: it ended on or before today (the books pay salaries on a
 *  month's last day). */
export const isPaidMonth = (m: MonthKey, today: DayKey) => monthEndOf(m) <= today;

// ── Calendar: working days and holidays ───────────────────────────────────────

/** Bangladesh's public holidays on IDEEZA's calendar (sample dates; Eid and Puja move each year). */
const HOLIDAYS: Readonly<Record<string, string>> = {
  "2025-02-21": "Shaheed Day",
  "2025-03-26": "Independence Day",
  "2025-03-31": "Eid al-Fitr",
  "2025-04-01": "Eid al-Fitr",
  "2025-04-02": "Eid al-Fitr",
  "2025-04-14": "Pohela Boishakh",
  "2025-05-01": "May Day",
  "2025-06-08": "Eid al-Adha",
  "2025-06-09": "Eid al-Adha",
  "2025-07-06": "Ashura",
  "2025-09-04": "Eid-e-Miladunnabi",
  "2025-10-02": "Durga Puja",
  "2025-12-16": "Victory Day",
  "2025-12-25": "Christmas Day",
  "2026-02-04": "Shab-e-Barat",
  "2026-02-22": "Shaheed Day",
  "2026-03-22": "Eid al-Fitr",
  "2026-03-23": "Eid al-Fitr",
  "2026-03-26": "Independence Day",
  "2026-04-14": "Pohela Boishakh",
  "2026-05-27": "Eid al-Adha",
  "2026-05-28": "Eid al-Adha",
  "2026-06-25": "Ashura",
  "2026-08-25": "Eid-e-Miladunnabi",
  "2026-10-21": "Durga Puja",
  "2026-12-16": "Victory Day",
  "2026-12-24": "Christmas Day",
  "2027-02-21": "Shaheed Day",
  "2027-03-10": "Eid al-Fitr",
  "2027-03-11": "Eid al-Fitr",
  "2027-03-25": "Independence Day",
};
export const holidayOf = (d: DayKey): string | null => HOLIDAYS[d] ?? null;

/** Friday and Saturday are the weekend; Sunday to Thursday are worked. */
const isWeekday = (d: DayKey) => {
  const w = dateOf(d).getDay();
  return w !== 5 && w !== 6;
};
/** A day IDEEZA works: Sunday to Thursday and not a public holiday. */
export const isWorkday = (d: DayKey) => isWeekday(d) && !HOLIDAYS[d];
export const HOURS_A_DAY = 8;

function workdaysIn(from: DayKey, to: DayKey): { working: number; holidays: number } {
  let working = 0;
  let holidays = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    if (!isWeekday(d)) continue;
    if (HOLIDAYS[d]) holidays += 1;
    else working += 1;
  }
  return { working, holidays };
}

// ── Departments, designations, salary groups ─────────────────────────────────

/** The Dashboard's 9 teams. */
export const DEPARTMENTS = [
  "UX Design",
  "Frontend Development",
  "Backend Development",
  "Engineering",
  "Research",
  "Operations",
  "Administration",
  "Legal & Finance",
  "Technical Support",
] as const;

export type Level = "junior" | "mid" | "senior" | "head";
export const LEVEL_WORD: Record<Level, string> = { junior: "Junior", mid: "Mid", senior: "Senior", head: "Senior" };

/** A designation: its department, level, the monthly CTC it is hired at (dollars, low and high), its
 *  salary group, and the designation a promotion leads to. */
export type Role = { name: string; department: string; level: Level; band: readonly [number, number]; group: string; next?: string; added?: true };

export const SUPER_ADMIN = "super-admin";
export const ADMIN = "admin";
export const SUPER_TECHNICIAN = "super-technician";
export const TECHNICIAN = "technician";
export const FREELANCE = "freelance";

export const TECHNICIAN_ROLE = "Technician";
export const SUPER_TECHNICIAN_ROLE = "Super Technician";

export const ROLES: readonly Role[] = [
  { name: "Jr. Product Designer", department: "UX Design", level: "junior", band: [320, 420], group: ADMIN, next: "Product Designer" },
  { name: "Product Designer", department: "UX Design", level: "mid", band: [600, 820], group: ADMIN, next: "Sr. Product Designer" },
  { name: "Sr. Product Designer", department: "UX Design", level: "senior", band: [1000, 1350], group: ADMIN },
  { name: "Head of Design", department: "UX Design", level: "head", band: [2100, 2500], group: SUPER_ADMIN },
  { name: "Jr. Frontend Developer", department: "Frontend Development", level: "junior", band: [380, 480], group: ADMIN, next: "Frontend Developer" },
  { name: "Frontend Developer", department: "Frontend Development", level: "mid", band: [680, 900], group: ADMIN, next: "Sr. Frontend Developer" },
  { name: "Sr. Frontend Developer", department: "Frontend Development", level: "senior", band: [1150, 1550], group: ADMIN },
  { name: "Head of Frontend", department: "Frontend Development", level: "head", band: [2300, 2700], group: SUPER_ADMIN },
  { name: "Jr. Backend Developer", department: "Backend Development", level: "junior", band: [400, 500], group: ADMIN, next: "Backend Developer" },
  { name: "Backend Developer", department: "Backend Development", level: "mid", band: [700, 950], group: ADMIN, next: "Sr. Backend Developer" },
  { name: "Sr. Backend Developer", department: "Backend Development", level: "senior", band: [1200, 1600], group: ADMIN },
  { name: "Head of Backend", department: "Backend Development", level: "head", band: [2400, 2800], group: SUPER_ADMIN },
  { name: "Jr. Electrical Engineer", department: "Engineering", level: "junior", band: [380, 480], group: ADMIN, next: "Electrical Engineer" },
  { name: "Electrical Engineer", department: "Engineering", level: "mid", band: [650, 880], group: ADMIN, next: "Sr. Electrical Engineer" },
  { name: "Sr. Electrical Engineer", department: "Engineering", level: "senior", band: [1100, 1450], group: ADMIN },
  { name: "Head of Engineering", department: "Engineering", level: "head", band: [2300, 2700], group: SUPER_ADMIN },
  { name: "Research Analyst Assistant", department: "Research", level: "junior", band: [300, 380], group: ADMIN, next: "Research Analyst" },
  { name: "Research Analyst", department: "Research", level: "mid", band: [600, 800], group: ADMIN, next: "Research Scientist" },
  { name: "Research Scientist", department: "Research", level: "senior", band: [1000, 1400], group: ADMIN },
  { name: "Head of Research", department: "Research", level: "head", band: [2200, 2600], group: SUPER_ADMIN },
  { name: "Supply Chain Analyst", department: "Operations", level: "mid", band: [550, 750], group: ADMIN },
  { name: "Facility Manager", department: "Operations", level: "mid", band: [600, 780], group: ADMIN },
  { name: "Operations Manager", department: "Operations", level: "head", band: [1800, 2200], group: SUPER_ADMIN },
  { name: "Admin Assistant", department: "Administration", level: "junior", band: [250, 330], group: ADMIN, next: "Office Administrator" },
  { name: "Office Administrator", department: "Administration", level: "mid", band: [400, 550], group: ADMIN },
  { name: "HRM", department: "Administration", level: "mid", band: [700, 950], group: ADMIN },
  { name: "Admin Manager", department: "Administration", level: "head", band: [1600, 2000], group: SUPER_ADMIN },
  { name: "Accountant", department: "Legal & Finance", level: "mid", band: [550, 750], group: ADMIN },
  { name: "Legal Advisor", department: "Legal & Finance", level: "senior", band: [1000, 1400], group: ADMIN },
  { name: "Finance Manager", department: "Legal & Finance", level: "head", band: [2000, 2400], group: SUPER_ADMIN },
  { name: TECHNICIAN_ROLE, department: "Technical Support", level: "junior", band: [160, 225], group: TECHNICIAN, next: SUPER_TECHNICIAN_ROLE },
  { name: SUPER_TECHNICIAN_ROLE, department: "Technical Support", level: "mid", band: [290, 400], group: SUPER_TECHNICIAN },
  { name: "Support Lead", department: "Technical Support", level: "head", band: [900, 1100], group: SUPER_ADMIN },
];

const ROLE_BY_NAME = new Map(ROLES.map((r) => [r.name, r]));
const PREVIOUS = new Map(ROLES.filter((r) => r.next).map((r) => [r.next as string, r.name]));

export type ComponentType = "earning" | "deduction";
export const COMPONENT_TYPE_WORD: Record<ComponentType, string> = { earning: "Earnings", deduction: "Deductions" };
export type ValueType = "fixed" | "percent";
export const VALUE_TYPE_WORD: Record<ValueType, string> = { fixed: "Fixed", percent: "Basic Percent" };

/** A part of a salary: Fixed amounts are cents a month; a Basic Percent is hundredths of a percent of the
 *  basic (5000 = 50%). */
export type Component = { name: string; type: ComponentType; value: ValueType; amount: number };

export type SalaryGroup = {
  id: string;
  name: string;
  components: Component[];
  added?: true;
  /** Changed by the admin: the first month it pays this way, and how it paid before that. */
  from?: MonthKey;
  before?: SalaryGroup;
};

const fixed = (name: string, type: ComponentType, dollars: number): Component => ({ name, type, value: "fixed", amount: dollars * 100 });
const percent = (name: string, type: ComponentType, pct: number): Component => ({ name, type, value: "percent", amount: pct * 100 });

/** The Figma's groups, as IDEEZA pays them. The Figma's second "Technician" row is the same group drawn twice. */
export const GROUPS: readonly SalaryGroup[] = [
  {
    id: SUPER_ADMIN,
    name: "Super Admin",
    components: [
      percent("House Rent Allowance", "earning", 50),
      percent("Medical Allowance", "earning", 10),
      fixed("Conveyance Allowance", "earning", 60),
      fixed("Special Allowance", "earning", 100),
      percent("Income Tax", "deduction", 10),
      percent("Provident Fund", "deduction", 10),
    ],
  },
  {
    id: ADMIN,
    name: "Admin",
    components: [
      percent("House Rent Allowance", "earning", 50),
      percent("Medical Allowance", "earning", 10),
      fixed("Conveyance Allowance", "earning", 30),
      percent("Income Tax", "deduction", 5),
      percent("Provident Fund", "deduction", 10),
      fixed("Professional Tax", "deduction", 2),
    ],
  },
  {
    id: SUPER_TECHNICIAN,
    name: "Super Technician",
    components: [
      percent("House Rent Allowance", "earning", 40),
      fixed("Medical Allowance", "earning", 25),
      fixed("Conveyance Allowance", "earning", 20),
      fixed("Dearness Allowance", "earning", 15),
      percent("Provident Fund", "deduction", 5),
    ],
  },
  {
    id: TECHNICIAN,
    name: "Technician",
    components: [
      percent("House Rent Allowance", "earning", 40),
      fixed("Medical Allowance", "earning", 15),
      fixed("Conveyance Allowance", "earning", 15),
      fixed("Dearness Allowance", "earning", 10),
      percent("Provident Fund", "deduction", 5),
    ],
  },
  {
    id: FREELANCE,
    name: "Freelance",
    components: [fixed("Commute Allowance", "earning", 20), percent("Income Tax", "deduction", 5)],
  },
];

/** Every component a group may be made of: the groups' own, one of each name. */
export function componentLibraryOf(groups: readonly SalaryGroup[], extra: readonly Component[] = []): Component[] {
  const seen = new Map<string, Component>();
  for (const c of [...groups.flatMap((g) => g.components), ...extra]) if (!seen.has(c.name.toLowerCase())) seen.set(c.name.toLowerCase(), c);
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
}

// ── People ───────────────────────────────────────────────────────────────────

export type Employee = {
  id: string;
  name: string;
  /** The day they started, and the last day they worked (null while they still work here). */
  joined: DayKey;
  left: DayKey | null;
  /** The designation they were hired as, and the monthly CTC they were hired at (cents). */
  startRole: string;
  startMonthly: number;
  /** A monthly bonus of their own, on top of the group's pay (cents; most have none). */
  bonus: number;
};

/** The day the samples are drawn for: who works here, and which changes have already taken effect.
 *  Changes after it are the upcoming ones. */
export const SAMPLE_DAY: DayKey = "2026-12-20";
/** The last day a sample change is dated: anniversaries up to it are listed, so the few upcoming ones are
 *  this month's (an admin enters a change shortly before it takes effect). */
const HORIZON: DayKey = "2026-12-31";

const FIRST = [
  "Arif",
  "Nusrat",
  "Rafiq",
  "Sadia",
  "Mahmud",
  "Imran",
  "Shirin",
  "Kamal",
  "Rumana",
  "Sabbir",
  "Nadia",
  "Fahim",
  "Tasnim",
  "Rakib",
  "Mitu",
  "Hasan",
  "Ayesha",
  "Farhan",
  "Lamia",
  "Rashed",
  "Tahmina",
  "Jubayer",
  "Sharmin",
  "Nayeem",
  "Afsana",
  "Riyad",
  "Sumaiya",
  "Ashik",
  "Mehnaz",
  "Shuvo",
  "Anika",
  "Rubel",
  "Tanjila",
  "Masud",
  "Purnima",
  "Habib",
  "Sanjida",
  "Faisal",
  "Moushumi",
  "Sohel",
  "Israt",
  "Biplob",
  "Nabila",
  "Kawsar",
  "Rokeya",
  "Sajid",
  "Fariha",
  "Jewel",
  "Shathi",
  "Mamun",
  "Liza",
  "Rasel",
  "Tania",
  "Arnob",
  "Priyanka",
  "Milon",
  "Sabrina",
  "Atik",
  "Nasrin",
  "Shafiq",
  "Dipa",
  "Raihan",
  "Munira",
  "Polash",
  "Sraboni",
  "Ehsan",
  "Taslima",
  "Ridwan",
  "Joya",
  "Shahin",
  "Ananya",
  "Kabir",
];
const LAST = [
  "Ahmed",
  "Hossain",
  "Rahman",
  "Islam",
  "Chowdhury",
  "Khan",
  "Uddin",
  "Sarker",
  "Das",
  "Roy",
  "Paul",
  "Haque",
  "Sheikh",
  "Talukder",
  "Bhuiyan",
  "Mondal",
  "Biswas",
  "Ghosh",
  "Saha",
  "Alam",
  "Siddique",
  "Miah",
  "Majumder",
  "Hasan",
  "Karim",
  "Kabir",
  "Akand",
  "Barua",
  "Dey",
  "Nath",
];

const HEADS = ROLES.filter((r) => r.level === "head").map((r) => r.name);

/** Who works here on the sample day, by designation (the Dashboard's 300: 9 heads, 200 technicians, 23
 *  super technicians, 68 in the offices). */
const TODAY_ROLES: readonly [string, number][] = [
  ...HEADS.map((h) => [h, 1] as [string, number]),
  [TECHNICIAN_ROLE, 200],
  [SUPER_TECHNICIAN_ROLE, 23],
  ["Jr. Product Designer", 2],
  ["Product Designer", 4],
  ["Sr. Product Designer", 2],
  ["Jr. Frontend Developer", 4],
  ["Frontend Developer", 5],
  ["Sr. Frontend Developer", 3],
  ["Jr. Backend Developer", 3],
  ["Backend Developer", 6],
  ["Sr. Backend Developer", 3],
  ["Jr. Electrical Engineer", 3],
  ["Electrical Engineer", 4],
  ["Sr. Electrical Engineer", 3],
  ["Research Analyst Assistant", 2],
  ["Research Analyst", 3],
  ["Research Scientist", 2],
  ["Supply Chain Analyst", 3],
  ["Facility Manager", 2],
  ["Admin Assistant", 2],
  ["Office Administrator", 2],
  ["HRM", 2],
  ["Accountant", 5],
  ["Legal Advisor", 3],
];

/** People who left, by the designation they left as. */
const LEFT_ROLES: readonly [string, number][] = [
  [TECHNICIAN_ROLE, 14],
  [SUPER_TECHNICIAN_ROLE, 2],
  ["Jr. Frontend Developer", 2],
  ["Backend Developer", 2],
  ["Product Designer", 1],
  ["Electrical Engineer", 1],
  ["Research Analyst", 1],
  ["Admin Assistant", 1],
  ["Accountant", 1],
  ["Supply Chain Analyst", 1],
];

const DAY_MS = 86400000;
const LAUNCH_T = dateOf(LAUNCH).getTime();
const SPAN_DAYS = Math.round((dateOf(addDays(SAMPLE_DAY, -5)).getTime() - LAUNCH_T) / DAY_MS);

/** A hiring day: a fifth of the team came in the first three weeks, the rest over the two years, more of
 *  them later as IDEEZA grew (density rising threefold over the span). */
function hiredOn(word: string): DayKey {
  const u = unit(`hire:${word}`);
  if (u < 0.2) return addDays(LAUNCH, Math.floor(unit(`hire-early:${word}`) * 21));
  const f = (u - 0.2) / 0.8;
  const x = (-1 + Math.sqrt(1 + 8 * f)) / 2;
  return addDays(LAUNCH, 21 + Math.floor(x * (SPAN_DAYS - 21)));
}

const roundTo5 = (dollars: number) => Math.round(dollars / 5) * 5;
const bandPay = (role: Role, word: string) => roundTo5(role.band[0] + (role.band[1] - role.band[0]) * unit(`band:${word}`)) * 100;

function anniversariesOf(joined: DayKey, until: DayKey): DayKey[] {
  const out: DayKey[] = [];
  const [y, m, d] = joined.split("-").map(Number);
  for (let n = 1; ; n += 1) {
    const day = Math.min(d, daysIn({ year: y + n, month: m - 1 }));
    const k = `${y + n}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    if (k > until) break;
    out.push(k);
  }
  return out;
}

// ── Changes (Incr & Promotion) ───────────────────────────────────────────────

export type ChangeType = "increment" | "promotion" | "incr-promotion" | "decrement" | "demotion" | "decr-demotion";
export const CHANGE_TYPES: readonly ChangeType[] = ["increment", "promotion", "incr-promotion", "decrement", "demotion", "decr-demotion"];
/** The Figma's words: the filter's and the forms' full names, and the list badges' short ones. */
export const CHANGE_WORD: Record<ChangeType, string> = {
  increment: "Increment",
  promotion: "Promotion",
  "incr-promotion": "Increment & Promotion",
  decrement: "Decrement",
  demotion: "Demotion",
  "decr-demotion": "Decrement & Demotion",
};
export const CHANGE_CHIP: Record<ChangeType, string> = {
  increment: "Increment",
  promotion: "Promotion",
  "incr-promotion": "Incr/Prom",
  decrement: "Decrement",
  demotion: "Demotion",
  "decr-demotion": "Decr/Demo",
};
export const isUp = (t: ChangeType) => t === "increment" || t === "promotion" || t === "incr-promotion";
/** Which types change the designation, and which change the Annual CTC. */
export const MOVES_DESIGNATION: ReadonlySet<ChangeType> = new Set(["promotion", "incr-promotion", "demotion", "decr-demotion"]);
export const MOVES_CTC: ReadonlySet<ChangeType> = new Set(["increment", "incr-promotion", "decrement", "decr-demotion"]);

/** One change to someone's pay or designation, from the month of its date. `ctc` is the Annual CTC it
 *  sets (cents; for a promotion alone, the one they had). `applyCtc` / `applyDesignation` are the forms'
 *  "Update Annual CTC" / "Update Designation": an unticked one is kept as a record only. */
export type Change = {
  id: string;
  employee: string;
  type: ChangeType;
  date: DayKey;
  from: string;
  to: string | null;
  ctc: number;
  applyCtc: boolean;
  applyDesignation: boolean;
  description: string;
  added?: true;
};

const pctWords = (p: number) => `${Math.round(p * 1000) / 10}%`;
const yearsWords = (n: number) => (n === 1 ? "one year" : n === 2 ? "two years" : `${n} years`);

type Draft = { e: Employee; changes: Change[] };

/** The sample people and their changes, drawn once. */
function drawSamples(): { employees: Employee[]; changes: Change[] } {
  const pool = FIRST.flatMap((f, i) => LAST.map((l, j) => ({ name: `${f} ${l}`, w: unit(`name:${i}:${j}`) }))).sort((a, b) => a.w - b.w);
  let nameAt = 0;
  const nextName = () => pool[nameAt++].name;
  const drafts: Draft[] = [];
  let seq = 0;
  let changeSeq = 0;
  const changeId = () => `CHG-${String(++changeSeq).padStart(4, "0")}`;

  const make = (todayRole: string, leaves: boolean) => {
    seq += 1;
    const id = `EMP-${String(seq).padStart(4, "0")}`;
    const role = ROLE_BY_NAME.get(todayRole) as Role;
    const head = role.level === "head";
    let joined = head ? (unit(`head-late:${id}`) < 0.75 ? LAUNCH : addDays(LAUNCH, 30 + Math.floor(unit(`head-day:${id}`) * 150))) : hiredOn(id);
    let left: DayKey | null = null;
    if (leaves) {
      joined = addDays(LAUNCH, Math.floor(unit(`leaver-join:${id}`) * 300));
      left = addDays(joined, 90 + Math.floor(unit(`leaver-stay:${id}`) * 420));
      if (left >= SAMPLE_DAY) left = addDays(SAMPLE_DAY, -20 - Math.floor(unit(`leaver-cap:${id}`) * 60));
    }
    const until = left ?? HORIZON;
    const past = anniversariesOf(joined, left ?? SAMPLE_DAY);
    const all = anniversariesOf(joined, until);

    // Work back from the designation they hold now: promoted at one of their past anniversaries, or
    // (a few) moved down from the next designation up.
    const prev = PREVIOUS.get(todayRole);
    const steps: { at: number; to: string; kind: "up" | "down" }[] = [];
    let startRole = todayRole;
    const downStory = !leaves && role.next && past.length >= 1 && unit(`down:${id}`) < 0.025;
    if (downStory) {
      startRole = role.next as string;
      steps.push({ at: 0, to: todayRole, kind: "down" });
    } else if (prev && past.length >= 1 && unit(`promoted:${id}`) < (todayRole === SUPER_TECHNICIAN_ROLE ? 0.75 : 0.55)) {
      const at = past.length >= 2 && unit(`promo-at:${id}`) < 0.4 ? 1 : 0;
      startRole = prev;
      const prev2 = PREVIOUS.get(prev);
      if (prev2 && at === 1 && unit(`twice:${id}`) < 0.35) {
        startRole = prev2;
        steps.push({ at: 0, to: prev, kind: "up" });
      }
      steps.push({ at, to: todayRole, kind: "up" });
    }
    const start = ROLE_BY_NAME.get(startRole) as Role;
    const startMonthly = bandPay(start, id);
    const bonus =
      start.group === TECHNICIAN || start.group === SUPER_TECHNICIAN
        ? 0
        : head
          ? 15000
          : unit(`bonus:${id}`) < 0.22
            ? [5000, 7500, 10000][Math.floor(unit(`bonus-size:${id}`) * 3)]
            : 0;
    const e: Employee = { id, name: nextName(), joined, left, startRole, startMonthly, bonus };

    // Walk the anniversaries: each is a promotion or demotion from `steps`, else an increment (most), a
    // decrement (a few) or nothing.
    const changes: Change[] = [];
    let monthly = startMonthly;
    let current = startRole;
    all.forEach((day, i) => {
      const w = `${id}:${i}`;
      const step = steps.find((s) => s.at === i);
      const years = i + 1;
      if (step && step.kind === "up") {
        const toRole = ROLE_BY_NAME.get(step.to) as Role;
        const raise = unit(`raise-only:${w}`) < 0.15 ? 0 : 0.12 + 0.08 * unit(`promo-raise:${w}`);
        const next = raise === 0 ? monthly : Math.max(roundTo5((monthly * (1 + raise)) / 100) * 100, toRole.band[0] * 100);
        const type: ChangeType = raise === 0 ? "promotion" : "incr-promotion";
        changes.push({
          id: changeId(),
          employee: id,
          type,
          date: day,
          from: current,
          to: step.to,
          ctc: next * 12,
          applyCtc: true,
          applyDesignation: true,
          description:
            type === "promotion"
              ? `Promoted to ${step.to} after ${yearsWords(years)} at IDEEZA. The salary stays the same until the next review.`
              : `Promoted to ${step.to} with an increment of ${pctWords(next / monthly - 1)} after ${yearsWords(years)} at IDEEZA.`,
        });
        monthly = next;
        current = step.to;
        return;
      }
      if (step && step.kind === "down") {
        const cut = unit(`down-cut:${w}`) < 0.5 ? 0 : 0.08;
        const next = roundTo5((monthly * (1 - cut)) / 100) * 100;
        const type: ChangeType = cut === 0 ? "demotion" : "decr-demotion";
        changes.push({
          id: changeId(),
          employee: id,
          type,
          date: day,
          from: current,
          to: step.to,
          ctc: next * 12,
          applyCtc: true,
          applyDesignation: true,
          description:
            type === "demotion"
              ? `Moved to ${step.to} at their own request, with fewer people to lead. The salary stays the same.`
              : `Moved to ${step.to} with reduced responsibilities and pay after the yearly review.`,
        });
        monthly = next;
        current = step.to;
        return;
      }
      const r = unit(`review:${w}`);
      if (r < 0.04) {
        const next = roundTo5((monthly * 0.95) / 100) * 100;
        changes.push({
          id: changeId(),
          employee: id,
          type: "decrement",
          date: day,
          from: current,
          to: null,
          ctc: next * 12,
          applyCtc: true,
          applyDesignation: false,
          description: "Salary reduced by 5% after a written warning on attendance.",
        });
        monthly = next;
      } else if (r < 0.95) {
        const p = 0.06 + 0.06 * unit(`raise:${w}`);
        const next = roundTo5((monthly * (1 + p)) / 100) * 100;
        changes.push({
          id: changeId(),
          employee: id,
          type: "increment",
          date: day,
          from: current,
          to: null,
          ctc: next * 12,
          applyCtc: true,
          applyDesignation: false,
          description: `Yearly increment of ${pctWords(next / monthly - 1)} after ${yearsWords(years)} at IDEEZA.`,
        });
        monthly = next;
      }
    });
    drafts.push({ e, changes });
  };

  for (const [role, n] of TODAY_ROLES) for (let i = 0; i < n; i += 1) make(role, false);
  for (const [role, n] of LEFT_ROLES) for (let i = 0; i < n; i += 1) make(role, true);
  // Number people in the order they joined, so EMP-0001 was the first hired.
  drafts.sort((a, b) => (a.e.joined < b.e.joined ? -1 : a.e.joined > b.e.joined ? 1 : a.e.id < b.e.id ? -1 : 1));
  const renamed = new Map(drafts.map((d, i) => [d.e.id, `EMP-${String(i + 1).padStart(4, "0")}`]));
  const employees = drafts.map((d) => ({ ...d.e, id: renamed.get(d.e.id) as string }));
  const changes = drafts
    .flatMap((d) => d.changes.map((c) => ({ ...c, employee: renamed.get(c.employee) as string })))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.employee < b.employee ? -1 : 1))
    .map((c, i) => ({ ...c, id: `CHG-${String(i + 1).padStart(4, "0")}` }));
  return { employees, changes };
}

const SAMPLES = drawSamples();
export const EMPLOYEES: readonly Employee[] = SAMPLES.employees;
export const SAMPLE_CHANGES: readonly Change[] = SAMPLES.changes;
const EMPLOYEE_BY_ID = new Map(EMPLOYEES.map((e) => [e.id, e]));
export const employeeOf = (id: string): Employee | null => EMPLOYEE_BY_ID.get(id) ?? null;

// ── The world: the samples with the admin's own changes on top ──────────────

/** What Edit Salary Details sets, from a month on: the group, the Annual CTC (cents) and the bonus. */
export type SalaryEdit = { employee: string; from: MonthKey; group: string; ctc: number; bonus: number; at: number };

export type World = {
  /** Everyone on the payroll: the samples, and anyone Members Manage hired in this browser (with the day
   *  someone left where Members Manage removed them). */
  employees: readonly Employee[];
  changes: readonly Change[];
  salaries: readonly SalaryEdit[];
  groups: readonly SalaryGroup[];
  roles: readonly Role[];
  /** Deleted groups: the months already paid on one keep its components. */
  goneGroups?: readonly SalaryGroup[];
  /** What Members Manage changed about someone (their name is on the employee too), by payroll id. */
  people?: ReadonlyMap<string, PersonFacts>;
  /** Leave Request's decisions: the days that changed, by payroll id. */
  leave?: ReadonlyMap<string, ReadonlyMap<DayKey, DayMove>>;
};

/** Members Manage's facts about a person: what the admin edited, or typed when they were added. */
export type PersonFacts = { name?: string; email?: string; crafts?: readonly string[]; /** Their name on Payroll before an edit (their e-mail comes from it). */ was: string };

/** What a working day was, in a word, and a day a leave decision changed. */
export type DayWord = "full" | "late" | "half" | "sick" | "casual" | "unpaid";
export type DayMove = { was: DayWord; now: DayWord };

export const BASE_WORLD: World = { employees: EMPLOYEES, changes: SAMPLE_CHANGES, salaries: [], groups: GROUPS, roles: ROLES };
const byIdCache = new WeakMap<World, Map<string, Employee>>();
export function employeeIn(w: World, id: string): Employee | null {
  if (w === BASE_WORLD) return employeeOf(id);
  let m = byIdCache.get(w);
  if (!m) byIdCache.set(w, (m = new Map(w.employees.map((e) => [e.id, e]))));
  return m.get(id) ?? null;
}

export const roleIn = (w: World, name: string): Role | null => w.roles.find((r) => r.name === name) ?? null;
export const groupIn = (w: World, id: string): SalaryGroup | null => w.groups.find((g) => g.id === id) ?? null;
/** A group as it paid in a month: an edit counts from the first month not yet paid when it was made. */
export function groupAt(w: World, id: string, m: MonthKey): SalaryGroup | null {
  let g = groupIn(w, id) ?? w.goneGroups?.find((x) => x.id === id) ?? null;
  while (g?.from && g.before && m < g.from) g = g.before;
  return g;
}

const changesCache = new WeakMap<World, Map<string, Change[]>>();
/** A person's changes, oldest first. */
function changesFor(w: World, employee: string): Change[] {
  let byPerson = changesCache.get(w);
  if (!byPerson) {
    byPerson = new Map();
    for (const c of [...w.changes].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1))) {
      const list = byPerson.get(c.employee) ?? [];
      list.push(c);
      byPerson.set(c.employee, list);
    }
    changesCache.set(w, byPerson);
  }
  return byPerson.get(employee) ?? [];
}
export const changesOfEmployee = (w: World, employee: string) => changesFor(w, employee);

/** What someone is paid in a month: the designation, the group, the Annual CTC and the monthly bonus, with
 *  every change dated in or before that month that was applied, and Edit Salary Details' own on top. */
export type Pay = { role: string; group: string; ctc: number; bonus: number };

export function payOf(e: Employee, m: MonthKey, w: World): Pay {
  let role = e.startRole;
  let ctc = e.startMonthly * 12;
  let bonus = e.bonus;
  let group: string | null = null;
  for (const c of changesFor(w, e.id)) {
    if (monthKeyOf(c.date) > m) break;
    if (c.applyDesignation && c.to && MOVES_DESIGNATION.has(c.type)) role = c.to;
    if (c.applyCtc && MOVES_CTC.has(c.type)) ctc = c.ctc;
  }
  for (const s of w.salaries) {
    if (s.employee !== e.id || s.from > m) continue;
    group = s.group;
    ctc = s.ctc;
    bonus = s.bonus;
  }
  return { role, group: group ?? roleIn(w, role)?.group ?? ADMIN, ctc, bonus };
}

/** A component's monthly amount on a basic (cents). */
export const componentCents = (c: Component, basic: number) => (c.value === "fixed" ? c.amount : Math.round((basic * c.amount) / 10000));

/** A group's pay on an Annual CTC and a bonus: the basic it leaves, and each component's month. The CTC is
 *  12 × (basic + earnings + bonus); the basic is what makes that true. */
export type Split = {
  basic: number;
  earnings: { name: string; cents: number; c: Component }[];
  deductions: { name: string; cents: number; c: Component }[];
  /** A month's cost to company: basic + earnings + bonus. */
  monthly: number;
  deducted: number;
  net: number;
};

export function splitOf(ctc: number, bonus: number, group: SalaryGroup | null): Split {
  const parts = group?.components ?? [];
  const earn = parts.filter((c) => c.type === "earning");
  const fixedEarn = earn.filter((c) => c.value === "fixed").reduce((a, c) => a + c.amount, 0);
  const pct = earn.filter((c) => c.value === "percent").reduce((a, c) => a + c.amount, 0) / 10000;
  const monthly = Math.round(ctc / 12);
  const basic = Math.max(0, Math.round((monthly - fixedEarn - bonus) / (1 + pct)));
  return splitOnBasic(basic, bonus, group, monthly);
}

/** The same, from a basic (Edit Salary Details' Basic Salary). `month`, a twelfth of the Annual CTC when the
 *  CTC is what was set: rounding each percent part to the cent can leave the month a cent or two off it
 *  ($1,200.01 on $14,400 a year), so the largest percent earning takes that cent and the month is exact. */
export function splitOnBasic(basic: number, bonus: number, group: SalaryGroup | null, month?: number): Split {
  const parts = group?.components ?? [];
  const earnings = parts.filter((c) => c.type === "earning").map((c) => ({ name: c.name, cents: componentCents(c, basic), c }));
  const deductions = parts.filter((c) => c.type === "deduction").map((c) => ({ name: c.name, cents: componentCents(c, basic), c }));
  let monthly = basic + earnings.reduce((a, x) => a + x.cents, 0) + bonus;
  const off = month === undefined ? 0 : month - monthly;
  const pctParts = earnings.filter((x) => x.c.value === "percent");
  if (off !== 0 && Math.abs(off) <= pctParts.length) {
    const top = pctParts.reduce((a, x) => (x.cents > a.cents ? x : a));
    earnings[earnings.indexOf(top)] = { ...top, cents: top.cents + off };
    monthly += off;
  }
  const deducted = deductions.reduce((a, x) => a + x.cents, 0);
  return { basic, earnings, deductions, monthly, deducted, net: monthly - deducted };
}

/** The Annual CTC a basic makes (12 × a month's cost to company). */
export const ctcOnBasic = (basic: number, bonus: number, group: SalaryGroup | null) => splitOnBasic(basic, bonus, group).monthly * 12;

// ── Payslips ─────────────────────────────────────────────────────────────────

export type PayLine = { name: string; cents: number; kind: "basic" | "group" | "bonus" | "added" | "additional" | "leave" };

export type Days = {
  total: number;
  working: number;
  present: number;
  holidays: number;
  paidLeave: number;
  unpaidLeave: number;
  half: number;
  late: number;
  officeHours: number;
  workedHours: number;
};

/** One person's payslip for one month, before the admin's edits and its Paid record. */
export type Slip = {
  id: string;
  employee: string;
  name: string;
  month: MonthKey;
  designation: string;
  department: string;
  group: string;
  groupName: string;
  days: Days;
  earnings: PayLine[];
  additional: PayLine[];
  deductions: PayLine[];
  /** What it costs IDEEZA (earnings + additional − unpaid leave), what comes off it, what they're paid. */
  gross: number;
  deducted: number;
  net: number;
  /** Worked part of the month only (joined or left in it). */
  partMonth: boolean;
};

/** The admin's edits to a payslip before it's paid (Edit Payroll). */
export type SlipEdit = {
  basic?: number;
  bonus?: number;
  earnings?: { name: string; cents: number }[];
  deductions?: { name: string; cents: number }[];
  additional?: { name: string; cents: number }[];
};

export const slipIdOf = (employee: string, m: MonthKey) => `PS-${m.slice(2, 4)}${m.slice(5, 7)}-${employee.slice(4)}`;

/** Someone works in a month when they had started by its last day and hadn't left before its first. */
export const worksIn = (e: Employee, m: MonthKey) => e.joined <= monthEndOf(m) && (!e.left || e.left >= monthStartOf(m));

// A person's month is drawn once and placed on its days, and everything counts those days: the payslip,
// Members Manage's calendar and time sheets, and the leave requests. Leaving mid-month cuts the days after
// the last one; a decision on a leave request changes the days it covers. Nothing else moves.

const pickStep = (u: number, steps: number[]) => steps.findIndex((s) => u < s);
/** The month's paid leave as drawn (0 to 3 days). */
const paidLeaveOf = (id: string, m: MonthKey, working: number) => Math.min(working, pickStep(unit(`paid-leave:${id}:${m}`), [0.55, 0.85, 0.95, 1.01]));

/** Days of sick and casual leave a year (Leave Request's allowance). */
export const PAID_LEAVE_A_YEAR = { sick: 14, casual: 10 } as const;
/** The days a person is on the payroll in a month (their own first and last day in it). */
const spanOf = (e: Employee, m: MonthKey): { from: DayKey; to: DayKey } => ({
  from: e.joined > monthStartOf(m) ? e.joined : monthStartOf(m),
  to: e.left && e.left < monthEndOf(m) ? e.left : monthEndOf(m),
});

const leaveKinds = new Map<string, "sick" | "casual">();
/** Whether a month's run of paid leave is sick or casual: drawn, unless that kind's year has run out. */
function leaveKindOf(e: Employee, m: MonthKey): "sick" | "casual" {
  const key = `${e.id}:${e.joined}:${m}`;
  const hit = leaveKinds.get(key);
  if (hit) return hit;
  const used = { sick: 0, casual: 0 };
  const daysOf = (x: MonthKey) => {
    const s = spanOf(e, x);
    return paidLeaveOf(e.id, x, workdaysIn(s.from, s.to).working);
  };
  let k: MonthKey = `${m.slice(0, 4)}-01`;
  if (k < monthKeyOf(e.joined)) k = monthKeyOf(e.joined);
  for (; k < m; k = shiftMonthKey(k, 1)) {
    const n = daysOf(k);
    if (n > 0) used[leaveKindOf(e, k)] += n;
  }
  const drawn = unit(`leave-kind:${e.id}:${m}`) < 0.5 ? "sick" : "casual";
  const other = drawn === "sick" ? "casual" : "sick";
  const n = daysOf(m);
  const out = used[drawn] + n > PAID_LEAVE_A_YEAR[drawn] && used[other] + n <= PAID_LEAVE_A_YEAR[other] ? other : drawn;
  leaveKinds.set(key, out);
  return out;
}

const drawnDays = new Map<string, ReadonlyMap<DayKey, DayWord>>();
/** The month as drawn, before any decision here: each of a person's working days with what it was. */
function drawnDaysOf(e: Employee, m: MonthKey): ReadonlyMap<DayKey, DayWord> {
  // Someone the admin removed keeps the month they had: it is drawn on their sample days, then cut.
  const own = employeeOf(e.id) ?? { ...e, left: null };
  const key = `${e.id}:${m}`;
  const cacheKey = `${key}:${own.joined}`;
  const hit = drawnDays.get(cacheKey);
  if (hit) return hit;
  const out = new Map<DayKey, DayWord>();
  if (worksIn(own, m)) {
    const { from, to } = spanOf(own, m);
    const days: DayKey[] = [];
    for (let d = from; d <= to; d = addDays(d, 1)) if (isWorkday(d)) days.push(d);
    const paidLeave = paidLeaveOf(e.id, m, days.length);
    const unpaidLeave = Math.min(days.length - paidLeave, pickStep(unit(`unpaid-leave:${key}`), [0.94, 0.985, 1.01]));
    const present = days.length - paidLeave - unpaidLeave;
    const half = Math.min(pickStep(unit(`half:${key}`), [0.8, 0.95, 1.01]), present);
    const late = Math.min(pickStep(unit(`late:${key}`), [0.6, 0.85, 0.95, 1.01]), present - half);
    const free = new Set(days);
    // Paid leave: one run of days, all sick or all casual.
    if (paidLeave > 0) {
      const start = Math.floor(unit(`leave-start:${key}`) * (days.length - paidLeave + 1));
      const leave = leaveKindOf(own, m);
      for (const d of days.slice(start, start + paidLeave)) {
        out.set(d, leave);
        free.delete(d);
      }
    }
    // The rest, each on its own day: unpaid leave, half days, late days.
    const rest = [...free].sort((x, y) => unit(`day-pick:${key}:${x}`) - unit(`day-pick:${key}:${y}`));
    let at = 0;
    for (let i = 0; i < unpaidLeave; i += 1) out.set(rest[at++], "unpaid");
    for (let i = 0; i < half; i += 1) out.set(rest[at++], "half");
    for (let i = 0; i < late; i += 1) out.set(rest[at++], "late");
    for (const d of days) if (!out.has(d)) out.set(d, "full");
  }
  drawnDays.set(cacheKey, out);
  return out;
}

const worldDays = new WeakMap<World, Map<string, ReadonlyMap<DayKey, DayWord>>>();
/** What each of a person's working days in a month was, with the day they left and the leave decisions. */
export function monthDaysOf(e: Employee, m: MonthKey, w: World = BASE_WORLD): ReadonlyMap<DayKey, DayWord> {
  const drawn = drawnDaysOf(e, m);
  const moves = w.leave?.get(e.id);
  if (!moves && (!e.left || e.left >= monthEndOf(m))) return drawn;
  let mine = worldDays.get(w);
  if (!mine) worldDays.set(w, (mine = new Map()));
  const key = `${e.id}:${m}`;
  const hit = mine.get(key);
  if (hit) return hit;
  const out = new Map<DayKey, DayWord>();
  for (const [d, word] of drawn) {
    if (e.left && d > e.left) continue;
    const move = moves?.get(d);
    out.set(d, move && move.was === word ? move.now : word);
  }
  mine.set(key, out);
  return out;
}

/** A person's month in counts: the working days they were here for (from their first to their last day in
 *  the month), and how many of those were paid leave, unpaid leave, half days and late days. */
export type MonthDraw = { from: DayKey; to: DayKey; working: number; paidLeave: number; unpaidLeave: number; half: number; late: number };

export function monthDrawOf(e: Employee, m: MonthKey, w: World = BASE_WORLD): MonthDraw | null {
  if (!worksIn(e, m)) return null;
  const n = { full: 0, late: 0, half: 0, sick: 0, casual: 0, unpaid: 0 };
  const days = monthDaysOf(e, m, w);
  for (const word of days.values()) n[word] += 1;
  return { ...spanOf(e, m), working: days.size, paidLeave: n.sick + n.casual, unpaidLeave: n.unpaid, half: n.half, late: n.late };
}

export function slipOf(e: Employee, m: MonthKey, w: World, edit?: SlipEdit): Slip | null {
  if (!worksIn(e, m)) return null;
  const pay = payOf(e, m, w);
  const group = groupAt(w, pay.group, m);
  const role = roleIn(w, pay.role);
  const full = workdaysIn(monthStartOf(m), monthEndOf(m));
  const from = e.joined > monthStartOf(m) ? e.joined : monthStartOf(m);
  const to = e.left && e.left < monthEndOf(m) ? e.left : monthEndOf(m);
  const span = workdaysIn(from, to);
  const share = full.working > 0 ? span.working / full.working : 0;
  const prorate = (c: number) => Math.round(c * share);

  const split = splitOf(pay.ctc, pay.bonus, group);
  const basic = edit?.basic ?? prorate(split.basic);
  const bonus = edit?.bonus ?? prorate(pay.bonus);
  const groupEarn = (group?.components ?? []).filter((c) => c.type === "earning");
  const groupDed = (group?.components ?? []).filter((c) => c.type === "deduction");
  const earnLines: PayLine[] = [
    { name: "Basic Salary", cents: basic, kind: "basic" },
    ...groupEarn.map((c): PayLine => ({ name: c.name, cents: c.value === "fixed" ? prorate(c.amount) : componentCents(c, basic), kind: "group" })),
    ...(bonus > 0 || edit?.bonus !== undefined ? [{ name: "Bonus", cents: bonus, kind: "bonus" } as PayLine] : []),
    ...(edit?.earnings ?? []).map((x): PayLine => ({ ...x, kind: "added" })),
  ];
  const additional: PayLine[] = (edit?.additional ?? []).map((x) => ({ ...x, kind: "additional" }));

  // The month's days: leave, half days and late days drawn for the person and month.
  const { paidLeave, unpaidLeave, half, late } = monthDrawOf(e, m, w) as MonthDraw;
  const present = span.working - paidLeave - unpaidLeave;
  const days: Days = {
    total: daysInMonth(m),
    working: span.working,
    present,
    holidays: span.holidays,
    paidLeave,
    unpaidLeave,
    half,
    late,
    officeHours: span.working * HOURS_A_DAY,
    workedHours: Math.max(0, present * HOURS_A_DAY - half * (HOURS_A_DAY / 2) - late),
  };

  // A day's pay off for each unpaid leave: the month's basic and group earnings over its working days.
  const dayPay = full.working > 0 ? (split.basic + split.earnings.reduce((a, x) => a + x.cents, 0)) / full.working : 0;
  const leaveCut = Math.round(dayPay * unpaidLeave);
  const deductions: PayLine[] = [
    ...groupDed.map((c): PayLine => ({ name: c.name, cents: c.value === "fixed" ? prorate(c.amount) : componentCents(c, basic), kind: "group" })),
    ...(leaveCut > 0 ? [{ name: `Unpaid leave (${unpaidLeave} ${unpaidLeave === 1 ? "day" : "days"})`, cents: leaveCut, kind: "leave" } as PayLine] : []),
    ...(edit?.deductions ?? []).map((x): PayLine => ({ ...x, kind: "added" })),
  ];
  const earned = earnLines.reduce((a, x) => a + x.cents, 0) + additional.reduce((a, x) => a + x.cents, 0);
  const deducted = deductions.reduce((a, x) => a + x.cents, 0);
  return {
    id: slipIdOf(e.id, m),
    employee: e.id,
    name: e.name,
    month: m,
    designation: pay.role,
    department: role?.department ?? "",
    group: pay.group,
    groupName: group?.name ?? "",
    days,
    earnings: earnLines,
    additional,
    deductions,
    gross: earned - leaveCut,
    deducted,
    net: earned - deducted,
    partMonth: share < 1,
  };
}

/** Everyone's payslip for a month, in the order they joined. */
export function slipsOf(m: MonthKey, w: World): Slip[] {
  return w.employees.map((e) => slipOf(e, m, w)).filter((s): s is Slip => !!s);
}

type MonthTotals = { count: number; gross: number; deducted: number; net: number };
const totalsCache = new WeakMap<World, Map<MonthKey, MonthTotals>>();
/** A month's payslips added up (cents): what the books pay on the month's last day, with the admin's hires,
 *  removals, changes and leave decisions when their world is given. */
export function monthTotalsOf(m: MonthKey, w: World = BASE_WORLD): MonthTotals {
  let mine = totalsCache.get(w);
  if (!mine) totalsCache.set(w, (mine = new Map()));
  const hit = mine.get(m);
  if (hit) return hit;
  const slips = slipsOf(m, w);
  const t = {
    count: slips.length,
    gross: slips.reduce((a, s) => a + s.gross, 0),
    deducted: slips.reduce((a, s) => a + s.deducted, 0),
    net: slips.reduce((a, s) => a + s.net, 0),
  };
  mine.set(m, t);
  return t;
}

/** A day's share of its month's payroll (dollars): Finance Analytics spreads a month's salaries over its days. */
export const payrollDayOf = (d: DayKey, w: World = BASE_WORLD) => monthTotalsOf(monthKeyOf(d), w).gross / 100 / daysInMonth(monthKeyOf(d));

// ── Who works here ───────────────────────────────────────────────────────────

/** Working on a day: started by it and hadn't left before it. */
export const worksOn = (e: Employee, d: DayKey) => e.joined <= d && (!e.left || e.left >= d);

export type Staff = { teams: number; employees: number; superTechnicians: number; technicians: number };

/** The Dashboard's tiles: the teams, everyone working today, and the technicians among them. */
export function staffOf(today: DayKey, w: World = BASE_WORLD): Staff {
  const m = monthKeyOf(today);
  const working = w.employees.filter((e) => worksOn(e, today)).map((e) => payOf(e, m, w).role);
  return {
    teams: DEPARTMENTS.length,
    employees: working.length,
    superTechnicians: working.filter((r) => r === SUPER_TECHNICIAN_ROLE).length,
    technicians: working.filter((r) => r === TECHNICIAN_ROLE).length,
  };
}

/** The Dashboard's Total Employees: everyone working today by level, against a month ago. */
export function employeesCard(today: DayKey, w: World = BASE_WORLD): PartsFigures {
  const m = monthKeyOf(today);
  const levels = { Senior: 0, Mid: 0, Junior: 0 };
  for (const e of w.employees) {
    if (!worksOn(e, today)) continue;
    const level = roleIn(w, payOf(e, m, w).role)?.level ?? "mid";
    levels[LEVEL_WORD[level] as keyof typeof levels] += 1;
  }
  const now = levels.Senior + levels.Mid + levels.Junior;
  const was = w.employees.filter((e) => worksOn(e, addDays(today, -30))).length;
  return { value: now, change: changeOf(now, was), slices: slicesOf(Object.entries(levels)) };
}

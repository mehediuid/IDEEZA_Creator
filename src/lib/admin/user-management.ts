// Users › User Management (Figma Super Admin V2 › User Management flow, 1003:17582).
//
// Everyone with an IDEEZA account, one row each, with what the admin can do about them: invite someone
// on a plan, see their details, deactivate and reactivate an account, remove one (held 30 days first,
// as an account its owner deletes is, then deleted for good), restore a removed one in that time, and
// cancel an invitation nobody has taken up.
//
// Prototype only: the people are samples (the eight creators the Feed and User Analytics show, then
// more), and what the admin does here is kept in this browser (ideeza:admin:users). What someone made
// has a day: the eight creators' projects and products are the ones Projects & Products lists for them,
// everyone else's a few of their own (drafts the sample projects there don't include), and blog posts
// are the ones on the Blog page. A count here is what was made by today, and User Analytics' Top Active
// User counts the same things over its period, so the pages agree on every visit.
//
// Fixed from the Figma (owner 2026-12-13 "eta user management"; the decisions are in HANDOFF):
// - The plans are IDEEZA's own (Free · Tinkerer · Builder · Disruptor), as on User Analytics.
// - A person has made at least as many products as projects (the Figma's 15 products / 34 projects
//   can't be: a project holds its products).
// - User details shows one count of projects (the Figma had "38 Project" over "Created Projects 152").
// - The removal warning names the reasons picked (the Figma always said "due to inactivity").
// - An invitation nobody has taken up, and a removed account in its 30 days, are rows of their own.
//
// Relative imports only (node:test loads this).

import { addDays, type DayKey } from "../blog/date-range";
import { CREATORS } from "../feed";
import { SAMPLE_PROFILES } from "../people/sample-profiles";
import { YEARS_WORDS, type Years } from "../people/fields";
import { blogPostsOf, type BlogCountSources } from "./blog";
import { comparedOf, unit, type Period } from "./dashboard-data";
import { EMPTY_PROJECTS, projectsOf } from "./projects";
import { SAMPLE_ANCHOR } from "./sample-day";
import { COUNTRIES, PEOPLE, PLANS, type PlanName } from "./users-data";
import { dayWords, emailOf, initialsOf, plural } from "./words";

export { PLANS, dayWords, emailOf, initialsOf, plural, type PlanName };

/** How long a removed account is held before it is deleted for good (the same 30 days an account its
 *  owner deletes is held). */
export const REMOVE_HOLD_DAYS = 30;

export type UserType = "General" | "Invited";
export const USER_TYPES: readonly UserType[] = ["General", "Invited"];

/** active · inactive (deactivated by IDEEZA) · invited (an invitation nobody has taken up yet) ·
 *  removed (held 30 days, then deleted for good). */
export type UserStatus = "active" | "inactive" | "invited" | "removed";

export const STATUS_WORD: Record<UserStatus, string> = {
  active: "Active",
  inactive: "Inactive",
  invited: "Invitation sent",
  removed: "Removed",
};

/** The Figma's ten reasons, in its order; Other asks for the reason in words. */
export const REMOVE_REASONS = [
  ["terms", "Violation of Terms of Service"],
  ["inactivity", "Inactivity for a long time"],
  ["duplicate", "Duplicate or fake account"],
  ["security", "Security reasons"],
  ["requested", "Requested by the user"],
  ["contract", "Contract termination"],
  ["billing", "Billing issues"],
  ["misuse", "Misuse of platform features"],
  ["expired", "Expired trial or subscription ended"],
  ["other", "Other"],
] as const;
export type RemoveReason = (typeof REMOVE_REASONS)[number][0];
export const REASON_WORD = Object.fromEntries(REMOVE_REASONS) as Record<RemoveReason, string>;
export const OTHER_REASON_MAX = 300;

// ── The people ───────────────────────────────────────────────────────────────

type Speciality = { skill: string; years: Years };

type Seed = {
  id: string;
  name: string;
  designation: string;
  plan: PlanName;
  type: UserType;
  joined: DayKey;
  /** ISO 3166 alpha-2 (User Analytics' countries) and the city. */
  country: string;
  city: string;
  verified: boolean;
  status: "active" | "inactive";
  bio?: string;
  specialities?: Speciality[];
  initials?: string;
  color?: string;
};

const TONES = [
  "var(--color-violet-600)",
  "var(--color-blue-600)",
  "var(--color-green-600)",
  "var(--color-orange-600)",
  "var(--color-red-600)",
  "var(--color-violet-700)",
  "var(--color-blue-700)",
  "var(--color-green-700)",
];

// The eight creators: their names and pictures from the Feed, their designation and plan as User
// Analytics' Top Active User shows them, their About and place from their profiles.
const CREATOR_SEEDS: Seed[] = (
  [
    ["c1", "2025-01-06", "BD", true, [["Solar charge controllers", "5+"], ["PCB design", "3-5"], ["Robotics", "1-2"]]],
    ["c2", "2025-01-19", "KR", true, [["Wearables", "3-5"], ["Firmware", "3-5"]]],
    ["c3", "2025-02-08", "ES", false, [["Sensors", "3-5"], ["Industrial design", "5+"]]],
    ["c4", "2025-02-27", "JP", true, [["Power electronics", "5+"], ["3D printing", "1-2"]]],
    ["c5", "2025-03-30", "GB", false, [["Motor control", "1-2"]]],
    ["c6", "2025-04-17", "IN", true, [["Analog audio", "3-5"], ["Product design", "1-2"]]],
    ["c7", "2025-05-26", "SE", false, []],
    ["c8", "2025-06-14", "SG", true, [["IoT", "3-5"], ["E-ink displays", "1-2"], ["Low-power design", "3-5"]]],
  ] as const
).map(([id, joined, country, verified, specs]) => {
  const p = PEOPLE.find((x) => x.id === id)!;
  const c = CREATORS.find((x) => x.id === id)!;
  const profile = SAMPLE_PROFILES[id];
  return {
    id,
    name: c.name,
    initials: c.initials,
    color: c.color,
    designation: p.headline,
    plan: p.plan,
    type: "General" as const,
    joined,
    country,
    city: profile?.location.split(",")[0] ?? "",
    verified,
    status: "active" as const,
    bio: profile?.bio,
    specialities: specs.map(([skill, years]) => ({ skill, years })),
  };
});

type Row = [
  id: string,
  name: string,
  designation: string,
  plan: PlanName,
  type: UserType,
  joined: DayKey,
  country: string,
  city: string,
  verified: boolean,
  status: "active" | "inactive",
  bio?: string,
  specialities?: [string, Years][],
];

const OTHER_ROWS: Row[] = [
  ["u01", "Farhana Akter", "Mechanical engineer", "Tinkerer", "Invited", "2025-03-14", "BD", "Chattogram", true, "active", undefined, [["CAD", "3-5"], ["Sheet metal", "1-2"]]],
  ["u02", "Ethan Brooks", "Software engineer", "Free", "General", "2025-02-02", "US", "Austin", true, "active"],
  ["u03", "Amara Okafor", "Electrical engineer", "Builder", "General", "2025-04-21", "NG", "Lagos", true, "active", "I build solar kits and battery packs for small shops and clinics. Most of my boards are made to be repaired with parts you can buy at a local market.", [["Battery systems", "3-5"], ["Solar", "3-5"], ["PCB design", "1-2"]]],
  ["u04", "Lucas Moreau", "Industrial designer", "Free", "Invited", "2025-05-09", "FR", "Lyon", false, "inactive"],
  ["u05", "Hannah Weber", "Firmware engineer", "Builder", "General", "2025-01-18", "DE", "Munich", true, "active", "Firmware for motor drivers and small sensors. I write tests before I write drivers, and I share both.", [["Embedded C", "5+"], ["Motor control", "3-5"]]],
  ["u06", "Rahul Mehta", "Embedded engineer", "Tinkerer", "General", "2025-06-30", "IN", "Pune", true, "active", undefined, [["ESP32", "3-5"], ["Bluetooth LE", "1-2"]]],
  ["u07", "Chloe Martin", "Product designer", "Free", "General", "2025-07-12", "CA", "Toronto", false, "active"],
  ["u08", "Yusuf Kaya", "Mechanical engineer", "Free", "Invited", "2025-08-03", "TR", "Istanbul", false, "inactive"],
  ["u09", "Grace Wanjiru", "Electronics student", "Free", "General", "2025-09-15", "KE", "Nairobi", false, "active"],
  ["u10", "Oliver Hughes", "Hardware engineer", "Disruptor", "Invited", "2025-02-24", "GB", "Bristol", true, "active", "Twenty years of consumer hardware, now mostly small runs of lab tools. I care about boards that pass certification the first time.", [["Hardware design", "5+"], ["Compliance testing", "5+"], ["Manufacturing", "3-5"]]],
  ["u11", "Sofia Rossi", "PCB designer", "Builder", "General", "2025-10-05", "IT", "Milan", true, "active", "Four-layer boards, clean ground planes and tidy silkscreen. I review other makers' layouts for free on Fridays.", [["PCB layout", "5+"], ["Signal integrity", "3-5"]]],
  ["u12", "Daniel Kim", "Robotics engineer", "Tinkerer", "General", "2025-11-11", "KR", "Busan", true, "active", undefined, [["ROS", "3-5"], ["Robotics", "3-5"]]],
  ["u13", "Isabela Costa", "IoT developer", "Free", "General", "2025-12-01", "BR", "São Paulo", false, "active"],
  ["u14", "Ahmed Hassan", "Electrical engineer", "Free", "Invited", "2026-01-08", "EG", "Cairo", false, "inactive"],
  ["u15", "Nadia Putri", "Software engineer", "Tinkerer", "General", "2026-01-26", "ID", "Jakarta", true, "active", undefined, [["Web development", "3-5"], ["UI design", "1-2"]]],
  ["u16", "Jack Wilson", "Maker and teacher", "Free", "General", "2026-02-14", "AU", "Melbourne", false, "active"],
  ["u17", "Emily Clarke", "Industrial designer", "Builder", "Invited", "2026-03-03", "AU", "Sydney", true, "active", "Enclosures that feel good in the hand. I design for injection moulding from the first sketch.", [["Industrial design", "5+"], ["Injection moulding", "3-5"]]],
  ["u18", "Bilal Qureshi", "Embedded engineer", "Free", "General", "2026-03-22", "PK", "Lahore", true, "active", undefined, [["STM32", "1-2"]]],
  ["u19", "Lena Jansen", "Hardware engineer", "Tinkerer", "General", "2026-04-10", "NL", "Eindhoven", true, "active", "Medical-grade sensor boards by day, bike lights by night.", [["Analog front ends", "3-5"], ["Sensors", "3-5"]]],
  ["u20", "Carlos Mendoza", "Mechanical engineer", "Free", "General", "2026-05-05", "MX", "Monterrey", false, "inactive"],
  ["u21", "Fatima Al-Sayed", "Product designer", "Builder", "Invited", "2026-05-27", "AE", "Dubai", true, "active", "I take products from a sketch to a first batch, and I like the hard parts in between.", [["Product design", "5+"], ["UI design", "3-5"], ["Web development", "1-2"]]],
  ["u22", "Kenji Watanabe", "Firmware engineer", "Free", "General", "2026-06-18", "JP", "Tokyo", false, "active"],
  ["u23", "Abebe Tesfaye", "Electronics student", "Free", "General", "2026-07-07", "ET", "Addis Ababa", false, "active"],
  ["u24", "Sarah Lim", "Software engineer", "Tinkerer", "General", "2026-07-29", "SG", "Singapore", true, "active", undefined, [["App development", "3-5"]]],
  ["u25", "Mohammed Al-Harbi", "Electrical engineer", "Free", "Invited", "2026-08-16", "SA", "Riyadh", false, "active"],
  ["u26", "Thabo Nkosi", "IoT developer", "Free", "General", "2026-09-02", "ZA", "Cape Town", false, "active"],
  ["u27", "Maria Santos", "Hardware engineer", "Builder", "General", "2026-09-24", "PH", "Manila", true, "active", "Water-quality monitors for fish farms. Rugged boxes, long batteries, plain dashboards.", [["Sensors", "3-5"], ["LoRa", "1-2"]]],
  ["u28", "Nguyen Van An", "Robotics engineer", "Free", "General", "2026-10-13", "VN", "Hanoi", false, "inactive"],
  ["u29", "Javier Ruiz", "Mechanical engineer", "Tinkerer", "General", "2026-10-30", "ES", "Madrid", true, "active", undefined, [["CAD", "5+"]]],
  ["u30", "Ayesha Siddiqui", "Software engineer", "Free", "Invited", "2026-11-12", "BD", "Dhaka", false, "active"],
  ["u31", "Noah Andersson", "Product designer", "Free", "General", "2026-11-24", "SE", "Stockholm", false, "active"],
  ["u32", "Zara Ahmed", "Electronics student", "Free", "General", "2026-12-02", "GB", "London", false, "active"],
];

const OTHER_SEEDS: Seed[] = OTHER_ROWS.map(([id, name, designation, plan, type, joined, country, city, verified, status, bio, specs], i) => ({
  id,
  name,
  designation,
  plan,
  type,
  joined,
  country,
  city,
  verified,
  status,
  bio,
  specialities: specs?.map(([skill, years]) => ({ skill, years })),
  color: TONES[i % TONES.length],
}));

const SEEDS: Seed[] = [...CREATOR_SEEDS, ...OTHER_SEEDS];

/** A sample account the admin removed six days before the sample day, held its 30 days, then gone. */
const REMOVED_SEED: Seed & { removedOn: DayKey; reasons: RemoveReason[] } = {
  id: "u33",
  name: "Ali Raza",
  designation: "Electronics student",
  plan: "Free",
  type: "General",
  joined: "2026-08-20",
  country: "PK",
  city: "Karachi",
  verified: false,
  status: "active",
  color: TONES[3],
  removedOn: addDays(SAMPLE_ANCHOR, -6),
  reasons: ["duplicate"],
};

/** Two invitations sent from here: on the sample day one waits, one has run out. */
const INVITE_SEEDS: { id: string; name: string; plan: PlanName; sentOn: DayKey; ends: DayKey }[] = [
  { id: "i01", name: "Rafi Chowdhury", plan: "Builder", sentOn: addDays(SAMPLE_ANCHOR, -2), ends: addDays(SAMPLE_ANCHOR, 28) },
  { id: "i02", name: "Laura Becker", plan: "Tinkerer", sentOn: addDays(SAMPLE_ANCHOR, -20), ends: addDays(SAMPLE_ANCHOR, -6) },
];

// ── What the admin did (kept in this browser) ────────────────────────────────

export type Invite = {
  id: string;
  name: string;
  email: string;
  plan: PlanName;
  /** The plan they're given ends this day; null: until they change it. */
  planEnds: DayKey | null;
  /** The invitation stops working after this day; null: it doesn't run out. */
  inviteEnds: DayKey | null;
  sentOn: DayKey;
};

export type Change = {
  status: UserStatus | "cancelled";
  /** What a removed account goes back to when restored. */
  before?: "active" | "inactive";
  removedOn?: DayKey;
  reasons?: RemoveReason[];
  other?: string;
};

export type AdminUsersStore = { v: 1; changes: Record<string, Change>; invites: Invite[] };
export const EMPTY_STORE: AdminUsersStore = { v: 1, changes: {}, invites: [] };
export const STORE_KEY = "ideeza:admin:users";

/** A stored record read back, anything malformed dropped. */
export function storeOf(raw: unknown): AdminUsersStore {
  if (!raw || typeof raw !== "object") return EMPTY_STORE;
  const r = raw as Partial<AdminUsersStore>;
  const changes: Record<string, Change> = {};
  if (r.changes && typeof r.changes === "object") {
    for (const [id, c] of Object.entries(r.changes)) {
      if (c && typeof c === "object" && ["active", "inactive", "invited", "removed", "cancelled"].includes((c as Change).status)) changes[id] = c as Change;
    }
  }
  const invites = Array.isArray(r.invites) ? r.invites.filter((i): i is Invite => !!i && typeof i.id === "string" && typeof i.email === "string") : [];
  return { v: 1, changes, invites };
}

// ── The rows ─────────────────────────────────────────────────────────────────

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  initials: string;
  color: string;
  designation: string;
  type: UserType;
  plan: PlanName;
  planEnds: DayKey | null;
  /** The day they joined; null for an invitation nobody has taken up. */
  joined: DayKey | null;
  location: string;
  verified: boolean;
  status: UserStatus;
  products: number;
  projects: number;
  blogPosts: number;
  followers: number;
  following: number;
  bio: string;
  specialities: { skill: string; years: string }[];
  /** invited: sent and when it runs out (expired once past). */
  invite?: { sentOn: DayKey; ends: DayKey | null; expired: boolean };
  /** removed: when, why, and the day it is deleted for good. */
  removal?: { on: DayKey; purgeOn: DayKey; reasons: RemoveReason[]; other: string; before: "active" | "inactive" };
  /** The row's day for the newest-first order. */
  since: DayKey;
};

const countryName = (code: string) => COUNTRIES.find(([c]) => c === code)?.[1] ?? "";

// ── What someone made ────────────────────────────────────────────────────────

/** A day someone made something: how many projects were started and products made on it. */
type Made = { day: DayKey; projects: number; products: number };

/** How far apart (days) an account that isn't one of the eight creators makes products, by its plan, and
 *  the projects and products it stops at (a plan's published projects, lib/create/plans.ts; a product more
 *  goes into a project it has). */
const MAKES: Record<PlanName, { apart: number; projects: number; products: number }> = {
  Free: { apart: 150, projects: 3, products: 4 },
  Tinkerer: { apart: 75, projects: 5, products: 12 },
  Builder: { apart: 45, projects: 20, products: 40 },
  Disruptor: { apart: 30, projects: 50, products: 80 },
};
/** How far on their work is laid out. */
const MADE_UNTIL: DayKey = addDays(SAMPLE_ANCHOR, 731);

/** Everyone else's own: the first in their first weeks, the next ones as they go (a deactivated account
 *  stopped a while ago, a removed one the day it was removed). */
function ownMadeOf(s: Seed & { removedOn?: DayKey }): Made[] {
  const { apart, projects, products } = MAKES[s.plan];
  const last = s.removedOn ?? (s.status === "inactive" ? addDays(SAMPLE_ANCHOR, -60) : MADE_UNTIL);
  const out: Made[] = [];
  let started = 0;
  let day = addDays(s.joined, 1 + Math.floor(unit(`${s.id}:first`) * 14));
  for (let i = 0; i < products && day <= last; i++) {
    const anew = i === 0 || (started < projects && unit(`${s.id}:new:${i}`) < 0.6);
    if (anew) started += 1;
    out.push({ day, products: 1, projects: anew ? 1 : 0 });
    day = addDays(day, Math.round(apart * (0.5 + unit(`${s.id}:gap:${i}`))));
  }
  return out;
}

let madeBy: Map<string, Made[]> | null = null;
/** Everything the sample accounts made, by who: the creators' from Projects & Products' own list (a
 *  restriction doesn't unmake one, so the admin's record doesn't matter here). */
function madeMap(): Map<string, Made[]> {
  if (madeBy) return madeBy;
  madeBy = new Map([...OTHER_SEEDS, REMOVED_SEED].map((s) => [s.id, ownMadeOf(s)]));
  for (const p of projectsOf(EMPTY_PROJECTS, "9999-12-31")) {
    if (!p.creator.userId) continue;
    const list = madeBy.get(p.creator.userId) ?? [];
    list.push({ day: p.createdOn, projects: 1, products: p.products.length });
    madeBy.set(p.creator.userId, list);
  }
  return madeBy;
}

/** The projects and products someone made in a range (all of them up to its last day without `from`). */
export function madeOf(userId: string, r: { from?: DayKey; to: DayKey }): { projects: number; products: number } {
  const out = { projects: 0, products: 0 };
  for (const m of madeMap().get(userId) ?? []) {
    if (m.day > r.to || (r.from && m.day < r.from)) continue;
    out.projects += m.projects;
    out.products += m.products;
  }
  return out;
}

const weeksBetween = (from: DayKey, to: DayKey) => Math.max(0, (Date.parse(to) - Date.parse(from)) / (7 * 86400000));

function counts(s: Seed, today: DayKey, blogs?: BlogCountSources) {
  const weeks = weeksBetween(s.joined, today);
  const reach = { Free: 0.4, Tinkerer: 0.8, Builder: 1.4, Disruptor: 2 }[s.plan];
  const followers = Math.round(12 + unit(`${s.id}:fans`) ** 2 * 9000 * reach * Math.min(1, weeks / 60));
  const following = Math.round(8 + unit(`${s.id}:follows`) * 640);
  return { ...madeOf(s.id, { to: today }), blogPosts: blogPostsOf(today, { userId: s.id }, blogs), followers, following };
}

/** Everyone with a sample account by a day, without what they made: who the other samples (Reports) are
 *  written about. */
export const samplePeopleOf = (today: DayKey) =>
  SEEDS.filter((s) => s.joined <= today).map((s) => ({ id: s.id, name: s.name, initials: s.initials ?? initialsOf(s.name), color: s.color ?? TONES[0], email: emailOf(s.name) }));

function userOf(s: Seed, today: DayKey, blogs?: BlogCountSources): AdminUser {
  return {
    id: s.id,
    name: s.name,
    email: emailOf(s.name),
    initials: s.initials ?? initialsOf(s.name),
    color: s.color ?? TONES[0],
    designation: s.designation,
    type: s.type,
    plan: s.plan,
    planEnds: null,
    joined: s.joined,
    location: s.city ? `${s.city}, ${countryName(s.country)}` : countryName(s.country),
    verified: s.verified,
    status: s.status,
    ...counts(s, today, blogs),
    bio: s.bio ?? "",
    specialities: (s.specialities ?? []).map((x) => ({ skill: x.skill, years: YEARS_WORDS[x.years] })),
    since: s.joined,
  };
}

function inviteRow(i: Invite, today: DayKey): AdminUser {
  return {
    id: i.id,
    name: i.name,
    email: i.email,
    initials: initialsOf(i.name),
    color: TONES[Math.floor(unit(`${i.id}:tone`) * TONES.length)],
    designation: "",
    type: "Invited",
    plan: i.plan,
    planEnds: i.planEnds,
    joined: null,
    location: "",
    verified: false,
    status: "invited",
    products: 0,
    projects: 0,
    blogPosts: 0,
    followers: 0,
    following: 0,
    bio: "",
    specialities: [],
    invite: { sentOn: i.sentOn, ends: i.inviteEnds, expired: !!i.inviteEnds && i.inviteEnds < today },
    since: i.sentOn,
  };
}

/** Everyone, newest first, with what the admin did applied. A removed account past its 30 days and a
 *  cancelled invitation are gone; someone who joins after `today` isn't here yet. `blogs`: the Blog
 *  page's records in this browser (the samples without them). */
export function usersOf(store: AdminUsersStore, today: DayKey, blogs?: BlogCountSources): AdminUser[] {
  const seeded: AdminUser[] = SEEDS.filter((s) => s.joined <= today).map((s) => userOf(s, today, blogs));
  if (REMOVED_SEED.joined <= today) {
    const { removedOn, reasons } = REMOVED_SEED;
    const row = userOf(REMOVED_SEED, today, blogs);
    seeded.push(
      removedOn <= today
        ? { ...row, status: "removed", removal: { on: removedOn, purgeOn: addDays(removedOn, REMOVE_HOLD_DAYS), reasons, other: "", before: "active" } }
        : row,
    );
  }
  const invites: Invite[] = [
    ...INVITE_SEEDS.filter((s) => s.sentOn <= today).map((s) => ({
      id: s.id,
      name: s.name,
      email: emailOf(s.name),
      plan: s.plan,
      planEnds: null,
      inviteEnds: s.ends,
      sentOn: s.sentOn,
    })),
    ...store.invites,
  ];
  const all = [...seeded, ...invites.map((i) => inviteRow(i, today))];
  const out: AdminUser[] = [];
  for (const u of all) {
    const c = store.changes[u.id];
    let row = u;
    if (c) {
      if (c.status === "cancelled") continue;
      if (c.status === "removed") {
        const on = c.removedOn ?? today;
        row = {
          ...u,
          status: "removed",
          removal: { on, purgeOn: addDays(on, REMOVE_HOLD_DAYS), reasons: c.reasons ?? [], other: c.other ?? "", before: c.before ?? "active" },
        };
      } else {
        row = { ...u, status: c.status, removal: undefined };
      }
    }
    if (row.removal && row.removal.purgeOn <= today) continue;
    out.push(row);
  }
  return out.sort((a, b) => (a.since === b.since ? a.name.localeCompare(b.name) : a.since < b.since ? 1 : -1));
}

// ── Top Active User (User Analytics) ─────────────────────────────────────────

export type ActiveUser = Pick<AdminUser, "id" | "name" | "initials" | "color" | "plan"> & { headline: string; products: number; blogPosts: number };

/** The five who made the most in the period's days so far, of everyone with an account now (a removed one
 *  and an invitation aren't): products made first, then blog posts; between equals, who made more so far.
 *  Someone who made nothing isn't listed, unless nobody made anything. */
export function topActiveUsers(p: Period, today: DayKey, store: AdminUsersStore = EMPTY_STORE, blogs?: BlogCountSources, count = 5): ActiveUser[] {
  const { now } = comparedOf(p, today);
  const rows = usersOf(store, today, blogs)
    .filter((u) => u.status === "active" || u.status === "inactive")
    .map((u) => ({ u, products: madeOf(u.id, now).products, blogPosts: blogPostsOf(today, { userId: u.id, range: now }, blogs) }))
    .sort((a, b) => b.products - a.products || b.blogPosts - a.blogPosts || b.u.products - a.u.products || a.u.name.localeCompare(b.u.name));
  const made = rows.filter((x) => x.products + x.blogPosts > 0);
  return (made.length ? made : rows)
    .slice(0, count)
    .map(({ u, products, blogPosts }) => ({ id: u.id, name: u.name, initials: u.initials, color: u.color, plan: u.plan, headline: u.designation, products, blogPosts }));
}

// ── Finding people ───────────────────────────────────────────────────────────

export type Filters = { q: string; plan: PlanName | "all"; status: UserStatus | "all"; type: UserType | "all" };
export const NO_FILTERS: Filters = { q: "", plan: "all", status: "all", type: "all" };

/** By name or email, then the three menus. */
export function filterUsers(rows: readonly AdminUser[], f: Filters): AdminUser[] {
  const q = f.q.trim().toLowerCase();
  return rows.filter(
    (u) =>
      (!q || u.name.toLowerCase().includes(q) || u.email.includes(q)) &&
      (f.plan === "all" || u.plan === f.plan) &&
      (f.status === "all" || u.status === f.status) &&
      (f.type === "all" || u.type === f.type),
  );
}

// ── What the admin can do to a row ───────────────────────────────────────────

export type UserAction = "details" | "deactivate" | "reactivate" | "remove" | "restore" | "cancelInvite";

/** The ⋮ menu's rows, in the Figma's order (View Details, Remove Account, then Deactivate or Activate). */
export function actionsOf(u: AdminUser): UserAction[] {
  switch (u.status) {
    case "active":
      return ["details", "remove", "deactivate"];
    case "inactive":
      return ["details", "remove", "reactivate"];
    case "removed":
      return ["details", "restore"];
    case "invited":
      return ["details", "cancelInvite"];
  }
}

/** The change one action writes, or null when it doesn't apply to the row as it is. */
export function changeFor(u: AdminUser, action: Exclude<UserAction, "details" | "remove">): Change | null {
  if (action === "deactivate" && u.status === "active") return { status: "inactive" };
  if (action === "reactivate" && u.status === "inactive") return { status: "active" };
  if (action === "restore" && u.status === "removed" && u.removal) return { status: u.removal.before };
  if (action === "cancelInvite" && u.status === "invited") return { status: "cancelled" };
  return null;
}

export function removalFor(u: AdminUser, reasons: readonly RemoveReason[], other: string, today: DayKey): Change | null {
  if (u.status !== "active" && u.status !== "inactive") return null;
  if (!reasons.length) return null;
  if (reasons.includes("other") && !other.trim()) return null;
  return { status: "removed", before: u.status, removedOn: today, reasons: [...reasons], other: reasons.includes("other") ? other.trim().slice(0, OTHER_REASON_MAX) : "" };
}

/** The reasons as words, in the Figma's order ("Other" is the admin's own words). */
export function reasonsWords(reasons: readonly RemoveReason[], other: string): string[] {
  return REMOVE_REASONS.filter(([k]) => reasons.includes(k)).map(([k, w]) => (k === "other" ? other.trim() || w : w));
}

// ── Invite user ──────────────────────────────────────────────────────────────

export const NAME_MAX = 80;
export const EMAIL_MAX = 254;

export type InviteForm = { name: string; email: string; plan: PlanName | null; planEnds: DayKey | ""; inviteEnds: DayKey | "" };
export const EMPTY_INVITE: InviteForm = { name: "", email: "", plan: null, planEnds: "", inviteEnds: "" };

export type InviteErrors = Partial<Record<"name" | "email" | "plan" | "planEnds" | "inviteEnds", string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** What stops the invitation, field by field. `rows` are everyone on the page (an email can't be
 *  invited twice, nor someone who already has an account). */
export function inviteErrors(f: InviteForm, rows: readonly AdminUser[], today: DayKey): InviteErrors {
  const e: InviteErrors = {};
  if (!f.name.trim()) e.name = "Type their name.";
  const email = f.email.trim().toLowerCase();
  if (!email) e.email = "Type their email.";
  else if (!EMAIL.test(email)) e.email = "Type the whole email, like name@example.com.";
  else {
    const taken = rows.find((u) => u.email === email);
    if (taken) e.email = taken.status === "invited" ? `${taken.name} already has an invitation.` : `${taken.name} already has an account with this email.`;
  }
  if (!f.plan) e.plan = "Pick the plan they get.";
  if (f.plan !== "Free" && f.planEnds && f.planEnds <= today) e.planEnds = "Pick a day after today.";
  if (f.inviteEnds && f.inviteEnds <= today) e.inviteEnds = "Pick a day after today.";
  if (!e.planEnds && f.plan !== "Free" && f.planEnds && f.inviteEnds && f.planEnds < f.inviteEnds) e.planEnds = "The plan would end before the invitation does. Pick a later day.";
  return e;
}

export function inviteOf(f: InviteForm, id: string, today: DayKey): Invite | null {
  if (!f.plan) return null;
  return {
    id,
    name: f.name.trim().slice(0, NAME_MAX),
    email: f.email.trim().toLowerCase().slice(0, EMAIL_MAX),
    plan: f.plan,
    planEnds: f.plan === "Free" || !f.planEnds ? null : f.planEnds,
    inviteEnds: f.inviteEnds || null,
    sentOn: today,
  };
}

// ── Words ────────────────────────────────────────────────────────────────────

/** The quiet line under a row's status. */
export function statusNoteOf(u: AdminUser): string | null {
  if (u.status === "removed" && u.removal) return `Deleted for good on ${dayWords(u.removal.purgeOn)}`;
  if (u.status === "invited" && u.invite) {
    if (u.invite.expired) return `Expired ${dayWords(u.invite.ends!)}`;
    return u.invite.ends ? `Ends ${dayWords(u.invite.ends)}` : "Doesn't run out";
  }
  return null;
}


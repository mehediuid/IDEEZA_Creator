// Service Provider › Service Providers (Figma Super Admin V2 › Service Providers, 1068:53344).
//
// Everyone who works for creators on IDEEZA — freelancers and manufacturers — with what they have
// done here and where their account stands: Active, Pending (an application or an invitation waiting),
// Reopened (suspended or closed before, working again), Suspended, Closed (held one month, then
// deleted for good). The admin approves or rejects an application, suspends, reopens or closes an
// account, invites someone new and cancels an invitation nobody took up.
//
// Prototype only. The rows are made of:
// - the creator side's ten sample freelancers (Browse Freelancers) and eight sample manufacturers
//   (Send to Manufacture), Active — two of them Reopened — with their own e-mail, rating, finished
//   orders, earnings (Service Provider Analytics' figures), location, About and top services; the
//   day each joined is the day of their agreement pack on Documents and their first verified
//   capability (documents.ts joinedOnOf);
// - ten more people creators can't find: four applications waiting (no orders yet, identity not
//   checked), two invitations (one ran out), two suspended accounts and two closed in their month.
// What the admin does is kept in this browser (ideeza:admin:providers); it doesn't change what
// creators see. Days are worked out against the panel's sample day, never the clock.
//
// Fixed from the Figma (owner 2026-12-17 "Service providers"; the decisions are in HANDOFF):
// - The page is "Service Providers" (the Figma says Service Provider, Service provider List and
//   Service providers list); the invite dialog is "Invite service provider" (it said Invite user) and
//   its type is Freelancer or Manufacturer, as the list's (it offered Manufacturer and Company).
// - The menus say what they do: Approve, Reject, Suspend account, Reopen account, Close account (they
//   said Approved, Rejected, Suspended, Reopened, Closed). The Figma's "Remove user account" steps
//   close the account, so they say Close: menu, dialog and status are one word. Closed accounts are
//   held one month, as its warning says, and can be reopened in that month.
// - The Rating filter's steps are 4.5, 4, 3 and up and below 3 (it listed 5.00, 4.05, 4.00, 3.05 …),
//   plus No rating yet for those with no finished work.
// - The details say one count of finished orders (the Figma said 38 above and 15,233 below) and, for a
//   manufacturer, how often it delivers on time instead of hours worked; Website and Blog say what
//   they have ("Not added", "None yet") — providers keep neither on the creator side.
// - An application waits as Pending until it is approved (Active) or rejected (Closed); an invitation
//   waits as Pending with its last day under it.
//
// Relative imports only (node:test loads this).

import { addDays, type DayKey } from "../blog/date-range";
import { FREELANCERS } from "../freelance/people";
import { PROFILES } from "../freelance/profile-data";
import { serviceOf } from "../manufacturing/catalog";
import { MANUFACTURERS, placeOf } from "../manufacturing/manufacturers";
import { unit } from "./dashboard-data";
import { joinedOnOf, KIND_WORD, KINDS, type ProviderKind } from "./documents";
import { lifetimeEarnedOf } from "./providers-data";
import { REMOVE_HOLD_DAYS, REMOVE_REASONS, USER_TYPES, dayWords, emailOf, initialsOf, plural, reasonsWords, type RemoveReason, type UserType } from "./user-management";

export { KIND_WORD, KINDS, REMOVE_HOLD_DAYS, REMOVE_REASONS, USER_TYPES, dayWords, plural, reasonsWords, type ProviderKind, type RemoveReason, type UserType };

// ── Words ────────────────────────────────────────────────────────────────────

export type ProviderStatus = "active" | "pending" | "reopened" | "suspended" | "closed";
/** The Figma's Status menu order, and the list's. */
export const STATUSES: readonly ProviderStatus[] = ["active", "pending", "reopened", "suspended", "closed"];
export const STATUS_WORD: Record<ProviderStatus, string> = { active: "Active", pending: "Pending", reopened: "Reopened", suspended: "Suspended", closed: "Closed" };

/** "$95,743". */
export const moneyWords = (dollars: number) => `$${Math.round(dollars).toLocaleString("en-US")}`;

// ── A provider ───────────────────────────────────────────────────────────────

export type Closure = { on: DayKey; purgeOn: DayKey; reasons: readonly RemoveReason[]; other: string; rejected: boolean };
export type Invitation = { sentOn: DayKey; ends: DayKey | null; expired: boolean };

export type ServiceProvider = {
  id: string;
  kind: ProviderKind;
  name: string;
  initials: string;
  color: string;
  email: string;
  type: UserType;
  /** Their identity is checked. */
  verified: boolean;
  /** Orders (manufacturers) or jobs (freelancers) finished on IDEEZA. */
  completed: number;
  /** Dollars earned on IDEEZA. */
  earned: number;
  rating: number | null;
  reviews: number;
  /** Null until they join (an invitation). */
  joined: DayKey | null;
  location: string;
  about: string;
  services: readonly string[];
  /** A freelancer's hours worked. */
  hours: number | null;
  /** A manufacturer's on-time deliveries, %. */
  onTimePct: number | null;
  /** A manufacturer's size, "50–200". */
  employees: string | null;
  status: ProviderStatus;
  /** A Pending application: the day it came. */
  applied: DayKey | null;
  /** A Pending invitation. */
  invite: Invitation | null;
  /** The day it was suspended or reopened. */
  since: DayKey | null;
  closure: Closure | null;
  /** Creators find them on Browse Freelancers or Send to Manufacture. */
  listed: boolean;
  /** Sent from this page (not a sample). */
  invitedHere: boolean;
};

// ── The samples ──────────────────────────────────────────────────────────────

/** The panel's sample day: the samples' dates count back from it. */
const ANCHOR: DayKey = "2026-12-13";

/** A manufacturer's size from the work it does. */
const employeesOf = (ordersDone: number) => (ordersDone < 500 ? "10–50" : ordersDone < 1500 ? "50–200" : "200–500");
/** Some of the first providers came in on IDEEZA's invitation. */
const invitedOf = (id: string): UserType => (unit(`${id}:invited`) < 0.4 ? "Invited" : "General");

type Seed = Omit<ServiceProvider, "invitedHere">;
const base = { applied: null, invite: null, since: null, closure: null } as const;

/** Two of the listed ones were suspended once and work again. */
const REOPENED: Readonly<Record<string, DayKey>> = { deccan: "2026-10-15", aiko: "2026-11-20" };

const LISTED: readonly Seed[] = [
  ...FREELANCERS.map((f): Seed => {
    const p = PROFILES[f.id];
    return {
      ...base,
      id: f.id,
      kind: "freelancer",
      name: f.name,
      initials: f.initials,
      color: f.tone,
      email: f.email,
      type: invitedOf(f.id),
      verified: true,
      completed: p?.jobsCompleted ?? f.reviews,
      earned: lifetimeEarnedOf("freelancer", f.id),
      rating: f.rating,
      reviews: f.reviews,
      joined: joinedOnOf(f.id),
      location: f.location,
      about: p?.about ?? "",
      services: f.skills.slice(0, 3),
      hours: f.totalHours,
      onTimePct: null,
      employees: null,
      status: REOPENED[f.id] ? "reopened" : "active",
      since: REOPENED[f.id] ?? null,
      listed: true,
    };
  }),
  ...MANUFACTURERS.map((m): Seed => ({
    ...base,
    id: m.id,
    kind: "manufacturer",
    name: m.name,
    initials: m.initials,
    color: m.tone,
    email: emailOf(m.contact),
    type: invitedOf(m.id),
    verified: true,
    completed: m.ordersDone,
    earned: lifetimeEarnedOf("manufacturer", m.id),
    rating: m.rating,
    reviews: m.reviews,
    joined: joinedOnOf(m.id),
    location: placeOf(m),
    about: m.tagline,
    services: m.services.map((s) => serviceOf(s).title),
    hours: null,
    onTimePct: m.onTimePct,
    employees: employeesOf(m.ordersDone),
    status: REOPENED[m.id] ? "reopened" : "active",
    since: REOPENED[m.id] ?? null,
    listed: true,
  })),
];

type Extra = {
  id: string;
  kind: ProviderKind;
  name: string;
  /** Who answers for a company. */
  contact?: string;
  location: string;
  about: string;
  services: readonly string[];
  type: UserType;
  completed?: number;
  earned?: number;
  rating?: number;
  reviews?: number;
  hours?: number;
  onTimePct?: number;
  status: ProviderStatus;
  applied?: DayKey;
  invite?: { sentOn: DayKey; ends: DayKey | null };
  since?: DayKey;
  closure?: { on: DayKey; reasons: RemoveReason[]; other?: string };
  joined?: DayKey;
};

const COLORS = ["var(--color-blue-600)", "var(--color-teal-600)", "var(--color-orange-600)", "var(--color-violet-500)", "var(--color-gray-600)"];

/** People creators can't find: applications, invitations, suspended and closed accounts. */
const EXTRAS: readonly Extra[] = [
  {
    id: "sp-shenzhen-rapid",
    kind: "manufacturer",
    name: "Shenzhen Rapid PCB",
    contact: "Liang Wu",
    location: "Shenzhen, CN",
    about: "Two-day prototype boards and small runs, assembled in our own SMT line.",
    services: ["PCB Fabrication", "PCB Assembly (PCBA)", "Stencil"],
    type: "General",
    status: "pending",
    applied: "2026-12-10",
  },
  {
    id: "sp-krakow-assembly",
    kind: "manufacturer",
    name: "Kraków Electronics Assembly",
    contact: "Marta Nowak",
    location: "Kraków, PL",
    about: "European assembly for small and mid-size runs, with functional testing on every board.",
    services: ["PCB Assembly (PCBA)", "Testing", "Parts Sourcing"],
    type: "General",
    status: "pending",
    applied: "2026-12-06",
  },
  {
    id: "sp-amara-okafor",
    kind: "freelancer",
    name: "Amara Okafor",
    location: "Lagos, NG",
    about: "Firmware engineer for battery-powered sensors: low-power STM32 and nRF52 code, BLE and LoRa.",
    services: ["Embedded C", "nRF52", "Low-power firmware"],
    type: "General",
    status: "pending",
    applied: "2026-12-11",
  },
  {
    id: "sp-diego-ramirez",
    kind: "freelancer",
    name: "Diego Ramírez",
    location: "Monterrey, MX",
    about: "Mechanical designer for enclosures that print well and mould well, from sketch to STEP files.",
    services: ["Enclosure Design", "Fusion 360", "DFM for injection moulding"],
    type: "General",
    status: "pending",
    applied: "2026-12-08",
  },
  {
    id: "sp-hana-sato",
    kind: "freelancer",
    name: "Hana Sato",
    location: "Osaka, JP",
    about: "",
    services: [],
    type: "Invited",
    status: "pending",
    invite: { sentOn: "2026-12-05", ends: "2026-12-31" },
  },
  {
    id: "sp-baltic-boards",
    kind: "manufacturer",
    name: "Baltic Boards OÜ",
    contact: "Kristjan Tamm",
    location: "Tallinn, EE",
    about: "",
    services: [],
    type: "Invited",
    status: "pending",
    invite: { sentOn: "2026-11-10", ends: "2026-11-30" },
  },
  {
    id: "sp-victor-hale",
    kind: "freelancer",
    name: "Victor Hale",
    location: "Toronto, CA",
    about: "Embedded developer for Linux boards and Yocto builds.",
    services: ["Embedded Linux", "Yocto", "Device drivers"],
    type: "General",
    completed: 19,
    earned: 14_300,
    rating: 3.4,
    reviews: 14,
    hours: 520,
    status: "suspended",
    since: "2026-11-28",
    joined: "2025-04-17",
  },
  {
    id: "sp-nordic-proto",
    kind: "manufacturer",
    name: "Nordic Proto Works",
    contact: "Ingrid Solberg",
    location: "Oslo, NO",
    about: "Prototype boards and printed enclosures for Nordic hardware start-ups.",
    services: ["PCB Fabrication", "3D Printing / Enclosure"],
    type: "Invited",
    completed: 210,
    earned: 612_400,
    rating: 3.9,
    reviews: 48,
    onTimePct: 81,
    status: "suspended",
    since: "2026-12-02",
    joined: "2025-03-09",
  },
  {
    id: "sp-leah-brooks",
    kind: "freelancer",
    name: "Leah Brooks",
    location: "Denver, US",
    about: "Schematic reviews and component selection for consumer gadgets.",
    services: ["Schematic Review", "Component Selection"],
    type: "General",
    completed: 6,
    earned: 8_950,
    rating: 2.8,
    reviews: 5,
    hours: 140,
    status: "closed",
    closure: { on: "2026-11-30", reasons: ["inactivity"] },
    joined: "2025-06-02",
  },
  {
    id: "sp-gulf-circuits",
    kind: "manufacturer",
    name: "Gulf Circuits LLC",
    contact: "Omar Haddad",
    location: "Dubai, AE",
    about: "Board fabrication and assembly for the Gulf region.",
    services: ["PCB Fabrication", "PCB Assembly (PCBA)"],
    type: "General",
    completed: 130,
    earned: 338_200,
    rating: 4.1,
    reviews: 37,
    onTimePct: 88,
    status: "closed",
    closure: { on: "2026-12-04", reasons: ["contract"] },
    joined: "2025-05-21",
  },
];

const extraOf = (x: Extra, i: number): Seed => ({
  id: x.id,
  kind: x.kind,
  name: x.name,
  initials: initialsOf(x.name),
  color: COLORS[i % COLORS.length],
  email: emailOf(x.contact ?? x.name),
  type: x.type,
  // An application or invitation hasn't had its identity checked yet.
  verified: x.status !== "pending",
  completed: x.completed ?? 0,
  earned: x.earned ?? 0,
  rating: x.rating ?? null,
  reviews: x.reviews ?? 0,
  joined: x.invite ? null : (x.joined ?? x.applied ?? null),
  location: x.location,
  about: x.about,
  services: x.services,
  hours: x.kind === "freelancer" && !x.invite ? (x.hours ?? 0) : null,
  onTimePct: x.onTimePct ?? null,
  employees: x.kind === "manufacturer" && !x.invite ? employeesOf(x.completed ?? 0) : null,
  status: x.status,
  applied: x.applied ?? null,
  invite: x.invite ? { ...x.invite, expired: false } : null,
  since: x.since ?? null,
  closure: x.closure ? { on: x.closure.on, purgeOn: addDays(x.closure.on, REMOVE_HOLD_DAYS), reasons: x.closure.reasons, other: x.closure.other ?? "", rejected: false } : null,
  listed: false,
});

const SAMPLES: readonly Seed[] = [...LISTED, ...EXTRAS.map(extraOf)];

// ── What the admin did, kept in this browser ─────────────────────────────────

export type ProviderChange =
  | { status: "active" | "reopened" | "suspended"; on: DayKey }
  | { status: "closed"; on: DayKey; reasons: RemoveReason[]; other: string; rejected: boolean }
  /** A cancelled invitation: off the list. */
  | { status: "gone"; on: DayKey };
export type ProviderInvite = { id: string; name: string; email: string; kind: ProviderKind; ends: DayKey | null; sentOn: DayKey };
export type AdminProvidersStore = { v: 1; changes: Record<string, ProviderChange>; invites: ProviderInvite[] };
export const EMPTY_PROVIDERS: AdminProvidersStore = { v: 1, changes: {}, invites: [] };
export const STORE_KEY = "ideeza:admin:providers";

const isDay = (v: unknown): v is DayKey => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const REASON_KEYS = new Set<string>(REMOVE_REASONS.map(([k]) => k));

function changeOf(raw: unknown): ProviderChange | null {
  if (!raw || typeof raw !== "object") return null;
  const c = raw as Record<string, unknown>;
  if (!isDay(c.on)) return null;
  if (c.status === "active" || c.status === "reopened" || c.status === "suspended" || c.status === "gone") return { status: c.status, on: c.on };
  if (c.status === "closed" && Array.isArray(c.reasons)) {
    const reasons = c.reasons.filter((r): r is RemoveReason => typeof r === "string" && REASON_KEYS.has(r));
    return { status: "closed", on: c.on, reasons, other: typeof c.other === "string" ? c.other : "", rejected: c.rejected === true };
  }
  return null;
}

export function storeOf(raw: unknown): AdminProvidersStore {
  if (!raw || typeof raw !== "object" || (raw as { v?: unknown }).v !== 1) return EMPTY_PROVIDERS;
  const r = raw as { changes?: unknown; invites?: unknown };
  const changes: Record<string, ProviderChange> = {};
  if (r.changes && typeof r.changes === "object")
    for (const [id, c] of Object.entries(r.changes as Record<string, unknown>)) {
      const ok = changeOf(c);
      if (ok) changes[id] = ok;
    }
  const invites = Array.isArray(r.invites)
    ? r.invites.filter(
        (i): i is ProviderInvite =>
          !!i &&
          typeof i === "object" &&
          typeof (i as ProviderInvite).id === "string" &&
          typeof (i as ProviderInvite).name === "string" &&
          typeof (i as ProviderInvite).email === "string" &&
          KINDS.includes((i as ProviderInvite).kind) &&
          isDay((i as ProviderInvite).sentOn) &&
          ((i as ProviderInvite).ends === null || isDay((i as ProviderInvite).ends)),
      )
    : [];
  return { v: 1, changes, invites };
}

// ── The list ─────────────────────────────────────────────────────────────────

function inviteRow(i: ProviderInvite, n: number): Seed {
  return {
    ...base,
    id: i.id,
    kind: i.kind,
    name: i.name,
    initials: initialsOf(i.name),
    color: COLORS[n % COLORS.length],
    email: i.email,
    type: "Invited",
    verified: false,
    completed: 0,
    earned: 0,
    rating: null,
    reviews: 0,
    joined: null,
    location: "",
    about: "",
    services: [],
    hours: null,
    onTimePct: null,
    employees: null,
    status: "pending",
    invite: { sentOn: i.sentOn, ends: i.ends, expired: false },
    listed: false,
  };
}

function withChange(p: Seed, c: ProviderChange | undefined): Seed | null {
  if (!c) return p;
  if (c.status === "gone") return null;
  if (c.status === "closed")
    return { ...p, status: "closed", since: null, closure: { on: c.on, purgeOn: addDays(c.on, REMOVE_HOLD_DAYS), reasons: c.reasons, other: c.other, rejected: c.rejected } };
  if (c.status === "active") return { ...p, status: "active", applied: null, since: null, closure: null };
  return { ...p, status: c.status, since: c.on, closure: null };
}

const ORDER = new Map(STATUSES.map((s, i) => [s, i]));
/** The day that dates a row: joined, applied or invited. */
const dayOf = (p: ServiceProvider) => p.joined ?? p.applied ?? p.invite?.sentOn ?? "";

/** Everyone, as the admin left them: by status in the Figma's order, the newest first in each. A closed
 *  account is gone once its month is over; an invitation past its last day says so. */
export function providersOf(store: AdminProvidersStore, today: DayKey): ServiceProvider[] {
  const rows: ServiceProvider[] = [];
  const all = [...SAMPLES.map((p) => ({ p, here: false })), ...store.invites.map((i, n) => ({ p: inviteRow(i, n), here: true }))];
  for (const { p, here } of all) {
    const next = withChange(p, store.changes[p.id]);
    if (!next) continue;
    if (next.status === "closed" && next.closure && next.closure.purgeOn <= today) continue;
    const invite = next.invite ? { ...next.invite, expired: !!next.invite.ends && next.invite.ends < today } : null;
    rows.push({ ...next, invite, invitedHere: here });
  }
  return rows.sort((a, b) => (ORDER.get(a.status) ?? 0) - (ORDER.get(b.status) ?? 0) || dayOf(b).localeCompare(dayOf(a)) || a.name.localeCompare(b.name));
}

export const providerOf = (rows: readonly ServiceProvider[], id: string) => rows.find((p) => p.id === id) ?? null;

/** What sits under the status: the day that matters for it. */
export function statusNoteOf(p: ServiceProvider): string | null {
  if (p.invite) {
    if (p.invite.expired && p.invite.ends) return `Invitation ran out on ${dayWords(p.invite.ends)}`;
    return p.invite.ends ? `Invitation ends ${dayWords(p.invite.ends)}` : "Invitation sent";
  }
  if (p.status === "pending" && p.applied) return `Applied ${dayWords(p.applied)}`;
  if (p.status === "suspended" && p.since) return `Since ${dayWords(p.since)}`;
  if (p.status === "reopened" && p.since) return `On ${dayWords(p.since)}`;
  if (p.status === "closed" && p.closure) return `${p.closure.rejected ? "Application rejected · " : ""}Deleted for good on ${dayWords(p.closure.purgeOn)}`;
  return null;
}

// ── What the admin can do ────────────────────────────────────────────────────

export type ProviderAction = "details" | "approve" | "reject" | "suspend" | "reopen" | "close" | "message" | "cancelInvite";

export const ACTION_WORD: Record<ProviderAction, string> = {
  details: "View details",
  approve: "Approve",
  reject: "Reject",
  suspend: "Suspend account",
  reopen: "Reopen account",
  close: "Close account",
  message: "Message",
  cancelInvite: "Cancel invitation",
};

/** The ⋮ menu, in the Figma's order for each status. */
export function actionsOf(p: Pick<ServiceProvider, "status" | "invite" | "closure">): ProviderAction[] {
  if (p.invite) return ["details", "cancelInvite"];
  switch (p.status) {
    case "active":
    case "reopened":
      return ["details", "suspend", "message", "close"];
    case "suspended":
      return ["details", "reopen", "message"];
    case "pending":
      return ["details", "approve", "reject"];
    case "closed":
      return p.closure?.rejected ? ["details", "message"] : ["details", "reopen", "message"];
  }
}

/** The change an action writes. Undo writes back the change the row had before. */
export function changeFor(action: "approve" | "suspend" | "reopen" | "cancelInvite", today: DayKey): ProviderChange {
  if (action === "approve") return { status: "active", on: today };
  if (action === "suspend") return { status: "suspended", on: today };
  if (action === "reopen") return { status: "reopened", on: today };
  return { status: "gone", on: today };
}

export function closureFor(reasons: readonly RemoveReason[], other: string, today: DayKey, rejected = false): ProviderChange {
  return { status: "closed", on: today, reasons: [...reasons], other: other.trim().slice(0, 300), rejected };
}

/** Where Message goes: the admin's Messages with this person. */
export const messageHrefOf = (p: Pick<ServiceProvider, "email">) => `/admin/messages?to=${encodeURIComponent(p.email)}`;

// ── Search and filters ───────────────────────────────────────────────────────

export type RatingStep = "4.5" | "4" | "3" | "below3" | "none";
/** The Rating filter's steps, highest first. */
export const RATING_STEPS: readonly RatingStep[] = ["4.5", "4", "3", "below3", "none"];
export const RATING_WORD: Record<RatingStep, string> = {
  "4.5": "4.5 stars and up",
  "4": "4 stars and up",
  "3": "3 stars and up",
  below3: "Below 3 stars",
  none: "No rating yet",
};

function ratingFits(r: number | null, step: RatingStep): boolean {
  if (step === "none") return r === null;
  if (r === null) return false;
  return step === "below3" ? r < 3 : r >= Number(step);
}

export type ProviderFilters = { q: string; status: ProviderStatus | "all"; rating: RatingStep | "all"; type: UserType | "all" };
export const NO_PROVIDER_FILTERS: ProviderFilters = { q: "", status: "all", rating: "all", type: "all" };
export const isFiltered = (f: ProviderFilters) => !!f.q.trim() || f.status !== "all" || f.rating !== "all" || f.type !== "all";

/** By the provider's name (or e-mail), then status, rating and how they came in. */
export function filterProviders(rows: readonly ServiceProvider[], f: ProviderFilters): ServiceProvider[] {
  const q = f.q.trim().toLowerCase();
  return rows.filter(
    (p) =>
      (!q || p.name.toLowerCase().includes(q) || p.email.includes(q)) &&
      (f.status === "all" || p.status === f.status) &&
      (f.rating === "all" || ratingFits(p.rating, f.rating)) &&
      (f.type === "all" || p.type === f.type),
  );
}

// ── Inviting ─────────────────────────────────────────────────────────────────

export const NAME_MAX = 80;
export const EMAIL_MAX = 254;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type ProviderInviteForm = { name: string; email: string; kind: ProviderKind | null; ends: DayKey | "" };
export const EMPTY_PROVIDER_INVITE: ProviderInviteForm = { name: "", email: "", kind: null, ends: "" };
export type ProviderInviteErrors = Partial<Record<keyof ProviderInviteForm, string>>;

export function inviteErrors(f: ProviderInviteForm, rows: readonly ServiceProvider[], today: DayKey): ProviderInviteErrors {
  const e: ProviderInviteErrors = {};
  if (!f.name.trim()) e.name = "Type their name.";
  const email = f.email.trim().toLowerCase();
  if (!email) e.email = "Type their email.";
  else if (!EMAIL.test(email)) e.email = "Type the whole email, like name@example.com.";
  else {
    const taken = rows.find((p) => p.email === email);
    if (taken) e.email = taken.invite ? `${taken.name} already has an invitation.` : `${taken.name} already has an account with this email.`;
  }
  if (!f.kind) e.kind = "Pick freelancer or manufacturer.";
  if (f.ends && f.ends <= today) e.ends = "Pick a day after today.";
  return e;
}

export function inviteOf(f: ProviderInviteForm, id: string, today: DayKey): ProviderInvite | null {
  if (!f.kind || !f.name.trim()) return null;
  return { id, name: f.name.trim().slice(0, NAME_MAX), email: f.email.trim().toLowerCase().slice(0, EMAIL_MAX), kind: f.kind, ends: f.ends || null, sentOn: today };
}

export { ANCHOR as PROVIDERS_SAMPLE_DAY };

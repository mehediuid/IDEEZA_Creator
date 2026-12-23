// Super Admin › Notification (Figma Super Admin V2 › "Notification", 565:74166): the notices IDEEZA sends
// to the people on the platform, and what the creator's bell gets from them.
//
// A notification: a Subject, who gets it (User Type), a Notification Type, a Description (optional), who
// sent it and when. User Types are the people IDEEZA has: All, or one of Admin · Super Technician ·
// Technician (IDEEZA's staff, Finance › Payroll's people) · Manufacturer · Freelancer (Service Provider) ·
// User (the creators). The Figma's "Broadcast" and "Personal" are left out: the form can't say who a
// personal notice goes to, and "All" already reaches everyone. Notification Types: System and Marketing,
// and any type the admin adds from the form ("+ Add new Type"). "All" is no type (the Figma's form offered
// it): it stays in the filter only.
//
// Samples (Prototype only) are IDEEZA's own announcements of what really shipped and happened: the new AI
// credit prices and the Creator journey (15 Dec 2026), 3D print and the phone's IDEEZA AI (10 Dec 2026),
// Refer & Earn and staking, Send to Manufacture and freelance hiring for the creators; office holidays
// (Payroll's own calendar: holidayOf) and payday for the staff; the 10% freelance fee and the dispute
// rules (Service Provider › Dispute List) for freelancers and manufacturers. Each was sent by the staff
// member who held that designation on Payroll that day.
//
// A notification for User or All reaches the creator's bell in this browser (creatorNoticesOf →
// lib/notifications/sources.ts adminNotices). Editing one changes its words where people read it (it
// isn't sent again); deleting one takes it out of the list and out of people's notifications.
//
// The record `ideeza:admin:notification` holds only the admin's own changes: what they sent, edited,
// deleted and the types they added. Pure; relative imports only (node:test loads this). The creator's bell
// reads this module, so it stays light: a sample's sender is named from Payroll by notification-senders.ts,
// which only the panel loads.

import { dayKey, type DayKey } from "../blog/date-range";
import { LAUNCH } from "./dashboard-data";

// ── Who gets it ──────────────────────────────────────────────────────────────

export type Audience = "all" | "admin" | "super-technician" | "technician" | "manufacturer" | "freelancer" | "user";
/** The Figma's order, "Broadcast" left out. */
export const AUDIENCES: readonly Audience[] = ["all", "admin", "super-technician", "technician", "manufacturer", "freelancer", "user"];
export const AUDIENCE_WORD: Record<Audience, string> = {
  all: "All",
  admin: "Admin",
  "super-technician": "Super Technician",
  technician: "Technician",
  manufacturer: "Manufacturer",
  freelancer: "Freelancer",
  user: "User",
};
/** Who that is, in a line under the field. */
export const AUDIENCE_LINE: Record<Audience, string> = {
  all: "Everyone on IDEEZA: creators, service providers and staff.",
  admin: "IDEEZA's department heads.",
  "super-technician": "IDEEZA's Super Technicians.",
  technician: "IDEEZA's Technicians.",
  manufacturer: "Every manufacturer on Service Provider.",
  freelancer: "Every freelancer on Service Provider.",
  user: "Every creator. It shows in their notifications on IDEEZA.",
};
export const isAudience = (s: unknown): s is Audience => typeof s === "string" && (AUDIENCES as readonly string[]).includes(s);
/** Who sees it in the creator's bell. */
export const reachesCreators = (a: Audience) => a === "all" || a === "user";

// ── Notification types ───────────────────────────────────────────────────────

export type NoticeType = { id: string; name: string };
export const BUILT_IN_TYPES: readonly NoticeType[] = [
  { id: "system", name: "System" },
  { id: "marketing", name: "Marketing" },
];
export const TYPE_NAME_MAX = 30;

/** Every type: the two IDEEZA has, then the ones added here, in the order they were added. */
export const typesOf = (s: NotificationStore): NoticeType[] => [...BUILT_IN_TYPES, ...s.types];
export const typeNameOf = (types: readonly NoticeType[], id: string) => types.find((t) => t.id === id)?.name ?? "System";

/** What is wrong with a new type's name, or null. */
export function typeProblemOf(name: string, types: readonly NoticeType[]): string | null {
  const n = name.trim();
  if (!n) return "Type a name for the new type.";
  if (n.length > TYPE_NAME_MAX) return `Keep it to ${TYPE_NAME_MAX} characters.`;
  if (n.toLowerCase() === "all") return "“All” is the filter’s word for every type. Pick another name.";
  const same = types.find((t) => t.name.toLowerCase() === n.toLowerCase());
  return same ? `There is already a type called ${same.name}.` : null;
}

export function withType(s: NotificationStore, name: string): { store: NotificationStore; type: NoticeType } | null {
  if (typeProblemOf(name, typesOf(s))) return null;
  let n = s.types.length + 1;
  while (s.types.some((t) => t.id === `type-${n}`)) n += 1;
  const type = { id: `type-${n}`, name: name.trim().replace(/\s+/g, " ") };
  return { store: { ...s, types: [...s.types, type] }, type };
}

// ── A notification ───────────────────────────────────────────────────────────

/** Who sent it: the panel's role, or a sample's designation on Payroll (`name` "" until
 *  notification-senders.ts names whoever held it that day). */
export type Sender = { name: string; role: string };
export type AdminNotification = {
  id: string;
  subject: string;
  description: string;
  audience: Audience;
  type: string;
  /** When it was sent (epoch ms). */
  sentAt: number;
  by: Sender;
  /** Where a creator's notice opens (samples about a page; the rest open the notifications page). */
  href: string;
  editedAt: number | null;
};

/** The creator's notifications page: a notice sent from here opens it. */
export const NOTIFICATIONS_HREF = "/notifications";
/** The panel's signed-in role: what this browser sends goes out as it. */
export const PANEL_SENDER: Sender = { name: "Super Admin", role: "Super Admin" };

type Sample = {
  id: string;
  /** Local day and time it went out. */
  day: DayKey;
  time: [number, number];
  audience: Audience;
  type: "system" | "marketing";
  subject: string;
  description: string;
  /** The designation on Payroll of whoever sent it. */
  from: string;
  href?: string;
};

// Holidays come from Payroll's own calendar (holidayOf): the notices name the day it gives.
const SAMPLES: readonly Sample[] = [
  {
    id: "NTF-1001",
    day: "2025-01-02",
    time: [10, 0],
    audience: "all",
    type: "system",
    subject: "Welcome to IDEEZA",
    description:
      "IDEEZA is open. Creators turn an idea into a product with IDEEZA AI, freelancers and manufacturers help them build it, and every product can be sold on the marketplace.",
    from: "Operations Manager",
    href: "/",
  },
  {
    id: "NTF-1002",
    day: "2026-10-18",
    time: [9, 30],
    audience: "super-technician",
    type: "system",
    subject: "Durga Puja: the offices close on 21 Oct",
    description:
      "Wednesday 21 October is Durga Puja, a public holiday. The Dhaka and Chattogram offices are closed, and time tracking doesn't count the day. Hand over open tasks to your team before you leave on Tuesday.",
    from: "Admin Manager",
  },
  {
    id: "NTF-1003",
    day: "2026-11-29",
    time: [11, 0],
    audience: "user",
    type: "marketing",
    subject: "Hire a freelancer for your project",
    description: "Post a job from Manage Works › Freelance, compare proposals and hire. Your payment waits in escrow until you approve the work.",
    from: "Support Lead",
    href: "/freelance",
  },
  {
    id: "NTF-1004",
    day: "2026-11-29",
    time: [11, 30],
    audience: "freelancer",
    type: "system",
    subject: "The 10% platform fee",
    description:
      "When a creator hires you, IDEEZA adds a 10% platform fee on top of what they pay. You receive the full amount you agreed for each milestone or each week of hours.",
    from: "Finance Manager",
  },
  {
    id: "NTF-1005",
    day: "2026-11-30",
    time: [10, 0],
    audience: "user",
    type: "system",
    subject: "Send your project to manufacturers",
    description:
      "Send a project to manufacturers from its ⋯ menu: fill in the PCB or 3D details, ask for quotes, compare them and pay at checkout. IDEEZA holds your payment until you confirm the delivery.",
    from: "Support Lead",
    href: "/manufacturing",
  },
  {
    id: "NTF-1006",
    day: "2026-11-30",
    time: [16, 0],
    audience: "technician",
    type: "system",
    subject: "November salaries are paid",
    description:
      "Salaries for November were paid today, the last day of the month, to the bank account on your payslip. Your payslip shows the days you worked, your leave and every deduction.",
    from: "Finance Manager",
  },
  {
    id: "NTF-1007",
    day: "2026-12-02",
    time: [12, 0],
    audience: "all",
    type: "system",
    subject: "Messages: send a photo or a PDF",
    description: "The + beside the message box now offers Photo and PDF, so you can share a picture or a document in any conversation.",
    from: "Support Lead",
    href: "/messages",
  },
  {
    id: "NTF-1008",
    day: "2026-12-04",
    time: [10, 0],
    audience: "user",
    type: "marketing",
    subject: "Refer & Earn",
    description: "Share your referral link: when a friend buys IDZ through it, you earn tokens and points. Find your link in Earn › Refer on the IDEEZA app.",
    from: "Support Lead",
    href: "/m/earn/refer",
  },
  {
    id: "NTF-1009",
    day: "2026-12-04",
    time: [10, 30],
    audience: "user",
    type: "marketing",
    subject: "Stake your IDZ",
    description: "Lock IDZ in a staking contract and earn a reward when the lock-up ends. Stake from Earn › Stake on the IDEEZA app.",
    from: "Finance Manager",
    href: "/m/earn/stake",
  },
  {
    id: "NTF-1010",
    day: "2026-12-10",
    time: [10, 0],
    audience: "user",
    type: "system",
    subject: "3D print from the 3D Module tab",
    description:
      "Open a product's 3D Module tab and press 3D print: pick your printer, set the properties, connect the printer and print. A Physical NFT copy you bought prints from your Purchased page and uses 1 unit.",
    from: "Head of Engineering",
    href: "/projects",
  },
  {
    id: "NTF-1011",
    day: "2026-12-10",
    time: [10, 15],
    audience: "user",
    type: "system",
    subject: "IDEEZA AI on your phone",
    description:
      "Describe an idea in the IDEEZA app: it asks what the product needs, shows the plan and builds while you do something else. Answer its questions and ask for changes in the same conversation.",
    from: "Head of Design",
    href: "/m",
  },
  {
    id: "NTF-1012",
    day: "2026-12-13",
    time: [9, 0],
    audience: "technician",
    type: "system",
    subject: "Victory Day: the offices close on 16 Dec",
    description: "Wednesday 16 December is Victory Day, a public holiday. The offices are closed and time tracking doesn't count the day.",
    from: "Admin Manager",
  },
  {
    id: "NTF-1013",
    day: "2026-12-15",
    time: [10, 0],
    audience: "user",
    type: "system",
    subject: "New AI credit prices",
    description:
      "A product now costs 100 credits at Medium quality (70 at Low, 130 at High). Plans and packs follow: Free starts with 150 credits, Tinkerer gives 500, Builder 700 and Disruptor 1,500 a month. Credits you already had were multiplied by 12.5, so they buy as much as before.",
    from: "Finance Manager",
    href: "/settings/plan",
  },
  {
    id: "NTF-1014",
    day: "2026-12-15",
    time: [10, 5],
    audience: "user",
    type: "marketing",
    subject: "Creator journey: earn up to 1,000 AI credits",
    description:
      "Five stages take you from your first product to selling it. Stages 1, 3 and 5 give 150, 200 and 500 AI credits. The card at the top of Home shows where you are.",
    from: "Support Lead",
    href: "/",
  },
  {
    id: "NTF-1015",
    day: "2026-12-18",
    time: [11, 0],
    audience: "freelancer",
    type: "system",
    subject: "How disputes on a contract work",
    description:
      "If a creator opens a dispute on your contract, IDEEZA answers within 7 business days. Reply in the case with your side and your files; IDEEZA then decides where the money goes.",
    from: "Operations Manager",
  },
  {
    id: "NTF-1016",
    day: "2026-12-18",
    time: [11, 15],
    audience: "manufacturer",
    type: "system",
    subject: "How disputes on an order work",
    description:
      "A creator can open a dispute on a delivered order. You and the creator answer in turn, up to 3 rounds. If you still don't agree, a lawyer's fee of $500 is shared and the case goes to court.",
    from: "Operations Manager",
  },
  {
    id: "NTF-1017",
    day: "2026-12-20",
    time: [9, 30],
    audience: "admin",
    type: "system",
    subject: "Christmas Day: the offices close on 24 Dec",
    description:
      "Thursday 24 December is Christmas Day on IDEEZA's calendar. The offices are closed; approve your team's leave requests for the week before then.",
    from: "Admin Manager",
  },
  {
    id: "NTF-1018",
    day: "2026-12-21",
    time: [15, 0],
    audience: "admin",
    type: "system",
    subject: "December payroll",
    description: "December's payslips are paid on 31 December. Send increments, promotions and unpaid leave for your department to Finance by 28 December.",
    from: "Finance Manager",
  },
];

const atOf = (day: DayKey, [h, m]: [number, number]) => {
  const [y, mo, d] = day.split("-").map(Number);
  return new Date(y, mo - 1, d, h, m).getTime();
};

const sampleCache = new Map<string, AdminNotification>();
function sampleOf(s: Sample): AdminNotification {
  const hit = sampleCache.get(s.id);
  if (hit) return hit;
  const out: AdminNotification = {
    id: s.id,
    subject: s.subject,
    description: s.description,
    audience: s.audience,
    type: s.type,
    sentAt: atOf(s.day, s.time),
    by: { name: "", role: s.from },
    href: s.href ?? NOTIFICATIONS_HREF,
    editedAt: null,
  };
  sampleCache.set(s.id, out);
  return out;
}

/** The sample notifications sent by `now` (never one from the future), oldest first. */
export const samplesBy = (now: number): AdminNotification[] => SAMPLES.filter((s) => s.day >= LAUNCH && atOf(s.day, s.time) <= now).map(sampleOf);
export const SAMPLE_IDS: readonly string[] = SAMPLES.map((s) => s.id);
/** The sample's day and designation, for the tests. */
export const sampleFacts = SAMPLES.map((s) => ({ id: s.id, day: s.day, from: s.from, audience: s.audience, subject: s.subject }));

// ── The admin's record ───────────────────────────────────────────────────────

export const NOTIFICATION_KEY = "ideeza:admin:notification";
export type Edit = { subject: string; description: string; audience: Audience; type: string; editedAt: number };
export type NotificationStore = { v: 1; sent: AdminNotification[]; edits: Record<string, Edit>; deleted: string[]; types: NoticeType[] };
export const EMPTY_NOTIFICATIONS: NotificationStore = { v: 1, sent: [], edits: {}, deleted: [], types: [] };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

export const SUBJECT_MAX = 120;
export const DESCRIPTION_MAX = 1000;

function notificationOf(v: unknown): AdminNotification | null {
  if (!isObj(v) || typeof v.id !== "string" || !isAudience(v.audience)) return null;
  const subject = str(v.subject, SUBJECT_MAX).trim();
  const sentAt = num(v.sentAt);
  if (!subject || sentAt === null) return null;
  const by = isObj(v.by) ? { name: str(v.by.name, 80) || PANEL_SENDER.name, role: str(v.by.role, 80) || PANEL_SENDER.role } : PANEL_SENDER;
  return {
    id: v.id,
    subject,
    description: str(v.description, DESCRIPTION_MAX),
    audience: v.audience,
    type: str(v.type, 40) || "system",
    sentAt,
    by,
    href: typeof v.href === "string" && v.href.startsWith("/") ? v.href : NOTIFICATIONS_HREF,
    editedAt: num(v.editedAt),
  };
}

/** A stored record → the store (anything unreadable dropped). */
export function notificationStoreOf(raw: unknown): NotificationStore {
  if (!isObj(raw)) return EMPTY_NOTIFICATIONS;
  const sent = Array.isArray(raw.sent) ? raw.sent.map(notificationOf).filter((n): n is AdminNotification => !!n) : [];
  const edits: Record<string, Edit> = {};
  if (isObj(raw.edits)) {
    for (const [id, e] of Object.entries(raw.edits)) {
      if (!isObj(e) || !isAudience(e.audience)) continue;
      const subject = str(e.subject, SUBJECT_MAX).trim();
      const editedAt = num(e.editedAt);
      if (!subject || editedAt === null) continue;
      edits[id] = { subject, description: str(e.description, DESCRIPTION_MAX), audience: e.audience, type: str(e.type, 40) || "system", editedAt };
    }
  }
  const deleted = Array.isArray(raw.deleted) ? [...new Set(raw.deleted.filter((d): d is string => typeof d === "string"))] : [];
  const types: NoticeType[] = [];
  if (Array.isArray(raw.types)) {
    for (const t of raw.types) {
      if (!isObj(t) || typeof t.id !== "string" || typeof t.name !== "string") continue;
      const name = t.name.trim().slice(0, TYPE_NAME_MAX);
      if (name && !types.some((x) => x.id === t.id) && !BUILT_IN_TYPES.some((b) => b.id === t.id)) types.push({ id: t.id, name });
    }
  }
  return { v: 1, sent, edits, deleted, types };
}

/** Every notification the list shows, newest first: the samples sent by now and what was sent here,
 *  with the admin's edits, less the deleted ones. */
export function notificationsOf(s: NotificationStore, now: number): AdminNotification[] {
  const gone = new Set(s.deleted);
  return [...samplesBy(now), ...s.sent]
    .filter((n) => !gone.has(n.id))
    .map((n) => {
      const e = s.edits[n.id];
      return e ? { ...n, subject: e.subject, description: e.description, audience: e.audience, type: e.type, editedAt: e.editedAt } : n;
    })
    .sort((a, b) => b.sentAt - a.sentAt || b.id.localeCompare(a.id));
}

// ── The form ─────────────────────────────────────────────────────────────────

export type NotificationForm = { subject: string; audience: Audience | null; type: string | null; description: string };
export const EMPTY_FORM: NotificationForm = { subject: "", audience: null, type: null, description: "" };
export type FormField = "subject" | "audience" | "type" | "description";
export type FormProblems = Partial<Record<FormField, string>>;

export const formOf = (n: AdminNotification): NotificationForm => ({ subject: n.subject, audience: n.audience, type: n.type, description: n.description });
export const sameForm = (a: NotificationForm, b: NotificationForm) =>
  a.subject.trim() === b.subject.trim() && a.audience === b.audience && a.type === b.type && a.description.trim() === b.description.trim();

export function formProblemsOf(f: NotificationForm, types: readonly NoticeType[]): FormProblems {
  const out: FormProblems = {};
  const subject = f.subject.trim();
  if (!subject) out.subject = "Write a subject.";
  else if (subject.length > SUBJECT_MAX) out.subject = `Keep the subject to ${SUBJECT_MAX} characters.`;
  if (!f.audience) out.audience = "Pick who gets it.";
  if (!f.type) out.type = "Pick a notification type.";
  else if (!types.some((t) => t.id === f.type)) out.type = "That type is no longer there. Pick another.";
  if (f.description.trim().length > DESCRIPTION_MAX) out.description = `Keep the description to ${DESCRIPTION_MAX} characters.`;
  return out;
}
const ORDER: readonly FormField[] = ["subject", "audience", "type", "description"];
export const firstProblemOf = (p: FormProblems): string | null => ORDER.map((k) => p[k]).find(Boolean) ?? null;

/** A new notification sent now from the form, or null while it has a problem. */
export function sendOf(s: NotificationStore, f: NotificationForm, now: number): { store: NotificationStore; sent: AdminNotification } | null {
  if (firstProblemOf(formProblemsOf(f, typesOf(s))) || !f.audience || !f.type) return null;
  const used = new Set([...SAMPLE_IDS, ...s.sent.map((n) => n.id)]);
  let n = 1001 + SAMPLES.length + s.sent.length;
  while (used.has(`NTF-${n}`)) n += 1;
  const sent: AdminNotification = {
    id: `NTF-${n}`,
    subject: f.subject.trim(),
    description: f.description.trim(),
    audience: f.audience,
    type: f.type,
    sentAt: now,
    by: PANEL_SENDER,
    href: NOTIFICATIONS_HREF,
    editedAt: null,
  };
  return { store: { ...s, sent: [...s.sent, sent] }, sent };
}

/** The same notification with the form's words (not sent again), or null while the form has a problem. */
export function editOf(s: NotificationStore, id: string, f: NotificationForm, now: number): NotificationStore | null {
  if (firstProblemOf(formProblemsOf(f, typesOf(s))) || !f.audience || !f.type) return null;
  return {
    ...s,
    edits: { ...s.edits, [id]: { subject: f.subject.trim(), description: f.description.trim(), audience: f.audience, type: f.type, editedAt: now } },
  };
}

export const withoutNotification = (s: NotificationStore, id: string): NotificationStore =>
  s.deleted.includes(id) ? s : { ...s, deleted: [...s.deleted, id] };

// ── The list's search and filters ────────────────────────────────────────────

export type NotificationFilters = { q: string; audience: Audience | "all"; type: string | "all" };
export const NO_FILTERS: NotificationFilters = { q: "", audience: "all", type: "all" };
export const isFiltered = (f: NotificationFilters) => f.q.trim() !== "" || f.audience !== "all" || f.type !== "all";

/** Search reads the subject and the description; User Type keeps the ones sent to that group (not
 *  those sent to All); Notification Type keeps that type. */
export function filterNotifications(list: readonly AdminNotification[], f: NotificationFilters): AdminNotification[] {
  const q = f.q.trim().toLowerCase();
  return list.filter(
    (n) =>
      (!q || n.subject.toLowerCase().includes(q) || n.description.toLowerCase().includes(q)) &&
      (f.audience === "all" || n.audience === f.audience) &&
      (f.type === "all" || n.type === f.type),
  );
}

// ── Words ────────────────────────────────────────────────────────────────────

const CLOCK = new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });
const DAY = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" });
/** "15-Dec-2026": the panel's day form (payroll-actions dayWords), written here so the bell stays light. */
export const sentDayWords = (at: number) =>
  DAY.format(new Date(`${dayKey(at)}T00:00:00`))
    .replace(/ /g, "-")
    .replace("Sept", "Sep");
/** "10:05 AM". */
export const sentClockWords = (at: number) => CLOCK.format(new Date(at));
/** "Naim Rahman · Finance Manager", or "Super Admin" when the panel sent it. */
export const senderWords = (b: Sender) => (!b.name || b.name === b.role ? b.role : `${b.name} · ${b.role}`);

// ── What reaches the creator's bell ──────────────────────────────────────────

/** One notice for the creator side (lib/notifications/sources.ts adminNotices reads this shape). */
export type CreatorNotice = { id: string; subject: string; description: string; typeName: string; at: number; href: string };

/** Notifications sent to User or All by `now`, as the creator's bell gets them. */
export function creatorNoticesOf(s: NotificationStore, now: number): CreatorNotice[] {
  const types = typesOf(s);
  return notificationsOf(s, now)
    .filter((n) => reachesCreators(n.audience))
    .map((n) => ({ id: n.id, subject: n.subject, description: n.description, typeName: typeNameOf(types, n.type), at: n.sentAt, href: n.href }));
}

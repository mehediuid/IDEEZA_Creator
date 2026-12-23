// Super Admin › Feedback (Figma Super Admin V2 › Feedback, 1819:13411): what people sent the IDEEZA team
// with Report a problem, and how far the team is with each.
//
// A feedback IS a Report a problem report (lib/support/problem-report.ts; the web dialog
// components/support/report-problem.tsx and the phone's components/mobile/help/report-screen.tsx), so
// its fields are the report's:
// - Category = what it's about (KINDS: "Something's broken", "The AI got it wrong", "It's slow", "It's
//   confusing", "I have an idea", "Something else"). The Figma's Marketing / Seals / Profile / Loading
//   (and the details' Finance) are not things a report says; one list, ours.
// - Priority = PRIORITY_OF its impact (I'm stuck → High, It slows me down → Medium, Not much → Low). An
//   idea is never asked how much it's in the way, so it has none: "—".
// - Title = titleOf (the first sentence of what was written), Description = the words.
// - Page Name = the page it was sent from, in page-context's words (placeLine: "Product page · 65W GaN
//   charger board › GaN Charger"); a report sent with "Send page and device details" unticked says so.
// - Attachment = its images (up to IMAGES_MAX).
// - User type = who sent it: User (a creator) or Service Provider (a freelancer or a manufacturer, from
//   their own panels); the details name them and say which.
// - Status (Pending · In progress · Complete · Ignored) is the team's: every report starts Pending.
//
// Two sources, one list, newest first:
// - samples (Prototype only): reports a creator on User Management would send about the pages that
//   exist, and reports from the sample freelancers and manufacturers on Service Provider › Service
//   Providers about their panels. Their pictures are the sample projects' own. Times count back from the
//   panel's sample day, never the clock, so the page reads the same on every visit.
// - the reports sent from THIS browser: the dialog and the phone screen keep a copy of what they sent
//   (lib/data/reports.ts, ideeza:support:sent). A copy kept before 2026-12-22 has only its reference,
//   kind and title, and says that the rest wasn't kept.
//
// What the admin changes is kept in this browser (ideeza:admin:feedback): each report's status.
// Relative imports only (node:test loads this).

import { normalizeSentReports, type SentReport } from "../data/reports";
import { KINDS, PRIORITY_OF, titleOf, type ReportImpact, type ReportKind } from "../support/problem-report";
import { pageRefFor, placeLine } from "../support/page-context";
import { unit } from "./dashboard-data";
import { panelDayWords as dayWords } from "./words";
import { EMPTY_PROJECTS, projectsOf, type AdminProject } from "./projects";
import { SAMPLE_ANCHOR } from "./sample-day";
import { EMPTY_PROVIDERS, providersOf, type ServiceProvider } from "./service-providers";
import { EMPTY_STORE, usersOf, type AdminUser } from "./user-management";
import { addDays, dateOf, dayKey, type DayKey } from "../blog/date-range";

export { dayWords };

// ── Words ────────────────────────────────────────────────────────────────────

export type FeedbackStatus = "progress" | "complete" | "pending" | "ignored";
/** The Figma's Status menu order. */
export const STATUSES: readonly FeedbackStatus[] = ["progress", "complete", "pending", "ignored"];
export const STATUS_WORD: Record<FeedbackStatus, string> = { progress: "In progress", complete: "Complete", pending: "Pending", ignored: "Ignored" };

export type Priority = "high" | "medium" | "low";
export const PRIORITIES: readonly Priority[] = ["high", "medium", "low"];
export const PRIORITY_WORD: Record<Priority, string> = { high: "High", medium: "Medium", low: "Low" };
/** An idea has no priority. */
export const NO_PRIORITY = "—";

export type UserType = "provider" | "user";
/** The Figma's User type menu order. */
export const USER_TYPES: readonly UserType[] = ["provider", "user"];
export const USER_TYPE_WORD: Record<UserType, string> = { provider: "Service Provider", user: "User" };

export const CATEGORY_WORD = Object.fromEntries(KINDS.map((k) => [k.value, k.label])) as Record<ReportKind, string>;
export const CATEGORIES: readonly ReportKind[] = KINDS.map((k) => k.value);

export type SenderRole = "User" | "Freelancer" | "Manufacturer";

export type Sender = {
  name: string;
  initials: string;
  color: string | null;
  email: string | null;
  role: SenderRole;
  /** On User Management. */
  userId: string | null;
  /** On Service Provider › Service Providers. */
  providerId: string | null;
};

export type Feedback = {
  /** "sample-3" or "sent-R-7F3A2C". */
  id: string;
  /** The reference the sender can quote: "R-7F3A2C". */
  ref: string;
  sender: Sender | null;
  userType: UserType;
  kind: ReportKind;
  impact: ReportImpact | null;
  priority: Priority | null;
  title: string;
  /** Null for a copy kept before the words were kept. */
  details: string | null;
  /** The page it was sent from; null when its details weren't sent; undefined when not kept. */
  page: string | null | undefined;
  images: readonly string[];
  at: number;
  status: FeedbackStatus;
  /** Sent from this browser. */
  here: boolean;
};

// ── The admin's record ───────────────────────────────────────────────────────

export const FEEDBACK_KEY = "ideeza:admin:feedback";
export type FeedbackStore = { v: 1; statuses: Record<string, FeedbackStatus> };
export const EMPTY_FEEDBACK: FeedbackStore = { v: 1, statuses: {} };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isStatus = (v: unknown): v is FeedbackStatus => typeof v === "string" && (STATUSES as readonly string[]).includes(v);

export function feedbackStoreOf(raw: unknown): FeedbackStore {
  if (!isObj(raw) || !isObj(raw.statuses)) return EMPTY_FEEDBACK;
  const statuses: Record<string, FeedbackStatus> = {};
  for (const [id, s] of Object.entries(raw.statuses)) if (isStatus(s)) statuses[id] = s;
  return { v: 1, statuses };
}

export const withStatus = (s: FeedbackStore, id: string, status: FeedbackStatus): FeedbackStore => ({ ...s, statuses: { ...s.statuses, [id]: status } });

// ── The samples ──────────────────────────────────────────────────────────────

/** The newest report came in the day before the panel's sample day. */
const NEWEST: DayKey = addDays(SAMPLE_ANCHOR, -1);

let PROJECTS: AdminProject[] | null = null;
const sampleProjects = () => (PROJECTS ??= projectsOf(EMPTY_PROJECTS, SAMPLE_ANCHOR));
let USERS: AdminUser[] | null = null;
const sampleUsers = () => (USERS ??= usersOf(EMPTY_STORE, SAMPLE_ANCHOR).filter((u) => u.status === "active" || u.status === "inactive"));
let PROVIDERS: ServiceProvider[] | null = null;
const sampleProviders = () => (PROVIDERS ??= providersOf(EMPTY_PROVIDERS, SAMPLE_ANCHOR).filter((p) => p.listed));

function userSender(id: string): Sender {
  const u = sampleUsers().find((x) => x.id === id);
  if (!u) throw new Error(`No sample user ${id}`);
  return { name: u.name, initials: u.initials, color: u.color, email: u.email, role: "User", userId: u.id, providerId: null };
}

function providerSender(id: string): Sender {
  const p = sampleProviders().find((x) => x.id === id);
  if (!p) throw new Error(`No sample provider ${id}`);
  return { name: p.name, initials: p.initials, color: p.color, email: p.email, role: p.kind === "manufacturer" ? "Manufacturer" : "Freelancer", userId: null, providerId: p.id };
}

/** Where a sample was sent from: a creator's page (its route, named as page-context names it, with
 *  the project and product), or a page of a provider's own panel. */
type Where = { route: string; project?: string; product?: string } | { panel: string };
/** A picture of a sample project ("p4") or one of its products ("p4:charger"). */
type Pic = string;

type Seed = {
  who: { user: string } | { provider: string };
  kind: ReportKind;
  impact: ReportImpact | null;
  details: string;
  where: Where;
  pics?: Pic[];
  daysBack: number;
  status: FeedbackStatus;
};

const SEEDS: readonly Seed[] = [
  {
    who: { user: "c8" },
    kind: "bug",
    impact: "blocked",
    details: "Publishing the Climate Node fails at Sign and list. The wallet opens, I sign, and then it says the listing wasn't saved. I tried three times.",
    where: { route: "/projects/p32", project: "p32" },
    pics: ["p32"],
    daysBack: 0,
    status: "pending",
  },
  {
    who: { provider: "precision-circuit" },
    kind: "bug",
    impact: "blocked",
    details: "A quote request says the board has 2 layers, but the Gerber files in it have 4 layers. I can't price it until I know which is right.",
    where: { panel: "Shop panel › Quotes" },
    pics: ["p9"],
    daysBack: 1,
    status: "pending",
  },
  {
    who: { user: "u03" },
    kind: "bug",
    impact: "blocked",
    details: "My build stopped at the PCB step. The progress line has said 62% for an hour, and Stop and Continue do nothing.",
    where: { route: "/ai/run" },
    daysBack: 1,
    status: "progress",
  },
  {
    who: { user: "c4" },
    kind: "slow",
    impact: "slowed",
    details: "The 3D Module tab takes about 40 seconds to show the GaN Charger's case on my laptop, and turning it stutters the whole time.",
    where: { route: "/projects/p4/products/charger", project: "p4", product: "charger" },
    pics: ["p4:charger"],
    daysBack: 2,
    status: "progress",
  },
  {
    who: { provider: "kael" },
    kind: "bug",
    impact: "blocked",
    details: "The work diary stopped taking screenshots after 3 pm yesterday, so those hours show as manual time and the client can't see them.",
    where: { panel: "Freelancer Panel › Work diary" },
    daysBack: 3,
    status: "progress",
  },
  {
    who: { user: "u12" },
    kind: "bug",
    impact: "fyi",
    details: "After I asked for a change, the Download list shows the firmware twice. Both files are the same.",
    where: { route: "/ai/run" },
    daysBack: 3,
    status: "complete",
  },
  {
    who: { user: "u17" },
    kind: "confusing",
    impact: "slowed",
    details: "I couldn't tell how many credits a change would cost before I asked for it. The price only shows on the card after IDEEZA AI has thought about it.",
    where: { route: "/ai/run" },
    daysBack: 4,
    status: "complete",
  },
  {
    who: { user: "c3" },
    kind: "bug",
    impact: "slowed",
    details: "3D print says the E-ink Watch's case doesn't fit my printer. The case is about 40 mm and my printer's bed is 256 mm.",
    where: { route: "/projects/p3/products/watch", project: "p3", product: "watch" },
    pics: ["p3:watch"],
    daysBack: 5,
    status: "progress",
  },
  {
    who: { user: "c1" },
    kind: "ai",
    impact: "slowed",
    details: "The Hexapod's BOM lists two servo drivers, but the schematic only draws one. Which one is right?",
    where: { route: "/projects/p1/products/hexapod", project: "p1", product: "hexapod" },
    pics: ["p1:hexapod"],
    daysBack: 6,
    status: "progress",
  },
  {
    who: { provider: "pearl-river" },
    kind: "confusing",
    impact: "slowed",
    details: "When a creator asks for a revised quote, I can't see what they want changed. The request only says Revised Quote Requested.",
    where: { panel: "Shop panel › Quotes" },
    daysBack: 7,
    status: "progress",
  },
  {
    who: { user: "c2" },
    kind: "ai",
    impact: "blocked",
    details: "IDEEZA AI wrote firmware for the Lo-fi Pedal that uses a pin the schematic leaves unconnected, so the design check fails every time.",
    where: { route: "/projects/p10/products/pedal", project: "p10", product: "pedal" },
    pics: ["p10:pedal"],
    daysBack: 8,
    status: "pending",
  },
  {
    who: { user: "u10" },
    kind: "idea",
    impact: null,
    details: "Let me export a whole project as one KiCad project, the schematic and the board together, instead of one piece at a time.",
    where: { route: "/projects" },
    daysBack: 9,
    status: "pending",
  },
  {
    who: { provider: "nick" },
    kind: "confusing",
    impact: "slowed",
    details: "I can't tell when a milestone's money is released after the client approves it. The order says Approved but Payouts shows nothing.",
    where: { panel: "Freelancer Panel › Orders" },
    daysBack: 11,
    status: "complete",
  },
  {
    who: { user: "u21" },
    kind: "confusing",
    impact: "fyi",
    details: "On Plan & pricing I couldn't work out whether a yearly Builder plan gives its credits all at once or every month.",
    where: { route: "/settings/plan" },
    daysBack: 12,
    status: "complete",
  },
  {
    who: { provider: "formosa" },
    kind: "other",
    impact: "fyi",
    details: "Our company name is cut off in the order list on a phone, so two of our orders look like they come from someone else.",
    where: { panel: "Shop panel › Orders" },
    daysBack: 14,
    status: "complete",
  },
  {
    who: { user: "u06" },
    kind: "slow",
    impact: "slowed",
    details: "The Room Sensor's marketplace page takes a long time to show its pictures on my phone.",
    where: { route: "/marketplace/p7", project: "p7" },
    pics: ["p7:sensor"],
    daysBack: 15,
    status: "pending",
  },
  {
    who: { user: "u15" },
    kind: "ai",
    impact: "fyi",
    details: "The concept picture of my plant pot came out with the cable on the wrong side. The 3D Module has it right.",
    where: { route: "/ai/run" },
    pics: ["p12:hub", "p32", "p4:charger"],
    daysBack: 18,
    status: "complete",
  },
  {
    who: { provider: "samir" },
    kind: "idea",
    impact: null,
    details: "Let me add a short video to a proposal, not only files. It would show a client how a board I made works.",
    where: { panel: "Freelancer Panel › Proposals" },
    daysBack: 20,
    status: "pending",
  },
  {
    who: { user: "c6" },
    kind: "slow",
    impact: "fyi",
    details: "Opening Earn › Sell on the Bench Supply takes a few seconds before the board of copies shows.",
    where: { route: "/projects/p14/earn/sell", project: "p14" },
    daysBack: 21,
    status: "ignored",
  },
  {
    who: { user: "u24" },
    kind: "other",
    impact: "fyi",
    details: "My profile picture went back to my initials after I signed in on my other laptop.",
    where: { route: "/settings" },
    daysBack: 25,
    status: "ignored",
  },
  {
    who: { provider: "sarah" },
    kind: "slow",
    impact: "fyi",
    details: "Payouts takes a while to show this month's earnings. The total shows first and the list a few seconds later.",
    where: { panel: "Freelancer Panel › Payouts" },
    daysBack: 27,
    status: "ignored",
  },
  {
    who: { user: "u27" },
    kind: "idea",
    impact: null,
    details: "Could Messages show when a manufacturer has read my quote request? I don't know if I should wait or ask another one.",
    where: { route: "/messages" },
    daysBack: 30,
    status: "pending",
  },
  {
    who: { provider: "isar" },
    kind: "slow",
    impact: "slowed",
    details: "Uploading a capability document over 10 MB stops at 90% and never finishes.",
    where: { panel: "Shop panel › Capabilities" },
    daysBack: 33,
    status: "pending",
  },
  {
    who: { user: "u19" },
    kind: "confusing",
    impact: "slowed",
    details: "I don't understand the difference between Personal use and Business use when I buy a Physical NFT of the watering hub.",
    where: { route: "/marketplace/p12", project: "p12" },
    pics: ["p12:hub", "p12:probe"],
    daysBack: 36,
    status: "complete",
  },
  {
    who: { provider: "penang" },
    kind: "idea",
    impact: null,
    details: "Show the delivery address on the order card, so we can plan shipping before we open each order.",
    where: { panel: "Shop panel › Orders" },
    daysBack: 40,
    status: "pending",
  },
  {
    who: { user: "u05" },
    kind: "bug",
    impact: "fyi",
    details: "History shows my Weather Station run twice, once without a picture.",
    where: { route: "/history" },
    daysBack: 45,
    status: "ignored",
  },
  {
    who: { user: "u29" },
    kind: "slow",
    impact: "slowed",
    details: "Home takes a long time to load the first time I open IDEEZA each day.",
    where: { route: "/" },
    daysBack: 50,
    status: "complete",
  },
  {
    who: { provider: "mekong" },
    kind: "bug",
    impact: "slowed",
    details: "Payouts & Earnings shows last month's total in the wrong currency, so our books don't match.",
    where: { panel: "Shop panel › Payouts & Earnings" },
    daysBack: 55,
    status: "ignored",
  },
];

function picOf(pic: Pic): string {
  const [pid, productId] = pic.split(":");
  const p = sampleProjects().find((x) => x.id === pid);
  if (!p) throw new Error(`No sample project ${pid}`);
  const image = productId ? p.products.find((x) => x.id === productId)?.image : p.image;
  if (!image) throw new Error(`No picture for ${pic}`);
  return image;
}

function pageOf(w: Where): string {
  if ("panel" in w) return w.panel;
  const ref = pageRefFor(w.route);
  const p = w.project ? sampleProjects().find((x) => x.id === w.project) : undefined;
  const product = p && w.product ? p.products.find((x) => x.id === w.product)?.name : undefined;
  return placeLine({ page: ref.page, project: p?.title, product });
}

/** A reference in the report's own form, "R-" + six hex letters, from the sample's place. */
const refFor = (seedAt: number) => `R-${Math.floor(unit(`feedback-${seedAt}`) * 0xffffff).toString(16).toUpperCase().padStart(6, "0")}`;

const priorityOf = (kind: ReportKind, impact: ReportImpact | null): Priority | null => (kind === "idea" || !impact ? null : PRIORITY_OF[impact]);

let SAMPLES: Feedback[] | null = null;
export function sampleFeedback(): Feedback[] {
  if (SAMPLES) return SAMPLES;
  SAMPLES = SEEDS.map((s, i) => {
    const sender = "user" in s.who ? userSender(s.who.user) : providerSender(s.who.provider);
    // A working hour that day, 9:00–18:00, from the sample's place.
    const at = dateOf(addDays(NEWEST, -s.daysBack)).getTime() + 9 * 3_600_000 + Math.floor(unit(`feedback-hour-${i}`) * 9 * 60) * 60_000;
    return {
      id: `sample-${i + 1}`,
      ref: refFor(i),
      sender,
      userType: sender.role === "User" ? "user" : "provider",
      kind: s.kind,
      impact: s.kind === "idea" ? null : s.impact,
      priority: priorityOf(s.kind, s.impact),
      title: titleOf(s.details, s.kind),
      details: s.details,
      page: pageOf(s.where),
      images: [...new Set((s.pics ?? []).map(picOf))],
      at,
      status: s.status,
      here: false,
    } satisfies Feedback;
  });
  return SAMPLES;
}

// ── This browser's reports ───────────────────────────────────────────────────

function sentRow(r: SentReport): Feedback {
  const impact = r.kind === "idea" ? null : (r.impact ?? null);
  return {
    id: `sent-${r.ref}`,
    ref: r.ref,
    sender: r.by ? { name: r.by.name || r.by.email, initials: initialsOf(r.by.name || r.by.email), color: null, email: r.by.email, role: "User", userId: null, providerId: null } : null,
    userType: "user",
    kind: r.kind,
    impact,
    priority: priorityOf(r.kind, impact),
    title: r.title || CATEGORY_WORD[r.kind],
    details: r.details ?? null,
    page: r.page,
    images: r.images ?? [],
    at: r.at,
    status: "pending",
    here: true,
  };
}

const initialsOf = (name: string) =>
  name
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

/** Every feedback, as the admin left them, newest first. `sent` is this browser's ideeza:support:sent. */
export function feedbackOf(store: FeedbackStore, sent: unknown): Feedback[] {
  const rows = [...normalizeSentReports(sent).map(sentRow), ...sampleFeedback()];
  return rows.map((f) => ({ ...f, status: store.statuses[f.id] ?? f.status })).sort((a, b) => b.at - a.at);
}

export const feedbackById = (rows: readonly Feedback[], id: string) => rows.find((f) => f.id === id) ?? null;

// ── Search and filters ───────────────────────────────────────────────────────

export type FeedbackFilters = {
  q: string;
  range: { from: DayKey; to: DayKey } | null;
  userType: UserType | null;
  priority: Priority | null;
  status: FeedbackStatus | null;
  category: ReportKind | null;
};
export const NO_FEEDBACK_FILTERS: FeedbackFilters = { q: "", range: null, userType: null, priority: null, status: null, category: null };
export const isFiltered = (f: FeedbackFilters) => !!f.q.trim() || !!f.range || !!f.userType || !!f.priority || !!f.status || !!f.category;

const fold = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");

/** Search reads the title, the sender's name and email, the reference and the page. */
export function filterFeedback(rows: readonly Feedback[], f: FeedbackFilters): Feedback[] {
  const words = fold(f.q).split(/\s+/).filter(Boolean);
  return rows.filter((r) => {
    if (f.userType && r.userType !== f.userType) return false;
    if (f.status && r.status !== f.status) return false;
    if (f.category && r.kind !== f.category) return false;
    if (f.priority && r.priority !== f.priority) return false;
    if (f.range) {
      const d = dayKey(r.at);
      if (d < f.range.from || d > f.range.to) return false;
    }
    if (!words.length) return true;
    const hay = fold([r.title, r.sender?.name ?? "", r.sender?.email ?? "", r.ref, r.page ?? ""].join(" "));
    return words.every((w) => hay.includes(w));
  });
}

// ── Words ────────────────────────────────────────────────────────────────────

/** The Date column: "12-Mar-2025" (the panel's day form). */
export const dateWords = (at: number) => dayWords(dayKey(at));
export const timeWords = (at: number) => new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

/** The details' Page Name: the page, or why there is none. */
export function pageWords(f: Pick<Feedback, "page">): string {
  if (f.page === undefined) return "Not kept";
  if (f.page === null) return "Not sent";
  return f.page;
}

export const priorityWords = (f: Pick<Feedback, "priority">) => (f.priority ? PRIORITY_WORD[f.priority] : NO_PRIORITY);

/** Who sent it, as the details' line under their name. */
export function senderLine(f: Pick<Feedback, "sender" | "here">): string {
  if (!f.sender) return f.here ? "Sent from this browser, signed out" : "";
  return f.here ? `${f.sender.role} · sent from this browser` : f.sender.role;
}

/** The toast after a status change. */
export const statusToast = (f: Pick<Feedback, "title">, to: FeedbackStatus) => `“${f.title}” is now ${STATUS_WORD[to]}.`;

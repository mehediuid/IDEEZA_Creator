// Service Provider › Dispute List (Figma Super Admin V2 › Dispute List, 1821:488438).
//
// Every dispute between a creator and a service provider, one case a row: who opened it (the creator,
// "User", or the freelancer or manufacturer, "Service provider"), the order or contract it is about,
// why (the reason the person picked, under the Figma's six reason types), the files sent with it, when
// it was opened and where it stands. A case opens on its own page: the claim with its files, the
// whole conversation, the admin's message box, and the case's facts.
//
// Where the cases come from, as the creator side runs them:
// - A manufacturing order (Send to Manufacture): the creator opens a case when a refund isn't agreed,
//   and IDEEZA's case manager runs it in turns, at most DISPUTE_ROUNDS times, then a lawyer and an
//   international court (lib/manufacturing/dispute.ts, the owner's rules of 2026-11-30). The sample
//   cases are written by those same functions, on delivered orders from Users › Orders.
// - A freelance contract: the creator opens a dispute on an order, or on logged hours (lib/freelance:
//   "IDEEZA answers within 7 business days"); the freelancer opens one from the Freelancer Panel
//   (its Open Dispute and its answer to a refund request, with their reasons). IDEEZA hears both
//   sides and decides: full payment, a partial refund or a full refund (the panel's words).
//
// Where a case stands, in one word everywhere (the Figma drew five words in the list, three in the
// filter and the status pop-up): New (nobody at IDEEZA has answered), Got reply (a side answered
// IDEEZA), Pending (IDEEZA asked a side and waits), In progress (the admin is checking it, or it is in
// an international court) and Resolved (closed, with where the money went). New, Got reply and
// Pending follow the conversation; the admin sets In progress, Resolved or Open again.
//
// Prototype only: the cases are samples, every figure worked out from the case's own number so the page
// reads the same on every visit; what the admin does is kept in this browser (ideeza:admin:disputes)
// and doesn't reach the creator side. Relative imports only (node:test loads this).

import { addDays, dayKey, type DayKey, type DayRange } from "../blog/date-range";
import { CREATORS, PROJECTS } from "../feed";
import { DISPUTE_REASONS, HOURS_REASONS } from "../freelance/catalog";
import { FREELANCERS } from "../freelance/people";
import type { Freelancer } from "../freelance/types";
import { REFUND_REASONS } from "../manufacturing/catalog";
import { DISPUTE_ROUNDS, MEDIATOR, fillYou, openingOf, respondentTurn, roundOf, stageOf, yourLawyerAnswer, yourTurn } from "../manufacturing/dispute";
import { MANUFACTURERS, type Manufacturer } from "../manufacturing/manufacturers";
import { usd } from "../manufacturing/money";
import type { DisputeMessage, Order } from "../manufacturing/types";
import { EMPTY_ORDERS, ordersOf, type AdminOrder } from "./orders";
import { SAMPLE_ANCHOR } from "./sample-day";
import { dayWords, emailOf } from "./words";

export { DISPUTE_ROUNDS, dayWords };

/** IDEEZA answers a freelance dispute within this many business days (the creator side's promise). */
export const ANSWER_BUSINESS_DAYS = 7;
/** The admin's own name on what they write (the panel's account menu). */
export const ADMIN_NAME = "Super Admin";
export const MESSAGE_MAX = 2000;

// ── Who opened it, and the reasons ───────────────────────────────────────────

export type Side = "user" | "provider";
export const SIDES: readonly Side[] = ["provider", "user"];
/** The Figma's User type filter: "Service provider" or "User" (a creator). */
export const SIDE_WORD: Record<Side, string> = { user: "User", provider: "Service provider" };

export type ProviderKind = "freelancer" | "manufacturer";
export const KIND_WORD: Record<ProviderKind, string> = { freelancer: "Freelancer", manufacturer: "Manufacturer" };

/** The Figma's six reason types, in its order. */
export type ReasonType = "quality" | "timeliness" | "communication" | "payment" | "scope" | "contract";
export const REASON_TYPES: readonly ReasonType[] = ["quality", "timeliness", "communication", "payment", "scope", "contract"];
export const REASON_TYPE_WORD: Record<ReasonType, string> = {
  quality: "Quality of work",
  timeliness: "Timeliness",
  communication: "Communication issues",
  payment: "Payment dispute",
  scope: "Scope creep",
  contract: "Contractual dispute",
};

/** The Freelancer Panel's Open Dispute reasons (a freelancer opens a case on an order). */
export const FREELANCER_DISPUTE_REASONS: readonly string[] = [
  "Buyer not responding",
  "Excessive revision requests beyond agreed scope",
  "Buyer changed requirements mid-project",
  "Buyer requesting work outside original brief",
  "Other",
];
/** The Freelancer Panel's reasons for disputing a refund request. */
export const REFUND_ANSWER_REASONS: readonly string[] = ["Insufficient information provided", "Client changed requirements", "Duplicate order", "Other"];

/** Every reason a person can pick on the creator side or the Freelancer Panel, under its reason type. */
export const REASON_TYPE_OF: Readonly<Record<string, ReasonType>> = {
  // Send to Manufacture's refund reasons (the case opens on a refused refund).
  "Defective units": "quality",
  "Doesn't match the specification": "quality",
  "Damaged in shipping": "quality",
  "Wrong quantity": "contract",
  "Not delivered": "timeliness",
  "Late delivery": "timeliness",
  // Freelance: a creator's dispute on an order.
  "Work not as described": "quality",
  "Deliverable incomplete": "quality",
  "Quality below agreed standard": "quality",
  "Missed deadline": "timeliness",
  // Freelance: a creator's dispute about logged hours.
  ...Object.fromEntries(HOURS_REASONS.map((r) => [r.label, "payment" as const])),
  // The Freelancer Panel.
  "Buyer not responding": "communication",
  "Insufficient information provided": "communication",
  "Excessive revision requests beyond agreed scope": "scope",
  "Buyer changed requirements mid-project": "scope",
  "Buyer requesting work outside original brief": "scope",
  "Client changed requirements": "scope",
  "Duplicate order": "contract",
  Other: "contract",
};

/** Every reason above is one the creator side or the Freelancer Panel offers. */
export const ALL_REASONS: readonly string[] = [
  ...REFUND_REASONS,
  ...DISPUTE_REASONS.map((r) => r.label),
  ...HOURS_REASONS.map((r) => r.label),
  ...FREELANCER_DISPUTE_REASONS,
  ...REFUND_ANSWER_REASONS,
];

// ── Where a case stands ──────────────────────────────────────────────────────

export type DisputeStatus = "new" | "got_reply" | "pending" | "in_progress" | "resolved";
/** The admin's move first: new cases and answers, then what they are checking, then what waits on a side. */
export const STATUSES: readonly DisputeStatus[] = ["new", "got_reply", "in_progress", "pending", "resolved"];
export const STATUS_WORD: Record<DisputeStatus, string> = { new: "New", got_reply: "Got reply", pending: "Pending", in_progress: "In progress", resolved: "Resolved" };

// ── A case ───────────────────────────────────────────────────────────────────

export type CaseFile = { name: string; size: number; type: string; url?: string };

export type CaseMessage = {
  id: string;
  at: number;
  from: Side | "ideeza";
  /** Who at IDEEZA wrote it (the case manager, or the admin). */
  by?: string;
  text: string;
  /** IDEEZA's list and the line after it (the case manager's rules). */
  points?: string[];
  outro?: string;
  files: CaseFile[];
  /** A side's Agree / Disagree in a manufacturing case's turn. */
  decision?: "agree" | "disagree";
  /** Whom IDEEZA waits on after this message. */
  asks?: Side | "both";
};

export type Person = { id: string; name: string; first: string; initials: string; color: string; email: string };
export type Provider = Person & { kind: ProviderKind; /** A manufacturer's contact person. */ contact: string | null };

export type OutcomeKind = "refund" | "release" | "split";
/** Where the money goes: back to the creator in full, to the provider in full, or split. */
export type Outcome = { kind: OutcomeKind; refundCents: number };
export type Resolution = { at: number; outcome: Outcome; by: string };

export type AdminDispute = {
  /** "CASE-567650", the creator side's case numbers. */
  id: string;
  kind: "manufacturing" | "freelance";
  /** The order or contract: "ORD-103130" (it opens on Users › Orders) or a freelance contract. */
  contract: { id: string; title: string; orderId: string | null };
  user: Person;
  provider: Provider;
  openedBy: Side;
  reason: string;
  reasonType: ReasonType;
  /** Hours held in a dispute about logged time. */
  minutes: number | null;
  amountCents: number;
  openedAt: number;
  messages: CaseMessage[];
  /** A manufacturing case's round of DISPUTE_ROUNDS. */
  round: number | null;
  /** Both sides agreed to a lawyer: the case is in an international court. */
  court: boolean;
  /** When the admin marked it In progress. */
  markedAt: number | null;
  resolution: Resolution | null;
  status: DisputeStatus;
  waitingFor: Side | "both" | null;
  lastAt: number;
};

type Base = Omit<AdminDispute, "status" | "waitingFor" | "lastAt">;

/** The claim that opened the case (its first message). */
export const claimOf = (c: Pick<AdminDispute, "messages">): CaseMessage => c.messages[0]!;
export const filesOf = (c: Pick<AdminDispute, "messages">): CaseFile[] => c.messages.flatMap((m) => m.files);
export const personOf = (c: Pick<AdminDispute, "user" | "provider">, side: Side): Person | Provider => (side === "user" ? c.user : c.provider);
/** How a provider is named in a sentence: the company for a manufacturer, the first name for a freelancer. */
export const providerWords = (p: Provider) => (p.kind === "manufacturer" ? p.name : p.first);

// ── Sample people ────────────────────────────────────────────────────────────

const firstOf = (name: string) => name.split(/\s+/)[0] ?? name;

function creatorOf(id: string): Person {
  const c = CREATORS.find((x) => x.id === id)!;
  return { id: c.id, name: c.name, first: firstOf(c.name), initials: c.initials, color: c.color, email: emailOf(c.name) };
}

function freelancerAsProvider(f: Freelancer): Provider {
  return { id: f.id, name: f.name, first: firstOf(f.name), initials: f.initials, color: f.tone, email: f.email, kind: "freelancer", contact: null };
}

function manufacturerAsProvider(m: Manufacturer): Provider {
  return { id: m.id, name: m.name, first: firstOf(m.contact), initials: m.initials, color: m.tone, email: emailOf(m.contact), kind: "manufacturer", contact: m.contact };
}

// ── Sample times and files ───────────────────────────────────────────────────

/** The day the sample cases count back from (the panel's sample day). */
const ANCHOR = SAMPLE_ANCHOR;
const HOUR = 3600_000;
const DAY = 24 * HOUR;
/** A local time `back` days before the sample day. */
const timeAt = (back: number, hhmm: string) => new Date(`${addDays(ANCHOR, -back)}T${hhmm}:00`).getTime();

const pdf = (name: string, size = 380_000): CaseFile => ({ name, size, type: "application/pdf" });
const csv = (name: string, size = 16_000): CaseFile => ({ name, size, type: "text/csv" });
const zip = (name: string, size = 2_400_000): CaseFile => ({ name, size, type: "application/zip" });
const step = (name: string, size = 3_100_000): CaseFile => ({ name, size, type: "model/step" });
/** A picture: with `url` it previews (a photo of the product, from its project); without, a screenshot kept by name. */
const pic = (name: string, url?: string, size = 1_800_000): CaseFile => ({ name, size, type: name.endsWith(".png") ? "image/png" : "image/jpeg", ...(url ? { url } : null) });

const projectOf = (creator: string, index: number) => PROJECTS.filter((p) => p.creator.id === creator)[index]!;

// ── Manufacturing cases: the creator side's Dispute Center, turn by turn ─────

type Dispute = NonNullable<Order["dispute"]>;
type Turn =
  | { who: "them"; after: number; files?: DisputeMessage["files"] }
  | { who: "you"; after: number; decision: "agree" | "disagree"; text: string; files?: DisputeMessage["files"] }
  | { who: "you-lawyer"; after: number; agree: boolean };

type MfgSeed = {
  order: string;
  reason: string;
  /** The share of the order's budget asked back. */
  share: number;
  back: number;
  at: string;
  claim: (o: AdminOrder) => string;
  claimFiles?: (o: AdminOrder) => DisputeMessage["files"];
  turns: Turn[];
};

const YOU_SAID = [
  "We tested every unit on arrival with the same bench setup we used for the prototype. The fault is in the boards, not in how we used them.",
  "We've shared what we have. What arrived doesn't meet the accepted specification.",
  "We still don't agree. This isn't what we paid for.",
];

const photosOf = (o: AdminOrder, n: number): DisputeMessage["files"] =>
  Array.from({ length: n }, (_, i) => ({ name: `unit-photo-${i + 1}.jpg`, size: 1_900_000 + i * 120_000, type: "image/jpeg", ...(o.product.image ? { url: o.product.image } : null) }));

const MFG_SEEDS: MfgSeed[] = [
  {
    // Waiting for the manufacturer, round 1: the claim came with photos and a test log.
    order: "ORD-103130",
    reason: "Defective units",
    share: 6 / 25,
    back: 3,
    at: "10:05",
    claim: (o) => `6 of the ${o.quantity} boards don't power on. The 3.3 V rail reads 0 V on each of them and the regulator gets hot within a minute.`,
    claimFiles: (o) => [...photosOf(o, 2), { name: "power-test.csv", size: 14_000, type: "text/csv" }],
    turns: [],
  },
  {
    // Waiting for the manufacturer, round 2.
    order: "ORD-103127",
    reason: "Doesn't match the specification",
    share: 1,
    back: 23,
    at: "09:15",
    claim: () => "The boards came with a green solder mask and HASL finish. The accepted quote says black solder mask and ENIG.",
    turns: [
      { who: "them", after: 26 },
      { who: "you", after: 30, decision: "disagree", text: "The accepted quote is attached to the order: black mask, ENIG. Nothing in Messages changed it." },
    ],
  },
  {
    // Waiting for the creator, round 1.
    order: "ORD-103126",
    reason: "Damaged in shipping",
    share: 5 / 20,
    back: 27,
    at: "14:40",
    claim: (o) => `The box came crushed on one corner and 5 of the ${o.quantity} boards have cracked corners and bent headers.`,
    turns: [{ who: "them", after: 20 }],
  },
  {
    // Waiting for the creator, round 2.
    order: "ORD-103124",
    reason: "Wrong quantity",
    share: 40 / 500,
    back: 42,
    at: "11:30",
    claim: (o) => `We ordered ${o.quantity.toLocaleString("en-US")} and the boxes held ${(o.quantity - 40).toLocaleString("en-US")}. The packing list says ${o.quantity.toLocaleString("en-US")}.`,
    turns: [
      { who: "them", after: 22 },
      { who: "you", after: 48, decision: "disagree", text: "We counted twice, with two people, the day the boxes came. 460 is what was in them." },
      { who: "them", after: 30 },
    ],
  },
  {
    // Three rounds and no agreement: the lawyer's fee waits on both.
    order: "ORD-103122",
    reason: "Defective units",
    share: 30 / 250,
    back: 53,
    at: "16:20",
    claim: (o) => `30 of the ${o.quantity} boards never find their motion sensor, so they don't start. The same firmware works on the boards from our prototype run.`,
    turns: [
      { who: "them", after: 24 },
      { who: "you", after: 40, decision: "disagree", text: YOU_SAID[0]! },
      { who: "them", after: 30 },
      { who: "you", after: 50, decision: "disagree", text: YOU_SAID[1]! },
      { who: "them", after: 26 },
      { who: "you", after: 70, decision: "disagree", text: YOU_SAID[2]! },
    ],
  },
  {
    // Both agreed to the lawyer: in an international court.
    order: "ORD-103121",
    reason: "Doesn't match the specification",
    share: 1,
    back: 65,
    at: "09:50",
    claim: () => "The USB bridge chip on the boards is a different part from the one in the accepted bill of materials, and it doesn't support the 12 Mbit/s mode we need.",
    turns: [
      { who: "them", after: 24 },
      { who: "you", after: 30, decision: "disagree", text: YOU_SAID[0]! },
      { who: "them", after: 28 },
      { who: "you", after: 36, decision: "disagree", text: YOU_SAID[1]! },
      { who: "them", after: 20 },
      { who: "you", after: 44, decision: "disagree", text: YOU_SAID[2]! },
      { who: "you-lawyer", after: 30, agree: true },
      { who: "them", after: 50 },
    ],
  },
  {
    // Resolved: the creator's photos came in round 2 and the manufacturer agreed to the refund.
    order: "ORD-103119",
    reason: "Defective units",
    share: 8 / 50,
    back: 78,
    at: "13:10",
    claim: (o) => `8 of the ${o.quantity} cuffs vibrate on one motor only. The second motor driver doesn't switch on.`,
    turns: [
      { who: "them", after: 22 },
      { who: "you", after: 46, decision: "disagree", text: "Here are photos of three of the failed cuffs and our test log for all eight." },
      { who: "them", after: 20 },
    ],
  },
  {
    // Resolved: the creator agreed with the manufacturer, so the payment went to it.
    order: "ORD-103117",
    reason: "Late delivery",
    share: 0.3,
    back: 97,
    at: "10:25",
    claim: () => "The order arrived 9 days after the date in the quote, so we missed our pilot run.",
    turns: [
      { who: "them", after: 26 },
      { who: "you", after: 20, decision: "agree", text: "Fair enough: the shipping date moved when we changed the order. I agree." },
    ],
  },
];

const MFG_ORDERS = new Map(ordersOf(EMPTY_ORDERS, ANCHOR).map((o) => [o.id, o] as const));

function manufacturingCase(seed: MfgSeed): Base {
  const o = MFG_ORDERS.get(seed.order)!;
  const m = MANUFACTURERS.find((x) => x.id === o.provider.id)!;
  const user = creatorOf(o.user.id);
  const cents = Math.max(1000, Math.round(o.budgetCents * seed.share));
  const claimAt = timeAt(seed.back, seed.at);
  const openedAt = claimAt + 2 * 60_000;
  let d: Dispute = {
    caseId: "",
    openedAt,
    reason: seed.reason,
    cents,
    ...openingOf({ idPrefix: seed.order, claimAt, openedAt, reason: seed.reason, cents, claim: seed.claim(o), claimFiles: seed.claimFiles?.(o) ?? [], m }),
  };
  let at = openedAt;
  for (const t of seed.turns) {
    at += t.after * HOUR;
    if (t.who === "them") d = respondentTurn({ volume: o.quantity }, d, m, at);
    else if (t.who === "you") d = yourTurn(d, m, { decision: t.decision, text: t.text, files: t.files ?? (t.text.startsWith("Here are photos") ? [...photosOf(o, 3), { name: "failed-units-log.csv", size: 22_000, type: "text/csv" }] : []) }, at);
    else d = yourLawyerAnswer(d, m, t.agree, at);
  }
  const stage = stageOf(d);
  const messages: CaseMessage[] = d.messages.map((x, i) => ({
    id: `${seed.order}-${i}`,
    at: x.at,
    from: x.author === "you" ? "user" : x.author === "manufacturer" ? "provider" : "ideeza",
    ...(x.author === "ideeza" ? { by: MEDIATOR.name } : null),
    text: fillYou(x.text, user.first),
    ...(x.points ? { points: x.points.map((p) => fillYou(p, user.first)) } : null),
    ...(x.outro ? { outro: fillYou(x.outro, user.first) } : null),
    files: x.files.map((f) => ({ ...f })),
    ...(x.decision ? { decision: x.decision } : null),
  }));
  // Whom IDEEZA's last word waits on: the manufacturer's turn, the creator's, or both on the lawyer.
  const last = messages[messages.length - 1]!;
  if (last.from === "ideeza") last.asks = stage === "respondent" ? "provider" : stage === "you" ? "user" : "both";
  if (stage === "lawyer" && d.lawyer?.you) last.asks = "provider";
  const outcome = d.outcome;
  const resolution: Resolution | null =
    outcome && (outcome.kind === "refunded" || outcome.kind === "released" || outcome.kind === "dismissed")
      ? { at: outcome.at, outcome: outcome.kind === "refunded" ? { kind: "refund", refundCents: cents } : { kind: "release", refundCents: 0 }, by: MEDIATOR.name }
      : null;
  const court = stage === "court";
  return {
    id: "",
    kind: "manufacturing",
    contract: { id: o.id, title: o.product.name, orderId: o.id },
    user,
    provider: manufacturerAsProvider(m),
    openedBy: "user",
    reason: seed.reason,
    reasonType: REASON_TYPE_OF[seed.reason]!,
    minutes: null,
    amountCents: cents,
    openedAt: claimAt,
    messages,
    round: roundOf(d),
    court,
    markedAt: court ? last.at : null,
    resolution,
  };
}

// ── Freelance cases: a creator's or a freelancer's dispute, decided by IDEEZA ─

/** The work a freelancer's role does, as a contract's title starts. */
const WORK: Record<string, string> = {
  "PCB Engineer": "PCB layout",
  "PCB Layout Designer": "PCB layout",
  "Hardware Designer": "Schematic and BOM",
  "Hardware & Firmware Engineer": "Board and firmware",
  "Firmware Developer": "Firmware",
  "Mechanical Engineer": "Enclosure design",
  "Product Designer": "Product design",
  "Electronics Engineer": "Power stage design",
  "3D Designer": "3D enclosure",
};

type FlStep =
  | { kind: "note"; after: number }
  | { kind: "say"; from: Side; after: number; text: string; files?: CaseFile[] }
  | { kind: "ask"; after: number; asks: Side; text: string }
  | { kind: "mark"; after: number }
  | { kind: "close"; after: number; outcome: OutcomeKind; refundShare?: number };

type FlSeed = {
  user: string;
  fl: string;
  /** The creator's project, by its place in their list. */
  project: number;
  by: Side;
  reason: string;
  cents?: number;
  /** A dispute about logged hours: how long is held. */
  minutes?: number;
  back: number;
  at: string;
  claim: string;
  files?: (image: string | undefined) => CaseFile[];
  steps: FlStep[];
};

const FL_SEEDS: FlSeed[] = [
  // New: nobody at IDEEZA has answered yet.
  {
    user: "c2",
    fl: "nick",
    project: 2,
    by: "user",
    reason: "Work not as described",
    cents: 120_000,
    back: 1,
    at: "09:40",
    claim:
      "The board files for milestone 2 use a different charger IC from the one in the brief (BQ25895), and the BOM doesn't match the schematic. I asked Nick for a fix twice in Messages and got the same files back.",
    files: () => [pdf("schematic-milestone-2.pdf", 412_000), csv("bom-milestone-2.csv")],
    steps: [],
  },
  {
    user: "c5",
    fl: "kurt",
    project: 1,
    by: "provider",
    reason: "Buyer not responding",
    cents: 90_000,
    back: 2,
    at: "16:05",
    claim:
      "I delivered the layout and fabrication files for milestone 1 on 6 Dec. Since then Liam hasn't answered in Messages, approved the milestone or asked for changes, and the $900 is still in escrow.",
    files: (img) => [zip("fabrication-files-m1.zip"), pic("layout-top.png", img)],
    steps: [],
  },
  {
    user: "c7",
    fl: "david",
    project: 1,
    by: "user",
    reason: "Missed deadline",
    cents: 65_000,
    back: 3,
    at: "11:20",
    claim: "The layout was due on 12 Dec. Nothing came, and David's last message on 14 Dec said “next week”. I need the files for my fab order this month.",
    steps: [],
  },
  {
    user: "c3",
    fl: "samir",
    project: 0,
    by: "provider",
    reason: "Excessive revision requests beyond agreed scope",
    cents: 150_000,
    back: 4,
    at: "14:45",
    claim:
      "The contract has 2 revisions per milestone. Diego has asked for 7 changes to the display driver since delivery, and 5 of them are new features (an always-on clock, a second watch face, a step counter). I've done 3 and I'm asking IDEEZA to release the milestone.",
    files: () => [pdf("revision-history.pdf", 220_000)],
    steps: [],
  },
  // Pending: IDEEZA asked a side and waits.
  {
    user: "c1",
    fl: "klaus",
    project: 0,
    by: "user",
    reason: "Quality below agreed standard",
    cents: 78_000,
    back: 6,
    at: "10:10",
    claim: "The leg brackets crack at the servo screw holes after a few minutes of walking. The brief asked for 3 mm walls there; the STEP files have 1.6 mm.",
    files: (img) => [pic("cracked-bracket-1.jpg", img), pic("cracked-bracket-2.jpg", img, 1_650_000), pdf("wall-thickness.pdf", 160_000)],
    steps: [{ kind: "note", after: 5 }],
  },
  {
    user: "c6",
    fl: "aiko",
    project: 2,
    by: "provider",
    reason: "Buyer changed requirements mid-project",
    cents: 240_000,
    back: 8,
    at: "13:30",
    claim:
      "We agreed a wall-mounted case. After my first renders Priya asked for a pole mount, a solar panel and a bigger battery bay, which is a new design. I offered a new milestone for it; she wants it in the current price.",
    files: (img) => [pdf("original-brief.pdf", 240_000), pic("render-v1.png", img)],
    steps: [{ kind: "note", after: 4 }],
  },
  {
    user: "c8",
    fl: "tanvir",
    project: 2,
    by: "user",
    reason: "Excessive idle time",
    minutes: 390,
    back: 5,
    at: "09:05",
    claim:
      "Six sessions in the week of 7 Dec add up to 6 h 30 m with almost no keyboard or mouse activity in the work diary, and the screenshots show the same window for an hour at a time.",
    files: () => [pic("work-diary-week-50.png")],
    steps: [{ kind: "note", after: 6 }],
  },
  // Got reply: a side answered IDEEZA.
  {
    user: "c4",
    fl: "cameron",
    project: 2,
    by: "user",
    reason: "Deliverable incomplete",
    cents: 52_000,
    back: 10,
    at: "15:00",
    claim: "The delivery has the enclosure model but no knob caps, no battery door and no print settings, which the brief lists.",
    steps: [
      { kind: "note", after: 3 },
      {
        kind: "say",
        from: "provider",
        after: 26,
        text: "The knob caps and the battery door are in the second file of the delivery (mixer-parts.step). Print settings weren't in the brief I accepted: it says “printable files”. I can add them as a small extra.",
        files: [step("mixer-parts.step"), pdf("accepted-brief.pdf", 210_000)],
      },
    ],
  },
  {
    user: "c1",
    fl: "kael",
    project: 1,
    by: "provider",
    reason: "Insufficient information provided",
    cents: 60_000,
    back: 12,
    at: "11:00",
    claim:
      "Naim asked for a $600 refund saying the board “doesn't work”, with no measurements or photos. The board passed my bring-up tests (attached). I'd accept refunding $150 for the second spin of the inductor footprint.",
    files: () => [pdf("bring-up-tests.pdf", 520_000)],
    steps: [
      { kind: "note", after: 4 },
      {
        kind: "say",
        from: "user",
        after: 30,
        text: "At 18 V in, the converter shuts down above 2 A. The scope traces are attached. The brief says 5 A.",
        files: [pic("scope-trace-2a.jpg", PROJECTS.filter((p) => p.creator.id === "c1")[1]!.image), pic("scope-trace-3a.jpg", PROJECTS.filter((p) => p.creator.id === "c1")[1]!.image, 1_720_000)],
      },
    ],
  },
  {
    user: "c3",
    fl: "sarah",
    project: 2,
    by: "user",
    reason: "Manual time not authorized",
    minutes: 240,
    back: 9,
    at: "08:30",
    claim: "4 hours were added as manual time on 11 Dec without asking me. The contract says manual time needs my OK first.",
    steps: [
      { kind: "note", after: 5 },
      {
        kind: "say",
        from: "provider",
        after: 20,
        text: "I added it after a 2-hour call with Diego and the parts research he asked for on that call. The call is in Messages on 11 Dec.",
        files: [pic("messages-11-dec.png")],
      },
    ],
  },
  {
    user: "c7",
    fl: "nick",
    project: 2,
    by: "provider",
    reason: "Buyer requesting work outside original brief",
    cents: 110_000,
    back: 14,
    at: "17:20",
    claim: "Tomas wants a phone app added to the firmware milestone. The brief is firmware for the pendant only.",
    files: () => [pdf("original-brief.pdf", 190_000)],
    steps: [
      { kind: "note", after: 3 },
      { kind: "say", from: "user", after: 40, text: "The brief says “BLE data to the phone”. Without an app nothing reads it, so I took it as part of the work." },
    ],
  },
  // In progress: the admin is checking it.
  {
    user: "c6",
    fl: "david",
    project: 1,
    by: "user",
    reason: "Work not as described",
    cents: 180_000,
    back: 18,
    at: "10:45",
    claim: "The layout puts the pass transistors where there's no room for a heatsink, so the supply can't do the 3 A in the brief.",
    files: (img) => [pic("thermal-test.jpg", img), pdf("brief-3a.pdf", 150_000)],
    steps: [
      { kind: "note", after: 4 },
      { kind: "say", from: "provider", after: 28, text: "The brief allowed an off-board heatsink, and the mounting holes for it are there. My thermal notes are attached.", files: [pdf("thermal-notes.pdf", 260_000)] },
      { kind: "ask", after: 6, asks: "user", text: "Hello Priya,\n\nDid you fit the off-board heatsink for your test? Please send a photo of the setup." },
      { kind: "say", from: "user", after: 20, text: "Yes, with the 1.2 K/W heatsink from the brief. The photo of the setup is attached.", files: [pic("test-setup.jpg", PROJECTS.filter((p) => p.creator.id === "c6")[1]!.image)] },
      { kind: "mark", after: 22 },
    ],
  },
  {
    user: "c8",
    fl: "klaus",
    project: 1,
    by: "provider",
    reason: "Duplicate order",
    cents: 30_000,
    back: 16,
    at: "12:15",
    claim: "Mei asked for a refund saying this order duplicates another one. They are two different parts, the motor mount and the battery tray, each with its own brief.",
    files: () => [pdf("motor-mount-brief.pdf", 140_000), pdf("battery-tray-brief.pdf", 150_000)],
    steps: [
      { kind: "note", after: 4 },
      { kind: "say", from: "user", after: 26, text: "Both orders were sent from the same job by mistake when I edited it. I only need one of them." },
      { kind: "mark", after: 30 },
    ],
  },
  // Resolved: closed, with where the money went.
  {
    user: "c4",
    fl: "samir",
    project: 0,
    by: "user",
    reason: "Missed deadline",
    cents: 95_000,
    back: 40,
    at: "09:30",
    claim: "The firmware was due on 30 Oct. On 11 Nov Samir told me he couldn't finish it.",
    steps: [
      { kind: "note", after: 4 },
      { kind: "say", from: "provider", after: 20, text: "That's right, I can't finish it in time. I agree to the refund." },
      { kind: "close", after: 6, outcome: "refund" },
    ],
  },
  {
    user: "c1",
    fl: "kael",
    project: 2,
    by: "user",
    reason: "Unrelated work",
    minutes: 300,
    back: 33,
    at: "14:00",
    claim: "Two sessions on 13 Nov show another client's board in the screenshots.",
    files: () => [pic("diary-13-nov.png")],
    steps: [
      { kind: "note", after: 4 },
      { kind: "say", from: "provider", after: 22, text: "One of the two sessions was logged on this contract by mistake, I'm sorry. The other is this board: the part numbers in the screenshots are Naim's." },
      { kind: "close", after: 26, outcome: "split", refundShare: 0.5 },
    ],
  },
  {
    user: "c2",
    fl: "tanvir",
    project: 1,
    by: "provider",
    reason: "Buyer not responding",
    cents: 70_000,
    back: 52,
    at: "11:00",
    claim: "The pedal's power stage was delivered on 11 Oct, with the test report. There's been no answer from Sora since.",
    files: () => [zip("power-stage-delivery.zip", 1_800_000), pdf("test-report.pdf", 300_000)],
    steps: [
      { kind: "note", after: 3 },
      { kind: "close", after: 8 * 24, outcome: "release" },
    ],
  },
];

/** IDEEZA's first note on a freelance case: the money held, the other side's turn, how IDEEZA decides. */
function freelanceNote(c: Pick<Base, "user" | "provider" | "openedBy" | "reason" | "contract" | "amountCents" | "minutes">, at: number): Omit<CaseMessage, "id" | "at" | "files"> {
  const opener = c.openedBy === "user" ? c.user.first : c.provider.first;
  const other = c.openedBy === "user" ? c.provider.first : c.user.first;
  const due = dayWords(answerByOf(at));
  const held = c.minutes ? `The ${hoursWords(c.minutes)} in question (${usd(c.amountCents)}) are held out of the week's charge` : `The ${usd(c.amountCents)} in escrow stays with IDEEZA`;
  return {
    from: "ideeza",
    by: MEDIATOR.name,
    text: `Hello ${c.user.first} and ${c.provider.first},\n\nI'm ${MEDIATOR.name} from the IDEEZA Dispute Center, and I'm looking after this case. ${opener} opened a dispute on “${c.contract.title}” for “${c.reason}”. ${held} until the case ends.`,
    points: [
      `${other}, please answer by ${due} with your side and your evidence. If you don't, IDEEZA decides on the evidence it has.`,
      `IDEEZA reads both sides, the order record and your messages, and decides: full payment, a partial refund or a full refund.`,
    ],
    asks: c.openedBy === "user" ? "provider" : "user",
  };
}

function freelanceCase(seed: FlSeed, n: number): Base {
  const f = FREELANCERS.find((x) => x.id === seed.fl)!;
  const user = creatorOf(seed.user);
  const provider = freelancerAsProvider(f);
  const project = projectOf(seed.user, seed.project);
  const cents = seed.minutes ? Math.round((seed.minutes / 60) * f.rate) : seed.cents!;
  const openedAt = timeAt(seed.back, seed.at);
  const base: Base = {
    id: "",
    kind: "freelance",
    contract: { id: `CTR-${41200 + n * 13}`, title: `${WORK[f.role] ?? "Work"} for ${project.title}`, orderId: null },
    user,
    provider,
    openedBy: seed.by,
    reason: seed.reason,
    reasonType: REASON_TYPE_OF[seed.reason]!,
    minutes: seed.minutes ?? null,
    amountCents: cents,
    openedAt,
    messages: [{ id: `fl${n}-0`, at: openedAt, from: seed.by, text: seed.claim, files: seed.files?.(project.image) ?? [] }],
    round: null,
    court: false,
    markedAt: null,
    resolution: null,
  };
  let at = openedAt;
  seed.steps.forEach((s, i) => {
    at += s.after * HOUR;
    const id = `fl${n}-${i + 1}`;
    if (s.kind === "note") base.messages.push({ id, at, files: [], ...freelanceNote(base, at) });
    else if (s.kind === "say") base.messages.push({ id, at, from: s.from, text: s.text, files: s.files ?? [] });
    else if (s.kind === "ask") base.messages.push({ id, at, from: "ideeza", by: MEDIATOR.name, text: s.text, files: [], asks: s.asks });
    else if (s.kind === "mark") base.markedAt = at;
    else {
      const outcome: Outcome = { kind: s.outcome, refundCents: s.outcome === "refund" ? cents : s.outcome === "split" ? Math.round(cents * (s.refundShare ?? 0.5)) : 0 };
      base.messages.push({ id, at, from: "ideeza", by: MEDIATOR.name, text: closingText(base, outcome), files: [] });
      base.resolution = { at, outcome, by: MEDIATOR.name };
    }
  });
  return base;
}

// ── Every case, with what the admin did ──────────────────────────────────────

/** The sample cases, oldest first, numbered after the creator side's own (CASE-567648). */
const BASES: Base[] = [...MFG_SEEDS.map(manufacturingCase), ...FL_SEEDS.map((s, i) => freelanceCase(s, i))]
  .sort((a, b) => a.openedAt - b.openedAt)
  .map((c, i) => ({ ...c, id: `CASE-${567650 + i}` }));

export type DisputeEvent =
  | { kind: "message"; id: string; at: number; text: string }
  | { kind: "progress"; at: number }
  | { kind: "open"; at: number }
  | { kind: "resolve"; at: number; outcome: Outcome };

export type AdminDisputesStore = { v: 1; events: Record<string, DisputeEvent[]> };
export const EMPTY_DISPUTES: AdminDisputesStore = { v: 1, events: {} };
export const DISPUTES_KEY = "ideeza:admin:disputes";

const isOutcome = (o: unknown): o is Outcome => {
  const x = o as Outcome | null;
  return !!x && (x.kind === "refund" || x.kind === "release" || x.kind === "split") && Number.isFinite(x.refundCents) && x.refundCents >= 0;
};

function eventOf(e: unknown): DisputeEvent | null {
  const x = e as Record<string, unknown> | null;
  if (!x || typeof x.at !== "number" || !Number.isFinite(x.at)) return null;
  if (x.kind === "message") return typeof x.id === "string" && typeof x.text === "string" && x.text.trim() ? { kind: "message", id: x.id, at: x.at, text: x.text.slice(0, MESSAGE_MAX) } : null;
  if (x.kind === "progress" || x.kind === "open") return { kind: x.kind, at: x.at };
  if (x.kind === "resolve" && isOutcome(x.outcome)) return { kind: "resolve", at: x.at, outcome: { kind: x.outcome.kind, refundCents: Math.round(x.outcome.refundCents) } };
  return null;
}

/** The stored record, with anything it can't read dropped (an older or hand-edited record). */
export function disputesStoreOf(raw: unknown): AdminDisputesStore {
  const r = raw as Partial<AdminDisputesStore> | null;
  if (!r || r.v !== 1 || typeof r.events !== "object" || !r.events) return EMPTY_DISPUTES;
  const events: Record<string, DisputeEvent[]> = {};
  for (const [id, list] of Object.entries(r.events)) {
    if (!Array.isArray(list) || !BASES.some((b) => b.id === id)) continue;
    const ok = list.map(eventOf).filter((e): e is DisputeEvent => !!e);
    if (ok.length) events[id] = ok;
  }
  return { v: 1, events };
}

/** IDEEZA's words to both when it opens a case again. */
const reopenText = (c: Pick<Base, "user" | "provider">) => `Hello ${c.user.first} and ${c.provider.first},\n\nIDEEZA has opened this case again. You can both write here.`;

function applyEvents(b: Base, events: readonly DisputeEvent[]): Base {
  let c: Base = { ...b, messages: [...b.messages] };
  for (const e of events) {
    if (e.kind === "message") {
      c.messages.push({ id: e.id, at: e.at, from: "ideeza", by: ADMIN_NAME, text: e.text, files: [], asks: "both" });
    } else if (e.kind === "progress") {
      if (!c.resolution) c = { ...c, markedAt: e.at };
    } else if (e.kind === "open") {
      if (c.resolution || c.markedAt !== null || c.court) {
        c = { ...c, resolution: null, markedAt: null, court: false };
        c.messages.push({ id: `${c.id}-open-${e.at}`, at: e.at, from: "ideeza", by: ADMIN_NAME, text: reopenText(c), files: [], asks: "both" });
      }
    } else if (!c.resolution) {
      const outcome = clampOutcome(c, e.outcome);
      c = { ...c, resolution: { at: e.at, outcome, by: ADMIN_NAME }, markedAt: null, court: false };
      c.messages.push({ id: `${c.id}-close-${e.at}`, at: e.at, from: "ideeza", by: ADMIN_NAME, text: closingText(c, outcome), files: [] });
    }
  }
  return c;
}

const clampOutcome = (c: Pick<Base, "amountCents">, o: Outcome): Outcome =>
  o.kind === "refund" ? { kind: "refund", refundCents: c.amountCents } : o.kind === "release" ? { kind: "release", refundCents: 0 } : { kind: "split", refundCents: Math.min(Math.max(1, o.refundCents), c.amountCents - 1) };

/** Where a case stands, and whom it waits on, from its conversation and what the admin set. */
export function standingOf(c: Pick<Base, "messages" | "resolution" | "markedAt">): { status: DisputeStatus; waitingFor: Side | "both" | null } {
  if (c.resolution) return { status: "resolved", waitingFor: null };
  const last = c.messages[c.messages.length - 1]!;
  if (c.markedAt !== null && c.markedAt >= last.at) return { status: "in_progress", waitingFor: null };
  if (!c.messages.some((m) => m.from === "ideeza")) return { status: "new", waitingFor: null };
  if (last.from === "ideeza") return { status: "pending", waitingFor: last.asks ?? "both" };
  return { status: "got_reply", waitingFor: null };
}

function finish(b: Base): AdminDispute {
  const { status, waitingFor } = standingOf(b);
  const lastAt = Math.max(b.messages[b.messages.length - 1]!.at, b.markedAt ?? 0, b.resolution?.at ?? 0);
  return { ...b, status, waitingFor, lastAt };
}

const endOf = (day: DayKey) => new Date(`${addDays(day, 1)}T00:00:00`).getTime();

/** Every case opened by `today`, the admin's move first and the newest activity first within each. */
export function disputesOf(store: AdminDisputesStore, today: DayKey): AdminDispute[] {
  const end = endOf(today);
  return BASES.filter((b) => b.openedAt < end)
    .map((b) => finish(applyEvents(b, (store.events[b.id] ?? []).filter((e) => e.at < end + DAY))))
    .sort((a, b) => STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status) || b.lastAt - a.lastAt);
}

export const disputeOf = (rows: readonly AdminDispute[], id: string): AdminDispute | null => rows.find((c) => c.id === id) ?? null;

/** Each order with a case: its case number, and whether the case is still open (Users › Orders). */
export function casesByOrder(rows: readonly AdminDispute[]): Map<string, { caseId: string; open: boolean }> {
  const out = new Map<string, { caseId: string; open: boolean }>();
  for (const c of rows) if (c.contract.orderId) out.set(c.contract.orderId, { caseId: c.id, open: c.status !== "resolved" });
  return out;
}

// ── Words ────────────────────────────────────────────────────────────────────

export function hoursWords(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h} h${m ? ` ${m} m` : ""}`;
}

/** IDEEZA's answer is due this many business days after the case opened (weekends skipped). */
export function answerByOf(openedAt: number): DayKey {
  let day = dayKey(openedAt);
  let left = ANSWER_BUSINESS_DAYS;
  while (left > 0) {
    day = addDays(day, 1);
    const wd = new Date(`${day}T12:00:00`).getDay();
    if (wd !== 0 && wd !== 6) left -= 1;
  }
  return day;
}

/** Where the money goes, said in a sentence. */
export function outcomeWords(c: Pick<Base, "user" | "provider" | "amountCents">, o: Outcome): string {
  const to = providerWords(c.provider);
  if (o.kind === "refund") return `${usd(c.amountCents)} is refunded to ${c.user.first}`;
  if (o.kind === "release") return `${usd(c.amountCents)} is paid to ${to}`;
  return `${usd(o.refundCents)} is refunded to ${c.user.first} and ${usd(c.amountCents - o.refundCents)} is paid to ${to}`;
}

/** IDEEZA's last word on a case it closes. */
export function closingText(c: Pick<Base, "user" | "provider" | "amountCents">, o: Outcome): string {
  return `Hello ${c.user.first} and ${c.provider.first},\n\nIDEEZA has looked at both sides, the order record and your messages, and decided: ${outcomeWords(c, o)}. The case is closed.`;
}

/** The short line under a case's status (the list and the case's facts). A new case past its answer day
 *  says the answer was due. */
export function statusNoteOf(c: AdminDispute, today: DayKey): string | null {
  switch (c.status) {
    case "new":
      return answerByOf(c.openedAt) < today ? `Answer was due ${dayWords(answerByOf(c.openedAt))}` : `Answer by ${dayWords(answerByOf(c.openedAt))}`;
    case "got_reply": {
      const last = c.messages[c.messages.length - 1]!;
      return `From ${last.from === "user" ? c.user.name : c.provider.name}`;
    }
    case "pending":
      return c.waitingFor === "both" ? "Waiting for both sides" : `Waiting for ${c.waitingFor === "user" ? c.user.name : c.provider.name}`;
    case "in_progress":
      return c.court ? "In an international court" : `Since ${dayWords(dayKey(c.markedAt!))}`;
    case "resolved": {
      const o = c.resolution!.outcome;
      return o.kind === "refund" ? "Refunded in full" : o.kind === "release" ? "Paid in full" : `${usd(o.refundCents)} refunded`;
    }
  }
}

export const filesWords = (n: number) => (n === 0 ? "None" : n === 1 ? "1 file" : `${n} files`);

// ── What the admin can do ────────────────────────────────────────────────────

export type StatusMove = "progress" | "resolve" | "open";
export const MOVE_WORD: Record<StatusMove, string> = { progress: "In progress", resolve: "Resolved", open: "Open" };

/** The statuses a case can be moved to (the Figma's Change Status). */
export function movesOf(c: Pick<AdminDispute, "status">): StatusMove[] {
  if (c.status === "resolved") return ["open"];
  if (c.status === "in_progress") return ["open", "resolve"];
  return ["progress", "resolve"];
}

/** What a move does, under its name in the menu. */
export function moveSubOf(c: Pick<AdminDispute, "status" | "court">, m: StatusMove): string {
  if (m === "progress") return "You're checking it. Both sides can still write.";
  if (m === "resolve") return "You decide where the money goes and close the case.";
  return c.status === "resolved" ? "Opens the case again, so both sides can write." : c.court ? "Takes it out of the court's hands, back to the conversation." : "Back to the conversation: it follows who answers next.";
}

/** Why a split can't be saved, or null. */
export function outcomeProblem(c: Pick<AdminDispute, "amountCents">, o: { kind: OutcomeKind | null; refundCents: number | null }): string | null {
  if (!o.kind) return "Pick where the money goes.";
  if (o.kind !== "split") return null;
  if (o.refundCents === null) return "Type the amount to refund, like 120 or 120.50.";
  if (o.refundCents <= 0 || o.refundCents >= c.amountCents) return `Type an amount between $0 and ${usd(c.amountCents)}.`;
  return null;
}

export function messageProblem(text: string): string | null {
  if (!text.trim()) return "Write your message first.";
  if (text.length > MESSAGE_MAX) return `Keep it to ${MESSAGE_MAX.toLocaleString("en-US")} characters.`;
  return null;
}

// ── Search and the Figma's filters ───────────────────────────────────────────

export type DisputeFilters = { q: string; side: Side | "all"; status: DisputeStatus | "all"; reasonType: ReasonType | "all"; range: DayRange | null };
export const NO_DISPUTE_FILTERS: DisputeFilters = { q: "", side: "all", status: "all", reasonType: "all", range: null };
export const isFiltered = (f: DisputeFilters) => f.q.trim() !== "" || f.side !== "all" || f.status !== "all" || f.reasonType !== "all" || f.range !== null;

/** Search by case number, order or contract, its title, or either side's name. */
export function filterDisputes(rows: readonly AdminDispute[], f: DisputeFilters): AdminDispute[] {
  const q = f.q.trim().toLowerCase().replace(/^#/, "");
  return rows.filter((c) => {
    const day = dayKey(c.openedAt);
    const words = [c.id, c.contract.id, c.contract.title, c.user.name, c.provider.name, c.provider.contact ?? ""].join(" ").toLowerCase();
    return (
      (!q || words.includes(q)) &&
      (f.side === "all" || c.openedBy === f.side) &&
      (f.status === "all" || c.status === f.status) &&
      (f.reasonType === "all" || c.reasonType === f.reasonType) &&
      (!f.range || (day >= f.range.from && day <= f.range.to))
    );
  });
}

export { ANCHOR as DISPUTES_SAMPLE_DAY };

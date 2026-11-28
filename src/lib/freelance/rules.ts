// Every freelance change and every derived fact, pure: each change takes the data and returns the
// next data (or a refusal), so the screens never hand-edit the record and node:test covers it all.
// The sample freelancers' own moves (a proposal arriving, an offer answered, a delivery) are
// planned here as timestamps and land in sim.ts.
//
// Relative imports only.

import { pendingReview } from "./diary";
import { CANCEL_ANSWER_DAYS, DAY_MS, OFFER_DAYS, REVIEW_DAYS, addDays, dayStart, escrowNoteOf, milestonesTotal, offerTermsOf, releaseNoteOf, usd2, withFee } from "./money";
import { FREELANCERS, firstNameOf, freelancerOf } from "./people";
import type {
  Attachment,
  CategoryId,
  DurationId,
  Experience,
  FreelanceData,
  Freelancer,
  Job,
  MilestonePlan,
  Offer,
  OfferTerms,
  Order,
  OrderRequest,
  OrderRequestKind,
  OrderStep,
  PayType,
  Payment,
  Proposal,
  SessionReview,
  Visibility,
} from "./types";

const BASE36 = "0123456789abcdefghijklmnopqrstuvwxyz";

/** "<prefix>_" + 8 random base-36 characters. */
export function newId(prefix: string): string {
  let id = `${prefix}_`;
  for (const b of crypto.getRandomValues(new Uint8Array(8))) id += BASE36[b % 36];
  return id;
}

export type Change = { ok: true; data: FreelanceData } | { ok: false; reason: string };

const refuse = (reason: string): Change => ({ ok: false, reason });
const done = (data: FreelanceData): Change => ({ ok: true, data });

/** Seconds a sample freelancer takes to act in the prototype (sim.ts). */
export const SIM = {
  /** Proposals after a job is posted. */
  proposals: [4, 9, 15] as const,
  /** A new offer is answered. */
  answer: 6,
  /** A funded step is delivered, or re-delivered after a revision. */
  delivery: 12,
} as const;

// ─────────────────────────── the Post a Job form ───────────────────────────

export type JobInput = {
  title: string;
  category: CategoryId | null;
  description: string;
  attachments: Attachment[];
  payType: PayType;
  min: number;
  max: number;
  milestones: MilestonePlan[];
  duration: DurationId | null;
  skills: string[];
  experience: Experience;
  visibility: Visibility;
};

export const EMPTY_JOB_INPUT: JobInput = {
  title: "",
  category: null,
  description: "",
  attachments: [],
  payType: "fixed",
  min: 0,
  max: 0,
  milestones: [],
  duration: null,
  skills: [],
  experience: "intermediate",
  visibility: "public",
};

export const TITLE_MAX = 120;
export const DESCRIPTION_MAX = 5000;
export const ATTACHMENTS_MAX = 10;
export const SKILLS_MAX = 15;
export const MILESTONES_MAX = 10;

export const JOB_STEPS = ["details", "budget", "skills", "review"] as const;
export type JobStep = (typeof JOB_STEPS)[number];
export const JOB_STEP_LABEL: Record<JobStep, string> = {
  details: "Job Details",
  budget: "Budget & Scope",
  skills: "Skills & Preferences",
  review: "Review & Post",
};

export const inputOf = (job: Job): JobInput => ({
  title: job.title,
  category: job.category,
  description: job.description,
  attachments: job.attachments,
  payType: job.payType,
  min: job.min,
  max: job.max,
  milestones: job.milestones,
  duration: job.duration,
  skills: job.skills,
  experience: job.experience,
  visibility: job.visibility,
});

/** Why a step's Next is greyed (A10), or null when the step is filled. */
export function stepProblem(input: JobInput, step: JobStep): string | null {
  if (step === "details") {
    if (!input.title.trim()) return "Write a job title first.";
    if (!input.category) return "Pick a category first.";
    if (!input.description.trim()) return "Describe the project first.";
    return null;
  }
  if (step === "budget") {
    if (input.payType === "milestone") {
      if (!input.milestones.length) return "Add at least one milestone.";
      if (input.milestones.some((m) => !m.title.trim())) return "Name every milestone's deliverable.";
      if (input.milestones.some((m) => m.amount <= 0)) return "Give every milestone an amount.";
      if (input.milestones.some((m) => !m.due)) return "Give every milestone a target date.";
    } else {
      const word = input.payType === "hourly" ? "rate" : "budget";
      if (input.min <= 0 || input.max <= 0) return `Enter a min and max ${word}.`;
      if (input.max < input.min) return `Max ${word} can't be below the min.`;
    }
    if (!input.duration) return "Pick a project duration.";
    return null;
  }
  if (step === "skills") return input.skills.length ? null : "Add at least one skill.";
  return JOB_STEPS.slice(0, 3).map((s) => stepProblem(input, s)).find(Boolean) ?? null;
}

/** The first step that still needs something, or Review when all are filled. */
export function firstOpenStep(input: JobInput): JobStep {
  return JOB_STEPS.slice(0, 3).find((s) => stepProblem(input, s)) ?? "review";
}

function durationDays(d: DurationId | null): number {
  switch (d) {
    case "lt1w":
      return 7;
    case "1to4w":
      return 28;
    case "1to3m":
      return 90;
    case "3to6m":
      return 180;
    case "gt6m":
      return 270;
    default:
      return 30;
  }
}

/** A sample proposal for a job just posted, in its pay type (F7). */
function sampleProposal(job: Job, f: Freelancer, at: number, i: number): Proposal {
  const pick = <T,>(xs: readonly T[]): T => xs[i % xs.length];
  const delivery = pick(["2 weeks", "3 weeks", "4 weeks"]);
  const revisions = pick([2, 3, 3]);
  let price: number;
  let milestones: MilestonePlan[] = [];
  if (job.payType === "hourly") {
    price = Math.min(Math.max(f.rate, job.min || f.rate), job.max || f.rate);
  } else if (job.payType === "fixed") {
    const span = Math.max(0, job.max - job.min);
    price = Math.round((job.min + (span * [0.55, 0.8, 0.35][i % 3])) / 100) * 100;
  } else {
    const factor = [1, 0.92, 0.85][i % 3];
    milestones = job.milestones.map((m) => ({ ...m, id: newId("ms"), amount: Math.round((m.amount * factor) / 100) * 100 }));
    price = milestonesTotal(milestones);
  }
  const skill = job.skills[0] ?? f.skills[0];
  const article = /^[aeiou]/i.test(f.role) ? "an" : "a";
  return {
    id: newId("prop"),
    jobId: job.id,
    freelancerId: f.id,
    at,
    coverLetter: `Hi, I read your post for "${job.title}". I've worked ${f.totalHours.toLocaleString("en-US")} hours here as ${article} ${f.role}${skill ? `, mostly with ${skill}` : ""}. I'd start by reviewing what you have, agree the scope with you in the first day, then deliver in clear steps with notes on every decision so you can carry the design on yourself. Happy to talk it through before you decide.`,
    attachments: [],
    price,
    milestones,
    delivery: job.payType === "hourly" ? pick(["1 month", "6 weeks", "2 months"]) : delivery,
    revisions,
    status: "new",
  };
}

/** Freelancers whose skills meet the job's, best first; the rest fill in. */
function suggestedFor(job: Job): Freelancer[] {
  const want = job.skills.map((s) => s.toLowerCase());
  const score = (f: Freelancer) => f.skills.filter((s) => want.includes(s.toLowerCase())).length;
  return [...FREELANCERS].sort((a, b) => score(b) - score(a) || b.rating - a.rating);
}

function jobFrom(input: JobInput, base: Partial<Job> & { id: string; createdAt: number }, now: number): Job {
  return {
    offers: [],
    ...base,
    title: input.title.trim(),
    category: input.category,
    description: input.description.trim(),
    attachments: input.attachments,
    payType: input.payType,
    min: input.payType === "milestone" ? 0 : input.min,
    max: input.payType === "milestone" ? 0 : input.max,
    milestones: input.payType === "milestone" ? input.milestones : [],
    duration: input.duration,
    skills: input.skills,
    experience: input.experience,
    visibility: input.visibility,
    status: base.status ?? "draft",
    updatedAt: now,
  } as Job;
}

/** Post Job Now (A20): a new job, or a Draft posted. Sample freelancers' proposals follow (X10). */
export function postJob(data: FreelanceData, input: JobInput, now: number, draftId?: string): Change & { jobId?: string } {
  const problem = stepProblem(input, "review");
  if (problem) return refuse(problem);
  const existing = draftId ? data.jobs.find((j) => j.id === draftId) : undefined;
  if (draftId && (!existing || existing.status !== "draft")) return refuse("This draft no longer exists.");
  const id = existing?.id ?? newId("job");
  const job = jobFrom(input, { ...(existing ?? {}), id, createdAt: existing?.createdAt ?? now, status: "open", postedAt: now }, now);
  const proposals = suggestedFor(job)
    .slice(0, SIM.proposals.length)
    .map((f, i) => sampleProposal(job, f, now + SIM.proposals[i] * 1000, i));
  const jobs = existing ? data.jobs.map((j) => (j.id === id ? job : j)) : [job, ...data.jobs];
  return { ok: true, data: { ...data, jobs, proposals: [...proposals, ...data.proposals] }, jobId: id };
}

/** Save as Draft (A20): any step's input is kept; a draft opens on Review (X8). */
export function saveDraft(data: FreelanceData, input: JobInput, now: number, draftId?: string): Change & { jobId?: string } {
  if (!input.title.trim()) return refuse("Write a job title to save a draft.");
  const existing = draftId ? data.jobs.find((j) => j.id === draftId) : undefined;
  if (existing && existing.status !== "draft") return refuse("Only a draft can be saved as a draft.");
  const id = existing?.id ?? newId("job");
  const job = jobFrom(input, { ...(existing ?? {}), id, createdAt: existing?.createdAt ?? now, status: "draft" }, now);
  const jobs = existing ? data.jobs.map((j) => (j.id === id ? job : j)) : [job, ...data.jobs];
  return { ok: true, data: { ...data, jobs }, jobId: id };
}

/** Edit Job › Save changes (A26). A job with an order keeps its terms: its pay type and budget can't move. */
export function editJob(data: FreelanceData, jobId: string, input: JobInput, now: number): Change {
  const job = data.jobs.find((j) => j.id === jobId);
  if (!job) return refuse("This job no longer exists.");
  if (job.status === "closed") return refuse("A closed job can't be edited.");
  const problem = stepProblem(input, "review");
  if (problem) return refuse(problem);
  if (job.orderId && (input.payType !== job.payType)) return refuse("This job has an order, so its pay type stays.");
  const next = jobFrom(input, { ...job }, now);
  return done({ ...data, jobs: data.jobs.map((j) => (j.id === jobId ? next : j)) });
}

/** Close Job (A27, X1): no new proposals or offers; the proposals stay readable. A waiting offer
 *  is withdrawn with it. */
export function closeJob(data: FreelanceData, jobId: string, now: number): Change {
  const job = data.jobs.find((j) => j.id === jobId);
  if (!job) return refuse("This job no longer exists.");
  if (job.status !== "open") return refuse(job.status === "closed" ? "This job is already closed." : "A draft isn't posted, so there's nothing to close.");
  const offers = job.offers.map((o, i) =>
    i === job.offers.length - 1 && (o.status === "pending" || o.status === "accepted") ? { ...o, status: "withdrawn" as const, answeredAt: now } : o,
  );
  return done({
    ...data,
    jobs: data.jobs.map((j) => (j.id === jobId ? { ...j, status: "closed", closedAt: now, updatedAt: now, offers } : j)),
    // Proposals not yet arrived never will.
    proposals: data.proposals.filter((p) => p.jobId !== jobId || p.at <= now),
  });
}

// ─────────────────────────── the job's state ───────────────────────────

export type JobState = "draft" | "open" | "offerPending" | "awaitingPayment" | "orderCreated" | "closed";

export const JOB_STATE_LABEL: Record<JobState, string> = {
  draft: "Draft",
  open: "Open",
  offerPending: "Offer pending",
  awaitingPayment: "Awaiting payment",
  orderCreated: "Order created",
  closed: "Closed",
};

/** The offer the job shows: the last one, unless it was withdrawn or cancelled (then none). */
export function currentOffer(job: Job): Offer | null {
  const last = job.offers[job.offers.length - 1];
  if (!last || last.status === "withdrawn" || last.status === "cancelled") return null;
  return last;
}

/** D9's status: Draft · Open · Offer pending · Awaiting payment · Order created · Closed. */
export function jobStateOf(job: Job): JobState {
  if (job.status === "draft") return "draft";
  if (job.status === "closed") return "closed";
  if (job.orderId) return "orderCreated";
  const offer = currentOffer(job);
  if (offer?.status === "pending") return "offerPending";
  if (offer?.status === "accepted") return "awaitingPayment";
  return "open";
}

/** Hiring is open: an offer can be sent or a proposal hired (D6, E07, E13). */
export function canHire(job: Job): boolean {
  return jobStateOf(job) === "open";
}

/** Why hiring is shut on this job, or null. */
export function hireBlockedReason(job: Job): string | null {
  switch (jobStateOf(job)) {
    case "open":
      return null;
    case "draft":
      return "Post the job first.";
    case "closed":
      return "This job is closed.";
    case "orderCreated":
      return "You've hired for this job. Its order is in Orders.";
    case "offerPending":
      return "An offer is waiting for an answer. You can send another once they respond or it expires.";
    case "awaitingPayment":
      return "Your offer was accepted. Fund it or cancel it before hiring someone else.";
  }
}

/** The proposals a job shows now (one from the future hasn't arrived yet), newest first. */
/** What Hire does for this person on this job (the short-profile drawer and the full profile):
 *  the payment page of the proposal they sent while it can be hired from; for a declined proposal,
 *  nothing until the decline is undone; otherwise Send Offer (no proposal). `blocked` says why Hire
 *  is greyed. */
export function hireStateFor(
  data: FreelanceData,
  job: Job,
  freelancerId: string,
  now: number,
): { proposalId: string | null; blocked: string | null } {
  const p = data.proposals.find((x) => x.jobId === job.id && x.freelancerId === freelancerId && x.at <= now);
  if (p?.status === "declined") {
    return { proposalId: null, blocked: `You declined ${firstNameOf(freelancerOf(freelancerId))}'s proposal. Undo the decline on the job page to hire them.` };
  }
  const blocked = hireBlockedReason(job);
  return { proposalId: p && (p.status === "new" || p.status === "shortlisted") ? p.id : null, blocked };
}

export function proposalsOf(data: FreelanceData, jobId: string, now: number): Proposal[] {
  return data.proposals.filter((p) => p.jobId === jobId && p.at <= now).sort((a, b) => b.at - a.at);
}

// ─────────────────────────── proposals ───────────────────────────

function setProposal(data: FreelanceData, id: string, fn: (p: Proposal) => Proposal | string): Change {
  const p = data.proposals.find((x) => x.id === id);
  if (!p) return refuse("This proposal no longer exists.");
  const next = fn(p);
  if (typeof next === "string") return refuse(next);
  return done({ ...data, proposals: data.proposals.map((x) => (x.id === id ? next : x)) });
}

/** Decline (B07): the card leaves the list; Undo puts it back as it was. */
export function declineProposal(data: FreelanceData, id: string): Change {
  return setProposal(data, id, (p) =>
    p.status === "hired" ? "A hired proposal can't be declined." : p.status === "declined" ? p : { ...p, status: "declined", before: p.status },
  );
}

export function undoDecline(data: FreelanceData, id: string): Change {
  return setProposal(data, id, (p) => (p.status !== "declined" ? p : { ...p, status: p.before ?? "new", before: undefined }));
}

export function shortlistProposal(data: FreelanceData, id: string): Change {
  return setProposal(data, id, (p) => (p.status === "new" ? { ...p, status: "shortlisted" } : `This proposal is ${p.status}.`));
}

/** Off the shortlist again (owner 2026-11-26: a shortlist you can't take anyone off stops being
 *  useful) — back to New, as before it was shortlisted. A shortlisted proposal can be declined too. */
export function unshortlistProposal(data: FreelanceData, id: string): Change {
  return setProposal(data, id, (p) => (p.status === "shortlisted" ? { ...p, status: "new" } : `This proposal is ${p.status}.`));
}

// ─────────────────────────── direct offers (area E) ───────────────────────────

function setJob(data: FreelanceData, jobId: string, fn: (j: Job) => Job | string): Change {
  const job = data.jobs.find((j) => j.id === jobId);
  if (!job) return refuse("This job no longer exists.");
  const next = fn(job);
  if (typeof next === "string") return refuse(next);
  return done({ ...data, jobs: data.jobs.map((j) => (j.id === jobId ? next : j)) });
}

function newOffer(job: Job, freelancerId: string, now: number): Offer {
  const terms = offerTermsOf(job, freelancerOf(freelancerId));
  return {
    id: newId("offer"),
    freelancerId,
    terms,
    sentAt: now,
    expiresAt: now + OFFER_DAYS * DAY_MS,
    status: "pending",
    plan: { answer: "accepted", at: now + SIM.answer * 1000 },
  };
}

/** Send Offer (E02–E05): on the job's terms, one at a time, 3 days to answer. */
export function sendOffer(data: FreelanceData, jobId: string, freelancerId: string, now: number): Change {
  return setJob(data, jobId, (job) => {
    const blocked = hireBlockedReason(job);
    if (blocked) return blocked;
    return { ...job, offers: [...job.offers, newOffer(job, freelancerId, now)], updatedAt: now };
  });
}

/** Withdraw Offer (E10): nothing was charged, so nothing to refund; a new offer can go straight after. */
export function withdrawOffer(data: FreelanceData, jobId: string, now: number): Change {
  return setJob(data, jobId, (job) => {
    const o = currentOffer(job);
    if (!o || o.status !== "pending") return "There's no waiting offer to withdraw.";
    return { ...job, offers: job.offers.map((x) => (x.id === o.id ? { ...x, status: "withdrawn", answeredAt: now, plan: undefined } : x)), updatedAt: now };
  });
}

/** Resend Offer (E12): the same person, a fresh 3 days. */
export function resendOffer(data: FreelanceData, jobId: string, now: number): Change {
  return setJob(data, jobId, (job) => {
    const o = currentOffer(job);
    if (!o || o.status !== "expired") return "Only an expired offer can be resent.";
    if (job.status !== "open" || job.orderId) return "Hiring is closed on this job.";
    return { ...job, offers: [...job.offers, newOffer(job, o.freelancerId, now)], updatedAt: now };
  });
}

/** Cancel on an accepted offer (E14, X12): nothing was charged; the job is Open again. */
export function cancelAcceptedOffer(data: FreelanceData, jobId: string, now: number): Change {
  return setJob(data, jobId, (job) => {
    const o = currentOffer(job);
    if (!o || o.status !== "accepted") return "There's no accepted offer to cancel.";
    return { ...job, offers: job.offers.map((x) => (x.id === o.id ? { ...x, status: "cancelled", answeredAt: now } : x)), updatedAt: now };
  });
}

// ─────────────────────────── hiring (B16–B26, E15–E18) ───────────────────────────

export type HireInput = {
  jobId: string;
  freelancerId: string;
  terms: OfferTerms;
  proposalId?: string;
  offerId?: string;
  /** Hourly: hours a week, the optional monthly cap, manual time. */
  weeklyLimit?: number;
  monthlyLimit?: number | null;
  manualAllowed?: boolean;
  txHash?: string;
};

/** Why this hire can't go through now, or null. */
export function hireProblem(data: FreelanceData, input: HireInput): string | null {
  const job = data.jobs.find((j) => j.id === input.jobId);
  if (!job) return "This job no longer exists.";
  if (job.orderId) return "You've already hired for this job.";
  if (job.status !== "open") return "This job is closed.";
  if (input.offerId) {
    const o = currentOffer(job);
    if (!o || o.id !== input.offerId || o.status !== "accepted") return "This offer is no longer waiting for payment.";
  } else {
    const p = data.proposals.find((x) => x.id === input.proposalId && x.jobId === job.id);
    if (!p) return "This proposal no longer exists.";
    if (p.status === "declined") return "You declined this proposal. Undo it first.";
    const blocked = hireBlockedReason(job);
    if (blocked) return blocked;
  }
  if (input.terms.payType === "hourly" && !(input.weeklyLimit && input.weeklyLimit > 0)) return "Set a weekly limit.";
  if (input.terms.payType === "milestone" && !input.terms.milestones.length) return "This offer has no milestones.";
  return null;
}

function escrowRow(order: Order, step: OrderStep, index: number, now: number, txHash?: string): Payment {
  const what = order.payType === "milestone" ? `Milestone ${index + 1} funded` : "Escrow funded";
  return {
    id: newId("pay"),
    at: now,
    orderId: order.id,
    freelancerId: order.freelancerId,
    type: "escrow",
    status: "escrow",
    description: `${what} — ${order.title}`,
    note: escrowNoteOf(step.amount),
    amount: withFee(step.amount),
    stepId: step.id,
    ...(txHash ? { txHash } : null),
  };
}

/** Confirm & Fund Escrow / Start Hourly Contract: the order starts, the proposal shows Hired, the
 *  offer is funded, the job shows Order created (D6), and what was charged lands in Payments. */
export function hire(data: FreelanceData, input: HireInput, now: number): Change & { orderId?: string } {
  const problem = hireProblem(data, input);
  if (problem) return refuse(problem);
  const job = data.jobs.find((j) => j.id === input.jobId)!;
  const proposal = input.proposalId ? data.proposals.find((p) => p.id === input.proposalId) : undefined;
  const id = newId("order");
  const t = input.terms;
  const deliverAt = now + SIM.delivery * 1000;
  let steps: OrderStep[] = [];
  let due = dayStart(addDays(now, durationDays(job.duration)));
  if (t.payType === "fixed") {
    steps = [{ id: newId("step"), title: job.title, amount: t.amount, due, status: "escrow", fundedAt: now, deliverAt, files: [] }];
  } else if (t.payType === "milestone") {
    steps = t.milestones.map((m, i) => ({
      id: newId("step"),
      title: m.title,
      amount: m.amount,
      due: m.due,
      status: i === 0 ? ("escrow" as const) : ("awaiting" as const),
      ...(i === 0 ? { fundedAt: now, deliverAt } : null),
      files: [],
    }));
    due = Math.max(...t.milestones.map((m) => m.due));
  }
  const order: Order = {
    id,
    jobId: job.id,
    ...(input.proposalId ? { proposalId: input.proposalId } : null),
    ...(input.offerId ? { offerId: input.offerId } : null),
    freelancerId: input.freelancerId,
    title: job.title,
    payType: t.payType,
    createdAt: now,
    due,
    coverLetter: proposal?.coverLetter ?? "",
    attachments: proposal?.attachments ?? [],
    delivery: proposal?.delivery ?? (t.payType === "hourly" ? "" : `${Math.max(1, Math.round((due - now) / (7 * DAY_MS)))} weeks`),
    revisions: proposal?.revisions ?? 2,
    steps,
    ...(t.payType === "hourly"
      ? {
          hourly: {
            rate: t.rate,
            weeklyLimit: input.weeklyLimit ?? 40,
            monthlyLimit: input.monthlyLimit ?? null,
            manualAllowed: input.manualAllowed ?? true,
            baseMinutes: 0,
          },
        }
      : null),
    requests: [],
  };
  const payments = steps.filter((s) => s.status === "escrow").map((s) => escrowRow(order, s, steps.indexOf(s), now, input.txHash));
  return {
    ok: true,
    orderId: id,
    data: {
      ...data,
      orders: [order, ...data.orders],
      payments: [...payments, ...data.payments],
      jobs: data.jobs.map((j) =>
        j.id !== job.id
          ? j
          : {
              ...j,
              orderId: id,
              updatedAt: now,
              offers: j.offers.map((o) => (o.id === input.offerId ? { ...o, status: "funded" as const } : o)),
            },
      ),
      proposals: data.proposals.map((p) => (p.id === input.proposalId ? { ...p, status: "hired" as const } : p)),
    },
  };
}

/** The one success line for every hire (F27: O14's words; hourly: Contract started). */
export function hiredCopy(order: Order): { title: string; body: string } {
  const f = freelancerOf(order.freelancerId);
  if (order.payType === "hourly") {
    return {
      title: "Contract started",
      body: `${f.name} can start logging time now. Nothing is charged upfront — you pay weekly for the hours you approve.`,
    };
  }
  const held = order.steps.filter((s) => s.status !== "awaiting").reduce((s, x) => s + x.amount, 0);
  return {
    title: "Escrow funded — order started",
    body: `${usd2(held).replace(/\.00$/, "")} is held in escrow for ${f.name}. Work can begin now; funds release when you approve the delivery.`,
  };
}

// ─────────────────────────── orders: steps ───────────────────────────

function setOrder(data: FreelanceData, orderId: string, fn: (o: Order) => Order | string): Change {
  const order = data.orders.find((o) => o.id === orderId);
  if (!order) return refuse("This order no longer exists.");
  const next = fn(order);
  if (typeof next === "string") return refuse(next);
  return done({ ...data, orders: data.orders.map((o) => (o.id === orderId ? next : o)) });
}

function releaseRow(order: Order, step: OrderStep, index: number, now: number, auto: boolean): Payment {
  const what = order.payType === "milestone" ? `Milestone ${index + 1} ${auto ? "released" : "approved"}` : auto ? "Released" : "Delivery approved";
  return {
    id: newId("pay"),
    at: now,
    orderId: order.id,
    freelancerId: order.freelancerId,
    type: "release",
    status: "done",
    description: `${what} — ${order.title}`,
    note: releaseNoteOf(step.amount),
    amount: step.amount,
    stepId: step.id,
  };
}

/** Releases a step: Released, its escrow row Done, a Release row (C11). */
export function releaseStep(data: FreelanceData, orderId: string, stepId: string, now: number, auto = false): Change {
  const order = data.orders.find((o) => o.id === orderId);
  if (!order) return refuse("This order no longer exists.");
  const index = order.steps.findIndex((s) => s.id === stepId);
  const step = order.steps[index];
  if (!step) return refuse("This step no longer exists.");
  if (step.status !== "review") return refuse("Only a delivery waiting for review can be approved.");
  const released: OrderStep = { ...step, status: "released", releasedAt: now, ...(auto ? { autoReleased: true as const } : null) };
  const nextOrder = { ...order, steps: order.steps.map((s) => (s.id === stepId ? released : s)) };
  return done({
    ...data,
    orders: data.orders.map((o) => (o.id === orderId ? nextOrder : o)),
    payments: [
      releaseRow(order, step, index, now, auto),
      ...data.payments.map((p) => (p.stepId === stepId && p.type === "escrow" ? { ...p, status: "done" as const } : p)),
    ],
  });
}

/** Approve (C11): asks first, with the amount; the freelancer gets all of it (the fee was paid on top). */
export function approveCopy(order: Order, step: OrderStep): { title: string; body: string; confirm: string } {
  const f = freelancerOf(order.freelancerId);
  const first = firstNameOf(f);
  return {
    title: `Release ${usd2(step.amount)} to ${first}?`,
    body: `${first} gets the full ${usd2(step.amount)}. The 10% platform fee was paid when you funded it. This can't be undone.`,
    confirm: `Release ${usd2(step.amount)}`,
  };
}

/** Revision (C12, X2): one note; the freelancer re-delivers (sim.ts). */
export function requestRevision(data: FreelanceData, orderId: string, stepId: string, note: string, now: number): Change {
  const text = note.trim();
  if (!text) return refuse("Say what should change.");
  return setOrder(data, orderId, (o) => {
    const step = o.steps.find((s) => s.id === stepId);
    if (!step || step.status !== "review") return "Only a delivery waiting for review can go back for a revision.";
    return {
      ...o,
      steps: o.steps.map((s) =>
        s.id === stepId ? { ...s, status: "revision" as const, revisionNote: text, reviewUntil: undefined, deliverAt: now + SIM.delivery * 1000 } : s,
      ),
    };
  });
}

/** Fund Escrow on a later milestone (C13, X4). Steps are funded in order. */
export function fundStep(data: FreelanceData, orderId: string, stepId: string, now: number, txHash?: string): Change {
  const order = data.orders.find((o) => o.id === orderId);
  if (!order) return refuse("This order no longer exists.");
  const index = order.steps.findIndex((s) => s.id === stepId);
  const step = order.steps[index];
  if (!step || step.status !== "awaiting") return refuse("This milestone is already funded.");
  if (order.steps.slice(0, index).some((s) => s.status === "awaiting")) return refuse("Fund the earlier milestone first.");
  if (order.paused) return refuse("This order is paused.");
  const funded: OrderStep = { ...step, status: "escrow", fundedAt: now, deliverAt: now + SIM.delivery * 1000 };
  const nextOrder = { ...order, steps: order.steps.map((s) => (s.id === stepId ? funded : s)) };
  return done({
    ...data,
    orders: data.orders.map((o) => (o.id === orderId ? nextOrder : o)),
    payments: [escrowRow(nextOrder, funded, index, now, txHash), ...data.payments],
  });
}

/** The step to fund next: the first not funded, once every step before it is funded. */
export function nextToFund(order: Order): OrderStep | null {
  if (order.payType !== "milestone") return null;
  return order.steps.find((s) => s.status === "awaiting") ?? null;
}

// ─────────────────────────── orders: requests (C33–C43, X6) ───────────────────────────

export const REQUEST_NOUN: Record<OrderRequestKind, string> = {
  refund: "refund request",
  cancel: "cancellation request",
  dispute: "dispute",
  disputeHours: "dispute about logged hours",
};

/** An open request of this kind, if one was sent (the same request can't go twice). */
export const openRequestOf = <K extends OrderRequestKind>(order: Order, kind: K): Extract<OrderRequest, { kind: K }> | null =>
  (order.requests.find((r) => r.kind === kind) as Extract<OrderRequest, { kind: K }> | undefined) ?? null;

/** What has been paid on the order so far: the most a refund can ask for (C33). */
export function paidOn(data: FreelanceData, orderId: string): number {
  return data.payments
    .filter((p) => p.orderId === orderId && (p.type === "escrow" || (p.type === "hourly" && p.status === "done")))
    .reduce((s, p) => s + p.amount, 0);
}

/** What is in escrow on the order right now. */
export function inEscrowOf(order: Order): number {
  return order.steps.filter((s) => s.status === "escrow" || s.status === "review" || s.status === "revision").reduce((s, x) => s + x.amount, 0);
}

export type RequestInput =
  | { kind: "refund"; amount: number; reason: Extract<OrderRequest, { kind: "refund" }>["reason"] | null; message: string }
  | { kind: "cancel"; reason: Extract<OrderRequest, { kind: "cancel" }>["reason"] | null; details: string }
  | { kind: "dispute"; reason: Extract<OrderRequest, { kind: "dispute" }>["reason"] | null; statement: string; evidence: Attachment[] }
  | { kind: "disputeHours"; sessions: number[]; reasons: Extract<OrderRequest, { kind: "disputeHours" }>["reasons"]; explanation: string; certified: boolean };

/** Why the form can't be sent, or null. */
export function requestProblem(data: FreelanceData, order: Order, input: RequestInput, now = Date.now()): string | null {
  // Hours are disputed by session, so several hours disputes may be open (each on its own sessions).
  if (input.kind !== "disputeHours" && openRequestOf(order, input.kind)) return `You've already sent a ${REQUEST_NOUN[input.kind]} on this order.`;
  switch (input.kind) {
    case "refund": {
      const max = paidOn(data, order.id);
      if (!max) return "Nothing has been paid on this order yet.";
      if (input.amount <= 0) return "Enter the amount to refund.";
      if (input.amount > max) return `You can ask for up to ${usd2(max)}, what you've paid.`;
      if (!input.reason) return "Pick a reason.";
      if (input.reason === "wrongHours" && order.payType !== "hourly") return "Pick a reason.";
      if (!input.message.trim()) return "Write a message to the freelancer.";
      return null;
    }
    case "cancel":
      return input.reason ? null : "Pick a reason.";
    case "dispute":
      if (!input.reason) return "Pick a reason.";
      if (!input.statement.trim()) return "Write your statement.";
      return null;
    case "disputeHours": {
      const sessions = sessionsProblem(order, input.sessions, now, "disputed");
      if (sessions) return sessions;
      if (!input.reasons.length) return "Tick at least one reason.";
      if (!input.explanation.trim()) return "Explain it for the IDEEZA review team.";
      if (!input.certified) return "Tick the box to certify it.";
      return null;
    }
  }
}

export function sendRequest(data: FreelanceData, orderId: string, input: RequestInput, now: number): Change {
  const order = data.orders.find((o) => o.id === orderId);
  if (!order) return refuse("This order no longer exists.");
  const problem = requestProblem(data, order, input, now);
  if (problem) return refuse(problem);
  const id = newId("req");
  let req: OrderRequest;
  switch (input.kind) {
    case "refund":
      req = { id, kind: "refund", at: now, amount: input.amount, reason: input.reason!, message: input.message.trim() };
      break;
    case "cancel":
      req = { id, kind: "cancel", at: now, reason: input.reason!, details: input.details.trim() };
      break;
    case "dispute":
      req = { id, kind: "dispute", at: now, reason: input.reason!, statement: input.statement.trim(), evidence: input.evidence };
      break;
    case "disputeHours": {
      const blocks = pendingReview(order, now).blocks.filter((b) => input.sessions.includes(b.start));
      const minutes = blocks.reduce((sum, b) => sum + b.cells.length * 10, 0);
      req = { id, kind: "disputeHours", at: now, sessions: [...input.sessions].sort((a, b) => a - b), minutes, reasons: input.reasons, explanation: input.explanation.trim() };
      break;
    }
  }
  // A disputed session is held out of its week's charge until IDEEZA decides (diary.ts weeklyCharges).
  return setOrder(data, orderId, (o) => {
    const next = { ...o, requests: [...o.requests, req] };
    return req.kind === "disputeHours" ? reviewSessions(next, req.sessions, { state: "disputed", at: now, requestId: id }) : next;
  });
}

/** C43: the chip and line a request leaves on the order and its row, newest first. Hours disputes
 *  (one per batch of sessions) read as one line with their total. */
export function requestLines(order: Order): { kind: OrderRequestKind; chip: string; line: string }[] {
  const first = firstNameOf(freelancerOf(order.freelancerId));
  const hours = order.requests.filter((r) => r.kind === "disputeHours");
  const newestHours = hours.reduce<OrderRequest | null>((m, r) => (!m || r.at > m.at ? r : m), null);
  return [...order.requests]
    .filter((r) => r.kind !== "disputeHours" || r === newestHours)
    .sort((a, b) => b.at - a.at)
    .map((r) => {
      switch (r.kind) {
        case "refund":
          return { kind: r.kind, chip: "Refund requested", line: `Refund requested · ${usd2(r.amount)}` };
        case "cancel":
          return { kind: r.kind, chip: "Cancellation requested", line: `Cancellation requested · ${first} has ${CANCEL_ANSWER_DAYS} days to answer` };
        case "dispute":
          return { kind: r.kind, chip: "Dispute open", line: "Dispute open · IDEEZA answers within 7 business days" };
        case "disputeHours": {
          const minutes = hours.reduce((sum, h) => sum + (h.kind === "disputeHours" ? h.minutes : 0), 0);
          return { kind: r.kind, chip: "Hours disputed", line: `Hours disputed · ${Math.floor(minutes / 60)}h ${minutes % 60}m held · IDEEZA answers within 7 business days` };
        }
      }
    });
}

// ─────────────────────────── orders: hourly (C18–C32) ───────────────────────────

/** Pause Order / Resume Order (C28, X5). */
export function setPaused(data: FreelanceData, orderId: string, paused: boolean): Change {
  return setOrder(data, orderId, (o) => {
    if (o.payType !== "hourly") return "Only an hourly order can be paused.";
    if (o.endedAt) return "This contract has ended.";
    return { ...o, paused: paused || undefined };
  });
}

/** Marks sessions on an hourly order as reviewed (approved, or disputed by `requestId`). */
function reviewSessions(o: Order, starts: readonly number[], review: SessionReview): Order {
  if (!o.hourly) return o;
  const reviews = { ...(o.hourly.reviews ?? {}) };
  for (const s of starts) reviews[String(s)] = review;
  return { ...o, hourly: { ...o.hourly, reviews } };
}

/** Why these sessions can't be reviewed now (each must be waiting for review), or null. */
function sessionsProblem(order: Order, starts: readonly number[], now: number, verb: "approved" | "disputed"): string | null {
  if (!starts.length) return verb === "approved" ? "Pick the sessions to approve." : "Pick the sessions to dispute.";
  const waiting = new Set(pendingReview(order, now).sessions);
  return starts.every((s) => waiting.has(s)) ? null : `Some of these sessions can't be ${verb} any more.`;
}

/**
 * Approve sessions (the plan's "Charged weekly for hours approved Mon–Wed"): the hour sessions you
 * picked are approved. Nothing is paid here: the week's hours are charged with its weekly charge.
 */
export function approveSessions(data: FreelanceData, orderId: string, starts: readonly number[], now: number): Change {
  const order = data.orders.find((o) => o.id === orderId);
  if (!order?.hourly) return refuse("Only an hourly order has hours to approve.");
  const problem = sessionsProblem(order, starts, now, "approved");
  if (problem) return refuse(problem);
  return setOrder(data, orderId, (o) => reviewSessions(o, starts, { state: "approved", at: now }));
}

/** Manual Time on / off (C19, C27, C32): one setting. */
export function setManualAllowed(data: FreelanceData, orderId: string, allowed: boolean): Change {
  return setOrder(data, orderId, (o) => (o.hourly ? { ...o, hourly: { ...o.hourly, manualAllowed: allowed } } : "Only an hourly order logs time."));
}

/** Change Limit › Save (C26). */
export function changeLimit(data: FreelanceData, orderId: string, weeklyLimit: number, monthlyLimit: number | null): Change {
  if (!Number.isInteger(weeklyLimit) || weeklyLimit < 1 || weeklyLimit > 168) return refuse("Enter whole hours a week, from 1 to 168.");
  if (monthlyLimit !== null && monthlyLimit <= 0) return refuse("Enter a monthly limit, or remove it.");
  return setOrder(data, orderId, (o) => (o.hourly ? { ...o, hourly: { ...o.hourly, weeklyLimit, monthlyLimit } } : "Only an hourly order has limits."));
}

// ─────────────────────────── orders: state ───────────────────────────

export type OrderState = "progress" | "review" | "completed" | "paused";
export const ORDER_STATE_LABEL: Record<OrderState, string> = {
  progress: "In Progress",
  review: "In Review",
  completed: "Completed",
  paused: "Paused",
};

export function orderStateOf(order: Order): OrderState {
  if (order.endedAt) return "completed";
  if (order.paused) return "paused";
  if (order.payType === "hourly") return "progress";
  if (order.steps.length && order.steps.every((s) => s.status === "released")) return "completed";
  if (order.steps.some((s) => s.status === "review")) return "review";
  return "progress";
}

/** The milestone that holds the work up: the next to fund, once the step before it has been
 *  delivered (C02). */
export function fundingNeeded(order: Order): OrderStep | null {
  const next = nextToFund(order);
  if (!next || order.paused) return null;
  const i = order.steps.indexOf(next);
  const before = order.steps[i - 1];
  return !before || before.status === "review" || before.status === "released" ? next : null;
}

/** Orders whose work waits for you to fund a milestone (the amber alert on Orders and Payments). */
export const awaitingFunding = (orders: readonly Order[]): Order[] => orders.filter((o) => fundingNeeded(o));

/** C01: Active Orders, In Review, In Escrow, Total Spent. */
export function orderStats(data: FreelanceData): { active: number; inReview: number; inEscrow: number; totalSpent: number } {
  return {
    active: data.orders.filter((o) => orderStateOf(o) !== "completed").length,
    inReview: data.orders.filter((o) => orderStateOf(o) === "review").length,
    inEscrow: data.orders.reduce((s, o) => s + inEscrowOf(o), 0),
    totalSpent: spentOf(data.payments),
  };
}

/** What left your wallet: escrow funded and hourly weeks charged (a Release moves escrow already paid). */
export function spentOf(payments: readonly Payment[], from = -Infinity, to = Infinity): number {
  return payments
    .filter((p) => p.at >= from && p.at < to && (p.type === "escrow" || (p.type === "hourly" && p.status === "done")))
    .reduce((s, p) => s + p.amount, 0);
}

/** D02: In Escrow (rows still held), Spent this month, Total Spent. */
export function paymentStats(data: FreelanceData, now: number): { inEscrow: number; spentMonth: number; totalSpent: number; month: string } {
  const d = new Date(now);
  const from = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  const to = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime();
  return {
    inEscrow: data.payments.filter((p) => p.type === "escrow" && p.status === "escrow").length,
    spentMonth: spentOf(data.payments, from, to),
    totalSpent: spentOf(data.payments),
    month: d.toLocaleDateString("en-GB", { month: "short" }),
  };
}

/** A9/E19: Active Jobs (open, an offer out, awaiting payment), Offers pending, Total jobs. */
export function jobStats(jobs: readonly Job[]): { active: number; offersPending: number; total: number } {
  const states = jobs.map(jobStateOf);
  return {
    active: states.filter((s) => s === "open" || s === "offerPending" || s === "awaitingPayment").length,
    offersPending: states.filter((s) => s === "offerPending").length,
    total: jobs.length,
  };
}

/** Reviews that release on their own today or later, earliest first (C07's 14 days). */
export const reviewDaysLeft = (step: OrderStep, now: number): number =>
  step.reviewUntil ? Math.max(0, Math.ceil((step.reviewUntil - now) / DAY_MS)) : REVIEW_DAYS;

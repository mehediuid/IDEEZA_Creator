// Job Posts (plan A22–A25, E19 merged per D9) and the Post a Job form's small rules (A12–A16):
// the list's rows, its search and Status filter, the milestone footer, the date and money fields,
// and the skill field's suggestions. Pure, relative imports.

import { categoryLabel, SKILL_SUGGESTIONS } from "./catalog";
import { centsOf, dayStart, milestonesTotal, typedOf, usd } from "./money";
import { proposalCount } from "./job-view";
import { freelancerOf } from "./people";
import { JOB_STATE_LABEL, MILESTONES_MAX, SKILLS_MAX, currentOffer, jobStateOf, newId, proposalsOf, type JobInput, type JobState } from "./rules";
import type { FreelanceData, Freelancer, Job, MilestonePlan, Offer, PayType } from "./types";

// ─────────────────────────── the list ───────────────────────────

/** D9's Status filter: All · Draft · Open · Offer pending · Awaiting payment · Order created · Closed. */
export type JobFilter = "all" | JobState;

export const JOB_FILTERS: readonly { value: JobFilter; label: string }[] = [
  { value: "all", label: "All" },
  ...(["draft", "open", "offerPending", "awaitingPayment", "orderCreated", "closed"] as const).map((s) => ({ value: s, label: JOB_STATE_LABEL[s] })),
];

export type JobRow = {
  job: Job;
  state: JobState;
  /** The job page's one proposal count (F6): arrived and not declined. */
  proposals: number;
  /** The job's direct offer (E19's column): the last one, unless it was withdrawn or cancelled. */
  offer: Offer | null;
  freelancer: Freelancer | null;
};

/** When a row sorts: a posted job by its posting, a draft by its last save. */
const sortKey = (job: Job): number => job.postedAt ?? job.updatedAt ?? job.createdAt;

/** Every job as a row, newest first. */
export function jobRows(data: FreelanceData, now: number): JobRow[] {
  return [...data.jobs]
    .sort((a, b) => sortKey(b) - sortKey(a))
    .map((job) => {
      const offer = currentOffer(job);
      return {
        job,
        state: jobStateOf(job),
        proposals: job.status === "draft" ? 0 : proposalCount(proposalsOf(data, job.id, now)),
        offer,
        freelancer: offer ? freelancerOf(offer.freelancerId) : null,
      };
    });
}

/** Search jobs… matches the title, the category and the direct offer's freelancer; the Status
 *  filter keeps one state. */
export function filterJobRows(rows: readonly JobRow[], query: string, filter: JobFilter): JobRow[] {
  const q = query.trim().toLowerCase();
  return rows.filter((r) => {
    if (filter !== "all" && r.state !== filter) return false;
    if (!q) return true;
    return (
      r.job.title.toLowerCase().includes(q) ||
      (r.job.category ? categoryLabel(r.job.category).toLowerCase().includes(q) : false) ||
      (r.freelancer ? r.freelancer.name.toLowerCase().includes(q) : false)
    );
  });
}

/** The line under a Direct offer name when the offer ended without a hire (O15's words; D9 keeps
 *  the job Open, so the Status column no longer says it). */
export function offerEndedWord(offer: Offer | null): string | null {
  if (offer?.status === "declined") return "Offer declined";
  if (offer?.status === "expired") return "Offer expired";
  return null;
}

// ─────────────────────────── the form ───────────────────────────

export type RangeTyped = { min: string; max: string };

/**
 * Post a Job's state: the job as it will be saved (cents), and the money fields as typed, so
 * "42." stays "42." while it is being written. Fixed and Hourly keep their own pair, so switching
 * the pay type never turns a $1,500 budget into a $1,500/hr rate.
 */
export type JobForm = { input: JobInput; typed: { fixed: RangeTyped; hourly: RangeTyped; amounts: Record<string, string> } };

const centsOrZero = (typed: string): number => centsOf(typed) ?? 0;

export function jobFormOf(input: JobInput): JobForm {
  const pair = (on: boolean): RangeTyped => (on ? { min: typedOf(input.min), max: typedOf(input.max) } : { min: "", max: "" });
  return {
    input,
    typed: {
      fixed: pair(input.payType === "fixed"),
      hourly: pair(input.payType === "hourly"),
      amounts: Object.fromEntries(input.milestones.map((m) => [m.id, typedOf(m.amount)])),
    },
  };
}

const emptyMilestone = (): MilestonePlan => ({ id: newId("ms"), title: "", amount: 0, due: 0 });

/** A11: the pay type. Milestone starts with one empty row to fill. */
export function setPayType(form: JobForm, payType: PayType): JobForm {
  const input = { ...form.input, payType };
  if (payType === "milestone") {
    if (!input.milestones.length) input.milestones = [emptyMilestone()];
    return { ...form, input };
  }
  const t = form.typed[payType];
  return { ...form, input: { ...input, min: centsOrZero(t.min), max: centsOrZero(t.max) } };
}

/** A12, A13: Min or Max, as typed (the current pay type's pair). */
export function setRange(form: JobForm, side: "min" | "max", typed: string): JobForm {
  const pt = form.input.payType;
  if (pt === "milestone") return form;
  const value = moneyTyped(typed);
  return {
    input: { ...form.input, [side]: centsOrZero(value) },
    typed: { ...form.typed, [pt]: { ...form.typed[pt], [side]: value } },
  };
}

/** A14: + Add Milestone (at most MILESTONES_MAX). */
export function addMilestoneRow(form: JobForm): JobForm {
  if (form.input.milestones.length >= MILESTONES_MAX) return form;
  return { ...form, input: { ...form.input, milestones: [...form.input.milestones, emptyMilestone()] } };
}

export function setMilestone(form: JobForm, id: string, patch: { title?: string; amount?: string; due?: number }): JobForm {
  const amount = patch.amount === undefined ? undefined : moneyTyped(patch.amount);
  return {
    input: {
      ...form.input,
      milestones: form.input.milestones.map((m) =>
        m.id !== id
          ? m
          : {
              ...m,
              ...(patch.title !== undefined ? { title: patch.title } : null),
              ...(amount !== undefined ? { amount: centsOrZero(amount) } : null),
              ...(patch.due !== undefined ? { due: patch.due } : null),
            },
      ),
    },
    typed: amount === undefined ? form.typed : { ...form.typed, amounts: { ...form.typed.amounts, [id]: amount } },
  };
}

/** A14's ×: the row goes; the count and total follow (F5). */
export function removeMilestoneRow(form: JobForm, id: string): JobForm {
  const amounts = { ...form.typed.amounts };
  delete amounts[id];
  return { input: { ...form.input, milestones: form.input.milestones.filter((m) => m.id !== id) }, typed: { ...form.typed, amounts } };
}

/** A14's footer: "1 milestone" / "3 milestones" and "Total $2,500", both from the rows (F5). */
export function milestonesFooter(ms: readonly MilestonePlan[]): { count: string; total: string } {
  return { count: `${ms.length} ${ms.length === 1 ? "milestone" : "milestones"}`, total: `Total ${usd(milestonesTotal(ms))}` };
}

const pad = (n: number) => String(n).padStart(2, "0");

/** A day (ms) as a date field's value, "2026-07-28" in local time; "" for none. */
export function dateInputOf(ms: number): string {
  if (!ms) return "";
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** A date field's value back to the start of that local day; 0 when it isn't a date. */
export function msOfDateInput(value: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return 0;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getMonth() === Number(m[2]) - 1 ? dayStart(d.getTime()) : 0;
}

/** What a money field keeps of what was typed: digits and one point with at most two decimals
 *  ("1,500" → "1500", "42.555" → "42.55"). */
export function moneyTyped(value: string): string {
  const clean = value.replace(/[^\d.]/g, "");
  const dot = clean.indexOf(".");
  if (dot < 0) return clean;
  return `${clean.slice(0, dot)}.${clean.slice(dot + 1).replace(/\./g, "").slice(0, 2)}`;
}

/** A16: a typed skill added to the chips (trimmed, no duplicates in any case, at most SKILLS_MAX).
 *  A suggestion's own spelling wins over the typed one. */
export function addSkill(skills: readonly string[], typed: string): string[] {
  const t = typed.trim().replace(/\s+/g, " ");
  if (!t || skills.length >= SKILLS_MAX) return [...skills];
  if (skills.some((s) => s.toLowerCase() === t.toLowerCase())) return [...skills];
  const known = SKILL_SUGGESTIONS.find((s) => s.toLowerCase() === t.toLowerCase());
  return [...skills, known ?? t];
}

/** The suggestions under the skill field: those holding what is typed (starting with it first),
 *  without the chips already added. */
export function skillSuggestions(typed: string, skills: readonly string[], max = 6): string[] {
  const t = typed.trim().toLowerCase();
  if (!t) return [];
  const have = new Set(skills.map((s) => s.toLowerCase()));
  const hits = SKILL_SUGGESTIONS.filter((s) => !have.has(s.toLowerCase()) && s.toLowerCase().includes(t));
  return [...hits.filter((s) => s.toLowerCase().startsWith(t)), ...hits.filter((s) => !s.toLowerCase().startsWith(t))].slice(0, max);
}

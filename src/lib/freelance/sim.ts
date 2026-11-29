// The sample freelancers acting on their own (X10, Prototype only). Nobody signs in as a
// freelancer, so every move they make is planned as a timestamp when the creator acts (rules.ts)
// and lands here once that time has passed: an offer answered (or expired), a delivery submitted
// (or re-submitted after a revision), a delivery nobody answered for 14 days released on its own,
// and on every hourly contract, its weeks' charge rows as the diary logs time (diary.ts).
// Proposals simply show once their `at` has passed (rules.ts proposalsOf).
// Pure, relative imports.

import { nextDiaryAt, weeklyCharges } from "./diary";
import { DAY_MS, FUND_DAYS, REVIEW_DAYS } from "./money";
import { releaseStep } from "./rules";
import type { Attachment, FreelanceData, Order, OrderStep, Payment } from "./types";

/** What a sample delivery hands over: pictures that open large, and a named file. */
export function sampleDeliveryFiles(order: Order, step: OrderStep, round: number): Attachment[] {
  const pics = ["/innovations/65w-gan-charger-board.png", "/innovations/air-quality-room-sensor.png", "/innovations/lora-weather-station.png", "/innovations/bench-power-supply-0-30v.png"];
  const n = order.steps.indexOf(step);
  const a = pics[(n + round) % pics.length];
  const b = pics[(n + round + 1) % pics.length];
  const slug = step.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32) || "delivery";
  return [
    { id: `${step.id}-f1-${round}`, name: `${slug}-preview.png`, type: "image/png", size: 412_000, url: a },
    { id: `${step.id}-f2-${round}`, name: `${slug}-detail.png`, type: "image/png", size: 388_000, url: b },
    { id: `${step.id}-f3-${round}`, name: `${slug}${round ? `-rev${round}` : ""}.zip`, type: "application/zip", size: 2_640_000 },
  ];
}

/** Lands every planned move whose time has come. `changed` is false when nothing did. */
export function settle(data: FreelanceData, now: number): { data: FreelanceData; changed: boolean } {
  let changed = false;

  const jobs = data.jobs.map((job) => {
    let touched = false;
    const offers = job.offers.map((o) => {
      if (o.status !== "pending") return o;
      if (o.plan && o.plan.at <= now && o.plan.at < o.expiresAt) {
        touched = true;
        const at = o.plan.at;
        return o.plan.answer === "accepted"
          ? { ...o, status: "accepted" as const, answeredAt: at, fundBy: at + FUND_DAYS * DAY_MS, plan: undefined }
          : { ...o, status: "declined" as const, answeredAt: at, plan: undefined };
      }
      if (o.expiresAt <= now) {
        touched = true;
        return { ...o, status: "expired" as const, answeredAt: o.expiresAt, plan: undefined };
      }
      return o;
    });
    if (!touched) return job;
    changed = true;
    return { ...job, offers };
  });

  let next: FreelanceData = changed ? { ...data, jobs } : data;

  const delivered = next.orders.map((order) => {
    let touched = false;
    const steps = order.steps.map((s) => {
      if ((s.status === "escrow" || s.status === "revision") && s.deliverAt !== undefined && s.deliverAt <= now && !order.paused) {
        touched = true;
        const round = s.status === "revision" ? (s.files.length ? Number(/-rev(\d+)/.exec(s.files[2]?.name ?? "")?.[1] ?? 0) + 1 : 1) : 0;
        return {
          ...s,
          status: "review" as const,
          deliveredAt: s.deliverAt,
          reviewUntil: s.deliverAt + REVIEW_DAYS * DAY_MS,
          deliverAt: undefined,
          files: sampleDeliveryFiles(order, s, round),
        };
      }
      return s;
    });
    if (!touched) return order;
    changed = true;
    return { ...order, steps };
  });
  if (delivered.some((o, i) => o !== next.orders[i])) next = { ...next, orders: delivered };

  // A delivery nobody answered for 14 days releases on its own.
  for (const order of next.orders) {
    for (const s of order.steps) {
      if (s.status === "review" && s.reviewUntil !== undefined && s.reviewUntil <= now) {
        const r = releaseStep(next, order.id, s.id, s.reviewUntil, true);
        if (r.ok) {
          next = r.data;
          changed = true;
        }
      }
    }
  }

  // Every hourly contract's weeks' charge rows follow its diary — added or updated as time is
  // logged (a row no longer wanted goes, a Done row always stays). A sample order's rows keep
  // their planted ids.
  let payments: Payment[] | null = null;
  for (const order of next.orders) {
    if (order.payType !== "hourly") continue;
    const idPrefix = order.sample ? "s-pay-" : "pay-";
    const wanted: Payment[] = weeklyCharges(order, now, { idPrefix }).map((p) => (order.sample ? { ...p, sample: true as const } : p));
    const prefix = `${idPrefix}${order.id}-`;
    const current: Payment[] = payments ?? next.payments;
    const stale: Payment[] = current.filter((p) => p.id.startsWith(prefix) && p.status !== "done" && !wanted.some((w) => w.id === p.id));
    if (stale.length) payments = current.filter((p) => !stale.includes(p));
    for (const want of wanted) {
      const list: Payment[] = payments ?? next.payments;
      const i = list.findIndex((p) => p.id === want.id);
      const have = i >= 0 ? list[i] : null;
      if (have && have.status === want.status && have.amount === want.amount && have.at === want.at && have.note === want.note) continue;
      payments = i >= 0 ? list.map((p, j) => (j === i ? want : p)) : [want, ...list];
    }
  }
  if (payments) {
    next = { ...next, payments: [...payments].sort((a, b) => b.at - a.at) };
    changed = true;
  }

  return { data: next, changed };
}

/** When the next planned move lands (a proposal arriving, the next screenshot on a contract you started), or null. */
export function nextEventAt(data: FreelanceData, now: number): number | null {
  let at = Infinity;
  for (const p of data.proposals) if (p.at > now) at = Math.min(at, p.at);
  for (const j of data.jobs)
    for (const o of j.offers)
      if (o.status === "pending") at = Math.min(at, o.plan && o.plan.at < o.expiresAt ? o.plan.at : o.expiresAt);
  for (const o of data.orders) {
    if (o.paused) continue;
    const diaryAt = nextDiaryAt(o, now);
    if (diaryAt !== null) at = Math.min(at, diaryAt);
    for (const s of o.steps) {
      if ((s.status === "escrow" || s.status === "revision") && s.deliverAt !== undefined) at = Math.min(at, s.deliverAt);
      if (s.status === "review" && s.reviewUntil !== undefined) at = Math.min(at, s.reviewUntil);
    }
  }
  return at === Infinity ? null : at;
}

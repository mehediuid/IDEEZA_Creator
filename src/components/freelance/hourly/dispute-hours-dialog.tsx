"use client";

// Dispute Hours (plan C39–C42, S36, F16; by session, owner 2026-11-26 "sob recommended"), from the
// order's ⋮ Dispute hours, the work diary's Dispute (the sessions picked there come ticked) and
// Order Details' Last Week card (last week's waiting sessions ticked):
// - Hours in review: what waits for your review on the order.
// - Which sessions: every hour session still waiting, by day — the ones you tick are disputed.
// - How much logged time do you wish to dispute? Hours and Minutes as the Figma draws them, filled
//   from the sessions ticked (never typed, so it can't be more than was logged).
// - Why (the four reasons, at least one), an explanation for the IDEEZA review team, the certify box.
// Submit Dispute stays shut, with the reason, until rules.requestProblem has nothing to say. The
// sessions are then Disputed, held out of their week's charge until IDEEZA decides (C43 line).

import * as React from "react";
import { Button, Checkbox, ModalFrame, TextInput, Textarea } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { HOURS_REASONS } from "@/lib/freelance/catalog";
import { blockMinutes, pendingReview } from "@/lib/freelance/diary";
import { loggedText } from "@/lib/freelance/hourly";
import { dayStart, diaryDate } from "@/lib/freelance/money";
import { requestProblem, sendRequest, type RequestInput } from "@/lib/freelance/rules";
import { changeFreelance, useFreelance } from "@/lib/freelance/store";
import type { HoursReason, Order } from "@/lib/freelance/types";
import { useDates } from "@/lib/settings/use-dates";
import { cn } from "@/lib/utils";

export function DisputeHoursDialog({ order, open, onClose, preselected = [] }: { order: Order; open: boolean; onClose: () => void; preselected?: number[] }) {
  if (!open) return null;
  return <DisputeForm order={order} onClose={onClose} preselected={preselected} />;
}

const LABEL = "m-0 text-md font-medium leading-md text-text-primary";
const TEN_MIN = 10 * 60 * 1000;
const CARD =
  "flex min-h-[44px] cursor-pointer items-start gap-5 rounded-lg border border-solid px-6 py-4 transition-colors duration-fast hover:bg-bg-subtle has-[:focus-visible]:shadow-focus-brand";

function DisputeForm({ order, onClose, preselected }: { order: Order; onClose: () => void; preselected: number[] }) {
  const { data, now } = useFreelance();
  const dates = useDates();
  const toast = usePostToast();
  const ids = { sessions: React.useId(), time: React.useId(), why: React.useId(), explain: React.useId() };
  const review = React.useMemo(() => pendingReview(order, now), [order, now]);
  const [ticked, setTicked] = React.useState<number[]>(preselected);
  const [reasons, setReasons] = React.useState<HoursReason[]>([]);
  const [explanation, setExplanation] = React.useState("");
  const [certified, setCertified] = React.useState(false);

  const sessions = ticked.filter((s) => review.sessions.includes(s));
  const minutes = review.blocks.filter((b) => sessions.includes(b.start)).reduce((s, b) => s + blockMinutes(b), 0);
  const input: RequestInput = { kind: "disputeHours", sessions, reasons, explanation, certified };
  const problem = requestProblem(data, order, input, now);

  // The waiting sessions, by day, oldest first.
  const days = React.useMemo(() => {
    const out: { day: number; blocks: typeof review.blocks }[] = [];
    for (const b of review.blocks) {
      const d = dayStart(b.start);
      const last = out[out.length - 1];
      if (last && last.day === d) last.blocks.push(b);
      else out.push({ day: d, blocks: [b] });
    }
    return out;
  }, [review]);

  const toggleSession = (s: number) => setTicked((ts) => (ts.includes(s) ? ts.filter((x) => x !== s) : [...ts, s]));
  const toggle = (id: HoursReason) => setReasons((rs) => (rs.includes(id) ? rs.filter((r) => r !== id) : [...rs, id]));

  const submit = () => {
    if (problem) return;
    const r = changeFreelance((d) => sendRequest(d, order.id, input, Date.now()));
    if (!r.ok) {
      toast(r.reason);
      return;
    }
    toast(`Hours disputed · ${loggedText(minutes)} held until IDEEZA decides`);
    onClose();
  };

  return (
    <ModalFrame
      open
      size="sm"
      title="Dispute Hours"
      onClose={onClose}
      footer={
        <div className="flex w-full flex-col gap-6">
          {problem && (
            <p aria-live="polite" className="m-0 text-sm leading-sm text-text-secondary">
              {problem}
            </p>
          )}
          <div className="grid grid-cols-2 gap-6">
            <Button hierarchy="secondary" size="lg" onClick={onClose}>
              Cancel
            </Button>
            <Button hierarchy="primary" size="lg" disabled={!!problem} onClick={submit}>
              Submit Dispute
            </Button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-10">
        <dl className="m-0 flex flex-col gap-3 rounded-lg bg-bg-subtle px-8 py-6">
          <div className="flex items-baseline justify-between gap-6">
            <dt className="text-md leading-md text-text-secondary">Hours in review</dt>
            <dd className="m-0 text-md font-medium leading-md tabular-nums text-text-primary">{loggedText(review.minutes)}</dd>
          </div>
        </dl>

        <div role="group" aria-labelledby={ids.sessions} className="flex flex-col gap-4">
          <p id={ids.sessions} className={LABEL}>
            Which sessions do you dispute?
          </p>
          {days.length === 0 ? (
            <p className="m-0 text-md leading-md text-text-secondary">No hours are waiting for your review.</p>
          ) : (
            days.map((g) => (
              <div key={g.day} className="flex flex-col gap-3">
                <p className="m-0 text-sm font-medium leading-sm text-text-secondary">{diaryDate(g.day)}</p>
                <ul role="list" className="m-0 flex flex-col gap-3 p-0">
                  {g.blocks.map((b) => {
                    const on = sessions.includes(b.start);
                    const span = `${dates.time(b.start)} – ${dates.time(b.start + b.cells.length * TEN_MIN)}`;
                    return (
                      <li key={b.start}>
                        <label className={cn(CARD, on ? "border-border-brand" : "border-border")}>
                          <input type="checkbox" checked={on} onChange={() => toggleSession(b.start)} className="sr-only" />
                          <Checkbox checked={on} decorative size="sm" className="mt-[2px]" />
                          <span className="flex min-w-0 flex-1 flex-col gap-1">
                            <span className="flex items-baseline justify-between gap-6 text-md leading-md text-text-primary">
                              <span className="tabular-nums">{span}</span>
                              <span className="shrink-0 tabular-nums">{loggedText(blockMinutes(b))}</span>
                            </span>
                            <span className="text-sm leading-sm text-text-secondary">
                              {b.kind === "manual" ? "Manual time · " : ""}
                              {b.memo}
                            </span>
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          )}
        </div>

        <div role="group" aria-labelledby={ids.time} className="flex flex-col gap-4">
          <p id={ids.time} className={LABEL}>
            How much logged time do you wish to dispute?
          </p>
          <div className="grid grid-cols-2 gap-6">
            <TextInput size="lg" readOnly aria-label="Hours" placeholder="Hours" value={sessions.length ? `${Math.floor(minutes / 60)} h` : ""} />
            <TextInput size="lg" readOnly aria-label="Minutes" placeholder="Minutes" value={sessions.length ? `${minutes % 60} min` : ""} />
          </div>
          <p className="m-0 text-sm leading-sm text-text-secondary">Filled from the sessions you tick.</p>
        </div>

        <div role="group" aria-labelledby={ids.why} className="flex flex-col gap-4">
          <p id={ids.why} className={LABEL}>
            Why are you disputing these hours?
          </p>
          <ul role="list" className="m-0 flex flex-col gap-4 p-0">
            {HOURS_REASONS.map((r) => {
              const on = reasons.includes(r.id);
              return (
                <li key={r.id}>
                  <label className={cn(CARD, on ? "border-border-brand" : "border-border")}>
                    <input type="checkbox" checked={on} onChange={() => toggle(r.id)} className="sr-only" />
                    <Checkbox checked={on} decorative size="sm" className="mt-[2px]" />
                    <span className="text-md leading-md text-text-primary">
                      {r.label} <span className="text-text-secondary">— {r.line}</span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="flex flex-col gap-4">
          <label htmlFor={ids.explain} className={LABEL}>
            Provide a detailed explanation for the IDEEZA review team
          </label>
          <Textarea
            id={ids.explain}
            rows={4}
            placeholder="Explain your case and reference specific Work Diary screenshots if applicable…"
            value={explanation}
            onValueChange={setExplanation}
          />
        </div>

        <label className="flex cursor-pointer items-start gap-5 rounded-lg has-[:focus-visible]:shadow-focus-brand">
          <input type="checkbox" checked={certified} onChange={() => setCertified(!certified)} className="sr-only" />
          <Checkbox checked={certified} decorative size="sm" className="mt-[2px]" />
          <span className="text-md leading-md text-text-secondary">
            I certify that I have reviewed the Work Diary and believe these hours do not comply with IDEEZA{" "}
            <span className="font-medium text-text-primary">Terms of Service</span>.
          </span>
        </label>
      </div>
    </ModalFrame>
  );
}

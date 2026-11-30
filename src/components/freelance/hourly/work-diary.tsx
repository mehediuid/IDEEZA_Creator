"use client";

// The hourly work diary (plan C20–C25, D5 Prototype only): what an hourly freelancer actually did.
// - Time Zone (C20): your own zone first, then a few common ones; it changes how every time on the
//   diary is written (the days stay this device's calendar days).
// - The date stepper ‹ Mon, Jun 25, 2026 › walks from the contract's first day to today, never a
//   future day; it opens on the newest day with logged time.
// - Total time Logged · Auto-tracked (violet) · Manual Time (amber) for the day (C21).
// - Grid ⇄ list (C22): per hour a memo bar (brand for tracked, warning for manual) and its
//   10-minute cells — a drawn screenshot, the time and the activity bar — manual cells read
//   "Manual Time" (C23); or a table of the hours, each with its Evidence (C24, C25).
// - Review by session (owner 2026-11-26, "sob recommended"): each hour shows where it stands
//   (Pending review · Approved · Disputed · Approved automatically · Tracking now); a session
//   waiting for review has a checkbox, and the bar over the day picks them all, Approve or Dispute
//   the ones picked (the page asks first; nothing is paid on approval).
// There is no tracker app, so the days are drawn (lib/freelance/diary.ts) and the diary says
// "Prototype only" once: a sample order's back to its start, and on a contract you start yourself
// the sample freelancer tracks from the hire (the first screenshot a few seconds after it, then
// one every 10 minutes), so the page fills while you watch.

import * as React from "react";
import { ArrowLeft01Icon, ArrowRight01Icon, Clock01Icon, GridViewIcon, ListViewIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Checkbox, IconButton, ModalFrame, ProgressBar, Segmented, SelectMenu, StateCard, type BadgeTone, type SelectOption } from "@/components/ideeza";
import { DataTable, StatCards, type Column } from "@/components/freelance/kit";
import { blockMinutes, dayMinutes, diaryDay, hasDiary, sessionStateOf, type DiaryHour, type SessionState } from "@/lib/freelance/diary";
import { diaryZoneChoices, latestLoggedDay, loggedText } from "@/lib/freelance/hourly";
import { addDays, dayStart, diaryDate } from "@/lib/freelance/money";
import { DEVICE_ZONE, deviceZone } from "@/lib/people/time-zones";
import { useDates } from "@/lib/settings/use-dates";
import type { Order } from "@/lib/freelance/types";
import { cn } from "@/lib/utils";
import { DiaryShot } from "./diary-shot";

const TEN_MIN = 10 * 60 * 1000;
const TAP = "[@media(pointer:coarse)]:size-[var(--touch-min)]";

type View = "grid" | "list";
type Clock = (ts: number) => string;

/** Where a session stands, as its chip says it. */
const REVIEW_CHIP: Record<SessionState, { tone: BadgeTone; label: string }> = {
  live: { tone: "brand", label: "Tracking now" },
  pending: { tone: "warning", label: "Pending review" },
  approved: { tone: "success", label: "Approved" },
  disputed: { tone: "error", label: "Disputed" },
  auto: { tone: "neutral", label: "Approved automatically" },
};

/** What a session's checkbox and chip need. */
type Review = { stateOf: (b: DiaryHour) => SessionState; picked: (b: DiaryHour) => boolean; toggle: (b: DiaryHour) => void };

export function WorkDiary({
  order,
  now,
  firstName,
  onApprove,
  onDispute,
}: {
  order: Order;
  now: number;
  firstName: string;
  /** Approve / Dispute the sessions picked (the page asks first). */
  onApprove: (starts: number[]) => void;
  onDispute: (starts: number[]) => void;
}) {
  const dates = useDates();
  const own = React.useMemo(() => {
    const device = dates.timeZone === DEVICE_ZONE;
    return { value: dates.timeZone, zone: device ? deviceZone() : dates.timeZone, device };
  }, [dates.timeZone]);
  const zones = React.useMemo<SelectOption[]>(() => diaryZoneChoices(own, now), [own, now]);
  const [zone, setZone] = React.useState<string | null>(null);
  const zoneValue = zone ?? own.value;
  const clock = React.useCallback<Clock>((ts) => dates.time(ts, { timeZone: zoneValue }), [dates, zoneValue]);

  const today = dayStart(now);
  const first = dayStart(order.createdAt);
  const [picked, setPicked] = React.useState<number | null>(null);
  const opening = React.useMemo(() => latestLoggedDay(order, now), [order, now]);
  const day = picked ?? opening;
  const blocks = React.useMemo(() => diaryDay(order, day, now), [order, day, now]);
  const totals = dayMinutes(order, day, now);

  const [view, setView] = React.useState<View>("grid");
  const headingId = React.useId();
  const [evidence, setEvidence] = React.useState<DiaryHour | null>(null);

  // The sessions picked on this day (a new day starts with none); only ones still waiting count.
  const [selection, setSelection] = React.useState<{ day: number; starts: number[] }>({ day: 0, starts: [] });
  const stateOf = React.useCallback((b: DiaryHour) => sessionStateOf(order, b, now), [order, now]);
  const pendingHere = blocks.filter((b) => stateOf(b) === "pending");
  const chosen = selection.day === day ? selection.starts.filter((s) => pendingHere.some((b) => b.start === s)) : [];
  const choose = (starts: number[]) => setSelection({ day, starts });
  const review: Review = {
    stateOf,
    picked: (b) => chosen.includes(b.start),
    toggle: (b) => choose(chosen.includes(b.start) ? chosen.filter((s) => s !== b.start) : [...chosen, b.start]),
  };
  const act = (fn: (starts: number[]) => void) => {
    fn(chosen);
    choose([]);
  };

  if (!hasDiary(order)) {
    return (
      <div className="flex justify-center py-12">
        <StateCard
          tone="empty"
          icon={<Icon icon={Clock01Icon} size={32} />}
          title="Nothing logged yet"
          body={`Time shows here once ${firstName} starts tracking. Each hour comes with its screenshots, activity and memo.`}
        />
      </div>
    );
  }

  const pausedToday = !!order.paused && day >= today;
  // The first moments of a contract you started: the first screenshot is on its way.
  const startingNow = !order.sample && !pausedToday && day === first && now < order.createdAt + 60_000;

  return (
    <div className="flex flex-col gap-12">
      <div className="flex flex-wrap items-center gap-x-8 gap-y-6">
        <div className="flex items-center gap-6">
          <span aria-hidden className="text-md font-medium leading-md text-text-primary">
            Time Zone
          </span>
          <SelectMenu value={zoneValue} onChange={setZone} options={zones} placeholder="Time Zone" ariaLabel="Time Zone" className="w-[200px]" />
        </div>
        <div className="flex min-h-[40px] items-center gap-2 rounded-lg border border-solid border-border bg-bg-surface px-2">
          <IconButton
            size="sm"
            aria-label="Previous day"
            icon={<Icon icon={ArrowLeft01Icon} />}
            className={TAP}
            disabled={day <= first}
            onClick={() => setPicked(addDays(day, -1))}
          />
          <time dateTime={new Date(day).toISOString()} aria-live="polite" className="min-w-[132px] text-center text-md font-medium leading-md tabular-nums text-text-primary">
            {diaryDate(day)}
          </time>
          <IconButton
            size="sm"
            aria-label="Next day"
            icon={<Icon icon={ArrowRight01Icon} />}
            className={TAP}
            disabled={day >= today}
            onClick={() => setPicked(addDays(day, 1))}
          />
        </div>
      </div>

      <StatCards
        items={[
          { label: "Total time Logged", value: loggedText(totals.total) },
          { label: "Auto-tracked", value: <span className="text-text-brand">{loggedText(totals.tracked)}</span> },
          { label: "Manual Time", value: <span className="text-text-warning">{loggedText(totals.manual)}</span> },
        ]}
      />

      <section aria-labelledby={headingId} className="flex flex-col gap-10">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="flex flex-wrap items-center gap-4">
            <h2 id={headingId} className="m-0 text-xl font-semibold leading-xl text-text-primary">
              {diaryDate(day)}
            </h2>
            <Badge tone="neutral">Prototype only</Badge>
          </div>
          <Segmented<View>
            label="Diary view"
            size="sm"
            className="[@media(pointer:coarse)]:h-[var(--touch-min)]"
            value={view}
            onChange={setView}
            options={[
              { value: "grid", label: <ViewLabel icon={GridViewIcon} text="Grid" /> },
              { value: "list", label: <ViewLabel icon={ListViewIcon} text="List" /> },
            ]}
          />
        </div>

        {pendingHere.length > 0 && (
          <ReviewBar
            pending={pendingHere}
            picked={chosen}
            onAll={() => choose(chosen.length === pendingHere.length ? [] : pendingHere.map((b) => b.start))}
            onApprove={() => act(onApprove)}
            onDispute={() => act(onDispute)}
          />
        )}

        {!blocks.length ? (
          <div className="flex justify-center py-8">
            <StateCard
              tone="empty"
              icon={<Icon icon={Clock01Icon} size={32} />}
              title={pausedToday ? "The order is paused" : startingNow ? `${firstName} is starting to track` : "No time logged on this day"}
              body={
                pausedToday
                  ? `${firstName} can't log time while it's paused. Resume the order from ⋮ to let them track time again.`
                  : startingNow
                    ? "The first screenshot shows here in a few seconds, then one every 10 minutes with its activity and memo."
                    : day === first
                      ? `${firstName} logged no time on ${diaryDate(day)}.`
                      : `${firstName} logged no time on ${diaryDate(day)}. Step back a day to see earlier work.`
              }
            />
          </div>
        ) : view === "grid" ? (
          <div className="flex flex-col gap-12">
            {blocks.map((b) => (
              <HourBlock key={b.start} block={b} clock={clock} review={review} />
            ))}
          </div>
        ) : (
          <DiaryList day={day} blocks={blocks} clock={clock} onEvidence={setEvidence} review={review} />
        )}
      </section>

      {evidence && (
        <ModalFrame open title="Evidence" size="xl" onClose={() => setEvidence(null)}>
          <div className="flex flex-col gap-10">
            <dl className="m-0 grid max-w-[360px] grid-cols-[auto_1fr] gap-x-12 gap-y-3">
              <dt className="text-md leading-md text-text-secondary">Date</dt>
              <dd className="m-0 text-md leading-md text-text-primary">{diaryDate(day)}</dd>
              <dt className="text-md leading-md text-text-secondary">Logged hours</dt>
              <dd className="m-0 text-md leading-md text-text-primary">{loggedText(blockMinutes(evidence))}</dd>
            </dl>
            <HourBlock block={evidence} clock={clock} />
          </div>
        </ModalFrame>
      )}
    </div>
  );
}

function ViewLabel({ icon, text }: { icon: typeof GridViewIcon; text: string }) {
  return (
    <span className="inline-flex items-center">
      <Icon icon={icon} size={16} />
      <span className="sr-only">{text}</span>
    </span>
  );
}

/** The bar over the day's sessions: pick them all, then Approve or Dispute the ones picked. */
function ReviewBar({
  pending,
  picked,
  onAll,
  onApprove,
  onDispute,
}: {
  pending: DiaryHour[];
  picked: number[];
  onAll: () => void;
  onApprove: () => void;
  onDispute: () => void;
}) {
  const all = picked.length === pending.length;
  const minutes = pending.filter((b) => picked.includes(b.start)).reduce((s, b) => s + blockMinutes(b), 0);
  const waiting = `${pending.length} ${pending.length === 1 ? "session" : "sessions"} waiting for your review`;
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-lg border border-solid border-border bg-bg-subtle px-6 py-4">
      <label className="flex min-h-[var(--touch-min)] cursor-pointer items-center gap-5 rounded-md has-[:focus-visible]:shadow-focus-brand">
        <input type="checkbox" className="sr-only" checked={all} onChange={onAll} aria-label="Select every session waiting for review on this day" />
        <Checkbox checked={all} indeterminate={!all && picked.length > 0} decorative size="sm" />
        <span className="text-md leading-md text-text-primary">
          {picked.length ? `${picked.length} of ${pending.length} selected · ${loggedText(minutes)}` : waiting}
        </span>
      </label>
      <div className="flex items-center gap-4">
        <Button hierarchy="secondary" size="sm" className={TAP_H} disabled={!picked.length} onClick={onDispute}>
          Dispute
        </Button>
        <Button hierarchy="primary" size="sm" className={TAP_H} disabled={!picked.length} onClick={onApprove}>
          Approve
        </Button>
      </div>
    </div>
  );
}

const TAP_H = "[@media(pointer:coarse)]:min-h-[var(--touch-min)]";

/** A session's checkbox (only while it waits for review). */
function SessionCheck({ block, clock, review }: { block: DiaryHour; clock: Clock; review: Review }) {
  if (review.stateOf(block) !== "pending") return null;
  const on = review.picked(block);
  return (
    <label className="inline-flex size-[32px] shrink-0 cursor-pointer items-center justify-center rounded-md has-[:focus-visible]:shadow-focus-brand [@media(pointer:coarse)]:size-[var(--touch-min)]">
      <input type="checkbox" className="sr-only" checked={on} onChange={() => review.toggle(block)} aria-label={`Select the session at ${clock(block.start)}`} />
      <Checkbox checked={on} decorative size="sm" />
    </label>
  );
}

function ReviewChip({ block, review }: { block: DiaryHour; review: Review }) {
  const chip = REVIEW_CHIP[review.stateOf(block)];
  return <Badge tone={chip.tone}>{chip.label}</Badge>;
}

/** One hour: its time (with its checkbox and review chip), the memo bar and the 10-minute cells
 *  (C23, and in Evidence C25, where it has no review controls). */
function HourBlock({ block, clock, review }: { block: DiaryHour; clock: Clock; review?: Review }) {
  const manual = block.kind === "manual";
  return (
    <section className="flex flex-col gap-6 [container-type:inline-size]">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {review && <SessionCheck block={block} clock={clock} review={review} />}
        <h3 className="m-0 text-lg font-semibold leading-lg text-text-primary">{clock(block.start)}</h3>
        {review && (
          <span className="ml-auto">
            <ReviewChip block={block} review={review} />
          </span>
        )}
      </div>
      <p
        className={cn(
          "m-0 rounded-lg px-6 py-4 text-md font-medium leading-md",
          manual ? "bg-bg-warning-subtle text-text-warning" : "bg-bg-brand-subtle text-text-brand",
        )}
      >
        <span className="sr-only">{manual ? "Manual time: " : "Tracked: "}</span>
        {block.memo}
      </p>
      <ul role="list" className="m-0 grid grid-cols-2 gap-6 p-0 [@container(min-width:480px)]:grid-cols-3 [@container(min-width:840px)]:grid-cols-6">
        {block.cells.map((c) => (
          <li key={c.at} className="flex flex-col overflow-hidden rounded-lg border border-solid border-border bg-bg-surface">
            {manual ? (
              <div className="flex aspect-[16/10] items-center justify-center bg-bg-warning-subtle px-4 text-center text-md leading-md text-text-warning">
                Manual Time
              </div>
            ) : (
              <DiaryShot shot={c.shot} />
            )}
            <div className="flex flex-col gap-3 px-6 py-5">
              <span className="text-sm leading-sm text-text-secondary">{clock(c.at)}</span>
              {!manual && (
                <div className="flex items-center gap-4">
                  <ProgressBar value={c.activity} label={`Activity at ${clock(c.at)}`} className="flex-1" />
                  <span className="text-sm font-medium leading-sm tabular-nums text-text-primary">{c.activity}%</span>
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** C24: the day's hours as a table, each with its Evidence. */
function DiaryList({ day, blocks, clock, onEvidence, review }: { day: number; blocks: DiaryHour[]; clock: Clock; onEvidence: (b: DiaryHour) => void; review: Review }) {
  const columns: Column<DiaryHour>[] = [
    {
      key: "time",
      label: "Time",
      cell: (b) => (
        <span className="inline-flex items-center gap-4">
          <SessionCheck block={b} clock={clock} review={review} />
          {`${clock(b.start)} – ${clock(b.start + b.cells.length * TEN_MIN)}`}
        </span>
      ),
      className: "whitespace-nowrap",
    },
    { key: "memo", label: "Description", cell: (b) => b.memo },
    { key: "hours", label: "Hours", cell: (b) => loggedText(blockMinutes(b)), className: "whitespace-nowrap" },
    {
      key: "status",
      label: "Status",
      cell: (b) => (b.kind === "manual" ? <Badge tone="warning">Manual</Badge> : <Badge tone="success">Tracked</Badge>),
    },
    { key: "review", label: "Review", cell: (b) => <ReviewChip block={b} review={review} />, className: "whitespace-nowrap" },
    {
      key: "evidence",
      label: "Action",
      cell: (b) => (
        <Button hierarchy="secondary" size="sm" className="[@media(pointer:coarse)]:min-h-[var(--touch-min)]" onClick={() => onEvidence(b)} aria-label={`Evidence for ${clock(b.start)}`}>
          Evidence
        </Button>
      ),
    },
  ];
  return <DataTable caption={`Time logged on ${diaryDate(day)}`} columns={columns} rows={blocks} rowKey={(b) => String(b.start)} />;
}

"use client";

// The Time Sheet tab (Figma Super Admin V2 › Members frames 15 "Time Sheet more than 2 task" and 16 "Time
// Sheet 2 task"): the day's hours down the side, each with a hairline, and the tasks worked on as blocks
// spanning their time, alternating green and purple with the left edge in their colour. A block: the task,
// Start Time, End Time, Total Hours. The break is the gap between blocks (nothing written in it, as drawn).
// The clock is the real one (PM after noon; the Figma wrote 12:00 AM … 07:00 AM). A block too short for its
// three facts shows them on one line; on a narrow page the facts sit under the task.

import * as React from "react";
import Link from "next/link";
import { type StaffTask, type WorkBook, timeSheetOf } from "@/lib/admin/staff-work";
import { type WorkDay } from "@/lib/admin/work-day";
import { cn } from "@/lib/utils";
import { clockOf, dayWords, hoursOf, taskHref } from "../member/member-parts";

/** Pixels an hour takes. */
const HOUR = 80;
const TONES = ["bg-bg-success-subtle border-[color:var(--color-border-success)]", "bg-bg-brand-subtle border-[color:var(--color-border-brand)]"] as const;

export function TimeSheet({ d, book, taskName }: { d: WorkDay; book: WorkBook; taskName: (t: StaffTask) => string }) {
  const blocks = React.useMemo(() => timeSheetOf(book, d), [book, d]);
  const first = Math.floor(d.clockIn / 60);
  const last = Math.max(first + 1, Math.ceil(d.clockOut / 60));
  const hours = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  const top = (min: number) => ((min - first * 60) / 60) * HOUR;
  // Alternate the colours by task, so two blocks of one task (either side of the break) match.
  const order = new Map<string, number>();
  for (const b of blocks) if (!order.has(b.task)) order.set(b.task, order.size);
  if (!blocks.length) return <p className="m-0 text-md leading-md text-text-secondary">No task time on {dayWords(d.day)}.</p>;
  return (
    <section
      aria-label={`Time sheet for ${dayWords(d.day)}`}
      className="rounded-xl border border-solid border-border bg-bg-surface px-6 py-8 [container-type:inline-size] md:px-8"
    >
      <div className="relative" style={{ height: (last - first) * HOUR + 16 }}>
        {hours.map((h) => (
          <div key={h} aria-hidden className="absolute inset-x-0 flex items-start gap-4" style={{ top: (h - first) * HOUR }}>
            <span className="w-[64px] shrink-0 -translate-y-1/2 text-xs leading-xs tabular-nums text-text-secondary md:w-[80px] md:text-sm md:leading-sm">
              {clockOf(h * 60)}
            </span>
            <span className="mt-0 h-px flex-1 bg-border-subtle" />
          </div>
        ))}
        <ol className="absolute inset-y-0 left-[80px] right-0 m-0 list-none p-0 md:left-[96px]" aria-label="Tasks worked on">
          {blocks.map((b, i) => {
            const t = book.byId.get(b.task);
            const name = t ? taskName(t) : b.task;
            const h = ((b.to - b.from) / 60) * HOUR;
            const tight = h < 72;
            const facts: [string, string][] = [
              ["Start Time", clockOf(b.from)],
              ["End Time", clockOf(b.to)],
              ["Total Hours", hoursOf(b.minutes)],
            ];
            return (
              <li
                key={`${b.task}:${i}`}
                className={cn("absolute inset-x-0 overflow-hidden rounded-r-md border-0 border-l-4 border-solid", TONES[(order.get(b.task) ?? 0) % 2])}
                style={{ top: top(b.from), height: Math.max(h, 18) }}
              >
                <Link
                  href={taskHref(b.task)}
                  aria-label={`${name}: ${clockOf(b.from)} to ${clockOf(b.to)}, ${hoursOf(b.minutes)}. Open the task`}
                  className="flex size-full min-w-0 items-center gap-6 px-6 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus"
                >
                  {tight ? (
                    <span
                      className="truncate text-sm leading-sm text-text-primary"
                      title={`${name} · ${clockOf(b.from)} – ${clockOf(b.to)} · ${hoursOf(b.minutes)}`}
                    >
                      <span className="font-medium">{name}</span> · {clockOf(b.from)} – {clockOf(b.to)} · {hoursOf(b.minutes)}
                    </span>
                  ) : (
                    <span className="flex min-w-0 flex-1 flex-col gap-2 [@container(min-width:640px)]:flex-row [@container(min-width:640px)]:items-center [@container(min-width:640px)]:gap-8">
                      <span className="min-w-0 truncate text-md leading-md text-text-primary [@container(min-width:640px)]:flex-[1.4]" title={name}>
                        {name}
                      </span>
                      <span className="grid grid-cols-3 gap-4 [@container(min-width:640px)]:contents">
                        {facts.map(([k, v]) => (
                          <span key={k} className="flex min-w-0 flex-col [@container(min-width:640px)]:flex-1">
                            <span className="text-xs leading-xs text-text-secondary">{k}</span>
                            <span className="whitespace-nowrap text-sm font-medium leading-sm tabular-nums text-text-primary md:text-md md:leading-md">
                              {v}
                            </span>
                          </span>
                        ))}
                      </span>
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

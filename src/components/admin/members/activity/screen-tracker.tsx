"use client";

// The Screen Tracker (Figma Super Admin V2 › Members frame 14; Live Activity › Details 11611:5914 and its
// card hover 11611:5999), shared by a member's Activity Details and Live Activity Details.
// - The day in 2-hour groups ("10:00 am - 12:00 pm", a ring on the line down the left), each with its
//   30-minute slot cards: the task they were on (from the time sheet), the slot's screenshot, the slot's
//   times, the activity bar and "Active time n Minutes"; when a slot holds several screenshots, how many.
// - Hover (or focus, or always on a touch screen) shows the Figma's eye and trash over the picture: the eye
//   opens it full size (still blurred while Screenshot Blur is on); the trash deletes the slot's
//   screenshots — the card says "Deleted" with Undo, and so does the toast.
// - A slot with no screenshot (Screenshot Tracking off that day, or none at the frequency set) says so.

import * as React from "react";
import { Delete02Icon, ViewIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, IconButton } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { memberSettingsOn, withShot, withoutShot, type TrackingStore } from "@/lib/admin/staff-tracking";
import { taskAtOf, timeSheetOf, type StaffTask, type WorkBook } from "@/lib/admin/staff-work";
import { clockLowerOf, minutesWords, screenOf, type WorkDay } from "@/lib/admin/work-day";
import { shotSlotsOf, shotsWords, trackerGroupsOf, type ShotSlot } from "@/lib/admin/member-activity";
import { type RecordApi } from "../use-members";
import { ActivityBar, ActivityLegend, ShotImage, ShotViewer, TAP, dayWords } from "../member/member-parts";

const slotWords = (from: number, to: number) => `${clockLowerOf(from)} - ${clockLowerOf(to)}`;

export function ScreenTracker({
  d,
  name,
  kind,
  book,
  taskName,
  tracking,
}: {
  d: WorkDay;
  name: string;
  kind: string;
  book: WorkBook;
  /** A task's name as the admin left it (Tasks edits). */
  taskName: (t: StaffTask) => string;
  tracking: RecordApi<TrackingStore>;
}) {
  const toast = usePostToast();
  const store = tracking.store;
  const slots = React.useMemo(() => (store ? shotSlotsOf(store, d) : []), [store, d]);
  const groups = React.useMemo(() => trackerGroupsOf(slots), [slots]);
  const blocks = React.useMemo(() => timeSheetOf(book, d), [book, d]);
  const set = store ? memberSettingsOn(store, d.id, d.day) : null;
  const [open, setOpen] = React.useState<ShotSlot | null>(null);

  if (!store || !set) return null;

  const remove = (x: ShotSlot) => {
    const before = store;
    tracking.update((s) => withoutShot(s, x.key));
    toast(`Screenshot deleted: ${slotWords(x.slot.from, x.slot.to)}.`, () => tracking.restore(before));
  };
  const bringBack = (x: ShotSlot) => {
    const before = store;
    tracking.update((s) => withShot(s, x.key));
    toast(`Screenshot back: ${slotWords(x.slot.from, x.slot.to)}.`, () => tracking.restore(before));
  };
  const taskOf = (x: ShotSlot) => {
    const id = taskAtOf(blocks, Math.max(x.slot.from, d.clockIn));
    const t = id ? book.byId.get(id) : undefined;
    return t ? taskName(t) : "No task";
  };

  return (
    <div className="flex flex-col gap-8 [container-type:inline-size]">
      <ActivityLegend />
      <ol className="m-0 flex list-none flex-col gap-10 p-0" aria-label={`${name}'s screenshots on ${dayWords(d.day)}`}>
        {groups.map((g) => (
          <li key={g.from} className="flex flex-col gap-6">
            <h3 className="m-0 flex items-center gap-4 text-md font-medium leading-md text-text-primary">
              <span
                aria-hidden
                className="inline-flex size-[18px] shrink-0 items-center justify-center rounded-full border-[5px] border-solid border-border-brand bg-bg-surface"
              />
              {slotWords(g.from, g.to)}
            </h3>
            <div className="flex gap-6">
              {/* The group's line runs down from the middle of its dot (the dot's own width, centred). */}
              <span aria-hidden className="flex w-[18px] shrink-0 justify-center">
                <span className="w-0 border-0 border-l-2 border-solid border-border-subtle" />
              </span>
              <ul
                role="list"
                className="m-0 grid min-w-0 flex-1 list-none grid-cols-1 gap-6 p-0 [@container(min-width:520px)]:grid-cols-2 [@container(min-width:720px)]:grid-cols-3 [@container(min-width:920px)]:grid-cols-4"
              >
                {g.slots.map((x) => (
                  <SlotCard
                    key={x.key}
                    x={x}
                    task={taskOf(x)}
                    src={screenOf(kind, d.id, d.day, x.slot.from)}
                    blur={set.blur}
                    shotsOff={!set.screenshots}
                    onView={() => setOpen(x)}
                    onDelete={() => remove(x)}
                    onUndo={() => bringBack(x)}
                  />
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ol>
      {open && (
        <ShotViewer
          open
          onClose={() => setOpen(null)}
          src={screenOf(kind, d.id, d.day, open.slot.from)}
          blur={set.blur}
          title={`${taskOf(open)} · ${slotWords(open.slot.from, open.slot.to)}`}
          line={`${name} · ${dayWords(d.day)} · ${shotsWords(open.shots)} in this slot`}
        />
      )}
    </div>
  );
}

function SlotCard({
  x,
  task,
  src,
  blur,
  shotsOff,
  onView,
  onDelete,
  onUndo,
}: {
  x: ShotSlot;
  task: string;
  src: string;
  blur: boolean;
  shotsOff: boolean;
  onView: () => void;
  onDelete: () => void;
  onUndo: () => void;
}) {
  const when = slotWords(x.slot.from, x.slot.to);
  return (
    <li className="flex min-w-0 flex-col gap-4 rounded-xl border border-solid border-border bg-bg-surface p-6">
      <p className="m-0 truncate text-md font-medium leading-md text-text-primary" title={task}>
        {task}
      </p>
      {x.deleted ? (
        <div className="flex aspect-[16/10] w-full flex-col items-center justify-center gap-3 rounded-md border border-dashed border-border bg-bg-subtle p-4 text-center">
          <span className="text-md font-medium leading-md text-text-secondary">Deleted</span>
          <Button
            type="button"
            hierarchy="secondary"
            size="sm"
            className={TAP}
            onClick={onUndo}
            aria-label={`Undo: bring back the screenshot from ${when}`}
          >
            Undo
          </Button>
        </div>
      ) : x.shots === 0 ? (
        <div className="flex aspect-[16/10] w-full items-center justify-center rounded-md border border-dashed border-border bg-bg-subtle p-4 text-center text-sm leading-sm text-text-secondary">
          {shotsOff ? "Screenshot Tracking was off" : "No screenshot in this slot"}
        </div>
      ) : (
        <div className="group relative">
          <ShotImage src={src} blur={blur} alt={`Screenshot, ${when}`} />
          <div className="absolute inset-0 flex items-center justify-center gap-4 rounded-md opacity-0 transition-opacity duration-fast group-focus-within:opacity-100 group-hover:opacity-100 motion-reduce:transition-none [@media(hover:none)]:opacity-100">
            <span
              aria-hidden
              className="absolute inset-0 rounded-md bg-bg-overlay opacity-[var(--opacity-muted)] [@media(hover:none)]:hidden"
            />
            <IconButton
              type="button"
              hierarchy="secondary"
              size="md"
              aria-label={`View the screenshot from ${when}`}
              onClick={onView}
              icon={<Icon icon={ViewIcon} size={20} />}
              className="relative rounded-full"
            />
            <IconButton
              type="button"
              hierarchy="secondary"
              size="md"
              aria-label={`Delete the screenshot from ${when}`}
              onClick={onDelete}
              icon={<Icon icon={Delete02Icon} size={20} />}
              className="relative rounded-full text-text-error"
            />
          </div>
          {x.shots > 1 && (
            <span className="pointer-events-none absolute left-3 top-3">
              <Badge tone="neutral">{shotsWords(x.shots)}</Badge>
            </span>
          )}
        </div>
      )}
      <p className="m-0 text-md leading-md tabular-nums text-text-primary">{when}</p>
      <ActivityBar value={x.slot.activity} label={`Activity, ${when}`} />
      <p className="m-0 text-md leading-md text-text-secondary">
        Active time <span className="font-medium text-text-success">{minutesWords(x.slot.active)}</span>
      </p>
    </li>
  );
}

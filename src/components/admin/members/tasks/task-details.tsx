"use client";

// Task Details (Figma Super Admin V2 › Members Manage › Tasks 12988:43570, 12988:43052, 12988:43155,
// 12988:43261, 12988:43364), the DS Drawer docked at the right, opened by ?task=<id> on any page that lists
// tasks (Back closes it):
// - "Task" and its status chip (it changes the status, with Undo), the task's name, Description;
// - the details box: Task ID · Category · Project · Priority · Due Date · Creation Date · Start Date ·
//   Total Time Worked · Assignee (and "Assign to me", greyed: the Super Admin tracks no time) · Time
//   tracking (the latest stretch worked on it: "10:00 am - 10:30 am", its activity bar and "Active time n
//   Minutes") · Attachment (tiles; a picture opens full size). The Figma drew two layouts of this box
//   (12988:43155 has Time tracking, Start Date and Assign to me; the others Task ID, Category and Total
//   Time Worked): this one has all of them.
// - Activity: the filter chip All · Comments · Work log · History and Newest first / Oldest first; each
//   entry: who, what (with the change, e.g. In Progress → In Review), when, and its tag; comments as the
//   Figma's bubbles with Like · Reply · when and "View All n replies"; 6 at a time, then "View more";
//   the composer "Write comment" with emoji and Send (a picture in a comment comes later: greyed, with
//   why).
// Activity bar colours: 60 % and up success, 30–59 % warning, under 30 % error (said under the bar).
// Departures: one name per state ("To Do", "Completed"); "View more comment" → "View more"; the composer
// has a Send button (the Figma drew none); history entries say the status they moved from and to.

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowDown01Icon, ArrowRight01Icon, ArrowUpDownIcon, Image01Icon, SentIcon, SmileIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Avatar, Badge, Button, Drawer, IconButton, Menu, Textarea } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { unit } from "@/lib/admin/dashboard-data";
import { dayWords } from "@/lib/admin/payroll-actions";
import { withComment, withLiked, withTaskEdit, type Comment, type WorkStore } from "@/lib/admin/staff-edits";
import { TASK_STATUS_WORD, notesOf, timeSheetOf, workLogOf, type TaskNote, type TaskStatus } from "@/lib/admin/staff-work";
import { clockLowerOf, hoursOf, minutesWords, workDayOf } from "@/lib/admin/work-day";
import { dateOf, type DayKey } from "@/lib/blog/date-range";
import { cn } from "@/lib/utils";
import { StatusChip } from "./task-form";
import { AttachmentTiles, PersonName, PriorityBadge, STORAGE_FULL, TAP, TaskStatusBadge, dayOr, projectHref, stampNow } from "./work-parts";
import { SUPER_ADMIN_ID, before, type TaskView, type WorkView } from "./work-view";

// ── The address ──────────────────────────────────────────────────────────────

export function useTaskInAddress() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const id = search.get("task");
  const [seenWithout, setSeenWithout] = React.useState(!id);
  if (!id && !seenWithout) setSeenWithout(true);
  const openedHere = !!id && seenWithout;
  const hrefWith = React.useCallback(
    (taskId: string | null) => {
      const sp = new URLSearchParams(search.toString());
      if (taskId) sp.set("task", taskId);
      else sp.delete("task");
      const qs = sp.toString();
      return qs ? `${pathname}?${qs}` : pathname;
    },
    [pathname, search],
  );
  return {
    id,
    hrefWith,
    open: (taskId: string) => router.push(hrefWith(taskId), { scroll: false }),
    close: () => (openedHere ? router.back() : router.replace(hrefWith(null), { scroll: false })),
  };
}

// ── Words ────────────────────────────────────────────────────────────────────

const at = (day: DayKey, minute: number) => dateOf(day).getTime() + minute * 60_000;

/** "20 minutes ago", "10 hours ago", "yesterday", "2 days ago", then the day. */
export function agoWords(t: number, now: number): string {
  const min = Math.max(0, Math.floor((now - t) / 60_000));
  if (min < 1) return "just now";
  if (min < 60) return `${min} ${min === 1 ? "minute" : "minutes"} ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} ${h === 1 ? "hour" : "hours"} ago`;
  const d = Math.floor(h / 24);
  if (d === 1) return "yesterday";
  if (d < 30) return `${d} days ago`;
  return dayWords(new Date(t).toISOString().slice(0, 10));
}

const STATUS_BEFORE: Record<TaskStatus, TaskStatus> = { todo: "todo", progress: "todo", review: "progress", done: "review" };

type Kind = "all" | "comment" | "work" | "history";
const KIND_WORD: Record<Kind, string> = { all: "All", comment: "Comments", work: "Work log", history: "History" };
const TAG: Record<Exclude<Kind, "all">, string> = { comment: "Comments", work: "Work log", history: "History" };

type Entry =
  | { key: string; kind: "history"; at: number; by: string; what: string; strong: string; from?: TaskStatus; to?: TaskStatus }
  | { key: string; kind: "work"; at: number; by: string; minutes: number }
  | { key: string; kind: "comment"; at: number; by: string; words: string; base: number; replyTo: string | null };

function entriesOf(view: WorkView, t: TaskView, store: WorkStore | null, now: number): Entry[] {
  // Today's activity only up to this minute (no work logged later than now).
  const nowDate = new Date(now);
  const notes: TaskNote[] = t.sample
    ? notesOf(view.book, t.sample, nowDate.getHours() * 60 + nowDate.getMinutes())
    : [{ kind: "history", at: t.createdOn, minute: 9 * 60, by: SUPER_ADMIN_ID, words: "created this task" }];
  const out: Entry[] = notes.map((n, i) => {
    const when = at(n.at, n.minute);
    if (n.kind === "work") return { key: `w:${i}`, kind: "work", at: when, by: n.by, minutes: n.minutes ?? 0 };
    if (n.kind === "comment") return { key: `s:${t.id}:${i}`, kind: "comment", at: when, by: n.by, words: n.words, base: Math.floor(unit(`likes:${t.id}:${i}`) * 4), replyTo: null };
    const m = /status to (.+)$/.exec(n.words);
    const to = m ? (Object.keys(TASK_STATUS_WORD) as TaskStatus[]).find((s) => TASK_STATUS_WORD[s] === m[1]) : undefined;
    return to
      ? { key: `h:${i}`, kind: "history", at: when, by: n.by, what: "changed the", strong: "Status", from: STATUS_BEFORE[to], to }
      : { key: `h:${i}`, kind: "history", at: when, by: n.by, what: "created the", strong: "Task" };
  });
  for (const c of store?.comments ?? []) if (c.task === t.id) out.push({ key: c.id, kind: "comment", at: c.at, by: c.by, words: c.words, base: c.likes, replyTo: c.replyTo });
  return out;
}

// ── The drawer ───────────────────────────────────────────────────────────────

type Api = { view: WorkView; store: WorkStore | null; update: (f: (s: WorkStore) => WorkStore) => boolean; restore: (s: WorkStore) => boolean };

export function TaskDetailsDrawer({ api, task, now, onClose, covered }: { api: Api; task: TaskView; now: number; onClose: () => void; covered?: boolean }) {
  const { view, store } = api;
  const toast = usePostToast();
  const [kind, setKind] = React.useState<Kind>("all");
  const [newest, setNewest] = React.useState(true);
  const [shown, setShown] = React.useState(6);
  const [openReplies, setOpenReplies] = React.useState<Record<string, boolean>>({});
  const [replying, setReplying] = React.useState<string | null>(null);

  const change = (f: (s: WorkStore) => WorkStore, words: string) => {
    const was = before(store);
    if (!api.update(f)) return toast(STORAGE_FULL);
    toast(words, () => {
      if (!api.restore(was)) toast(STORAGE_FULL);
    });
  };
  const setStatus = (s: TaskStatus) => {
    if (s === task.status) return;
    change((x) => withTaskEdit(x, task.id, { status: s }, view.today), `${task.id} is ${TASK_STATUS_WORD[s]}.`);
  };
  const post = (words: string, replyTo: string | null) => {
    const w = words.trim();
    if (!w) return false;
    const s = before(store);
    const at = stampNow();
    const c: Comment = { id: `c-${s.seq + 1}-${at}`, task: task.id, by: SUPER_ADMIN_ID, words: w, at, replyTo, likes: 0 };
    change((x) => withComment(x, c), replyTo ? "Reply added." : "Comment added.");
    if (replyTo) setOpenReplies((o) => ({ ...o, [replyTo]: true }));
    setReplying(null);
    return true;
  };

  const all = React.useMemo(() => entriesOf(view, task, store, now), [view, task, store, now]);
  const liked = React.useMemo(() => new Set(store?.liked ?? []), [store]);
  const replies = (key: string) => all.filter((e): e is Extract<Entry, { kind: "comment" }> => e.kind === "comment" && e.replyTo === key).sort((a, b) => a.at - b.at);
  const top = all.filter((e) => (kind === "all" || e.kind === kind) && !(e.kind === "comment" && e.replyTo)).sort((a, b) => (newest ? b.at - a.at : a.at - b.at));

  const project = task.project ? view.projectById.get(task.project) : null;
  const tracking = trackingOf(view, task, now);

  return (
    <Drawer open onClose={onClose} covered={covered} title="Task Details" bodyClassName="[container-type:inline-size]">
      <div className="relative flex flex-col gap-10">
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-6">
            <span className="text-md font-medium leading-md text-text-primary">Task</span>
            <StatusChip value={task.status} onChange={setStatus} />
          </div>
          <h3 className="m-0 text-2xl font-medium leading-2xl text-text-primary">{task.name}</h3>
        </div>
        <div className="flex flex-col gap-3">
          <h4 className="m-0 text-md font-medium leading-md text-text-primary">Description</h4>
          <p className="m-0 whitespace-pre-line text-md leading-md text-text-secondary">{task.description || "No description yet."}</p>
        </div>

        <dl className="m-0 flex flex-col gap-6 rounded-xl border border-solid border-border-subtle px-8 py-8">
          <Row k="Task ID" v={task.id} />
          <Row k="Category" v={task.category || "-"} />
          <Row
            k="Project"
            v={
              project ? (
                <Link href={projectHref(project.id)} className="rounded-sm text-text-primary outline-none hover:text-text-brand focus-visible:ring-2 focus-visible:ring-border-focus">
                  {project.name}
                </Link>
              ) : (
                "-"
              )
            }
          />
          <Row k="Priority" v={<PriorityBadge p={task.priority} />} />
          <Row k="Due Date" v={dayOr(task.due)} />
          <Row k="Creation Date" v={dayOr(task.createdOn)} />
          <Row k="Start Date" v={dayOr(task.started)} />
          <Row k="Total Time Worked" v={<Badge tone="brand">{hoursOf(task.worked)}</Badge>} />
          <div className="flex flex-col gap-3">
            <dt className="text-md font-medium leading-md text-text-primary">Assignee</dt>
            <dd className="m-0 flex flex-col gap-3">
              {task.assignees.length ? task.assignees.map((p) => <PersonName key={p} person={view.personOf(p)} sub={view.personOf(p).line} />) : <span className="text-text-secondary">Unassigned</span>}
              <AssignToMe />
            </dd>
          </div>
          <div className="flex flex-col gap-3">
            <dt className="text-md font-medium leading-md text-text-primary">Time tracking</dt>
            <dd className="m-0">
              {tracking ? (
                <span className="flex flex-col gap-3">
                  <span className="text-md leading-md text-text-primary">
                    {dayWords(tracking.day)} · {clockLowerOf(tracking.from)} - {clockLowerOf(tracking.to)}
                  </span>
                  <ActivityBar pct={tracking.pct} />
                  <span className="text-md leading-md text-text-secondary">
                    Active time <span className="font-medium text-text-primary">{minutesWords(tracking.active)}</span>
                  </span>
                </span>
              ) : (
                <span className="text-md leading-md text-text-secondary">Nothing tracked on this task yet.</span>
              )}
            </dd>
          </div>
          {task.attachments.length > 0 && (
            <div className="flex flex-col gap-3">
              <dt className="text-md font-medium leading-md text-text-primary">Attachment</dt>
              <dd className="m-0">
                <AttachmentTiles files={task.attachments} />
              </dd>
            </div>
          )}
        </dl>

        <section aria-label="Activity" className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <h4 className="m-0 text-lg font-medium leading-lg text-text-primary">Activity</h4>
              <Menu
                label="Show activity"
                items={(Object.keys(KIND_WORD) as Kind[]).map((k) => ({ id: k, label: KIND_WORD[k], selected: k === kind, onSelect: () => (setKind(k), setShown(6)) }))}
                trigger={(props) => (
                  <button
                    {...props}
                    type="button"
                    aria-label={`Show activity: ${KIND_WORD[kind]}`}
                    className={cn("inline-flex min-h-[32px] items-center gap-2 rounded-lg bg-bg-subtle px-4 text-sm font-medium leading-sm text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus", TAP)}
                  >
                    {KIND_WORD[kind]}
                    <Icon icon={ArrowDown01Icon} size={14} />
                  </button>
                )}
              />
            </div>
            <Button type="button" hierarchy="ghost" size="sm" className={TAP} iconTrailing={<Icon icon={ArrowUpDownIcon} size={14} />} onClick={() => setNewest((n) => !n)} aria-label={newest ? "Newest first: show oldest first" : "Oldest first: show newest first"}>
              {newest ? "Newest first" : "Oldest first"}
            </Button>
          </div>
          {top.length === 0 ? (
            <p className="m-0 text-md leading-md text-text-secondary">{kind === "comment" ? "No comments yet. Write the first one below." : `No ${KIND_WORD[kind].toLowerCase()} on this task yet.`}</p>
          ) : (
            <ol className="m-0 flex list-none flex-col gap-8 p-0">
              {top.slice(0, shown).map((e) => (
                <li key={e.key}>
                  <EntryRow
                    e={e}
                    view={view}
                    now={now}
                    tag={kind === "all"}
                    liked={liked.has(e.key)}
                    onLike={() => api.update((s) => withLiked(s, e.key, !liked.has(e.key))) || toast(STORAGE_FULL)}
                    replies={e.kind === "comment" ? replies(e.key) : []}
                    repliesOpen={!!openReplies[e.key]}
                    onToggleReplies={() => setOpenReplies((o) => ({ ...o, [e.key]: !o[e.key] }))}
                    replying={replying === e.key}
                    onReply={() => setReplying((r) => (r === e.key ? null : e.key))}
                    onPost={(w) => post(w, e.key)}
                    likedSet={liked}
                    onLikeReply={(k) => api.update((s) => withLiked(s, k, !liked.has(k))) || toast(STORAGE_FULL)}
                  />
                </li>
              ))}
            </ol>
          )}
          {top.length > shown && (
            <Button type="button" hierarchy="ghost" size="sm" className={cn("self-start", TAP)} onClick={() => setShown((n) => n + 6)}>
              View more
            </Button>
          )}
          <Composer onPost={(w) => post(w, null)} />
        </section>
      </div>
    </Drawer>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-2 [@container(min-width:400px)]:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] [@container(min-width:400px)]:items-center">
      <dt className="text-md font-medium leading-md text-text-primary">{k}</dt>
      <dd className="m-0 min-w-0 text-md leading-md text-text-secondary">{v}</dd>
    </div>
  );
}

function AssignToMe() {
  const [tip, setTip] = React.useState(false);
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        aria-disabled
        aria-describedby={tip ? "assign-me-why" : undefined}
        onMouseEnter={() => setTip(true)}
        onMouseLeave={() => setTip(false)}
        onFocus={() => setTip(true)}
        onBlur={() => setTip(false)}
        className="cursor-not-allowed rounded-sm text-md font-medium leading-md text-text-disabled outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
      >
        Assign to me
      </button>
      {tip && (
        <span id="assign-me-why" role="tooltip" className="pointer-events-none absolute left-0 top-full z-popover mt-1 w-max max-w-[260px] rounded-lg bg-bg-inverse px-6 py-4 text-sm font-medium leading-sm text-text-inverse shadow-tooltip">
          The Super Admin tracks no time on tasks, so a task goes to a member.
        </span>
      )}
    </span>
  );
}

/** An activity bar: 60 % and up success, 30–59 % warning, under 30 % error. */
export function ActivityBar({ pct }: { pct: number }) {
  const fill = pct >= 60 ? "bg-[var(--color-icon-success)]" : pct >= 30 ? "bg-[var(--color-icon-warning)]" : "bg-[var(--color-icon-error)]";
  return (
    <span className="flex items-center gap-4" title="Activity: 60 % and up is good, 30–59 % fair, under 30 % low">
      <span role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Activity" className="h-[8px] flex-1 overflow-hidden rounded-sm bg-bg-subtle">
        <span className={cn("block h-full rounded-sm", fill)} style={{ width: `${pct}%` }} />
      </span>
      <span className="text-sm font-medium leading-sm text-text-primary tabular-nums">{pct}%</span>
    </span>
  );
}

/** The latest stretch of tracked time on a task: its day, clock times, activity and active minutes (today's
 *  only up to now). */
function trackingOf(view: WorkView, t: TaskView, now: number) {
  if (!t.sample) return null;
  const nowDate = new Date(now);
  const nowMin = nowDate.getHours() * 60 + nowDate.getMinutes();
  const log = workLogOf(view.book, t.sample);
  for (let i = log.length - 1; i >= 0; i--) {
    const day = log[i].day;
    const wd = workDayOf(t.sample.owner, day, view.book.world);
    if (!wd || !wd.worked) continue;
    const upTo = day === view.today ? nowMin : 24 * 60;
    const blocks = timeSheetOf(view.book, wd).filter((x) => x.task === t.id && x.from < upTo);
    const b = blocks[blocks.length - 1];
    if (!b) continue;
    const to = Math.min(b.to, upTo);
    const minutes = Math.max(0, Math.round((b.minutes * (to - b.from)) / Math.max(1, b.to - b.from)));
    const active = Math.round((minutes * wd.active) / wd.worked);
    return { day, from: b.from, to, active, pct: minutes ? Math.round((active / minutes) * 100) : 0 };
  }
  return null;
}

// ── Entries ──────────────────────────────────────────────────────────────────

function EntryRow({
  e,
  view,
  now,
  tag,
  liked,
  onLike,
  replies,
  repliesOpen,
  onToggleReplies,
  replying,
  onReply,
  onPost,
  likedSet,
  onLikeReply,
}: {
  e: Entry;
  view: WorkView;
  now: number;
  tag: boolean;
  liked: boolean;
  onLike: () => void;
  replies: Extract<Entry, { kind: "comment" }>[];
  repliesOpen: boolean;
  onToggleReplies: () => void;
  replying: boolean;
  onReply: () => void;
  onPost: (w: string) => boolean;
  likedSet: Set<string>;
  onLikeReply: (key: string) => void;
}) {
  const who = view.personOf(e.by);
  const head = (what: React.ReactNode) => (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-md leading-md">
      <span className="font-semibold text-text-primary">{who.name}</span>
      {what}
      <span className="text-sm leading-sm text-text-tertiary">{agoWords(e.at, now)}</span>
      {tag && <Badge tone="neutral">{TAG[e.kind]}</Badge>}
    </span>
  );
  if (e.kind === "comment")
    return (
      <div className="flex gap-4">
        <Avatar initials={who.initials} size="sm" />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-col gap-2 rounded-xl bg-bg-subtle px-6 py-5">
            <span className="flex flex-wrap items-center gap-3">
              <span className="text-md font-semibold leading-md text-text-primary">{who.name}</span>
              {tag && <Badge tone="neutral">Comments</Badge>}
            </span>
            <p className="m-0 whitespace-pre-line text-md leading-md text-text-secondary">{e.words}</p>
          </div>
          <CommentFoot liked={liked} count={e.base + (liked ? 1 : 0)} onLike={onLike} onReply={onReply} when={agoWords(e.at, now)} />
          {replies.length > 0 && (
            <button type="button" aria-expanded={repliesOpen} onClick={onToggleReplies} className="self-start rounded-sm text-sm font-semibold leading-sm text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus">
              {repliesOpen ? "Hide replies" : `View All ${replies.length} ${replies.length === 1 ? "reply" : "replies"}`}
            </button>
          )}
          {repliesOpen && (
            <ol className="m-0 flex list-none flex-col gap-4 p-0 pl-6">
              {replies.map((r) => {
                const rw = view.personOf(r.by);
                const on = likedSet.has(r.key);
                return (
                  <li key={r.key} className="flex gap-4">
                    <Avatar initials={rw.initials} size="xs" />
                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                      <div className="rounded-xl bg-bg-subtle px-6 py-4">
                        <span className="text-sm font-semibold leading-sm text-text-primary">{rw.name}</span>
                        <p className="m-0 whitespace-pre-line text-md leading-md text-text-secondary">{r.words}</p>
                      </div>
                      <CommentFoot liked={on} count={r.base + (on ? 1 : 0)} onLike={() => onLikeReply(r.key)} when={agoWords(r.at, now)} />
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
          {replying && <Composer reply onPost={onPost} />}
        </div>
      </div>
    );
  return (
    <div className="flex gap-4">
      <Avatar initials={who.initials} size="sm" />
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        {e.kind === "work"
          ? head(
              <span className="text-text-secondary">
                logged <span className="font-semibold text-text-primary">{hoursOf(e.minutes)}</span>
              </span>,
            )
          : head(
              <span className="text-text-secondary">
                {e.what} <span className="font-semibold text-text-primary">{e.strong}</span>
              </span>,
            )}
        {e.kind === "history" && e.from && e.to && (
          <span className="flex flex-wrap items-center gap-3">
            <TaskStatusBadge s={e.from} />
            <Icon icon={ArrowRight01Icon} size={14} />
            <TaskStatusBadge s={e.to} />
          </span>
        )}
      </div>
    </div>
  );
}

function CommentFoot({ liked, count, onLike, onReply, when }: { liked: boolean; count: number; onLike: () => void; onReply?: () => void; when: string }) {
  return (
    <span className="flex flex-wrap items-center gap-6 text-sm leading-sm">
      <button
        type="button"
        aria-pressed={liked}
        onClick={onLike}
        className={cn("rounded-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-border-focus", liked ? "text-text-brand" : "text-text-secondary hover:text-text-primary", TAP)}
      >
        Like{count > 0 ? ` · ${count}` : ""}
      </button>
      {onReply && (
        <button type="button" onClick={onReply} className={cn("rounded-sm font-semibold text-text-secondary outline-none hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus", TAP)}>
          Reply
        </button>
      )}
      <span className="text-text-tertiary">{when}</span>
    </span>
  );
}

const EMOJI = ["👍", "🎉", "✅", "👀", "🙏", "🔥"];

function Composer({ onPost, reply = false }: { onPost: (w: string) => boolean; reply?: boolean }) {
  const [w, setW] = React.useState("");
  const id = React.useId();
  const send = () => {
    if (onPost(w)) setW("");
  };
  return (
    <div className="flex items-start gap-4">
      <Avatar initials="SA" size={reply ? "xs" : "sm"} label="Super Admin" />
      <div className="flex min-w-0 flex-1 flex-col gap-3 rounded-xl border border-solid border-border bg-bg-surface px-4 py-3">
        <Textarea
          id={id}
          value={w}
          onValueChange={setW}
          placeholder={reply ? "Write a reply" : "Write comment"}
          aria-label={reply ? "Write a reply" : "Write comment"}
          rows={2}
          maxLength={1000}
          className="border-0"
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              send();
            }
          }}
        />
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-2">
            <Menu
              label="Add an emoji"
              items={EMOJI.map((em) => ({ id: em, label: em, onSelect: () => setW((x) => `${x}${em}`) }))}
              trigger={(props) => <IconButton {...props} type="button" hierarchy="ghost" size="sm" aria-label="Add an emoji" icon={<Icon icon={SmileIcon} size={16} />} />}
            />
            <IconButton type="button" hierarchy="ghost" size="sm" aria-label="Add a picture (comes later: comments are words only for now)" aria-disabled title="Comments are words only for now." className="cursor-not-allowed opacity-[var(--opacity-disabled)]" icon={<Icon icon={Image01Icon} size={16} />} />
          </span>
          <Button type="button" hierarchy="secondary" size="sm" className={TAP} disabled={!w.trim()} iconLeading={<Icon icon={SentIcon} size={14} />} onClick={send}>
            Send
          </Button>
        </div>
      </div>
    </div>
  );
}

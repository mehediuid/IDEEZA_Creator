"use client";

// Members Manage: the parts a member's activity pages share (Profile Details, Activity Calendar View,
// Activity Details, Live Activity, Apps & URL), so they read as one set:
// - useMemberData: today, the minute now, the staff, the new members and this browser's records, and
//   `memberOf(id)` — a staff member (EMP-…) or a new member (NEW-…) as these pages show them.
// - MemberAvatar: the DS Avatar with initials (the staff have no photos) and the Figma's presence dot,
//   green while they're working now (clocked in, not on a break), said in words for screen readers.
// - ActivityBar + ActivityLegend: the Figma's green / yellow / red bars, with the thresholds it never
//   states (60% and up, 30–59%, under 30%) in a legend.
// - ShotImage + ShotViewer: a screenshot (IDEEZA's own screens) in a 16:10 frame. With Screenshot Blur on
//   (the default) it's drawn into a tiny canvas and stretched, so it's blurred without a CSS filter; the
//   eye opens it large, still blurred, with where to turn blur off.
// - AppsAndUrls: the Figma's Apps and URLs grids (minutes and share of the day, adding up).
// - SummaryStrip: the strip on every activity tab (Date, Clock In, Clock Out, Total, Active, Neutral,
//   Idle Time).
// - DayStepper: ‹ day ›, the day button opening a one-day calendar (the panel's calendar look).
// Days in the panel's day form ("8-Sep-2099"), clock times "09:56 AM", durations "10h 26m".

import * as React from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  AppStoreIcon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  BubbleChatIcon,
  Calendar03Icon,
  CircuitBoardIcon,
  ComputerTerminal01Icon,
  CpuIcon,
  CubeIcon,
  Doc01Icon,
  GlobeIcon,
  Image01Icon,
  Layers01Icon,
  Mail01Icon,
  PaintBoardIcon,
  Pdf01Icon,
  SourceCodeIcon,
  Xls01Icon,
  ApiIcon,
  Analytics01Icon,
} from "@hugeicons/core-free-icons";
import { Icon, type IconValue } from "@/components/dashboard/icon";
import { Avatar, IconButton, ModalFrame, ProgressBar, Skeleton } from "@/components/ideeza";
import { PANEL, useAnchoredPanel } from "@/components/blog/list/popover";
import {
  addDays,
  addMonths,
  dayLabel,
  isDayKey,
  monthGrid,
  monthOf,
  sameMonth,
  shiftMonth,
  weekEnd,
  weekStart,
  WEEKDAYS,
  type DayKey,
  type Month,
} from "@/lib/blog/date-range";
import { dayWords } from "@/lib/admin/payroll-actions";
import { ROLE_TYPE_WORD, workAreaOf, type RoleType } from "@/lib/admin/staff";
import { LIST_STATUS_WORD, craftsOfDepartments, nameOf, type Candidate, type CandidateView, type ListStatus, type PaidType, type PayoutMethod } from "@/lib/admin/staff-members";
import { EMPTY_TRACKING, isTrackedOn, type TrackingStore } from "@/lib/admin/staff-tracking";
import { clockOf, hoursOf, isWorkingAt, nowMinutes, workDayOf, workKindOf, type AppUse, type SiteUse, type WorkDay } from "@/lib/admin/work-day";
import { ACTIVITY_LEGEND, activityToneOf, type ActivityTone } from "@/lib/admin/member-activity";
import { cn } from "@/lib/utils";
import { adminHref } from "../../nav";
import { initialsOf } from "../../finance/payroll/payroll-parts";
import { staffStatusOf, useCandidates, useMembersStore, useNow, useStaff, useToday, useTrackingStore } from "../use-members";

export const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
export { dayWords, clockOf, hoursOf };

// ── Where things are ─────────────────────────────────────────────────────────

export const MEMBERS_LIST_HREF = adminHref("members/members");
export const profileHref = (id: string) => adminHref(`members/members/${encodeURIComponent(id)}`);
export const calendarHref = (id: string, day?: DayKey) => `${profileHref(id)}/calendar${day ? `?day=${day}` : ""}`;
export type ActivityTab = "screen" | "time" | "apps" | "tasks" | "activity";
export const ACTIVITY_TABS: readonly ActivityTab[] = ["screen", "time", "apps", "tasks", "activity"];
export const ACTIVITY_TAB_WORD: Record<ActivityTab, string> = {
  screen: "Screen Tracker",
  time: "Time Sheet",
  apps: "App & URL",
  tasks: "Task List",
  activity: "Activity",
};
export const activityHref = (id: string, tab: ActivityTab = "screen", day?: DayKey) => `${profileHref(id)}/activity?tab=${tab}${day ? `&day=${day}` : ""}`;
export const verificationHref = (id: string) => `${profileHref(id)}/verification`;
export const LIVE_HREF = adminHref("members/live");
export const liveDetailsHref = (id: string, day?: DayKey) => `${LIVE_HREF}/${encodeURIComponent(id)}${day ? `?day=${day}` : ""}`;
export const APPS_HREF = adminHref("members/apps");
export const memberAppsHref = (id: string, day?: DayKey) => `${APPS_HREF}/${encodeURIComponent(id)}${day ? `?day=${day}` : ""}`;
export const taskHref = (id: string) => `${adminHref("members/tasks")}?task=${encodeURIComponent(id)}`;
export const ACTIVITY_SETTING_HREF = adminHref("members/settings/activity");

// ── A member as these pages show them ────────────────────────────────────────

export type MemberView = {
  kind: "staff" | "new";
  id: string;
  name: string;
  email: string;
  roleType: RoleType;
  designation: string;
  /** Where they work: a technician's crafts ("PCB, 3D Module"), else their department. */
  area: string;
  office: string | null;
  joined: DayKey;
  left: DayKey | null;
  status: ListStatus;
  paidType: PaidType;
  team: string | null;
  /** A new member, and where they stand. */
  candidate: Candidate | null;
  view: CandidateView | null;
  /** A staff member who became Active here: the new member's id (their papers). */
  hiredFrom: string | null;
  /** How they are paid (what they chose while onboarding; the staff's, Direct Bank). */
  payout: PayoutMethod;
  /** What they mostly work on (their screens and apps). */
  workKind: string;
};

export function useMemberData() {
  const today = useToday();
  const now = useNow();
  const staff = useStaff(today);
  const candidates = useCandidates(today, now);
  const members = useMembersStore();
  const trackingApi = useTrackingStore();
  const tracking: TrackingStore = trackingApi.store ?? EMPTY_TRACKING;
  const nowMin = now === null ? 0 : nowMinutes(now);
  const ready = !!today && now !== null && !!staff && !!candidates && members.store !== null && trackingApi.store !== null;

  const memberOf = React.useCallback(
    (id: string): MemberView | null => {
      if (!today || !staff || !candidates) return null;
      const s = members.store;
      const m = staff.byId.get(id);
      if (m) {
        const edit = s?.edits[id];
        const hiredFrom = Object.entries(s?.hired ?? {}).find(([, emp]) => emp === id)?.[0] ?? null;
        const crafts = edit?.crafts ?? m.crafts;
        return {
          kind: "staff",
          id,
          name: edit?.name ?? m.name,
          email: edit?.email ?? m.email,
          roleType: m.roleType,
          designation: m.designation,
          area: workAreaOf({ crafts, department: m.department }),
          office: m.office,
          joined: m.joined,
          left: m.left,
          status: staffStatusOf(s, m, today),
          paidType: edit?.paidType ?? "Monthly",
          team: m.team,
          candidate: null,
          view: null,
          hiredFrom,
          payout: edit?.payout ?? "bank",
          workKind: workKindOf({ crafts, department: m.department }),
        };
      }
      const c = candidates.list.find((x) => x.id === id && !(s?.candidateDeleted ?? []).includes(x.id));
      if (!c) return null;
      const view = candidates.viewOf(c);
      return {
        kind: "new",
        id,
        name: nameOf(c),
        email: c.email,
        roleType: c.roleType,
        designation: c.designation,
        area: c.departments.join(", "),
        office: null,
        joined: c.joining,
        left: null,
        status: view.stage === "active" ? "active" : view.stage,
        paidType: c.paidType,
        team: null,
        candidate: c,
        view,
        hiredFrom: null,
        payout: c.payout.method,
        workKind: workKindOf({ crafts: craftsOfDepartments(c.departments), department: c.departments[0] ?? "" }),
      };
    },
    [today, staff, candidates, members.store],
  );

  /** Working now: clocked in today, not on a break, tracked. */
  const isWorkingNow = React.useCallback(
    (id: string) => {
      if (!today || now === null) return false;
      if (!isTrackedOn(tracking, id, today)) return false;
      const w = workDayOf(id, today, staff?.world);
      return !!w && isWorkingAt(w, nowMin);
    },
    [today, now, nowMin, tracking, staff],
  );

  return { ready, today, now, nowMin, staff, candidates, members, tracking, trackingApi, memberOf, isWorkingNow };
}

/** A member's line under their name: their role type ("Technician"). */
export const roleWordOf = (m: Pick<MemberView, "roleType">) => ROLE_TYPE_WORD[m.roleType];
export const statusWordOf = (s: ListStatus) => LIST_STATUS_WORD[s];

// ── People ───────────────────────────────────────────────────────────────────

const DOT_SIZE: Record<"xs" | "sm" | "md" | "xl", string> = { xs: "size-[8px]", sm: "size-[10px]", md: "size-[12px]", xl: "size-[16px]" };

/** The DS Avatar with initials and the Figma's presence dot: green while working now, red otherwise
 *  (said for screen readers too). */
export function MemberAvatar({ name, working, size = "sm", dot = true }: { name: string; working: boolean; size?: "xs" | "sm" | "md" | "xl"; dot?: boolean }) {
  return (
    <span className="relative inline-flex shrink-0">
      <Avatar initials={initialsOf(name)} size={size} />
      {dot && (
        <>
          <span
            aria-hidden
            className={cn(
              "absolute bottom-0 right-0 rounded-full border-2 border-solid border-bg-surface",
              DOT_SIZE[size],
              working ? "bg-[var(--color-icon-success)]" : "bg-[var(--color-icon-error)]",
            )}
          />
          <span className="sr-only">{working ? "Working now" : "Not working now"}</span>
        </>
      )}
    </span>
  );
}

/** Avatar, name, and the line under it (the role type), for a table or a strip. */
export function MemberCell({ name, sub, working, size = "sm" }: { name: string; sub?: React.ReactNode; working: boolean; size?: "xs" | "sm" | "md" }) {
  return (
    <span className="flex min-w-0 items-center gap-4">
      <MemberAvatar name={name} working={working} size={size} />
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-md leading-md text-text-primary">{name}</span>
        {sub && <span className="truncate text-sm leading-sm text-text-secondary">{sub}</span>}
      </span>
    </span>
  );
}

// ── Activity bars ────────────────────────────────────────────────────────────

const FILL: Record<ActivityTone, string> = { success: "bg-bg-success", warning: "bg-bg-warning", error: "bg-bg-error" };
const TRACK: Record<ActivityTone, string> = { success: "bg-bg-success-subtle", warning: "bg-bg-warning-subtle", error: "bg-bg-error-subtle" };

/** The Figma's bar and percent: green from 60%, yellow 30–59%, red under 30%. */
export function ActivityBar({ value, label, className }: { value: number; label: string; className?: string }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  const tone = activityToneOf(v);
  return (
    <span className={cn("flex min-w-0 items-center gap-4", className)}>
      <span
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={v}
        className={cn("h-[4px] min-w-[48px] flex-1 overflow-hidden rounded-full", TRACK[tone])}
      >
        <span className={cn("block h-full rounded-full", FILL[tone])} style={{ width: `${v}%` }} />
      </span>
      <span className="w-[40px] shrink-0 text-right text-sm leading-sm tabular-nums text-text-secondary">{v}%</span>
    </span>
  );
}

/** What the bar colours mean (the Figma has no legend). */
export function ActivityLegend({ className }: { className?: string }) {
  const items: [ActivityTone, string][] = [
    ["success", "60% or more"],
    ["warning", "30–59%"],
    ["error", "Under 30%"],
  ];
  return (
    <p className={cn("m-0 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm leading-sm text-text-secondary", className)}>
      <span className="sr-only">{ACTIVITY_LEGEND}</span>
      <span aria-hidden>Activity</span>
      {items.map(([tone, words]) => (
        <span key={tone} aria-hidden className="inline-flex items-center gap-2">
          <span className={cn("inline-block h-[4px] w-[16px] rounded-full", FILL[tone])} />
          {words}
        </span>
      ))}
    </p>
  );
}

// ── Screenshots ──────────────────────────────────────────────────────────────

/** A screenshot in its 16:10 frame. Blurred: drawn into a 24 × 15 canvas and stretched (the browser's
 *  smooth upscaling blurs it). */
export function ShotImage({ src, blur, alt, className }: { src: string; blur: boolean; alt: string; className?: string }) {
  const ref = React.useRef<HTMLCanvasElement>(null);
  React.useEffect(() => {
    if (!blur) return;
    const img = new window.Image();
    let live = true;
    img.onload = () => {
      const c = ref.current;
      const ctx = c?.getContext("2d");
      if (!live || !c || !ctx) return;
      ctx.drawImage(img, 0, 0, c.width, c.height);
    };
    img.src = src;
    return () => {
      live = false;
    };
  }, [src, blur]);
  return (
    <span className={cn("relative block aspect-[16/10] w-full overflow-hidden rounded-md border border-solid border-border-subtle bg-bg-subtle", className)}>
      {blur ? (
        <canvas ref={ref} width={24} height={15} role="img" aria-label={`${alt} (blurred)`} className="block size-full" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} className="block size-full object-cover object-top" />
      )}
    </span>
  );
}

/** A screenshot full size (the eye). */
export function ShotViewer({
  open,
  onClose,
  src,
  blur,
  title,
  line,
}: {
  open: boolean;
  onClose: () => void;
  src: string;
  blur: boolean;
  title: string;
  line: string;
}) {
  return (
    <ModalFrame open={open} onClose={onClose} title={title} description={line} size="xl" sheet>
      <div className="flex flex-col gap-6">
        <ShotImage src={src} blur={blur} alt={title} />
        {blur && (
          <p className="m-0 text-sm leading-sm text-text-secondary">
            Blurred for privacy ·{" "}
            <Link
              href={ACTIVITY_SETTING_HREF}
              className="rounded-sm font-medium text-text-brand outline-none hover:underline focus-visible:ring-2 focus-visible:ring-border-focus"
            >
              Settings › Activity Setting
            </Link>
          </p>
        )}
      </div>
    </ModalFrame>
  );
}

// ── Apps and URLs ────────────────────────────────────────────────────────────

const APP_ICON: Record<string, IconValue> = {
  pcb: CircuitBoardIcon,
  schematic: CpuIcon,
  browser: GlobeIcon,
  chat: BubbleChatIcon,
  mail: Mail01Icon,
  pdf: Pdf01Icon,
  calendar: Calendar03Icon,
  code: SourceCodeIcon,
  terminal: ComputerTerminal01Icon,
  serial: ComputerTerminal01Icon,
  cube: CubeIcon,
  slicer: Layers01Icon,
  design: PaintBoardIcon,
  ideeza: AppStoreIcon,
  image: Image01Icon,
  api: ApiIcon,
  simulator: Analytics01Icon,
  sheet: Xls01Icon,
  doc: Doc01Icon,
};

const GRID = "grid grid-cols-1 gap-6 [@container(min-width:480px)]:grid-cols-2 [@container(min-width:960px)]:grid-cols-4";

function UseCard({ icon, name, minutes, share }: { icon: IconValue; name: string; minutes: number; share: number }) {
  return (
    <li className="flex min-w-0 items-center gap-5 rounded-lg border border-solid border-border-subtle bg-bg-surface px-6 py-5">
      <span aria-hidden className="inline-flex size-[32px] shrink-0 items-center justify-center rounded-md bg-bg-subtle text-[color:var(--color-icon-default)]">
        <Icon icon={icon} size={20} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate text-md font-medium leading-md text-text-primary" title={name}>
          {name}
        </span>
        <span className="flex min-w-0 items-center gap-4">
          <span className="w-[64px] shrink-0 text-sm leading-sm tabular-nums text-text-secondary">{hoursOf(minutes)}</span>
          <ProgressBar value={share} label={`${name}: ${share}% of the day`} className="min-w-0 flex-1" />
          <span className="w-[36px] shrink-0 text-right text-sm leading-sm tabular-nums text-text-secondary">{share}%</span>
        </span>
      </span>
    </li>
  );
}

/** The Figma's Apps and URLs grids. `off` says which the tracker didn't record that day. */
export function AppsAndUrls({ apps, sites, appsOff, urlsOff }: { apps: AppUse[]; sites: SiteUse[]; appsOff?: boolean; urlsOff?: boolean }) {
  return (
    <div className="flex flex-col gap-8 [container-type:inline-size]">
      <section className="flex flex-col gap-5" aria-label="Apps">
        <h3 className="m-0 text-md font-semibold leading-md text-text-primary">Apps</h3>
        {appsOff ? (
          <p className="m-0 text-md leading-md text-text-secondary">App tracking was off on this day.</p>
        ) : apps.length ? (
          <ul role="list" className={cn("m-0 p-0", GRID)}>
            {apps.map((a) => (
              <UseCard key={a.name} icon={APP_ICON[a.icon] ?? AppStoreIcon} name={a.name} minutes={a.minutes} share={a.share} />
            ))}
          </ul>
        ) : (
          <p className="m-0 text-md leading-md text-text-secondary">No apps on this day.</p>
        )}
      </section>
      <section className="flex flex-col gap-5" aria-label="URLs">
        <h3 className="m-0 text-md font-semibold leading-md text-text-primary">URLs</h3>
        {urlsOff ? (
          <p className="m-0 text-md leading-md text-text-secondary">URL tracking was off on this day.</p>
        ) : sites.length ? (
          <ul role="list" className={cn("m-0 p-0", GRID)}>
            {sites.map((s) => (
              <UseCard key={s.url} icon={GlobeIcon} name={s.url} minutes={s.minutes} share={s.share} />
            ))}
          </ul>
        ) : (
          <p className="m-0 text-md leading-md text-text-secondary">No sites on this day.</p>
        )}
      </section>
    </div>
  );
}

// ── The summary strip ────────────────────────────────────────────────────────

/** The strip on every activity tab: the member, then Date · Clock In · Clock Out · Total Time · Active
 *  Time · Neutral Time · Idle Time. A day with nothing tracked says why under the date. */
export function SummaryStrip({
  name,
  working,
  day,
  d,
  still,
  checkWords = ["Clock In", "Clock Out"],
}: {
  name: string;
  working: boolean;
  day: DayKey;
  d: WorkDay | null;
  /** Today and still clocked in: Clock Out reads "Working now". */
  still?: boolean;
  checkWords?: [string, string];
}) {
  const dash = <span className="text-text-tertiary">—</span>;
  const items: [string, React.ReactNode][] = [
    ["Date", dayWords(day)],
    [checkWords[0], d ? clockOf(d.clockIn) : dash],
    [checkWords[1], d ? (still ? "Working now" : clockOf(d.clockOut)) : dash],
    ["Total Time", d ? hoursOf(d.worked) : dash],
    ["Active Time", d ? hoursOf(d.active) : dash],
    ["Neutral Time", d ? hoursOf(d.neutral) : dash],
    ["Idle Time", d ? hoursOf(d.idle) : dash],
  ];
  return (
    <div className="[container-type:inline-size]">
      <div className="grid grid-cols-2 gap-x-8 gap-y-6 rounded-xl border border-solid border-border bg-bg-surface px-8 py-6 [@container(min-width:560px)]:grid-cols-4 [@container(min-width:1040px)]:flex [@container(min-width:1040px)]:items-center [@container(min-width:1040px)]:gap-0">
        <div className="col-span-2 flex min-w-0 items-center [@container(min-width:560px)]:col-span-4 [@container(min-width:1040px)]:flex-[1.4] [@container(min-width:1040px)]:pr-8">
          <MemberCell name={name} working={working} />
        </div>
        <dl className="contents">
          {items.map(([label, value]) => (
            <div
              key={label}
              className="flex min-w-0 flex-col gap-1 [@container(min-width:1040px)]:flex-1 [@container(min-width:1040px)]:items-center [@container(min-width:1040px)]:border-0 [@container(min-width:1040px)]:border-l [@container(min-width:1040px)]:border-solid [@container(min-width:1040px)]:border-border-subtle [@container(min-width:1040px)]:px-4"
            >
              <dt className="text-sm leading-sm text-text-tertiary">{label}</dt>
              <dd className="m-0 whitespace-nowrap text-md leading-md tabular-nums text-text-primary">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

// ── The day: ‹ day › and its calendar ────────────────────────────────────────

/** The day the address names (?day=), else today; never after today. */
export function useDayInAddress(today: DayKey | null): [DayKey | null, (d: DayKey) => void] {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const asked = search.get("day");
  const day = today ? (isDayKey(asked) && asked <= today ? asked : today) : null;
  const setDay = React.useCallback(
    (d: DayKey) => {
      const sp = new URLSearchParams(search.toString());
      if (today && d === today) sp.delete("day");
      else sp.set("day", d);
      const qs = sp.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [router, pathname, search, today],
  );
  return [day, setDay];
}

const DAY_BUTTON =
  "inline-flex h-[40px] min-w-0 items-center gap-3 rounded-lg border border-solid border-border bg-bg-surface px-5 text-md font-regular leading-md text-text-primary outline-none transition-colors duration-fast hover:border-border-strong focus-visible:ring-2 focus-visible:ring-border-focus [@media(pointer:coarse)]:h-[var(--touch-min)]";

/** ‹ day › (the Figma's "‹ 13/03/2025 ›"): the day button opens a one-day calendar. `arrows` false for the
 *  pages that draw the button alone. */
export function DayStepper({
  day,
  onDay,
  min,
  max,
  label,
  arrows = true,
}: {
  day: DayKey;
  onDay: (d: DayKey) => void;
  min: DayKey;
  max: DayKey;
  label: string;
  arrows?: boolean;
}) {
  const anchorRef = React.useRef<HTMLSpanElement>(null);
  const [open, setOpen] = React.useState(false);
  const prev = addDays(day, -1);
  const next = addDays(day, 1);
  const prevHeld = prev < min ? "There's nothing before this day." : null;
  const nextHeld = next > max ? "This is the latest day." : null;
  return (
    <div className="flex items-center gap-3">
      {arrows && (
        <IconButton
          type="button"
          hierarchy="secondary"
          size="md"
          aria-label={prevHeld ? `Previous day: ${prevHeld}` : `Previous day, ${dayWords(prev)}`}
          aria-disabled={prevHeld ? true : undefined}
          title={prevHeld ?? undefined}
          onClick={() => !prevHeld && onDay(prev)}
          icon={<Icon icon={ArrowLeft01Icon} size={16} />}
          className={cn(TAP, prevHeld && "cursor-not-allowed opacity-[var(--opacity-disabled)]")}
        />
      )}
      <span ref={anchorRef} className="inline-flex min-w-0">
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={`${label}: ${dayLabel(day)}, pick another day`}
          onClick={() => setOpen((o) => !o)}
          className={DAY_BUTTON}
        >
          <Icon icon={Calendar03Icon} size={20} className="shrink-0 text-[color:var(--color-icon-default)]" />
          <span className="truncate tabular-nums">{dayWords(day)}</span>
        </button>
      </span>
      {arrows && (
        <IconButton
          type="button"
          hierarchy="secondary"
          size="md"
          aria-label={nextHeld ? `Next day: ${nextHeld}` : `Next day, ${dayWords(next)}`}
          aria-disabled={nextHeld ? true : undefined}
          title={nextHeld ?? undefined}
          onClick={() => !nextHeld && onDay(next)}
          icon={<Icon icon={ArrowRight01Icon} size={16} />}
          className={cn(TAP, nextHeld && "cursor-not-allowed opacity-[var(--opacity-disabled)]")}
        />
      )}
      {open && (
        <DayCalendar
          anchorRef={anchorRef}
          value={day}
          min={min}
          max={max}
          onPick={(d) => {
            setOpen(false);
            onDay(d);
            anchorRef.current?.querySelector("button")?.focus({ preventScroll: true });
          }}
          onClose={(restore) => {
            setOpen(false);
            if (restore) anchorRef.current?.querySelector("button")?.focus({ preventScroll: true });
          }}
        />
      )}
    </div>
  );
}

const FOCUSABLE = 'button:not([disabled]):not([tabindex="-1"])';

/** The panel's calendar (the Dashboard's Date Range look) for one day: ‹ month ›, Monday first, the day
 *  picked filled in the brand; days outside `min`–`max` can't be picked. Keyboard as the WAI-ARIA date
 *  picker: arrows a day / week, Home End the week's ends, Page Up / Down a month, Enter picks, Escape closes. */
function DayCalendar({
  anchorRef,
  value,
  min,
  max,
  onPick,
  onClose,
}: {
  anchorRef: React.RefObject<HTMLElement | null>;
  value: DayKey;
  min: DayKey;
  max: DayKey;
  onPick: (d: DayKey) => void;
  onClose: (restore: boolean) => void;
}) {
  const monthId = React.useId();
  const panelRef = React.useRef<HTMLDivElement>(null);
  const [view, setView] = React.useState<Month>(() => monthOf(value));
  const [focusDay, setFocusDay] = React.useState<DayKey>(value);
  const follow = React.useRef(true);
  useAnchoredPanel({ open: true, triggerRef: anchorRef, panelRef, align: "end", onDismiss: onClose, remeasure: view });

  React.useLayoutEffect(() => {
    if (!follow.current) return;
    follow.current = false;
    panelRef.current?.querySelector<HTMLElement>(`[data-day="${focusDay}"]`)?.focus({ preventScroll: true });
  }, [focusDay, view]);

  const clamp = (k: DayKey) => (k < min ? min : k > max ? max : k);
  const moveTo = (k: DayKey) => {
    const c = clamp(k);
    follow.current = true;
    setFocusDay(c);
    if (!sameMonth(c, view)) setView(monthOf(c));
  };
  const today = useToday();
  const minMonth = monthOf(min);
  const maxMonth = monthOf(max);
  const canPrev = view.year > minMonth.year || (view.year === minMonth.year && view.month > minMonth.month);
  const canNext = view.year < maxMonth.year || (view.year === maxMonth.year && view.month < maxMonth.month);
  const turn = (n: number) => {
    setView((v) => shiftMonth(v, n));
    setFocusDay((k) => clamp(addMonths(k, n)));
  };
  const onGridKey = (e: React.KeyboardEvent) => {
    const step: Record<string, (k: DayKey) => DayKey> = {
      ArrowLeft: (k) => addDays(k, -1),
      ArrowRight: (k) => addDays(k, 1),
      ArrowUp: (k) => addDays(k, -7),
      ArrowDown: (k) => addDays(k, 7),
      Home: weekStart,
      End: weekEnd,
      PageUp: (k) => addMonths(k, -1),
      PageDown: (k) => addMonths(k, 1),
    };
    const go = step[e.key];
    if (!go) return;
    e.preventDefault();
    moveTo(go(focusDay));
  };
  const onPanelKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onClose(true);
      return;
    }
    if (e.key !== "Tab") return;
    const items = Array.from(panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    if (!items.length) return;
    const at = items.indexOf(document.activeElement as HTMLElement);
    if (e.shiftKey && at <= 0) {
      e.preventDefault();
      items[items.length - 1].focus();
    } else if (!e.shiftKey && at === items.length - 1) {
      e.preventDefault();
      items[0].focus();
    }
  };
  const heading = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric" }).format(new Date(view.year, view.month, 1));
  const arrow = (n: -1 | 1, can: boolean) => (
    <IconButton
      type="button"
      hierarchy="secondary"
      size="md"
      aria-label={n < 0 ? (can ? "Previous month" : "Previous month: nothing before this") : can ? "Next month" : "Next month: nothing after this"}
      aria-disabled={can ? undefined : true}
      onClick={() => can && turn(n)}
      icon={<Icon icon={n < 0 ? ArrowLeft01Icon : ArrowRight01Icon} size={16} />}
      className={cn(!can && "cursor-not-allowed opacity-[var(--opacity-disabled)]")}
    />
  );
  if (typeof document === "undefined") return null;
  return createPortal(
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="true"
      aria-label="Pick a day"
      onKeyDown={onPanelKey}
      className={cn(PANEL, "flex w-[320px] max-w-[calc(100vw-16px)] flex-col gap-4 p-8")}
    >
      <div className="flex items-center justify-between gap-4 border-0 border-b border-solid border-border-subtle pb-6">
        {arrow(-1, canPrev)}
        <p id={monthId} aria-live="polite" className="m-0 text-md font-medium leading-md text-text-primary">
          {heading}
        </p>
        {arrow(1, canNext)}
      </div>
      <table role="grid" aria-labelledby={monthId} onKeyDown={onGridKey} className="w-full table-fixed border-separate border-spacing-0">
        <thead>
          <tr>
            {WEEKDAYS.map((d, i) => (
              <th key={i} scope="col" abbr={d.name} aria-label={d.name} className="h-[36px] p-0 text-center text-md font-regular leading-md text-text-tertiary">
                {d.short}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {monthGrid(view).map((week) => (
            <tr key={week[0].key}>
              {week.map((d) => {
                const k = d.key;
                const picked = k === value;
                const out = k < min || k > max;
                return (
                  <td key={k} role="gridcell" aria-selected={picked} className="p-0 py-1">
                    <button
                      type="button"
                      data-day={k}
                      tabIndex={k === focusDay ? 0 : -1}
                      aria-label={out ? `${dayLabel(k)}, nothing tracked to show` : dayLabel(k)}
                      aria-disabled={out ? true : undefined}
                      aria-current={k === today ? "date" : undefined}
                      onClick={() => !out && onPick(k)}
                      onFocus={() => k !== focusDay && setFocusDay(k)}
                      className={cn(
                        "flex h-[32px] w-full items-center justify-center rounded-lg border border-solid text-md leading-md tabular-nums outline-none transition-colors duration-fast motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-border-focus focus-visible:ring-offset-2 focus-visible:ring-offset-bg-surface [@media(pointer:coarse)]:h-[var(--touch-min)]",
                        out ? "cursor-not-allowed border-transparent text-text-disabled" : "cursor-pointer",
                        picked
                          ? "border-transparent bg-bg-brand font-medium text-text-on-brand"
                          : !out &&
                              cn(
                                "hover:bg-bg-subtle",
                                k === today ? "border-[color:var(--color-icon-secondary)] font-semibold" : "border-transparent",
                                d.inMonth ? "text-text-primary" : "text-text-tertiary",
                              ),
                      )}
                    >
                      {d.day}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>,
    document.body,
  );
}

// ── Loading ──────────────────────────────────────────────────────────────────

export function LoadingRows({ label, rows = 6 }: { label: string; rows?: number }) {
  return (
    <div aria-busy="true" aria-label={label} className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-[20px] w-full rounded-md" />
      ))}
    </div>
  );
}

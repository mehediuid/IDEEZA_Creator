"use client";

// Members Manage › Members › Profile Details (Figma Super Admin V2 › Members, frames 11 "Member profile
// Profile" and 12 "Member Profile"), in the panel's own parts. Frame 11 is taken: it has Payment Method.
// - Breadcrumb Members List › Profile; title "Profile Details".
// - The top card: name with the Figma's ↗ (opens their latest payslip in Finance › Payroll; a new member's
//   Review Verification), designation, ID; Joining Date, Current Status, Next promotion Date (an upcoming
//   change Payroll holds, else their next work anniversary: Payroll's increments fall on it), Added By
//   (Me: the Super Admin adds every member), Documents (the Review Verification papers; a sample staff
//   member who joined before onboarding moved here has none, so it's greyed with why); Department,
//   Location (their office), Email, Paid by, Net Salary (their latest payslip's), Payment Method.
// - Four stat cards: Total hours (since joining, today so far), Last week and This week with the change
//   (the week so far against last week up to the same day), Total task.
// - "Last 5 days Activity": their latest five tracked days (calendar icon → Activity Calendar View; View All
//   → Activity Details); a row opens that day's Screen Tracker. The Figma's grey square + "10+" is the
//   day's first screenshot and how many were taken.
// - "App & URL": their latest tracked day's apps and sites.
// - A new member (NEW-…) shows their onboarding facts and says there's no activity until they join.
// Shared decisions: days "8-Sep-2099", times "09:56 AM", durations "10h 26m"; initials, presence dot =
// working now; activity bars ≥ 60% green, 30–59% yellow, < 30% red with a legend.

import * as React from "react";
import Link from "next/link";
import { Calendar03Icon, Doc01Icon, LinkSquare02Icon, UserIcon, Activity01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { iconButtonVariants } from "@/components/ideeza/icon-button";
import { Badge, Page, PageHeader, Skeleton, StateCard, buttonVariants, type BadgeTone } from "@/components/ideeza";
import { DataTable, Facts, Panel, type Column } from "@/components/freelance/kit";
import { PostToastProvider } from "@/components/innovations/toast";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { useHoverTip } from "@/components/blog/list/hover-tip";
import { type DayKey } from "@/lib/blog/date-range";
import { centsWords } from "@/lib/admin/journal";
import { changesOfEmployee, monthKeyOf, shiftMonthKey, type World } from "@/lib/admin/payroll";
import { EMPTY_PAYROLL, isGenerated, monthSlipsOf, worldOf } from "@/lib/admin/payroll-actions";
import { PAYOUT_WORD, approvedWords, type ListStatus } from "@/lib/admin/staff-members";
import { memberSettingsOn, type TrackingStore } from "@/lib/admin/staff-tracking";
import { tasksIn, workBookOf } from "@/lib/admin/staff-work";
import { appsOf, screenOf, sitesOf, type WorkDay } from "@/lib/admin/work-day";
import { lastTrackedDaysOf, nextAnniversaryOf, shotSlotsOf, shotsWords, trackedBetween, weekStatsOf } from "@/lib/admin/member-activity";
import { cn } from "@/lib/utils";
import { Totals } from "../../dashboard/parts";
import { usePayroll, useWorkStore } from "../use-members";
import {
  ActivityBar,
  ActivityLegend,
  AppsAndUrls,
  MEMBERS_LIST_HREF,
  MemberAvatar,
  ShotImage,
  TAP,
  activityHref,
  calendarHref,
  clockOf,
  dayWords,
  hoursOf,
  roleWordOf,
  statusWordOf,
  useMemberData,
  verificationHref,
  type MemberView,
} from "./member-parts";

const TITLE = "Profile Details";
const LINK = "rounded-sm font-medium text-text-brand outline-none hover:underline focus-visible:ring-2 focus-visible:ring-border-focus";

export const STATUS_TONE: Record<ListStatus, BadgeTone> = {
  active: "success",
  inactive: "neutral",
  invited: "info",
  onboarding: "info",
  review: "warning",
  approving: "brand",
  expired: "error",
};

export function StatusBadge({ m }: { m: Pick<MemberView, "status" | "view"> }) {
  const words = m.status === "approving" && m.view ? approvedWords(m.view) : statusWordOf(m.status);
  return <Badge tone={STATUS_TONE[m.status]}>{words}</Badge>;
}

export function ProfilePage({ memberId }: { memberId: string }) {
  return (
    <PostToastProvider>
      <Page>
        <Profile memberId={memberId} />
      </Page>
    </PostToastProvider>
  );
}

const trail = <Breadcrumb trail={[{ label: "Members List", href: MEMBERS_LIST_HREF }, { label: "Profile" }]} />;

function Profile({ memberId }: { memberId: string }) {
  const data = useMemberData();
  const m = data.ready ? data.memberOf(memberId) : null;
  if (!data.ready || !data.today) return <Loading />;
  if (!m) return <NotFound />;
  return (
    <>
      <PageHeader breadcrumb={trail} title={TITLE} meta={<Badge tone="neutral">Sample member</Badge>} />
      <div className="flex flex-col gap-[var(--layout-gutter)]">
        <TopCard m={m} today={data.today} working={data.isWorkingNow(m.id)} />
        {m.kind === "new" ? (
          <NoActivityYet m={m} />
        ) : (
          <Activity m={m} world={data.staff!.world} today={data.today} nowMin={data.nowMin} tracking={data.tracking} working={data.isWorkingNow(m.id)} />
        )}
      </div>
    </>
  );
}

// ── The top card ─────────────────────────────────────────────────────────────

/** Their latest payslip in Payroll (paid by the books or generated here), within the last two years. */
function useLatestSlip(id: string, today: DayKey) {
  const payroll = usePayroll();
  return React.useMemo(() => {
    const s = payroll.store ?? EMPTY_PAYROLL;
    for (let i = 0, m = monthKeyOf(today); i < 24; i += 1, m = shiftMonthKey(m, -1)) {
      if (!isGenerated(s, m, today)) continue;
      const slip = monthSlipsOf(s, m, today)?.find((x) => x.employee === id);
      if (slip) return slip;
    }
    return null;
  }, [payroll.store, id, today]);
}

function useNextPromotion(m: MemberView, today: DayKey): DayKey {
  const payroll = usePayroll();
  return React.useMemo(() => {
    if (m.kind === "staff" && payroll.store) {
      const upcoming = changesOfEmployee(worldOf(payroll.store), m.id).find((c) => c.date > today);
      if (upcoming) return upcoming.date;
    }
    return nextAnniversaryOf(m.joined, m.kind === "new" && m.joined > today ? m.joined : today);
  }, [m, payroll.store, today]);
}

function TopCard({ m, today, working }: { m: MemberView; today: DayKey; working: boolean }) {
  const slip = useLatestSlip(m.id, today);
  const next = useNextPromotion(m, today);
  const slipHref = slip ? `/admin/finance/payroll?month=${slip.month}&slip=${encodeURIComponent(m.id)}` : null;
  const outHref = m.kind === "new" ? verificationHref(m.id) : slipHref;
  const outLabel = m.kind === "new" ? `Open ${m.name}'s Review Verification` : `Open ${m.name}'s latest payslip in Finance › Payroll`;
  const papers = m.kind === "new" ? verificationHref(m.id) : m.hiredFrom ? verificationHref(m.hiredFrom) : null;
  const left: [React.ReactNode, React.ReactNode][] = [
    ["Joining Date", dayWords(m.joined)],
    ["Current Status", <StatusBadge key="s" m={m} />],
    ["Next promotion Date", dayWords(next)],
    ["Added By", "Me"],
    ["Documents", <Documents key="d" href={papers} name={m.name} />],
  ];
  const right: [React.ReactNode, React.ReactNode][] = [
    ["Department", m.area || "—"],
    ["Location", m.office ?? "Set when they join"],
    [
      "Email",
      <span key="e" className="break-all font-regular">
        {m.email}
      </span>,
    ],
    ["Paid by", m.paidType],
    ["Net Salary", slip ? centsWords(slip.net) : "No payslip yet"],
    [
      "Payment Method",
      m.kind === "new" && m.candidate ? (
        <Link key="p" href={`${verificationHref(m.id)}?step=payment`} className={LINK}>
          {PAYOUT_WORD[m.candidate.payout.method]}
        </Link>
      ) : (
        PAYOUT_WORD[m.payout]
      ),
    ],
  ];
  return (
    <section
      aria-label={`${m.name}'s details`}
      className="rounded-xl border border-solid border-border bg-bg-surface px-8 py-8 [container-type:inline-size] [@container(min-width:720px)]:px-12"
    >
      <div className="grid grid-cols-1 gap-8 [@container(min-width:960px)]:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1.3fr)] [@container(min-width:960px)]:gap-0">
        <div className="flex min-w-0 flex-col items-start gap-4 [@container(min-width:960px)]:pr-8">
          <MemberAvatar name={m.name} working={working} size="xl" dot={m.kind === "staff"} />
          <div className="flex min-w-0 flex-col gap-1">
            <p className="m-0 flex min-w-0 items-center gap-3 text-xl font-semibold leading-xl text-text-primary">
              <span className="truncate">{m.name}</span>
              {outHref && (
                <Link
                  href={outHref}
                  aria-label={outLabel}
                  title={outLabel}
                  className={cn(
                    "inline-flex shrink-0 items-center justify-center rounded-sm text-text-brand outline-none focus-visible:ring-2 focus-visible:ring-border-focus",
                    TAP,
                  )}
                >
                  <Icon icon={LinkSquare02Icon} size={20} />
                </Link>
              )}
            </p>
            <p className="m-0 text-md leading-md text-text-secondary">{m.designation || roleWordOf(m)}</p>
            <p className="m-0 text-md leading-md text-text-primary">
              <span className="text-text-secondary">ID: </span>
              <span className="tabular-nums">{m.id}</span>
            </p>
          </div>
        </div>
        <div className="min-w-0 border-0 border-t border-solid border-border-subtle pt-8 [@container(min-width:960px)]:border-l [@container(min-width:960px)]:border-t-0 [@container(min-width:960px)]:px-8 [@container(min-width:960px)]:pt-0">
          <Facts rows={left} />
        </div>
        <div className="min-w-0 border-0 border-t border-solid border-border-subtle pt-8 [@container(min-width:960px)]:border-l [@container(min-width:960px)]:border-t-0 [@container(min-width:960px)]:pl-8 [@container(min-width:960px)]:pt-0">
          <Facts rows={right} />
        </div>
      </div>
    </section>
  );
}

function Documents({ href, name }: { href: string | null; name: string }) {
  const why = `${name} joined before onboarding moved to the panel, so there are no papers here.`;
  const { setAnchor, show, hide, node } = useHoverTip(why, "center", { wrap: true });
  if (href)
    return (
      <Link href={href} className={cn("inline-flex items-center gap-2", LINK)}>
        <Icon icon={Doc01Icon} size={16} />
        View Documents
      </Link>
    );
  return (
    <>
      <span
        ref={setAnchor}
        tabIndex={0}
        role="link"
        aria-disabled
        aria-label={`View Documents: ${why}`}
        onPointerEnter={show}
        onPointerLeave={() => hide()}
        onFocus={show}
        onBlur={() => hide(true)}
        className="inline-flex cursor-not-allowed items-center gap-2 rounded-sm font-medium text-text-disabled outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
      >
        <Icon icon={Doc01Icon} size={16} />
        View Documents
      </span>
      {node}
    </>
  );
}

// ── Activity ─────────────────────────────────────────────────────────────────

function Activity({ m, world, today, nowMin, tracking, working }: { m: MemberView; world: World; today: DayKey; nowMin: number; tracking: TrackingStore; working: boolean }) {
  const work = useWorkStore();
  const end = m.left && m.left < today ? m.left : today;
  const total = React.useMemo(() => trackedBetween(tracking, m.id, m.joined, end, today, nowMin, world), [tracking, m.id, m.joined, end, today, nowMin, world]);
  const weeks = React.useMemo(() => weekStatsOf(tracking, m.id, m.joined, today, nowMin, world), [tracking, m.id, m.joined, today, nowMin, world]);
  const days = React.useMemo(() => lastTrackedDaysOf(tracking, m.id, m.joined, end, nowMin, 5, world), [tracking, m.id, m.joined, end, nowMin, world]);
  const tasks = React.useMemo(() => tasksIn(workBookOf(today, world), work.store).filter((t) => t.assignees.includes(m.id)).length, [today, m.id, work.store, world]);
  const latest = days[0] ?? null;
  return (
    <>
      <Totals
        label={`${m.name}'s hours and tasks`}
        items={[
          { label: "Total hours", value: hoursOf(total.worked), note: `Since ${dayWords(m.joined)}` },
          {
            label: "Last week",
            value: hoursOf(weeks.lastWeek),
            change: weeks.lastChange ?? undefined,
            against: "the week before",
            note: weeks.lastChange === null ? "Nothing to compare with" : "Against the week before",
          },
          {
            label: "This week",
            value: hoursOf(weeks.thisWeek),
            change: weeks.thisChange ?? undefined,
            against: "last week by this day",
            note: weeks.thisChange === null ? "Nothing to compare with" : "Against last week by this day",
          },
          { label: "Total task", value: tasks.toLocaleString("en-US"), note: "Assigned to them" },
        ]}
      />
      <LastDays m={m} days={days} tracking={tracking} today={today} working={working} />
      <Panel title="App & URL" actions={latest ? <span className="text-sm leading-sm text-text-secondary">{dayWords(latest.day)}</span> : undefined}>
        {latest ? (
          <DayApps d={latest} kind={m.workKind} tracking={tracking} />
        ) : (
          <p className="m-0 text-md leading-md text-text-secondary">Nothing tracked yet.</p>
        )}
      </Panel>
    </>
  );
}

export function DayApps({ d, kind, tracking }: { d: WorkDay; kind: string; tracking: TrackingStore }) {
  const set = memberSettingsOn(tracking, d.id, d.day);
  const apps = React.useMemo(() => appsOf(d, kind), [d, kind]);
  const sites = React.useMemo(() => sitesOf(d, kind), [d, kind]);
  return <AppsAndUrls apps={apps} sites={sites} appsOff={!set.apps} urlsOff={!set.urls} />;
}

type DayRow = { d: WorkDay; shots: number; first: string | null; blur: boolean };

function LastDays({ m, days, tracking, today, working }: { m: MemberView; days: WorkDay[]; tracking: TrackingStore; today: DayKey; working: boolean }) {
  const rows: DayRow[] = React.useMemo(
    () =>
      days.map((d) => {
        const slots = shotSlotsOf(tracking, d).filter((x) => !x.deleted && x.shots > 0);
        const first = slots[0] ? screenOf(m.workKind, d.id, d.day, slots[0].slot.from) : null;
        return { d, shots: slots.reduce((a, x) => a + x.shots, 0), first, blur: memberSettingsOn(tracking, d.id, d.day).blur };
      }),
    [days, tracking, m.workKind],
  );
  const columns: Column<DayRow>[] = [
    { key: "date", label: "Date", cell: (r) => <span className="whitespace-nowrap tabular-nums">{dayWords(r.d.day)}</span> },
    { key: "in", label: "Clock In", cell: (r) => <span className="whitespace-nowrap tabular-nums">{clockOf(r.d.clockIn)}</span> },
    {
      key: "out",
      label: "Clock Out",
      cell: (r) => <span className="whitespace-nowrap tabular-nums">{r.d.day === today && working ? "Working now" : clockOf(r.d.clockOut)}</span>,
    },
    { key: "worked", label: "Time Worked", cell: (r) => <span className="whitespace-nowrap tabular-nums">{hoursOf(r.d.worked)}</span> },
    {
      key: "idle",
      label: "Idle Time",
      cell: (r) => (r.d.idle > 0 ? <Badge tone="error">{`${r.d.idle}m`}</Badge> : <span className="text-text-tertiary">—</span>),
    },
    {
      key: "activity",
      label: "Average Activity",
      className: "min-w-[260px]",
      cell: (r) => (
        <span className="flex min-w-0 items-center gap-4">
          <ActivityBar value={r.d.activity} label={`Average activity on ${dayWords(r.d.day)}`} className="flex-1" />
          {r.first ? (
            <span className="flex shrink-0 items-center gap-2">
              <ShotImage src={r.first} blur={r.blur} alt={`First screenshot on ${dayWords(r.d.day)}`} className="w-[40px]" />
              <Badge tone="brand">{r.shots.toLocaleString("en-US")}</Badge>
              <span className="sr-only">{shotsWords(r.shots)}</span>
            </span>
          ) : (
            <span className="text-sm leading-sm text-text-tertiary">No screenshots</span>
          )}
        </span>
      ),
    },
    { key: "neutral", label: "Neutral time", cell: (r) => <span className="whitespace-nowrap tabular-nums">{hoursOf(r.d.neutral)}</span> },
  ];
  return (
    <Panel
      title="Last 5 days Activity"
      actions={
        <>
          <Link
            href={calendarHref(m.id)}
            aria-label="Open the Activity Calendar View"
            title="Activity Calendar View"
            className={cn(iconButtonVariants({ hierarchy: "secondary", size: "md" }), TAP)}
          >
            <Icon icon={Calendar03Icon} size={20} />
          </Link>
          <Link href={activityHref(m.id)} className={cn(buttonVariants({ hierarchy: "secondary", size: "md" }), TAP)}>
            View All
          </Link>
        </>
      }
    >
      {rows.length ? (
        <>
          <ActivityLegend />
          <DataTable<DayRow>
            caption={`${m.name}'s last 5 days of activity`}
            columns={columns}
            rows={rows}
            rowKey={(r) => r.d.day}
            hrefOf={(r) => activityHref(m.id, "screen", r.d.day)}
            rowLabel={(r) => `${dayWords(r.d.day)}, ${hoursOf(r.d.worked)} worked, ${r.d.activity}% activity: open the Screen Tracker`}
          />
        </>
      ) : (
        <p className="m-0 text-md leading-md text-text-secondary">Nothing tracked yet.</p>
      )}
    </Panel>
  );
}

// ── A new member, nothing found, loading ─────────────────────────────────────

function NoActivityYet({ m }: { m: MemberView }) {
  return (
    <div className="flex justify-center py-16">
      <StateCard
        tone="empty"
        icon={<Icon icon={Activity01Icon} size={32} />}
        title="No activity yet"
        body={`${m.name} joins on ${dayWords(m.joined)}. Their hours, tasks, screenshots, apps and sites show here once they start tracking time.`}
        action={
          <Link href={verificationHref(m.id)} className={cn(buttonVariants({ hierarchy: "secondary", size: "md" }), TAP)}>
            Review Verification
          </Link>
        }
      />
    </div>
  );
}

function NotFound() {
  return (
    <>
      <PageHeader breadcrumb={trail} title={TITLE} />
      <div className="flex justify-center py-24">
        <StateCard
          tone="empty"
          icon={<Icon icon={UserIcon} size={32} />}
          title="This member isn't on the Members list"
          body="They may have been removed, or the link is wrong."
          action={
            <Link href={MEMBERS_LIST_HREF} className={cn(buttonVariants({ hierarchy: "secondary", size: "md" }), TAP)}>
              Back to Members List
            </Link>
          }
        />
      </div>
    </>
  );
}

function Loading() {
  return (
    <>
      <PageHeader breadcrumb={trail} title={TITLE} />
      <div aria-busy="true" aria-label="Loading the member's profile" className="flex flex-col gap-[var(--layout-gutter)]">
        <Skeleton className="h-[200px] w-full rounded-xl" />
        <Skeleton className="h-[112px] w-full rounded-xl" />
        <Skeleton className="h-[320px] w-full rounded-xl" />
      </div>
    </>
  );
}

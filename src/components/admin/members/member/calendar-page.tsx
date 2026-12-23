"use client";

// Members Manage › Members › Profile › Activity Calendar View (Figma Super Admin V2 › Members, frame 13
// "Member Profile | Activity Calender view"), in the panel's own parts.
// - Breadcrumb Members List › Profile › Activity Calendar View (one spelling: the title's); title "Activity
//   Calendar View".
// - One card: ‹ month › (the Figma's "September 8, 2099" names the month shown: "December 2026"), Mon–Sun,
//   six weeks; each day its number and the time tracked (today so far), days of other months greyed.
// - The Figma's four tints, with the legend it doesn't have: purple = met the daily minimum (the
//   member's, Settings), red = under it, yellow = a half day, green = leave; a weekend or holiday is plain
//   and says so. A tracked day opens Activity Details on that day.
// - The month is kept in the address (?month=2026-12) so Back and reload keep it; it never goes before the
//   month they joined or after this one.

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft01Icon, ArrowRight01Icon, Calendar03Icon, UserIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, IconButton, Page, PageHeader, Skeleton, StateCard, buttonVariants } from "@/components/ideeza";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { dayLabel, monthGrid, monthLabel, monthOf, shiftMonth, type DayKey, type Month } from "@/lib/blog/date-range";
import { holidayOf, type World } from "@/lib/admin/payroll";
import { memberSettingsOn } from "@/lib/admin/staff-tracking";
import { CALENDAR_WORD, calendarDayOf, type CalendarKind } from "@/lib/admin/member-activity";
import { cn } from "@/lib/utils";
import { MEMBERS_LIST_HREF, TAP, activityHref, dayWords, hoursOf, profileHref, useMemberData, type MemberView } from "./member-parts";

const TITLE = "Activity Calendar View";

const FILL: Record<CalendarKind, string> = {
  met: "bg-bg-brand-subtle",
  under: "bg-bg-error-subtle",
  half: "bg-bg-warning-subtle",
  leave: "bg-bg-success-subtle",
  off: "bg-transparent",
  none: "bg-transparent",
};
const LEGEND: CalendarKind[] = ["met", "under", "half", "leave", "off"];

export function CalendarPage({ memberId }: { memberId: string }) {
  return (
    <Page>
      <React.Suspense fallback={<Loading memberId={memberId} />}>
        <CalendarView memberId={memberId} />
      </React.Suspense>
    </Page>
  );
}

const trailOf = (id: string) => (
  <Breadcrumb trail={[{ label: "Members List", href: MEMBERS_LIST_HREF }, { label: "Profile", href: profileHref(id) }, { label: TITLE }]} />
);

const monthKey = (m: Month) => `${m.year}-${String(m.month + 1).padStart(2, "0")}`;
const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;
const beforeMonth = (a: Month, b: Month) => a.year < b.year || (a.year === b.year && a.month < b.month);

function useMonth(first: Month | null, last: Month | null): [Month | null, (m: Month) => void] {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const asked = search.get("month");
  const hit = asked ? MONTH_RE.exec(asked) : null;
  let m: Month | null = last;
  if (hit && first && last) {
    const want = { year: Number(hit[1]), month: Number(hit[2]) - 1 };
    m = beforeMonth(want, first) ? first : beforeMonth(last, want) ? last : want;
  }
  const set = React.useCallback(
    (x: Month) => {
      const sp = new URLSearchParams(search.toString());
      sp.set("month", monthKey(x));
      router.replace(`${pathname}?${sp}`, { scroll: false });
    },
    [router, pathname, search],
  );
  return [m, set];
}

function CalendarView({ memberId }: { memberId: string }) {
  const data = useMemberData();
  const m = data.ready ? data.memberOf(memberId) : null;
  const first = m ? monthOf(m.joined) : null;
  const end = data.today && m ? (m.left && m.left < data.today ? m.left : data.today) : null;
  const last = end ? monthOf(end) : null;
  const [month, setMonth] = useMonth(first, last);
  if (!data.ready || !data.today) return <Loading memberId={memberId} />;
  if (!m) return <NotFound memberId={memberId} />;
  if (m.kind === "new" || !month || !first || !last || beforeMonth(last, first))
    return (
      <>
        <PageHeader breadcrumb={trailOf(m.id)} title={TITLE} description={`${m.name} · ${m.id}`} />
        <div className="flex justify-center py-24">
          <StateCard
            tone="empty"
            icon={<Icon icon={Calendar03Icon} size={32} />}
            title="No activity yet"
            body={`${m.name} joins on ${dayWords(m.joined)}. Their days show here once they start tracking time.`}
          />
        </div>
      </>
    );
  return (
    <>
      <PageHeader breadcrumb={trailOf(m.id)} title={TITLE} description={`${m.name} · ${m.id}`} meta={<Badge tone="neutral">Sample activity</Badge>} />
      <MonthCard m={m} month={month} onMonth={setMonth} first={first} last={last} today={data.today} nowMin={data.nowMin} tracking={data.tracking} world={data.staff!.world} />
    </>
  );
}

function MonthCard({
  m,
  month,
  onMonth,
  first,
  last,
  today,
  nowMin,
  tracking,
  world,
}: {
  m: MemberView;
  month: Month;
  onMonth: (m: Month) => void;
  first: Month;
  last: Month;
  today: DayKey;
  nowMin: number;
  tracking: ReturnType<typeof useMemberData>["tracking"];
  world: World;
}) {
  const weeks = React.useMemo(() => monthGrid(month), [month]);
  const canPrev = beforeMonth(first, month);
  const canNext = beforeMonth(month, last);
  const daily = memberSettingsOn(tracking, m.id, today).dailyMin;
  const arrow = (n: -1 | 1, can: boolean) => (
    <IconButton
      type="button"
      hierarchy="secondary"
      size="md"
      aria-label={
        n < 0
          ? can
            ? "Previous month"
            : `Previous month: ${m.name} joined in ${monthLabel(first)}`
          : can
            ? "Next month"
            : "Next month: this is the latest month"
      }
      aria-disabled={can ? undefined : true}
      onClick={() => can && onMonth(shiftMonth(month, n))}
      icon={<Icon icon={n < 0 ? ArrowLeft01Icon : ArrowRight01Icon} size={16} />}
      className={cn("rounded-full", TAP, !can && "cursor-not-allowed opacity-[var(--opacity-disabled)]")}
    />
  );
  return (
    <section aria-label={`${m.name}'s activity in ${monthLabel(month)}`} className="flex flex-col gap-6">
      <ul role="list" aria-label="What the colours mean" className="m-0 flex flex-wrap items-center gap-x-8 gap-y-3 p-0">
        {LEGEND.map((k) => (
          <li key={k} className="flex items-center gap-3 text-sm leading-sm text-text-secondary">
            <span aria-hidden className={cn("inline-block size-[16px] rounded-sm border border-solid border-border-subtle", FILL[k])} />
            {k === "met" ? `${CALENDAR_WORD.met} (${daily}h)` : CALENDAR_WORD[k]}
          </li>
        ))}
      </ul>
      <div className="overflow-hidden rounded-xl border border-solid border-border bg-bg-surface">
        <div className="flex items-center justify-between gap-4 border-0 border-b border-solid border-border-subtle px-8 py-6">
          {arrow(-1, canPrev)}
          <h2 aria-live="polite" className="m-0 text-md font-medium leading-md text-text-primary">
            {monthLabel(month)}
          </h2>
          {arrow(1, canNext)}
        </div>
        <table className="w-full table-fixed border-collapse">
          <caption className="sr-only">{`${m.name}'s tracked time by day in ${monthLabel(month)}`}</caption>
          <thead>
            <tr>
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                <th
                  key={d}
                  scope="col"
                  className="border-0 border-b border-solid border-border-subtle py-5 text-center text-sm font-semibold leading-sm text-text-primary md:text-md md:leading-md"
                >
                  {d}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week[0].key}>
                {week.map((g) => (
                  <DayCell key={g.key} m={m} day={g.key} n={g.day} inMonth={g.inMonth} today={today} nowMin={nowMin} tracking={tracking} world={world} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function DayCell({
  m,
  day,
  n,
  inMonth,
  today,
  nowMin,
  tracking,
  world,
}: {
  m: MemberView;
  day: DayKey;
  n: number;
  inMonth: boolean;
  today: DayKey;
  nowMin: number;
  tracking: ReturnType<typeof useMemberData>["tracking"];
  world: World;
}) {
  const c = calendarDayOf(tracking, m, day, today, nowMin, world);
  // Today is still going: it isn't judged against the minimum until it's over (unless it's already met).
  const going = day === today && c.kind === "under";
  const tracked = c.kind === "met" || c.kind === "under" || c.kind === "half";
  const time = tracked
    ? `${hoursOf(c.minutes)}${going ? " so far" : ""}`
    : c.kind === "leave"
      ? "Leave"
      : c.kind === "off"
        ? holidayOf(day)
          ? "Holiday"
          : "Weekend"
        : "";
  const words = `${dayLabel(day)}: ${tracked ? `${hoursOf(c.minutes)} tracked${day === today ? " so far" : ""}${going ? "" : `, ${CALENDAR_WORD[c.kind]}`}` : c.kind === "off" ? (holidayOf(day) ?? "Weekend") : c.kind === "leave" ? "Leave" : "Nothing tracked"}`;
  const body = (
    <span
      className={cn(
        "flex h-full min-h-[64px] flex-col items-center justify-center gap-1 rounded-md px-1 py-3 md:min-h-[80px]",
        !inMonth ? "bg-transparent" : going ? "border border-solid border-border-brand bg-transparent" : FILL[c.kind],
      )}
    >
      <span
        className={cn(
          "text-md leading-md tabular-nums md:text-lg md:leading-lg",
          inMonth ? "text-text-primary" : "text-text-tertiary",
          day === today && "font-semibold",
        )}
      >
        {n}
      </span>
      <span
        className={cn(
          "max-w-full truncate text-xs leading-xs tabular-nums md:text-sm md:leading-sm",
          inMonth && tracked ? "font-medium text-text-primary" : "text-text-tertiary",
        )}
      >
        {time}
      </span>
    </span>
  );
  return (
    <td className="h-[64px] p-1 align-top md:h-[96px] md:p-2">
      {tracked ? (
        <Link
          href={activityHref(m.id, "screen", day)}
          aria-label={`${words}. Open Activity Details`}
          aria-current={day === today ? "date" : undefined}
          className="block h-full rounded-md outline-none transition-opacity duration-fast hover:opacity-[var(--opacity-hover)] focus-visible:ring-2 focus-visible:ring-border-focus"
        >
          {body}
        </Link>
      ) : (
        <span aria-label={words} role="img" className="block h-full">
          {body}
        </span>
      )}
    </td>
  );
}

function NotFound({ memberId }: { memberId: string }) {
  return (
    <>
      <PageHeader breadcrumb={trailOf(memberId)} title={TITLE} />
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

function Loading({ memberId }: { memberId: string }) {
  return (
    <>
      <PageHeader breadcrumb={trailOf(memberId)} title={TITLE} />
      <Skeleton aria-busy="true" aria-label="Loading the calendar" className="h-[560px] w-full rounded-xl" />
    </>
  );
}

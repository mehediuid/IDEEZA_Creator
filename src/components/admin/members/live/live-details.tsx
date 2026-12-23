"use client";

// Members Manage › Live Activity › Details (Figma Super Admin V2 › Live Activity: 11611:5914, the card's
// hover 11611:5999 and the member select 11611:6084), in the panel's own parts.
// - Breadcrumb Live Activity › Live Activity Details; title "Details" with the red live dot while the day
//   is today.
// - Header controls: the member select (the Figma's name + role line in a box with ▾; here a DS Menu of the
//   people who tracked time that day, each with their role) and ‹ day › with its calendar (?day=).
// - The summary strip: the member, Date, Check In, Check Out ("Working now" while they are), Total Time,
//   Active Time, Neutral Time, Idle Time; today so far.
// - The Screen Tracker below it, shared with Activity Details (2-hour groups of 30-minute cards, eye opens a
//   screenshot still blurred while Screenshot Blur is on, trash deletes with Undo).

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown01Icon, Calendar03Icon, UserIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Menu, Page, PageHeader, Skeleton, StateCard, buttonVariants } from "@/components/ideeza";
import { PostToastProvider } from "@/components/innovations/toast";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { LAUNCH } from "@/lib/admin/dashboard-data";
import { workBookOf } from "@/lib/admin/staff-work";
import { noWorkWordsOf, trackedDayOf } from "@/lib/admin/member-activity";
import { cn } from "@/lib/utils";
import { useTaskEdits } from "../activity/activity-page";
import { ScreenTracker } from "../activity/screen-tracker";
import {
  DayStepper,
  LIVE_HREF,
  MemberAvatar,
  SummaryStrip,
  TAP,
  dayWords,
  liveDetailsHref,
  roleWordOf,
  useDayInAddress,
  useMemberData,
} from "../member/member-parts";
import { useLiveRows, type LiveRow } from "./live-page";

const TITLE = "Details";
const trail = <Breadcrumb trail={[{ label: "Live Activity", href: LIVE_HREF }, { label: "Live Activity Details" }]} />;

export function LiveDetailsPage({ memberId }: { memberId: string }) {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <Details memberId={memberId} />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

function Details({ memberId }: { memberId: string }) {
  const today = useMemberData().today;
  const [day, setDay] = useDayInAddress(today);
  const { data, rows } = useLiveRows(day);
  const { taskName } = useTaskEdits();
  const book = React.useMemo(() => (data.today && data.staff ? workBookOf(data.today, data.staff.world) : null), [data.today, data.staff]);
  if (!data.ready || !data.today || !day || !book || !rows) return <Loading />;
  const m = data.memberOf(memberId);
  if (!m || m.kind === "new")
    return (
      <>
        <PageHeader breadcrumb={trail} title={TITLE} />
        <div className="flex justify-center py-24">
          <StateCard
            tone="empty"
            icon={<Icon icon={UserIcon} size={32} />}
            title={m ? `${m.name} hasn't joined yet` : "This member isn't on the Members list"}
            body={m ? `They join on ${dayWords(m.joined)}.` : "They may have been removed, or the link is wrong."}
            action={
              <Link href={LIVE_HREF} className={cn(buttonVariants({ hierarchy: "secondary", size: "md" }), TAP)}>
                Back to Live Activity
              </Link>
            }
          />
        </div>
      </>
    );
  const isToday = day === data.today;
  const d = trackedDayOf(data.tracking, m.id, day, data.today, data.nowMin, data.staff?.world);
  const working = data.isWorkingNow(m.id);
  const still = !!d && isToday && working;
  const why = d ? null : noWorkWordsOf(data.tracking, m, day, data.today, dayWords, data.staff?.world);
  const last = m.left && m.left < data.today ? m.left : data.today;
  return (
    <>
      <PageHeader
        breadcrumb={trail}
        title={
          <span className="inline-flex items-center gap-4">
            {TITLE}
            {isToday && (
              <>
                <span aria-hidden className="inline-block size-[12px] rounded-full bg-[var(--color-icon-error)]" />
                <span className="sr-only">(live)</span>
              </>
            )}
          </span>
        }
        meta={<Badge tone="neutral">Sample activity</Badge>}
        actions={
          <div className="flex flex-wrap items-center gap-4">
            <MemberSelect current={m.id} name={m.name} role={roleWordOf(m)} working={working} rows={rows} day={day} isToday={isToday} />
            <DayStepper day={day} onDay={setDay} min={m.joined > LAUNCH ? m.joined : LAUNCH} max={last} label="Day" />
          </div>
        }
      />
      <div className="flex flex-col gap-8">
        <SummaryStrip name={m.name} working={working} day={day} d={d} still={still} checkWords={["Check In", "Check Out"]} />
        {d ? (
          <ScreenTracker d={d} name={m.name} kind={m.workKind} book={book} taskName={taskName} tracking={data.trackingApi} />
        ) : (
          <div className="flex justify-center py-16">
            <StateCard
              tone="empty"
              icon={<Icon icon={Calendar03Icon} size={32} />}
              title="Nothing tracked on this day"
              body={`${why ?? ""} Pick another day with ‹ ›.`}
            />
          </div>
        )}
      </div>
    </>
  );
}

const SELECT =
  "inline-flex h-[48px] min-w-0 max-w-[280px] items-center gap-4 rounded-lg border border-solid border-border bg-bg-surface pl-3 pr-4 text-left outline-none transition-colors duration-fast hover:border-border-strong focus-visible:ring-2 focus-visible:ring-border-focus";

function MemberSelect({
  current,
  name,
  role,
  working,
  rows,
  day,
  isToday,
}: {
  current: string;
  name: string;
  role: string;
  working: boolean;
  rows: LiveRow[];
  day: string;
  isToday: boolean;
}) {
  const router = useRouter();
  const items = rows.map((r) => ({
    id: r.m.id,
    label: r.m.name,
    hint: r.working ? `${roleWordOf(r.m)} · Working now` : roleWordOf(r.m),
    selected: r.m.id === current,
    onSelect: () => router.push(liveDetailsHref(r.m.id, isToday ? undefined : day)),
  }));
  return (
    <Menu
      label="Member"
      align="end"
      items={items.length ? items : [{ id: "none", label: "Nobody else tracked time this day", disabled: true }]}
      trigger={(props, { open }) => (
        <button {...props} type="button" aria-label={`Member: ${name}, ${role}. Pick another member`} className={SELECT}>
          <MemberAvatar name={name} working={working} />
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-md font-medium leading-md text-text-primary">{name}</span>
            <span className="truncate text-xs leading-xs text-text-secondary">{role}</span>
          </span>
          <span aria-hidden className={cn("ml-auto text-[color:var(--color-icon-secondary)] transition-transform duration-fast", open && "rotate-180")}>
            <Icon icon={ArrowDown01Icon} size={16} />
          </span>
        </button>
      )}
    />
  );
}

function Loading() {
  return (
    <>
      <PageHeader breadcrumb={trail} title={TITLE} />
      <div aria-busy="true" aria-label="Loading the details" className="flex flex-col gap-8">
        <Skeleton className="h-[80px] w-full rounded-xl" />
        <Skeleton className="h-[480px] w-full rounded-xl" />
      </div>
    </>
  );
}

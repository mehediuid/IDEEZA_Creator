"use client";

// Members Manage › Apps & URL › one person's day (Figma Super Admin V2 › Apps & URL: 11611:34001 and its
// calendar 11611:34054), in the panel's own parts.
// - Breadcrumb Apps & URL › the person; title "Apps & URL"; search "Search by assignee" (it finds anyone
//   who tracked time that day and opens their page) and the day button with its calendar (?day=).
// - The Figma's "All Projects" line names the projects they worked on that day (from their time sheet),
//   the day on the right.
// - The assignee card: initials with the presence dot, name, role type and "Total Time : 6h 20m".
// - Apps, then URLs: a card each (icon tile, name, time, bar, share of the day); Apps or URLs tracking off
//   for them that day says so instead. The shares add up to the day.

import * as React from "react";
import Link from "next/link";
import { Calendar03Icon, UserIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Page, PageHeader, SearchInput, Skeleton, StateCard, buttonVariants } from "@/components/ideeza";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { LAUNCH } from "@/lib/admin/dashboard-data";
import { timeSheetOf, workBookOf } from "@/lib/admin/staff-work";
import { noWorkWordsOf, trackedDayOf } from "@/lib/admin/member-activity";
import { cn } from "@/lib/utils";
import { DayApps } from "../member/profile-page";
import {
  APPS_HREF,
  DayStepper,
  MemberAvatar,
  TAP,
  dayWords,
  hoursOf,
  memberAppsHref,
  roleWordOf,
  useDayInAddress,
  useMemberData,
} from "../member/member-parts";

const TITLE = "Apps & URL";
const trailOf = (name: string) => <Breadcrumb trail={[{ label: "Apps & URL", href: APPS_HREF }, { label: name }]} />;

export function MemberAppsPage({ memberId }: { memberId: string }) {
  return (
    <Page>
      <React.Suspense fallback={<Loading />}>
        <MemberApps memberId={memberId} />
      </React.Suspense>
    </Page>
  );
}

function MemberApps({ memberId }: { memberId: string }) {
  const data = useMemberData();
  const [day, setDay] = useDayInAddress(data.today);
  const [q, setQ] = React.useState("");
  const book = React.useMemo(() => (data.today && data.staff ? workBookOf(data.today, data.staff.world) : null), [data.today, data.staff]);
  if (!data.ready || !data.today || !day || !book) return <Loading />;
  const m = data.memberOf(memberId);
  if (!m || m.kind === "new")
    return (
      <>
        <PageHeader breadcrumb={trailOf("Not found")} title={TITLE} />
        <div className="flex justify-center py-24">
          <StateCard
            tone="empty"
            icon={<Icon icon={UserIcon} size={32} />}
            title={m ? `${m.name} hasn't joined yet` : "This member isn't on the Members list"}
            body={m ? `They join on ${dayWords(m.joined)}.` : "They may have been removed, or the link is wrong."}
            action={
              <Link href={APPS_HREF} className={cn(buttonVariants({ hierarchy: "secondary", size: "md" }), TAP)}>
                Back to the Members List
              </Link>
            }
          />
        </div>
      </>
    );
  const d = trackedDayOf(data.tracking, m.id, day, data.today, data.nowMin, data.staff?.world);
  const working = day === data.today && data.isWorkingNow(m.id);
  const projects = d
    ? [
        ...new Set(
          timeSheetOf(book, d)
            .map((b) => book.byId.get(b.task)?.project)
            .filter((p): p is string => !!p),
        ),
      ].map((p) => book.projectById.get(p)?.name ?? p)
    : [];
  const last = m.left && m.left < data.today ? m.left : data.today;
  const isToday = day === data.today;
  return (
    <>
      <PageHeader
        breadcrumb={trailOf(m.name)}
        title={TITLE}
        meta={<Badge tone="neutral">Sample activity</Badge>}
        actions={<DayStepper day={day} onDay={setDay} min={m.joined > LAUNCH ? m.joined : LAUNCH} max={last} label="Day" arrows={false} />}
      />
      <div className="flex flex-col gap-8">
        <AssigneeSearch q={q} onQ={setQ} day={day} isToday={isToday} current={m.id} data={data} />
        <div className="flex flex-wrap items-baseline justify-between gap-4 border-0 border-b border-solid border-border-subtle pb-6">
          <p className="m-0 min-w-0 text-lg font-semibold leading-lg text-text-primary">{projects.length ? projects.join(" · ") : "No project work"}</p>
          <p className="m-0 text-md leading-md tabular-nums text-text-secondary">{dayWords(day)}</p>
        </div>
        <section
          aria-label={`${m.name} on ${dayWords(day)}`}
          className="flex flex-wrap items-center justify-between gap-6 rounded-xl border border-solid border-border bg-bg-surface px-8 py-6"
        >
          <span className="flex min-w-0 items-center gap-4">
            <MemberAvatar name={m.name} working={working} size="md" />
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-md font-medium leading-md text-text-primary">{m.name}</span>
              <span className="truncate text-sm leading-sm text-text-secondary">{roleWordOf(m)}</span>
            </span>
          </span>
          <p className="m-0 text-md leading-md text-text-secondary">
            Total Time : <span className="font-semibold tabular-nums text-text-primary">{d ? hoursOf(d.worked) : "—"}</span>
            {working && <span className="text-text-secondary"> so far</span>}
          </p>
        </section>
        {d ? (
          <DayApps d={d} kind={m.workKind} tracking={data.tracking} />
        ) : (
          <div className="flex justify-center py-16">
            <StateCard
              tone="empty"
              icon={<Icon icon={Calendar03Icon} size={32} />}
              title="Nothing tracked on this day"
              body={`${noWorkWordsOf(data.tracking, m, day, data.today, dayWords, data.staff?.world)} Pick another day with the date button.`}
            />
          </div>
        )}
      </div>
    </>
  );
}

/** "Search by assignee": anyone who tracked time that day, as links to their page. */
function AssigneeSearch({
  q,
  onQ,
  day,
  isToday,
  current,
  data,
}: {
  q: string;
  onQ: (q: string) => void;
  day: string;
  isToday: boolean;
  current: string;
  data: ReturnType<typeof useMemberData>;
}) {
  const words = q.trim().toLowerCase();
  const found = React.useMemo(() => {
    if (!words || !data.staff || !data.today) return [];
    const out: { id: string; name: string; role: string }[] = [];
    for (const s of data.staff.members) {
      if (s.id === current) continue;
      const m = data.memberOf(s.id);
      if (!m || !(m.name.toLowerCase().includes(words) || m.id.toLowerCase().includes(words))) continue;
      if (!trackedDayOf(data.tracking, s.id, day, data.today, isToday ? data.nowMin : 0, data.staff?.world)) continue;
      out.push({ id: m.id, name: m.name, role: roleWordOf(m) });
      if (out.length >= 6) break;
    }
    return out;
  }, [words, data, current, day, isToday]);
  return (
    <div className="flex flex-col gap-3 [container-type:inline-size]">
      <SearchInput
        value={q}
        onValueChange={onQ}
        onClear={() => onQ("")}
        placeholder="Search by assignee"
        aria-label="Search by assignee: find someone who tracked time this day"
        containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
      />
      {words && (
        <div role="status" className="flex flex-wrap items-center gap-3">
          {found.length ? (
            found.map((p) => (
              <Link
                key={p.id}
                href={memberAppsHref(p.id, isToday ? undefined : day)}
                onClick={() => onQ("")}
                className={cn(buttonVariants({ hierarchy: "secondary", size: "sm" }), TAP)}
              >
                {p.name}
                <span className="font-regular text-text-secondary">{p.role}</span>
              </Link>
            ))
          ) : (
            <span className="text-md leading-md text-text-secondary">{`Nobody else matching “${q.trim()}” tracked time on ${dayWords(day)}.`}</span>
          )}
        </div>
      )}
    </div>
  );
}

function Loading() {
  return (
    <>
      <PageHeader title={TITLE} />
      <div aria-busy="true" aria-label="Loading apps and sites" className="flex flex-col gap-8">
        <Skeleton className="h-[80px] w-full rounded-xl" />
        <Skeleton className="h-[320px] w-full rounded-xl" />
      </div>
    </>
  );
}

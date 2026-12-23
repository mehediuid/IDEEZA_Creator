"use client";

// Members Manage › Settings › Tracking Individual Member (Figma Super Admin V2 › Settings 1595:75597), in
// the panel's own parts.
// - Breadcrumb Setting › Tracking Individual Member; the title; search "Search by Member Name".
// - The table (freelance DataTable): Member Name (DS Avatar with initials; the Figma's green mark on the
//   avatar = working now, said in words for a screen reader; "In Active" beside someone deactivated) ·
//   Control tracking Status (ON / OFF as DS Badges: green, red) · Action (⋮: Activate Employee · Deactivate
//   Employee · Settings · Delete Employee, the one that can't act now greyed with why). 14 a page (the
//   Figma's rows), names A to Z. Everyone working at IDEEZA today (Finance › Payroll's people, with the
//   Members list's hires, deactivations and deletions).
// - Settings opens the member's own settings page; Activate / Deactivate / Delete ask first and say
//   themselves in a toast with Undo (useStaffActions: the Members list's moves; Delete also ends their
//   Payroll today).
// Departures, as decisions: "Staus" → "Status"; "Active Employee" (the Figma's greyed first row) reads
// "Activate Employee", greyed with why while the member is active; the list pages (the Figma drew 14 rows
// and no pager), shows Skeleton rows while loading, a no-match line with Clear filters, and a DS StateCard
// when nobody is working here.

import * as React from "react";
import { useRouter } from "next/navigation";
import { UserMultipleIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Page, PageHeader, SearchInput, Skeleton, StateCard, type MenuItem } from "@/components/ideeza";
import { DataTable, Pager, type Column } from "@/components/freelance/kit";
import { PostToastProvider } from "@/components/innovations/toast";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { worksOnDay, type StaffMember } from "@/lib/admin/staff";
import { isTrackedOn } from "@/lib/admin/staff-tracking";
import { isWorkingAt, nowMinutes, workDayOf } from "@/lib/admin/work-day";
import { NoMatch, RowMenu, usePagedBy } from "../../nft/nft-parts";
import { useNow, useStaff, useToday, useTrackingStore } from "../use-members";
import { PersonWithPresence } from "./presence";
import { SETTINGS_HREF, memberSettingsHref } from "./setting-parts";
import { useStaffActions } from "./staff-actions";

const TITLE = "Tracking Individual Member";
const TRAIL = <Breadcrumb trail={[{ label: "Setting", href: SETTINGS_HREF }, { label: TITLE }]} />;
const PAGE_SIZE = 14;

export function TrackingList() {
  return (
    <PostToastProvider>
      <Page>
        <Members />
      </Page>
    </PostToastProvider>
  );
}

type Row = { m: StaffMember; tracked: boolean; inactive: boolean; working: boolean };

function Members() {
  const router = useRouter();
  const today = useToday();
  const now = useNow();
  const staff = useStaff(today);
  const tracking = useTrackingStore();
  const actions = useStaffActions(today);
  const [q, setQ] = React.useState("");

  const minute = now === null ? null : nowMinutes(now);
  const { loaded, isDeleted, statusOf } = actions;
  const rows = React.useMemo((): Row[] | null => {
    if (!today || !staff || !tracking.store || !loaded || minute === null) return null;
    const s = tracking.store;
    return staff.members
      .filter((m) => worksOnDay(m, today) && !isDeleted(m.id))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((m) => {
        const day = workDayOf(m.id, today, staff.world);
        const tracked = isTrackedOn(s, m.id, today);
        const inactive = statusOf(m) === "inactive";
        // Working now, as the tracker sees it: nothing is known of someone it doesn't track or who is In Active.
        return { m, tracked, inactive, working: tracked && !inactive && !!day && isWorkingAt(day, minute) };
      });
  }, [today, staff, tracking.store, loaded, isDeleted, statusOf, minute]);
  const listed = React.useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return (rows ?? []).filter((r) => words.every((w) => r.m.name.toLowerCase().includes(w)));
  }, [rows, q]);
  const { page, setPage, pageCount, pageRows } = usePagedBy(listed, q, PAGE_SIZE);

  const columns: Column<Row>[] = [
    {
      key: "name",
      label: "Member Name",
      cell: (r) => (
        <span className="flex min-w-0 items-center gap-4">
          <PersonWithPresence name={r.m.name} working={r.working} />
          {r.inactive && <Badge tone="neutral">In Active</Badge>}
        </span>
      ),
      className: "min-w-[240px]",
    },
    {
      key: "tracking",
      label: "Control tracking Status",
      cell: (r) => <Badge tone={r.tracked ? "success" : "error"}>{r.tracked ? "ON" : "OFF"}</Badge>,
    },
    {
      key: "action",
      label: "Action",
      numeric: true,
      className: "w-[96px]",
      cell: (r) => <RowMenu label={`Actions for ${r.m.name}`} items={menuOf(r.m)} />,
    },
  ];

  function menuOf(m: StaffMember): MenuItem[] {
    const activateHeld = actions.activateHeld(m);
    const deactivateHeld = actions.deactivateHeld(m);
    return [
      { id: "activate", label: "Activate Employee", disabled: !!activateHeld, hint: activateHeld ?? undefined, onSelect: () => actions.askActivate(m) },
      {
        id: "deactivate",
        label: "Deactivate Employee",
        disabled: !!deactivateHeld,
        hint: deactivateHeld ?? undefined,
        onSelect: () => actions.askDeactivate(m),
      },
      { id: "settings", label: "Settings", onSelect: () => router.push(memberSettingsHref(m.id)) },
      { id: "delete", label: "Delete Employee", danger: true, divider: true, onSelect: () => actions.askDelete(m) },
    ];
  }

  return (
    <>
      <PageHeader breadcrumb={TRAIL} title={TITLE} meta={<Badge tone="neutral">Sample staff</Badge>} />
      <div className="flex flex-col gap-8">
        <SearchInput
          value={q}
          onValueChange={setQ}
          onClear={() => setQ("")}
          placeholder="Search by Member Name"
          aria-label="Search by Member Name"
          containerClassName="w-full md:w-[320px]"
        />
        {!rows ? (
          <Rows />
        ) : rows.length === 0 ? (
          <div className="flex justify-center py-24">
            <StateCard
              tone="empty"
              icon={<Icon icon={UserMultipleIcon} size={32} />}
              title="No members to track"
              body="Members show here once they work at IDEEZA."
            />
          </div>
        ) : listed.length > 0 ? (
          <>
            <DataTable<Row> caption="Members and their tracking" columns={columns} rows={pageRows} rowKey={(r) => r.m.id} />
            <Pager page={page} pageCount={pageCount} onChange={setPage} />
          </>
        ) : (
          <NoMatch words={`No members match “${q.trim()}”.`} onClear={() => setQ("")} />
        )}
      </div>
      {actions.dialogs}
    </>
  );
}

export function Rows() {
  return (
    <div aria-busy="true" aria-label="Loading members" className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
      {Array.from({ length: PAGE_SIZE }, (_, i) => (
        <Skeleton key={i} className="h-[20px] w-full rounded-md" />
      ))}
    </div>
  );
}

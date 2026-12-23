"use client";

// Members Manage › Leave Request (Figma Super Admin V2 › Members Manage › Leave, 1542:573471: the list
// 1535:47415, its hover 1538:528835, the three filter menus 1538:530210 / 1538:543322 / 1538:544721, the date
// tooltip 1542:572053, the row menus 1538:546120 / 1538:547544, View details 1538:548956, Delete 1538:550373,
// Reject 1542:568727 and the empty page 1538:528086), in the panel's own parts.
// - Header: "Leave Request", "Sample requests", and a line saying how many wait for a decision.
// - Toolbar as the Figma's: search "Search by employee name"; Leave type (Sick Leave, Casual Leave, Half
//   day, Unpaid Leave) · Status (Pending, Approved, Rejected) · Role type (Admin, Technician, Super
//   Technician, Employee), each one choice as drawn.
// - The table (freelance DataTable): Employee Name (DS Avatar with initials) · Role type · Leave type ·
//   Attachment (Yes / No) · Available leave · Expense leave · Leave Date (a range shows its first day with
//   "…" and the whole range in the DS Tooltip) · Status · ⋮; 14 a page (the Figma's rows); a row opens Leave
//   Request Details (?request=, Back closes it). Newest request first.
// - The requests are Finance › Payroll's leave (lib/admin/staff-leave.ts): approved ones are the leave on the
//   payslips. Available leave = the year's days of that kind left before the request; Expense leave = the
//   days of that kind already taken that year.
// Shared decisions: days in the panel's day form ("8-Sep-2025"); people as DS Avatars with initials;
// every change in a toast with Undo; a held action greyed with why; Skeleton rows while loading; the
// no-match line with Clear filters; the Figma's blank page as a DS StateCard with real words.
// Departures, as decisions:
// - The table's leave words are the filter's four (Sick Leave, Casual Leave, Half day, Unpaid Leave); the
//   Figma's rows also had "Paid leave", "Short Leave" and lower-case forms no filter could find.
// - One name per thing: "Expense leave" (one frame said "Total Expense"), "Role type", "Super Technician".
// - The menu's and dialog's "Rejected" as an action is "Reject"; "Are your sure" → "Are you sure"; the
//   tooltip's "to12-Sep-2025" gets its space.
// - Every row once had the same "14 / 5 / 8-Sep-2025": here each request's own numbers and days.
// - A Rejected row's menu (not drawn): Approve · View Details · Delete. An approved leave whose days have
//   passed can't be rejected (it was taken): greyed with why.
// - Approve happens at once (no confirm drawn) and says itself with Undo; Reject from the details asks the
//   same "Reject Leave Request?" as from the list.
// - The Figma's hidden "+ Add New" stays out (an admin doesn't ask for leave for someone).

import * as React from "react";
import { Calendar03Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { AvatarLabelGroup, Badge, Page, PageHeader, SearchInput, Skeleton, StateCard } from "@/components/ideeza";
import { DataTable, Pager, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { PostToastProvider } from "@/components/innovations/toast";
import { ROLE_TYPES, ROLE_TYPE_WORD, type RoleType } from "@/lib/admin/staff";
import { LEAVE_STATUSES, LEAVE_STATUS_WORD, leaveRequestsOf, type LeaveStatus } from "@/lib/admin/staff-leave";
import { LEAVE_KIND_WORD, type LeaveKind } from "@/lib/admin/work-day";
import {
  LEAVE_KIND_OPTIONS,
  NO_LEAVE_FILTERS,
  dayCountWords,
  filterLeave,
  leaveBalanceOf,
  leaveCountsOf,
  leaveRowsOf,
  type LeaveFilters,
  type LeaveRow,
} from "@/lib/admin/members-leave-settings";
import { initialsOf } from "../../finance/payroll/payroll-parts";
import { NoMatch, RowMenu, useParamInAddress, usePagedBy } from "../../nft/nft-parts";
import { useLeaveStore, useStaff, useToday } from "../use-members";
import { LeaveDetails } from "./leave-details";
import { LeaveDateCell, LeaveStatusBadge, leaveMenuOf, useLeaveActions } from "./leave-parts";

const TITLE = "Leave Request";
const HEADER_META = <Badge tone="neutral">Sample requests</Badge>;
/** The Figma's rows a page. */
const PAGE_SIZE = 14;

export function LeavePage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <LeaveRequests />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

const KIND_OF = new Map(LEAVE_KIND_OPTIONS.map((k) => [LEAVE_KIND_WORD[k], k] as const));
const STATUS_OF = new Map(LEAVE_STATUSES.map((s) => [LEAVE_STATUS_WORD[s], s] as const));
/** The Figma's Role type order. */
const ROLE_ORDER: readonly RoleType[] = ["admin", "technician", "super-technician", "employee"];
const ROLE_OF = new Map(ROLE_TYPES.map((r) => [ROLE_TYPE_WORD[r], r] as const));

function LeaveRequests() {
  const today = useToday();
  const staff = useStaff(today);
  const { store } = useLeaveStore();
  const request = useParamInAddress("request");
  const [filters, setFilters] = React.useState<LeaveFilters>(NO_LEAVE_FILTERS);
  const actions = useLeaveActions(today, { onDeleted: (id) => request.id === id && request.close() });

  const all = React.useMemo(() => (today && staff ? leaveRequestsOf(today, staff.world) : null), [today, staff]);
  const rows = React.useMemo(() => (all && store && staff ? leaveRowsOf(all, store, staff.byId) : null), [all, store, staff]);
  const listed = React.useMemo(() => (rows ? filterLeave(rows, filters) : []), [rows, filters]);
  const counts = React.useMemo(() => (rows ? leaveCountsOf(rows) : null), [rows]);
  const resetKey = `${filters.q}|${filters.kind}|${filters.status}|${filters.role}`;
  const { page, setPage, pageCount, pageRows } = usePagedBy(listed, resetKey, PAGE_SIZE);

  const balanceOf = React.useCallback((x: LeaveRow) => (all && store ? leaveBalanceOf(all, store, x.r) : { used: 0, left: null }), [all, store]);

  const columns = React.useMemo<Column<LeaveRow>[]>(
    () => [
      {
        key: "name",
        label: "Employee Name",
        cell: (x) => {
          const name = x.member?.name ?? x.r.member;
          return <AvatarLabelGroup name={name} initials={initialsOf(name)} size="sm" className="max-w-full" />;
        },
        className: "min-w-[200px]",
      },
      { key: "role", label: "Role type", cell: (x) => <span className="whitespace-nowrap">{x.member ? ROLE_TYPE_WORD[x.member.roleType] : "—"}</span> },
      { key: "kind", label: "Leave type", cell: (x) => <span className="whitespace-nowrap">{LEAVE_KIND_WORD[x.r.kind]}</span> },
      { key: "files", label: "Attachment", cell: (x) => (x.r.attachments > 0 ? "Yes" : "No") },
      {
        key: "left",
        label: "Available leave",
        numeric: true,
        cell: (x) => {
          const b = balanceOf(x);
          return b.left === null ? (
            <span className="whitespace-nowrap text-text-secondary">
              <span aria-hidden>—</span>
              <span className="sr-only">Unpaid leave has no yearly allowance</span>
            </span>
          ) : (
            <span className="tabular-nums">{dayCountWords(b.left)}</span>
          );
        },
      },
      { key: "used", label: "Expense leave", numeric: true, cell: (x) => <span className="tabular-nums">{dayCountWords(balanceOf(x).used)}</span> },
      { key: "date", label: "Leave Date", cell: (x) => <LeaveDateCell r={x.r} /> },
      { key: "status", label: "Status", cell: (x) => <LeaveStatusBadge status={x.status} /> },
    ],
    [balanceOf],
  );

  if (!today) return <Loading />;

  const open = request.id && rows ? (rows.find((x) => x.r.id === request.id) ?? null) : null;
  const manager = open?.r.manager ? (staff?.byId.get(open.r.manager) ?? null) : null;
  const waiting = counts?.pending ?? 0;
  const line = counts
    ? waiting
      ? `${waiting} ${waiting === 1 ? "request waits" : "requests wait"} for your decision.`
      : "No request waits for your decision."
    : undefined;

  return (
    <>
      <PageHeader title={TITLE} description={line} meta={HEADER_META} />
      <div className="flex flex-col gap-8">
        <Toolbar filters={filters} onFilters={setFilters} />
        {!rows ? (
          <Rows />
        ) : rows.length === 0 ? (
          <div className="flex justify-center py-24">
            <StateCard
              tone="empty"
              icon={<Icon icon={Calendar03Icon} size={32} />}
              title="No leave requests yet"
              body="A request shows here once a member asks for leave."
            />
          </div>
        ) : listed.length > 0 ? (
          <>
            <DataTable<LeaveRow>
              caption="Leave requests"
              columns={columns}
              rows={pageRows}
              rowKey={(x) => x.r.id}
              hrefOf={(x) => request.hrefWith(x.r.id)}
              linkScroll={false}
              rowLabel={(x) => `${x.member?.name ?? x.r.member}, ${LEAVE_KIND_WORD[x.r.kind]}, ${LEAVE_STATUS_WORD[x.status]}, leave request details`}
              menuOf={(x) => (
                <RowMenu
                  label={`Actions for ${x.member?.name ?? x.r.member}'s ${LEAVE_KIND_WORD[x.r.kind]}`}
                  items={leaveMenuOf(x, actions.holdOf, {
                    approve: () => actions.approve(x),
                    reject: () => actions.askReject(x),
                    details: () => request.open(x.r.id),
                    remove: () => actions.askDelete(x),
                  })}
                />
              )}
            />
            <Pager page={page} pageCount={pageCount} onChange={setPage} />
          </>
        ) : (
          <NoMatch words={noMatchWords(filters)} onClear={() => setFilters(NO_LEAVE_FILTERS)} />
        )}
      </div>

      {open && (
        <LeaveDetails
          key={open.r.id}
          row={open}
          balance={balanceOf(open)}
          manager={manager}
          covered={actions.covered}
          holdOf={actions.holdOf}
          onApprove={() => actions.approve(open)}
          onReject={() => actions.askReject(open)}
          onClose={request.close}
        />
      )}
      {actions.dialogs}
    </>
  );
}

function noMatchWords(f: LeaveFilters): string {
  const q = f.q.trim();
  const parts = [f.kind ? LEAVE_KIND_WORD[f.kind] : null, f.status ? LEAVE_STATUS_WORD[f.status] : null, f.role ? ROLE_TYPE_WORD[f.role] : null].filter(
    Boolean,
  );
  const which = parts.length ? ` (${parts.join(", ")})` : "";
  return q ? `No leave requests${which} match “${q}”.` : `No leave requests${which} match these filters.`;
}

function Toolbar({ filters, onFilters }: { filters: LeaveFilters; onFilters: (f: LeaveFilters) => void }) {
  return (
    // Search on the left, the three chips on the right; narrower, the chips take their own row.
    <div className="flex flex-wrap items-center justify-between gap-6 [container-type:inline-size]">
      <SearchInput
        value={filters.q}
        onValueChange={(q) => onFilters({ ...filters, q })}
        onClear={() => onFilters({ ...filters, q: "" })}
        placeholder="Search by employee name"
        aria-label="Search by employee name"
        containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
      />
      <div className="flex flex-wrap items-center gap-4">
        <FilterMenu
          name="Leave type"
          mode="one"
          anyLabel="All leave types"
          options={LEAVE_KIND_OPTIONS.map((k) => LEAVE_KIND_WORD[k])}
          value={filters.kind ? LEAVE_KIND_WORD[filters.kind] : null}
          onChange={(v) => onFilters({ ...filters, kind: (v ? KIND_OF.get(v) : undefined) ?? (null as LeaveKind | null) })}
          pickedLabel={(v) => `Leave type · ${v}`}
        />
        <FilterMenu
          name="Status"
          mode="one"
          anyLabel="All statuses"
          options={LEAVE_STATUSES.map((s) => LEAVE_STATUS_WORD[s])}
          value={filters.status ? LEAVE_STATUS_WORD[filters.status] : null}
          onChange={(v) => onFilters({ ...filters, status: (v ? STATUS_OF.get(v) : undefined) ?? (null as LeaveStatus | null) })}
          pickedLabel={(v) => `Status · ${v}`}
        />
        <FilterMenu
          name="Role type"
          mode="one"
          anyLabel="All role types"
          options={ROLE_ORDER.map((r) => ROLE_TYPE_WORD[r])}
          value={filters.role ? ROLE_TYPE_WORD[filters.role] : null}
          onChange={(v) => onFilters({ ...filters, role: (v ? ROLE_OF.get(v) : undefined) ?? null })}
          pickedLabel={(v) => `Role type · ${v}`}
        />
      </div>
    </div>
  );
}

function Rows() {
  return (
    <div aria-busy="true" aria-label="Loading leave requests" className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
      {Array.from({ length: PAGE_SIZE }, (_, i) => (
        <Skeleton key={i} className="h-[20px] w-full rounded-md" />
      ))}
    </div>
  );
}

function Loading() {
  return (
    <>
      <PageHeader title={TITLE} meta={HEADER_META} />
      <div aria-busy="true" aria-label="Loading leave requests" className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-full max-w-[400px] rounded-lg" />
        </div>
        <Rows />
      </div>
    </>
  );
}

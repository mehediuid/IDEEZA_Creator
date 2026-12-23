"use client";

// Members Manage › Members (Figma Super Admin V2 › Members 15554:127610, part A frames 01–10, part B frame
// 27, part C frame 28) in the panel's own parts, laid out as Users › User Management is:
// - PageHeader "Members" with the page's one main action, Add New Member; search ("Search by name", it
//   also finds an e-mail) and the Role type, Department and Status menus (DS SelectMenu, each with an
//   "All …" row to clear it; Department grouped under the Figma's headings, Status listing every status
//   the table shows: the Figma's menu had three of seven). One table (freelance DataTable, ⋮ per row),
//   17 a page as drawn, newest joining first: Name (DS Avatar with the "working now" dot) · Designation ·
//   Role type · Department · Joining date · Status.
// - The people: IDEEZA's staff (Finance › Payroll's people, with the ones Members Manage hired) and the
//   new members on their way in (lib/admin/staff-members.ts). A staff row opens their Profile Details,
//   a new member's row their Review Verification.
// - ⋮ by status, as the Figma draws them (lib/admin/members-list.ts actionsOfRow): Active → View Details ·
//   Edit · Deactivate · Settings · Delete; In Active → the same with Activate (greyed with the day for
//   someone who left IDEEZA); Pending Review, Approved n/N, Invited and Onboarding → Review Verification ·
//   Edit · Delete; Expired → Edit · Delete. Settings opens the person's tracking settings.
// - Deactivate, Activate and Delete ask first (DS ConfirmDialog; the Figma's "Delete Admin?" names the
//   person); Delete on staff means they leave IDEEZA today, so Payroll stops paying them after today (its
//   own record gets the day). Every change says itself in a toast with Undo, both records put back.
// - States the Figma doesn't draw: loading (DS Skeleton rows), nobody matching (a line and Clear filters),
//   nobody at all (the Figma's blank card, its "No any [Contents] found" made a sentence).
// Shared decisions: days in the panel's form ("8-Sep-2099"); badges for the Figma's coloured chips.

import * as React from "react";
import { useRouter } from "next/navigation";
import { MoreVerticalIcon, PlusSignIcon, UserMultipleIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import {
  Button,
  ConfirmDialog,
  Menu,
  Page,
  PageHeader,
  SearchInput,
  SelectMenu,
  Skeleton,
  StateCard,
  type MenuItem,
  type SelectOption,
} from "@/components/ideeza";
import { DataTable, Pager, type Column } from "@/components/freelance/kit";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import type { World } from "@/lib/admin/payroll";
import { dayWords } from "@/lib/admin/payroll-actions";
import { DEPARTMENT_GROUPS, ROLE_TYPES, ROLE_TYPE_WORD, worksOnDay, type RoleType, type StaffMember } from "@/lib/admin/staff";
import {
  LIST_STATUS_WORD,
  STATUS_FILTERS,
  withActivated,
  withDeactivated,
  withDeleted,
  withoutCandidate,
  type Candidate,
  type ListStatus,
} from "@/lib/admin/staff-members";
import {
  NO_LIST_FILTERS,
  ROW_ACTION_WORD,
  actionsOfRow,
  candidateRowOf,
  filterRows,
  isFiltered,
  sortRows,
  staffRowOf,
  type ListFilters,
  type MemberRow,
  type RowAction,
} from "@/lib/admin/members-list";
import { isTrackedOn } from "@/lib/admin/staff-tracking";
import { isWorkingAt, nowMinutes, workDayOf } from "@/lib/admin/work-day";
import { staffStatusOf, useCandidates, useMembersStore, useNow, usePayroll, useStaff, useToday, useTrackingStore } from "../use-members";
import { MemberDialog, type MemberDialogTarget } from "./member-dialog";
import { HELD, MemberAvatar, MemberStatusBadge, TAP, profileHref, trackingHref, verificationHref } from "./list-parts";

/** The Figma's rows a page. */
export const MEMBERS_PER_PAGE = 17;
const TITLE = "Members";

export function MembersPage() {
  return (
    <PostToastProvider>
      <Page>
        <MembersList />
      </Page>
    </PostToastProvider>
  );
}

// ── The people ───────────────────────────────────────────────────────────────

export type MemberData = {
  rows: MemberRow[];
  world: World;
  staffById: Map<string, StaffMember>;
  candidateById: Map<string, Candidate>;
};

/** Everyone on the list, with the admin's record on top. Null until this browser is read. */
export function useMemberRows(): MemberData | null {
  const today = useToday();
  const now = useNow();
  const staff = useStaff(today);
  const members = useMembersStore();
  const candidates = useCandidates(today, now);
  return React.useMemo(() => {
    if (!today || !staff || !candidates || !members.store) return null;
    const s = members.store;
    const staffRows = staff.members
      .filter((m) => !s.deleted[m.id])
      .map((m) => staffRowOf(m, staffStatusOf(s, m, today), s.edits[m.id], s.deactivated[m.id] ?? null, today));
    const newRows = candidates.list.map((c) => candidateRowOf(c, candidates.viewOf(c)));
    return {
      rows: sortRows([...staffRows, ...newRows]),
      world: staff.world,
      staffById: staff.byId,
      candidateById: new Map(candidates.list.map((c) => [c.id, c])),
    };
  }, [today, staff, candidates, members.store]);
}

// ── The table ────────────────────────────────────────────────────────────────

const DASH = <span className="text-text-secondary">—</span>;

function columnsOf(onlineOf: (r: MemberRow) => boolean | null): Column<MemberRow>[] {
  return [
    {
      key: "name",
      label: "Name",
      cell: (r) => (
        <span className="inline-flex min-w-0 max-w-[240px] items-center gap-4">
          <MemberAvatar name={r.name} online={onlineOf(r)} />
          <span className="truncate">{r.name}</span>
        </span>
      ),
    },
    { key: "designation", label: "Designation", cell: (r) => <span className="line-clamp-2 min-w-[96px] max-w-[200px]">{r.designation || "—"}</span> },
    { key: "role", label: "Role type", cell: (r) => <span className="whitespace-nowrap">{ROLE_TYPE_WORD[r.roleType]}</span> },
    {
      key: "department",
      label: "Department",
      cell: (r) => (r.department ? <span className="line-clamp-2 min-w-[96px] max-w-[200px]">{r.department}</span> : DASH),
    },
    { key: "joined", label: "Joining date", cell: (r) => <span className="whitespace-nowrap">{dayWords(r.joined)}</span> },
    { key: "status", label: "Status", cell: (r) => <MemberStatusBadge row={r} /> },
  ];
}

function RowMenu({ row, onAction }: { row: MemberRow; onAction: (a: RowAction) => void }) {
  const items: MenuItem[] = actionsOfRow(row, dayWords).map((a) => ({
    id: a.id,
    label: ROW_ACTION_WORD[a.id],
    hint: a.held ?? undefined,
    disabled: !!a.held,
    danger: a.id === "delete",
    divider: a.id === "delete",
    onSelect: () => onAction(a.id),
  }));
  return (
    <Menu
      label={`Manage ${row.name}`}
      items={items}
      align="end"
      trigger={(props) => (
        <button
          {...props}
          type="button"
          aria-label={`More for ${row.name}`}
          className="relative z-sticky inline-flex size-[32px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary outline-none hover:bg-bg-subtle hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
        >
          <Icon icon={MoreVerticalIcon} size={20} />
        </button>
      )}
    />
  );
}

// ── The page ─────────────────────────────────────────────────────────────────

type Confirm = { kind: "deactivate" | "activate" | "delete"; id: string };

function AddButton({ onClick, hierarchy = "primary" }: { onClick: () => void; hierarchy?: "primary" | "secondary" }) {
  return (
    <Button type="button" hierarchy={hierarchy} size="md" className={TAP} iconLeading={<Icon icon={PlusSignIcon} size={16} />} onClick={onClick}>
      Add New Member
    </Button>
  );
}

function usePagedBy<R>(rows: readonly R[], resetKey: string, size: number) {
  const [page, setPage] = React.useState(1);
  const [key, setKey] = React.useState(resetKey);
  if (key !== resetKey) {
    setKey(resetKey);
    setPage(1);
  }
  const pageCount = Math.max(1, Math.ceil(rows.length / size));
  const p = Math.min(page, pageCount);
  return { page: p, setPage, pageCount, pageRows: rows.slice((p - 1) * size, p * size) };
}

function MembersList() {
  const router = useRouter();
  const today = useToday();
  const now = useNow();
  const members = useMembersStore();
  const payroll = usePayroll();
  const tracking = useTrackingStore().store;
  const toast = usePostToast();
  const data = useMemberRows();
  const [filters, setFilters] = React.useState<ListFilters>(NO_LIST_FILTERS);
  const [dialog, setDialog] = React.useState<MemberDialogTarget | null>(null);
  const [confirm, setConfirm] = React.useState<Confirm | null>(null);

  const rows = React.useMemo(() => data?.rows ?? [], [data]);
  const shown = React.useMemo(() => filterRows(rows, filters), [rows, filters]);
  const { page, setPage, pageCount, pageRows } = usePagedBy(shown, `${filters.q}|${filters.role}|${filters.department}|${filters.status}`, MEMBERS_PER_PAGE);

  const openAdd = () => setDialog({ kind: "add" });
  if (!data || !today || now === null || !members.store) return <Loading />;

  const minute = nowMinutes(now);
  const onlineOf = (r: MemberRow): boolean | null => {
    if (r.kind !== "staff") return null;
    if (!worksOnDay({ joined: r.joined, left: null }, today)) return null;
    if (r.status !== "active") return false;
    if (tracking && !isTrackedOn(tracking, r.id, today)) return false;
    const d = workDayOf(r.id, today, data.world);
    return !!d && isWorkingAt(d, minute);
  };
  const byId = (id: string) => rows.find((r) => r.id === id) ?? null;

  const onAction = (r: MemberRow, a: RowAction) => {
    if (a === "details") router.push(profileHref(r.id));
    else if (a === "verification") router.push(verificationHref(r.id));
    else if (a === "settings") router.push(trackingHref(r.id));
    else if (a === "edit") {
      if (r.kind === "staff") {
        const m = data.staffById.get(r.id);
        if (m) setDialog({ kind: "edit-staff", member: m });
      } else {
        const c = data.candidateById.get(r.id);
        if (c) setDialog({ kind: "edit-new", candidate: c });
      }
    } else setConfirm({ kind: a, id: r.id });
  };

  /** Write a change to the members record (and Payroll's, for a removal), say it, offer Undo of both. */
  const change = (fn: Parameters<typeof members.update>[0], words: string, payrollFn?: Parameters<typeof payroll.update>[0]) => {
    const before = members.store;
    const payBefore = payroll.store;
    if (!before || !members.update(fn)) {
      toast("This browser's storage is full, so the change wasn't saved.");
      return false;
    }
    if (payrollFn && payBefore && !payroll.update(payrollFn)) {
      members.restore(before);
      toast("This browser's storage is full, so the change wasn't saved.");
      return false;
    }
    setConfirm(null);
    toast(words, () => {
      members.restore(before);
      if (payrollFn && payBefore) payroll.restore(payBefore);
    });
    return true;
  };

  const target = confirm ? byId(confirm.id) : null;

  return (
    <>
      {rows.length === 0 ? (
        <>
          <PageHeader title={TITLE} />
          <div className="flex justify-center py-32">
            <StateCard
              tone="empty"
              icon={<Icon icon={UserMultipleIcon} size={32} />}
              title="No members found"
              body="Nobody is on the Members list yet. Add a new member to send them an invitation."
              action={<AddButton onClick={openAdd} hierarchy="secondary" />}
            />
          </div>
        </>
      ) : (
        <>
          <PageHeader title={TITLE} actions={<AddButton onClick={openAdd} />} />
          <div className="flex flex-col gap-8">
            <Toolbar filters={filters} onFilters={setFilters} />
            {shown.length > 0 ? (
              <>
                <DataTable<MemberRow>
                  caption="Members"
                  columns={columnsOf(onlineOf)}
                  rows={pageRows}
                  rowKey={(r) => r.id}
                  hrefOf={(r) => (r.kind === "staff" ? profileHref(r.id) : verificationHref(r.id))}
                  rowLabel={(r) => `${r.name}, ${r.statusWord}, ${r.kind === "staff" ? "open profile" : "open review verification"}`}
                  menuOf={(r) => <RowMenu row={r} onAction={(a) => onAction(r, a)} />}
                />
                <Pager page={page} pageCount={pageCount} onChange={setPage} />
              </>
            ) : (
              <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
                <p className="m-0 text-md leading-md text-text-primary">{noMatchWords(filters)}</p>
                {isFiltered(filters) && (
                  <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setFilters(NO_LIST_FILTERS)}>
                    Clear filters
                  </Button>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {target && confirm?.kind === "deactivate" && (
        <ConfirmDialog
          open
          title={`Deactivate ${target.name}?`}
          confirmLabel="Deactivate"
          tone="primary"
          onCancel={() => setConfirm(null)}
          onConfirm={() => change((s) => withDeactivated(s, target.id, today), `${target.name} is deactivated.`)}
        >
          {`They lose their access to IDEEZA at once and their time stops being tracked. Payroll keeps paying them until they leave. You can activate them again any time.`}
        </ConfirmDialog>
      )}
      {target && confirm?.kind === "activate" && (
        <ConfirmDialog
          open
          title={`Activate ${target.name}?`}
          confirmLabel="Activate"
          tone="primary"
          onCancel={() => setConfirm(null)}
          onConfirm={() => change((s) => withActivated(s, target.id, today), `${target.name} is active again.`)}
        >
          {`They get their access back, with every permission and setting they had${target.deactivatedOn ? `. Deactivated on ${dayWords(target.deactivatedOn)}.` : "."}`}
        </ConfirmDialog>
      )}
      {target && confirm?.kind === "delete" && (
        <ConfirmDialog
          open
          title={`Delete ${target.name}?`}
          confirmLabel="Yes, Delete"
          tone="danger"
          onCancel={() => setConfirm(null)}
          onConfirm={() =>
            target.kind === "staff"
              ? change(
                  (s) => withDeleted(s, target.id, today),
                  target.left ? `${target.name} is off the Members list.` : `${target.name} is off the Members list and leaves IDEEZA today.`,
                  target.left ? undefined : (p) => ({ ...p, left: { ...p.left, [target.id]: today } }),
                )
              : change((s) => withoutCandidate(s, target.id), `${target.name} is off the Members list. Their invitation is cancelled.`)
          }
        >
          {target.kind === "staff"
            ? target.left
              ? `Are you sure you want to delete ${target.name}? They left IDEEZA on ${dayWords(target.left)}; they come off this list.`
              : `Are you sure you want to delete ${target.name}? They leave IDEEZA today: Payroll pays them up to today and stops, and they come off this list.`
            : `Are you sure you want to delete ${target.name}? Their invitation is cancelled and the papers they sent are dropped.`}
        </ConfirmDialog>
      )}
      {dialog && (
        <MemberDialog target={dialog} today={today} rows={rows} onClose={() => setDialog(null)} onDone={() => setFilters(NO_LIST_FILTERS)} />
      )}
    </>
  );
}

function noMatchWords(f: ListFilters): string {
  const q = f.q.trim();
  const parts = [
    f.role ? `of the role type ${ROLE_TYPE_WORD[f.role]}` : null,
    f.department ? `in ${f.department}` : null,
    f.status ? `with the status ${LIST_STATUS_WORD[f.status]}` : null,
  ].filter(Boolean);
  if (q) return `No members match “${q}”${parts.length ? ` ${parts.join(", ")}` : ""}.`;
  return `No members ${parts.join(", ")}.`;
}

// ── Search and the filters ───────────────────────────────────────────────────

const ALL = "all";
const ROLE_OPTIONS: SelectOption[] = [{ value: ALL, label: "All role types" }, ...ROLE_TYPES.map((r) => ({ value: r, label: ROLE_TYPE_WORD[r] }))];
const DEPARTMENT_OPTIONS: SelectOption[] = [
  { value: ALL, label: "All departments" },
  ...DEPARTMENT_GROUPS.flatMap((g) => g.options.map((o) => ({ value: o, label: o, section: g.heading }))),
];
const STATUS_OPTIONS: SelectOption[] = [{ value: ALL, label: "All statuses" }, ...STATUS_FILTERS.map((s) => ({ value: s, label: LIST_STATUS_WORD[s] }))];

function Toolbar({ filters, onFilters }: { filters: ListFilters; onFilters: (f: ListFilters) => void }) {
  const set = <K extends keyof ListFilters>(k: K, v: ListFilters[K]) => onFilters({ ...filters, [k]: v });
  return (
    <div className="flex flex-wrap items-center justify-between gap-6">
      <SearchInput
        value={filters.q}
        onValueChange={(q) => set("q", q)}
        onClear={() => set("q", "")}
        placeholder="Search by name"
        aria-label="Search by name or e-mail"
        containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
      />
      <div className="grid w-full grid-cols-2 gap-4 [&>*:nth-child(3)]:col-span-2 [@container(min-width:560px)]:grid-cols-3 [@container(min-width:560px)]:[&>*:nth-child(3)]:col-span-1 [@container(min-width:1080px)]:flex [@container(min-width:1080px)]:w-auto">
        <SelectMenu
          value={filters.role ?? ALL}
          onChange={(v) => set("role", v === ALL ? null : (v as RoleType))}
          options={ROLE_OPTIONS}
          placeholder="Role type"
          ariaLabel="Role type"
          className="[@container(min-width:1080px)]:w-[192px]"
        />
        <SelectMenu
          value={filters.department ?? ALL}
          onChange={(v) => set("department", v === ALL ? null : v)}
          options={DEPARTMENT_OPTIONS}
          placeholder="Department"
          ariaLabel="Department"
          className="[@container(min-width:1080px)]:w-[216px]"
        />
        <SelectMenu
          value={filters.status ?? ALL}
          onChange={(v) => set("status", v === ALL ? null : (v as ListStatus))}
          options={STATUS_OPTIONS}
          placeholder="Status"
          ariaLabel="Status"
          className="[@container(min-width:1080px)]:w-[184px]"
        />
      </div>
    </div>
  );
}

// ── Loading ──────────────────────────────────────────────────────────────────

function Loading() {
  return (
    <>
      <PageHeader title={TITLE} />
      <div aria-busy="true" aria-label="Loading members" className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-full max-w-[600px] rounded-lg" />
        </div>
        <div className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
          {Array.from({ length: MEMBERS_PER_PAGE }, (_, i) => (
            <Skeleton key={i} className="h-[20px] w-full rounded-md" />
          ))}
        </div>
      </div>
    </>
  );
}

export { HELD };

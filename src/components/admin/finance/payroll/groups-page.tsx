"use client";

// Finance › Payroll › Employee Salaries › Salary Groups Settings (Figma Super Admin V2 › Payroll,
// 6083:129740, frames 19–24), in the panel's own parts:
// - The breadcrumb "Employee Salaries › Salary Groups Settings", the title, "Sample staff", a line saying
//   what a group is, and "Add Salary Group" (the page's one brand fill; the lead's addition: the Figma's
//   only way in was the + inside Edit Salary Details).
// - Toolbar: search (group or component name), the Members chip (All · With members · No members) and
//   Download (PDF · CSV · XLSX of the rows shown).
// - The table (freelance DataTable): Group Name · Group Members (up to 5 DS Avatars and "+n", or "No
//   Members") · Salary Component (first names, "+n", every name in the DS Tooltip) · the pencil (Edit
//   Salary Group) and the trash. A group with members can't be deleted: the trash is greyed with why in
//   the DS Tooltip (the Figma's tooltip meant this). Delete asks first ("Delete this group?").
// - Every change says itself in a toast with Undo.
//
// Departures, as decisions: the Figma's second "Technician" row was the same group drawn twice; it is
// one here. Its trash tooltip ("If the group has no members, then you can delete it") is said the other
// way round, as what to do. A group someone moves to from a later month, or that a designation is
// hired on, is kept as well, with its own reason.

import * as React from "react";
import { Delete02Icon, PencilEdit02Icon, UserGroupIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Avatar, Badge, Button, Page, PageHeader, SearchInput, Skeleton, StateCard } from "@/components/ideeza";
import { DataTable, Pager, usePaged, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { PostToastProvider } from "@/components/innovations/toast";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { employeeIn, monthKeyOf, monthWords, type Employee, type SalaryGroup } from "@/lib/admin/payroll";
import { membersOf, tableFileOf, withGroup, withGroupDeleted, worldOf, type ExportKind, type PayrollStore, firstOpenMonthOf } from "@/lib/admin/payroll-actions";
import type { DayKey } from "@/lib/blog/date-range";
import { ExportMenu, saveFile } from "../income/income-parts";
import { AddGroupDialog, ComponentNames, DeleteGroupDialog, EditGroupDialog, TipIconButton, amountWords } from "./group-dialogs";
import { initialsOf, TAP, usePayrollPage } from "./payroll-parts";
import { SALARIES_HREF, addComponent, createGroup, LoadingRows } from "./salaries-page";

const TITLE = "Salary Groups Settings";
const HEADER_META = <Badge tone="neutral">Sample staff</Badge>;
const TRAIL = <Breadcrumb trail={[{ label: "Employee Salaries", href: SALARIES_HREF }, { label: TITLE }]} />;

export function GroupsPage() {
  return (
    <PostToastProvider>
      <Page>
        <Groups />
      </Page>
    </PostToastProvider>
  );
}

// ── Rows ─────────────────────────────────────────────────────────────────────

export type GroupRow = { group: SalaryGroup; members: Employee[] };
export type MembersFilter = "all" | "with" | "none";
const MEMBERS_WORD = { with: "With members", none: "No members" } as const;

export function groupRowsOf(s: PayrollStore, today: DayKey): GroupRow[] {
  return worldOf(s).groups.map((group) => ({ group, members: membersOf(s, group.id, today) }));
}

/** Search reads the group's name and its components' names. */
export function filterGroups(rows: readonly GroupRow[], q: string, members: MembersFilter): GroupRow[] {
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return rows.filter((r) => {
    if (members === "with" && r.members.length === 0) return false;
    if (members === "none" && r.members.length > 0) return false;
    const hay = `${r.group.name} ${r.group.components.map((c) => c.name).join(" ")}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

/** Why a group can't be deleted now, or null: people are in it, someone moves to it from a later month, or
 *  a designation is hired on it. */
export function deleteHeldOf(s: PayrollStore, r: GroupRow, today: DayKey): string | null {
  if (r.members.length > 0) return "A group with members can't be deleted. Move its people to another group first.";
  const now = monthKeyOf(today);
  const later = s.salaries.find((x) => x.group === r.group.id && x.from > now);
  if (later) return `${employeeIn(worldOf(s), later.employee)?.name ?? "Someone"} moves to this group from ${monthWords(later.from)}. Move them to another group first.`;
  const role = worldOf(s).roles.find((x) => x.group === r.group.id);
  if (role) return `New ${role.name} hires are paid on this group, so it stays.`;
  return null;
}

/** Up to 5 DS Avatars, overlapping, and "+n" (the Figma's), or "No Members". Initials (not the Figma's
 *  photos) overlap by 4 px only, so each one's two letters stay whole. */
function MemberStack({ members }: { members: readonly Employee[] }) {
  if (!members.length) return <span className="whitespace-nowrap text-text-tertiary">No Members</span>;
  const shown = members.slice(0, 5);
  const more = members.length - shown.length;
  const names = shown.map((m) => m.name).join(", ");
  return (
    <span className="inline-flex items-center">
      <span aria-hidden className="inline-flex items-center">
        {shown.map((m, i) => (
          <Avatar key={m.id} initials={initialsOf(m.name)} size="xs" className={i ? "-ml-1 ring-2 ring-bg-surface" : "ring-2 ring-bg-surface"} />
        ))}
      </span>
      {more > 0 && (
        <Badge tone="neutral" className="ml-3">
          {`+${more.toLocaleString("en-US")}`}
        </Badge>
      )}
      <span className="sr-only">{`${members.length.toLocaleString("en-US")} ${members.length === 1 ? "member" : "members"}: ${names}${more ? ` and ${more} more` : ""}`}</span>
    </span>
  );
}

// ── The page ─────────────────────────────────────────────────────────────────

type Dialog = { kind: "add" } | { kind: "edit"; row: GroupRow } | { kind: "delete"; row: GroupRow };

function Groups() {
  const { store, today, toast, change } = usePayrollPage();
  const [q, setQ] = React.useState("");
  const [members, setMembers] = React.useState<MembersFilter>("all");
  const [dialog, setDialog] = React.useState<Dialog | null>(null);

  const all = React.useMemo(() => (store && today ? groupRowsOf(store, today) : null), [store, today]);
  const shown = React.useMemo(() => (all ? filterGroups(all, q, members) : []), [all, q, members]);
  const { page, setPage, pageCount, pageRows } = usePaged(shown, `${q}|${members}`);

  if (!store || !today || !all) return <Loading />;

  const filtered = q.trim() !== "" || members !== "all";
  const columns: Column<GroupRow>[] = [
    { key: "name", label: "Group Name", cell: (r) => <span className="font-medium">{r.group.name}</span>, className: "min-w-[160px]" },
    { key: "members", label: "Group Members", cell: (r) => <MemberStack members={r.members} /> },
    {
      key: "components",
      label: "Salary Component",
      // Two names whole and "+n" (every name in its tooltip), never a third cut mid-word.
      cell: (r) => <ComponentNames names={r.group.components.map((c) => c.name)} max={2} />,
      className: "max-w-[360px]",
    },
  ];

  const download = (kind: ExportKind) => {
    const name = `ideeza-salary-groups-${today}.${kind}`;
    const rows = shown.map((r) => [r.group.name, r.members.length, r.group.components.map((c) => `${c.name} (${amountWords(c)})`).join(", ")]);
    saveFile(tableFileOf(["Group Name", "Group Members", "Salary Component"], rows, kind, TITLE, [130, 80, 430]), kind, name);
    toast(`${name} is downloading: ${shown.length} ${shown.length === 1 ? "group" : "groups"}.`);
  };

  return (
    <>
      <PageHeader
        breadcrumb={TRAIL}
        title={TITLE}
        description="What each salary group pays: its allowances and its deductions. A person's group is set in Edit Salary Details."
        meta={HEADER_META}
        actions={
          <Button type="button" hierarchy="primary" size="md" className={TAP} onClick={() => setDialog({ kind: "add" })}>
            Add Salary Group
          </Button>
        }
      />
      <div className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6 [container-type:inline-size]">
          <SearchInput
            value={q}
            onValueChange={setQ}
            onClear={() => setQ("")}
            placeholder="Search..."
            aria-label="Search by group or salary component"
            containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
          />
          <div className="flex flex-wrap items-center gap-4">
            <FilterMenu
              name="Members"
              mode="one"
              anyLabel="All"
              options={[MEMBERS_WORD.with, MEMBERS_WORD.none]}
              value={members === "all" ? null : MEMBERS_WORD[members]}
              onChange={(v) => setMembers(v === MEMBERS_WORD.with ? "with" : v === MEMBERS_WORD.none ? "none" : "all")}
              pickedLabel={(v) => `Members · ${v}`}
            />
            <ExportMenu label="Download the salary groups shown" onExport={download} disabled={shown.length === 0} />
          </div>
        </div>

        {all.length === 0 ? (
          <div className="flex justify-center py-24">
            <StateCard
              tone="empty"
              icon={<Icon icon={UserGroupIcon} size={32} />}
              title="No salary groups yet"
              body="A salary group holds the allowances and deductions its people are paid with. Add the first one."
            />
          </div>
        ) : shown.length > 0 ? (
          <>
            <DataTable<GroupRow>
              caption="Salary groups"
              columns={columns}
              rows={pageRows}
              rowKey={(r) => r.group.id}
              menuOf={(r) => (
                <span className="inline-flex items-center gap-2">
                  <TipIconButton
                    icon={<Icon icon={PencilEdit02Icon} size={16} />}
                    label={`Edit the ${r.group.name} group`}
                    onPress={() => setDialog({ kind: "edit", row: r })}
                  />
                  <TipIconButton
                    icon={<Icon icon={Delete02Icon} size={16} />}
                    label={`Delete the ${r.group.name} group`}
                    held={deleteHeldOf(store, r, today)}
                    onPress={() => setDialog({ kind: "delete", row: r })}
                  />
                </span>
              )}
            />
            <Pager page={page} pageCount={pageCount} onChange={setPage} />
          </>
        ) : (
          <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
            <p className="m-0 text-md leading-md text-text-primary">
              {q.trim()
                ? `No salary group matches “${q.trim()}”${members !== "all" ? `, ${MEMBERS_WORD[members].toLowerCase()}` : ""}.`
                : `No salary group ${members === "with" ? "has members" : "is without members"}.`}
            </p>
            {filtered && (
              <Button
                type="button"
                hierarchy="secondary"
                size="md"
                className={TAP}
                onClick={() => {
                  setQ("");
                  setMembers("all");
                }}
              >
                Clear filters
              </Button>
            )}
          </div>
        )}
      </div>

      {dialog?.kind === "add" && (
        <AddGroupDialog
          store={store}
          onClose={() => setDialog(null)}
          onAddComponent={(c) => addComponent(change, c)}
          onCreate={(name, components) => {
            const ok = !!createGroup(change, store, name, components);
            if (ok) setDialog(null);
            return ok;
          }}
        />
      )}
      {dialog?.kind === "edit" && (
        <EditGroupDialog
          key={dialog.row.group.id}
          store={store}
          group={dialog.row.group}
          members={dialog.row.members.length}
          onClose={() => setDialog(null)}
          onUpdate={(g) => {
            const ok = change((s) => withGroup(s, g, firstOpenMonthOf(s, "", today)), `The ${g.name} salary group is updated. Payslips not paid yet follow it.`);
            if (ok) setDialog(null);
            return ok;
          }}
        />
      )}
      {dialog?.kind === "delete" && (
        <DeleteGroupDialog
          group={dialog.row.group}
          onCancel={() => setDialog(null)}
          onConfirm={() => {
            const g = dialog.row.group;
            if (change((s) => withGroupDeleted(s, g.id), `The ${g.name} salary group is deleted.`)) setDialog(null);
          }}
        />
      )}
    </>
  );
}

// ── Loading ──────────────────────────────────────────────────────────────────

function Loading() {
  return (
    <>
      <PageHeader breadcrumb={TRAIL} title={TITLE} meta={HEADER_META} />
      <div className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-[160px] rounded-lg" />
        </div>
        <LoadingRows label="Loading salary groups" />
      </div>
    </>
  );
}

"use client";

// Finance › Payroll › Employee Salaries (Figma Super Admin V2 › Payroll, 6083:129740, frames 01–03), in the
// panel's own parts:
// - Header: "Employee Salaries", "Sample staff", a line saying how many work here, how many have left and
//   that it is what each person is paid this month; "Settings" (secondary) opens Salary Groups Settings.
// - Toolbar as the Figma's: search (name, designation, salary group), the Status chip (All · Active ·
//   Inactive) and Download (PDF · CSV · XLSX of the rows shown).
// - The table (freelance DataTable), rows from employeeRowsOf: Name (the designation under it) · Salary
//   Group · Salary Component (first names, "+n", every name in the DS Tooltip) · Basic Salary · Net Salary
//   · Status · the pencil. 10 a page, the people working here first (A–Z), then the ones who left (the
//   latest first); DS Skeleton rows while this browser is read; the no-match line with Clear filters.
// - The pencil opens Edit Salary Details (salary-dialog.tsx). Someone who left: the pencil greyed with why.
//
// The lead's decisions here (1, 8, 9, 10): one money form, "$1,234.50", and one day form, "9-Apr-2026";
// Status is Active / Inactive, someone inactive has left IDEEZA ("Left 9-Apr-2026" under the badge);
// someone hired who hasn't started yet reads Joining ("Joins 4-Jan-2027") and isn't counted as working;
// a salary edit counts from the first payslip not yet paid; each change is said in a toast with Undo.
// Departures, as decisions: the Figma drew "Admin Manager" under every name and the same four components
// on every row; here each person's own designation and their group's components. The Figma's Status
// chip read "All"; here it names its filter, "Status", as every list in the panel does.

import * as React from "react";
import Link from "next/link";
import { PencilEdit02Icon, UserMultiple02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, buttonVariants, Page, PageHeader, SearchInput, Skeleton, StateCard } from "@/components/ideeza";
import { DataTable, Pager, usePaged, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { PostToastProvider } from "@/components/innovations/toast";
import { centsWords } from "@/lib/admin/journal";
import { monthKeyOf, monthWords, type Component } from "@/lib/admin/payroll";
import {
  dayWords,
  employeeRowsOf,
  groupIdOf,
  tableFileOf,
  withComponent,
  withGroup,
  withSalary,
  type EmployeeRow,
  type ExportKind,
  type PayrollStore,
} from "@/lib/admin/payroll-actions";
import type { DayKey } from "@/lib/blog/date-range";
import { cn } from "@/lib/utils";
import { ExportMenu, saveFile } from "../income/income-parts";
import { ComponentNames, TipIconButton } from "./group-dialogs";
import { CentsText, StaffCell, TAP, usePayrollPage } from "./payroll-parts";
import { EditSalaryDialog } from "./salary-dialog";

export const SALARIES_HREF = "/admin/finance/payroll/salaries";
export const GROUPS_HREF = "/admin/finance/payroll/salaries/groups";
const TITLE = "Employee Salaries";
const HEADER_META = <Badge tone="neutral">Sample staff</Badge>;

export function SalariesPage() {
  return (
    <PostToastProvider>
      <Page>
        <Salaries />
      </Page>
    </PostToastProvider>
  );
}

// ── Rows ─────────────────────────────────────────────────────────────────────

export type SalaryStatus = "all" | "active" | "inactive";
const STATUS_WORD = { active: "Active", inactive: "Inactive", joining: "Joining" } as const;

const STATUS_RANK = { active: 0, joining: 1, inactive: 2 } as const;
/** The people working here first (A–Z), then the ones still to join, then the ones who left, the latest first. */
export function orderedRows(rows: readonly EmployeeRow[]): EmployeeRow[] {
  return [...rows].sort((a, b) => {
    if (a.status !== b.status) return STATUS_RANK[a.status] - STATUS_RANK[b.status];
    if (a.status === "inactive") return (b.employee.left ?? "").localeCompare(a.employee.left ?? "");
    return a.employee.name.localeCompare(b.employee.name);
  });
}

/** Search reads the name, the designation and the salary group. */
export function filterRows(rows: readonly EmployeeRow[], q: string, status: SalaryStatus): EmployeeRow[] {
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return rows.filter((r) => {
    if (status !== "all" && r.status !== status) return false;
    const hay = `${r.employee.name} ${r.designation} ${r.groupName}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

/** Why someone's salary can't be edited: they left IDEEZA. */
export const editHeldOf = (r: EmployeeRow): string | null =>
  r.status === "inactive" && r.employee.left ? `${r.employee.name} left IDEEZA on ${dayWords(r.employee.left)}, so their salary can't change.` : null;

function StatusCell({ r, today }: { r: EmployeeRow; today: DayKey }) {
  const left = r.employee.left;
  const note = r.status === "joining" ? `Joins ${dayWords(r.employee.joined)}` : left ? (r.status === "inactive" ? `Left ${dayWords(left)}` : left >= today ? `Leaves ${dayWords(left)}` : null) : null;
  return (
    <span className="inline-flex flex-col items-end gap-2 [@container(min-width:720px)]:items-start">
      <Badge tone={r.status === "active" ? "success" : "neutral"}>{STATUS_WORD[r.status]}</Badge>
      {note && <span className="whitespace-nowrap text-sm leading-sm text-text-secondary">{note}</span>}
    </span>
  );
}

// ── The page ─────────────────────────────────────────────────────────────────

function Salaries() {
  const { store, today, toast, change } = usePayrollPage();
  const [q, setQ] = React.useState("");
  const [status, setStatus] = React.useState<SalaryStatus>("all");
  const [editing, setEditing] = React.useState<EmployeeRow | null>(null);

  const all = React.useMemo(() => (store && today ? orderedRows(employeeRowsOf(store, today)) : null), [store, today]);
  const shown = React.useMemo(() => (all ? filterRows(all, q, status) : []), [all, q, status]);
  const { page, setPage, pageCount, pageRows } = usePaged(shown, `${q}|${status}`);

  if (!store || !today || !all) return <Loading />;

  const working = all.filter((r) => r.status === "active").length;
  const left = all.filter((r) => r.status === "inactive").length;
  const filtered = q.trim() !== "" || status !== "all";

  const columns: Column<EmployeeRow>[] = [
    { key: "name", label: "Name", cell: (r) => <StaffCell name={r.employee.name} sub={r.designation} />, className: "min-w-[200px] max-w-[260px]" },
    { key: "group", label: "Salary Group", cell: (r) => <span className="whitespace-nowrap">{r.groupName}</span> },
    // One name whole and "+n" for the rest (every name in its tooltip): three names cut mid-word read as noise,
    // and the narrower column keeps the Edit pencil on screen at a laptop's width.
    { key: "components", label: "Salary Component", cell: (r) => <ComponentNames names={r.components} max={1} />, className: "max-w-[240px]" },
    { key: "basic", label: "Basic Salary", numeric: true, cell: (r) => <CentsText cents={r.basic} /> },
    { key: "net", label: "Net Salary", numeric: true, cell: (r) => <CentsText cents={r.net} /> },
    { key: "status", label: "Status", cell: (r) => <StatusCell r={r} today={today} /> },
  ];

  const download = (kind: ExportKind) => {
    const name = `ideeza-employee-salaries-${today}.${kind}`;
    const money = (c: number) => (kind === "pdf" ? centsWords(c) : c / 100);
    const rows = shown.map((r) => [
      r.employee.name,
      r.designation,
      r.groupName,
      r.components.join(", "),
      money(r.basic),
      money(r.net),
      r.status === "inactive" && r.employee.left ? `Inactive, left ${dayWords(r.employee.left)}` : STATUS_WORD[r.status],
    ]);
    const heads = ["Name", "Designation", "Salary Group", "Salary Component", "Basic Salary", "Net Salary", "Status"];
    saveFile(tableFileOf(heads, rows, kind, `${TITLE} · ${monthWords(monthKeyOf(today))}`, [120, 120, 80, 170, 70, 70, 90]), kind, name);
    toast(`${name} is downloading: ${shown.length.toLocaleString("en-US")} ${shown.length === 1 ? "person" : "people"}.`);
  };

  return (
    <>
      <PageHeader
        title={TITLE}
        description={`${working.toLocaleString("en-US")} people work here, ${left.toLocaleString("en-US")} have left · what each person is paid this month`}
        meta={HEADER_META}
        actions={
          <Link href={GROUPS_HREF} className={cn(buttonVariants({ hierarchy: "secondary", size: "md" }), TAP)}>
            Settings
          </Link>
        }
      />
      <div className="flex flex-col gap-8">
        <Toolbar q={q} onQ={setQ} status={status} onStatus={setStatus} canDownload={shown.length > 0} onDownload={download} />
        {all.length === 0 ? (
          <div className="flex justify-center py-24">
            <StateCard
              tone="empty"
              icon={<Icon icon={UserMultiple02Icon} size={32} />}
              title="No staff yet"
              body="IDEEZA's people and their salaries show here once someone joins."
            />
          </div>
        ) : shown.length > 0 ? (
          <>
            <DataTable<EmployeeRow>
              caption="Employee salaries"
              columns={columns}
              rows={pageRows}
              rowKey={(r) => r.employee.id}
              menuOf={(r) => (
                <TipIconButton
                  icon={<Icon icon={PencilEdit02Icon} size={16} />}
                  label={`Edit ${r.employee.name}'s salary`}
                  held={editHeldOf(r)}
                  onPress={() => setEditing(r)}
                />
              )}
            />
            <Pager page={page} pageCount={pageCount} onChange={setPage} />
          </>
        ) : (
          <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
            <p className="m-0 text-md leading-md text-text-primary">{noMatchWords(q, status)}</p>
            {filtered && (
              <Button
                type="button"
                hierarchy="secondary"
                size="md"
                className={TAP}
                onClick={() => {
                  setQ("");
                  setStatus("all");
                }}
              >
                Clear filters
              </Button>
            )}
          </div>
        )}
      </div>

      {editing && (
        <EditSalaryDialog
          key={editing.employee.id}
          row={editing}
          store={store}
          today={today}
          onClose={() => setEditing(null)}
          onSave={(edit) => {
            const ok = change((s) => withSalary(s, edit), `${editing.employee.name}'s salary is updated from the ${monthWords(edit.from)} payslip.`);
            if (ok) setEditing(null);
            return ok;
          }}
          onCreateGroup={(name, components) => createGroup(change, store, name, components)}
          onAddComponent={(c) => addComponent(change, c)}
        />
      )}
    </>
  );
}

type Change = ReturnType<typeof usePayrollPage>["change"];

/** Add New Salary Group's Create: the group, said in a toast with Undo; its id, or null if not saved. A
 *  new id each time (seq moves on), so a deleted group's id never comes back. */
export function createGroup(change: Change, store: PayrollStore, name: string, components: Component[]): string | null {
  const id = groupIdOf(name, store);
  const ok = change((s) => ({ ...withGroup(s, { id, name, components }), seq: Math.max(s.seq, store.seq) + 1 }), `The ${name} salary group is created.`);
  return ok ? id : null;
}

/** Add New Salary Component's Create: into the library, said in a toast with Undo. */
export const addComponent = (change: Change, c: Component) => change((s) => withComponent(s, c), `${c.name} is added to the salary components.`);

function noMatchWords(q: string, status: SalaryStatus): string {
  const who = status === "active" ? "No one working here" : status === "inactive" ? "No one who left" : "No one";
  return q.trim() ? `${who} matches “${q.trim()}”.` : `${who} to show.`;
}

// ── Search, Status, Download ─────────────────────────────────────────────────

function Toolbar({
  q,
  onQ,
  status,
  onStatus,
  canDownload,
  onDownload,
}: {
  q: string;
  onQ: (q: string) => void;
  status: SalaryStatus;
  onStatus: (s: SalaryStatus) => void;
  canDownload: boolean;
  onDownload: (kind: ExportKind) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-6 [container-type:inline-size]">
      <SearchInput
        value={q}
        onValueChange={onQ}
        onClear={() => onQ("")}
        placeholder="Search..."
        aria-label="Search by name, designation or salary group"
        containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
      />
      <div className="flex flex-wrap items-center gap-4">
        <FilterMenu
          name="Status"
          mode="one"
          anyLabel="All"
          options={[STATUS_WORD.active, STATUS_WORD.inactive]}
          value={status === "all" ? null : STATUS_WORD[status]}
          onChange={(v) => onStatus(v === STATUS_WORD.active ? "active" : v === STATUS_WORD.inactive ? "inactive" : "all")}
          pickedLabel={(v) => `Status · ${v}`}
        />
        <ExportMenu label="Download the salaries shown" onExport={onDownload} disabled={!canDownload} />
      </div>
    </div>
  );
}

// ── Loading ──────────────────────────────────────────────────────────────────

export function LoadingRows({ label }: { label: string }) {
  return (
    <div aria-busy="true" aria-label={label} className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
      {Array.from({ length: 10 }, (_, i) => (
        <Skeleton key={i} className="h-[20px] w-full rounded-md" />
      ))}
    </div>
  );
}

function Loading() {
  return (
    <>
      <PageHeader title={TITLE} meta={HEADER_META} />
      <div className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-[160px] rounded-lg" />
        </div>
        <LoadingRows label="Loading employee salaries" />
      </div>
    </>
  );
}

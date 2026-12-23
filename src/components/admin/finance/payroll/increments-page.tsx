"use client";

// Finance › Payroll › Incr & Promotion (Figma Super Admin V2 › "Payroll", 6083:129740: the list 5888:331530,
// its Filter Dropdown 5891:335277 and Three dot menu 5891:333827; Delete 5913:287532): every change to
// someone's pay or designation, in the panel's own parts (lib/admin/payroll.ts, payroll-actions.ts).
//
// - Header: "Increment & Promotion" (the Figma's page title; the sidebar row is "Incr & Promotion"), the
//   line under it saying what it lists and how many, "Sample changes".
// - Toolbar as the Figma's: Search (a name or a designation) on the left; the Type filter (All and the six
//   types, one at a time), "+ Add New" (the page's one brand fill) and Download (PDF · CSV · XLSX of the rows
//   shown) on the right.
// - The table (freelance DataTable): Name (the person, their designation now under it) · Type (the list's
//   short words) · Date ("Upcoming" under a date after today) · Current Designation · New Designation ·
//   Annual CTC · ⋮ View Details · Edit · Payroll Slip · Delete. Newest first, 10 a page; a row opens View
//   Details (?change=<id>, Back closes); DS Skeleton rows while loading, the no-match line with Clear filters,
//   a DS StateCard when there is no change at all.
// - Add New / Edit: change-form.tsx. View Details: change-details.tsx. Delete: a DS ConfirmDialog.
//   Every change is said in a toast with Undo.
//
// The lead's decisions (1, 7, 8, 10 of the Payroll brief):
// - One money form ("$40,000.00") and one day form ("24-Apr-2026"); words fixed from the Figma ("XLSX").
// - The column "Promoted Designation" is "New Designation": it holds demotions too.
// - A change dated in a month already paid can't be edited or deleted (greyed with changeLockOf's words);
//   "Add a new change instead".
// - Payroll Slip (no Figma frame): downloads the payslip of the change's month as a one-page PDF; greyed
//   with why while that month's payroll isn't generated.

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChartIncreaseIcon, Delete02Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { DataTable, Pager, usePaged, type Column } from "@/components/freelance/kit";
import { Badge, Button, ConfirmDialog, Page, PageHeader, SearchInput, Skeleton, StateCard } from "@/components/ideeza";
import { PostToastProvider } from "@/components/innovations/toast";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { CHANGE_TYPES, CHANGE_WORD, employeeIn, monthKeyOf, monthWords, worksIn, type Change, type ChangeType } from "@/lib/admin/payroll";
import {
  changeLockOf,
  changesShownOf,
  dayWords,
  effectWordsOf,
  employeeRowsOf,
  isGenerated,
  payslipNameOf,
  payslipPdfOf,
  slipOfChange,
  tableFileOf,
  withChange,
  withChangeDeleted,
  type ExportKind,
  type PayrollStore,
  worldOf,
} from "@/lib/admin/payroll-actions";
import type { DayKey } from "@/lib/blog/date-range";
import { ExportMenu, saveFile } from "../income/income-parts";
import { ChangeDetails } from "./change-details";
import { ChangeFormDialog } from "./change-form";
import { CentsText, ChangeBadge, RowMenu, StaffCell, TAP, usePayrollPage } from "./payroll-parts";

const TITLE = "Increment & Promotion";
const HEADER_META = <Badge tone="neutral">Sample changes</Badge>;

export function IncrementsPage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <Increments />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

// ── Rows ─────────────────────────────────────────────────────────────────────

type Row = { c: Change; name: string; now: string };
type Action = "view" | "edit" | "slip" | "delete";

const nameOf = (s: PayrollStore, id: string) => employeeIn(worldOf(s), id)?.name ?? id;
const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

/** Why Payroll Slip waits, or null: the change's month has no payslip for them yet. */
export function slipHeldOf(store: PayrollStore, c: Change, today: DayKey): string | null {
  const m = monthKeyOf(c.date);
  const e = employeeIn(worldOf(store), c.employee);
  if (!isGenerated(store, m, today)) return `The ${monthWords(m)} payslip isn't generated yet.`;
  if (!e || !worksIn(e, m) || store.months[m]?.deleted.includes(c.employee)) return `${nameOf(store, c.employee)} has no ${monthWords(m)} payslip.`;
  return null;
}

/** A row matches the search by the person's name, their designation now, or the designations it names. */
export function matchesChange(r: Row, q: string): boolean {
  const t = q.trim().toLowerCase();
  if (!t) return true;
  return [r.name, r.now, r.c.from, r.c.to ?? ""].some((w) => w.toLowerCase().includes(t));
}

const COLUMNS: readonly Column<Row>[] = [
  { key: "name", label: "Name", cell: (r) => <StaffCell name={r.name} sub={r.now} />, className: "min-w-[200px] max-w-[260px]" },
  { key: "type", label: "Type", cell: (r) => <ChangeBadge type={r.c.type} /> },
  { key: "date", label: "Date", cell: (r) => <DateWords c={r.c} /> },
  { key: "from", label: "Current Designation", cell: (r) => r.c.from },
  { key: "to", label: "New Designation", cell: (r) => r.c.to ?? <span className="text-text-tertiary">–</span> },
  { key: "ctc", label: "Annual CTC", numeric: true, cell: (r) => <CentsText cents={r.c.ctc} /> },
];

const TodayContext = React.createContext<DayKey | null>(null);

/** "24-Apr-2026", with "Upcoming" under a date after today. */
export function DateWords({ c }: { c: Change }) {
  const today = React.useContext(TodayContext);
  return (
    <span className="flex flex-col gap-1">
      <span className="whitespace-nowrap tabular-nums">{dayWords(c.date)}</span>
      {today && c.date > today && <span className="text-sm leading-sm text-text-tertiary">Upcoming</span>}
    </span>
  );
}

// ── The page ─────────────────────────────────────────────────────────────────

type Filters = { q: string; type: ChangeType | null };
const NO_FILTERS: Filters = { q: "", type: null };
const TYPE_OF = new Map(CHANGE_TYPES.map((t) => [CHANGE_WORD[t], t] as const));

function Increments() {
  const { store, today, toast, change } = usePayrollPage();
  const details = useChangeInAddress();
  const [filters, setFilters] = React.useState<Filters>(NO_FILTERS);
  const [form, setForm] = React.useState<{ editing: Change | null } | null>(null);
  const [deleting, setDeleting] = React.useState<Change | null>(null);

  const designationOf = React.useMemo(
    () => (store && today ? new Map(employeeRowsOf(store, today).map((r) => [r.employee.id, r.designation])) : null),
    [store, today],
  );
  const rows = React.useMemo<Row[] | null>(
    () => (store && designationOf ? changesShownOf(store).map((c) => ({ c, name: nameOf(store, c.employee), now: designationOf.get(c.employee) ?? c.from })) : null),
    [store, designationOf],
  );
  const shown = React.useMemo(
    () => (rows ? rows.filter((r) => (!filters.type || r.c.type === filters.type) && matchesChange(r, filters.q)) : []),
    [rows, filters],
  );
  const { page, setPage, pageCount, pageRows } = usePaged(shown, `${filters.q}|${filters.type}`);

  if (!store || !today || !rows || !designationOf) return <Loading />;

  const opened = details.id ? (rows.find((r) => r.c.id === details.id) ?? null) : null;
  const upcoming = rows.filter((r) => r.c.date > today).length;
  const filtered = filters.q.trim() !== "" || filters.type !== null;

  const act = (r: Row, a: Action) => {
    if (a === "view") return details.open(r.c.id);
    if (a === "edit") return setForm({ editing: r.c });
    if (a === "delete") return setDeleting(r.c);
    const slip = slipOfChange(store, r.c, today);
    if (!slip) return;
    const name = payslipNameOf(slip);
    saveFile(payslipPdfOf(slip), "pdf", name);
    toast(`${name} is downloading: ${r.name}'s ${monthWords(slip.month)} payslip.`);
  };

  const download = (kind: ExportKind) => {
    const heads = ["Name", "Designation now", "Type", "Date", "Current Designation", "New Designation", "Annual CTC"];
    const body = shown.map((r) => [
      r.name,
      r.now,
      CHANGE_WORD[r.c.type],
      dayWords(r.c.date),
      r.c.from,
      r.c.to ?? "",
      kind === "pdf" ? `$${(r.c.ctc / 100).toFixed(2)}` : r.c.ctc / 100,
    ]);
    const name = `ideeza-increments-and-promotions-${today}.${kind}`;
    saveFile(tableFileOf(heads, body, kind, TITLE, [110, 110, 100, 70, 110, 110, 80]), kind, name);
    toast(`${name} is downloading: ${plural(shown.length, "change")}.`);
  };

  const save = (c: Change, isNew: boolean) => {
    const name = nameOf(store, c.employee);
    const ok = change((s) => withChange(s, c), `${CHANGE_WORD[c.type]} ${isNew ? "added" : "updated"} for ${name}. ${effectWordsOf(c)}`);
    if (ok) setForm(null);
    return ok;
  };

  return (
    <TodayContext.Provider value={today}>
      <PageHeader
        title={TITLE}
        description={`Every change to pay or designation, newest first · ${plural(rows.length, "change")}${upcoming ? `, ${upcoming.toLocaleString("en-US")} upcoming` : ""}`}
        meta={HEADER_META}
      />
      <div className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6 [container-type:inline-size]">
          <SearchInput
            value={filters.q}
            onValueChange={(q) => setFilters((f) => ({ ...f, q }))}
            onClear={() => setFilters((f) => ({ ...f, q: "" }))}
            placeholder="Search..."
            aria-label="Search by name or designation"
            containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
          />
          <div className="flex flex-wrap items-center gap-4">
            <FilterMenu
              name="Type"
              mode="one"
              anyLabel="All"
              options={CHANGE_TYPES.map((t) => CHANGE_WORD[t])}
              value={filters.type ? CHANGE_WORD[filters.type] : null}
              onChange={(v) => setFilters((f) => ({ ...f, type: (v ? TYPE_OF.get(v) : undefined) ?? null }))}
              pickedLabel={(v) => `Type · ${v}`}
            />
            <Button
              type="button"
              hierarchy="primary"
              size="md"
              className={TAP}
              iconLeading={<Icon icon={PlusSignIcon} size={16} />}
              onClick={() => setForm({ editing: null })}
            >
              Add New
            </Button>
            <ExportMenu label="Download the changes shown" onExport={download} disabled={shown.length === 0} />
          </div>
        </div>

        {rows.length === 0 ? (
          <div className="flex justify-center py-24">
            <StateCard
              tone="empty"
              icon={<Icon icon={ChartIncreaseIcon} size={32} />}
              title="No increments or promotions yet"
              body="A change to someone's pay or designation shows here once it is added."
            />
          </div>
        ) : shown.length > 0 ? (
          <>
            <DataTable<Row>
              caption="Increments and promotions"
              columns={COLUMNS}
              rows={pageRows}
              rowKey={(r) => r.c.id}
              hrefOf={(r) => details.hrefWith(r.c.id)}
              linkScroll={false}
              rowLabel={(r) => `${r.name}, ${CHANGE_WORD[r.c.type]}, ${dayWords(r.c.date)}, view details`}
              menuOf={(r) => {
                const lock = changeLockOf(store, r.c, today);
                return (
                  <RowMenu<Action>
                    label={`More for ${r.name}'s ${CHANGE_WORD[r.c.type].toLowerCase()} on ${dayWords(r.c.date)}`}
                    items={[
                      { id: "view", label: "View Details" },
                      { id: "edit", label: "Edit", held: lock },
                      { id: "slip", label: "Payroll Slip", held: slipHeldOf(store, r.c, today) },
                      { id: "delete", label: "Delete", held: lock, danger: true },
                    ]}
                    onAction={(a) => act(r, a)}
                  />
                );
              }}
            />
            <Pager page={page} pageCount={pageCount} onChange={setPage} />
          </>
        ) : (
          <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
            <p className="m-0 text-md leading-md text-text-primary">{noMatchWords(filters)}</p>
            {filtered && (
              <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setFilters(NO_FILTERS)}>
                Clear filters
              </Button>
            )}
          </div>
        )}
      </div>

      {opened && <ChangeDetails key={opened.c.id} c={opened.c} name={opened.name} now={opened.now} today={today} onClose={details.close} />}

      {form && (
        <ChangeFormDialog
          key={form.editing?.id ?? "new"}
          store={store}
          today={today}
          editing={form.editing}
          designationOf={designationOf}
          onClose={() => setForm(null)}
          onSave={save}
          onDesignation={change}
        />
      )}

      <ConfirmDialog
        open={!!deleting}
        title={deleting ? `Delete this ${CHANGE_WORD[deleting.type]}?` : "Delete this change?"}
        confirmLabel="Yes, Delete"
        tone="danger"
        icon={Delete02Icon}
        onConfirm={() => {
          if (!deleting) return;
          const c = deleting;
          const ok = change((s) => withChangeDeleted(s, c.id), `${CHANGE_WORD[c.type]} deleted: ${nameOf(store, c.employee)}, ${dayWords(c.date)}.`);
          if (ok && details.id === c.id) details.close();
          setDeleting(null);
        }}
        onCancel={() => setDeleting(null)}
      >
        {deleting
          ? `Are you sure you want to delete ${nameOf(store, deleting.employee)}'s ${CHANGE_WORD[deleting.type].toLowerCase()} on ${dayWords(deleting.date)}? ${
              deleting.applyCtc || deleting.applyDesignation
                ? `Their payslips from ${monthWords(monthKeyOf(deleting.date))} go back to what they had before.`
                : ""
            }`.trim()
          : ""}
      </ConfirmDialog>
    </TodayContext.Provider>
  );
}

function noMatchWords(f: Filters): string {
  const q = f.q.trim();
  const what = f.type ? `No ${CHANGE_WORD[f.type].toLowerCase()} changes` : "No changes";
  return q ? `${what} match “${q}”.` : `${what} yet.`;
}

/** ?change=<id> opens a row's View Details (Back closes it); closing goes back when this page opened it,
 *  else drops it in place (as Income Sources' ?tx=). */
function useChangeInAddress() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const id = search.get("change");
  const [seenWithout, setSeenWithout] = React.useState(!id);
  if (!id && !seenWithout) setSeenWithout(true);
  const openedHere = !!id && seenWithout;
  const hrefWith = React.useCallback(
    (changeId: string | null) => {
      const sp = new URLSearchParams(search.toString());
      if (changeId) sp.set("change", changeId);
      else sp.delete("change");
      const qs = sp.toString();
      return qs ? `${pathname}?${qs}` : pathname;
    },
    [pathname, search],
  );
  return {
    id,
    hrefWith,
    open: (changeId: string) => router.push(hrefWith(changeId), { scroll: false }),
    close: () => (openedHere ? router.back() : router.replace(hrefWith(null), { scroll: false })),
  };
}

// ── Loading (the panel's loading rows) ───────────────────────────────────────

function Rows() {
  return (
    <div aria-busy="true" aria-label="Loading increments and promotions" className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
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
      <div aria-busy="true" aria-label="Loading increments and promotions" className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
        </div>
        <Rows />
      </div>
    </>
  );
}

"use client";

// Finance › Payroll › Payroll (Figma Super Admin V2 › "Payroll", 6083:129740, its top row): a month's
// payslips, in the panel's own parts.
// - Header: "Payroll", "Sample staff", and a line naming the month shown, how many payslips it has and the
//   net they come to (lib/admin/payroll-actions.ts monthSlipsOf).
// - Toolbar as the Figma's: Search (name, designation, department or payslip ID) · All departments ▾ (the 9
//   departments) · Month ▾ (every payroll month since launch, newest first, with its year; opens on the month
//   we're in; kept in the address as ?month=YYYY-MM) · Generate (the page's one brand fill) · Download
//   (PDF · CSV · XLSX of the rows shown).
// - The table (freelance DataTable): Name (with the designation under it) · Department · Net Salary · Month ·
//   Payment Date · Status · ⋮ View Details · Edit · Payroll Slip · Delete; 10 a page; a row opens View
//   Details (?slip=<employee>, Back closes); DS Skeleton rows while it loads; the no-match line with Clear
//   filters.
// The lead's decisions (and this page's own where the Figma draws nothing):
// 1. One money form ("$1,234.50") and one day form ("24-Apr-2026"). Words fixed: "Summary", "XLSX", "All
//    departments", "Are you sure…".
// 2. Every month that ended was paid by the books on its last day: its payslips are Paid, and Edit and
//    Delete are greyed with why (slipLockOf). The month we're in waits for Generate.
// 3. Generate (no frame) opens "Generate payroll" (generate-dialog.tsx); greyed with why when the month
//    can't be generated (generateBlockOf: paid already, generated already).
// 4. Payroll Slip (no frame) downloads the payslip as a one-page PDF (payslipPdfOf).
// 10. Every change is said in a toast with Undo; a control that can't act now is greyed with why.
// - A month not generated yet shows a DS StateCard "No payroll for <Month> yet" in the table's place: the
//   Figma's two empty frames (the blank page and the empty table, with one sentence) become one, with
//   the toolbar kept so the month can be changed and Generate pressed. No second brand button in the card.
// - The Month menu names the year (the Figma's had none) and has no "All": a payroll is a month's.
// - Delete Payslip? names whose payslip and which month (the Figma's didn't), and says it can be made again
//   only by generating the month anew (the toast has Undo).

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Delete02Icon, Invoice01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, ConfirmDialog, Page, PageHeader, SearchInput, Skeleton, StateCard } from "@/components/ideeza";
import { DataTable, Pager, usePaged, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { PostToastProvider } from "@/components/innovations/toast";
import { centsWords } from "@/lib/admin/journal";
import { DEPARTMENTS, isMonthKey, monthKeyOf, monthWords, payrollMonthsOf, type MonthKey } from "@/lib/admin/payroll";
import {
  SLIP_STATUS_WORD,
  dayWords,
  generateBlockOf,
  monthSlipsOf,
  payslipNameOf,
  payslipPdfOf,
  slipLockOf,
  tableFileOf,
  withGenerated,
  withSlipDeleted,
  type ExportKind,
  type ShownSlip,
} from "@/lib/admin/payroll-actions";
import type { DayKey } from "@/lib/blog/date-range";
import { ExportMenu, saveFile } from "../income/income-parts";
import { EditPayrollDialog, HeldButton } from "./edit-payroll";
import { GenerateDialog, payslipsWords } from "./generate-dialog";
import { CentsText, RowMenu, SlipStatusBadge, StaffCell, TAP, usePayrollPage, type RowAction } from "./payroll-parts";
import { PayslipDetails } from "./payslip-details";

const TITLE = "Payroll";
const HEADER_META = <Badge tone="neutral">Sample staff</Badge>;
const ALL_DEPARTMENTS = "All departments";

export function PayslipsPage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <Payslips />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

// ── The table ────────────────────────────────────────────────────────────────

const COLUMNS: readonly Column<ShownSlip>[] = [
  { key: "name", label: "Name", cell: (x) => <StaffCell name={x.name} sub={x.designation} />, className: "min-w-[200px] max-w-[260px]" },
  { key: "department", label: "Department", cell: (x) => x.department },
  { key: "net", label: "Net Salary", numeric: true, cell: (x) => <CentsText cents={x.net} /> },
  { key: "month", label: "Month", cell: (x) => <span className="whitespace-nowrap">{monthWords(x.month)}</span> },
  {
    key: "paid",
    label: "Payment Date",
    cell: (x) =>
      x.paidOn ? <span className="whitespace-nowrap tabular-nums">{dayWords(x.paidOn as DayKey)}</span> : <span className="text-text-tertiary">–</span>,
  },
  { key: "status", label: "Status", cell: (x) => <SlipStatusBadge status={x.status} /> },
];

type Action = "details" | "edit" | "slip" | "delete";

/** The Figma's four, in its order; Edit and Delete greyed with why on a paid payslip. */
export function slipMenuOf(x: ShownSlip): RowAction<Action>[] {
  const lock = slipLockOf(x);
  return [
    { id: "details", label: "View Details" },
    { id: "edit", label: "Edit", held: lock },
    { id: "slip", label: "Payroll Slip" },
    { id: "delete", label: "Delete", held: lock, danger: true },
  ];
}

/** Search: the name, designation, department or payslip ID. */
export function matchesSlip(x: ShownSlip, q: string, department: string | null): boolean {
  if (department && x.department !== department) return false;
  const t = q.trim().toLowerCase();
  if (!t) return true;
  return [x.name, x.designation, x.department, x.id].some((w) => w.toLowerCase().includes(t));
}

// ── The month and the open payslip, in the address ──────────────────────────

function useAddress(months: readonly MonthKey[], current: MonthKey | null) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const asked = search.get("month");
  const month = current && isMonthKey(asked) && months.includes(asked) ? asked : current;
  const slip = search.get("slip");
  const [seenWithout, setSeenWithout] = React.useState(!slip);
  if (!slip && !seenWithout) setSeenWithout(true);
  const openedHere = !!slip && seenWithout;
  const hrefWith = React.useCallback(
    (patch: { month?: MonthKey | null; slip?: string | null; generate?: null }) => {
      const sp = new URLSearchParams(search.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v === undefined) continue;
        if (v === null) sp.delete(k);
        else sp.set(k, v);
      }
      const qs = sp.toString();
      return qs ? `${pathname}?${qs}` : pathname;
    },
    [pathname, search],
  );
  const doneGenerate = React.useCallback(() => router.replace(hrefWith({ generate: null }), { scroll: false }), [router, hrefWith]);
  return {
    month,
    slip,
    generate: search.get("generate") === "1",
    doneGenerate,
    hrefWith,
    setMonth: (m: MonthKey) => router.replace(hrefWith({ month: m === current ? null : m, slip: null }), { scroll: false }),
    open: (employee: string) => router.push(hrefWith({ slip: employee }), { scroll: false }),
    close: () => (openedHere ? router.back() : router.replace(hrefWith({ slip: null }), { scroll: false })),
  };
}

// ── The page ─────────────────────────────────────────────────────────────────

type Layer = { t: "edit"; x: ShownSlip } | { t: "delete"; x: ShownSlip } | { t: "generate" } | null;

function Payslips() {
  const { store, today, change, toast } = usePayrollPage();
  const current = today ? monthKeyOf(today) : null;
  const months = React.useMemo(() => (today ? payrollMonthsOf(today) : []), [today]);
  const address = useAddress(months, current);
  const month = address.month;
  const [q, setQ] = React.useState("");
  const [department, setDepartment] = React.useState<string | null>(null);
  const [layer, setLayer] = React.useState<Layer>(null);
  // Finance Analytics' Quick Start › Generate payroll (?generate=1) opens the dialog when the month can be
  // generated; closing it cleans the address, so a reload doesn't open it again.
  const closeGenerate = () => {
    setLayer(null);
    if (address.generate) address.doneGenerate();
  };

  // undefined while loading; null when the month hasn't been generated.
  const slips = React.useMemo(() => (store && today && month ? monthSlipsOf(store, month, today) : undefined), [store, today, month]);
  const shown = React.useMemo(() => (slips ? slips.filter((x) => matchesSlip(x, q, department)) : []), [slips, q, department]);
  const { page, setPage, pageCount, pageRows } = usePaged(shown, `${month}|${q}|${department}`);
  const open = address.slip && slips ? (slips.find((x) => x.employee === address.slip) ?? null) : null;

  if (!today || !month) return <Loading />;

  const filtered = q.trim() !== "" || department !== null;
  const block = store ? generateBlockOf(store, month, today) : "Loading the payroll.";

  const act = (x: ShownSlip, a: Action) => {
    if (a === "details") address.open(x.employee);
    else if (a === "slip") {
      const name = payslipNameOf(x);
      saveFile(payslipPdfOf(x), "pdf", name);
      toast(`${name} is downloading.`);
    } else if (!slipLockOf(x)) setLayer({ t: a, x });
  };

  const download = (kind: ExportKind) => {
    const heads = ["Name", "Designation", "Department", "Payslip ID", "Net Salary", "Month", "Payment Date", "Status"];
    const rows = shown.map((x) => [
      x.name,
      x.designation,
      x.department,
      x.id,
      centsWords(x.net),
      monthWords(x.month),
      x.paidOn ? dayWords(x.paidOn as DayKey) : "–",
      SLIP_STATUS_WORD[x.status],
    ]);
    const name = `ideeza-payroll-${month}${department ? `-${department.toLowerCase().replace(/[^a-z0-9]+/g, "-")}` : ""}.${kind}`;
    saveFile(tableFileOf(heads, rows, kind, `IDEEZA · Payroll · ${monthWords(month)}`, [120, 120, 110, 80, 80, 80, 80, 60]), kind, name);
    toast(`${name} is downloading: ${payslipsWords(shown.length)}.`);
  };

  const generate = () => {
    closeGenerate();
    change((s) => withGenerated(s, month, Date.now()), `Generated the payroll for ${monthWords(month)}.`);
  };

  const remove = (x: ShownSlip) => {
    setLayer(null);
    change((s) => withSlipDeleted(s, x.month, x.employee), `Deleted ${x.name}'s payslip for ${monthWords(x.month)}.`);
  };

  return (
    <>
      <PageHeader title={TITLE} description={headerLineOf(month, slips)} meta={HEADER_META} />
      <div className="flex flex-col gap-8">
        <Toolbar
          q={q}
          onQ={setQ}
          department={department}
          onDepartment={setDepartment}
          month={month}
          months={months}
          current={current as MonthKey}
          onMonth={address.setMonth}
          block={block}
          onGenerate={() => setLayer({ t: "generate" })}
          canDownload={!!slips && shown.length > 0}
          onDownload={download}
        />
        {slips === undefined ? (
          <Rows />
        ) : slips === null ? (
          <div className="flex justify-center py-24">
            <StateCard
              tone="empty"
              icon={<Icon icon={Invoice01Icon} size={32} />}
              title={`No payroll for ${monthWords(month)} yet`}
              body="Generate it to make each employee's payslip for the month."
            />
          </div>
        ) : shown.length > 0 ? (
          <>
            <DataTable<ShownSlip>
              caption={`Payslips for ${monthWords(month)}`}
              columns={COLUMNS}
              rows={pageRows}
              rowKey={(x) => x.id}
              hrefOf={(x) => address.hrefWith({ slip: x.employee })}
              linkScroll={false}
              rowLabel={(x) => `${x.name}, ${x.designation}, ${centsWords(x.net)} net, ${SLIP_STATUS_WORD[x.status]}, view details`}
              menuOf={(x) => <RowMenu<Action> label={`More for ${x.name}'s payslip`} items={slipMenuOf(x)} onAction={(a) => act(x, a)} />}
            />
            <Pager page={page} pageCount={pageCount} onChange={setPage} />
          </>
        ) : (
          <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
            <p className="m-0 text-md leading-md text-text-primary">{noMatchWords(q, department, month)}</p>
            {filtered && (
              <Button
                type="button"
                hierarchy="secondary"
                size="md"
                className={TAP}
                onClick={() => {
                  setQ("");
                  setDepartment(null);
                }}
              >
                Clear filters
              </Button>
            )}
          </div>
        )}
      </div>

      {open && <PayslipDetails key={open.id} x={open} onClose={address.close} covered={!!layer} />}
      {layer?.t === "edit" && <EditPayrollDialog key={layer.x.id} x={layer.x} onClose={() => setLayer(null)} />}
      {(layer?.t === "generate" || address.generate) && store && !block && <GenerateDialog store={store} month={month} onGenerate={generate} onClose={closeGenerate} />}
      <ConfirmDialog
        open={layer?.t === "delete"}
        title="Delete payslip?"
        confirmLabel="Yes, Delete"
        icon={Delete02Icon}
        onConfirm={() => layer?.t === "delete" && remove(layer.x)}
        onCancel={() => setLayer(null)}
      >
        {layer?.t === "delete"
          ? `Are you sure you want to delete ${layer.x.name}'s payslip for ${monthWords(layer.x.month)}? It comes off this month's payroll and won't be paid.`
          : ""}
      </ConfirmDialog>
    </>
  );
}

/** "December 2026 · 300 payslips · $412,345.50 net" / "December 2026 · not generated yet". */
function headerLineOf(month: MonthKey, slips: ShownSlip[] | null | undefined): string {
  const words = monthWords(month);
  if (slips === undefined) return words;
  if (slips === null) return `${words} · not generated yet`;
  return `${words} · ${payslipsWords(slips.length)} · ${centsWords(slips.reduce((a, x) => a + x.net, 0))} net`;
}

function noMatchWords(q: string, department: string | null, month: MonthKey): string {
  const t = q.trim();
  const where = department ? ` in ${department}` : "";
  if (t) return `No payslips${where} match “${t}” in ${monthWords(month)}.`;
  return `No payslips${where} in ${monthWords(month)}.`;
}

// ── Search, All departments, Month, Generate, Download ───────────────────────

function Toolbar({
  q,
  onQ,
  department,
  onDepartment,
  month,
  months,
  current,
  onMonth,
  block,
  onGenerate,
  canDownload,
  onDownload,
}: {
  q: string;
  onQ: (q: string) => void;
  department: string | null;
  onDepartment: (d: string | null) => void;
  month: MonthKey;
  months: readonly MonthKey[];
  current: MonthKey;
  onMonth: (m: MonthKey) => void;
  block: string | null;
  onGenerate: () => void;
  canDownload: boolean;
  onDownload: (kind: ExportKind) => void;
}) {
  const byWords = React.useMemo(() => new Map(months.map((m) => [monthWords(m), m] as const)), [months]);
  return (
    // Search on the left, the chips, Generate and Download on the right; narrower, they take their own row.
    <div className="flex flex-wrap items-center justify-between gap-6 [container-type:inline-size]">
      <SearchInput
        value={q}
        onValueChange={onQ}
        onClear={() => onQ("")}
        placeholder="Search..."
        aria-label="Search by name, designation, department or payslip ID"
        containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
      />
      <div className="flex flex-wrap items-center gap-4">
        {/* The two chips name what they show ("UX Design", "December 2026"); Generate and Download stay together. */}
        <FilterMenu
          name={ALL_DEPARTMENTS}
          mode="one"
          anyLabel={ALL_DEPARTMENTS}
          options={DEPARTMENTS}
          value={department}
          onChange={onDepartment}
          pickedLabel={(v) => v}
        />
        {/* The month we're in is where the list opens; any other is picked (and tinted, as a filter that narrows). */}
        <FilterMenu
          name={monthWords(current)}
          mode="one"
          anyLabel={monthWords(current)}
          options={months.filter((m) => m !== current).map(monthWords)}
          value={month === current ? null : monthWords(month)}
          onChange={(v) => onMonth((v ? byWords.get(v) : undefined) ?? current)}
          pickedLabel={(v) => v}
        />
        <div className="flex items-center gap-4">
          <HeldButton held={block} onPress={onGenerate}>
            Generate
          </HeldButton>
          <ExportMenu label="Download the payslips shown" onExport={onDownload} disabled={!canDownload} />
        </div>
      </div>
    </div>
  );
}

// ── Loading (the panel's loading rows) ───────────────────────────────────────

function Rows() {
  return (
    <div aria-busy="true" aria-label="Loading payslips" className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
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
      <div aria-busy="true" aria-label="Loading payroll" className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-full max-w-[560px] rounded-lg" />
        </div>
        <Rows />
      </div>
    </>
  );
}

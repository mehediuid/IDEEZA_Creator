"use client";

// Finance › Income Sources › Premium Parts (Figma Super Admin V2 › "Premium parts earning", 7540:137507):
// every premium part and Agile Module a creator bought for a project's board, in the panel's parts.
// - Header: the menu's name, a line saying what it lists and the days shown, "Sample payments".
// - Two totals for the period (the Figma's two cards): the purchases that went through and how many items
//   they held; what IDEEZA kept from them (IDEEZA sells them, so the whole price, less refunds).
// - Toolbar as the Figma's: "Search by part name" (also a buyer, their email, a project or a transaction
//   id); Element type ▾; the period (Finance's Select Time, kept in the address: the Figma's "Monthly"
//   chip and its separate Date Range are this one pill, opening on This month); Status ▾ (All · Success ·
//   Failed · Refunded); the Download icon (PDF · CSV · XLSX of the purchases the filters leave).
// - The table (freelance DataTable): User Name, Project Name, Quantity, Element type, Total price (red
//   when it failed, grey with a minus when it went back), Payment Method, Note (cut, the whole note on
//   hover or focus), Date, Status (a failed one's own reason on hover), ⋮ View Details · Add Note ·
//   Download Invoice · Refund on a payment that went through. 10 a page. A row opens its Transaction
//   Details (?tx=, Back closes it; part-details.tsx), which leads to the buyer's Purchase History.
// - Loading rows while the purchases are worked out; the no-match line with Clear filters; a state card
//   when the period has none.
// Prototype only: lib/admin/income.ts (the purchases), lib/admin/income-actions.ts (the admin's record).

import * as React from "react";
import { CpuIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Page, PageHeader, SearchInput, Skeleton, StateCard } from "@/components/ideeza";
import { DataTable, Pager, StatCards, usePaged, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { useHoverTip } from "@/components/blog/list/hover-tip";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import { comparedOf, rangeOf, type Period } from "@/lib/admin/dashboard-data";
import { FINANCE_PERIODS, FINANCE_RANGE_LABEL } from "@/lib/admin/finance-data";
import { ELEMENT_TYPES, TX_STATUS_WORD, personOf, type ElementType, type IncomeSource, type TxStatus } from "@/lib/admin/income";
import {
  NO_TX_FILTERS,
  centsWords,
  countWords,
  dateWords,
  exportFileOf,
  exportNameOf,
  filterTx,
  totalsOf,
  type ExportKind,
  type ShownTx,
  type TxAction,
  periodLineOf,
  earningIn,
} from "@/lib/admin/income-actions";
import type { DayKey, DayRange } from "@/lib/blog/date-range";
import { PeriodPill, usePeriodInAddress, useToday } from "../../dashboard/period";
import { adminHref } from "../../nav";
import { AmountText, ExportMenu, MethodText, PersonCell, TxMenu, TxStatusBadge, saveFile, useTxActions, useTxInAddress } from "./income-parts";
import { PartDetails } from "./part-details";
import { TxDetails } from "./tx-details";
import { useIncome, useIncomeRows } from "./use-income";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const SOURCES: readonly IncomeSource[] = ["parts"];

export const PARTS_HREF = adminHref("finance/income-sources/premium-parts");

export type PartRow = Extract<ShownTx, { source: "parts" }>;

// ── Filters ──────────────────────────────────────────────────────────────────

export type PartFilters = { q: string; element: ElementType | "all"; status: TxStatus | "all" };
export const NO_PART_FILTERS: PartFilters = { q: "", element: "all", status: "all" };
export const STATUSES: readonly TxStatus[] = ["success", "failed", "refunded"];
const STATUS_OF = new Map(STATUSES.map((s) => [TX_STATUS_WORD[s], s] as const));
const ELEMENT_OF = new Map(ELEMENT_TYPES.map((e) => [e as string, e] as const));

/** The purchases the search and the menus leave. Premium Parts has no Archive (the Report's archive of
 *  a purchase doesn't take it off this page). */
export function filterParts(rows: readonly PartRow[], f: PartFilters): PartRow[] {
  const listed = rows.map((x) => (x.archived ? { ...x, archived: false } : x));
  return filterTx(listed, { ...NO_TX_FILTERS, q: f.q, status: f.status, element: f.element }) as PartRow[];
}
export const partsFiltered = (f: PartFilters) => f.q.trim() !== "" || f.element !== "all" || f.status !== "all";

/** "No Agile Module purchases match “relay”, with the status Failed, in This month." */
export function noMatchWords(f: PartFilters, when: string | null): string {
  const q = f.q.trim();
  const what = f.element === "all" ? "purchases" : `${f.element} purchases`;
  const parts = [f.status !== "all" ? `with the status ${TX_STATUS_WORD[f.status]}` : null, when ? `in ${when}` : null].filter(Boolean);
  if (q) return `No ${what} match “${q}”${parts.length ? `, ${parts.join(", ")}` : ""}.`;
  return `No ${what}${parts.length ? ` ${parts.join(", ")}` : ""}.`;
}

/** The days shown: the choice's name and its days ("This month: 01 Dec 2026 – 31 Dec 2026"). */
export function rangeWordsOf(period: Period, range: DayRange, today: DayKey): string {
  const name = period.span === "range" ? null : (FINANCE_PERIODS.find((c) => c.span === period.span)?.label ?? null);
  return periodLineOf(name, range, today);
}

// ── Cells ────────────────────────────────────────────────────────────────────

/** A note cut to its cell, the whole note in the DS Tooltip on hover or focus; "None" when there is none. */
export function NoteCell({ note }: { note: string | null }) {
  const { setAnchor, show, hide, node } = useHoverTip(note ?? "", "center", { wrap: true });
  if (!note) return <span className="text-text-tertiary">None</span>;
  return (
    <span
      ref={setAnchor}
      tabIndex={0}
      onPointerEnter={show}
      onPointerLeave={() => hide()}
      onFocus={show}
      onBlur={() => hide(true)}
      className="relative z-sticky inline-flex max-w-[160px] rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
    >
      <span className="truncate">{note}</span>
      {node}
    </span>
  );
}

const ProjectText = ({ x }: { x: PartRow }) => <span className="block max-w-[200px] truncate [@container(min-width:720px)_and_(max-width:1119.98px)]:max-w-[128px]">{x.project}</span>;

/** The columns both Premium Parts tables share (the buyer's history leaves User Name out). */
export const PART_COLUMNS: readonly Column<PartRow>[] = [
  { key: "project", label: "Project Name", cell: (x) => <ProjectText x={x} /> },
  { key: "quantity", label: "Quantity", numeric: true, cell: (x) => countWords(x.items.length) },
  { key: "element", label: "Element type", cell: (x) => <span className="whitespace-nowrap">{x.element}</span> },
  { key: "total", label: "Total price", numeric: true, cell: (x) => <AmountText x={x} cents={x.amount} /> },
  { key: "method", label: "Payment Method", cell: (x) => <MethodText m={x.method} /> },
  { key: "note", label: "Note", cell: (x) => <NoteCell note={x.note} /> },
  { key: "date", label: "Date", cell: (x) => <span className="whitespace-nowrap tabular-nums">{dateWords(x.day)}</span> },
  { key: "status", label: "Status", cell: (x) => <TxStatusBadge x={x} /> },
];

const COLUMNS: readonly Column<PartRow>[] = [{ key: "user", label: "User Name", cell: (x) => <PersonCell person={personOf(x.person)} /> }, ...PART_COLUMNS];

/** A row's name for its link: who bought what, for how much, how it stands. */
export const rowLabelOf = (x: PartRow) =>
  `${personOf(x.person).name}, ${countWords(x.items.length)} ${x.element === "Part" ? (x.items.length === 1 ? "part" : "parts") : x.items.length === 1 ? "Agile Module" : "Agile Modules"} for ${x.project}, ${centsWords(x.amount)}, ${TX_STATUS_WORD[x.shown]}, view details`;

// ── The page ─────────────────────────────────────────────────────────────────

export function PremiumPartsPage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <PremiumParts />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

const TITLE = "Premium Parts";
const LEAD = "The premium parts and Agile Modules creators bought for their projects";

function PremiumParts() {
  const today = useToday();
  const toast = usePostToast();
  const { store } = useIncome();
  const [period, setPeriod] = usePeriodInAddress("month");
  const [filters, setFilters] = React.useState<PartFilters>(NO_PART_FILTERS);
  const range = React.useMemo(() => (today ? rangeOf(period, today) : null), [period, today]);
  const rows = useIncomeRows(SOURCES, range, today, store) as PartRow[] | null;
  const shown = React.useMemo(() => (rows ? filterParts(rows, filters) : []), [rows, filters]);
  const { page, setPage, pageCount, pageRows } = usePaged(shown, `${filters.q}|${filters.element}|${filters.status}|${range?.from}|${range?.to}`);
  const tx = useTxInAddress(store, today);
  const { act, dialogs } = useTxActions({ rows, today, onDetails: (x) => tx.open(x.id) });

  const totals = React.useMemo(() => {
    if (!rows || !today) return null;
    const t = totalsOf(rows);
    const items = rows.reduce((a, x) => a + (x.shown === "success" ? x.items.length : 0), 0);
    // Refunds made in these days are taken off, as the Report and Finance Analytics take them.
    const { now } = comparedOf(period, today);
    return { ...t, kept: earningIn("parts", now, today, store), items };
  }, [rows, period, today, store]);

  const when = today && range ? rangeWordsOf(period, range, today) : null;

  const header = <PageHeader title={TITLE} description={when ? `${LEAD} · ${when}` : `${LEAD}.`} meta={<Badge tone="neutral">Sample payments</Badge>} />;
  if (!today || !range) return <Loading />;

  const download = (kind: ExportKind) => {
    const name = exportNameOf("parts", today, kind);
    saveFile(exportFileOf(shown, "parts", kind, range, today), kind, name);
    toast(`${name} is downloading: ${countWords(shown.length)} ${shown.length === 1 ? "purchase" : "purchases"}.`);
  };

  const cards = [
    {
      label: "Total Part & Agile Module Sales",
      value: totals ? countWords(totals.success) : <Skeleton className="h-[28px] w-[96px] rounded-md" />,
      note: totals ? `${countWords(totals.items)} ${totals.items === 1 ? "item" : "items"} bought` : undefined,
    },
    {
      label: "Total Sales Amount",
      value: totals ? centsWords(totals.kept) : <Skeleton className="h-[28px] w-[128px] rounded-md" />,
      note: "What IDEEZA kept, after refunds",
    },
  ];

  return (
    <>
      {header}
      <div className="flex flex-col gap-10">
        {/* Two cards side by side, as the Figma draws them (StatCards keeps three columns for two). */}
        <div className="[@container(min-width:560px)]:[&>dl]:grid-cols-2">
          <StatCards items={cards} />
        </div>
        <div className="flex flex-col gap-8">
          <Toolbar
            filters={filters}
            onFilters={setFilters}
            period={period}
            onPeriod={setPeriod}
            today={today}
            canDownload={shown.length > 0}
            onDownload={download}
          />
          {!rows ? (
            <LoadingRows />
          ) : rows.length === 0 ? (
            <div className="flex justify-center py-24">
              <StateCard
                tone="empty"
                icon={<Icon icon={CpuIcon} size={32} />}
                title="No purchases in these days"
                body="Premium parts and Agile Modules show here once a creator buys them for a project."
                action={
                  period.span !== "all" ? (
                    <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setPeriod({ span: "all" })}>
                      Show all dates
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : shown.length > 0 ? (
            <>
              <DataTable<PartRow>
                caption="Premium part and Agile Module purchases"
                columns={COLUMNS}
                rows={pageRows}
                rowKey={(x) => x.id}
                hrefOf={(x) => tx.hrefWith(x.id)}
                linkScroll={false}
                rowLabel={rowLabelOf}
                menuOf={(x) => <TxMenu x={x} page="parts" onAction={(a: TxAction) => act(x, a)} />}
              />
              <Pager page={page} pageCount={pageCount} onChange={setPage} />
            </>
          ) : (
            <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
              <p className="m-0 text-md leading-md text-text-primary">{noMatchWords(filters, when)}</p>
              <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setFilters(NO_PART_FILTERS)}>
                Clear filters
              </Button>
            </div>
          )}
        </div>
      </div>

      {tx.row &&
        (tx.row.source === "parts" ? (
          <PartDetails
            key={tx.row.id}
            x={tx.row}
            today={today}
            page="parts"
            covered={!!dialogs}
            onClose={tx.close}
            onAction={(a) => tx.row && act(tx.row, a)}
          />
        ) : (
          <TxDetails key={tx.row.id} x={tx.row} today={today} page="parts" onClose={tx.close} onAction={(a) => tx.row && act(tx.row, a)} />
        ))}
      {dialogs}
    </>
  );
}

// ── Search, Element type, the period, Status, Download ───────────────────────

export function Toolbar({
  filters,
  onFilters,
  period,
  onPeriod,
  today,
  canDownload,
  onDownload,
  downloadLabel = "Download the purchases shown",
}: {
  filters: PartFilters;
  onFilters: (f: PartFilters) => void;
  period: Period;
  onPeriod: (p: Period) => void;
  today: DayKey;
  canDownload: boolean;
  onDownload: (kind: ExportKind) => void;
  downloadLabel?: string;
}) {
  const set = <K extends keyof PartFilters>(k: K, v: PartFilters[K]) => onFilters({ ...filters, [k]: v });
  return (
    // Search on the left, the chips and Download on the right; narrower, the chips take their own row.
    <div className="flex flex-wrap items-center justify-between gap-6 [container-type:inline-size]">
      <SearchInput
        value={filters.q}
        onValueChange={(q) => set("q", q)}
        onClear={() => set("q", "")}
        placeholder="Search by part name"
        aria-label="Search by part name, buyer, email, project or transaction ID"
        containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
      />
      <div className="flex flex-wrap items-center gap-4">
        <PeriodPill value={period} onChange={onPeriod} today={today} label="Purchases" choices={FINANCE_PERIODS} rangeLabel={FINANCE_RANGE_LABEL} named tall />
        <FilterMenu
          name="Element type"
          mode="one"
          anyLabel="All"
          options={ELEMENT_TYPES}
          value={filters.element === "all" ? null : filters.element}
          onChange={(v) => set("element", (v ? ELEMENT_OF.get(v) : undefined) ?? "all")}
        />
        <FilterMenu
          name="Status"
          mode="one"
          anyLabel="All"
          options={STATUSES.map((s) => TX_STATUS_WORD[s])}
          value={filters.status === "all" ? null : TX_STATUS_WORD[filters.status]}
          onChange={(v) => set("status", (v ? STATUS_OF.get(v) : undefined) ?? "all")}
        />
        <ExportMenu label={downloadLabel} onExport={onDownload} disabled={!canDownload} />
      </div>
    </div>
  );
}

// ── Loading (the panel's loading rows) ───────────────────────────────────────

export function LoadingRows() {
  return (
    <div aria-busy="true" aria-label="Loading purchases" className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
      {Array.from({ length: 10 }, (_, i) => (
        <Skeleton key={i} className="h-[20px] w-full rounded-md" />
      ))}
    </div>
  );
}

function Loading() {
  return (
    <>
      <PageHeader title={TITLE} description={`${LEAD}.`} meta={<Badge tone="neutral">Sample payments</Badge>} />
      <div aria-busy="true" aria-label="Loading premium parts" className="flex flex-col gap-10">
        <div className="grid grid-cols-1 gap-8 [@container(min-width:560px)]:grid-cols-2">
          <Skeleton className="h-[96px] w-full rounded-xl" />
          <Skeleton className="h-[96px] w-full rounded-xl" />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-full max-w-[520px] rounded-lg" />
        </div>
        <LoadingRows />
      </div>
    </>
  );
}

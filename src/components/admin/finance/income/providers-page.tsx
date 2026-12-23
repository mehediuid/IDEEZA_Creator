"use client";

// Finance › Income Sources › Service Providers (Figma Super Admin V2 › "Service porvider Earning",
// 7540:141057), in the panel's parts: IDEEZA's 10% on each freelance order paid out from escrow (Send to
// Manufacture takes no fee, so manufacturers earn IDEEZA nothing and have no rows).
// - Header: the menu's words, a line saying what the page lists, "Sample payments".
// - Three cards for the period: Total Complete Order (orders that went through), Total IDEEZA Fees (what
//   IDEEZA kept) and Total Refund (the money of refunded orders). They are the period's rows added up
//   (archived ones too: archiving never changes a total), so the fees equal Service Provider Analytics'
//   IDEEZA fees for the same days.
// - Toolbar as the Figma's: "Search by Order ID" (also the transaction id, the client and the
//   freelancer); Status (All · Success · Refunded); Activity Type (Active · Archived, in the Figma's
//   User Type slot: every row is a freelancer); the one period (Finance's Select Time, kept in the
//   address; its Custom date range is the Figma's Date Range); Download (PDF · CSV · XLSX of the rows
//   the filters leave).
// - The table: Name (the freelancer), Order ID, Order Amount, IDEEZA Fees, Note (cut, the whole of it in
//   the DS tooltip), Order Date, Status, ⋮ (View Details · Add Note · Download Invoice · Archive).
//   10 a page; a row opens its Transaction Details (?tx=<id>, Back closes it).

import * as React from "react";
import { UserGroupIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Page, PageHeader, SearchInput, Skeleton, StateCard } from "@/components/ideeza";
import { DataTable, Pager, StatCards, usePaged, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import { rangeOf, type Period } from "@/lib/admin/dashboard-data";
import { FINANCE_PERIODS, FINANCE_RANGE_LABEL } from "@/lib/admin/finance-data";
import { FREELANCE_FEE_PCT, providerOf, type IncomeSource } from "@/lib/admin/income";
import {
  ACTIVITY_WORD,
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
  type TxFilters,
  periodLineOf,
} from "@/lib/admin/income-actions";
import type { DayKey, DayRange } from "@/lib/blog/date-range";
import { PeriodPill, usePeriodInAddress, useToday } from "../../dashboard/period";
import { AmountText, ExportMenu, TxMenu, TxStatusBadge, saveFile, useTxActions, useTxInAddress } from "./income-parts";
import { NoteCell, ProviderName } from "./provider-details";
import { TxDetails } from "./tx-details";
import { useIncome, useIncomeRows } from "./use-income";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const SOURCES: readonly IncomeSource[] = ["providers"];
const TITLE = "Service Providers";
const LINE = `IDEEZA's ${FREELANCE_FEE_PCT}% fee on each freelance order paid out. Send to Manufacture takes no fee, so manufacturers have no rows here.`;
const META = <Badge tone="neutral">Sample payments</Badge>;

export function ProvidersIncomePage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <ProvidersIncome />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

// ── Shared with a freelancer's History page ──────────────────────────────────

/** The days a period covers, as the cards say them ("1-Dec-2026 – 19-Dec-2026"). */
export function daysWordsOf(range: DayRange, today: DayKey): string {
  const to = range.to > today ? today : range.to;
  return range.from === to ? dateWords(to) : `${dateWords(range.from)} – ${dateWords(to)}`;
}
/** "This month" · "All dates" · or the days of a custom range: what a line says the period is. */
export function periodWordsOf(period: Period, range: DayRange, today: DayKey): string {
  if (period.span === "range") return daysWordsOf(range, today);
  return FINANCE_PERIODS.find((c) => c.span === period.span)?.label ?? daysWordsOf(range, today);
}

/** The Figma's three cards for a set of rows (the period's, archived ones too). */
export function ProviderCards({ rows, note }: { rows: readonly ShownTx[]; note: string }) {
  const t = totalsOf(rows);
  return (
    <div className="[container-type:inline-size]">
      <StatCards
        items={[
          { label: "Total Complete Order", value: countWords(t.success), note },
          { label: "Total IDEEZA Fees", value: centsWords(t.kept), note },
          { label: "Total Refund", value: centsWords(t.refundedAmount), note },
        ]}
      />
    </div>
  );
}

const STATUS_OPTIONS = ["Success", "Refunded"] as const;
const STATUS_OF: Record<string, TxFilters["status"]> = { Success: "success", Refunded: "refunded" };

/** Search, Status, Activity Type, the period and Download, in the Figma's order. */
export function ProviderToolbar({
  filters,
  onFilters,
  period,
  onPeriod,
  today,
  canDownload,
  onDownload,
  placeholder = "Search by Order ID",
}: {
  filters: TxFilters;
  onFilters: (f: TxFilters) => void;
  period: Period;
  onPeriod: (p: Period) => void;
  today: DayKey;
  canDownload: boolean;
  onDownload: (kind: ExportKind) => void;
  placeholder?: string;
}) {
  const set = <K extends keyof TxFilters>(k: K, v: TxFilters[K]) => onFilters({ ...filters, [k]: v });
  return (
    // Search on the left, the chips and Download on the right; narrower, the chips take their own row.
    <div className="flex flex-wrap items-center justify-between gap-6 [container-type:inline-size]">
      <SearchInput
        value={filters.q}
        onValueChange={(q) => set("q", q)}
        onClear={() => set("q", "")}
        placeholder={placeholder}
        aria-label="Search by order ID, transaction ID, client or freelancer"
        containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
      />
      <div className="flex flex-wrap items-center gap-4">
        <PeriodPill value={period} onChange={onPeriod} today={today} label="Orders" choices={FINANCE_PERIODS} rangeLabel={FINANCE_RANGE_LABEL} named tall />
        <FilterMenu
          name="Status"
          mode="one"
          anyLabel="All"
          options={[...STATUS_OPTIONS]}
          value={filters.status === "success" ? "Success" : filters.status === "refunded" ? "Refunded" : null}
          onChange={(v) => set("status", (v ? STATUS_OF[v] : undefined) ?? "all")}
        />
        <FilterMenu
          name="Activity Type"
          mode="one"
          anyLabel={ACTIVITY_WORD.active}
          options={[ACTIVITY_WORD.archived]}
          value={filters.activity === "archived" ? ACTIVITY_WORD.archived : null}
          onChange={(v) => set("activity", v ? "archived" : "active")}
          pickedLabel={(v) => `Activity · ${v}`}
        />
        <ExportMenu label="Download the orders shown" onExport={onDownload} disabled={!canDownload} />
      </div>
    </div>
  );
}

/** Nothing the filters leave: what was asked, and a way back to every order. */
export function NoMatch({ filters, periodWords, onClear }: { filters: TxFilters; periodWords: string; onClear: () => void }) {
  const q = filters.q.trim();
  const what = filters.activity === "archived" ? "archived orders" : "orders";
  const status = filters.status !== "all" ? ` with the status ${filters.status === "success" ? "Success" : "Refunded"}` : "";
  const words = q ? `No ${what} match “${q}”${status} in ${periodWords}.` : `No ${what}${status} in ${periodWords}.`;
  return (
    <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
      <p className="m-0 text-md leading-md text-text-primary">{words}</p>
      <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClear}>
        Clear filters
      </Button>
    </div>
  );
}

/** The panel's loading rows for the table. */
export function TableSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true" aria-label={label} className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
      {Array.from({ length: 10 }, (_, i) => (
        <Skeleton key={i} className="h-[20px] w-full rounded-md" />
      ))}
    </div>
  );
}

export function CardsSkeleton() {
  return (
    <div aria-hidden className="grid grid-cols-1 gap-8 md:grid-cols-3">
      {Array.from({ length: 3 }, (_, i) => (
        <Skeleton key={i} className="h-[96px] w-full rounded-xl" />
      ))}
    </div>
  );
}

// ── The page ─────────────────────────────────────────────────────────────────

function ProvidersIncome() {
  const today = useToday();
  const income = useIncome();
  const toast = usePostToast();
  const [period, setPeriod] = usePeriodInAddress("month");
  const [filters, setFilters] = React.useState<TxFilters>(NO_TX_FILTERS);
  const range = React.useMemo(() => (today ? rangeOf(period, today) : null), [period, today]);
  const rows = useIncomeRows(SOURCES, range, today, income.store);
  const tx = useTxInAddress(income.store, today);
  const shown = React.useMemo(() => (rows ? filterTx(rows, filters) : []), [rows, filters]);
  const { page, setPage, pageCount, pageRows } = usePaged(shown, `${filters.q}|${filters.status}|${filters.activity}|${range?.from}|${range?.to}`);
  const { act, dialogs } = useTxActions({ rows, today, onDetails: (x) => tx.open(x.id) });

  if (!today || !income.store || !range) return <Loading />;

  const periodWords = periodWordsOf(period, range, today);
  const download = (kind: ExportKind) => {
    const name = exportNameOf("providers", today, kind);
    saveFile(exportFileOf(shown, "providers", kind, range, today), kind, name);
    toast(`${name} is downloading: ${countWords(shown.length)} ${shown.length === 1 ? "order" : "orders"}.`);
  };

  const columns: readonly Column<ShownTx>[] = [
    { key: "name", label: "Name", cell: (x) => (x.source === "providers" ? <ProviderName n={x.provider} className="min-w-[200px] max-w-[260px]" /> : null) },
    {
      key: "order",
      label: "Order ID",
      cell: (x) => (x.source === "providers" ? <span className="whitespace-nowrap tabular-nums text-text-brand">{x.orderId}</span> : null),
    },
    { key: "amount", label: "Order Amount", numeric: true, cell: (x) => <AmountText x={x} cents={x.amount} /> },
    { key: "fee", label: "IDEEZA Fees", numeric: true, cell: (x) => (x.source === "providers" ? <AmountText x={x} cents={x.fee} /> : null) },
    { key: "note", label: "Note", cell: (x) => <NoteCell x={x} onOpen={() => tx.open(x.id)} /> },
    { key: "date", label: "Order Date", cell: (x) => <span className="whitespace-nowrap">{dateWords(x.day)}</span> },
    { key: "status", label: "Status", cell: (x) => <TxStatusBadge x={x} /> },
  ];

  return (
    <>
      <PageHeader
        title={TITLE}
        description={
          range && today
            ? `${LINE} · ${periodLineOf(period.span === "range" ? null : (FINANCE_PERIODS.find((c) => c.span === period.span)?.label ?? null), range, today)}`
            : LINE
        }
        meta={META}
      />
      <div className="flex flex-col gap-8">
        {rows ? <ProviderCards rows={rows} note={daysWordsOf(range, today)} /> : <CardsSkeleton />}
        <ProviderToolbar
          filters={filters}
          onFilters={setFilters}
          period={period}
          onPeriod={setPeriod}
          today={today}
          canDownload={shown.length > 0}
          onDownload={download}
        />
        {!rows ? (
          <TableSkeleton label="Loading the orders" />
        ) : rows.length === 0 ? (
          <div className="flex justify-center py-24">
            <StateCard
              tone="empty"
              icon={<Icon icon={UserGroupIcon} size={32} />}
              title={`No freelance orders in ${periodWords}`}
              body="Each freelance order paid out from escrow shows here with IDEEZA's fee on it."
              action={
                period.span !== "all" ? (
                  <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setPeriod({ span: "all" })}>
                    Show all dates
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : shown.length === 0 ? (
          <NoMatch filters={filters} periodWords={periodWords} onClear={() => setFilters(NO_TX_FILTERS)} />
        ) : (
          <>
            <DataTable<ShownTx>
              caption="Service provider orders"
              columns={columns}
              rows={pageRows}
              rowKey={(x) => x.id}
              hrefOf={(x) => tx.hrefWith(x.id)}
              linkScroll={false}
              rowLabel={(x) => (x.source === "providers" ? `${x.orderId}, ${providerOf(x.provider).name}, ${centsWords(x.amount)}, open the details` : x.id)}
              menuOf={(x) => <TxMenu x={x} page="providers" onAction={(a) => act(x, a)} />}
            />
            <Pager page={page} pageCount={pageCount} onChange={setPage} />
          </>
        )}
      </div>
      {/* The details first, so a Note dialog opened from them sits on top. */}
      {tx.row && <TxDetails x={tx.row} today={today} page="providers" covered={!!dialogs} onClose={tx.close} onAction={(a) => act(tx.row!, a)} />}
      {dialogs}
    </>
  );
}

// ── Loading ──────────────────────────────────────────────────────────────────

function Loading() {
  return (
    <>
      <PageHeader title={TITLE} description={LINE} meta={META} />
      <div aria-busy="true" aria-label="Loading the orders" className="flex flex-col gap-8">
        <CardsSkeleton />
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-full max-w-[520px] rounded-lg" />
        </div>
        <TableSkeleton label="Loading the orders" />
      </div>
    </>
  );
}

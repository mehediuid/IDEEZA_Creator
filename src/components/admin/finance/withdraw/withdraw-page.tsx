"use client";

// Finance › Withdraw Request (Figma Super Admin V2 › "Withdraw Request", 15521:114282: the list 15521:114289
// with its Status and row menus, the empty list 15521:114283, the hidden "doc-matched" list 15927:2), in the
// panel's own parts, laid out as Income Sources' pages.
// - Header: "Withdraw Request", the line under it saying how many were asked for in the days shown and
//   how many of them were cancelled, "Sample requests".
// - The Figma's three cards, Requested · In Progress · Complete, for the period: the ones waiting for the
//   admin, the ones being sent, the sent ones. Requested + In Progress is Finance Analytics' Payouts In
//   Progress, Complete its Payouts Complete, and the cancelled ones its Payouts Cancelled.
// - Toolbar as the Figma's: search by user name (also email or Transaction ID); Status ▾ (All, Requested,
//   In Progress, Complete, Cancelled; the Figma's list had only In Progress and Completed); the Date
//   Range as Finance's Select Time (kept in the address, opens on All dates); Download (PDF · CSV · XLSX of
//   the rows shown: the Figma's "Payment Details" file).
// - The table (freelance DataTable): User (photo, name, email) · Transaction ID · Method (token and
//   network) · Amount · Date & Time · Status (with when it was sent, since when it's being sent, or why it
//   was cancelled) · ⋮ (Payment Details, then the moves); 10 a page; a row opens Payment Details
//   (?request=<id>, Back closes). DS Skeleton rows while it's worked out; the no-match line with Clear
//   filters; a DS StateCard when the period has none (the Figma's empty frame, its words made plain).

import * as React from "react";
import { MoneySend01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Page, PageHeader, SearchInput, Skeleton, StateCard } from "@/components/ideeza";
import { DataTable, Pager, usePaged, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import { rangeOf, type Period } from "@/lib/admin/dashboard-data";
import { FINANCE_PERIODS, FINANCE_RANGE_LABEL } from "@/lib/admin/finance-data";
import { personOf } from "@/lib/admin/income";
import { countWords, periodLineOf } from "@/lib/admin/income-actions";
import {
  NO_WITHDRAW_FILTERS,
  WITHDRAW_STATUSES,
  WITHDRAW_STATUS_WORD,
  clockWords,
  countsOf,
  dayWords,
  exportFileOf,
  exportNameOf,
  filterWithdrawals,
  networkWords,
  shownOf,
  statusLineOf,
  usdWords,
  withdrawalsIn,
  type ExportKind,
  type ShownWithdraw,
  type WithdrawFilters,
  type WithdrawStatus,
} from "@/lib/admin/withdrawals";
import type { DayKey, DayRange } from "@/lib/blog/date-range";
import { Totals, type Total } from "../../dashboard/parts";
import { PeriodPill, usePeriodInAddress, useToday } from "../../dashboard/period";
import { ExportMenu, PersonCell, saveFile } from "../income/income-parts";
import { useWithdrawals } from "../journal/use-journal";
import { WithdrawDetails } from "./withdraw-details";
import { TAP, WithdrawMenu, WithdrawStatusBadge, useRequestInAddress, useWithdrawMoves } from "./withdraw-parts";

const TITLE = "Withdraw Request";
const HEADER_META = <Badge tone="neutral">Sample requests</Badge>;

export function WithdrawPage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <Withdrawals />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

// ── The table ────────────────────────────────────────────────────────────────

function StatusCell({ w }: { w: ShownWithdraw }) {
  const line = statusLineOf(w);
  return (
    <span className="flex flex-col items-start gap-1">
      <WithdrawStatusBadge status={w.status} />
      {line && <span className="whitespace-nowrap text-sm leading-sm text-text-secondary">{line}</span>}
    </span>
  );
}

const COLUMNS: readonly Column<ShownWithdraw>[] = [
  { key: "user", label: "User", cell: (w) => <PersonCell person={personOf(w.person)} />, className: "min-w-[180px] max-w-[200px]" },
  { key: "id", label: "Transaction ID", cell: (w) => <span className="whitespace-nowrap tabular-nums">{w.id}</span> },
  {
    key: "method",
    label: "Method",
    cell: (w) => (
      // The token over its network (the Figma's "Direct Bank" is the wallet's token and network here).
      <span className="flex flex-col">
        <span className="whitespace-nowrap">{w.token}</span>
        <span className="whitespace-nowrap text-sm leading-sm text-text-secondary">{networkWords(w.network)}</span>
      </span>
    ),
  },
  { key: "amount", label: "Amount", numeric: true, cell: (w) => <span className="whitespace-nowrap tabular-nums">{usdWords(w.cents)}</span> },
  {
    key: "date",
    label: "Date & Time",
    cell: (w) => (
      // The Figma's "12-Jan-2025 | 12:12:30 AM", the time under the day so the table fits a laptop.
      <span className="flex flex-col tabular-nums">
        <span className="whitespace-nowrap">{dayWords(w.at)}</span>
        <span className="whitespace-nowrap text-sm leading-sm text-text-secondary">{clockWords(w.at)}</span>
      </span>
    ),
  },
  { key: "status", label: "Status", cell: (w) => <StatusCell w={w} /> },
];

// ── The page ─────────────────────────────────────────────────────────────────

const STATUS_OF = new Map(WITHDRAW_STATUSES.map((s) => [WITHDRAW_STATUS_WORD[s], s] as const));
const isFiltered = (f: WithdrawFilters) => f.q.trim() !== "" || f.status !== "all";

function Withdrawals() {
  const today = useToday();
  const toast = usePostToast();
  const { store } = useWithdrawals();
  const request = useRequestInAddress();
  const { move, dialogs, covered, shown } = useWithdrawMoves(today);
  const [period, setPeriod] = usePeriodInAddress("all");
  const [filters, setFilters] = React.useState<WithdrawFilters>(NO_WITHDRAW_FILTERS);

  const range = React.useMemo(() => (today ? rangeOf(period, today) : null), [period, today]);
  const sample = React.useMemo(() => (today && range ? withdrawalsIn(range, today) : null), [range, today]);
  const rows = React.useMemo(() => (sample && store ? sample.map((w) => shownOf(w, store)) : null), [sample, store]);
  const listed = React.useMemo(() => (rows ? filterWithdrawals(rows, filters) : []), [rows, filters]);
  const counts = React.useMemo(() => (rows ? countsOf(rows) : null), [rows]);
  const resetKey = `${filters.q}|${filters.status}|${range?.from}|${range?.to}`;
  const { page, setPage, pageCount, pageRows } = usePaged(listed, resetKey);

  const open = request.id ? shown(request.id) : null;

  if (!today || !range) return <Loading />;

  const periodLine = rangeWordsOf(period, range, today);
  const download = (kind: ExportKind) => {
    const name = exportNameOf(today, kind);
    saveFile(exportFileOf(listed, kind, periodLine, new Date()), kind, name);
    toast(`${name} is downloading: ${countWords(listed.length)} ${listed.length === 1 ? "request" : "requests"}.`);
  };

  const line = counts
    ? `${countWords(counts.total)} ${counts.total === 1 ? "withdrawal" : "withdrawals"} asked for${counts.cancelled ? `, ${countWords(counts.cancelled)} cancelled` : ""} · ${periodLine}`
    : periodLine;

  return (
    <>
      <PageHeader title={TITLE} description={line} meta={HEADER_META} />
      <div className="flex flex-col gap-[var(--layout-gutter)]">
        {counts ? <Cards counts={counts} /> : <Skeleton className="h-[112px] w-full rounded-2xl" />}
        <div className="flex flex-col gap-8">
          <Toolbar
            filters={filters}
            onFilters={setFilters}
            period={period}
            onPeriod={setPeriod}
            today={today}
            canDownload={!!rows && listed.length > 0}
            onDownload={download}
          />
          {!rows ? (
            <Rows />
          ) : rows.length === 0 ? (
            <div className="flex justify-center py-24">
              <StateCard
                tone="empty"
                icon={<Icon icon={MoneySend01Icon} size={32} />}
                title="No withdrawal requests in this period"
                body="A request shows here once a creator withdraws what they earned from Get paid. Pick other dates to see more."
              />
            </div>
          ) : listed.length > 0 ? (
            <>
              <DataTable<ShownWithdraw>
                caption="Withdrawal requests"
                columns={COLUMNS}
                rows={pageRows}
                rowKey={(w) => w.id}
                hrefOf={(w) => request.hrefWith(w.id)}
                linkScroll={false}
                rowLabel={(w) => `${personOf(w.person).name}, ${usdWords(w.cents)}, ${WITHDRAW_STATUS_WORD[w.status]}, ${w.id}, payment details`}
                menuOf={(w) => <WithdrawMenu w={w} onDetails={() => request.open(w.id)} onMove={(to) => move(w, to)} />}
              />
              <Pager page={page} pageCount={pageCount} onChange={setPage} />
            </>
          ) : (
            <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
              <p className="m-0 text-md leading-md text-text-primary">{noMatchWords(filters)}</p>
              {isFiltered(filters) && (
                <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setFilters(NO_WITHDRAW_FILTERS)}>
                  Clear filters
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {open && <WithdrawDetails key={open.id} w={open} covered={covered} onClose={request.close} onMove={(to) => move(open, to)} />}
      {dialogs}
    </>
  );
}

/** "All dates: 1 Jan 2025 – 20 Dec 2026", the days shown. */
function rangeWordsOf(period: Period, range: DayRange, today: DayKey) {
  const name = period.span === "range" ? null : (FINANCE_PERIODS.find((c) => c.span === period.span)?.label ?? null);
  return periodLineOf(name, range, today);
}

function noMatchWords(f: WithdrawFilters): string {
  const q = f.q.trim();
  const status = f.status !== "all" ? ` with the status ${WITHDRAW_STATUS_WORD[f.status]}` : "";
  if (q) return `No withdrawal requests match “${q}”${status} in this period.`;
  return `No withdrawal requests${status} in this period.`;
}

// ── The Figma's three cards ──────────────────────────────────────────────────

function Cards({ counts }: { counts: ReturnType<typeof countsOf> }) {
  const items: Total[] = [
    { label: "Requested", value: countWords(counts.requested), note: "Waiting to be sent" },
    { label: "In Progress", value: countWords(counts["in-progress"]), note: "Being sent now" },
    { label: "Complete", value: countWords(counts.complete), note: `${usdWords(counts.sentCents)} sent` },
  ];
  return <Totals label="Withdrawal requests by status" items={items} />;
}

// ── Search, Status, Date Range, Download ─────────────────────────────────────

function Toolbar({
  filters,
  onFilters,
  period,
  onPeriod,
  today,
  canDownload,
  onDownload,
}: {
  filters: WithdrawFilters;
  onFilters: (f: WithdrawFilters) => void;
  period: Period;
  onPeriod: (p: Period) => void;
  today: DayKey;
  canDownload: boolean;
  onDownload: (kind: ExportKind) => void;
}) {
  return (
    // Search on the left, the chips and Download on the right; narrower, the chips take their own row.
    <div className="flex flex-wrap items-center justify-between gap-6 [container-type:inline-size]">
      <SearchInput
        value={filters.q}
        onValueChange={(q) => onFilters({ ...filters, q })}
        onClear={() => onFilters({ ...filters, q: "" })}
        placeholder="Search by user name"
        aria-label="Search by user name, email or Transaction ID"
        containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
      />
      <div className="flex flex-wrap items-center gap-4">
        <FilterMenu
          name="Status"
          mode="one"
          anyLabel="All"
          options={WITHDRAW_STATUSES.map((s) => WITHDRAW_STATUS_WORD[s])}
          value={filters.status === "all" ? null : WITHDRAW_STATUS_WORD[filters.status]}
          onChange={(v) => onFilters({ ...filters, status: ((v ? STATUS_OF.get(v) : undefined) ?? "all") as WithdrawStatus | "all" })}
          pickedLabel={(v) => `Status · ${v}`}
        />
        <PeriodPill
          value={period}
          onChange={onPeriod}
          today={today}
          label="Withdrawal requests"
          choices={FINANCE_PERIODS}
          rangeLabel={FINANCE_RANGE_LABEL}
          named
          tall
        />
        <ExportMenu label="Download the requests shown" onExport={onDownload} disabled={!canDownload} />
      </div>
    </div>
  );
}

// ── Loading (the panel's loading rows) ───────────────────────────────────────

function Rows() {
  return (
    <div aria-busy="true" aria-label="Loading withdrawal requests" className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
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
      <div aria-busy="true" aria-label="Loading withdrawal requests" className="flex flex-col gap-[var(--layout-gutter)]">
        <Skeleton className="h-[112px] w-full rounded-2xl" />
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-full max-w-[400px] rounded-lg" />
        </div>
        <Rows />
      </div>
    </>
  );
}

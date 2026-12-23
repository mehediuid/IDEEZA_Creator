"use client";

// Finance › Income Sources › AI Credits (Figma Super Admin V2 › IDEEZA Earning › Ai Credits, 13463:92984):
// every AI credit purchase, newest first, in the panel's parts (laid out as the Journal and Orders are).
// - Header: "AI Credits", a line saying what it lists and the days shown, "Sample payments".
// - Toolbar as the Figma's: search (ID, name, email, pack); the period (Finance's Select Time, kept in the
//   address, This month to begin with: the Figma's "Monthly"; its All · Weekly · Monthly · Quarterly ·
//   Yearly are in that one list); Plan (the credit pack: Starter · Pro · Power · Custom); Status (All ·
//   Success · Failed, as its Figma); the Download icon (PDF · CSV · XLSX of the rows the filters leave).
// - One quiet line under the toolbar adds the rows up: purchases that went through, credits sold, what
//   IDEEZA kept (the Figma has no cards here; the line is the shown rows' own sum, never a number of ours).
// - The table (freelance DataTable): User Name · Credits · Credit Plan · Amount · Ideeza Plan · Payment
//   Method · Purchase Date · Status · ⋮ (View Details · Add Note · Download Invoice), 10 a page. A row
//   opens its Purchase Details (?tx=<id>, Back closes it; credit-details.tsx).
// - Loading = DS Skeleton rows; a period with nothing = the DS state card; nothing matching = the line
//   with Clear filters.
// AI Credits has no Archive (its Figma menu has none), so a purchase archived on the Report still shows
// here. Prototype only: lib/admin/income.ts.

import * as React from "react";
import { AiMagicIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Page, PageHeader, SearchInput, Skeleton, StateCard } from "@/components/ideeza";
import { DataTable, Pager, usePaged, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import { rangeOf, type Period } from "@/lib/admin/dashboard-data";
import { FINANCE_PERIODS, FINANCE_RANGE_LABEL } from "@/lib/admin/finance-data";
import { CREDIT_PLANS, TIER_WORD, TX_STATUS_WORD, personOf, type CreditPlanName } from "@/lib/admin/income";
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
  type TxFilters,
  periodLineOf,
} from "@/lib/admin/income-actions";
import type { DayKey, DayRange } from "@/lib/blog/date-range";
import { PeriodPill, usePeriodInAddress, useToday } from "../../dashboard/period";
import { AmountText, ExportMenu, MethodText, PersonCell, TxMenu, TxStatusBadge, saveFile, useTxActions, useTxInAddress } from "./income-parts";
import { TxDetails } from "./tx-details";
import { useIncome, useIncomeRows } from "./use-income";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";

type CreditRow = Extract<ShownTx, { source: "credits" }>;
const SOURCES = ["credits"] as const;
const STATUSES = ["success", "failed"] as const;

export function CreditsPage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <Credits />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

// ── The table ────────────────────────────────────────────────────────────────

const COLUMNS: readonly Column<CreditRow>[] = [
  { key: "user", label: "User Name", cell: (x) => <PersonCell person={personOf(x.person)} />, className: "min-w-[200px] [@container(min-width:720px)_and_(max-width:1119.98px)]:min-w-[160px] [@container(min-width:720px)_and_(max-width:1119.98px)]:max-w-[176px]" },
  { key: "credits", label: "Credits", numeric: true, cell: (x) => <span className="tabular-nums">{countWords(x.credits)}</span> },
  { key: "pack", label: "Credit Plan", cell: (x) => x.pack },
  { key: "amount", label: "Amount", numeric: true, cell: (x) => <AmountText x={x} cents={x.amount} /> },
  { key: "plan", label: "Ideeza Plan", cell: (x) => TIER_WORD[x.plan] },
  { key: "method", label: "Payment Method", cell: (x) => <MethodText m={x.method} /> },
  { key: "date", label: "Purchase Date", cell: (x) => <span className="whitespace-nowrap">{dateWords(x.day)}</span> },
  { key: "status", label: "Status", cell: (x) => <TxStatusBadge x={x} /> },
];

const rowLabelOf = (x: CreditRow) =>
  `${personOf(x.person).name}, ${countWords(x.credits)} credits, ${x.pack}, ${TX_STATUS_WORD[x.shown]}, open the purchase details`;

// ── The page ─────────────────────────────────────────────────────────────────

/** AI Credits lists every purchase: there is no Archive here, so the record's archive (made on the
 *  Report) doesn't hide a row. */
const filterCredits = (rows: readonly ShownTx[], f: TxFilters) =>
  rows.filter((x) => filterTx([x], { ...f, activity: x.archived ? "archived" : "active" }).length > 0);

function Credits() {
  const today = useToday();
  const toast = usePostToast();
  const income = useIncome();
  const [period, setPeriod] = usePeriodInAddress("month");
  const [filters, setFilters] = React.useState<TxFilters>(NO_TX_FILTERS);
  const range = React.useMemo(() => (today ? rangeOf(period, today) : null), [period, today]);
  const rows = useIncomeRows(SOURCES, range, today, income.store);
  const tx = useTxInAddress(income.store, today);

  const shown = React.useMemo(() => (rows ? (filterCredits(rows, filters) as CreditRow[]) : []), [rows, filters]);
  const resetKey = `${filters.q}|${filters.plan}|${filters.status}|${range?.from}|${range?.to}`;
  const { page, setPage, pageCount, pageRows } = usePaged(shown, resetKey);

  // A row the address names from outside the period (a link from the Report) still takes its menu items.
  const open = tx.row;
  const actionRows = React.useMemo(() => (rows && open && !rows.some((x) => x.id === open.id) ? [...rows, open] : rows), [rows, open]);
  const { act, dialogs } = useTxActions({ rows: actionRows, today, onDetails: (x) => tx.open(x.id) });

  if (!today || !range || !rows) return <Loading />;

  const filtered = filters.q.trim() !== "" || filters.plan !== "all" || filters.status !== "all";

  const download = (kind: ExportKind) => {
    const name = exportNameOf("credits", today, kind);
    saveFile(exportFileOf(shown, "credits", kind, range, today), kind, name);
    toast(`${name} is downloading: ${countWords(shown.length)} ${shown.length === 1 ? "purchase" : "purchases"}.`);
  };

  return (
    <>
      <Header period={period} range={range} today={today} />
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
        {rows.length === 0 ? (
          <div className="flex justify-center py-24">
            <StateCard
              tone="empty"
              icon={<Icon icon={AiMagicIcon} size={32} />}
              title="No AI credit purchases in this period"
              body="Purchases show here once a creator buys a credit pack or a custom amount. Pick another period to see earlier ones."
            />
          </div>
        ) : shown.length > 0 ? (
          <>
            <SumLine rows={shown} />
            <DataTable<CreditRow>
              caption="AI credit purchases"
              columns={COLUMNS}
              rows={pageRows}
              rowKey={(x) => x.id}
              hrefOf={(x) => tx.hrefWith(x.id)}
              linkScroll={false}
              rowLabel={rowLabelOf}
              menuOf={(x) => <TxMenu x={x} page="credits" onAction={(a) => act(x, a)} />}
            />
            <Pager page={page} pageCount={pageCount} onChange={setPage} />
          </>
        ) : (
          <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
            <p className="m-0 text-md leading-md text-text-primary">{noMatchWords(filters)}</p>
            {filtered && (
              <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setFilters(NO_TX_FILTERS)}>
                Clear filters
              </Button>
            )}
          </div>
        )}
      </div>

      {open && <TxDetails key={open.id} x={open} today={today} page="credits" onClose={tx.close} onAction={(a) => act(open, a)} covered={!!dialogs} />}
      {dialogs}
    </>
  );
}

function Header({ period, range, today }: { period?: Period; range?: DayRange; today?: DayKey }) {
  return (
    <PageHeader
      title="AI Credits"
      description={
        period && range && today ? `Every AI credit purchase, newest first · ${rangeWordsOf(period, range, today)}` : "Every AI credit purchase, newest first."
      }
      meta={<Badge tone="neutral">Sample payments</Badge>}
    />
  );
}

/** "This month: 1-Dec-2026 to 19-Dec-2026", the days the pill's name covers. */
function rangeWordsOf(period: Period, range: DayRange, today: DayKey) {
  const name = period.span === "range" ? null : (FINANCE_PERIODS.find((c) => c.span === period.span)?.label ?? null);
  return periodLineOf(name, range, today);
}

/** The rows the filters leave, added up: what went through, the credits it sold, what IDEEZA kept, what
 *  failed (the Figma has no cards here; never a number of the page's own). */
function SumLine({ rows }: { rows: readonly CreditRow[] }) {
  const t = totalsOf(rows);
  const credits = rows.reduce((n, x) => n + (x.shown === "success" ? x.credits : 0), 0);
  const parts = [
    `${countWords(t.success)} ${t.success === 1 ? "purchase" : "purchases"} went through`,
    `${countWords(credits)} credits sold`,
    `IDEEZA kept ${centsWords(t.kept)}`,
  ];
  if (t.failed > 0) parts.push(`${countWords(t.failed)} failed (${centsWords(t.failedAmount)})`);
  return <p className="m-0 text-md leading-md tabular-nums text-text-secondary">{parts.join(" · ")}</p>;
}

function noMatchWords(f: TxFilters): string {
  const q = f.q.trim();
  const parts = [f.plan !== "all" ? `on the ${f.plan} plan` : null, f.status !== "all" ? `with the status ${TX_STATUS_WORD[f.status]}` : null].filter(Boolean);
  if (q) return `No purchases match “${q}”${parts.length ? ` ${parts.join(", ")}` : ""} in this period.`;
  return `No purchases ${parts.join(", ")} in this period.`;
}

// ── Search, the period, Plan, Status, Download ───────────────────────────────

const STATUS_OF = new Map(STATUSES.map((s) => [TX_STATUS_WORD[s], s] as const));

function Toolbar({
  filters,
  onFilters,
  period,
  onPeriod,
  today,
  canDownload,
  onDownload,
}: {
  filters: TxFilters;
  onFilters: (f: TxFilters) => void;
  period: Period;
  onPeriod: (p: Period) => void;
  today: DayKey;
  canDownload: boolean;
  onDownload: (kind: ExportKind) => void;
}) {
  const set = <K extends keyof TxFilters>(k: K, v: TxFilters[K]) => onFilters({ ...filters, [k]: v });
  return (
    // Search on the left, the period, the chips and Download on the right; narrower, they take their own row.
    <div className="flex flex-wrap items-center justify-between gap-6 [container-type:inline-size]">
      <SearchInput
        value={filters.q}
        onValueChange={(q) => set("q", q)}
        onClear={() => set("q", "")}
        placeholder="Search by name, email, pack or ID"
        aria-label="Search purchases by transaction ID, name, email or credit plan"
        containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
      />
      <div className="flex flex-wrap items-center gap-4">
        <PeriodPill
          value={period}
          onChange={onPeriod}
          today={today}
          label="AI credit purchases"
          choices={FINANCE_PERIODS}
          rangeLabel={FINANCE_RANGE_LABEL}
          named
          tall
        />
        <FilterMenu
          name="Plan"
          mode="one"
          anyLabel="All"
          options={CREDIT_PLANS}
          value={filters.plan === "all" ? null : filters.plan}
          onChange={(v) => set("plan", (v as CreditPlanName | null) ?? "all")}
          pickedLabel={(v) => `Plan · ${v}`}
        />
        <FilterMenu
          name="Status"
          mode="one"
          anyLabel="All"
          options={STATUSES.map((s) => TX_STATUS_WORD[s])}
          value={filters.status === "all" ? null : TX_STATUS_WORD[filters.status]}
          onChange={(v) => set("status", (v ? STATUS_OF.get(v) : undefined) ?? "all")}
          pickedLabel={(v) => `Status · ${v}`}
        />
        <ExportMenu label="Download the purchases shown" onExport={onDownload} disabled={!canDownload} />
      </div>
    </div>
  );
}

// ── Loading (the panel's loading rows) ───────────────────────────────────────

function Loading() {
  return (
    <>
      <Header />
      <div aria-busy="true" aria-label="Loading AI credit purchases" className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-full max-w-[520px] rounded-lg" />
        </div>
        <Skeleton className="h-[20px] w-full max-w-[480px] rounded-md" />
        <div className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
          {Array.from({ length: 10 }, (_, i) => (
            <Skeleton key={i} className="h-[20px] w-full rounded-md" />
          ))}
        </div>
      </div>
    </>
  );
}

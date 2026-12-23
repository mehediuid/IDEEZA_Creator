"use client";

// Finance › Income Sources › Subscriptions (Figma Super Admin V2 › "Subscription earning", 7540:133427):
// every plan payment, in the panel's own parts.
// - Header: "Subscriptions", the line under it saying what it lists and the days shown, "Sample payments".
// - Four totals, Finance Analytics' own for the same period (lib/admin/finance-data.ts platformCardsOf):
//   MRR and Total Active Subscribers on the period's last day so far, Churn Rate and Failed Payments over
//   its days, each with its change against the span before, said as Finance Analytics says it. Failed
//   Payments is the period's Failed rows counted (failedChargesOf = sumsIn), so the table agrees.
// - Toolbar as the Figma's: search; Finance's Select Time (kept in the address, opens on This month, the
//   Figma's "Monthly"); Plan ▾ · Activity Type ▾ (Active · Archived, opens on Active) · Duration ▾ ·
//   Status ▾ (All · Success · Failed · Refunded); the Download icon (PDF · CSV · XLSX of the rows shown).
// - The table (freelance DataTable): User Name · Txn ID · Plan · Duration · Amount · Payment Method ·
//   Coupon · Purchase Date · Status · ⋮ (income-parts TxMenu); 10 a page; a row opens its details
//   (?tx=<id>, Back closes); DS Skeleton rows while the period is worked out; the no-match line with
//   Clear filters; a DS StateCard when the period has no plan payment.
// - Add Note, Download Invoice, Archive and Refund the one way every Income Sources page does them
//   (useTxActions), each said in a toast with Undo.

import * as React from "react";
import { CreditCardIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Page, PageHeader, SearchInput, Skeleton, StateCard } from "@/components/ideeza";
import { DataTable, Pager, usePaged, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import { countWords as wholeWords, moneyWords, rangeOf, type Period } from "@/lib/admin/dashboard-data";
import { changePct, changePoints, platformCardsOf, FINANCE_PERIODS, FINANCE_RANGE_LABEL } from "@/lib/admin/finance-data";
import { dayWords } from "@/lib/admin/user-management";
import { CYCLE_WORD, PAID_TIERS, TIER_WORD, TX_STATUS_WORD, personOf, type TxStatus } from "@/lib/admin/income";
import {
  NO_TX_FILTERS,
  countWords,
  dateWords,
  exportFileOf,
  exportNameOf,
  filterTx,
  type ExportKind,
  type ShownTx,
  type TxFilters,
  periodLineOf,
} from "@/lib/admin/income-actions";
import type { DayKey, DayRange } from "@/lib/blog/date-range";
import { comparedWords, SINCE_LAUNCH, Totals, type Total } from "../../dashboard/parts";
import { PeriodPill, usePeriodInAddress, useToday } from "../../dashboard/period";
import { AmountText, ExportMenu, MethodText, PersonCell, TxMenu, TxStatusBadge, saveFile, useTxActions, useTxInAddress } from "./income-parts";
import { SubscriptionDetails } from "./subscription-details";
import { TxDetails } from "./tx-details";
import { useIncome, useIncomeRows } from "./use-income";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const SOURCES = ["subscription"] as const;
const TITLE = "Subscriptions";
const HEADER_META = <Badge tone="neutral">Sample payments</Badge>;

export function SubscriptionsPage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <Subscriptions />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

// ── The table ────────────────────────────────────────────────────────────────

type Sub = Extract<ShownTx, { source: "subscription" }>;

const COLUMNS: readonly Column<Sub>[] = [
  { key: "user", label: "User Name", cell: (x) => <PersonCell person={personOf(x.person)} />, className: "min-w-[200px] max-w-[240px] [@container(min-width:720px)_and_(max-width:1119.98px)]:min-w-[160px] [@container(min-width:720px)_and_(max-width:1119.98px)]:max-w-[160px]" },
  { key: "id", label: "Txn ID", cell: (x) => <span className="whitespace-nowrap tabular-nums">{x.id}</span> },
  { key: "plan", label: "Plan", cell: (x) => TIER_WORD[x.tier] },
  { key: "cycle", label: "Duration", cell: (x) => CYCLE_WORD[x.cycle] },
  { key: "amount", label: "Amount", numeric: true, cell: (x) => <AmountText x={x} cents={x.amount} /> },
  { key: "method", label: "Payment Method", cell: (x) => <MethodText m={x.method} /> },
  {
    key: "coupon",
    label: "Coupon",
    cell: (x) => (x.coupon ? <span className="whitespace-nowrap">{x.coupon.code}</span> : <span className="text-text-tertiary">None</span>),
  },
  { key: "date", label: "Purchase Date", cell: (x) => <span className="whitespace-nowrap tabular-nums">{dateWords(x.day)}</span> },
  { key: "status", label: "Status", cell: (x) => <TxStatusBadge x={x} /> },
];

// ── The page ─────────────────────────────────────────────────────────────────

const PLAN_OF = new Map(PAID_TIERS.map((t) => [TIER_WORD[t], t] as const));
const CYCLE_OF = new Map((["monthly", "yearly"] as const).map((c) => [CYCLE_WORD[c], c] as const));
const STATUSES: readonly TxStatus[] = ["success", "failed", "refunded"];
const STATUS_OF = new Map(STATUSES.map((s) => [TX_STATUS_WORD[s], s] as const));

const isFiltered = (f: TxFilters) => f.q.trim() !== "" || f.plan !== "all" || f.cycle !== "all" || f.status !== "all" || f.activity !== "active";

function Subscriptions() {
  const today = useToday();
  const toast = usePostToast();
  const income = useIncome();
  const tx = useTxInAddress(income.store, today);
  const [period, setPeriod] = usePeriodInAddress("month");
  const [filters, setFilters] = React.useState<TxFilters>(NO_TX_FILTERS);

  const range = React.useMemo(() => (today ? rangeOf(period, today) : null), [period, today]);
  const rows = useIncomeRows(SOURCES, range, today, income.store) as Sub[] | null;
  const shown = React.useMemo(() => (rows ? (filterTx(rows, filters) as Sub[]) : []), [rows, filters]);
  const resetKey = `${filters.q}|${filters.plan}|${filters.cycle}|${filters.status}|${filters.activity}|${range?.from}|${range?.to}`;
  const { page, setPage, pageCount, pageRows } = usePaged(shown, resetKey);

  // The rows a dialog may be for: the list's, and the one the address opened (it may be outside the period).
  const actionRows = React.useMemo(() => {
    const list: ShownTx[] = rows ? [...rows] : [];
    if (tx.row && !list.some((x) => x.id === tx.row!.id)) list.push(tx.row);
    return list;
  }, [rows, tx.row]);
  const { act, dialogs } = useTxActions({ rows: actionRows, today, onDetails: (x) => tx.open(x.id) });

  if (!today || !range) return <Loading />;

  const download = (kind: ExportKind) => {
    const name = exportNameOf("subscription", today, kind);
    saveFile(exportFileOf(shown, "subscription", kind, range, today), kind, name);
    toast(`${name} is downloading: ${countWords(shown.length)} ${shown.length === 1 ? "payment" : "payments"}.`);
  };

  return (
    <>
      <PageHeader title={TITLE} description={`Every plan payment, newest first · ${rangeWordsOf(period, range, today)}`} meta={HEADER_META} />
      <div className="flex flex-col gap-[var(--layout-gutter)]">
        <Cards period={period} today={today} />
        <div className="flex flex-col gap-8">
          <Toolbar
            filters={filters}
            onFilters={setFilters}
            period={period}
            onPeriod={setPeriod}
            today={today}
            canDownload={!!rows && shown.length > 0}
            onDownload={download}
          />
          {!rows ? (
            <Rows />
          ) : rows.length === 0 ? (
            <div className="flex justify-center py-24">
              <StateCard
                tone="empty"
                icon={<Icon icon={CreditCardIcon} size={32} />}
                title="No plan payments in this period"
                body="Plan payments show here once a creator pays for Tinkerer, Builder or Disruptor. Pick other dates to see more."
              />
            </div>
          ) : shown.length > 0 ? (
            <>
              <DataTable<Sub>
                caption="Plan payments"
                columns={COLUMNS}
                rows={pageRows}
                rowKey={(x) => x.id}
                hrefOf={(x) => tx.hrefWith(x.id)}
                linkScroll={false}
                rowLabel={(x) => `${personOf(x.person).name}, ${TIER_WORD[x.tier]} ${CYCLE_WORD[x.cycle]}, ${TX_STATUS_WORD[x.shown]}, ${x.id}, view details`}
                menuOf={(x) => <TxMenu x={x} page="subscription" onAction={(a) => act(x, a)} />}
              />
              <Pager page={page} pageCount={pageCount} onChange={setPage} />
            </>
          ) : (
            <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
              <p className="m-0 text-md leading-md text-text-primary">{noMatchWords(filters)}</p>
              {isFiltered(filters) && (
                <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setFilters(NO_TX_FILTERS)}>
                  Clear filters
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {tx.row &&
        (tx.row.source === "subscription" ? (
          <SubscriptionDetails
            key={tx.row.id}
            x={tx.row}
            today={today}
            page="subscription"
            covered={!!dialogs}
            onClose={tx.close}
            onAction={(a) => act(tx.row!, a)}
          />
        ) : (
          <TxDetails key={tx.row.id} x={tx.row} today={today} page="subscription" onClose={tx.close} onAction={(a) => act(tx.row!, a)} />
        ))}
      {dialogs}
    </>
  );
}

/** "This month: 1 Dec 2026 – 31 Dec 2026", the days shown under the title. */
function rangeWordsOf(period: Period, range: DayRange, today: DayKey) {
  const name = period.span === "range" ? null : (FINANCE_PERIODS.find((c) => c.span === period.span)?.label ?? null);
  return periodLineOf(name, range, today);
}

function noMatchWords(f: TxFilters): string {
  const q = f.q.trim();
  const parts = [
    f.plan !== "all" ? `on ${TIER_WORD[f.plan as keyof typeof TIER_WORD]}` : null,
    f.cycle !== "all" ? `paid ${CYCLE_WORD[f.cycle as keyof typeof CYCLE_WORD].toLowerCase()}` : null,
    f.status !== "all" ? `with the status ${TX_STATUS_WORD[f.status]}` : null,
  ].filter(Boolean);
  const what = f.activity === "archived" ? "No archived plan payments" : "No plan payments";
  if (q) return `${what} match “${q}”${parts.length ? ` ${parts.join(", ")}` : ""} in this period.`;
  return `${what}${parts.length ? ` ${parts.join(", ")}` : ""} in this period.`;
}

// ── The totals (Finance Analytics' own) ──────────────────────────────────────

function Cards({ period, today }: { period: Period; today: DayKey }) {
  const c = React.useMemo(() => platformCardsOf(period, today), [period, today]);
  const on = c.at >= today ? "Today" : `On ${dayWords(c.at)}`;
  const flow = c.before ? comparedWords(c.against) : SINCE_LAUNCH;
  const at = c.before ? `${on}, compared with ${dayWords(c.beforeAt)}` : on;
  const b = c.before;
  const items: Total[] = [
    {
      label: "Monthly Recurring Revenue (MRR)",
      value: moneyWords(c.now.mrr),
      note: at,
      change: b ? changePct(c.now.mrr, b.mrr) : undefined,
      against: b ? dayWords(c.beforeAt) : undefined,
    },
    {
      label: "Total Active Subscribers",
      value: wholeWords(c.now.subscribers),
      note: at,
      change: b ? changePct(c.now.subscribers, b.subscribers) : undefined,
      against: b ? dayWords(c.beforeAt) : undefined,
    },
    {
      label: "Churn Rate",
      value: `${c.now.churn}%`,
      note: flow,
      change: b ? changePoints(c.now.churn, b.churn) : undefined,
      against: b ? c.against : undefined,
      goodWhenDown: true,
      points: true,
    },
    {
      label: "Failed Payments",
      value: wholeWords(c.now.failedCharges),
      note: flow,
      change: b ? changePct(c.now.failedCharges, b.failedCharges) : undefined,
      against: b ? c.against : undefined,
      goodWhenDown: true,
    },
  ];
  return <Totals label="Subscription totals" items={items} />;
}

// ── Search, Select Time, Plan, Activity Type, Duration, Status, Download ─────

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
    // Search on the left, the chips and Download on the right; narrower, the chips take their own row.
    <div className="flex flex-wrap items-center justify-between gap-6 [container-type:inline-size]">
      <SearchInput
        value={filters.q}
        onValueChange={(q) => set("q", q)}
        onClear={() => set("q", "")}
        placeholder="Search payments"
        aria-label="Search by transaction ID, name, email, plan or coupon"
        containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
      />
      <div className="flex flex-wrap items-center gap-4">
        <PeriodPill
          value={period}
          onChange={onPeriod}
          today={today}
          label="Plan payments"
          choices={FINANCE_PERIODS}
          rangeLabel={FINANCE_RANGE_LABEL}
          named
          tall
        />
        <FilterMenu
          name="Plan"
          mode="one"
          anyLabel="All"
          options={PAID_TIERS.map((t) => TIER_WORD[t])}
          value={filters.plan === "all" ? null : TIER_WORD[filters.plan as keyof typeof TIER_WORD]}
          onChange={(v) => set("plan", (v ? PLAN_OF.get(v) : undefined) ?? "all")}
          pickedLabel={(v) => `Plan · ${v}`}
        />
        {/* The Figma's Activity Type has no "All": Active is where the list starts, Archived the other. */}
        <FilterMenu
          name="Activity Type"
          mode="one"
          anyLabel="Active"
          options={["Archived"]}
          value={filters.activity === "archived" ? "Archived" : null}
          onChange={(v) => set("activity", v === "Archived" ? "archived" : "active")}
          pickedLabel={() => "Activity · Archived"}
        />
        <FilterMenu
          name="Duration"
          mode="one"
          anyLabel="All"
          options={(["monthly", "yearly"] as const).map((c) => CYCLE_WORD[c])}
          value={filters.cycle === "all" ? null : CYCLE_WORD[filters.cycle as keyof typeof CYCLE_WORD]}
          onChange={(v) => set("cycle", (v ? CYCLE_OF.get(v) : undefined) ?? "all")}
          pickedLabel={(v) => `Duration · ${v}`}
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
        <ExportMenu label="Download the payments shown" onExport={onDownload} disabled={!canDownload} />
      </div>
    </div>
  );
}

// ── Loading (the panel's loading rows) ───────────────────────────────────────

function Rows() {
  return (
    <div aria-busy="true" aria-label="Loading plan payments" className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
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
      <div aria-busy="true" aria-label="Loading subscriptions" className="flex flex-col gap-[var(--layout-gutter)]">
        <Skeleton className="h-[112px] w-full rounded-2xl" />
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-full max-w-[560px] rounded-lg" />
        </div>
        <Rows />
      </div>
    </>
  );
}

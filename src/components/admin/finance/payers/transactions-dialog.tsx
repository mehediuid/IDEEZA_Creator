"use client";

// Payer Transaction / Payee Transaction (Figma Super Admin V2 › Payers & Payees — Redesign: 16220:715368,
// 16220:715595; Deposit-to filter 16239:50745 / 16239:50973; Date range 16239:51201 / 16239:736318;
// Download 16239:736546 / 16239:736774), over the list (?counterparty=<id>&view=payer|payee, so Back
// closes it).
//
// - The counterparty: name, address, email, phone (the lines it has), then the Figma's breadcrumb
//   "Payers & Payees › Payer Transaction" (its first step closes the dialog) and one line on what
//   Credit, Debit and Balance mean here (the handoff asked to confirm the words).
// - Search, Deposit to (a payee: Payment Account: the money accounts its rows went through, not the
//   Figma's "Deposit to 01…04"), the Blog list's date range, Download (PDF · CSV · XLSX of the rows
//   shown).
// - The table, from the books (lib/admin/payers.ts partyTransactionsOf): Date · Deposit to · Category ·
//   Payment Method · Reference No. (the entry's number, a link to it in the Journal, and the reference
//   typed in it) · Amount · Balance (the running total), newest first, 10 a page, then Total Amount of
//   every row shown. It scrolls sideways inside its box on a narrow screen, the date staying put.

import * as React from "react";
import Link from "next/link";
import { Download04Icon, Invoice03Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, Menu, ModalFrame, SearchInput, Skeleton, StateCard } from "@/components/ideeza";
import { Pager, usePaged } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { DateRangeFilter } from "@/components/blog/list/date-range-filter";
import { TRIGGER, TRIGGER_IDLE } from "@/components/blog/list/popover";
import { usePostToast } from "@/components/innovations/toast";
import { downloadBlob } from "@/lib/data/export-browser";
import { isBank } from "@/lib/admin/accounts";
import { centsWords } from "@/lib/admin/journal";
import { rangeLabel } from "@/lib/blog/date-range";
import {
  NO_TX_FILTERS,
  TX_ACCOUNT_HEAD,
  TX_TITLE,
  filterTx,
  isFilteredTx,
  partyTransactionsOf,
  txAccountWords,
  txAccountsOf,
  txCsv,
  txDayWords,
  txFileNameOf,
  txPdf,
  txTotalOf,
  txXlsx,
  type PartyTxn,
  type Payer,
  type TxFilters,
  type TxView,
} from "@/lib/admin/payers";
import { cn } from "@/lib/utils";
import { journalHref } from "../journal/journal-page";
import { useBooks } from "../journal/use-journal";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const CAPTION = "text-sm leading-sm text-text-secondary";
const TH = "whitespace-nowrap px-8 py-6 text-sm font-semibold leading-sm text-text-secondary";
const TD = "whitespace-nowrap px-8 py-6 text-text-primary";
/** The first column stays put while the table scrolls sideways, on the dialog's own surface. */
const STICKY = "sticky left-0 z-base";

/** What Credit, Debit and Balance mean in each table (the handoff: "confirm terminology"). */
const MEANING: Record<TxView, string> = {
  payer: "Credit is money from them; Debit is money back to them, or what they owed. Balance adds the Credits and takes away the Debits.",
  payee: "Debit is money paid to them; Credit is money back from them, or what IDEEZA owed them. Balance adds the Debits and takes away the Credits.",
};

export function TransactionsDialog({ payer, view, onClose }: { payer: Payer; view: TxView; onClose: () => void }) {
  const books = useBooks();
  const toast = usePostToast();
  const [filters, setFilters] = React.useState<TxFilters>(NO_TX_FILTERS);
  const rows = React.useMemo(() => {
    if (!books) return null;
    const money = new Set(books.chart.filter(isBank).map((a) => a.name));
    return partyTransactionsOf(books.postings, payer.name, view, (account) => money.has(account));
  }, [books, payer.name, view]);
  const shown = React.useMemo(() => (rows ? filterTx(rows, filters) : []), [rows, filters]);
  const resetKey = `${filters.q}|${filters.account}|${filters.range ? rangeLabel(filters.range) : ""}`;
  const { page, setPage, pageCount, pageRows } = usePaged(shown, resetKey);
  const title = TX_TITLE[view];
  const accounts = React.useMemo(() => (rows ? txAccountsOf(rows) : []), [rows]);
  const contact = [payer.address, payer.email, payer.phone].filter(Boolean);

  const download = (ext: "pdf" | "csv" | "xlsx") => {
    if (!books) return;
    const name = txFileNameOf(payer.name, view, books.today, ext);
    if (ext === "csv") downloadBlob(new Blob([txCsv(shown, view)], { type: "text/csv;charset=utf-8" }), name);
    else if (ext === "xlsx") downloadBlob(new Blob([txXlsx(shown, view) as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), name);
    else downloadBlob(new Blob([txPdf(shown, view, `IDEEZA · ${title} · ${payer.name}`) as BlobPart], { type: "application/pdf" }), name);
    toast(`${name} is downloading: ${shown.length.toLocaleString("en-US")} ${shown.length === 1 ? "transaction" : "transactions"}.`);
  };

  return (
    <ModalFrame open onClose={onClose} title={title} size="xl" sheet>
      <div className="relative flex flex-col gap-10 [container-type:inline-size]">
        <section aria-label={`${payer.name}'s details`} className="flex flex-col gap-2">
          <p className="m-0 text-md font-medium leading-md text-text-primary">{payer.name}</p>
          {contact.length ? (
            contact.map((line) => (
              <p key={line} className="m-0 break-words text-md leading-md text-text-secondary">
                {line}
              </p>
            ))
          ) : (
            <p className="m-0 text-md leading-md text-text-secondary">{payer.about}</p>
          )}
        </section>

        <div className="flex flex-col gap-3">
          <nav aria-label="Breadcrumb">
            <ol className="m-0 flex flex-wrap items-center gap-3 p-0 text-lg font-medium leading-lg">
              <li className="flex items-center">
                <button type="button" onClick={onClose} className="rounded-sm text-text-secondary outline-none hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus">
                  Payers &amp; Payees
                </button>
              </li>
              <li aria-hidden className="text-text-tertiary">
                ›
              </li>
              <li aria-current="page" className="text-text-primary">
                {title}
              </li>
            </ol>
          </nav>
          <p className={cn("m-0", CAPTION)}>{MEANING[view]}</p>
        </div>

        {!rows ? (
          <div aria-busy="true" aria-label={`Loading ${payer.name}'s transactions`} className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-[20px] w-full rounded-md" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <StateCard
            tone="empty"
            icon={<Icon icon={Invoice03Icon} size={32} />}
            title="No transactions yet"
            body={
              view === "payer"
                ? `Money ${payer.name} pays IDEEZA shows here once a Receive or Journal entry names them.`
                : `Money IDEEZA pays ${payer.name} shows here once an Expense, Bill or Journal entry names them.`
            }
          />
        ) : (
          <div className="flex flex-col gap-8">
            <Toolbar view={view} accounts={accounts} filters={filters} onFilters={setFilters} canDownload={shown.length > 0} onDownload={download} />
            {shown.length ? (
              <>
                <TxTable view={view} payer={payer} rows={pageRows} total={txTotalOf(shown)} count={shown.length} paged={pageCount > 1} />
                <Pager page={page} pageCount={pageCount} onChange={setPage} />
              </>
            ) : (
              <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
                <p className="m-0 text-md leading-md text-text-primary">{noMatchWords(view, filters)}</p>
                {isFilteredTx(filters) && (
                  <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setFilters(NO_TX_FILTERS)}>
                    Show all transactions
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </ModalFrame>
  );
}

function noMatchWords(view: TxView, f: TxFilters) {
  const parts = [f.account ? `through ${f.account}` : null, f.range ? `dated ${rangeLabel(f.range)}` : null].filter(Boolean);
  const q = f.q.trim();
  return `No transactions${q ? ` match “${q}”` : ""}${parts.length ? `${q ? "," : ""} ${parts.join(", ")}` : ""}.`;
}

// ── Search, Deposit to / Payment Account, Date Range, Download ───────────────

function Toolbar({
  view,
  accounts,
  filters,
  onFilters,
  canDownload,
  onDownload,
}: {
  view: TxView;
  accounts: readonly string[];
  filters: TxFilters;
  onFilters: (f: TxFilters) => void;
  canDownload: boolean;
  onDownload: (ext: "pdf" | "csv" | "xlsx") => void;
}) {
  const set = <K extends keyof TxFilters>(k: K, v: TxFilters[K]) => onFilters({ ...filters, [k]: v });
  return (
    // Search on the left, the chips and Download on the right; narrower, the chips take their own row.
    <div className="flex flex-wrap items-center justify-between gap-6">
      <SearchInput
        value={filters.q}
        onValueChange={(q) => set("q", q)}
        onClear={() => set("q", "")}
        placeholder="Search..."
        aria-label="Search the transactions by date, account, method, number, reference or amount"
        containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
      />
      <div className="flex flex-wrap items-center gap-4">
        <FilterMenu
          name={TX_ACCOUNT_HEAD[view]}
          mode="one"
          anyLabel="All"
          options={accounts}
          value={filters.account}
          onChange={(v) => set("account", v)}
          pickedLabel={(v) => `${TX_ACCOUNT_HEAD[view]} · ${v}`}
        />
        <DateRangeFilter value={filters.range} onChange={(r) => set("range", r)} />
        <Menu
          label="Download the transactions shown"
          align="end"
          items={(["pdf", "csv", "xlsx"] as const).map((ext) => ({
            id: ext,
            label: ext.toUpperCase(),
            hint: ext === "pdf" ? "To read or print" : ext === "csv" ? "Plain text, for any spreadsheet" : "An Excel workbook",
            disabled: !canDownload,
            onSelect: () => onDownload(ext),
          }))}
          trigger={(props) => (
            <button {...props} type="button" aria-label="Download the transactions shown" className={cn(TRIGGER, TRIGGER_IDLE, "px-5")}>
              <Icon icon={Download04Icon} size={20} className="text-[color:var(--color-icon-default)]" />
            </button>
          )}
        />
      </div>
    </div>
  );
}

// ── The table ────────────────────────────────────────────────────────────────

function TxTable({ view, payer, rows, total, count, paged }: { view: TxView; payer: Payer; rows: readonly PartyTxn[]; total: number; count: number; paged: boolean }) {
  return (
    <div className="relative overflow-x-auto rounded-xl border border-solid border-border">
      <table className="w-full min-w-[960px] border-collapse text-left text-md leading-md">
        <caption className="sr-only">{`${TX_TITLE[view]}s of ${payer.name}, newest first`}</caption>
        <thead className="bg-bg-subtle">
          <tr>
            <th scope="col" className={cn(TH, STICKY, "bg-bg-subtle")}>
              Date
            </th>
            <th scope="col" className={TH}>
              {TX_ACCOUNT_HEAD[view]}
            </th>
            <th scope="col" className={TH}>
              Category
            </th>
            <th scope="col" className={TH}>
              Payment Method
            </th>
            <th scope="col" className={TH}>
              Reference No.
            </th>
            <th scope="col" className={cn(TH, "text-right")}>
              Amount
            </th>
            <th scope="col" className={cn(TH, "text-right")}>
              Balance
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-t border-solid border-border-subtle">
              <th scope="row" className={cn(TD, STICKY, "bg-bg-surface font-regular")}>
                {txDayWords(r.day)}
              </th>
              <td className={cn(TD, !r.account && !r.opening && "text-text-secondary")}>{txAccountWords(r)}</td>
              <td className={TD}>{r.category}</td>
              <td className={cn(TD, !r.method && "text-text-secondary")}>{r.method || "—"}</td>
              <td className={TD}>
                {r.entryId ? (
                  <span className="flex flex-col gap-1">
                    <Link
                      href={journalHref(r.entryId)}
                      aria-label={`${r.number ?? "Entry"}, open it in the Journal`}
                      className="w-fit rounded-sm text-text-brand underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-border-focus"
                    >
                      {r.number ?? "Not numbered"}
                    </Link>
                    {r.reference && <span className={CAPTION}>Ref. {r.reference}</span>}
                  </span>
                ) : (
                  <span className="text-text-secondary">—</span>
                )}
              </td>
              <td className={cn(TD, "text-right tabular-nums")}>{centsWords(r.amount)}</td>
              <td className={cn(TD, "text-right tabular-nums")}>{centsWords(r.balance)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot className="bg-bg-subtle">
          <tr className="border-t border-solid border-border">
            <td className={cn(TD, STICKY, "bg-bg-subtle")} />
            <td className={TD} colSpan={3} />
            <th scope="row" className={cn(TD, "font-semibold")}>
              <span className="flex flex-col gap-1">
                <span>Total Amount</span>
                {paged && <span className={cn(CAPTION, "font-regular")}>{`All ${count.toLocaleString("en-US")} rows shown`}</span>}
              </span>
            </th>
            <td className={cn(TD, "text-right font-semibold tabular-nums")}>{centsWords(total)}</td>
            <td className={TD} />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

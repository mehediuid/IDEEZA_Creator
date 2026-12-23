"use client";

// Chart of Accounts › Ledger Summary (Figma 11432:32514, its download 11432:32727 and calendar
// 11432:32941): one account's ledger over the list, in a wide DS ModalFrame (a sheet on a phone). The
// account's name is the title; under it "Chart of Accounts › 1000 › Ledger Summary" in plain words, the
// Date Range filter (every date to begin with) and the download (PDF · CSV · XLSX of the whole range).
// The table is the Figma's: Transaction Date, Transaction ID (the entry's number, a link to it in the
// Journal), Transaction Type (Debit or Credit), Payer Name, the Account Type and Detail Type of the
// account on the other side ("Split" when several share it), Amount, the running Balance; an "Opening
// balance" row first when the range starts after the account's first posting; the Total row (Total
// Amount = what the range moved the balance, Balance = the closing balance) under every page. The
// ledger is oldest first, 10 lines a page, and opens on its last page: the newest lines beside the
// closing balance.

import * as React from "react";
import Link from "next/link";
import { Download04Icon, Note01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Menu, ModalFrame, StateCard } from "@/components/ideeza";
import { Facts, Pager } from "@/components/freelance/kit";
import { DateRangeFilter } from "@/components/blog/list/date-range-filter";
import { TRIGGER, TRIGGER_IDLE } from "@/components/blog/list/popover";
import { usePostToast } from "@/components/innovations/toast";
import { rangeLabel, type DayKey, type DayRange } from "@/lib/blog/date-range";
import { centsWords, dayWords } from "@/lib/admin/journal";
import { ledgerOf } from "@/lib/admin/ledger";
import type { Account } from "@/lib/admin/accounts";
import { PAGE_SIZE } from "@/lib/freelance/catalog";
import { cn } from "@/lib/utils";
import { journalHref } from "../journal/journal-page";
import type { Books } from "../journal/use-journal";
import { EXTS, EXT_HINT, downloadLedger, txnIdWords, type Ext } from "./accounts-export";
import { ALL_DATES, firstDayOf, ledgerViewOf, type LedgerViewRow } from "./ledger-view";

// Fits the dialog from a 1280 px window: dates, numbers and money stay on one line, the words (Payer
// Name, Account Type, Detail Type) wrap, and heads may take two lines. Narrower, the box scrolls sideways.
const HEAD = "px-6 py-5 align-bottom text-sm font-semibold leading-sm text-text-secondary";
const CELL = "px-6 py-5 align-top text-md leading-md text-text-primary";
const ONE_LINE = "whitespace-nowrap";
const WORDS = "min-w-[96px] break-words";
/** The first column stays put while the table scrolls sideways, on an opaque ground. */
const STICKY = "sticky left-0";

export function LedgerSummary({ account, books, onClose }: { account: Account; books: Books; onClose: () => void }) {
  const toast = usePostToast();
  const [range, setRange] = React.useState<DayRange | null>(null);
  /** null: the last page (the newest lines). */
  const [page, setPage] = React.useState<number | null>(null);
  const today = books.today as DayKey;

  const view = React.useMemo(() => {
    const ledger = ledgerOf(books.postings, account, range ?? ALL_DATES(today));
    return ledgerViewOf(ledger, books.chart, books.types, firstDayOf(books.postings, account));
  }, [books, account, range, today]);

  // Pages are counted from the end: the newest page always holds 10 lines, page 1 the oldest remainder.
  const n = view.rows.length;
  const pageCount = Math.max(1, Math.ceil(n / PAGE_SIZE));
  const p = Math.min(page ?? pageCount, pageCount);
  const end = n - (pageCount - p) * PAGE_SIZE;
  const rows = view.rows.slice(Math.max(0, end - PAGE_SIZE), end);
  const rangeWords = range ? rangeLabel(range) : "All dates";

  const download = (ext: Ext) => {
    const name = downloadLedger(ext, account, view, today, `IDEEZA Ledger Summary · ${account.code} ${account.name} · ${rangeWords}`);
    toast(`${name} is downloading: ${view.lines.toLocaleString("en-US")} ${view.lines === 1 ? "line" : "lines"}.`);
  };

  return (
    <ModalFrame open onClose={onClose} title={account.name} size="xl" sheet>
      <div className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <p className="m-0 text-md font-medium leading-md text-text-secondary">
            Chart of Accounts › {account.code} › Ledger Summary
          </p>
          <div
            className="flex flex-wrap items-center gap-4"
            // The calendar's panel sits outside the dialog on the page: its own Tab cycle stays its own.
            onKeyDown={(e) => {
              if (e.key === "Tab" && !e.currentTarget.contains(e.target as Node)) e.nativeEvent.stopImmediatePropagation();
            }}
          >
            <DateRangeFilter
              value={range}
              onChange={(r) => {
                setRange(r);
                setPage(null);
              }}
            />
            <Menu
              label="Download this ledger"
              align="end"
              items={EXTS.map((ext) => ({ id: ext, label: ext.toUpperCase(), hint: EXT_HINT[ext], disabled: view.lines === 0, onSelect: () => download(ext) }))}
              trigger={(props) => (
                <button {...props} type="button" aria-label="Download this ledger" className={cn(TRIGGER, TRIGGER_IDLE, "px-5")}>
                  <Icon icon={Download04Icon} size={20} className="text-[color:var(--color-icon-default)]" />
                </button>
              )}
            />
          </div>
        </div>

        {view.lines === 0 ? (
          <div className="flex justify-center py-12">
            <StateCard
              tone="empty"
              icon={<Icon icon={Note01Icon} size={32} />}
              title={range ? "Nothing recorded in these dates" : "Nothing recorded yet"}
              body={
                range
                  ? `No entry moved ${account.name} ${rangeWords}. Its balance then: ${centsWords(view.closing)}.`
                  : `${account.name} has no opening balance and no entries yet. Its lines show here once an entry is posted to it.`
              }
            />
          </div>
        ) : (
          <>
            <p className="m-0 text-sm leading-sm text-text-secondary">
              {`${rangeWords} · ${view.lines.toLocaleString("en-US")} ${view.lines === 1 ? "line" : "lines"}, oldest first`}
            </p>
            <ul role="list" aria-label={`Ledger Summary of ${account.code} ${account.name}, ${rangeWords}`} className="m-0 flex list-none flex-col gap-6 p-0 md:hidden">
              {rows.map((r) => (
                <LedgerCard key={r.key} r={r} />
              ))}
              <li>
                <Facts rows={[["Total Amount", centsWords(view.total)], ["Balance", centsWords(view.closing)]]} />
              </li>
            </ul>
            <div className="relative hidden overflow-x-auto rounded-xl border border-solid border-border md:block">
              <table className="w-full border-collapse text-left">
                <caption className="sr-only">{`Ledger Summary of ${account.code} ${account.name}, ${rangeWords}`}</caption>
                <thead>
                  <tr>
                    <th scope="col" className={cn(HEAD, STICKY, "bg-bg-subtle")}>
                      Transaction Date
                    </th>
                    <th scope="col" className={cn(HEAD, "bg-bg-subtle")}>
                      Transaction ID
                    </th>
                    <th scope="col" className={cn(HEAD, "bg-bg-subtle")}>
                      Transaction Type
                    </th>
                    <th scope="col" className={cn(HEAD, "bg-bg-subtle")}>
                      Payer Name
                    </th>
                    <th scope="col" className={cn(HEAD, "bg-bg-subtle")}>
                      Account Type
                    </th>
                    <th scope="col" className={cn(HEAD, "bg-bg-subtle")}>
                      Detail Type
                    </th>
                    <th scope="col" className={cn(HEAD, "bg-bg-subtle text-right")}>
                      Amount
                    </th>
                    <th scope="col" className={cn(HEAD, "bg-bg-subtle text-right")}>
                      Balance
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <LedgerRow key={r.key} r={r} />
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-solid border-border">
                    <th scope="row" colSpan={6} className={cn(CELL, "bg-bg-subtle text-right font-semibold")}>
                      Total Amount
                    </th>
                    <td className={cn(CELL, ONE_LINE, "bg-bg-subtle text-right font-semibold tabular-nums")}>{centsWords(view.total)}</td>
                    <td className={cn(CELL, ONE_LINE, "bg-bg-subtle text-right font-semibold tabular-nums")}>{centsWords(view.closing)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <Pager page={p} pageCount={pageCount} onChange={setPage} />
          </>
        )}
      </div>
    </ModalFrame>
  );
}

function TxnId({ r }: { r: LedgerViewRow }) {
  return r.kind === "line" && r.entryId && r.number ? (
    <Link
      href={journalHref(r.entryId)}
      aria-label={`${r.number}: open it in the Journal`}
      className="whitespace-nowrap rounded-sm tabular-nums text-text-primary underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
    >
      {r.number}
    </Link>
  ) : (
    <span className="text-text-secondary">{txnIdWords(r)}</span>
  );
}

/** A line on a phone: the panel's stacked row, its id and day on top, then what the table's cells say. */
function LedgerCard({ r }: { r: LedgerViewRow }) {
  const facts: [string, React.ReactNode][] = [["Transaction Type", r.side ?? <Dash />], ["Payer Name", r.party || <Dash />]];
  if (r.kind !== "brought") facts.push(["Account Type", r.accountType || <Dash />], ["Detail Type", r.detailType || <Dash />]);
  facts.push(["Amount", r.amount === null ? <Dash /> : centsWords(r.amount)], ["Balance", centsWords(r.balance)]);
  return (
    <li className="flex flex-col gap-4 rounded-xl border border-solid border-border bg-bg-surface px-8 py-6">
      <div className="flex items-baseline justify-between gap-4 text-md leading-md">
        <TxnId r={r} />
        <span className="shrink-0 text-sm leading-sm text-text-secondary">{dayWords(r.day)}</span>
      </div>
      <dl className="m-0 flex flex-col gap-3">
        {facts.map(([k, v]) => (
          <div key={k} className="flex items-center justify-between gap-6">
            <dt className="shrink-0 text-sm leading-sm text-text-secondary">{k}</dt>
            <dd className="m-0 min-w-0 text-right text-md leading-md tabular-nums text-text-primary [overflow-wrap:anywhere]">{v}</dd>
          </div>
        ))}
      </dl>
    </li>
  );
}

function LedgerRow({ r }: { r: LedgerViewRow }) {
  const brought = r.kind === "brought";
  return (
    <tr className="border-t border-solid border-border-subtle">
      <th scope="row" className={cn(CELL, ONE_LINE, STICKY, "bg-bg-surface font-regular")}>
        {dayWords(r.day)}
      </th>
      <td className={cn(CELL, ONE_LINE)}>
        <TxnId r={r} />
      </td>
      <td className={cn(CELL, ONE_LINE)}>{r.side ?? <Dash />}</td>
      <td className={cn(CELL, WORDS)}>{r.party || <Dash />}</td>
      <td className={cn(CELL, WORDS)}>{brought ? <Dash /> : r.accountType || <Dash />}</td>
      <td className={cn(CELL, WORDS)}>{brought ? <Dash /> : r.detailType || <Dash />}</td>
      <td className={cn(CELL, ONE_LINE, "text-right tabular-nums")}>{r.amount === null ? <Dash /> : centsWords(r.amount)}</td>
      <td className={cn(CELL, ONE_LINE, "text-right tabular-nums")}>{centsWords(r.balance)}</td>
    </tr>
  );
}

function Dash() {
  return (
    <span className="text-text-tertiary">
      <span aria-hidden>–</span>
      <span className="sr-only">None</span>
    </span>
  );
}

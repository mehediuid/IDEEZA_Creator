"use client";

// The Balance Sheet's General Ledger (Figma Balance Sheet › BS-21 · Drill-down — GL detail): the rows an
// account's figure adds up to, opened by the figure itself. A DS ModalFrame (a bottom sheet under 768
// px): "General Ledger — Cash at bank (1000)", the line "From the Balance Sheet · As of … · This figure
// ($…) adds up to the rows below.", then Date · No · Type · Memo · Debit · Credit · Running with an
// Opening row, the account's lines (10 a page) and a Closing row (Σ Debit and Σ Credit in their columns); "Balance brought forward" only when the account moved before the first day. An entry's number
// opens that entry in the Journal (its own details: the Figma's BS-22 Journal Entry). Close.

import * as React from "react";
import Link from "next/link";
import { Button, ModalFrame } from "@/components/ideeza";
import { Pager, usePaged } from "@/components/freelance/kit";
import type { Account } from "@/lib/admin/accounts";
import { dayWords } from "@/lib/admin/journal";
import { ledgerOf, type Posting } from "@/lib/admin/ledger";
import { bracketWords, sideWords } from "@/lib/admin/statement-export";
import { addDays, type DayRange } from "@/lib/blog/date-range";
import { cn } from "@/lib/utils";
import { journalHref } from "../journal/journal-page";
import { CELL, HEAD, Money, Note, ScrollBox, TAP } from "./statement-parts";

export type LedgerAsk = {
  account: Account;
  /** The postings the figure is made of (the Transaction Type and the column's payer kept). */
  postings: readonly Posting[];
  range: DayRange;
  figure: number;
  /** "As of 18 Dec 2026", with the column's payer or type when there is one. */
  words: string;
};

const HEADS = ["Date", "No", "Type", "Memo", "Debit", "Credit", "Running"] as const;
const LEFT = "whitespace-nowrap px-6 py-4 text-left";

export function GeneralLedgerDialog({ ask, onClose }: { ask: LedgerAsk; onClose: () => void }) {
  const ledger = React.useMemo(() => ledgerOf(ask.postings, ask.account, ask.range), [ask]);
  const { page, setPage, pageCount, pageRows } = usePaged(ledger.rows, `${ask.account.name}|${ask.range.from}|${ask.range.to}`);
  const agrees = ledger.closing === ask.figure;
  // "Balance brought forward" only when the account moved before the first day; else its own first line leads.
  const broughtForward = React.useMemo(() => ask.postings.some((p) => p.account === ask.account.name && p.day < ask.range.from), [ask]);
  return (
    <ModalFrame
      open
      onClose={onClose}
      size="lg"
      sheet
      title={`General Ledger — ${ask.account.name} (${ask.account.code})`}
      description={`From the Balance Sheet · ${ask.words} · This figure (${bracketWords(ask.figure)}) adds up to the rows below.`}
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-4">
          <p className="m-0 text-sm leading-sm text-text-tertiary">Open an entry&apos;s number to see it in the Journal.</p>
          <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        <ScrollBox label={`General Ledger of ${ask.account.name}`}>
          <table className="w-full border-collapse text-md leading-md">
            <caption className="sr-only">{`${ask.account.name}'s lines from ${dayWords(ask.range.from)} to ${dayWords(ask.range.to)}, with the balance after each`}</caption>
            <thead className="bg-bg-subtle">
              <tr>
                {HEADS.map((h) => (
                  <th key={h} scope="col" className={cn(HEAD, h === "Debit" || h === "Credit" || h === "Running" ? "text-right" : "text-left")}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {broughtForward && (
                <tr className="border-0 border-t border-solid border-border-subtle text-text-tertiary">
                  <td className={LEFT}>{dayWords(addDays(ask.range.from, -1))}</td>
                  <td className={LEFT}>–</td>
                  <td className={LEFT}>Opening</td>
                  <td className={LEFT}>Balance brought forward</td>
                  <td className={CELL} />
                  <td className={CELL} />
                  <td className={CELL}>{bracketWords(ledger.opening)}</td>
                </tr>
              )}
              {pageRows.map((r) => (
                <tr key={r.key} className="border-0 border-t border-solid border-border-subtle text-text-primary">
                  <td className={LEFT}>{dayWords(r.day)}</td>
                  <td className={LEFT}>
                    {r.entry && r.number ? (
                      <Link
                        href={journalHref(r.entry.id)}
                        className="rounded-sm tabular-nums text-text-primary underline underline-offset-4 outline-none hover:text-text-brand focus-visible:ring-2 focus-visible:ring-border-focus"
                        aria-label={`${r.number}, ${dayWords(r.day)}: open it in the Journal`}
                      >
                        {r.number}
                      </Link>
                    ) : (
                      <span className="text-text-tertiary">–</span>
                    )}
                  </td>
                  <td className={LEFT}>{r.type}</td>
                  <td className="min-w-[200px] px-6 py-4 text-left">{r.description || r.party || "–"}</td>
                  <td className={CELL}>
                    <Money words={sideWords(r.debit)} />
                  </td>
                  <td className={CELL}>
                    <Money words={sideWords(r.credit)} />
                  </td>
                  <td className={CELL}>{bracketWords(r.balance)}</td>
                </tr>
              ))}
              <tr className="border-0 border-t border-solid border-border-strong bg-bg-subtle font-semibold text-text-primary">
                <td className={LEFT}>{dayWords(ask.range.to)}</td>
                <td className={LEFT}>–</td>
                <td className={LEFT}>Closing</td>
                <td className={LEFT}>Closing balance</td>
                <td className={CELL}>
                  <span className="sr-only">Σ Debit </span>
                  <Money words={sideWords(ledger.debit)} bold />
                </td>
                <td className={CELL}>
                  <span className="sr-only">Σ Credit </span>
                  <Money words={sideWords(ledger.credit)} bold />
                </td>
                <td className={CELL}>{bracketWords(ledger.closing)}</td>
              </tr>
            </tbody>
          </table>
        </ScrollBox>
        {ledger.rows.length === 0 && <Note>No lines in these dates: the figure is the balance brought forward.</Note>}
        {!agrees && (
          <Note tone="error">{`These rows end on ${bracketWords(ledger.closing)}, not ${bracketWords(ask.figure)}. Check the account's entries in the Journal.`}</Note>
        )}
        <Pager page={page} pageCount={pageCount} onChange={setPage} />
      </div>
    </ModalFrame>
  );
}

"use client";

// Finance › Balance Sheet (Figma Super Admin V2 › Balance Sheet — Redesign (all states), 16149:437185):
// what IDEEZA has and owes as of the period's end (lib/admin/ledger.ts balanceSheetOf), in two cards:
// Assets; Liabilities & Equity. Each card's groups are the Account Types (Current Assets, Non-Current
// Assets …), each with its accounts and its Total, then Total Assets / Total Liabilities, Total Equity,
// Total Liabilities & Equity. The Figma's "Profit/Loss (Cumulative)" column is each line's change over
// the period (+ / −).
// - A group folds (its chevron down while open, right when folded; its row carries its amount while
//   folded); Fold all / Open all does every group.
// - An account's amount opens its General Ledger (general-ledger-dialog.tsx): the rows that figure adds
//   up to, each entry's number opening it in the Journal.
// - Header row as the Journal's: "As of 18 Dec 2026" under the title ("· Grouped by month" with a Display
//   choice), All Dates ▾, Display ▾ (Payer/Payee, Transaction date ▸ Days, Months, Quarters, Weeks,
//   Years: a column each, as of its last day or of one payer's entries), Transaction Type ▾ and
//   Download (PDF · CSV · XLSX of exactly what is shown, every account whether its group is folded).
// - Nothing in the books as of the day: a line in the cards' place, the controls stay.

import * as React from "react";
import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, Page } from "@/components/ideeza";
import { PostToastProvider } from "@/components/innovations/toast";
import { LAUNCH } from "@/lib/admin/dashboard-data";
import { dayWords } from "@/lib/admin/journal";
import { TXN_WORD, balanceSheetOf, type BalanceSheet, type Posting, type StatementBy, type StatementColumn, type TxnKind } from "@/lib/admin/ledger";
import { balanceSheetLinesOf, bracketWords, changeWords, type BsLine } from "@/lib/admin/statement-export";
import type { DayKey, DayRange } from "@/lib/blog/date-range";
import { cn } from "@/lib/utils";
import { usePeriodInAddress } from "../../dashboard/period";
import { useBooks, type Books } from "../journal/use-journal";
import { GeneralLedgerDialog, type LedgerAsk } from "./general-ledger-dialog";
import { TxnFilter } from "./profit-and-loss-page";
import {
  CELL,
  HEAD,
  Money,
  Note,
  NothingHere,
  STICKY,
  SPLIT,
  ScrollBox,
  StatementHeader,
  StatementLoading,
  TAP,
  asOfDayOf,
  asOfIn,
  asOfWords,
  groupedWords,
  periodRangeOf,
  useStatementDownload,
} from "./statement-parts";

const TITLE = "Balance Sheet";
/** The Figma's Display list, in its order. */
const DISPLAY: readonly StatementBy[] = ["payee", "days", "months", "quarters", "weeks", "year"];

export function BalanceSheetPage() {
  return (
    <PostToastProvider>
      <Page>
        <BalanceSheetView />
      </Page>
    </PostToastProvider>
  );
}

/** Which column a figure is in: its days for the General Ledger, its words for the dialog's line. */
function askOf(books: Books, bs: BalanceSheet, line: BsLine, i: number, range: DayRange, day: DayKey, txn: TxnKind | "all"): LedgerAsk | null {
  const account = books.chart.find((a) => a.name === line.account);
  if (!account) return null;
  const c: StatementColumn = bs.columns[i];
  const byPayer = bs.by === "payee";
  const keep = (p: Posting) => (txn === "all" || p.txn === txn) && (!byPayer || p.payer === c.key);
  const postings = txn === "all" && !byPayer ? books.postings : books.postings.filter(keep);
  const dated = bs.by !== "none" && !byPayer;
  const to = dated ? c.to : day;
  const words = [asOfWords(to), ...(byPayer ? [c.label] : []), ...(txn !== "all" ? [TXN_WORD[txn]] : [])].join(" · ");
  return { account, postings, range: { from: dated ? c.from : range.from, to }, figure: line.cells[i], words };
}

function BalanceSheetView() {
  const books = useBooks();
  const [period, setPeriod] = usePeriodInAddress("all");
  const [by, setBy] = React.useState<StatementBy>("none");
  const [txn, setTxn] = React.useState<TxnKind | "all">("all");
  const [folded, setFolded] = React.useState<ReadonlySet<string>>(() => new Set());
  const [ask, setAsk] = React.useState<LedgerAsk | null>(null);
  const download = useStatementDownload(books?.today ?? null);

  const view = React.useMemo(() => {
    if (!books) return null;
    const range = periodRangeOf(period, books.today);
    const day = asOfDayOf(range, books.today);
    const first = books.postings[0]?.day ?? null;
    const before = !first || day < first || day < range.from;
    const bs = before ? null : balanceSheetOf(books.postings, books.chart, books.types, by, { from: range.from, to: day }, txn);
    const empty = !bs || bs.sections.every((s) => s.groups.length === 0);
    return { range, day, bs: empty ? null : bs, lines: bs && !empty ? balanceSheetLinesOf(bs) : [] };
  }, [books, period, by, txn]);

  if (!books || !view) return <StatementLoading title={TITLE} />;
  const { range, day, bs, lines } = view;
  const line = [asOfWords(day), ...(bs ? groupedWords(bs) : []), ...(txn !== "all" ? [TXN_WORD[txn]] : [])].join(" · ");
  const groupIds = lines.filter((l) => l.kind === "group").map((l) => `${l.section}|${l.type}`);
  const allFolded = groupIds.length > 0 && groupIds.every((g) => folded.has(g));
  const toggle = (id: string) =>
    setFolded((f) => {
      const next = new Set(f);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // Assets against Liabilities & Equity, column by column (it shouldn't happen).
  const totalOf = (id: string) => bs?.sections.flatMap((s) => s.totals).find((t) => t.id === id);
  const assets = totalOf("total-assets");
  const claims = totalOf("total-liabilities-equity");
  const off = bs && assets && claims ? bs.columns.filter((_, i) => assets.cells[i] !== claims.cells[i]) : [];

  return (
    <>
      <StatementHeader
        title={TITLE}
        line={line}
        period={period}
        onPeriod={setPeriod}
        today={books.today}
        display={{ value: by, options: DISPLAY, onChange: setBy }}
        filters={<TxnFilter value={txn} onChange={setTxn} />}
        download={{
          label: "Download the balance sheet shown",
          disabled: !bs,
          onPick: (ext) => download(bs && { kind: "balance-sheet", data: bs }, ext, `IDEEZA ${TITLE} · ${line}`),
        }}
      />

      {!bs ? (
        <NothingHere
          title={txn !== "all" ? `No ${TXN_WORD[txn]} in the books ${asOfIn(day)}` : `Nothing in the books ${asOfIn(day)}`}
          body={txn !== "all" ? undefined : `IDEEZA's books start on ${dayWords(LAUNCH)}. Pick dates from then on.`}
          action={
            txn !== "all"
              ? { label: "Show all transactions", onClick: () => setTxn("all") }
              : period.span !== "all"
                ? { label: "Show all dates", onClick: () => setPeriod({ span: "all" }) }
                : undefined
          }
        />
      ) : (
        <div className="flex flex-col gap-6">
          <div className="flex justify-end">
            <Button type="button" hierarchy="ghost" size="sm" className={TAP} onClick={() => setFolded(allFolded ? new Set() : new Set(groupIds))}>
              {allFolded ? "Open all" : "Fold all"}
            </Button>
          </div>
          {bs.sections.map((s) => (
            <Section
              key={s.id}
              bs={bs}
              label={s.label}
              lines={lines.filter((l) => l.section === s.label)}
              folded={folded}
              onToggle={toggle}
              onOpen={(l, i) => setAsk(askOf(books, bs, l, i, range, day, txn))}
            />
          ))}
          {off.length > 0 && (
            <Note tone="error">{`Assets and Liabilities & Equity don't agree ${off.map((c) => (bs.by === "none" ? asOfIn(day) : `in ${c.label}`)).join(", ")}. Check the entries posted on those days in the Journal.`}</Note>
          )}
        </div>
      )}

      {ask && <GeneralLedgerDialog ask={ask} onClose={() => setAsk(null)} />}
    </>
  );
}

function Section({
  bs,
  label,
  lines,
  folded,
  onToggle,
  onOpen,
}: {
  bs: BalanceSheet;
  label: string;
  lines: BsLine[];
  folded: ReadonlySet<string>;
  onToggle: (id: string) => void;
  onOpen: (l: BsLine, i: number) => void;
}) {
  const uid = React.useId();
  const one = bs.by === "none";
  const span = bs.columns.length + 1;
  const idOf = (l: BsLine) => `${l.section}|${l.type}`;
  const rowsOf = (type: string) => lines.filter((l) => l.kind === "account" && l.type === type);
  const cellsOf = (l: BsLine, opts: { bold?: boolean; empty?: boolean; drill?: boolean }) => (
    <>
      {l.cells.map((c, i) => (
        <td key={i} className={cn(CELL, !one && SPLIT)}>
          {opts.empty ? null : opts.drill && c !== 0 ? (
            <button
              type="button"
              onClick={() => onOpen(l, i)}
              aria-label={`${l.label}, ${bracketWords(c)}${one ? "" : `, ${bs.columns[i].label}`}: open its General Ledger`}
              className="cursor-pointer rounded-sm border-0 bg-transparent p-0 tabular-nums text-text-primary underline decoration-border-strong underline-offset-4 outline-none hover:text-text-brand hover:decoration-current focus-visible:ring-2 focus-visible:ring-border-focus"
            >
              {bracketWords(c)}
            </button>
          ) : (
            <Money words={bracketWords(c)} bold={opts.bold} />
          )}
        </td>
      ))}
      <td className={cn(CELL, SPLIT)}>{opts.empty ? null : <Money words={changeWords(l.change)} bold={opts.bold} />}</td>
    </>
  );

  return (
    <ScrollBox label={`${label}, ${TITLE}`}>
      <table className="w-full border-collapse text-md leading-md">
        <caption className="sr-only">{`${label}: each Account Type's accounts and totals, and each line's change over the period`}</caption>
        <thead className="bg-bg-subtle">
          <tr>
            <th scope="col" className={cn(STICKY, HEAD, "bg-bg-subtle text-text-primary")}>
              {label}
            </th>
            {one ? (
              <th scope="col" className={cn(HEAD, "text-right")}>
                Amount (USD)
              </th>
            ) : (
              bs.columns.map((c) => (
                <th key={c.key} scope="col" className={cn(HEAD, SPLIT, "text-right")}>
                  {c.label}
                </th>
              ))
            )}
            <th scope="col" className={cn(HEAD, SPLIT, "text-right")}>
              Profit/Loss <span className="font-regular text-text-tertiary">(Cumulative)</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l, k) => {
            if (l.kind === "group") {
              const open = !folded.has(idOf(l));
              const ids = rowsOf(l.type).map((_, j) => `${uid}-${l.type.replace(/\W+/g, "-")}-${j}`);
              return (
                <tr key={`g-${l.type}`} className="border-0 border-t border-solid border-border-subtle">
                  <th scope="rowgroup" className={cn(STICKY, "bg-bg-page px-2 py-2")}>
                    <button
                      type="button"
                      aria-expanded={open}
                      aria-controls={ids.join(" ") || undefined}
                      onClick={() => onToggle(idOf(l))}
                      className="flex w-full cursor-pointer items-center gap-3 rounded-md border-0 bg-transparent px-4 py-2 text-left text-md font-medium leading-md text-text-primary outline-none hover:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-border-focus max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]"
                    >
                      <span className={cn("inline-flex text-text-secondary transition-transform duration-fast motion-reduce:transition-none", !open && "-rotate-90")}>
                        <Icon icon={ArrowDown01Icon} size={18} />
                      </span>
                      {l.label}
                      <span className="sr-only">{open ? ", shown" : ", folded: only its total shows"}</span>
                    </button>
                  </th>
                  {cellsOf(l, { empty: open })}
                </tr>
              );
            }
            if (l.kind === "account") {
              const j = rowsOf(l.type).indexOf(l);
              return (
                <tr key={`a-${l.type}-${l.label}`} id={`${uid}-${l.type.replace(/\W+/g, "-")}-${j}`} hidden={folded.has(idOf(l))} className="border-0 border-t border-solid border-border-subtle">
                  <th scope="row" className={cn(STICKY, "whitespace-normal bg-bg-page py-4 pl-16 pr-6 font-regular text-text-primary")}>
                    {l.label}
                  </th>
                  {cellsOf(l, { drill: l.drill })}
                </tr>
              );
            }
            const total = l.kind === "total";
            return (
              <tr key={`t-${k}-${l.label}`} className={cn("border-0 border-t border-solid border-border-strong", total && "bg-bg-subtle")}>
                <th scope="row" className={cn(STICKY, "whitespace-normal px-3 py-4 md:px-6 font-semibold text-text-primary", total ? "bg-bg-subtle" : "bg-bg-page")}>
                  {l.label}
                </th>
                {cellsOf(l, { bold: true })}
              </tr>
            );
          })}
          {lines.length === 0 && (
            <tr>
              <td colSpan={span + 1} className="px-3 py-4 md:px-6 text-text-tertiary">
                Nothing here for these dates.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </ScrollBox>
  );
}

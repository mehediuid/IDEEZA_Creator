"use client";

// Finance › Profit & Loss (Figma Super Admin V2 › Profit & Loss — Updated per Finance Spec, 16071:22252):
// what IDEEZA earned and spent over the period (lib/admin/ledger.ts profitAndLossOf), as the Figma's
// statement: INCOME and its lines, Total Income, Less: Cost of Service, Gross Profit, OPERATING
// EXPENSES, Total Operating Expenses, Operating Income (EBIT), NON-OPERATING REVENUE & EXPENSES, Total
// Non-Operating, Profit Before Tax (PBT), Income Tax Expense and Net Income in the brand ink. Costs in
// brackets, "-" for nothing.
// - Header row as the Journal's: the period's dates under the title ("· Grouped by month" with a Display
//   choice), All Dates ▾, Display ▾ (Payer/Payee, Employee, Transaction date ▸ Days, Months, Quarters,
//   Weeks, Years: Category, a column each, then Total), Transaction Type ▾ (All · Internal · External ·
//   Bank · Crypto) and Download (PDF · CSV · XLSX of exactly what is shown).
// - Nothing earned or spent in the period: a line in the table's place, the controls stay.

import * as React from "react";
import { Page } from "@/components/ideeza";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { PostToastProvider } from "@/components/innovations/toast";
import { TXN_KINDS, TXN_SHORT, TXN_WORD, profitAndLossOf, type PlRow, type StatementBy, type TxnKind } from "@/lib/admin/ledger";
import { bracketWords } from "@/lib/admin/statement-export";
import { cn } from "@/lib/utils";
import { usePeriodInAddress } from "../../dashboard/period";
import { useBooks } from "../journal/use-journal";
import { CELL, HEAD, Money, NothingHere, STICKY, SPLIT, ScrollBox, StatementHeader, StatementLoading, daysWords, groupedWords, periodRangeOf, useStatementDownload } from "./statement-parts";

const TITLE = "Profit & Loss";
/** The Figma's Display list, in its order. */
const DISPLAY: readonly StatementBy[] = ["payee", "employee", "days", "months", "quarters", "weeks", "year"];
/** The Figma's "All Transaction", with its plural (its own line under the title says "All Transactions"). */
export const TXN_ANY = "All Transactions";
const TXN_OF = new Map(TXN_KINDS.map((t) => [TXN_WORD[t], t] as const));

export function ProfitAndLossPage() {
  return (
    <PostToastProvider>
      <Page>
        <ProfitAndLoss />
      </Page>
    </PostToastProvider>
  );
}

/** The Figma's Transaction Type ▾, shared with the Balance Sheet. */
export function TxnFilter({ value, onChange }: { value: TxnKind | "all"; onChange: (t: TxnKind | "all") => void }) {
  return (
    <FilterMenu
      name="Transaction Type"
      mode="one"
      anyLabel={TXN_ANY}
      options={TXN_KINDS.map((t) => TXN_WORD[t])}
      value={value === "all" ? null : TXN_WORD[value]}
      onChange={(v) => onChange((v ? TXN_OF.get(v) : undefined) ?? "all")}
      pickedLabel={(v) => `Type · ${TXN_SHORT[TXN_OF.get(v) ?? "internal"]}`}
    />
  );
}

const ROW_LOOK: Record<PlRow["kind"], { row: string; head: string }> = {
  section: { row: "border-border-subtle", head: "bg-bg-page pt-8 text-sm font-semibold uppercase leading-sm tracking-caps text-text-secondary" },
  line: { row: "border-border-subtle", head: "bg-bg-page font-regular text-text-primary" },
  subtotal: { row: "border-border-strong bg-bg-subtle font-semibold", head: "bg-bg-subtle font-semibold text-text-primary" },
  net: { row: "border-border-strong bg-bg-subtle font-semibold text-text-brand", head: "bg-bg-subtle font-semibold text-text-brand" },
};

function ProfitAndLoss() {
  const books = useBooks();
  const [period, setPeriod] = usePeriodInAddress("all");
  const [by, setBy] = React.useState<StatementBy>("none");
  const [txn, setTxn] = React.useState<TxnKind | "all">("all");
  const download = useStatementDownload(books?.today ?? null);

  const view = React.useMemo(() => {
    if (!books) return null;
    const range = periodRangeOf(period, books.today);
    return { range, pl: profitAndLossOf(books.postings, books.chart, by, range, txn) };
  }, [books, period, by, txn]);

  if (!books || !view) return <StatementLoading title={TITLE} />;
  const { range, pl } = view;
  const line = [daysWords(range), ...groupedWords(pl), ...(txn !== "all" ? [TXN_WORD[txn]] : [])].join(" · ");
  const one = by === "none";
  const empty = pl.counted === 0;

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
          label: "Download the profit and loss shown",
          disabled: empty,
          onPick: (ext) => download({ kind: "profit-and-loss", data: pl }, ext, `IDEEZA ${TITLE} · ${line}`),
        }}
      />

      {empty ? (
        <NothingHere
          title={txn !== "all" ? `Nothing earned or spent through a ${TXN_WORD[txn]} in these dates` : "Nothing earned or spent in these dates"}
          body={daysWords(range)}
          action={
            txn !== "all"
              ? { label: "Show all transactions", onClick: () => setTxn("all") }
              : period.span !== "all"
                ? { label: "Show all dates", onClick: () => setPeriod({ span: "all" }) }
                : undefined
          }
        />
      ) : (
        <ScrollBox label={`${TITLE}, ${line}`}>
          <table className="w-full border-collapse text-md leading-md">
            <caption className="sr-only">{`${TITLE} for ${daysWords(range)}: income, costs in brackets, and the net income`}</caption>
            <thead className="bg-bg-subtle">
              <tr>
                <th scope="col" className={cn(STICKY, HEAD, "bg-bg-subtle")}>
                  Category
                </th>
                {one ? (
                  <th scope="col" className={cn(HEAD, "text-right")}>
                    Amount
                  </th>
                ) : (
                  <>
                    {pl.columns.map((c) => (
                      <th key={c.key} scope="col" className={cn(HEAD, SPLIT, "text-right")}>
                        {c.label}
                      </th>
                    ))}
                    <th scope="col" className={cn(HEAD, SPLIT, "text-right")}>
                      Total
                    </th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {pl.rows.map((r) => {
                const look = ROW_LOOK[r.kind];
                const strong = r.kind === "subtotal" || r.kind === "net";
                return (
                  <tr key={r.id} className={cn("border-0 border-t border-solid", look.row)}>
                    <th scope={r.kind === "section" ? "rowgroup" : "row"} className={cn(STICKY, "whitespace-normal px-3 py-4 md:px-6", look.head)}>
                      {r.label}
                    </th>
                    {r.kind === "section" ? (
                      <td colSpan={one ? 1 : pl.columns.length + 1} className="bg-bg-page" />
                    ) : one ? (
                      <td className={CELL}>
                        <Money words={bracketWords(r.total)} bold={strong} />
                      </td>
                    ) : (
                      <>
                        {r.cells.map((c, i) => (
                          <td key={i} className={cn(CELL, SPLIT)}>
                            <Money words={bracketWords(c)} bold={strong} />
                          </td>
                        ))}
                        <td className={cn(CELL, SPLIT)}>
                          <Money words={bracketWords(r.total)} bold />
                        </td>
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </ScrollBox>
      )}
    </>
  );
}

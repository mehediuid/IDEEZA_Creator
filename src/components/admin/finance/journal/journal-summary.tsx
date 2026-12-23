"use client";

// Finance › Journal with a Display choice (Figma › Display filter applied — Redesign, 16007:257409): the
// books summed up instead of the list. A block per transaction type (Journal, Receive, Expense, Bill) with
// its chevron to fold it, a row per account and the block's Total; a column per day, week, month,
// quarter, year, payer or payee, or person who made the entry, each with Debit and Credit, and the Total
// column at the end on the head's tint. The table scrolls sideways under its own frame (the Figma's
// scroll bar), the first column stays put while it does. The rules are lib/admin/journal.ts summaryOf.

import * as React from "react";
import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { SUMMARY_TYPE_WORD, type Summary, type SummaryBy, type Sums } from "@/lib/admin/journal";
import { cn } from "@/lib/utils";
import { Amount } from "../journal-table";

/** The first column stays put; narrower on a phone so the amounts keep the room. */
const STICKY = "sticky left-0 min-w-[144px] max-w-[160px] text-left md:min-w-[200px] md:max-w-[280px]";
const HEAD = "whitespace-nowrap px-6 py-4 text-sm font-semibold leading-sm text-text-secondary";
const LABEL = "whitespace-nowrap px-6 py-4 text-right text-sm font-regular leading-sm text-text-secondary";
const CELL = "whitespace-nowrap px-6 py-4 text-right";
/** The hairline before each column's Debit (the Figma's dividers between columns). */
const SPLIT = "border-0 border-l border-solid border-border-subtle";
const TOTAL_TINT = "bg-bg-subtle";

const CAPTION: Record<SummaryBy, string> = {
  payee: "by payer or payee",
  employee: "by who made the entry",
  days: "by day",
  weeks: "by week",
  months: "by month",
  quarters: "by quarter",
  year: "by year",
};

export function JournalSummary({ summary }: { summary: Summary }) {
  const [folded, setFolded] = React.useState<ReadonlySet<string>>(() => new Set());
  const uid = React.useId();
  const { columns, groups } = summary;
  const toggle = (type: string) =>
    setFolded((f) => {
      const next = new Set(f);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });

  const sums = (cells: readonly Sums[], total: Sums, bold?: boolean) => (
    <>
      {cells.map((c, i) => (
        <React.Fragment key={i}>
          <td className={cn(CELL, SPLIT)}>
            <Amount cents={c.debit} total={bold} />
          </td>
          <td className={CELL}>
            <Amount cents={c.credit} total={bold} />
          </td>
        </React.Fragment>
      ))}
      <td className={cn(CELL, SPLIT, TOTAL_TINT)}>
        <Amount cents={total.debit} total />
      </td>
      <td className={cn(CELL, TOTAL_TINT)}>
        <Amount cents={total.credit} total />
      </td>
    </>
  );

  return (
    <div
      role="region"
      aria-label={`Journal summary ${CAPTION[summary.by]}`}
      tabIndex={0}
      className="ds-scroll relative overflow-x-auto rounded-xl border border-solid border-border outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
    >
      <table className="w-full border-collapse text-md leading-md">
        <caption className="sr-only">{`The books ${CAPTION[summary.by]}: each transaction type's accounts with their debits and credits, and the total`}</caption>
        <thead className="bg-bg-subtle">
          <tr>
            <th scope="col" className={cn(STICKY, HEAD, "bg-bg-subtle")}>
              Transaction Type
            </th>
            {columns.map((c) => (
              <th key={c.key} scope="colgroup" colSpan={2} className={cn(HEAD, SPLIT, "text-center")}>
                {c.label}
              </th>
            ))}
            <th scope="colgroup" colSpan={2} className={cn(HEAD, SPLIT, "text-center")}>
              Total
            </th>
          </tr>
        </thead>
        {groups.map((g) => {
          const open = !folded.has(g.type);
          const rowsId = `${uid}-${g.type}`;
          const word = SUMMARY_TYPE_WORD[g.type];
          return (
            <tbody key={g.type} className="border-0 border-t border-solid border-border">
              <tr>
                <th scope="rowgroup" className={cn(STICKY, "bg-bg-page px-2 py-2")}>
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={g.rows.map((_, i) => `${rowsId}-${i}`).join(" ")}
                    onClick={() => toggle(g.type)}
                    className="flex w-full cursor-pointer items-center gap-3 rounded-md border-0 bg-transparent px-2 py-2 text-left md:px-6 text-md font-semibold leading-md text-text-primary outline-none hover:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-border-focus max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]"
                  >
                    <span
                      className={cn("inline-flex text-text-secondary transition-transform duration-fast motion-reduce:transition-none", open && "rotate-90")}
                    >
                      <Icon icon={ArrowRight01Icon} size={18} />
                    </span>
                    {word}
                    <span className="sr-only">{open ? ", shown" : ", folded: only its total shows"}</span>
                  </button>
                </th>
                {columns.map((c) => (
                  <React.Fragment key={c.key}>
                    <th scope="col" className={cn(LABEL, SPLIT)}>
                      Debit
                    </th>
                    <th scope="col" className={LABEL}>
                      Credit
                    </th>
                  </React.Fragment>
                ))}
                <th scope="col" className={cn(LABEL, SPLIT, TOTAL_TINT)}>
                  Debit
                </th>
                <th scope="col" className={cn(LABEL, TOTAL_TINT)}>
                  Credit
                </th>
              </tr>
              {g.rows.map((r, i) => (
                <tr key={r.account} id={`${rowsId}-${i}`} hidden={!open} className="border-0 border-t border-solid border-border-subtle">
                  <th scope="row" className={cn(STICKY, "bg-bg-page px-2 py-4 font-regular text-text-primary")}>
                    <Indented>
                      <span className="min-w-0 break-words md:truncate" title={r.account}>
                        {r.account}
                      </span>
                    </Indented>
                  </th>
                  {sums(r.cells, r.total)}
                </tr>
              ))}
              <tr className="border-0 border-t border-solid border-border bg-bg-subtle">
                <th scope="row" className={cn(STICKY, "bg-bg-subtle px-2 py-4 font-semibold text-text-primary")}>
                  <Indented>
                    <span>
                      Total<span className="sr-only">{` for ${word}`}</span>
                    </span>
                  </Indented>
                </th>
                {sums(g.cells, g.total, true)}
              </tr>
            </tbody>
          );
        })}
      </table>
    </div>
  );
}

/** A row's name, lined up under its block's name (past the chevron's room). */
function Indented({ children }: { children: React.ReactNode }) {
  return (
    <span className="flex min-w-0 items-center gap-3 px-2 md:px-6">
      <span aria-hidden className="invisible inline-flex shrink-0">
        <Icon icon={ArrowRight01Icon} size={18} />
      </span>
      {children}
    </span>
  );
}

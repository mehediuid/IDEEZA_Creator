"use client";

// Finance › Trial Balance (Figma Super Admin V2 › Trial Balance, 11517:671664, and its dev note
// 16309:21918): every account's balance as of the period's end, on its side (Debit or Credit), with the
// Total row under them; the year closes into Retained earnings (lib/admin/ledger.ts trialBalanceOf).
// - Header row as the Journal's: "Trial Balance", "As of 18 Dec 2026" under it ("· Grouped by month" with
//   a Display choice), All Dates ▾, Display ▾ (Months · Quarters · Weeks · Years: a column per month …,
//   each as of its last day, two header rows: the column over Debit · Credit), Balance Sector ▾ (All ·
//   Company · Bank · Platform Balance), the dev note's "Hide zero-balance accounts" switch (on to begin
//   with), and Download (PDF · CSV · XLSX of exactly what is shown).
// - A filter that hides accounts makes the totals cover the rows shown, and the page says so. If the
//   debits ever stop agreeing with the credits, the page says that too.
// - Nothing in the books for the dates (before launch): a line in the table's place, the controls stay.

import * as React from "react";
import { Page, Toggle } from "@/components/ideeza";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { PostToastProvider } from "@/components/innovations/toast";
import { LAUNCH } from "@/lib/admin/dashboard-data";
import { SECTORS, SECTOR_WORD, trialBalanceOf, type BalanceSector, type StatementBy } from "@/lib/admin/ledger";
import { dayWords } from "@/lib/admin/journal";
import { sideWords } from "@/lib/admin/statement-export";
import { cn } from "@/lib/utils";
import { usePeriodInAddress } from "../../dashboard/period";
import { useBooks } from "../journal/use-journal";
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
  asOfDayOf,
  asOfIn,
  asOfWords,
  groupedWords,
  periodRangeOf,
  useStatementDownload,
} from "./statement-parts";

const TITLE = "Trial Balance";
type TbBy = Exclude<StatementBy, "payee" | "employee">;
/** The Figma's Display list for this page, in its order. */
const DISPLAY: readonly TbBy[] = ["months", "quarters", "weeks", "year"];
const SECTOR_OF = new Map(SECTORS.map((s) => [SECTOR_WORD[s], s] as const));

export function TrialBalancePage() {
  return (
    <PostToastProvider>
      <Page>
        <TrialBalance />
      </Page>
    </PostToastProvider>
  );
}

function TrialBalance() {
  const books = useBooks();
  const [period, setPeriod] = usePeriodInAddress("all");
  const [by, setBy] = React.useState<TbBy>("none");
  const [sector, setSector] = React.useState<BalanceSector>("all");
  const [hideZero, setHideZero] = React.useState(true);
  const download = useStatementDownload(books?.today ?? null);

  const view = React.useMemo(() => {
    if (!books) return null;
    const range = periodRangeOf(period, books.today);
    const day = asOfDayOf(range, books.today);
    const first = books.postings[0]?.day ?? null;
    const empty = !first || day < first || day < range.from;
    const tb = empty ? null : trialBalanceOf(books.postings, books.chart, by, { from: range.from, to: day }, { sector, hideZero });
    return { range, day, tb };
  }, [books, period, by, sector, hideZero]);

  if (!books || !view) return <StatementLoading title={TITLE} />;
  const { day, tb } = view;
  const line = [asOfWords(day), ...(tb ? groupedWords(tb) : []), ...(sector !== "all" ? [SECTOR_WORD[sector]] : [])].join(" · ");
  const one = by === "none";
  const unbalanced = tb && sector === "all" ? tb.columns.filter((_, i) => tb.totals[i].debit !== tb.totals[i].credit) : [];

  return (
    <>
      <StatementHeader
        title={TITLE}
        line={line}
        period={period}
        onPeriod={setPeriod}
        today={books.today}
        display={{ value: by, options: DISPLAY, onChange: (v) => setBy(v as TbBy) }}
        filters={
          <>
            <FilterMenu
              name="Balance Sector"
              mode="one"
              anyLabel={SECTOR_WORD.all}
              options={SECTORS.map((s) => SECTOR_WORD[s])}
              value={sector === "all" ? null : SECTOR_WORD[sector]}
              onChange={(v) => setSector((v ? SECTOR_OF.get(v) : undefined) ?? "all")}
            />
            <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-3 text-md leading-md text-text-secondary [@media(pointer:coarse)]:min-h-[var(--touch-min)]">
              <Toggle size="sm" checked={hideZero} onChange={() => setHideZero((h) => !h)} aria-label="Hide zero-balance accounts" />
              <span aria-hidden>Hide zero-balance accounts</span>
            </label>
          </>
        }
        download={{
          label: "Download the trial balance shown",
          disabled: !tb || tb.rows.length === 0,
          onPick: (ext) => download(tb && { kind: "trial-balance", data: tb }, ext, `IDEEZA ${TITLE} · ${line}`),
        }}
      />

      {!tb ? (
        <NothingHere
          title={`Nothing in the books ${asOfIn(day)}`}
          body={`IDEEZA's books start on ${dayWords(LAUNCH)}. Pick dates from then on.`}
          action={period.span !== "all" ? { label: "Show all dates", onClick: () => setPeriod({ span: "all" }) } : undefined}
        />
      ) : tb.rows.length === 0 ? (
        <NothingHere
          title={sector !== "all" ? `No ${SECTOR_WORD[sector]} account has a balance ${asOfIn(day)}` : `No account has a balance ${asOfIn(day)}`}
          action={{
            label: "Show every account",
            onClick: () => {
              setSector("all");
              setHideZero(false);
            },
          }}
        />
      ) : (
        <div className="flex flex-col gap-4">
          <ScrollBox label={`${TITLE}, ${line}`}>
            <table className="w-full border-collapse text-md leading-md">
              <caption className="sr-only">{`${TITLE}: each account's balance ${asOfIn(day)} on its side, Debit or Credit, and the totals`}</caption>
              <thead className="bg-bg-subtle">
                <tr>
                  <th scope="col" rowSpan={one ? 1 : 2} className={cn(STICKY, HEAD, "bg-bg-subtle")}>
                    Accounts Title
                  </th>
                  {one ? (
                    <>
                      <th scope="col" className={cn(HEAD, "text-right")}>
                        Debit
                      </th>
                      <th scope="col" className={cn(HEAD, "text-right")}>
                        Credit
                      </th>
                    </>
                  ) : (
                    tb.columns.map((c) => (
                      <th key={c.key} scope="colgroup" colSpan={2} className={cn(HEAD, SPLIT, "text-center")}>
                        {c.label}
                      </th>
                    ))
                  )}
                </tr>
                {!one && (
                  <tr className="border-0 border-t border-solid border-border-subtle">
                    {tb.columns.map((c) => (
                      <React.Fragment key={c.key}>
                        <th scope="col" className={cn(HEAD, SPLIT, "text-right font-regular")}>
                          Debit
                        </th>
                        <th scope="col" className={cn(HEAD, "text-right font-regular")}>
                          Credit
                        </th>
                      </React.Fragment>
                    ))}
                  </tr>
                )}
              </thead>
              <tbody>
                {tb.rows.map((r) => (
                  <tr key={r.account.name} className="border-0 border-t border-solid border-border-subtle">
                    <th scope="row" className={cn(STICKY, "bg-bg-page px-3 py-4 md:px-6 font-regular text-text-primary")}>
                      <span className="mr-1 tabular-nums text-text-tertiary">{r.account.code}</span>{" "}
                      {r.account.name}
                    </th>
                    {r.cells.map((c, i) => (
                      <React.Fragment key={i}>
                        <td className={cn(CELL, !one && SPLIT)}>
                          <Money words={sideWords(c.debit)} />
                        </td>
                        <td className={CELL}>
                          <Money words={sideWords(c.credit)} />
                        </td>
                      </React.Fragment>
                    ))}
                  </tr>
                ))}
                <tr className="border-0 border-t border-solid border-border-strong bg-bg-subtle">
                  <th scope="row" className={cn(STICKY, "bg-bg-subtle px-3 py-4 md:px-6 font-semibold text-text-primary")}>
                    Total
                  </th>
                  {tb.totals.map((t, i) => (
                    <React.Fragment key={i}>
                      <td className={cn(CELL, !one && SPLIT)}>
                        <Money words={sideWords(t.debit)} bold />
                      </td>
                      <td className={CELL}>
                        <Money words={sideWords(t.credit)} bold />
                      </td>
                    </React.Fragment>
                  ))}
                </tr>
              </tbody>
            </table>
          </ScrollBox>
          {unbalanced.length > 0 && (
            <Note tone="error">{`Debits and credits don't agree ${unbalanced.map((c) => (one ? asOfIn(day) : `in ${c.label}`)).join(", ")}. Check the entries posted on those days in the Journal.`}</Note>
          )}
          {(sector !== "all" || tb.hidden > 0) && (
            <Note>
              {[
                sector !== "all" ? `Only ${SECTOR_WORD[sector]} accounts are shown, so the totals cover these accounts alone and their debits and credits need not agree.` : null,
                tb.hidden > 0 ? `${tb.hidden} ${tb.hidden === 1 ? "account has" : "accounts have"} no balance and ${tb.hidden === 1 ? "is" : "are"} hidden.` : null,
              ]
                .filter(Boolean)
                .join(" ")}
            </Note>
          )}
        </div>
      )}
    </>
  );
}

// Chart of Accounts › Ledger Summary as drawn (Figma 11432:32514): an account's ledger (lib/admin/ledger.ts
// ledgerOf) as the Figma's rows — Transaction Date, Transaction ID, Transaction Type (Debit or Credit),
// Payer Name, the Account Type and Detail Type of the account on the other side, Amount, Balance — with an
// "Opening balance" row first when the range starts after the account's first posting, and the Total
// row (Total Amount = what the range moved the balance, Balance = the closing balance). The page and its
// PDF · CSV · XLSX read the same rows.

import type { DayKey, DayRange } from "@/lib/blog/date-range";
import { typeNameOf, type Account, type AccountType } from "@/lib/admin/accounts";
import type { Ledger, Posting } from "@/lib/admin/ledger";

export type LedgerViewRow = {
  key: string;
  kind: "line" | "opening" | "brought";
  day: DayKey;
  /** The Journal entry's id and number (a line of an entry). */
  entryId: string | null;
  number: string | null;
  side: "Debit" | "Credit" | null;
  party: string;
  accountType: string;
  detailType: string;
  /** Above zero, or null on the brought-forward row. */
  amount: number | null;
  balance: number;
};

export type LedgerView = { rows: LedgerViewRow[]; lines: number; total: number; closing: number };

/** No date range: every day up to today. */
export const ALL_DATES = (today: DayKey): DayRange => ({ from: "0000-01-01", to: today });

/** The first day the account has a posting on, or null. */
export function firstDayOf(postings: readonly Posting[], account: Pick<Account, "name">): DayKey | null {
  for (const p of postings) if (p.account === account.name) return p.day;
  return null;
}

export function ledgerViewOf(ledger: Ledger, chart: readonly Account[], types: readonly AccountType[], firstDay: DayKey | null): LedgerView {
  const byName = new Map(chart.map((a) => [a.name, a] as const));
  const rows: LedgerViewRow[] = [];
  if (firstDay && ledger.range.from > firstDay) {
    rows.push({
      key: "brought",
      kind: "brought",
      day: ledger.range.from,
      entryId: null,
      number: null,
      side: null,
      party: "",
      accountType: "",
      detailType: "",
      amount: null,
      balance: ledger.opening,
    });
  }
  for (const r of ledger.rows) {
    const other = r.against ? byName.get(r.against) : undefined;
    rows.push({
      key: r.key,
      kind: r.entry ? "line" : "opening",
      day: r.day,
      entryId: r.entry?.id ?? null,
      number: r.number,
      side: r.side,
      party: r.party,
      accountType: other ? typeNameOf(other.type, types) : r.against ? r.against : "Split",
      detailType: other ? other.detail : r.against ? "" : "Several accounts",
      amount: r.amount,
      balance: r.balance,
    });
  }
  return { rows, lines: ledger.rows.length, total: ledger.closing - ledger.opening, closing: ledger.closing };
}

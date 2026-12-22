// Chart of Accounts' downloads (Figma › Download table dropdown, 11432:30606, and the Ledger Summary's,
// 11432:32727: PDF · CSV · XLSX). The list: the accounts shown (every page, as searched and filtered),
// with today's balance. A ledger: its rows over the range, the Opening balance row and the Total. The
// files are written by lib/admin/table-export.ts; money is in dollars in CSV and XLSX, in words in the PDF.

import { downloadBlob } from "@/lib/data/export-browser";
import { CHART_STATUS_WORD, statusOfAccount, typeNameOf, type Account, type AccountType } from "@/lib/admin/accounts";
import { centsWords, dayWords } from "@/lib/admin/journal";
import { csvOf, pdfOf, xlsxOf, type Cell, type PdfColumn, type PdfRow } from "@/lib/admin/table-export";
import type { LedgerView } from "./ledger-view";

export type Ext = "pdf" | "csv" | "xlsx";
export const EXTS: readonly Ext[] = ["pdf", "csv", "xlsx"];
export const EXT_HINT: Record<Ext, string> = { pdf: "To read or print", csv: "Plain text, for any spreadsheet", xlsx: "An Excel workbook" };

const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

function save(ext: Ext, name: string, table: Cell[][], pdf: () => Uint8Array, sheet: string) {
  if (ext === "csv") downloadBlob(new Blob([csvOf(table)], { type: "text/csv;charset=utf-8" }), name);
  else if (ext === "xlsx") downloadBlob(new Blob([xlsxOf(table, sheet, new Date()) as BlobPart], { type: XLSX_TYPE }), name);
  else downloadBlob(new Blob([pdf() as BlobPart], { type: "application/pdf" }), name);
}

// ── The list ─────────────────────────────────────────────────────────────────

const CHART_HEADS = ["Code", "Name", "Account Type", "Detail Type", "Balance", "Status"];

/** "ideeza-chart-of-accounts-2026-12-19.csv". */
export const chartFileOf = (today: string, ext: Ext) => `ideeza-chart-of-accounts-${today}.${ext}`;

export function downloadChart(ext: Ext, accounts: readonly Account[], types: readonly AccountType[], balances: ReadonlyMap<string, number>, today: string, title: string): string {
  const name = chartFileOf(today, ext);
  const bal = (a: Account) => balances.get(a.name) ?? 0;
  const table: Cell[][] = [CHART_HEADS, ...accounts.map((a) => [a.code, a.name, typeNameOf(a.type, types), a.detail, bal(a) / 100, CHART_STATUS_WORD[statusOfAccount(a)]])];
  const cols: PdfColumn[] = [
    ["Code", 50],
    ["Name", 200],
    ["Account Type", 130],
    ["Detail Type", 170],
    ["Balance", 100, true],
    ["Status", 70],
  ];
  const rows: PdfRow[] = accounts.map((a) => ({ cells: [a.code, a.name, typeNameOf(a.type, types), a.detail, centsWords(bal(a)), CHART_STATUS_WORD[statusOfAccount(a)]] }));
  save(ext, name, table, () => pdfOf(cols, rows, title, "No accounts."), "Chart of Accounts");
  return name;
}

// ── A ledger ─────────────────────────────────────────────────────────────────

export const LEDGER_HEADS = ["Transaction Date", "Transaction ID", "Transaction Type", "Payer Name", "Account Type", "Detail Type", "Amount", "Balance"] as const;

/** "ideeza-ledger-1000-2026-12-19.csv". */
export const ledgerFileOf = (code: string, today: string, ext: Ext) => `ideeza-ledger-${code}-${today}.${ext}`;

/** The words of a row's Transaction ID. */
export const txnIdWords = (r: LedgerView["rows"][number]) => (r.kind === "line" ? (r.number ?? "Not numbered") : "Opening balance");

export function downloadLedger(ext: Ext, account: Account, view: LedgerView, today: string, title: string): string {
  const name = ledgerFileOf(account.code, today, ext);
  const table: Cell[][] = [
    [...LEDGER_HEADS],
    ...view.rows.map((r) => [r.day, txnIdWords(r), r.side ?? "", r.party, r.accountType, r.detailType, r.amount === null ? "" : r.amount / 100, r.balance / 100]),
    ["", "", "", "", "", "Total Amount", view.total / 100, view.closing / 100],
  ];
  const cols: PdfColumn[] = [
    ["Transaction Date", 72],
    ["Transaction ID", 82],
    ["Type", 44],
    ["Payer Name", 120],
    ["Account Type", 100],
    ["Detail Type", 130],
    ["Amount", 80, true],
    ["Balance", 90, true],
  ];
  const rows: PdfRow[] = [
    ...view.rows.map((r) => ({
      cells: [dayWords(r.day), txnIdWords(r), r.side ?? "", r.party, r.accountType, r.detailType, r.amount === null ? "" : centsWords(r.amount), centsWords(r.balance)],
    })),
    { cells: ["", "", "", "", "", "Total Amount", centsWords(view.total), centsWords(view.closing)], bold: true },
  ];
  save(ext, name, table, () => pdfOf(cols, rows, title, "No transactions."), `Ledger ${account.code}`.slice(0, 31));
  return name;
}

// The three Finance statements' words and downloads (Figma Super Admin V2 › Trial Balance, Profit &
// Loss, Balance Sheet › Download options: PDF · CSV · XLSX), from what lib/admin/ledger.ts works out.
// - Money on a statement: costs and below-zero balances in brackets, "($1,234.56)"; a change over the
//   period with its sign, "+$5,000.00" / "−$2,000.00"; nothing is "-" (bracketWords, changeWords).
// - Each file holds exactly what the page shows (the period, the Display columns, the filters): CSV and
//   XLSX the table as drawn, a row per line and Total; a PDF page holds a few columns, so a statement of
//   many columns is listed column by column (each column's lines and totals), as the Journal's summary.
// The files themselves are written by lib/admin/table-export.ts.
//
// Relative imports only (node:test loads this).

import { csvOf, pdfOf, xlsxOf, type Cell, type PdfColumn, type PdfRow } from "./table-export";
import { COLUMN_HEAD, GROUPED_WORD, type SummaryBy } from "./journal";
import { classOfType } from "./accounts";
import type { BalanceSheet, BsTotal, ProfitAndLoss, StatementBy, TrialBalance } from "./ledger";

export type StatementKind = "trial-balance" | "profit-and-loss" | "balance-sheet";
export const STATEMENT_TITLE: Record<StatementKind, string> = { "trial-balance": "Trial Balance", "profit-and-loss": "Profit & Loss", "balance-sheet": "Balance Sheet" };
export type FileKind = "pdf" | "csv" | "xlsx";

const CENTS = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dollars = (c: number) => `$${CENTS.format(Math.abs(c) / 100)}`;

/** A statement's amount: "$1,234.56", below zero in brackets "($1,234.56)", nothing "-". */
export const bracketWords = (c: number) => (c === 0 ? "-" : c < 0 ? `(${dollars(c)})` : dollars(c));
/** A change over the period: "+$5,000.00", "−$2,000.00" (a real minus), none "-". */
export const changeWords = (c: number) => (c === 0 ? "-" : `${c < 0 ? "\u2212" : "+"}${dollars(c)}`);
/** A side's amount on the Trial Balance: "$1,234.56", none "-". */
export const sideWords = (c: number) => (c === 0 ? "-" : dollars(c));

/** "ideeza-trial-balance-2026-12-19.csv", "ideeza-balance-sheet-by-month-2026-12-19.pdf". */
export const statementNameOf = (kind: StatementKind, by: StatementBy, today: string, ext: FileKind) =>
  `ideeza-${kind}${by === "none" ? "" : `-by-${GROUPED_WORD[by as SummaryBy].replace(/[^a-z]+/g, "-")}`}-${today}.${ext}`;

const toDollars = (c: number) => c / 100;
const codeName = (code: string, name: string) => `${code} ${name}`;

// ── Trial Balance ────────────────────────────────────────────────────────────

/** The table as drawn: Code · Accounts Title · Debit · Credit (or each column's Debit and Credit), then Total. */
export function trialBalanceTableOf(tb: TrialBalance): Cell[][] {
  const one = tb.by === "none";
  const heads: Cell[] = ["Code", "Accounts Title", ...(one ? ["Debit", "Credit"] : tb.columns.flatMap((c) => [`${c.label} Debit`, `${c.label} Credit`]))];
  const rows: Cell[][] = [heads];
  for (const r of tb.rows) rows.push([r.account.code, r.account.name, ...r.cells.flatMap((c) => [toDollars(c.debit), toDollars(c.credit)])]);
  rows.push(["", "Total", ...tb.totals.flatMap((t) => [toDollars(t.debit), toDollars(t.credit)])]);
  return rows;
}

export function trialBalancePdf(tb: TrialBalance, title: string): Uint8Array {
  if (tb.by === "none") {
    const cols: PdfColumn[] = [
      ["Accounts Title", 420],
      ["Debit", 150, true],
      ["Credit", 150, true],
    ];
    const rows: PdfRow[] = tb.rows.map((r) => ({ cells: [codeName(r.account.code, r.account.name), sideWords(r.cells[0].debit), sideWords(r.cells[0].credit)] }));
    rows.push({ cells: ["Total", sideWords(tb.totals[0]?.debit ?? 0), sideWords(tb.totals[0]?.credit ?? 0)], bold: true });
    return pdfOf(cols, rows, title, "No accounts to show.");
  }
  // Column by column: each column's accounts with a balance, and its Total.
  const cols: PdfColumn[] = [
    ["As of", 140],
    ["Accounts Title", 340],
    ["Debit", 120, true],
    ["Credit", 120, true],
  ];
  const rows: PdfRow[] = [];
  tb.columns.forEach((c, i) => {
    let first = true;
    for (const r of tb.rows) {
      const s = r.cells[i];
      if (!s.debit && !s.credit) continue;
      rows.push({ cells: [first ? c.label : "", codeName(r.account.code, r.account.name), sideWords(s.debit), sideWords(s.credit)] });
      first = false;
    }
    rows.push({ cells: [first ? c.label : "", "Total", sideWords(tb.totals[i].debit), sideWords(tb.totals[i].credit)], bold: true });
  });
  return pdfOf(cols, rows, title, "No accounts to show.");
}

// ── Profit & Loss ────────────────────────────────────────────────────────────

/** The table as drawn: Category · Amount (or each column, then Total); costs below zero. */
export function profitAndLossTableOf(pl: ProfitAndLoss): Cell[][] {
  const one = pl.by === "none";
  const heads: Cell[] = ["Category", ...(one ? ["Amount"] : [...pl.columns.map((c) => c.label), "Total"])];
  const rows: Cell[][] = [heads];
  for (const r of pl.rows) {
    if (r.kind === "section") {
      rows.push([r.label, ...new Array<Cell>(heads.length - 1).fill("")]);
      continue;
    }
    rows.push([r.label, ...(one ? [toDollars(r.total)] : [...r.cells.map(toDollars), toDollars(r.total)])]);
  }
  return rows;
}

/** Columns that fit side by side on a landscape A4 page beside the first column. */
const PDF_WIDE = 6;

export function profitAndLossPdf(pl: ProfitAndLoss, title: string): Uint8Array {
  const bold = (k: string) => k === "subtotal" || k === "net" || k === "section";
  if (pl.by === "none" || pl.columns.length <= PDF_WIDE) {
    const values = pl.by === "none" ? ["Amount"] : [...pl.columns.map((c) => c.label), "Total"];
    const w = pl.by === "none" ? 160 : 76;
    const cols: PdfColumn[] = [["Category", pl.by === "none" ? 420 : 236], ...values.map((v): PdfColumn => [v, w, true])];
    const rows: PdfRow[] = pl.rows.map((r) => ({
      cells: [r.label, ...(r.kind === "section" ? values.map(() => "") : pl.by === "none" ? [bracketWords(r.total)] : [...r.cells.map(bracketWords), bracketWords(r.total)])],
      bold: bold(r.kind),
    }));
    return pdfOf(cols, rows, title, "Nothing to show.");
  }
  const cols: PdfColumn[] = [
    [COLUMN_HEAD[pl.by as SummaryBy], 170],
    ["Category", 380],
    ["Amount", 160, true],
  ];
  const rows: PdfRow[] = [];
  const block = (label: string, at: (r: ProfitAndLoss["rows"][number]) => number) => {
    let first = true;
    for (const r of pl.rows) {
      if (r.kind === "section") continue;
      const v = at(r);
      if (r.kind === "line" && v === 0) continue;
      rows.push({ cells: [first ? label : "", r.label, bracketWords(v)], bold: bold(r.kind) });
      first = false;
    }
  };
  pl.columns.forEach((c, i) => block(c.label, (r) => r.cells[i]));
  block("Total", (r) => r.total);
  return pdfOf(cols, rows, title, "Nothing to show.");
}

// ── Balance Sheet ────────────────────────────────────────────────────────────

/** A section's rows in the order the page draws them: each group's accounts and its Total, the
 *  liabilities' Total after them, then equity (a lone Equity group's Total is the section's). */
export type BsLine = { kind: "group" | "account" | "subtotal" | "total"; section: string; type: string; label: string; cells: number[]; change: number; drill?: boolean; account?: string };

export function balanceSheetLinesOf(bs: BalanceSheet): BsLine[] {
  const out: BsLine[] = [];
  for (const s of bs.sections) {
    const total = (t: BsTotal) => out.push({ kind: "total", section: s.label, type: "", label: t.label, cells: t.cells, change: t.change });
    const groups = (gs: typeof s.groups) => {
      for (const g of gs) {
        out.push({ kind: "group", section: s.label, type: g.type.name, label: g.type.name, cells: g.cells, change: g.change });
        for (const r of g.rows) out.push({ kind: "account", section: s.label, type: g.type.name, label: r.label, cells: r.cells, change: r.change, drill: r.drill, account: r.id });
        out.push({ kind: "subtotal", section: s.label, type: g.type.name, label: `Total ${g.type.name}`, cells: g.cells, change: g.change });
      }
    };
    if (s.id === "assets") {
      groups(s.groups);
      s.totals.forEach(total);
      continue;
    }
    const liabilities = s.groups.filter((g) => classOfType(g.type) === "liability");
    const equity = s.groups.filter((g) => classOfType(g.type) !== "liability");
    const byId = new Map(s.totals.map((t) => [t.id, t] as const));
    groups(liabilities);
    const tl = byId.get("total-liabilities");
    if (tl) total(tl);
    groups(equity);
    const te = byId.get("total-equity");
    if (te && !(equity.length === 1 && `Total ${equity[0].type.name}` === te.label)) total(te);
    const tle = byId.get("total-liabilities-equity");
    if (tle) total(tle);
  }
  return out;
}

/** The table as drawn, every account (folded groups too): Section · Account Type · Account · each
 *  column's amount · Profit/Loss (Cumulative). */
export function balanceSheetTableOf(bs: BalanceSheet): Cell[][] {
  const one = bs.by === "none";
  const heads: Cell[] = ["Section", "Account Type", "Account", ...(one ? ["Amount (USD)"] : bs.columns.map((c) => c.label)), "Profit/Loss (Cumulative)"];
  const rows: Cell[][] = [heads];
  for (const l of balanceSheetLinesOf(bs)) {
    if (l.kind === "group") continue;
    rows.push([l.section, l.type, l.label, ...l.cells.map(toDollars), toDollars(l.change)]);
  }
  return rows;
}

export function balanceSheetPdf(bs: BalanceSheet, title: string): Uint8Array {
  const lines = balanceSheetLinesOf(bs).filter((l) => l.kind !== "group");
  const label = (l: BsLine) => (l.kind === "account" ? `  ${l.label}` : l.label);
  const bold = (l: BsLine) => l.kind !== "account";
  if (bs.by === "none" || bs.columns.length <= PDF_WIDE - 1) {
    const values = bs.by === "none" ? ["Amount (USD)"] : bs.columns.map((c) => c.label);
    const w = bs.by === "none" ? 150 : 80;
    const cols: PdfColumn[] = [["Account", bs.by === "none" ? 400 : 260], ...values.map((v): PdfColumn => [v, w, true]), ["Profit/Loss", 100, true]];
    return pdfOf(
      cols,
      lines.map((l) => ({ cells: [label(l), ...l.cells.map(bracketWords), changeWords(l.change)], bold: bold(l) })),
      title,
      "Nothing to show.",
    );
  }
  const cols: PdfColumn[] = [
    ["As of", 160],
    ["Account", 380],
    ["Amount", 170, true],
  ];
  const rows: PdfRow[] = [];
  const block = (head: string, at: (l: BsLine) => string) => {
    let first = true;
    for (const l of lines) {
      const v = at(l);
      if (l.kind === "account" && v === "-") continue;
      rows.push({ cells: [first ? head : "", label(l), v], bold: bold(l) });
      first = false;
    }
  };
  bs.columns.forEach((c, i) => block(c.label, (l) => bracketWords(l.cells[i])));
  block("Profit/Loss (Cumulative)", (l) => changeWords(l.change));
  return pdfOf(cols, rows, title, "Nothing to show.");
}

// ── One way in for the pages ─────────────────────────────────────────────────

export type StatementData = { kind: "trial-balance"; data: TrialBalance } | { kind: "profit-and-loss"; data: ProfitAndLoss } | { kind: "balance-sheet"; data: BalanceSheet };
export type StatementFile = { name: string; mime: string; body: string | Uint8Array };

const MIME: Record<FileKind, string> = { csv: "text/csv;charset=utf-8", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", pdf: "application/pdf" };

export const tableOf = (s: StatementData): Cell[][] =>
  s.kind === "trial-balance" ? trialBalanceTableOf(s.data) : s.kind === "profit-and-loss" ? profitAndLossTableOf(s.data) : balanceSheetTableOf(s.data);

/** The file a download writes: what the page shows, in the format picked. */
export function statementFileOf(s: StatementData, ext: FileKind, today: string, title: string, now: Date = new Date()): StatementFile {
  const name = statementNameOf(s.kind, s.data.by, today, ext);
  if (ext === "csv") return { name, mime: MIME.csv, body: csvOf(tableOf(s)) };
  if (ext === "xlsx") return { name, mime: MIME.xlsx, body: xlsxOf(tableOf(s), STATEMENT_TITLE[s.kind].replace(/&/g, "and").slice(0, 31), now) };
  const body = s.kind === "trial-balance" ? trialBalancePdf(s.data, title) : s.kind === "profit-and-loss" ? profitAndLossPdf(s.data, title) : balanceSheetPdf(s.data, title);
  return { name, mime: MIME.pdf, body };
}

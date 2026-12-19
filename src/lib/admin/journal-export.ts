// Finance › Journal's download (Figma Journal › Download options: PDF · CSV · XLSX).
// - The list: the entries shown (every page of the list as filtered), one row per line, the entry's
//   date, type, number, status and name on each.
// - A Display summary: the table as drawn (CSV and XLSX: a row per account and Total, a Debit and a
//   Credit column per column of the summary, then Total); a PDF page can't hold that many columns, so
//   the PDF lists it column by column (each column's blocks, accounts and Totals, then the whole).
// The files themselves are written by lib/admin/table-export.ts.
//
// Relative imports only (node:test loads this).

import { csvOf, money, pdfOf, xlsxOf, type Cell, type PdfColumn, type PdfRow } from "./table-export";
import { COLUMN_HEAD, GROUPED_WORD, STATUS_WORD, SUMMARY_TYPE_WORD, TYPE_WORD, entryTotalOf, type Entry, type Summary, type SummaryBy } from "./journal";

export const EXPORT_HEADS = ["Date", "Transaction Type", "Number", "Status", "Name", "Account", "Description", "Counterparty", "Debit", "Credit"] as const;

/** One row a line: the entry's facts, the line's account, words, counterparty, debit and credit in dollars. */
export function exportRowsOf(entries: readonly Entry[]): (string | number)[][] {
  const rows: (string | number)[][] = [];
  for (const e of entries) {
    const lines = e.lines.length ? e.lines : [{ account: "", description: "", counterparty: "", debit: 0, credit: 0 }];
    for (const l of lines)
      rows.push([
        e.day,
        TYPE_WORD[e.type],
        e.number ?? "",
        STATUS_WORD[e.status],
        e.name,
        l.account,
        l.description,
        l.counterparty,
        l.debit / 100,
        l.credit / 100,
      ]);
  }
  return rows;
}

/** A file name: "ideeza-journal-2026-12-18.csv". */
export const exportNameOf = (today: string, ext: "csv" | "xlsx" | "pdf") => `ideeza-journal-${today}.${ext}`;
/** A summary's file name: "ideeza-journal-by-month-2026-12-19.csv". */
export const summaryNameOf = (today: string, by: SummaryBy, ext: "csv" | "xlsx" | "pdf") =>
  `ideeza-journal-by-${GROUPED_WORD[by].replace(/[^a-z]+/g, "-")}-${today}.${ext}`;

export function journalCsv(entries: readonly Entry[]): string {
  return csvOf([EXPORT_HEADS as readonly string[], ...exportRowsOf(entries)]);
}

export function journalXlsx(entries: readonly Entry[], now: Date = new Date()): Uint8Array {
  return xlsxOf([EXPORT_HEADS as readonly Cell[], ...exportRowsOf(entries)], "Journal", now);
}

/** A landscape A4 page per 40 lines: a title, the column heads, every entry's lines and its Total. */
export function journalPdf(entries: readonly Entry[], title: string): Uint8Array {
  const cols: PdfColumn[] = [
    ["Date", 58],
    ["Type", 66],
    ["Number", 76],
    ["Status", 70],
    ["Name", 110],
    ["Account", 120],
    ["Description", 150],
    ["Debit", 60, true],
    ["Credit", 60, true],
  ];
  const rows: PdfRow[] = [];
  for (const e of entries) {
    const lines = e.lines.length ? e.lines : [{ account: "", description: "", counterparty: "", debit: 0, credit: 0 }];
    lines.forEach((l, i) =>
      rows.push({
        cells:
          i === 0
            ? [e.day, TYPE_WORD[e.type], e.number ?? "Not numbered", STATUS_WORD[e.status], e.name, l.account, l.description, money(l.debit), money(l.credit)]
            : ["", "", "", "", "", l.account, l.description, money(l.debit), money(l.credit)],
      }),
    );
    const t = entryTotalOf(e);
    rows.push({ cells: ["", "", "", "", "", "Total", "", money(t.debit), money(t.credit)], bold: true });
  }
  return pdfOf(cols, rows, title, "No entries.");
}

// ── A Display summary ────────────────────────────────────────────────────────

/** The summary as drawn: heads, then each block's accounts and Total (amounts in dollars). */
export function summaryTableOf(s: Summary): Cell[][] {
  const heads: Cell[] = ["Transaction Type", "Account", ...s.columns.flatMap((c) => [`${c.label} Debit`, `${c.label} Credit`]), "Total Debit", "Total Credit"];
  const rows: Cell[][] = [heads];
  for (const g of s.groups) {
    const type = SUMMARY_TYPE_WORD[g.type];
    for (const r of g.rows) rows.push([type, r.account, ...r.cells.flatMap((c) => [c.debit / 100, c.credit / 100]), r.total.debit / 100, r.total.credit / 100]);
    rows.push([type, "Total", ...g.cells.flatMap((c) => [c.debit / 100, c.credit / 100]), g.total.debit / 100, g.total.credit / 100]);
  }
  return rows;
}

export const summaryCsv = (s: Summary) => csvOf(summaryTableOf(s));
export const summaryXlsx = (s: Summary, now: Date = new Date()) => xlsxOf(summaryTableOf(s), `By ${GROUPED_WORD[s.by]}`.slice(0, 31), now);

/** The summary column by column: each column's blocks (accounts with money, the Total), then the whole. */
export function summaryPdf(s: Summary, title: string): Uint8Array {
  const cols: PdfColumn[] = [
    [COLUMN_HEAD[s.by], 190],
    ["Type", 80],
    ["Account", 250],
    ["Debit", 90, true],
    ["Credit", 90, true],
  ];
  const rows: PdfRow[] = [];
  const block = (label: string, at: (g: Summary["groups"][number], r?: Summary["groups"][number]["rows"][number]) => { debit: number; credit: number }) => {
    let first = true;
    for (const g of s.groups) {
      const shown = g.rows.filter((r) => {
        const c = at(g, r);
        return c.debit || c.credit;
      });
      const t = at(g);
      if (!shown.length && !t.debit && !t.credit) continue;
      for (const r of shown) {
        const c = at(g, r);
        rows.push({ cells: [first ? label : "", SUMMARY_TYPE_WORD[g.type], r.account, money(c.debit), money(c.credit)] });
        first = false;
      }
      rows.push({ cells: [first ? label : "", SUMMARY_TYPE_WORD[g.type], "Total", money(t.debit), money(t.credit)], bold: true });
      first = false;
    }
  };
  s.columns.forEach((c, i) => block(c.label, (g, r) => (r ? r.cells[i] : g.cells[i])));
  block("Total", (g, r) => (r ? r.total : g.total));
  return pdfOf(cols, rows, title, "Nothing in the books for this period.");
}

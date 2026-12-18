// Finance › Journal's download (Figma Journal › Download options: PDF · CSV · XLSX): the entries shown
// (every page of the list as filtered), one row per line, the entry's date, type, number, status and
// name on each. Written here, with no library: CSV as text, XLSX as the smallest workbook Excel and
// Numbers open (a zip of five XML files, lib/data/zip.ts), PDF as plain text pages in Helvetica.
//
// Relative imports only (node:test loads this).

import { makeZip } from "../data/zip";
import { STATUS_WORD, TYPE_WORD, entryTotalOf, type Entry } from "./journal";

export const EXPORT_HEADS = ["Date", "Transaction Type", "Number", "Status", "Name", "Account", "Description", "Counterparty", "Debit", "Credit"] as const;

/** One row a line: the entry's facts, the line's account, words, counterparty, debit and credit in dollars. */
export function exportRowsOf(entries: readonly Entry[]): (string | number)[][] {
  const rows: (string | number)[][] = [];
  for (const e of entries) {
    const lines = e.lines.length ? e.lines : [{ account: "", description: "", counterparty: "", debit: 0, credit: 0 }];
    for (const l of lines)
      rows.push([e.day, TYPE_WORD[e.type], e.number ?? "", STATUS_WORD[e.status], e.name, l.account, l.description, l.counterparty, l.debit / 100, l.credit / 100]);
  }
  return rows;
}

/** A file name: "ideeza-journal-2026-12-18.csv". */
export const exportNameOf = (today: string, ext: "csv" | "xlsx" | "pdf") => `ideeza-journal-${today}.${ext}`;

// ── CSV ──────────────────────────────────────────────────────────────────────

const csvCell = (v: string | number) => {
  const s = typeof v === "number" ? v.toFixed(2) : v;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function journalCsv(entries: readonly Entry[]): string {
  return [EXPORT_HEADS as readonly string[], ...exportRowsOf(entries)].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

// ── XLSX ─────────────────────────────────────────────────────────────────────

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const column = (i: number) => {
  let s = "";
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
};

export function journalXlsx(entries: readonly Entry[], now: Date = new Date()): Uint8Array {
  const rows = [EXPORT_HEADS as readonly (string | number)[], ...exportRowsOf(entries)];
  const sheetRows = rows
    .map(
      (r, y) =>
        `<row r="${y + 1}">${r
          .map((v, x) =>
            typeof v === "number" ? `<c r="${column(x)}${y + 1}"><v>${v}</v></c>` : `<c r="${column(x)}${y + 1}" t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`,
          )
          .join("")}</row>`,
    )
    .join("");
  const files = [
    {
      name: "[Content_Types].xml",
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
    },
    {
      name: "_rels/.rels",
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    },
    {
      name: "xl/workbook.xml",
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Journal" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    },
    {
      name: "xl/_rels/workbook.xml.rels",
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    },
    {
      name: "xl/worksheets/sheet1.xml",
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetRows}</sheetData></worksheet>`,
    },
  ];
  return makeZip(
    files.map((f) => ({ ...f, modified: now })),
    now,
  );
}

// ── PDF ──────────────────────────────────────────────────────────────────────

/** Helvetica's WinAnsi letters only: anything else as its nearest plain letter. */
const plain = (s: string) =>
  s
    .replace(/[\u2012-\u2015\u2212]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u00B7/g, "-")
    .replace(/[^\x20-\x7E]/g, "?");
const pdfText = (s: string) => plain(s).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");

/** A cell cut to what fits its column (Helvetica 8 pt is about 4.4 pt a letter on average). */
const fit = (s: string, width: number) => {
  const max = Math.max(3, Math.floor(width / 4.4));
  return s.length > max ? `${s.slice(0, max - 1)}~` : s;
};

const money = (c: number) => (c ? `$${(c / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "-");

/** A landscape A4 page per 40 lines: a title, the column heads, every entry's lines and its Total. */
export function journalPdf(entries: readonly Entry[], title: string): Uint8Array {
  const W = 842;
  const H = 595;
  const M = 36;
  const cols: [head: string, width: number, right?: boolean][] = [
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
  type Row = { cells: string[]; bold?: boolean };
  const rows: Row[] = [];
  for (const e of entries) {
    const lines = e.lines.length ? e.lines : [{ account: "", description: "", counterparty: "", debit: 0, credit: 0 }];
    lines.forEach((l, i) =>
      rows.push({
        cells: i === 0 ? [e.day, TYPE_WORD[e.type], e.number ?? "Not numbered", STATUS_WORD[e.status], e.name, l.account, l.description, money(l.debit), money(l.credit)] : ["", "", "", "", "", l.account, l.description, money(l.debit), money(l.credit)],
      }),
    );
    const t = entryTotalOf(e);
    rows.push({ cells: ["", "", "", "", "", "Total", "", money(t.debit), money(t.credit)], bold: true });
  }
  const perPage = 40;
  const pages: Row[][] = [];
  for (let i = 0; i < Math.max(rows.length, 1); i += perPage) pages.push(rows.slice(i, i + perPage));

  const streams = pages.map((page, p) => {
    const out: string[] = [];
    const text = (x: number, y: number, s: string, font: "F1" | "F2", size: number) => out.push(`BT /${font} ${size} Tf ${x.toFixed(1)} ${y.toFixed(1)} Td (${pdfText(s)}) Tj ET`);
    text(M, H - M, title, "F2", 12);
    text(W - M - 90, H - M, `Page ${p + 1} of ${pages.length}`, "F1", 8);
    let y = H - M - 24;
    let x = M;
    for (const [head, w, right] of cols) {
      text(right ? x + w - head.length * 4.6 : x, y, head, "F2", 8);
      x += w + 6;
    }
    out.push(`0.6 G ${M} ${(y - 4).toFixed(1)} m ${W - M} ${(y - 4).toFixed(1)} l S`);
    y -= 16;
    if (!page.length) text(M, y, "No entries.", "F1", 8);
    for (const r of page) {
      x = M;
      r.cells.forEach((c, i) => {
        const [, w, right] = cols[i];
        const s = fit(c, w);
        text(right ? x + w - s.length * 4.4 : x, y, s, r.bold ? "F2" : "F1", 8);
        x += w + 6;
      });
      y -= 12;
    }
    return out.join("\n");
  });

  const objs: string[] = ["<</Type/Catalog/Pages 2 0 R>>", ""];
  const kids: number[] = [];
  const fontRegular = 3;
  const fontBold = 4;
  objs.push("<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>");
  objs.push("<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>");
  for (const s of streams) {
    const contentId = objs.length + 1;
    objs.push(`<</Length ${s.length}>>\nstream\n${s}\nendstream`);
    const pageId = objs.length + 1;
    objs.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Contents ${contentId} 0 R/Resources<</Font<</F1 ${fontRegular} 0 R/F2 ${fontBold} 0 R>>>>>>`);
    kids.push(pageId);
  }
  objs[1] = `<</Type/Pages/Kids[${kids.map((k) => `${k} 0 R`).join(" ")}]/Count ${kids.length}>>`;
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objs.forEach((o, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  pdf += `trailer\n<</Size ${objs.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`;
  return new TextEncoder().encode(pdf);
}

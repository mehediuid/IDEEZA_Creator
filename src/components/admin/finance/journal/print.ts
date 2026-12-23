"use client";

// Print (the Figma's Print on Receive Entry and Expense Entry, and an entry's details): the entry as a
// plain page — title, its facts, its lines with the totals, the memo — printed from a hidden frame, so
// no window opens and nothing of the panel around it prints. Browser only.

import { centsWords, entryTotalOf, type JournalLine } from "@/lib/admin/journal";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export type Printable = {
  title: string;
  facts: readonly [string, string][];
  lines: readonly JournalLine[];
  memo: string;
  /** A note over the lines (a draft's "Not posted yet"). */
  note?: string;
};

/** The page's HTML (a print stylesheet of its own: the panel's tokens don't reach the frame). */
export function printableHtml(p: Printable): string {
  const total = entryTotalOf({ lines: p.lines });
  const money = (c: number) => (c ? esc(centsWords(c)) : "–");
  const rows = p.lines
    .map(
      (l, i) =>
        `<tr><td>${String(i + 1).padStart(2, "0")}</td><td>${esc(l.account || "–")}</td><td class="n">${money(l.debit)}</td><td class="n">${money(l.credit)}</td><td>${esc(l.description || "–")}</td><td>${esc(l.counterparty || "–")}</td></tr>`,
    )
    .join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(p.title)}</title><style>
body{font:12px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;color:black;margin:32px}
h1{font-size:18px;margin:0 0 4px}p.brand{margin:0 0 16px;color:dimgray}
dl{display:grid;grid-template-columns:repeat(3,auto);gap:8px 24px;margin:0 0 16px}dt{color:dimgray}dd{margin:0}
table{width:100%;border-collapse:collapse;margin:0 0 16px}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid silver;vertical-align:top}
th{background:whitesmoke}td.n,th.n{text-align:right;white-space:nowrap}tfoot td{font-weight:600}
.note{margin:0 0 12px;color:dimgray}.memo{white-space:pre-wrap}
</style></head><body>
<p class="brand">IDEEZA · Finance › Journal</p><h1>${esc(p.title)}</h1>
<dl>${p.facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
${p.note ? `<p class="note">${esc(p.note)}</p>` : ""}
<table><thead><tr><th>Serial No</th><th>Account</th><th class="n">Debit</th><th class="n">Credit</th><th>Description</th><th>Counterparty</th></tr></thead>
<tbody>${rows || `<tr><td colspan="6">No lines yet.</td></tr>`}</tbody>
<tfoot><tr><td></td><td>Total</td><td class="n">${money(total.debit)}</td><td class="n">${money(total.credit)}</td><td></td><td></td></tr></tfoot></table>
${p.memo.trim() ? `<h2 style="font-size:13px;margin:0 0 4px">Memo</h2><p class="memo">${esc(p.memo)}</p>` : ""}
</body></html>`;
}

/** Print it from a hidden frame. */
export function printEntry(p: Printable): void {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  Object.assign(frame.style, { position: "fixed", width: "0", height: "0", border: "0", right: "0", bottom: "0" });
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  const win = frame.contentWindow;
  if (!doc || !win) {
    frame.remove();
    return;
  }
  doc.open();
  doc.write(printableHtml(p));
  doc.close();
  const done = () => window.setTimeout(() => frame.remove(), 1000);
  win.addEventListener("afterprint", done, { once: true });
  window.setTimeout(() => {
    win.focus();
    win.print();
    // A browser without afterprint still lets the frame go.
    window.setTimeout(() => frame.isConnected && frame.remove(), 60_000);
  }, 50);
}

// Finance › Income Sources: what the admin does to a row (Figma "IDEEZA Earning" 7540:130579), its words,
// and its files. Pure: the pages and lib/admin/income.ts' rows meet here.
//
// What the admin can do, page by page, as the Figma's row menus draw them:
//   Report, Subscriptions, Service Providers: View Details · Add Note · Download Invoice · Archive
//   Premium Parts: View Details · Add Note · Download Invoice
//   AI Credits: View Details · Add Note · Download Invoice
//   Subscriptions and Premium Parts add Refund on a payment that went through (the Figma draws it on a
//   Failed row in Premium Parts; a failed payment has nothing to give back). Service Providers' Refund
//   frames are hidden in the Figma and no menu opens them, so it has none: a freelance order is refunded
//   through Service Provider › Dispute List.
// A note, an archive and a refund are this browser's record (Prototype only). A refund also posts an
// Expense in the Journal (Discounts / refunds given, paid from Cash in Bank to the person), so the books,
// Profit & Loss and the Balance Sheet carry it; Undo takes the entry back out.
//
// Relative imports only (node:test loads this).

import { dayKey, type DayKey, type DayRange } from "../blog/date-range";
import { CASHBACK_ACCOUNT } from "./accounts";
import { CASH } from "./finance-data";
import {
  CYCLE_WORD,
  EARNING_WORD,
  PAY_KIND_WORD,
  SOURCE_WORD,
  TIER_WORD,
  TX_STATUS_WORD,
  personOf,
  providerOf,
  rowById,
  sumsIn,
  type IncomeSource,
  type IncomeTx,
  type PayKind,
  type TxStatus,
} from "./income";
import { savedEntry, type ExpenseForm, type Method, type StoredEntry } from "./journal";
import { csvOf, money, pdfOf, xlsxOf, type Cell, type PdfColumn, type PdfRow } from "./table-export";

// ── Words ────────────────────────────────────────────────────────────────────

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "8-Sep-2026", the Figma's date. */
export const dateWords = (d: DayKey) => `${Number(d.slice(8, 10))}-${MONTHS[Number(d.slice(5, 7)) - 1]}-${d.slice(0, 4)}`;
/** "1 Dec 2026": a period's days in the header line. */
export const dayLongWords = (d: DayKey) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
/** The line under every Income Sources page's title: "This month: 1 Dec 2026 – 19 Dec 2026", the days cut
 *  at today; a custom range is its days alone. `name` is the period's Select Time words (null for a range). */
export function periodLineOf(name: string | null, range: DayRange, today: DayKey): string {
  const to = range.to < today ? range.to : today;
  const days = range.from >= to ? dayLongWords(range.from) : `${dayLongWords(range.from)} – ${dayLongWords(to)}`;
  return name ? `${name}: ${days}` : days;
}
/** "2:05 PM". */
export const timeWords = (at: number) => new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const CENTS = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** "$1,234.50"; "−$10.00" for money that went back. */
export const centsWords = (c: number) => `${c < 0 ? "\u2212" : ""}$${CENTS.format(Math.abs(c) / 100)}`;
/** "1,150". */
export const countWords = (n: number) => n.toLocaleString("en-US");

/** The page each source's rows are on (the Report lists them all). */
export const PAGE_OF: Record<IncomeSource, string | null> = {
  subscription: "finance/income-sources/subscriptions",
  parts: "finance/income-sources/premium-parts",
  providers: "finance/income-sources/service-providers",
  credits: "finance/income-sources/ai-credits",
  marketplace: null,
};

// ── What the admin did (this browser) ────────────────────────────────────────

export const INCOME_KEY = "ideeza:admin:income";
export const NOTE_MAX = 500;

export type Refund = {
  reasons: string[];
  other: string;
  at: number;
  /** The Journal entry it posted. */
  entry: string;
};

export type IncomeStore = {
  v: 1;
  notes: Record<string, { text: string; at: number }>;
  archived: Record<string, number>;
  refunds: Record<string, Refund>;
};
export const EMPTY_INCOME: IncomeStore = { v: 1, notes: {}, archived: {}, refunds: {} };

const isRecord = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);

/** The record as kept, or an empty one; what can't be read is left out. */
export function incomeStoreOf(raw: unknown): IncomeStore {
  if (!isRecord(raw) || raw.v !== 1) return EMPTY_INCOME;
  const notes: IncomeStore["notes"] = {};
  if (isRecord(raw.notes))
    for (const [id, n] of Object.entries(raw.notes))
      if (isRecord(n) && typeof n.text === "string" && n.text.trim() && typeof n.at === "number") notes[id] = { text: n.text, at: n.at };
  const archived: IncomeStore["archived"] = {};
  if (isRecord(raw.archived)) for (const [id, at] of Object.entries(raw.archived)) if (typeof at === "number") archived[id] = at;
  const refunds: IncomeStore["refunds"] = {};
  if (isRecord(raw.refunds))
    for (const [id, r] of Object.entries(raw.refunds))
      if (isRecord(r) && Array.isArray(r.reasons) && typeof r.at === "number" && typeof r.entry === "string")
        refunds[id] = {
          reasons: r.reasons.filter((x): x is string => typeof x === "string"),
          other: typeof r.other === "string" ? r.other : "",
          at: r.at,
          entry: r.entry,
        };
  return { v: 1, notes, archived, refunds };
}
export const isEmptyIncome = (s: IncomeStore) => !Object.keys(s.notes).length && !Object.keys(s.archived).length && !Object.keys(s.refunds).length;

/** A row as the admin left it: refunded here, its note, archived or not. */
export type ShownTx = IncomeTx & { shown: TxStatus; kept: number; note: string | null; archived: boolean; refund: Refund | null };

/** The row with the admin's record on it: a refund here makes it Refunded and keeps nothing. */
export function shownOf(x: IncomeTx, s: IncomeStore): ShownTx {
  const refund = s.refunds[x.id] ?? null;
  const shown: TxStatus = refund ? "refunded" : x.status;
  return { ...x, shown, kept: refund ? 0 : x.earning, note: s.notes[x.id]?.text ?? null, archived: x.id in s.archived, refund };
}

export const withNote = (s: IncomeStore, id: string, text: string, at: number): IncomeStore => {
  const notes = { ...s.notes };
  if (text.trim()) notes[id] = { text: text.trim().slice(0, NOTE_MAX), at };
  else delete notes[id];
  return { ...s, notes };
};
export const withArchived = (s: IncomeStore, id: string, on: boolean, at: number): IncomeStore => {
  const archived = { ...s.archived };
  if (on) archived[id] = at;
  else delete archived[id];
  return { ...s, archived };
};
export const withRefund = (s: IncomeStore, id: string, r: Refund | null): IncomeStore => {
  const refunds = { ...s.refunds };
  if (r) refunds[id] = r;
  else delete refunds[id];
  return { ...s, refunds };
};

// ── Refunds ──────────────────────────────────────────────────────────────────

/** The Figma's reasons, in its order and words (typos fixed; one casing for Policy-based refund). */
export const REFUND_REASONS: Record<"subscription" | "parts", readonly string[]> = {
  subscription: [
    "Subscribed unintentionally wrong plan",
    "Charged twice for the same subscription",
    "Service or features not working as expected",
    "Payment made without user’s consent",
    "Subscription benefits missing or misleading",
    "Overcharged, wrong plan, or incorrect currency/tax",
    "Canceled during free trial but still billed",
    "Forgot to cancel before renewal",
    "Poor quality or didn’t meet expectations",
    "Policy-based refund",
    "Other",
  ],
  parts: [
    "Purchased the wrong item by mistake",
    "Paid twice for the same part/module",
    "Part/module not working as described",
    "Features missing or incomplete after purchase",
    "Payment made without user’s authorization",
    "Wrong or misleading description of part/module",
    "Overcharged (incorrect price or tax applied)",
    "Poor quality or didn’t meet expectations",
    "Received defective/damaged item (for parts)",
    "Delivery/activation delay of part/module",
    "Policy-based refund",
    "Other",
  ],
};
export const OTHER = "Other";
export const OTHER_MAX = 300;

/** Why a refund can't go ahead yet, or null. */
export function refundProblemOf(reasons: readonly string[], other: string): string | null {
  if (!reasons.length) return "Tick at least one reason.";
  if (reasons.includes(OTHER) && !other.trim()) return "Write the reason for Other.";
  return null;
}

/** "Subscribed unintentionally wrong plan, …" with Other's own words in its place. */
export const refundReasonsWords = (reasons: readonly string[], other: string) => reasons.map((r) => (r === OTHER ? other.trim() || OTHER : r)).join("; ");

const METHOD_OF_KIND: Record<PayKind, Method> = { visa: "Credit Card", mastercard: "Credit Card", paypal: "PayPal", usdt: "USDT", idz: "IDZ Pay" };

/** What a refund gives back for, in a line: "Builder, Monthly" · "Pro, 550 credits" · "3 premium parts". */
export function whatOf(x: IncomeTx): string {
  switch (x.source) {
    case "subscription":
      return `${TIER_WORD[x.tier]} plan, ${CYCLE_WORD[x.cycle]}`;
    case "credits":
      return `${x.pack}, ${countWords(x.credits)} AI credits`;
    case "parts":
      return `${x.items.length} ${x.element === "Part" ? (x.items.length === 1 ? "premium part" : "premium parts") : x.items.length === 1 ? "Agile Module" : "Agile Modules"} for ${x.project}`;
    case "providers":
      return `Freelance order ${x.orderId}`;
    case "marketplace":
      return `${x.nft} of ${x.project}`;
  }
}

/** The Journal's Expense a refund posts: the money back to the person, from Cash in Bank. */
export function refundEntryOf(x: IncomeTx, reasons: readonly string[], other: string, today: DayKey, at: number): StoredEntry {
  const form: ExpenseForm = {
    kind: "expense",
    payee: personOf(x.person).name,
    paymentAccount: CASH,
    date: today,
    method: METHOD_OF_KIND[x.method.kind],
    ref: x.id,
    tax: "none",
    lines: [{ category: CASHBACK_ACCOUNT, description: `Refund of ${x.id}: ${whatOf(x)}`, amount: CENTS.format(x.amount / 100).replace(/,/g, "") }],
    memo: `Refunded from Income Sources. Reason: ${refundReasonsWords(reasons, other)}.`,
    files: [],
  };
  return savedEntry(form, "post", at, null);
}

/** What a refund says it does, before it's done. */
export const refundLineOf = (x: IncomeTx) =>
  `${centsWords(x.amount)} goes back to ${personOf(x.person).name} by ${PAY_KIND_WORD[x.method.kind]} ${x.method.words}, and the Journal records it.`;

// ── The row menu ─────────────────────────────────────────────────────────────

export type TxAction = "details" | "note" | "invoice" | "archive" | "unarchive" | "refund";
export type IncomePage = "report" | IncomeSource;

/** The Figma's menu for a page, with each item's reason when it can't be used. */
export function menuOf(x: ShownTx, page: IncomePage): { action: TxAction; label: string; held: string | null }[] {
  const out: { action: TxAction; label: string; held: string | null }[] = [
    { action: "details", label: "View Details", held: null },
    { action: "note", label: x.note ? "Edit Note" : "Add Note", held: null },
    { action: "invoice", label: "Download Invoice", held: x.shown === "failed" ? "No invoice: the payment failed." : null },
  ];
  if (page === "report" || page === "subscription" || page === "providers")
    out.push(x.archived ? { action: "unarchive", label: "Unarchive", held: null } : { action: "archive", label: "Archive", held: null });
  if ((page === "subscription" || page === "parts") && (x.source === "subscription" || x.source === "parts") && x.shown !== "refunded")
    out.push({ action: "refund", label: "Refund", held: x.shown === "failed" ? "Nothing to refund: the payment failed." : null });
  return out;
}

// ── Filters ──────────────────────────────────────────────────────────────────

export type Activity = "active" | "archived";
export const ACTIVITY_WORD: Record<Activity, string> = { active: "Active", archived: "Archived" };

export type TxFilters = {
  q: string;
  status: TxStatus | "all";
  activity: Activity;
  /** Report: the source. */
  source: IncomeSource | "all";
  /** Subscriptions: the plan and how often; AI Credits: the credit plan; Premium Parts: what it is. */
  plan: string;
  cycle: string;
  element: string;
};
export const NO_TX_FILTERS: TxFilters = { q: "", status: "all", activity: "active", source: "all", plan: "all", cycle: "all", element: "all" };

/** What a search matches: the id, the person, their email, and the page's own words (a plan, a part, an
 *  order id, a project); worked out once per row (a row never changes its words). */
const WORDS = new Map<string, string>();
export function searchWordsOf(x: IncomeTx): string {
  const kept = WORDS.get(x.id);
  if (kept !== undefined) return kept;
  if (WORDS.size > 400_000) WORDS.clear();
  const w = wordsOf(x);
  WORDS.set(x.id, w);
  return w;
}
function wordsOf(x: IncomeTx): string {
  const p = personOf(x.person);
  const own =
    x.source === "subscription"
      ? `${TIER_WORD[x.tier]} ${x.coupon?.code ?? ""}`
      : x.source === "credits"
        ? x.pack
        : x.source === "parts"
          ? `${x.project} ${x.items.map((i) => i.name).join(" ")}`
          : x.source === "providers"
            ? `${x.orderId} ${providerOf(x.provider).name} ${providerOf(x.provider).email}`
            : `${x.project} ${personOf(x.seller).name}`;
  return `${x.id} ${p.name} ${p.email} ${own}`.toLowerCase();
}

export function filterTx(rows: readonly ShownTx[], f: TxFilters): ShownTx[] {
  const q = f.q.trim().toLowerCase();
  return rows.filter((x) => {
    if (f.activity === "archived" ? !x.archived : x.archived) return false;
    if (f.status !== "all" && x.shown !== f.status) return false;
    if (f.source !== "all" && x.source !== f.source) return false;
    if (f.plan !== "all") {
      if (x.source === "subscription" && x.tier !== f.plan) return false;
      if (x.source === "credits" && x.pack !== f.plan) return false;
    }
    if (f.cycle !== "all" && x.source === "subscription" && x.cycle !== f.cycle) return false;
    if (f.element !== "all" && x.source === "parts" && x.element !== f.element) return false;
    if (q && !searchWordsOf(x).includes(q)) return false;
    return true;
  });
}

// ── Totals a page shows ──────────────────────────────────────────────────────

/** What an admin refunded on Income Sources on the days of a range, in cents: the Journal records a refund on
 *  the day it is made, so that is the day a source earned less. */
export function refundedIn(source: IncomeSource, r: DayRange, today: DayKey, s: IncomeStore | null): number {
  let cents = 0;
  for (const [id, x] of Object.entries(s?.refunds ?? {})) {
    const day = dayKey(x.at);
    if (day < r.from || day > r.to) continue;
    const row = rowById(id, today);
    if (row?.source === source) cents += row.amount;
  }
  return cents;
}
/** What a source earned over a range less those refunds, in cents: Finance Analytics' revenue from it. */
export const earningIn = (source: IncomeSource, r: DayRange, today: DayKey, s: IncomeStore | null) => sumsIn(source, r, today).earning - refundedIn(source, r, today, s);

/** What the shown rows add up to: kept, given back, failed, how many of each. */
export function totalsOf(rows: readonly ShownTx[]) {
  const t = { count: rows.length, success: 0, failed: 0, refunded: 0, kept: 0, refundedAmount: 0, failedAmount: 0 };
  for (const x of rows) {
    t[x.shown]++;
    t.kept += x.kept;
    if (x.shown === "refunded") t.refundedAmount += x.amount;
    if (x.shown === "failed") t.failedAmount += x.amount;
  }
  return t;
}

// ── Files ────────────────────────────────────────────────────────────────────

export type ExportKind = "pdf" | "csv" | "xlsx";
export const EXPORT_WORD: Record<ExportKind, string> = { pdf: "PDF", csv: "CSV", xlsx: "XLSX" };
/** A PDF holds this many rows; CSV and XLSX hold them all. */
export const PDF_ROWS_MAX = 1000;

/** One row's facts for a file, in the page's columns. */
export function exportCellsOf(x: ShownTx, page: IncomePage): Cell[] {
  const p = personOf(x.person);
  const method = `${PAY_KIND_WORD[x.method.kind]} ${x.method.words}`;
  const base: Cell[] = [x.id, x.day, p.name, p.email];
  const status = TX_STATUS_WORD[x.shown];
  if (page === "report") return [...base, SOURCE_WORD[x.source], x.kept / 100, status, x.note ?? ""];
  switch (x.source) {
    case "subscription":
      return [
        ...base,
        TIER_WORD[x.tier],
        CYCLE_WORD[x.cycle],
        (x.shown === "refunded" ? -x.amount : x.amount) / 100,
        method,
        x.coupon?.code ?? "",
        status,
        x.note ?? "",
      ];
    case "credits":
      return [...base, x.credits, x.pack, x.amount / 100, TIER_WORD[x.plan], method, status, x.note ?? ""];
    case "parts":
      return [...base, x.project, x.items.length, x.element, x.amount / 100, method, status, x.note ?? ""];
    case "providers":
      return [...base, providerOf(x.provider).name, x.orderId, x.amount / 100, x.fee / 100, status, x.note ?? ""];
    case "marketplace":
      return [...base, x.project, x.nft, x.amount / 100, x.fee / 100, status, x.note ?? ""];
  }
}

export const EXPORT_HEADS: Record<IncomePage, readonly string[]> = {
  report: ["Transaction ID", "Date", "Name", "Email", "Source", "Earning Amount", "Status", "Note"],
  subscription: ["Transaction ID", "Purchase Date", "User Name", "Email", "Plan", "Duration", "Amount", "Payment Method", "Coupon", "Status", "Note"],
  credits: ["Transaction ID", "Purchase Date", "User Name", "Email", "Credits", "Credit Plan", "Amount", "Ideeza Plan", "Payment Method", "Status", "Note"],
  parts: ["Transaction ID", "Date", "User Name", "Email", "Project Name", "Quantity", "Element type", "Total price", "Payment Method", "Status", "Note"],
  providers: ["Transaction ID", "Order Date", "Client", "Email", "Service provider", "Order ID", "Order Amount", "IDEEZA Fees", "Status", "Note"],
  marketplace: ["Transaction ID", "Date", "Buyer", "Email", "Project", "NFT", "Sale", "Marketplace fee", "Status", "Note"],
};

const PAGE_TITLE: Record<IncomePage, string> = {
  report: "Income Sources report",
  subscription: "Subscriptions",
  credits: "AI Credits",
  parts: "Premium Parts",
  providers: "Service Providers",
  marketplace: "Marketplace",
};
const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
/** "ideeza-subscriptions-2026-12-19.csv". */
export const exportNameOf = (page: IncomePage, today: DayKey, ext: ExportKind) => `ideeza-${slug(PAGE_TITLE[page])}-${today}.${ext}`;

/** A page's rows as a file: every row the filters leave (a PDF the first PDF_ROWS_MAX, and says so). */
export function exportFileOf(rows: readonly ShownTx[], page: IncomePage, kind: ExportKind, range: DayRange, today: DayKey): Uint8Array {
  const heads = EXPORT_HEADS[page];
  const body = rows.map((x) => exportCellsOf(x, page));
  if (kind === "csv") return new TextEncoder().encode(csvOf([heads, ...body]));
  if (kind === "xlsx") return xlsxOf([heads, ...body], PAGE_TITLE[page].slice(0, 31), new Date());
  const shown = rows.slice(0, PDF_ROWS_MAX);
  const cols: PdfColumn[] = [
    ["Date", 62],
    ["Transaction ID", 92],
    ["Name", 120],
    [page === "report" ? "Source" : "What", 230],
    ["Status", 60],
    [page === "report" ? "Earning" : "Amount", 80, true],
  ];
  const pdfRows: PdfRow[] = shown.map((x) => ({
    cells: [
      dateWords(x.day),
      x.id,
      personOf(x.person).name,
      page === "report" ? SOURCE_WORD[x.source] : whatOf(x),
      TX_STATUS_WORD[x.shown],
      money(page === "report" ? x.kept : x.source === "providers" || x.source === "marketplace" ? x.fee : x.amount),
    ],
  }));
  if (rows.length > shown.length)
    pdfRows.push({
      cells: [`First ${countWords(shown.length)} of ${countWords(rows.length)} rows. Download CSV or XLSX for every row.`, "", "", "", "", ""],
      bold: true,
    });
  const title = `IDEEZA · ${PAGE_TITLE[page]} · ${dateWords(range.from)} to ${dateWords(range.to < today ? range.to : today)}`;
  return pdfOf(cols, pdfRows, title, "No rows.");
}

/** One payment's invoice, as a one-page PDF. */
export function invoiceOf(x: ShownTx): Uint8Array {
  const p = personOf(x.person);
  const rows: PdfRow[] = [
    { cells: ["Invoice", x.id] },
    { cells: ["Date", `${dateWords(x.day)}, ${timeWords(x.at)}`] },
    { cells: ["Billed to", `${p.name} · ${p.email}`] },
    { cells: ["Address", [p.address, p.city, p.postalCode, p.country].filter(Boolean).join(", ")] },
    { cells: ["Paid by", `${PAY_KIND_WORD[x.method.kind]} ${x.method.words}`] },
    { cells: ["For", whatOf(x)] },
  ];
  if (x.source === "subscription" && x.coupon) rows.push({ cells: ["Coupon", `${x.coupon.code} (${centsWords(-x.coupon.saving)})`] });
  if (x.source === "credits" && x.list !== x.amount) rows.push({ cells: ["Plan discount", centsWords(x.amount - x.list)] });
  if (x.source === "parts") for (const i of x.items) rows.push({ cells: [`  ${i.name}`, centsWords(i.price)] });
  rows.push({ cells: ["Total", centsWords(x.amount)], bold: true });
  rows.push({ cells: ["Status", TX_STATUS_WORD[x.shown]] });
  return pdfOf(
    [
      ["", 140],
      ["", 500],
    ],
    rows,
    `IDEEZA · ${EARNING_WORD[x.source]} · Invoice ${x.id}`,
    "",
  );
}
export const invoiceNameOf = (x: IncomeTx) => `ideeza-invoice-${x.id.toLowerCase()}.pdf`;

// What the books add up to, from Finance › Journal's entries: every account's postings and balance, an
// account's ledger (Chart of Accounts › Ledger Summary; the Balance Sheet's General Ledger), and the
// three statements (Trial Balance, Profit & Loss, Balance Sheet; Figma Super Admin V2 › Finance).
//
// - Only entries in the books count: posted, or reversed (its reversing entry is posted beside it).
// - An account's opening balance is a posting on its day, set against Owner's equity (IDEEZA's own) or
//   Opening Balance Equity (an added account), so the books balance from the first day. A payer added
//   with an opening balance owes it (Accounts Receivable); a payee is owed it (Accounts Payable).
// - A balance is on the account's own side: debits less credits for an asset or a cost, credits less
//   debits for a liability, equity or income (a contra account, like Accumulated Depreciation, shows
//   below zero).
// - The year closes on 31 December: as of a day, income and costs count from 1 January of its year, and
//   the profit of the years before goes to Retained earnings (Trial Balance, Balance Sheet). A ledger and
//   the Chart of Accounts' Balance show the account's own postings, with no closing.
// - A statement's Transaction Type sorts each entry once: Crypto (it moves a crypto account), Bank (it
//   moves the bank), External (no money moved, but with a payer or payee: a bill owed, an invoice sent),
//   Internal (an adjustment, like depreciation).
// - Columns (Display): by dates (each a period's activity on Profit & Loss; the balance as of its last
//   day on the Trial Balance and the Balance Sheet), by Payer/Payee (the entry's), by Employee (who made
//   it). Each entry falls in one column, so every column balances.
//
// Relative imports only (node:test loads this).

import { addDays, type DayKey, type DayRange } from "../blog/date-range";
import { ACCOUNTS_PAYABLE, ACCOUNTS_RECEIVABLE, CLASS_OF_KIND, classOfType, debitNormal, isBank, OPENING_EQUITY, openingAgainstOf, RETAINED_EARNINGS, type Account, type AccountClass, type AccountType } from "./accounts";
import { CASH } from "./finance-data";
import { COLUMNS_MAX, dateColumnsOf, inBooks, MAKER_ORDER, makerColumnWords, NO_PAYER, type DateDisplay, type Entry, type JournalType, type Maker, type Sums } from "./journal";

export type { Sums };

// ── Postings ─────────────────────────────────────────────────────────────────

export type TxnKind = "internal" | "external" | "bank" | "crypto";
export const TXN_KINDS: readonly TxnKind[] = ["internal", "external", "bank", "crypto"];
/** The Figma's Transaction Type menu. */
export const TXN_WORD: Record<TxnKind, string> = { internal: "Internal Transaction", external: "External Transaction", bank: "Bank Transaction", crypto: "Crypto Transaction" };
export const TXN_ALL_WORD = "All Transaction";
/** The applied chip's short words. */
export const TXN_SHORT: Record<TxnKind, string> = { internal: "Internal", external: "External", bank: "Bank", crypto: "Crypto" };

export type Posting = {
  /** Its place in the books (oldest first). */
  seq: number;
  day: DayKey;
  account: string;
  debit: number;
  credit: number;
  /** The entry, or null for an opening balance. */
  entry: Entry | null;
  /** The entry's payer or payee (a Payer/Payee column). */
  payer: string;
  /** Who the line is with: its counterparty, else the entry's payer or payee. */
  party: string;
  description: string;
  /** Who made it (an Employee column); the books' and the openings' are the books'. */
  maker: Maker;
  txn: TxnKind;
  /** The account on the other side, or null when several share it ("Split"). */
  against: string | null;
};

const zero = (): Sums => ({ debit: 0, credit: 0 });
const addTo = (into: Sums, p: Pick<Sums, "debit" | "credit">) => {
  into.debit += p.debit;
  into.credit += p.credit;
};

/** A balance on the account's own side. */
export const balanceOf = (a: Pick<Account, "kind">, s: Sums) => (debitNormal(a.kind) ? s.debit - s.credit : s.credit - s.debit);

/** An entry's Transaction Type. */
export function txnKindOf(e: Pick<Entry, "lines">, byName: ReadonlyMap<string, Pick<Account, "kind" | "detail">>): TxnKind {
  const accounts = e.lines.map((l) => byName.get(l.account));
  if (accounts.some((a) => a?.detail === "Cryptocurrency")) return "crypto";
  if (accounts.some((a) => a && isBank(a)) || e.lines.some((l) => l.account === CASH)) return "bank";
  return e.lines.some((l) => l.counterparty) ? "external" : "internal";
}

/** A payer's or payee's opening balance (Payers & Payees, and Add New Payer in an entry form), in cents. */
export type PartyOpening = { name: string; kind: "payer" | "payee"; cents: number; day: DayKey };
const NO_PARTIES: readonly PartyOpening[] = [];

const cache = new WeakMap<readonly Entry[], WeakMap<readonly Account[], WeakMap<readonly PartyOpening[], Posting[]>>>();

/** Every posting in the books, oldest first: the openings (accounts', then payers' and payees'), and each
 *  line of every entry in the books. */
export function postingsOf(entries: readonly Entry[], chart: readonly Account[], parties: readonly PartyOpening[] = NO_PARTIES): Posting[] {
  const hit = cache.get(entries)?.get(chart)?.get(parties);
  if (hit) return hit;
  const byName = new Map(chart.map((a) => [a.name, a] as const));
  const raw: Omit<Posting, "seq">[] = [];
  // Openings first on their day.
  for (const a of chart) {
    if (!a.opening) continue;
    const debit = debitNormal(a.kind);
    const against = openingAgainstOf(a);
    const base = { day: a.opening.day, entry: null, payer: NO_PAYER, party: "", description: "Opening balance", maker: "books" as Maker, txn: "internal" as TxnKind };
    raw.push({ ...base, account: a.name, debit: debit ? a.opening.cents : 0, credit: debit ? 0 : a.opening.cents, against });
    raw.push({ ...base, account: against, debit: debit ? 0 : a.opening.cents, credit: debit ? a.opening.cents : 0, against: a.name });
  }
  for (const o of parties) {
    if (!(o.cents > 0)) continue;
    const owed = o.kind === "payer" ? ACCOUNTS_RECEIVABLE : ACCOUNTS_PAYABLE;
    const base = { day: o.day, entry: null, payer: o.name, party: o.name, description: "Opening balance", maker: "books" as Maker, txn: "external" as TxnKind };
    const [dr, cr] = o.kind === "payer" ? [owed, OPENING_EQUITY] : [OPENING_EQUITY, owed];
    raw.push({ ...base, account: dr, debit: o.cents, credit: 0, against: cr });
    raw.push({ ...base, account: cr, debit: 0, credit: o.cents, against: dr });
  }
  const openings = raw.length;
  // journalOf lists newest first: the books in booking order is the list read backwards.
  for (let i = entries.length - 1; i >= 0; i--) {
    const e = entries[i];
    if (!inBooks(e)) continue;
    const txn = txnKindOf(e, byName);
    const payer = e.name || NO_PAYER;
    for (const l of e.lines) {
      if (!l.debit && !l.credit) continue;
      const opposite = [...new Set(e.lines.filter((o) => o !== l && (l.debit ? o.credit : o.debit)).map((o) => o.account))];
      raw.push({
        day: e.day,
        account: l.account,
        debit: l.debit,
        credit: l.credit,
        entry: e,
        payer,
        party: l.counterparty || e.name,
        description: l.description,
        maker: e.maker,
        txn,
        against: opposite.length === 1 ? opposite[0] : null,
      });
    }
  }
  // Stable by day: openings, then the books' order.
  const order = raw.map((p, i) => ({ p, i: i < openings ? i - openings : i }));
  order.sort((a, b) => (a.p.day < b.p.day ? -1 : a.p.day > b.p.day ? 1 : a.i - b.i));
  const out = order.map(({ p }, seq) => ({ ...p, seq }));
  let byChart = cache.get(entries);
  if (!byChart) cache.set(entries, (byChart = new WeakMap()));
  let byParties = byChart.get(chart);
  if (!byParties) byChart.set(chart, (byParties = new WeakMap()));
  byParties.set(parties, out);
  return out;
}

/** Every account's balance on a day (its own postings, no closing): the Chart of Accounts' Balance. */
export function balancesOn(postings: readonly Posting[], chart: readonly Account[], day: DayKey): Map<string, number> {
  const sums = new Map<string, Sums>();
  for (const p of postings) {
    if (p.day > day) break;
    let s = sums.get(p.account);
    if (!s) sums.set(p.account, (s = zero()));
    addTo(s, p);
  }
  return new Map(chart.map((a) => [a.name, balanceOf(a, sums.get(a.name) ?? zero())] as const));
}

/** The names entries record under (an added account no entry names can still be renamed). */
export function usedNamesOf(entries: readonly Entry[]): Set<string> {
  const out = new Set<string>();
  for (const e of entries) for (const l of e.lines) out.add(l.account);
  return out;
}

// ── An account's ledger ──────────────────────────────────────────────────────

export type LedgerRow = {
  key: string;
  day: DayKey;
  /** The entry, or null for the opening balance. */
  entry: Entry | null;
  number: string | null;
  type: JournalType | "Opening";
  side: "Debit" | "Credit";
  debit: number;
  credit: number;
  /** The amount, always above zero. */
  amount: number;
  party: string;
  description: string;
  /** The account on the other side, or null when several share it. */
  against: string | null;
  /** The account's balance after it. */
  balance: number;
};

export type Ledger = {
  account: Account;
  range: DayRange;
  /** The balance before the range's first day. */
  opening: number;
  rows: LedgerRow[];
  debit: number;
  credit: number;
  closing: number;
};

/** An account's ledger over a range, oldest first, with the balance after each line. */
export function ledgerOf(postings: readonly Posting[], account: Account, range: DayRange): Ledger {
  const before = zero();
  const rows: LedgerRow[] = [];
  const sums = zero();
  let balance = 0;
  for (const p of postings) {
    if (p.account !== account.name) continue;
    if (p.day > range.to) break;
    if (p.day < range.from) {
      addTo(before, p);
      continue;
    }
    if (!rows.length) balance = balanceOf(account, before);
    addTo(sums, p);
    balance += debitNormal(account.kind) ? p.debit - p.credit : p.credit - p.debit;
    rows.push({
      key: `${p.seq}`,
      day: p.day,
      entry: p.entry,
      number: p.entry?.number ?? null,
      type: p.entry?.type ?? "Opening",
      side: p.debit ? "Debit" : "Credit",
      debit: p.debit,
      credit: p.credit,
      amount: p.debit || p.credit,
      party: p.party,
      description: p.description,
      against: p.against,
      balance,
    });
  }
  const opening = balanceOf(account, before);
  return { account, range, opening, rows, debit: sums.debit, credit: sums.credit, closing: rows.length ? balance : opening };
}

// ── Columns (Display) ────────────────────────────────────────────────────────

export type StatementBy = "none" | "payee" | "employee" | DateDisplay;
export type StatementColumn = { key: string; label: string; from: DayKey; to: DayKey };
export type StatementColumns = {
  by: StatementBy;
  columns: StatementColumn[];
  /** The days the columns cover (the period, or its last days once cut). */
  from: DayKey;
  to: DayKey;
  /** Dates left out at the start of the period (0 when it all fits). */
  cut: number;
};

/** The columns a Display choice draws over a period (a period of dates is cut to its last ones). */
export function columnsOf(by: StatementBy, range: DayRange, postings: readonly Posting[], keep: (p: Posting) => boolean = () => true): StatementColumns {
  if (by === "none") return { by, columns: [{ key: "all", label: "Amount", ...range }], ...range, cut: 0 };
  if (by === "payee" || by === "employee") {
    const seen = new Set<string>();
    for (const p of postings) {
      if (p.day > range.to) break;
      if (p.day >= range.from && keep(p)) seen.add(by === "payee" ? p.payer : p.maker);
    }
    const columns =
      by === "payee"
        ? [...seen].sort((a, b) => (a === NO_PAYER ? 1 : b === NO_PAYER ? -1 : a.localeCompare(b))).map((n) => ({ key: n, label: n, ...range }))
        : MAKER_ORDER.filter((m) => seen.has(m)).map((m) => ({ key: m, label: makerColumnWords(m), ...range }));
    return { by, columns, ...range, cut: 0 };
  }
  const all = dateColumnsOf(by, range);
  const cut = Math.max(0, all.length - COLUMNS_MAX[by]);
  const columns = all.slice(cut);
  return { by, columns, from: columns[0]?.from ?? range.from, to: range.to, cut };
}

/** Which column of a payer or employee Display a posting falls in. */
const columnKeyOf = (by: StatementBy, p: Posting) => (by === "payee" ? p.payer : by === "employee" ? p.maker : null);

// ── Profit & Loss ────────────────────────────────────────────────────────────

export type PlRowKind = "section" | "line" | "subtotal" | "net";
export type PlRow = { id: string; kind: PlRowKind; label: string; account: Account | null; cells: number[]; total: number };
export type ProfitAndLoss = StatementColumns & { rows: PlRow[]; /** Postings summed. */ counted: number };

type PlPart = "income" | "cost" | "operating" | "other" | "tax";
function plPartOf(a: Account): PlPart | null {
  const cls = CLASS_OF_KIND[a.kind];
  if (cls === "income") return a.detail === "Other income" ? "other" : "income";
  if (a.kind === "Cost of revenue") return "cost";
  if (a.kind === "Expense") return "operating";
  if (a.kind === "Other expense") return a.detail === "Income tax" ? "tax" : "other";
  return null;
}

/** Profit & Loss over a period: income above zero, costs below (drawn in brackets). */
export function profitAndLossOf(postings: readonly Posting[], chart: readonly Account[], by: StatementBy, range: DayRange, txn: TxnKind | "all" = "all"): ProfitAndLoss {
  const keep = (p: Posting) => txn === "all" || p.txn === txn;
  const byName = new Map(chart.map((a) => [a.name, a] as const));
  const isPl = (p: Posting) => {
    const a = byName.get(p.account);
    return !!a && plPartOf(a) !== null;
  };
  const cols = columnsOf(by, range, postings, (p) => keep(p) && isPl(p));
  const n = cols.columns.length;
  const index = new Map(cols.columns.map((c, i) => [c.key, i] as const));
  const cells = new Map<string, number[]>();
  let counted = 0;
  for (const p of postings) {
    if (p.day > cols.to) break;
    if (p.day < cols.from || !keep(p)) continue;
    const a = byName.get(p.account);
    if (!a || plPartOf(a) === null) continue;
    let i: number | undefined;
    if (by === "none") i = 0;
    else if (by === "payee" || by === "employee") i = index.get(columnKeyOf(by, p) as string);
    else i = cols.columns.findIndex((c) => p.day >= c.from && p.day <= c.to);
    if (i === undefined || i < 0) continue;
    let row = cells.get(a.name);
    if (!row) cells.set(a.name, (row = new Array<number>(n).fill(0)));
    // Income above zero, costs below.
    row[i] += p.credit - p.debit;
    counted++;
  }
  const rowOf = (a: Account): PlRow => {
    const c = cells.get(a.name) ?? new Array<number>(n).fill(0);
    return { id: a.name, kind: "line", label: a.name, account: a, cells: c, total: c.reduce((x, y) => x + y, 0) };
  };
  const linesOf = (part: PlPart) =>
    chart
      .filter((a) => plPartOf(a) === part && cells.get(a.name)?.some((v) => v !== 0))
      .sort((a, b) => a.code.localeCompare(b.code, "en", { numeric: true }))
      .map(rowOf);
  const sumOf = (rows: readonly { cells: number[] }[]) => {
    const c = new Array<number>(n).fill(0);
    for (const r of rows) r.cells.forEach((v, i) => (c[i] += v));
    return c;
  };
  const made = (id: string, kind: PlRowKind, label: string, c: number[]): PlRow => ({ id, kind, label, account: null, cells: c, total: c.reduce((x, y) => x + y, 0) });
  const plus = (...rows: number[][]) => rows.reduce((acc, r) => acc.map((v, i) => v + r[i]), new Array<number>(n).fill(0));

  const income = linesOf("income");
  const cost = linesOf("cost");
  const operating = linesOf("operating");
  const other = linesOf("other");
  const taxRows = chart.filter((a) => plPartOf(a) === "tax").map(rowOf);
  const totalIncome = sumOf(income);
  const gross = plus(totalIncome, sumOf(cost));
  const totalOperating = sumOf(operating);
  const ebit = plus(gross, totalOperating);
  const totalOther = sumOf(other);
  const pbt = plus(ebit, totalOther);
  const tax = sumOf(taxRows);
  const net = plus(pbt, tax);
  const rows: PlRow[] = [
    made("income", "section", "INCOME", []),
    ...income,
    made("total-income", "subtotal", "Total Income", totalIncome),
    made("cost", "section", "Less: Cost of Service", []),
    ...cost,
    made("gross-profit", "subtotal", "Gross Profit", gross),
    made("operating", "section", "OPERATING EXPENSES", []),
    ...operating,
    made("total-operating", "subtotal", "Total Operating Expenses", totalOperating),
    made("ebit", "subtotal", "Operating Income (EBIT)", ebit),
    made("other", "section", "NON-OPERATING REVENUE & EXPENSES", []),
    ...other,
    made("total-other", "subtotal", "Total Non-Operating", totalOther),
    made("pbt", "subtotal", "Profit Before Tax (PBT)", pbt),
    { ...made("tax", "line", "Income Tax Expense", tax) },
    made("net", "net", "Net Income", net),
  ];
  return { ...cols, rows, counted };
}

// ── As of a day ──────────────────────────────────────────────────────────────

type AsOf = { sums: Map<string, Sums>; /** The years before's profit (closed to Retained earnings). */ closed: number; /** Income less costs since 1 January. */ yearProfit: number };

/** Every account's sums as of a day: balance-sheet accounts since the start, income and costs since 1
 *  January of the day's year; the profit of the years before apart. */
function asOf(postings: readonly Posting[], byName: ReadonlyMap<string, Account>, day: DayKey, keep: (p: Posting) => boolean): AsOf {
  const yearStart = `${day.slice(0, 4)}-01-01`;
  const sums = new Map<string, Sums>();
  let closed = 0;
  let yearProfit = 0;
  for (const p of postings) {
    if (p.day > day) break;
    if (!keep(p)) continue;
    const a = byName.get(p.account);
    const cls: AccountClass = a ? CLASS_OF_KIND[a.kind] : "equity";
    const pl = cls === "income" || cls === "expense";
    if (pl && p.day < yearStart) {
      closed += p.credit - p.debit;
      continue;
    }
    if (pl) yearProfit += p.credit - p.debit;
    let s = sums.get(p.account);
    if (!s) sums.set(p.account, (s = zero()));
    addTo(s, p);
  }
  return { sums, closed, yearProfit };
}

/** The keep test and the column's day for an as-of statement's column. */
function asOfColumn(by: StatementBy, c: StatementColumn, keep: (p: Posting) => boolean): { day: DayKey; keep: (p: Posting) => boolean } {
  if (by === "payee") return { day: c.to, keep: (p) => keep(p) && p.payer === c.key };
  if (by === "employee") return { day: c.to, keep: (p) => keep(p) && p.maker === c.key };
  return { day: c.to, keep };
}

// ── Trial Balance ────────────────────────────────────────────────────────────

export type BalanceSector = "all" | "company" | "bank" | "platform";
export const SECTORS: readonly Exclude<BalanceSector, "all">[] = ["company", "bank", "platform"];
/** The Figma's Balance Sector menu. */
export const SECTOR_WORD: Record<BalanceSector, string> = { all: "All", company: "Company Balance", bank: "Bank Balance", platform: "Platform Balance" };
/** The platform's own money: the fees kept from sales and hires, and the payout providers' fees. */
export const PLATFORM_ACCOUNTS: ReadonlySet<string> = new Set(["Marketplace fee revenue", "Freelance fee revenue", "Withdrawal fees"]);
export const sectorOf = (a: Pick<Account, "name" | "kind">): Exclude<BalanceSector, "all"> => (isBank(a) ? "bank" : PLATFORM_ACCOUNTS.has(a.name) ? "platform" : "company");

export type TbRow = { account: Account; /** Each column's balance on one side. */ cells: Sums[] };
export type TrialBalance = StatementColumns & {
  rows: TbRow[];
  totals: Sums[];
  /** Accounts left out by Hide zero-balance accounts. */
  hidden: number;
};

const sideOf = (net: number): Sums => (net >= 0 ? { debit: net, credit: 0 } : { debit: 0, credit: -net });

/** The Trial Balance as of the period's end (each date column: as of its last day). The profit of the
 *  years before sits in Retained earnings; each column's debits equal its credits (all sectors). */
export function trialBalanceOf(
  postings: readonly Posting[],
  chart: readonly Account[],
  by: Exclude<StatementBy, "payee" | "employee">,
  range: DayRange,
  opts: { sector?: BalanceSector; hideZero?: boolean } = {},
): TrialBalance {
  const byName = new Map(chart.map((a) => [a.name, a] as const));
  const cols = columnsOf(by, range, postings);
  const columns = by === "none" ? [{ key: "all", label: "Amount", from: range.from, to: range.to }] : cols.columns;
  const states = columns.map((c) => asOf(postings, byName, c.to, () => true));
  const sector = opts.sector ?? "all";
  let hidden = 0;
  const rows: TbRow[] = [];
  for (const a of chart) {
    if (sector !== "all" && sectorOf(a) !== sector) continue;
    const cells = states.map((s) => {
      const sums = s.sums.get(a.name) ?? zero();
      const net = sums.debit - sums.credit - (a.name === RETAINED_EARNINGS ? s.closed : 0);
      return sideOf(net);
    });
    if (opts.hideZero && cells.every((c) => !c.debit && !c.credit)) {
      hidden++;
      continue;
    }
    rows.push({ account: a, cells });
  }
  const totals = columns.map((_, i) => {
    const t = zero();
    for (const r of rows) addTo(t, r.cells[i]);
    return t;
  });
  return { ...cols, columns, rows, totals, hidden };
}

// ── Balance Sheet ────────────────────────────────────────────────────────────

export type BsRow = {
  id: string;
  label: string;
  /** The account, or null for a line worked out (net income). */
  account: Account | null;
  /** Whether its General Ledger adds up to it (not Retained earnings once a year has closed into it). */
  drill: boolean;
  cells: number[];
  /** The change over the period (Profit/Loss, Cumulative). */
  change: number;
};
export type BsGroup = { type: AccountType; rows: BsRow[]; cells: number[]; change: number };
export type BsTotal = { id: string; label: string; cells: number[]; change: number };
export type BsSection = { id: "assets" | "liabilities-equity"; label: string; groups: BsGroup[]; totals: BsTotal[] };
export type BalanceSheet = StatementColumns & { sections: BsSection[] };

export const CURRENT_NET_INCOME = "Current-period net income";

/** The Balance Sheet as of the period's end (each column: as of its last day, or one payer or employee's
 *  entries), grouped by Account Type, with each line's change over the period. Assets equal liabilities
 *  and equity in every column. */
export function balanceSheetOf(
  postings: readonly Posting[],
  chart: readonly Account[],
  types: readonly AccountType[],
  by: StatementBy,
  range: DayRange,
  txn: TxnKind | "all" = "all",
): BalanceSheet {
  const byName = new Map(chart.map((a) => [a.name, a] as const));
  const keep = (p: Posting) => txn === "all" || p.txn === txn;
  const cols = columnsOf(by, range, postings, keep);
  const columns = cols.columns;
  const states = columns.map((c) => {
    const { day, keep: k } = asOfColumn(by, c, keep);
    return asOf(postings, byName, day, k);
  });
  const start = asOf(postings, byName, addDays(range.from, -1), keep);
  const end = by === "none" && states.length ? states[0] : asOf(postings, byName, range.to, keep);

  const valueOf = (s: AsOf, a: Account) => balanceOf(a, s.sums.get(a.name) ?? zero()) + (a.name === RETAINED_EARNINGS ? s.closed : 0);
  const accountRow = (a: Account): BsRow => {
    const cells = states.map((s) => valueOf(s, a));
    return { id: a.name, label: a.name, account: a, drill: !(a.name === RETAINED_EARNINGS && (end.closed !== 0 || start.closed !== 0)), cells, change: valueOf(end, a) - valueOf(start, a) };
  };
  const netRow: BsRow = {
    id: CURRENT_NET_INCOME,
    label: CURRENT_NET_INCOME,
    account: null,
    drill: false,
    cells: states.map((s) => s.yearProfit),
    change: end.yearProfit - start.yearProfit,
  };
  const n = columns.length;
  const sum = (rows: readonly { cells: number[]; change: number }[]) => ({
    cells: rows.reduce((acc, r) => acc.map((v, i) => v + r.cells[i]), new Array<number>(n).fill(0)),
    change: rows.reduce((x, r) => x + r.change, 0),
  });
  const groupsOf = (cls: AccountClass): BsGroup[] =>
    types
      .filter((t) => classOfType(t) === cls)
      .map((type) => {
        const rows = chart.filter((a) => a.type === type.id).map(accountRow);
        if (type.id === "equity") rows.push(netRow);
        const shown = rows.filter((r) => r.account === null || r.cells.some((v) => v !== 0) || r.change !== 0);
        return { type, rows: shown, ...sum(rows) };
      })
      .filter((g) => g.rows.length);
  const assets = groupsOf("asset");
  const liabilities = groupsOf("liability");
  const equity = groupsOf("equity");
  const totalAssets = sum(assets);
  const totalLiabilities = sum(liabilities);
  const totalEquity = sum(equity);
  return {
    ...cols,
    sections: [
      { id: "assets", label: "Assets", groups: assets, totals: [{ id: "total-assets", label: "Total Assets", ...totalAssets }] },
      {
        id: "liabilities-equity",
        label: "Liabilities & Equity",
        groups: [...liabilities, ...equity],
        totals: [
          { id: "total-liabilities", label: "Total Liabilities", ...totalLiabilities },
          { id: "total-equity", label: "Total Equity", ...totalEquity },
          { id: "total-liabilities-equity", label: "Total Liabilities & Equity", ...sum([totalLiabilities, totalEquity]) },
        ],
      },
    ],
  };
}

// Finance › Journal (Figma Super Admin V2 › Journal — Redesign, 15980:183630; Add New Journal Entry,
// 16007:257406; Receive Entry, 16007:257407; Expense Entry, 16007:257408): every entry in IDEEZA's
// books, the ones the books record by themselves each day (lib/admin/finance-data.ts bookedOn) and the
// ones an admin makes by hand, one list in one numbering.
//
// The Figma's rules, kept:
// - Statuses Posted · Draft · Pending approval · Reversed. A posted entry is never edited or deleted;
//   it is corrected by a reversing entry (debits and credits swapped) and both stay visible. Only a
//   draft is deleted.
// - Numbers are the Figma's per type (JRN-, RCV-, EXP-, BILL-), per year, from a gapless sequence given
//   when an entry is posted: the books' entries in the order they were booked and the hand-made ones in
//   the order they were posted share it, so no number is skipped or used twice. A number the admin types
//   in the Journal No field is used as typed (it must be unique) and takes no place in the sequence.
// - The books are closed up to the last day of last month (the lock date): nothing is posted into a
//   closed period, a reversal included.
// - A hand-written journal entry of $1,000 or more needs an approver other than the person who made it:
//   it is submitted for approval and the Super Admin approves and posts it or rejects it with a reason.
//   Receive and Expense entries have no Submit for approval in the Figma, so the rule is the journal
//   entry's.
// - Who made it: the Super Admin (this panel), an Admin (the accountants; their entries are the samples
//   that wait for you), or IDEEZA's books.
//
// Prototype only: the hand-made entries are kept in this browser under ideeza:admin:journal, with a few
// samples until the admin changes something. Every money figure on Finance Analytics, the Dashboard and
// User Analytics is added up from these entries (lib/admin/books.ts), so posting one moves them all.
//
// Relative imports only (node:test loads this).

import { addDays, dateOf, dayKey, isDayKey, type DayKey, type DayRange } from "../blog/date-range";
import { LAUNCH } from "./dashboard-data";
import { CASH, PAYROLL_PAYEE, SALARIES_PAYABLE, bookedOn, entryTotalOf, payrollDueOf, type BookedEntry, type JournalLine, type JournalType } from "./finance-data";
import { fundingOf, type Funding } from "./funding";
import { ACCOUNTS_PAYABLE, ACCOUNTS_RECEIVABLE, CASHBACK_ACCOUNT, VAT_ACCOUNT } from "./accounts";
import { dollarsOf } from "./payers";
import type { World } from "./payroll";

export type { JournalLine, JournalType };
export { CASH, entryTotalOf };

// ── Words ────────────────────────────────────────────────────────────────────

/** The Transaction Type menu's order (the Figma's All · Expense · Receive · Journal, and its Bill). */
export const TYPES: readonly JournalType[] = ["Expense", "Receive", "Journal", "Bill"];
export const TYPE_WORD: Record<JournalType, string> = { Journal: "Journal Entry", Receive: "Receive", Expense: "Expense", Bill: "Bill" };
export const PREFIX: Record<JournalType, string> = { Journal: "JRN", Receive: "RCV", Expense: "EXP", Bill: "BILL" };

export type EntryStatus = "posted" | "draft" | "pending" | "reversed";
export const STATUSES: readonly EntryStatus[] = ["posted", "draft", "pending", "reversed"];
export const STATUS_WORD: Record<EntryStatus, string> = { posted: "Posted", draft: "Draft", pending: "Pending approval", reversed: "Reversed" };

export type Maker = "super-admin" | "admin" | "books";
export const MAKER_WORD: Record<Maker, string> = { "super-admin": "Super Admin", admin: "Admin", books: "IDEEZA's books" };

export const METHODS = ["Cash", "Cheque", "Credit Card", "Debit Card", "Bank transfer", "PayPal", "USDT", "IDZ Pay"] as const;
export type Method = (typeof METHODS)[number];

export const TAX_CODES = [
  { id: "none", label: "No tax", rate: 0 },
  { id: "vat5", label: "VAT 5%", rate: 5 },
  { id: "vat15", label: "VAT 15%", rate: 15 },
  { id: "vat17", label: "VAT 17%", rate: 17 },
] as const;
export type TaxCode = (typeof TAX_CODES)[number]["id"];
const taxOf = (id: TaxCode) => TAX_CODES.find((t) => t.id === id) ?? TAX_CODES[0];

export const REVERSAL_REASONS = ["Duplicate charge", "Wrong amount", "Wrong account", "Wrong date", "Entered by mistake", "Other"] as const;
export type ReversalReason = (typeof REVERSAL_REASONS)[number];

/** IDEEZA keeps its books in US dollars (the Figma's "USD · 1.00"). */
export const CURRENCY_WORDS = "USD · 1.00";
/** The Figma's 20 MB attachments. */
export const FILE_BYTES_MAX = 20 * 1024 * 1024;
export const FILES_MAX = 10;
export const LINES_MAX = 50;
export const MEMO_MAX = 1000;
export const REASON_MAX = 300;
/** A hand-written journal entry of this much or more (cents) needs a second person's approval. */
export const MATERIAL_CENTS = 100_000;

const CENTS = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** "$1,234.50". */
export const centsWords = (c: number) => `${c < 0 ? "\u2212" : ""}$${CENTS.format(Math.abs(c) / 100)}`;
/** "18 Dec 2026". */
/** Short month names, the same in every browser (en-GB writes "Sept" in some). */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;
const monthOf = (k: DayKey) => MONTHS[Number(k.slice(5, 7)) - 1];
/** "19 Dec 2026". */
export const dayWords = (k: DayKey) => `${k.slice(8, 10)} ${monthOf(k)} ${k.slice(0, 4)}`;
/** "18 Dec 2026, 14:32". */
export const momentWords = (ms: number) =>
  `${dayWords(dayKey(ms))}, ${new Date(ms).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false })}`;
/** "15/11/2025", the Figma's date in its error words. */
export const slashWords = (k: DayKey) => `${k.slice(8, 10)}/${k.slice(5, 7)}/${k.slice(0, 4)}`;

// ── The lock date ────────────────────────────────────────────────────────────

/** The books are closed up to the last day of last month. */
export const lockDayOf = (today: DayKey): DayKey => addDays(`${today.slice(0, 7)}-01`, -1);

/** Why a day can't take a posted entry, or null when it can. */
export function closedWords(day: DayKey, today: DayKey): string | null {
  const lock = lockDayOf(today);
  if (day <= lock)
    return `Can't post into a closed period: ${slashWords(day)} is on or before the lock date (${slashWords(lock)}). Pick a date after it, or ask an Administrator to reopen the period.`;
  if (day > today) return "An entry can't be posted with a date after today. Save it as a draft until then.";
  return null;
}

// ── Hand-made entries, as kept ───────────────────────────────────────────────

export type EntryFile = { name: string; size: number; type: string; url?: string };

export type JournalFormLine = { account: string | null; debit: string; credit: string; description: string; counterparty: string | null };
export type JournalForm = { kind: "journal"; date: DayKey | ""; number: string; lines: JournalFormLine[]; memo: string; files: EntryFile[] };

export type ReceiveFormLine = { from: string | null; account: string | null; description: string; method: Method | null; ref: string; amount: string };
export type ReceiveForm = {
  kind: "receive";
  deposit: string | null;
  date: DayKey | "";
  lines: ReceiveFormLine[];
  cashbackAccount: string | null;
  cashbackMemo: string;
  cashback: string;
  memo: string;
  files: EntryFile[];
};

export type ExpenseFormLine = { category: string | null; description: string; amount: string };
export type ExpenseForm = {
  kind: "expense";
  payee: string | null;
  paymentAccount: string | null;
  date: DayKey | "";
  method: Method | null;
  ref: string;
  tax: TaxCode;
  lines: ExpenseFormLine[];
  memo: string;
  files: EntryFile[];
};

export type EntryForm = JournalForm | ReceiveForm | ExpenseForm;
export type FormKind = EntryForm["kind"];
export const TYPE_OF_FORM: Record<FormKind, JournalType> = { journal: "Journal", receive: "Receive", expense: "Expense" };
/** The accounts a form names (a disabled one stays on offer to the form that names it). */
export function accountsNamedIn(f: EntryForm): Set<string> {
  const names =
    f.kind === "journal"
      ? f.lines.map((l) => l.account)
      : f.kind === "receive"
        ? [f.deposit, f.cashbackAccount, ...f.lines.map((l) => l.account)]
        : [f.paymentAccount, ...f.lines.map((l) => l.category)];
  return new Set(names.filter((n): n is string => !!n));
}

export type StoredEntry = {
  id: string;
  type: JournalType;
  /** Draft or pending: what the form holds. Posted: what was posted. */
  state: "draft" | "pending" | "posted";
  maker: Exclude<Maker, "books">;
  createdAt: number;
  savedAt: number;
  submittedAt: number | null;
  postedAt: number | null;
  /** The Super Admin's word on a submitted entry it sent back. */
  rejected: { reason: string; at: number } | null;
  /** The form it was made with; null for a reversing entry (it copies another entry's lines). */
  form: EntryForm | null;
  /** A reversing entry: the entry it reverses, why, its date and its lines (the original's, swapped). */
  reversal: { of: string; reason: string; other: string; day: DayKey; lines: JournalLine[]; name: string } | null;
};

export type JournalStore = { v: 1; entries: StoredEntry[] };
export const JOURNAL_KEY = "ideeza:admin:journal";

// ── A form's lines ───────────────────────────────────────────────────────────

const centsOf = (words: string) => {
  const d = dollarsOf(words);
  return Number.isNaN(d) ? 0 : Math.round(d * 100);
};

const filledJournal = (l: JournalFormLine) => !!(l.account || l.debit.trim() || l.credit.trim() || l.description.trim() || l.counterparty);
const filledReceive = (l: ReceiveFormLine) => !!(l.from || l.account || l.description.trim() || l.method || l.ref.trim() || l.amount.trim());
const filledExpense = (l: ExpenseFormLine) => !!(l.category || l.description.trim() || l.amount.trim());

/** A Receive entry's figures: the lines' money (Funds Total), the cash back taken out, what reaches the
 *  bank (the Figma's Amount and Total). */
export function receiveFiguresOf(f: ReceiveForm) {
  const funds = f.lines.reduce((a, l) => a + centsOf(l.amount), 0);
  const cashback = centsOf(f.cashback);
  return { funds, cashback, amount: funds - cashback };
}

/** An Expense entry's figures: the lines (Funds Total), the tax on them, what leaves the bank. */
export function expenseFiguresOf(f: ExpenseForm) {
  const funds = f.lines.reduce((a, l) => a + centsOf(l.amount), 0);
  const tax = Math.round((funds * taxOf(f.tax).rate) / 100);
  return { funds, tax, amount: funds + tax };
}

/** A journal entry's debits and credits as written. */
export function journalSumsOf(f: JournalForm) {
  return { debit: f.lines.reduce((a, l) => a + centsOf(l.debit), 0), credit: f.lines.reduce((a, l) => a + centsOf(l.credit), 0) };
}

/** What a form posts: its lines as debits and credits, and the name the list shows. */
export function linesOfForm(f: EntryForm): { name: string; lines: JournalLine[] } {
  if (f.kind === "journal") {
    const lines = f.lines
      .filter((l) => centsOf(l.debit) || centsOf(l.credit))
      .map((l) => ({ account: l.account ?? "", description: l.description.trim(), counterparty: l.counterparty ?? "", debit: centsOf(l.debit), credit: centsOf(l.credit) }));
    return { name: f.lines.find((l) => l.counterparty)?.counterparty ?? "", lines };
  }
  if (f.kind === "receive") {
    const { cashback, amount } = receiveFiguresOf(f);
    const credited = f.lines
      .filter((l) => centsOf(l.amount))
      .map((l) => ({
        account: l.account ?? "",
        description: [l.description.trim(), l.method, l.ref.trim() && `Ref. ${l.ref.trim()}`].filter(Boolean).join(" · "),
        counterparty: l.from ?? "",
        debit: 0,
        credit: centsOf(l.amount),
      }));
    const lines: JournalLine[] = [{ account: f.deposit ?? "", description: "Deposited", counterparty: "", debit: amount, credit: 0 }];
    if (cashback > 0) lines.push({ account: f.cashbackAccount ?? CASHBACK_ACCOUNT, description: f.cashbackMemo.trim() || "Cash back", counterparty: "", debit: cashback, credit: 0 });
    return { name: f.lines.find((l) => l.from)?.from ?? "", lines: [...lines, ...credited] };
  }
  const { tax, amount } = expenseFiguresOf(f);
  const debited = f.lines
    .filter((l) => centsOf(l.amount))
    .map((l) => ({ account: l.category ?? "", description: l.description.trim(), counterparty: f.payee ?? "", debit: centsOf(l.amount), credit: 0 }));
  if (tax > 0) debited.push({ account: VAT_ACCOUNT, description: taxOf(f.tax).label, counterparty: "", debit: tax, credit: 0 });
  const paid = [f.method, f.ref.trim() && `Ref. ${f.ref.trim()}`].filter(Boolean).join(" · ") || "Paid";
  return { name: f.payee ?? "", lines: [...debited, { account: f.paymentAccount ?? "", description: paid, counterparty: "", debit: 0, credit: amount }] };
}

// ── Checking a form ──────────────────────────────────────────────────────────

/** What the admin is doing with the form. */
export type FormAction = "draft" | "post" | "submit";

/** The form's problem for an action: the banner's words (the Figma's "Something's not quite right"),
 *  and the fields to mark: "date", "number", "deposit", "paymentAccount", "cashback", "cashbackAccount",
 *  or "line:<i>:<field>". */
export type FormCheck = { banner: string | null; fields: Record<string, string> };
const OK: FormCheck = { banner: null, fields: {} };

/** Context a check needs: today, the numbers already used, and (Edit) the entry being changed. */
export type CheckContext = { today: DayKey; numbersInUse: ReadonlySet<string>; editingId?: string | null };

const isAmount = (w: string) => !w.trim() || !Number.isNaN(dollarsOf(w));
const AMOUNT_WORDS = "Write an amount, like 500.00.";

export function checkForm(f: EntryForm, action: FormAction, ctx: CheckContext): FormCheck {
  if (f.kind === "journal") return checkJournal(f, action, ctx);
  if (f.kind === "receive") return checkReceive(f, action, ctx);
  return checkExpense(f, action, ctx);
}

function dateCheck(date: DayKey | "", action: FormAction, today: DayKey, fields: Record<string, string>, what = "date"): string | null {
  if (action === "draft") return null;
  if (!date) {
    fields.date = `Pick the ${what}.`;
    return `Pick the ${what} to continue.`;
  }
  const closed = closedWords(date, today);
  if (closed) {
    fields.date = closed;
    return closed;
  }
  return null;
}

function checkJournal(f: JournalForm, action: FormAction, ctx: CheckContext): FormCheck {
  const fields: Record<string, string> = {};
  const filled = f.lines.filter(filledJournal);
  if (!filled.length && !f.memo.trim() && !f.date) return { banner: "Fill out at least two detail lines to continue.", fields };
  const number = f.number.trim();
  if (number && ctx.numbersInUse.has(number.toUpperCase())) {
    fields.number = `${number} is already used.`;
    return {
      banner: `Journal No “${number}” already exists. Each number is used once: change it, or leave it empty and IDEEZA numbers the entry when it is posted.`,
      fields,
    };
  }
  f.lines.forEach((l, i) => {
    if (!isAmount(l.debit)) fields[`line:${i}:debit`] = AMOUNT_WORDS;
    if (!isAmount(l.credit)) fields[`line:${i}:credit`] = AMOUNT_WORDS;
  });
  if (Object.keys(fields).length) return { banner: "Write each amount as a number, like 500.00.", fields };
  if (action === "draft") return OK;

  const withAmount = f.lines.map((l, i) => [l, i] as const).filter(([l]) => centsOf(l.debit) || centsOf(l.credit));
  if (withAmount.length < 2) return { banner: "Fill out at least two detail lines to continue.", fields };
  for (const [l, i] of withAmount) {
    if (centsOf(l.debit) && centsOf(l.credit)) {
      fields[`line:${i}:credit`] = "A line takes a debit or a credit, not both.";
      return { banner: "A line takes a debit or a credit, not both. Split it into two lines.", fields };
    }
  }
  for (const [l, i] of withAmount) {
    if (!l.account) {
      fields[`line:${i}:account`] = "Select an account.";
      return { banner: "Select an account for this transaction.", fields };
    }
  }
  for (const [l, i] of withAmount) {
    if (l.account === ACCOUNTS_PAYABLE && !l.counterparty) {
      fields[`line:${i}:counterparty`] = "Choose the vendor.";
      return { banner: "When you use Accounts Payable, you must choose a vendor in the Counterparty field.", fields };
    }
    if (l.account === ACCOUNTS_RECEIVABLE && !l.counterparty) {
      fields[`line:${i}:counterparty`] = "Choose the customer.";
      return { banner: "When you use Accounts Receivable, you must choose a customer in the Counterparty field.", fields };
    }
  }
  const sums = journalSumsOf(f);
  if (sums.debit !== sums.credit) return { banner: "Please balance debits and credits.", fields };
  const date = dateCheck(f.date, action, ctx.today, fields, "journal date");
  if (date) return { banner: date, fields };
  return OK;
}

function checkReceive(f: ReceiveForm, action: FormAction, ctx: CheckContext): FormCheck {
  const fields: Record<string, string> = {};
  const filled = f.lines.filter(filledReceive);
  if (!filled.length && !f.deposit && !f.memo.trim() && !f.date && !f.cashback.trim()) return { banner: "Fill out at least one detail line to continue.", fields };
  f.lines.forEach((l, i) => {
    if (!isAmount(l.amount)) fields[`line:${i}:amount`] = AMOUNT_WORDS;
  });
  if (!isAmount(f.cashback)) fields.cashback = AMOUNT_WORDS;
  if (Object.keys(fields).length) return { banner: "Write each amount as a number, like 500.00.", fields };
  if (action === "draft") return OK;

  if (!f.deposit) {
    fields.deposit = "Select the account the money goes into.";
    return { banner: "Select an account for this transaction.", fields };
  }
  if (!f.lines.some(filledReceive)) return { banner: "Fill out at least one detail line to continue.", fields };
  for (const [l, i] of f.lines.map((l, i) => [l, i] as const)) {
    if (!filledReceive(l)) continue;
    if (!centsOf(l.amount)) {
      fields[`line:${i}:amount`] = "Enter the amount.";
      return { banner: "Enter a payment amount for this transaction.", fields };
    }
    if (!l.account) {
      fields[`line:${i}:account`] = "Select an account.";
      return { banner: "Select the account each payment is for.", fields };
    }
    if (!l.method) {
      fields[`line:${i}:method`] = "Select a payment method.";
      return { banner: "Select a payment method for this transaction.", fields };
    }
  }
  const { cashback, amount } = receiveFiguresOf(f);
  if (cashback > 0 && !f.cashbackAccount) {
    fields.cashbackAccount = "Select where the cash back goes.";
    return { banner: "Select the account the cash back goes to.", fields };
  }
  if (amount <= 0) {
    fields.cashback = "Less than the money received.";
    return { banner: "The cash back has to be less than the money received.", fields };
  }
  const date = dateCheck(f.date, action, ctx.today, fields);
  if (date) return { banner: date, fields };
  return OK;
}

function checkExpense(f: ExpenseForm, action: FormAction, ctx: CheckContext): FormCheck {
  const fields: Record<string, string> = {};
  const filled = f.lines.filter(filledExpense);
  if (!filled.length && !f.payee && !f.paymentAccount && !f.memo.trim() && !f.date && !f.ref.trim())
    return { banner: "Select a payment account for this transaction, and fill out at least one detail line to continue.", fields };
  f.lines.forEach((l, i) => {
    if (!isAmount(l.amount)) fields[`line:${i}:amount`] = AMOUNT_WORDS;
  });
  if (Object.keys(fields).length) return { banner: "Write each amount as a number, like 500.00.", fields };
  if (action === "draft") return OK;

  if (!f.paymentAccount) {
    fields.paymentAccount = "Select the account it is paid from.";
    return {
      banner: f.lines.some(filledExpense) ? "Select a payment account for this transaction." : "Select a payment account for this transaction, and fill out at least one detail line to continue.",
      fields,
    };
  }
  if (!f.lines.some(filledExpense)) return { banner: "Fill out at least one detail line to continue.", fields };
  for (const [l, i] of f.lines.map((l, i) => [l, i] as const)) {
    if (!filledExpense(l)) continue;
    if (!centsOf(l.amount)) {
      fields[`line:${i}:amount`] = "Enter the amount.";
      return { banner: "Enter a payment amount for this transaction.", fields };
    }
    if (!l.category) {
      fields[`line:${i}:category`] = "Select a category.";
      return { banner: "Select a category for each line.", fields };
    }
  }
  const date = dateCheck(f.date, action, ctx.today, fields, "payment date");
  if (date) return { banner: date, fields };
  return OK;
}

/** Whether Post waits for a second person (a hand-written journal entry of $1,000 or more the Super
 *  Admin made), and the words held under it. */
export function postHeldOf(f: EntryForm, maker: Exclude<Maker, "books"> = "super-admin"): string | null {
  if (f.kind !== "journal" || maker !== "super-admin") return null;
  const { debit, credit } = journalSumsOf(f);
  if (debit !== credit || debit < MATERIAL_CENTS) return null;
  return "An entry of $1,000 or more needs an approver other than you. Submit it for approval.";
}

/** The Figma's balance chip under a journal entry: "Debit = Credit · Balanced", or the two sums. */
export function balanceWordsOf(f: JournalForm): { balanced: boolean; words: string } | null {
  const { debit, credit } = journalSumsOf(f);
  if (!debit && !credit) return null;
  if (debit === credit) return { balanced: true, words: "Debit = Credit · Balanced" };
  return { balanced: false, words: `Debit ${centsWords(debit)} ≠ Credit ${centsWords(credit)}: the entry doesn't balance` };
}

// ── Empty forms, a duplicate's form ──────────────────────────────────────────

const blankJournalLine = (): JournalFormLine => ({ account: null, debit: "", credit: "", description: "", counterparty: null });
const blankReceiveLine = (): ReceiveFormLine => ({ from: null, account: null, description: "", method: null, ref: "", amount: "" });
const blankExpenseLine = (): ExpenseFormLine => ({ category: null, description: "", amount: "" });
export const BLANK_LINE = { journal: blankJournalLine, receive: blankReceiveLine, expense: blankExpenseLine } as const;

/** The Figma's blank forms: four journal lines, two receive or expense lines. */
export function emptyForm(kind: FormKind): EntryForm {
  if (kind === "journal") return { kind, date: "", number: "", lines: Array.from({ length: 4 }, blankJournalLine), memo: "", files: [] };
  if (kind === "receive")
    return { kind, deposit: null, date: "", lines: [blankReceiveLine(), blankReceiveLine()], cashbackAccount: CASHBACK_ACCOUNT, cashbackMemo: "", cashback: "", memo: "", files: [] };
  return { kind, payee: null, paymentAccount: null, date: "", method: null, ref: "", tax: "none", lines: [blankExpenseLine(), blankExpenseLine()], memo: "", files: [] };
}

const structuredCloneSafe = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const moneyField = (c: number) => (c ? CENTS.format(c / 100) : "");

/** Duplicate: the entry's lines in a new draft dated today, with no number and no files. A posted entry
 *  the books made becomes a journal entry of its lines. */
export function duplicateFormOf(e: Entry, today: DayKey): EntryForm {
  if (e.form) {
    const f = structuredCloneSafe(e.form);
    return f.kind === "journal" ? { ...f, date: today, number: "", files: [] } : { ...f, date: today, files: [] };
  }
  return {
    kind: "journal",
    date: today,
    number: "",
    lines: e.lines.map((l) => ({ account: l.account, debit: moneyField(l.debit), credit: moneyField(l.credit), description: l.description, counterparty: l.counterparty || null })),
    memo: "",
    files: [],
  };
}

// ── The list ─────────────────────────────────────────────────────────────────

export type Entry = {
  id: string;
  type: JournalType;
  day: DayKey;
  /** Its number, or null for a draft or pending entry numbered when posted. */
  number: string | null;
  name: string;
  lines: JournalLine[];
  status: EntryStatus;
  source: "automatic" | "manual";
  maker: Maker;
  memo: string;
  files: EntryFile[];
  createdAt: number | null;
  savedAt: number | null;
  submittedAt: number | null;
  postedAt: number | null;
  /** Who posted it: the books, the Super Admin, or (an Admin's entry) the Super Admin approving it. */
  postedBy: Maker | null;
  rejected: { reason: string; at: number } | null;
  /** Reversed: the entry that reverses it. */
  reversedBy: { id: string; number: string; day: DayKey; reason: string } | null;
  /** A reversing entry: the one it reverses. */
  reverses: { id: string; number: string } | null;
  /** A hand-made entry's form (to edit or duplicate it). */
  form: EntryForm | null;
};

const yearOf = (k: DayKey) => k.slice(0, 4);
const numberWords = (type: JournalType, year: string, n: number) => `${PREFIX[type]}-${year}-${String(n).padStart(4, "0")}`;

let booked: { today: DayKey; w: World | undefined; days: { day: DayKey; entries: ReturnType<typeof bookedOn> }[] } | null = null;

/** The books' entries from launch to today (worked out once a day, and again when Payroll changes). */
function bookedSince(today: DayKey, w?: World) {
  if (booked?.today === today && booked.w === w) return booked.days;
  const days: { day: DayKey; entries: ReturnType<typeof bookedOn> }[] = [];
  for (let d = LAUNCH; d <= today; d = addDays(d, 1)) days.push({ day: d, entries: bookedOn(d, today, w) });
  booked = { today, w, days };
  return days;
}

const postedDayOf = (s: StoredEntry) => (s.postedAt ? dayKey(s.postedAt) : null);
/** A hand-made entry's own number, typed in its form. */
const typedNumberOf = (s: StoredEntry) => (s.form?.kind === "journal" && s.form.number.trim() ? s.form.number.trim().toUpperCase() : null);

/** A month's payroll the admin generated: the day, what its payslips come to, and the entries its payments
 *  posted (payroll-actions.ts generatedMonthsOf). */
export type GeneratedMonth = { day: DayKey; count: number; gross: number; net: number; payments: ReadonlySet<string> };

/** Every entry, newest first: the books' and the hand-made ones, numbered in one sequence per type and
 *  year (the books' in booking order, the hand-made ones in the order they were posted). A month whose
 *  payroll the admin generated in Payroll (`generated`) is booked once, on that day, as salaries payable,
 *  and each payslip paid there clears its part, so the books' own month-end salaries for it are left out;
 *  the others are those of `w`, Payroll's people as the admin has them (left out: the samples). `funding`
 *  is what investors and token buyers paid (left out: the samples'). */
export function journalOf(store: JournalStore, today: DayKey, generated?: ReadonlyMap<string, GeneratedMonth>, w?: World, funding: Funding = fundingOf(today)): Entry[] {
  // The hand-made entries posted without a typed number, per type and year, in posting order.
  const queue = new Map<string, StoredEntry[]>();
  for (const s of store.entries) {
    const p = postedDayOf(s);
    if (s.state !== "posted" || !p || p > today || typedNumberOf(s)) continue;
    const k = `${s.type}|${yearOf(p)}`;
    queue.set(k, [...(queue.get(k) ?? []), s]);
  }
  queue.forEach((list) => list.sort((a, b) => (a.postedAt ?? 0) - (b.postedAt ?? 0)));

  const numbers = new Map<string, string>();
  const booksCount = new Map<string, number>();
  const handNumbered = new Map<string, number>();
  const out: Entry[] = [];
  const giveHandNumbers = (d: DayKey) => {
    queue.forEach((list, k) => {
      const [type, year] = k.split("|") as [JournalType, string];
      if (year !== yearOf(d)) return;
      for (const s of list) {
        if (postedDayOf(s) !== d) continue;
        const j = handNumbered.get(k) ?? 0;
        numbers.set(s.id, numberWords(type, year, (booksCount.get(k) ?? 0) + j + 1));
        handNumbered.set(k, j + 1);
      }
    });
  };

  const dueOn = new Map<DayKey, [string, BookedEntry][]>();
  const payments = new Set<string>();
  generated?.forEach((g, m) => {
    g.payments.forEach((id) => payments.add(id));
    if (g.gross > 0) dueOn.set(g.day, [...(dueOn.get(g.day) ?? []), [`b-${g.day}-payroll-${m}`, payrollDueOf(`${m}-01`, g)]]);
  });

  for (const { day, entries } of bookedSince(today, w)) {
    const book = (b: BookedEntry, id: string) => {
      const k = `${b.type}|${yearOf(day)}`;
      const g = (booksCount.get(k) ?? 0) + 1;
      booksCount.set(k, g);
      out.push({
        id,
        type: b.type,
        day,
        number: numberWords(b.type, yearOf(day), g + (handNumbered.get(k) ?? 0)),
        name: b.name,
        lines: b.lines,
        status: "posted",
        source: "automatic",
        maker: "books",
        memo: "",
        files: [],
        createdAt: null,
        savedAt: null,
        submittedAt: null,
        postedAt: null,
        postedBy: "books",
        rejected: null,
        reversedBy: null,
        reverses: null,
        form: null,
      });
    };
    entries.forEach((b, i) => {
      if (!(generated?.has(day.slice(0, 7)) && b.name === PAYROLL_PAYEE)) book(b, `b-${day}-${i}`);
    });
    funding.get(day)?.forEach((b, i) => book(b, `b-${day}-funding-${i}`));
    dueOn.get(day)?.forEach(([id, b]) => book(b, id));
    giveHandNumbers(day);
  }

  const handEntries: Entry[] = store.entries.map((s) => {
    const made = s.reversal ? { name: s.reversal.name, lines: s.reversal.lines } : s.form ? linesOfForm(s.form) : { name: "", lines: [] };
    const day = s.reversal ? s.reversal.day : s.form?.date || dayKey(s.savedAt);
    // A payslip's payment clears what its payroll booked as owed (one kept from before said the cost again).
    if (payments.has(s.id)) made.lines = made.lines.map((l) => (l.account === "Payroll expenses" ? { ...l, account: SALARIES_PAYABLE } : l));
    return {
      id: s.id,
      type: s.type,
      day,
      number: s.state === "posted" ? (typedNumberOf(s) ?? numbers.get(s.id) ?? null) : typedNumberOf(s),
      name: made.name,
      lines: made.lines,
      status: s.state,
      source: "manual",
      maker: s.maker,
      memo: s.reversal ? `Reversal: ${s.reversal.reason === "Other" ? s.reversal.other : s.reversal.reason}.` : (s.form?.memo ?? ""),
      files: s.form?.files ?? [],
      createdAt: s.createdAt,
      savedAt: s.savedAt,
      submittedAt: s.submittedAt,
      postedAt: s.postedAt,
      postedBy: s.state === "posted" ? "super-admin" : null,
      rejected: s.rejected,
      reversedBy: null,
      reverses: null,
      form: s.form,
    };
  });

  const all = [...out, ...handEntries];
  const byId = new Map(all.map((e) => [e.id, e]));
  for (const s of store.entries) {
    if (!s.reversal || s.state !== "posted") continue;
    const original = byId.get(s.reversal.of);
    const reversing = byId.get(s.id);
    if (!original || !reversing) continue;
    original.status = "reversed";
    original.reversedBy = { id: reversing.id, number: reversing.number ?? "", day: reversing.day, reason: s.reversal.reason === "Other" ? s.reversal.other : s.reversal.reason };
    reversing.reverses = { id: original.id, number: original.number ?? "" };
  }
  return all.sort((a, b) => (a.day === b.day ? (b.postedAt ?? b.savedAt ?? 0) - (a.postedAt ?? a.savedAt ?? 0) || b.id.localeCompare(a.id) : a.day < b.day ? 1 : -1));
}

/** Every number in use (a typed one must not repeat any of them). */
export const numbersInUseOf = (entries: readonly Entry[], except?: string | null) =>
  new Set(entries.filter((e) => e.id !== except && e.number).map((e) => (e.number as string).toUpperCase()));

/** The posted entries newest first (Finance Analytics' Recent Journal Entry). */
export const recentPostedOf = (entries: readonly Entry[], count: number) => entries.filter((e) => e.status === "posted" || e.status === "reversed").slice(0, count);

// ── Filters ──────────────────────────────────────────────────────────────────

export type JournalFilters = { q: string; type: JournalType | "all"; status: EntryStatus | "all"; range: DayRange };

export function filterEntries(entries: readonly Entry[], f: JournalFilters): Entry[] {
  const q = f.q.trim().toLowerCase();
  return entries.filter((e) => {
    if (e.day < f.range.from || e.day > f.range.to) return false;
    if (f.type !== "all" && e.type !== f.type) return false;
    if (f.status !== "all" && e.status !== f.status) return false;
    if (!q) return true;
    return [e.number ?? "", e.name, e.memo, TYPE_WORD[e.type], ...e.lines.flatMap((l) => [l.account, l.description, l.counterparty])].some((w) => w.toLowerCase().includes(q));
  });
}

// ── Display: the summary (Figma › Display filter applied, 16007:257409) ─────
//
// Display ▾ turns the list into a summary of the books: a block per transaction type (Journal, Receive,
// Expense, then Bill), a row per account in it and its Total row; a column per day, week, month, quarter
// or year of the period, or per payer or payee, or per person who made the entry, each with Debit and
// Credit, and a Total column at the end.
// - Only what is in the books counts: posted entries, and reversed ones with the entries that reverse
//   them (drafts and entries waiting for approval aren't in the books yet).
// - Money in and out goes through a bank account every time, so a Receive, Expense or Bill shows what the
//   money was for (its income, expense or cost accounts), not the bank side; a Journal entry shows all
//   its lines.
// - Dates side by side are cut to the last ones of the period (COLUMNS_MAX), and the page says so.

export type DisplayBy = "none" | "payee" | "employee" | "days" | "weeks" | "months" | "quarters" | "year";
export type SummaryBy = Exclude<DisplayBy, "none">;
/** The Figma's Display list (Payer/Payee, Employee, Transaction date ▸ Days … Years) and the button's word. */
export const DISPLAY_WORD: Record<SummaryBy, string> = {
  payee: "Payer/Payee",
  employee: "Employee",
  days: "Days",
  weeks: "Weeks",
  months: "Months",
  quarters: "Quarters",
  year: "Years",
};
export const DATE_DISPLAYS = ["days", "weeks", "months", "quarters", "year"] as const;
export type DateDisplay = (typeof DATE_DISPLAYS)[number];
/** "Grouped by month" in the line under the title. */
export const GROUPED_WORD: Record<SummaryBy, string> = {
  payee: "payer or payee",
  employee: "who made the entry",
  days: "day",
  weeks: "week",
  months: "month",
  quarters: "quarter",
  year: "year",
};
/** What one column is, as a download's head names it. */
export const COLUMN_HEAD: Record<SummaryBy, string> = {
  payee: "Payer/Payee",
  employee: "Made by",
  days: "Day",
  weeks: "Week",
  months: "Month",
  quarters: "Quarter",
  year: "Year",
};
/** The most dates a summary shows side by side: the last ones of the period. */
export const COLUMNS_MAX: Record<DateDisplay, number> = { days: 31, weeks: 26, months: 24, quarters: 12, year: 10 };
/** The Figma's order of the blocks, and their names ("Journal", not "Journal Entry"). */
export const SUMMARY_TYPES: readonly JournalType[] = ["Journal", "Receive", "Expense", "Bill"];
export const SUMMARY_TYPE_WORD: Record<JournalType, string> = { Journal: "Journal", Receive: "Receive", Expense: "Expense", Bill: "Bill" };
export const NO_PAYER = "No payer or payee";
export const NO_ACCOUNT = "No account";
export const MAKER_ORDER: readonly Maker[] = ["super-admin", "admin", "books"];

/** Who made an entry, as the Employee columns name them. */
export const makerColumnWords = (m: Maker) => (m === "books" ? "Recorded automatically" : MAKER_WORD[m]);

export type Sums = { debit: number; credit: number };
export type SummaryColumn = { key: string; label: string };
export type SummaryRow = { account: string; cells: Sums[]; total: Sums };
export type SummaryGroup = { type: JournalType; rows: SummaryRow[]; cells: Sums[]; total: Sums };
export type Summary = {
  by: SummaryBy;
  columns: SummaryColumn[];
  groups: SummaryGroup[];
  /** The days the columns cover (the period, or its last days once cut). */
  from: DayKey;
  to: DayKey;
  /** Dates left out at the start of the period (0 when it all fits). */
  cut: number;
  /** Entries summed. */
  counted: number;
};

/** In the books: posted, or reversed (the reversing entry is posted beside it). */
export const inBooks = (e: Pick<Entry, "status">) => e.status === "posted" || e.status === "reversed";

/** The lines a summary sums for an entry: all of a Journal entry's; money in or out less its bank side. */
export function summaryLinesOf(e: Pick<Entry, "type" | "lines">, isBank: (account: string) => boolean): JournalLine[] {
  return e.type === "Journal" ? [...e.lines] : e.lines.filter((l) => !isBank(l.account));
}

const QUARTER = (k: DayKey) => Math.floor((Number(k.slice(5, 7)) - 1) / 3) + 1;
const DAY_MONTH = (k: DayKey) => `${k.slice(8, 10)} ${monthOf(k)}`;
const DAY_ONLY = (k: DayKey) => k.slice(8, 10);
/** Monday of a day's week. */
const mondayOf = (k: DayKey) => addDays(k, -((dateOf(k).getDay() + 6) % 7));
const nextMonth = (k: DayKey): DayKey => {
  const y = Number(k.slice(0, 4));
  const m = Number(k.slice(5, 7));
  return m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
};

/** A week's words, Monday to Sunday cut to the period: "06 – 12 Oct 2025", "29 Sep – 05 Oct 2025". */
function weekWords(a: DayKey, b: DayKey): string {
  if (a === b) return dayWords(a);
  if (a.slice(0, 4) !== b.slice(0, 4)) return `${dayWords(a)} – ${dayWords(b)}`;
  if (a.slice(0, 7) !== b.slice(0, 7)) return `${DAY_MONTH(a)} – ${dayWords(b)}`;
  return `${DAY_ONLY(a)} – ${dayWords(b)}`;
}

/** The day's column key in a summary by dates. */
export function dateKeyOf(by: DateDisplay, day: DayKey): string {
  if (by === "days") return day;
  if (by === "weeks") return mondayOf(day);
  if (by === "months") return day.slice(0, 7);
  if (by === "quarters") return `${day.slice(0, 4)}-Q${QUARTER(day)}`;
  return day.slice(0, 4);
}

/** Every column of a period by dates, in order, with the days each covers (cut to the period). */
export function dateColumnsOf(by: DateDisplay, range: DayRange): (SummaryColumn & { from: DayKey; to: DayKey })[] {
  const out: (SummaryColumn & { from: DayKey; to: DayKey })[] = [];
  const clip = (a: DayKey, b: DayKey) => ({ from: a < range.from ? range.from : a, to: b > range.to ? range.to : b });
  if (by === "days") {
    for (let d = range.from; d <= range.to; d = addDays(d, 1)) out.push({ key: d, label: dayWords(d), from: d, to: d });
  } else if (by === "weeks") {
    for (let m = mondayOf(range.from); m <= range.to; m = addDays(m, 7)) {
      const c = clip(m, addDays(m, 6));
      out.push({ key: m, label: weekWords(c.from, c.to), ...c });
    }
  } else if (by === "months") {
    for (let m: DayKey = `${range.from.slice(0, 7)}-01`; m <= range.to; m = nextMonth(m)) {
      out.push({ key: m.slice(0, 7), label: `${monthOf(m)} ${m.slice(0, 4)}`, ...clip(m, addDays(nextMonth(m), -1)) });
    }
  } else if (by === "quarters") {
    let y = Number(range.from.slice(0, 4));
    let q = QUARTER(range.from);
    for (;;) {
      const a: DayKey = `${y}-${String(q * 3 - 2).padStart(2, "0")}-01`;
      if (a > range.to) break;
      const b = addDays(q === 4 ? `${y + 1}-01-01` : `${y}-${String(q * 3 + 1).padStart(2, "0")}-01`, -1);
      out.push({ key: `${y}-Q${q}`, label: `Q${q} ${y}`, ...clip(a, b) });
      if (q === 4) {
        q = 1;
        y++;
      } else q++;
    }
  } else {
    for (let y = Number(range.from.slice(0, 4)); y <= Number(range.to.slice(0, 4)); y++) out.push({ key: String(y), label: String(y), ...clip(`${y}-01-01`, `${y}-12-31`) });
  }
  return out;
}

const zero = (): Sums => ({ debit: 0, credit: 0 });
const add = (into: Sums, l: Sums) => {
  into.debit += l.debit;
  into.credit += l.credit;
};

/** The summary of the entries (filtered as the list is, any status) the Display choice draws. */
export function summaryOf(entries: readonly Entry[], by: SummaryBy, range: DayRange, isBank: (account: string) => boolean): Summary {
  const booked = entries.filter((e) => inBooks(e) && e.day >= range.from && e.day <= range.to);
  let columns: SummaryColumn[];
  let keyOf: (e: Entry) => string;
  let from = range.from;
  let cut = 0;
  if (by === "payee") {
    keyOf = (e) => e.name || NO_PAYER;
    const names = [...new Set(booked.map(keyOf))].sort((a, b) => (a === NO_PAYER ? 1 : b === NO_PAYER ? -1 : a.localeCompare(b)));
    columns = names.map((n) => ({ key: n, label: n }));
  } else if (by === "employee") {
    keyOf = (e) => e.maker;
    const makers = new Set(booked.map((e) => e.maker));
    columns = MAKER_ORDER.filter((m) => makers.has(m)).map((m) => ({ key: m, label: makerColumnWords(m) }));
  } else {
    const all = dateColumnsOf(by, range);
    cut = Math.max(0, all.length - COLUMNS_MAX[by]);
    const kept = all.slice(cut);
    from = kept[0]?.from ?? range.from;
    columns = kept.map(({ key, label }) => ({ key, label }));
    keyOf = (e) => dateKeyOf(by, e.day);
  }
  const index = new Map(columns.map((c, i) => [c.key, i] as const));
  const blocks = new Map<JournalType, Map<string, SummaryRow>>();
  let counted = 0;
  for (const e of booked) {
    if (e.day < from) continue;
    const i = index.get(keyOf(e));
    if (i === undefined) continue;
    counted++;
    const rows = blocks.get(e.type) ?? new Map<string, SummaryRow>();
    blocks.set(e.type, rows);
    for (const l of summaryLinesOf(e, isBank)) {
      if (!l.debit && !l.credit) continue;
      const account = l.account || NO_ACCOUNT;
      const row = rows.get(account) ?? { account, cells: columns.map(zero), total: zero() };
      rows.set(account, row);
      add(row.cells[i], l);
      add(row.total, l);
    }
  }
  const groups: SummaryGroup[] = SUMMARY_TYPES.flatMap((type) => {
    const rows = [...(blocks.get(type)?.values() ?? [])].sort((a, b) => (a.account === NO_ACCOUNT ? 1 : b.account === NO_ACCOUNT ? -1 : a.account.localeCompare(b.account)));
    if (!rows.length) return [];
    const cells = columns.map(zero);
    const total = zero();
    for (const r of rows) {
      r.cells.forEach((c, i) => add(cells[i], c));
      add(total, r.total);
    }
    return [{ type, rows, cells, total }];
  });
  return { by, columns, groups, from, to: range.to, cut, counted };
}

// ── What can be done to an entry ─────────────────────────────────────────────

export type EntryAction = "details" | "edit" | "duplicate" | "reverse" | "delete" | "post" | "submit" | "approve" | "reject" | "withdraw";

/** The ⋮ menu (the Figma's: a posted entry View Details · Duplicate · Reverse Entry; a draft View
 *  Details · Edit · Duplicate · Delete Draft), with why an action waits. */
export function menuOf(e: Entry): { action: EntryAction; held: string | null }[] {
  if (e.status === "draft") return [{ action: "details", held: null }, { action: "edit", held: null }, { action: "duplicate", held: null }, { action: "delete", held: null }];
  if (e.status === "pending") return [{ action: "details", held: null }, { action: "duplicate", held: null }];
  return [
    { action: "details", held: null },
    { action: "duplicate", held: null },
    { action: "reverse", held: reverseHeldOf(e) },
  ];
}

/** Why a posted entry can't be reversed, or null. */
export function reverseHeldOf(e: Entry): string | null {
  if (e.status === "reversed") return `Already reversed by ${e.reversedBy?.number ?? "another entry"}.`;
  if (e.reverses) return "A reversing entry isn't reversed. Post a new entry instead.";
  if (e.status !== "posted") return "Only a posted entry is reversed.";
  return null;
}

/** A pending entry's approval: who can act on it and the Figma's banner words. */
export function approvalOf(e: Entry): { canApprove: boolean; words: string } | null {
  if (e.status !== "pending") return null;
  const total = entryTotalOf(e).debit;
  if (e.maker === "admin")
    return {
      canApprove: true,
      words:
        total >= MATERIAL_CENTS
          ? "An entry of $1,000 or more needs an approver other than the person who made it. An Admin submitted it; you are the Super Admin, so you can approve and post it or reject it."
          : "An Admin submitted this entry for approval. You can approve and post it or reject it.",
    };
  return { canApprove: false, words: "You submitted this entry, so it waits for an approver other than you. Move it back to a draft to change it." };
}

// ── Changing the record ──────────────────────────────────────────────────────

const newId = (at: number) => `m-${at.toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;

/** Save, post or submit a form: the entry it edits changed, or a new one. */
export function savedEntry(f: EntryForm, action: FormAction, at: number, existing: StoredEntry | null): StoredEntry {
  return {
    id: existing?.id ?? newId(at),
    type: TYPE_OF_FORM[f.kind],
    state: action === "post" ? "posted" : action === "submit" ? "pending" : "draft",
    maker: existing?.maker ?? "super-admin",
    createdAt: existing?.createdAt ?? at,
    savedAt: at,
    submittedAt: action === "submit" ? at : (existing?.submittedAt ?? null),
    postedAt: action === "post" ? at : null,
    rejected: action === "draft" ? (existing?.rejected ?? null) : null,
    form: structuredCloneSafe(f),
    reversal: null,
  };
}

/** Approve & Post an Admin's entry. */
export const approved = (s: StoredEntry, at: number): StoredEntry => ({ ...s, state: "posted", postedAt: at, savedAt: at, rejected: null });
/** Reject an Admin's entry: it goes back to them as a draft with the reason. */
export const rejected = (s: StoredEntry, reason: string, at: number): StoredEntry => ({ ...s, state: "draft", savedAt: at, rejected: { reason: reason.trim(), at } });
/** Move your own submitted entry back to a draft. */
export const withdrawn = (s: StoredEntry, at: number): StoredEntry => ({ ...s, state: "draft", savedAt: at, submittedAt: null });

/** The reversing entry: the original's lines with debits and credits swapped, posted now. */
export function reversingEntry(original: Entry, day: DayKey, reason: ReversalReason, other: string, at: number): StoredEntry {
  return {
    id: newId(at),
    type: original.type,
    state: "posted",
    maker: "super-admin",
    createdAt: at,
    savedAt: at,
    submittedAt: null,
    postedAt: at,
    rejected: null,
    form: null,
    reversal: {
      of: original.id,
      reason,
      other: other.trim(),
      day,
      name: original.name,
      lines: original.lines.map((l) => ({ ...l, debit: l.credit, credit: l.debit })),
    },
  };
}

/** Why a reversal can't be posted (its date, its reason), or null. */
export function reversalProblemOf(day: DayKey | "", reason: ReversalReason | null, other: string, today: DayKey): Record<"day" | "reason", string | null> {
  return {
    day: !day ? "Pick the reversal date." : closedWords(day, today),
    reason: !reason ? "Pick a reason." : reason === "Other" && !other.trim() ? "Say why in a few words." : reason === "Other" && other.length > REASON_MAX ? `Up to ${REASON_MAX} characters.` : null,
  };
}

// ── The record ───────────────────────────────────────────────────────────────

const at = (day: DayKey, h: number, m: number) => dateOf(day).getTime() + (h * 60 + m) * 60_000;

/** The samples until the admin changes something (relative to today): an internet bill posted twice and the
 *  second reversed, an Admin's entry waiting for approval, and an Admin's draft (the last two in the month
 *  that is open, so they can still be posted). */
export function sampleEntries(today: DayKey): StoredEntry[] {
  const lastMonthEnd = lockDayOf(today);
  const billDay = addDays(today, -15);
  const reverseDay = addDays(today, -14);
  const open = addDays(lastMonthEnd, 1);
  const pendingDay = addDays(today, -1) < open ? open : addDays(today, -1);
  const draftDay = addDays(today, -2) < open ? open : addDays(today, -2);
  /** The hour an Admin wrote theirs: just after midnight when that is today, so it isn't later than now. */
  const hour = (day: DayKey, h: number) => (day === today ? 0 : h);
  const month = dateOf(lastMonthEnd).toLocaleDateString("en-US", { month: "long" });
  const internet: ExpenseForm = {
    kind: "expense",
    payee: "Internet provider",
    paymentAccount: CASH,
    date: billDay,
    method: "Bank transfer",
    ref: "INV-2211",
    tax: "none",
    lines: [{ category: "Utilities", description: `Office internet, ${month}`, amount: "240.00" }],
    memo: `The office internet for ${month}.`,
    files: [],
  };
  const base = { submittedAt: null, rejected: null, reversal: null } as const;
  const twice: StoredEntry = { ...base, id: "s-internet-2", type: "Expense", state: "posted", maker: "super-admin", createdAt: at(billDay, 10, 7), savedAt: at(billDay, 10, 7), postedAt: at(billDay, 10, 7), form: internet };
  return [
    { ...base, id: "s-internet-1", type: "Expense", state: "posted", maker: "super-admin", createdAt: at(billDay, 10, 5), savedAt: at(billDay, 10, 5), postedAt: at(billDay, 10, 5), form: internet },
    twice,
    {
      ...base,
      id: "s-internet-reversal",
      type: "Expense",
      state: "posted",
      maker: "super-admin",
      createdAt: at(reverseDay, 9, 30),
      savedAt: at(reverseDay, 9, 30),
      postedAt: at(reverseDay, 9, 30),
      form: null,
      reversal: {
        of: twice.id,
        reason: "Duplicate charge",
        other: "",
        day: reverseDay,
        name: "Internet provider",
        lines: linesOfForm(internet).lines.map((l) => ({ ...l, debit: l.credit, credit: l.debit })),
      },
    },
    {
      ...base,
      id: "s-licences",
      type: "Journal",
      state: "pending",
      maker: "admin",
      createdAt: at(pendingDay, hour(pendingDay, 15), 2),
      savedAt: at(pendingDay, hour(pendingDay, 15), 20),
      submittedAt: at(pendingDay, hour(pendingDay, 15), 20),
      postedAt: null,
      form: {
        kind: "journal",
        date: pendingDay,
        number: "",
        lines: [
          { account: "Office/General admin", debit: "1,800.00", credit: "", description: "Design software licences, one year", counterparty: "Founder" },
          { account: "Owner's loan", debit: "", credit: "1,800.00", description: "Paid with a founder's card", counterparty: "Founder" },
        ],
        memo: "A founder paid the design team's software licences with a personal card. It is booked as a loan from the owner until IDEEZA pays it back.",
        files: [],
      },
    },
    {
      ...base,
      id: "s-laptop",
      type: "Journal",
      state: "draft",
      maker: "admin",
      createdAt: at(draftDay, hour(draftDay, 11), 25),
      savedAt: at(draftDay, hour(draftDay, 11), 40),
      postedAt: null,
      form: {
        kind: "journal",
        date: draftDay,
        number: "",
        lines: [
          { account: "Office Equipment", debit: "2,000.00", credit: "", description: "New design laptop", counterparty: "Computer store" },
          { account: CASH, debit: "", credit: "2,000.00", description: "Paid by card", counterparty: null },
          blankJournalLine(),
          blankJournalLine(),
        ],
        memo: "A laptop for the new designer.",
        files: [],
      },
    },
  ];
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const money = (v: unknown) => str(v, 20);
const opt = (v: unknown, max = 120) => (typeof v === "string" && v ? v.slice(0, max) : null);
const isMethod = (v: unknown): v is Method => (METHODS as readonly unknown[]).includes(v);
const isTax = (v: unknown): v is TaxCode => TAX_CODES.some((t) => t.id === v);
const isType = (v: unknown): v is JournalType => (TYPES as readonly unknown[]).includes(v);

function filesOf(raw: unknown): EntryFile[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((f): f is Record<string, unknown> => !!f && typeof f === "object" && typeof (f as { name?: unknown }).name === "string")
    .slice(0, FILES_MAX)
    .map((f) => ({ name: String(f.name), size: typeof f.size === "number" ? f.size : 0, type: typeof f.type === "string" ? f.type : "", ...(typeof f.url === "string" ? { url: f.url } : null) }));
}

function lineArray<T>(raw: unknown, read: (o: Record<string, unknown>) => T): T[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, LINES_MAX).map((o) => read(o && typeof o === "object" ? (o as Record<string, unknown>) : {}));
}

function formOf(raw: unknown): EntryForm | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const date = isDayKey(o.date) ? o.date : "";
  const memo = str(o.memo, MEMO_MAX);
  const files = filesOf(o.files);
  if (o.kind === "journal")
    return {
      kind: "journal",
      date,
      number: str(o.number, 30),
      memo,
      files,
      lines: lineArray(o.lines, (l) => ({ account: opt(l.account), debit: money(l.debit), credit: money(l.credit), description: str(l.description, 200), counterparty: opt(l.counterparty) })),
    };
  if (o.kind === "receive")
    return {
      kind: "receive",
      deposit: opt(o.deposit),
      date,
      memo,
      files,
      cashbackAccount: opt(o.cashbackAccount),
      cashbackMemo: str(o.cashbackMemo, 200),
      cashback: money(o.cashback),
      lines: lineArray(o.lines, (l) => ({ from: opt(l.from), account: opt(l.account), description: str(l.description, 200), method: isMethod(l.method) ? l.method : null, ref: str(l.ref, 40), amount: money(l.amount) })),
    };
  if (o.kind === "expense")
    return {
      kind: "expense",
      payee: opt(o.payee),
      paymentAccount: opt(o.paymentAccount),
      date,
      method: isMethod(o.method) ? o.method : null,
      ref: str(o.ref, 40),
      tax: isTax(o.tax) ? o.tax : "none",
      memo,
      files,
      lines: lineArray(o.lines, (l) => ({ category: opt(l.category), description: str(l.description, 200), amount: money(l.amount) })),
    };
  return null;
}

function journalLinesOf(raw: unknown): JournalLine[] {
  return lineArray(raw, (l) => ({
    account: str(l.account, 120),
    description: str(l.description, 200),
    counterparty: str(l.counterparty, 120),
    debit: typeof l.debit === "number" && Number.isFinite(l.debit) ? Math.round(l.debit) : 0,
    credit: typeof l.credit === "number" && Number.isFinite(l.credit) ? Math.round(l.credit) : 0,
  }));
}

/** The record as saved, or the samples when there is none; anything that doesn't read is dropped. */
export function journalStoreOf(raw: unknown, today: DayKey): JournalStore {
  if (!raw || typeof raw !== "object" || (raw as { v?: unknown }).v !== 1 || !Array.isArray((raw as { entries?: unknown }).entries)) return { v: 1, entries: sampleEntries(today) };
  const entries: StoredEntry[] = [];
  for (const r of (raw as { entries: unknown[] }).entries) {
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    const state = o.state === "posted" || o.state === "pending" || o.state === "draft" ? o.state : null;
    if (typeof o.id !== "string" || !isType(o.type) || !state || typeof o.createdAt !== "number" || typeof o.savedAt !== "number") continue;
    const form = formOf(o.form);
    const rv = o.reversal && typeof o.reversal === "object" ? (o.reversal as Record<string, unknown>) : null;
    const reversal =
      rv && typeof rv.of === "string" && isDayKey(rv.day) && (REVERSAL_REASONS as readonly unknown[]).includes(rv.reason)
        ? { of: rv.of, reason: rv.reason as ReversalReason, other: str(rv.other, REASON_MAX), day: rv.day, name: str(rv.name, 120), lines: journalLinesOf(rv.lines) }
        : null;
    if (!form && !reversal) continue;
    const rj = o.rejected && typeof o.rejected === "object" ? (o.rejected as Record<string, unknown>) : null;
    entries.push({
      id: o.id,
      type: o.type,
      state,
      maker: o.maker === "admin" ? "admin" : "super-admin",
      createdAt: o.createdAt,
      savedAt: o.savedAt,
      submittedAt: typeof o.submittedAt === "number" ? o.submittedAt : null,
      postedAt: state === "posted" && typeof o.postedAt === "number" ? o.postedAt : null,
      rejected: rj && typeof rj.reason === "string" && typeof rj.at === "number" ? { reason: rj.reason.slice(0, REASON_MAX), at: rj.at } : null,
      form,
      reversal,
    });
  }
  // The first samples said a month of depreciation by hand; the books record it every month now.
  return { v: 1, entries: entries.filter((e) => e.id !== "s-depreciation" && e.reversal?.of !== "s-depreciation") };
}

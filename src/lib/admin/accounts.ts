// IDEEZA's chart of accounts: what Finance › Journal's entry forms pick from (Figma Super Admin V2 › Add New
// Journal Entry › Account dropdown, JE-08, and Add New Chart of accounts, JE-11), what Finance › Chart of
// Accounts lists and edits (Figma › Chart of Accounts, 11432:30605), and what the statements (Trial
// Balance, Profit & Loss, Balance Sheet) add up.
//
// An account has
// - its name (the books record every line under it, so the name of an account in use stays);
// - a Code, digits by what it is (1… assets, 2… liabilities, 3… equity, 4… income, 5… cost of revenue,
//   6… expenses, 7… other expenses), unique;
// - an Account Type (Chart of Accounts' group: Current Assets, Inventory Assets, Non-Current Assets, …,
//   and the ones the admin adds) and a Detail Type (what it is: Cash and Cash Equivalents, Inventory, …).
//   The Detail Type says which side of the books it sits on (its kind: the Journal's own list);
// - a Description, an opening balance with its day, and Enabled (a disabled account keeps its history
//   and isn't offered in new entries).
//
// Prototype only. IDEEZA's accounts are the ones the books use (lib/admin/finance-data.ts), the ones the
// entry forms name, and what the statements need (Opening Balance Equity, Retained earnings, Interest
// expense, Income tax expense). IDEEZA started with $250,000 in the bank and $21,000 of office equipment,
// put in by the founders (their opening balances, set against Owner's equity). What the admin adds or
// changes is kept in this browser under ideeza:admin:accounts (an older record, a plain list of added
// accounts, is read too).
//
// Relative imports only (node:test loads this).

import { isDayKey, type DayKey } from "../blog/date-range";
import { LAUNCH } from "./dashboard-data";
import { CASH, EQUIPMENT, EXPENSES, OPENING_CASH, SALARIES_PAYABLE } from "./finance-data";

/** What kind of account it is, as the Journal's Add new account (JE-11) names it: the side of the books. */
export const ACCOUNT_KINDS = [
  "Bank",
  "Accounts receivable",
  "Other current asset",
  "Fixed asset",
  "Accounts payable",
  "Other current liability",
  "Long-term liability",
  "Equity",
  "Income",
  "Cost of revenue",
  "Expense",
  "Other expense",
] as const;
export type AccountKind = (typeof ACCOUNT_KINDS)[number];

export type AccountClass = "asset" | "liability" | "equity" | "income" | "expense";
export const CLASS_OF_KIND: Record<AccountKind, AccountClass> = {
  Bank: "asset",
  "Accounts receivable": "asset",
  "Other current asset": "asset",
  "Fixed asset": "asset",
  "Accounts payable": "liability",
  "Other current liability": "liability",
  "Long-term liability": "liability",
  Equity: "equity",
  Income: "income",
  "Cost of revenue": "expense",
  Expense: "expense",
  "Other expense": "expense",
};
const CLASS_WORD: Record<AccountClass, string> = { asset: "asset", liability: "liability", equity: "equity", income: "income", expense: "cost" };
/** Assets and costs grow on the debit side; the rest on the credit side. */
export const debitNormal = (kind: AccountKind) => CLASS_OF_KIND[kind] === "asset" || CLASS_OF_KIND[kind] === "expense";

// ── Detail Types ─────────────────────────────────────────────────────────────

/** Chart of Accounts' Detail Type list: the Figma's five first, then the rest of what IDEEZA's books hold.
 *  Each says its kind (the side of the books). */
export const DETAIL_TYPES: readonly { name: string; kind: AccountKind }[] = [
  { name: "Cash and Cash Equivalents", kind: "Bank" },
  { name: "Accounts Receivable (Main)", kind: "Accounts receivable" },
  { name: "Inventory", kind: "Other current asset" },
  { name: "Cryptocurrency", kind: "Bank" },
  { name: "Property", kind: "Fixed asset" },
  { name: "Prepaid expenses", kind: "Other current asset" },
  { name: "Tax receivable", kind: "Other current asset" },
  { name: "Accumulated depreciation", kind: "Fixed asset" },
  { name: "Intangible assets", kind: "Fixed asset" },
  { name: "Accounts payable", kind: "Accounts payable" },
  { name: "Accrued liabilities", kind: "Other current liability" },
  { name: "Tax payable", kind: "Other current liability" },
  { name: "Loans", kind: "Long-term liability" },
  { name: "Owner's equity", kind: "Equity" },
  { name: "Retained earnings", kind: "Equity" },
  { name: "Sales revenue", kind: "Income" },
  { name: "Other income", kind: "Income" },
  { name: "Cost of sales", kind: "Cost of revenue" },
  { name: "Operating expenses", kind: "Expense" },
  { name: "Interest", kind: "Other expense" },
  { name: "Income tax", kind: "Other expense" },
  { name: "Other expenses", kind: "Other expense" },
];
const DETAIL_KIND = new Map(DETAIL_TYPES.map((d) => [d.name, d.kind] as const));
export const isDetailType = (v: unknown): v is string => typeof v === "string" && DETAIL_KIND.has(v);
export const kindOfDetail = (detail: string): AccountKind => DETAIL_KIND.get(detail) ?? "Expense";
export const classOfDetail = (detail: string): AccountClass => CLASS_OF_KIND[kindOfDetail(detail)];
/** The first Detail Type of a kind (an account the Journal's dialog adds takes it). */
export const detailOfKind = (kind: AccountKind): string => DETAIL_TYPES.find((d) => d.kind === kind)?.name ?? DETAIL_TYPES[0].name;

// ── Account Types ────────────────────────────────────────────────────────────

/** A Chart of Accounts group. Its Detail Type says what it holds (the Figma's Add New Account Type asks for
 *  one), so an account of the type sits on that side of the books. */
export type AccountType = { id: string; name: string; detail: string; description: string; added?: true };

/** IDEEZA's groups: the Figma's three asset groups, then liabilities, equity, income and costs. */
export const ACCOUNT_TYPES: readonly AccountType[] = [
  { id: "current-assets", name: "Current Assets", detail: "Cash and Cash Equivalents", description: "Cash, money owed to IDEEZA and what is used up within a year." },
  { id: "inventory-assets", name: "Inventory Assets", detail: "Inventory", description: "Goods and materials IDEEZA holds to sell or use." },
  { id: "non-current-assets", name: "Non-Current Assets", detail: "Property", description: "Equipment, property and assets kept for years." },
  { id: "current-liabilities", name: "Current Liabilities", detail: "Accounts payable", description: "What IDEEZA owes within a year." },
  { id: "non-current-liabilities", name: "Non-Current Liabilities", detail: "Loans", description: "What IDEEZA owes over more than a year." },
  { id: "equity", name: "Equity", detail: "Owner's equity", description: "What the founders and investors own." },
  { id: "income", name: "Income", detail: "Sales revenue", description: "What IDEEZA earns." },
  { id: "cost-of-revenue", name: "Cost of Revenue", detail: "Cost of sales", description: "What each sale costs IDEEZA." },
  { id: "expenses", name: "Expenses", detail: "Operating expenses", description: "The costs of running IDEEZA." },
  { id: "other-expenses", name: "Other Expenses", detail: "Other expenses", description: "Interest, tax and costs outside running IDEEZA." },
];
export const classOfType = (t: Pick<AccountType, "detail">): AccountClass => classOfDetail(t.detail);
/** The Detail Types a type's accounts can take: those on the same side of the books (all, with no type). */
export const detailsForType = (t: Pick<AccountType, "detail"> | null): string[] =>
  t ? DETAIL_TYPES.filter((d) => CLASS_OF_KIND[d.kind] === classOfType(t)).map((d) => d.name) : DETAIL_TYPES.map((d) => d.name);

// ── Accounts ─────────────────────────────────────────────────────────────────

/** An opening balance, in cents, on the account's own side (a debit for an asset or a cost, a credit
 *  otherwise), on its day. */
export type Opening = { cents: number; day: DayKey };
export type Account = {
  name: string;
  /** The side of the books (from its Detail Type). */
  kind: AccountKind;
  description: string;
  code: string;
  /** Its Account Type's id. */
  type: string;
  detail: string;
  enabled: boolean;
  opening: Opening | null;
  /** The Opening Date: the day it starts in the books (IDEEZA's own: launch). */
  openedOn: DayKey;
  /** Added by the admin (not one of IDEEZA's own). */
  added?: true;
};

export const ACCOUNTS_PAYABLE = "Accounts Payable (A/P)";
export const ACCOUNTS_RECEIVABLE = "Accounts Receivable (A/R)";
/** Where a Receive entry's cash back goes unless the admin picks another (the Figma's default). */
export const CASHBACK_ACCOUNT = "Discounts / refunds given";
/** Where an Expense entry's VAT goes: IDEEZA claims it back. */
export const VAT_ACCOUNT = "VAT receivable";
export const OWNERS_EQUITY = "Owner's equity";
/** What an added account's opening balance is set against, so the books balance from its first day. */
export const OPENING_EQUITY = "Opening Balance Equity";
/** What investors paid in, and what $IDZ and campaign NFT buyers did: money raised, not earned. */
export const SHARE_CAPITAL = "Share capital";
export const TOKEN_PROCEEDS = "Token sale proceeds";
export const RETAINED_EARNINGS = "Retained earnings";

type Own = [name: string, code: string, type: string, detail: string, description: string, openingDollars?: number];
const OWN: readonly Own[] = [
  [CASH, "1000", "current-assets", "Cash and Cash Equivalents", "IDEEZA's bank account. Every payment goes through it.", OPENING_CASH],
  [ACCOUNTS_RECEIVABLE, "1100", "current-assets", "Accounts Receivable (Main)", "Money owed to IDEEZA."],
  ["Allowance for Bad Debt", "1110", "current-assets", "Accounts Receivable (Main)", "What IDEEZA expects not to be paid."],
  ["Prepaid expenses", "1200", "current-assets", "Prepaid expenses", "Costs paid before the months they cover."],
  [VAT_ACCOUNT, "1210", "current-assets", "Tax receivable", "VAT paid on costs, claimed back."],
  ["Office Equipment", "1500", "non-current-assets", "Property", "Computers and furniture.", EQUIPMENT],
  ["Accumulated Depreciation on PPE", "1510", "non-current-assets", "Accumulated depreciation", "How much of the equipment's cost has been used up."],
  ["Accumulated Amortization", "1520", "non-current-assets", "Accumulated depreciation", "How much of software and licences has been used up."],
  [ACCOUNTS_PAYABLE, "2000", "current-liabilities", "Accounts payable", "Bills IDEEZA owes its suppliers."],
  ["Accrued Liabilities", "2100", "current-liabilities", "Accrued liabilities", "Costs owed that haven't been billed yet."],
  [SALARIES_PAYABLE, "2110", "current-liabilities", "Accrued liabilities", "Payslips generated in Payroll and not paid yet."],
  ["Owner's loan", "2500", "non-current-liabilities", "Loans", "Money a founder put in or paid for IDEEZA."],
  [OWNERS_EQUITY, "3000", "equity", "Owner's equity", "What the founders put in: $250,000 in the bank and the office equipment."],
  [SHARE_CAPITAL, "3010", "equity", "Owner's equity", "What investors paid for their shares (Investor \u203a Analytics' Total Raised)."],
  [TOKEN_PROCEEDS, "3020", "equity", "Owner's equity", "What buyers paid for $IDZ and campaign NFTs (Tokens' Fund Raising). It isn't income."],
  [RETAINED_EARNINGS, "3050", "equity", "Retained earnings", "Profit kept from past years."],
  ["Accumulated Adjustments", "3100", "equity", "Retained earnings", "Corrections to past years' figures."],
  [OPENING_EQUITY, "3200", "equity", "Owner's equity", "What an added account's or a payer's opening balance is set against."],
  ["Subscription revenue", "4000", "income", "Sales revenue", "Plan payments."],
  ["AI credit revenue", "4010", "income", "Sales revenue", "AI credit packs."],
  ["Marketplace fee revenue", "4020", "income", "Sales revenue", "The 2.5% fee on Marketplace sales."],
  ["Freelance fee revenue", "4030", "income", "Sales revenue", "The 10% fee on freelance work."],
  ["Premium parts revenue", "4040", "income", "Sales revenue", "Premium parts and Agile Modules sold."],
  [CASHBACK_ACCOUNT, "4900", "income", "Sales revenue", "Money handed back to a payer."],
  ["Other income", "4910", "income", "Other income", "Interest and money in that isn't from IDEEZA's own sales."],
  ["AI services", "5000", "cost-of-revenue", "Cost of sales", "The AI models every build runs on."],
  ["Withdrawal fees", "5010", "cost-of-revenue", "Cost of sales", "What the payout providers charge for each withdrawal."],
  ...EXPENSES.filter(([name]) => name !== "AI services").map(([name], i): Own => [name, String(6000 + i * 10), "expenses", "Operating expenses", "A running cost."]),
  ["Depreciation", "6900", "expenses", "Operating expenses", "The part of the equipment's cost used up this month."],
  ["Interest expense", "7000", "other-expenses", "Interest", "Interest on loans."],
  ["Income tax expense", "7100", "other-expenses", "Income tax", "Tax on IDEEZA's profit."],
  ["Other expense", "7900", "other-expenses", "Other expenses", "A cost that fits no other account."],
];

/** IDEEZA's own accounts, as they start. */
export const ACCOUNTS: readonly Account[] = OWN.map(([name, code, type, detail, description, openingDollars]) => ({
  name,
  kind: kindOfDetail(detail),
  description,
  code,
  type,
  detail,
  enabled: true,
  opening: openingDollars ? { cents: openingDollars * 100, day: LAUNCH } : null,
  openedOn: LAUNCH,
}));

/** Accounts money is paid from or into (the Receive entry's Account, the Expense entry's Payment
 *  Account): the bank kind (cash and crypto). */
export const isBank = (a: Pick<Account, "kind">) => a.kind === "Bank";
/** IDEEZA's own accounts: each keeps its name (the books and the forms use it). */
export const OWN_NAMES: ReadonlySet<string> = new Set(OWN.map(([name]) => name));
/** What an account's opening balance is set against: the founders' capital for IDEEZA's own, Opening
 *  Balance Equity for one the admin added. */
export const openingAgainstOf = (a: Pick<Account, "name">) => (OWN_NAMES.has(a.name) ? OWNERS_EQUITY : OPENING_EQUITY);

const BOOKED_DAILY = ["Subscription revenue", "AI credit revenue", "Premium parts revenue", "Marketplace fee revenue", "Freelance fee revenue", "Withdrawal fees", SHARE_CAPITAL];
const BOOKED_MONTHLY = [...EXPENSES.map(([name]) => name as string), "Depreciation", "Accumulated Depreciation on PPE"];
/** Accounts that can't be disabled, and why: the books record to them by themselves. */
export const KEEP_ENABLED: Readonly<Record<string, string>> = {
  [CASH]: "Every payment in the books goes through it.",
  [OPENING_EQUITY]: "Opening balances are set against it.",
  [SALARIES_PAYABLE]: "Payroll records generated payslips to it.",
  [TOKEN_PROCEEDS]: "IDEEZA's books record token sales to it.",
  [OWNERS_EQUITY]: "The founders' opening balances are set against it.",
  ...Object.fromEntries(BOOKED_DAILY.map((n) => [n, "IDEEZA's books record to it every day."])),
  ...Object.fromEntries(BOOKED_MONTHLY.filter((n) => !BOOKED_DAILY.includes(n)).map((n) => [n, "IDEEZA's books record to it every month."])),
};

// ── What the admin adds or changes (this browser) ────────────────────────────

export const ACCOUNTS_KEY = "ideeza:admin:accounts";
export const ACCOUNT_NAME_MAX = 60;
export const ACCOUNT_DESCRIPTION_MAX = 300;
export const TYPE_NAME_MAX = 40;
export const CODE_PATTERN = /^\d{3,8}$/;

/** A change to one of IDEEZA's own accounts. */
export type AccountEdit = Partial<Pick<Account, "code" | "type" | "description" | "enabled">>;
export type AccountsStore = { v: 2; added: Account[]; edits: Record<string, AccountEdit>; types: AccountType[] };
export const EMPTY_ACCOUNTS: AccountsStore = { v: 2, added: [], edits: {}, types: [] };

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const kindOrNull = (v: unknown): AccountKind | null => ((ACCOUNT_KINDS as readonly string[]).includes(v as string) ? (v as AccountKind) : null);

/** The record as saved; anything else in it is dropped. An older record (a list of added accounts named
 *  by their kind only) is read as accounts of that kind's first Detail Type. */
export function accountsStoreOf(raw: unknown): AccountsStore {
  const o = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null;
  const types: AccountType[] = [];
  const typeIds = new Set(ACCOUNT_TYPES.map((t) => t.id));
  const typeNames = new Set(ACCOUNT_TYPES.map((t) => t.name.toLowerCase()));
  for (const r of Array.isArray(o?.types) ? (o.types as unknown[]) : []) {
    if (!r || typeof r !== "object") continue;
    const t = r as Record<string, unknown>;
    const id = str(t.id, 60);
    const name = str(t.name, TYPE_NAME_MAX);
    if (!id || !name || typeIds.has(id) || typeNames.has(name.toLowerCase()) || !isDetailType(t.detail)) continue;
    typeIds.add(id);
    typeNames.add(name.toLowerCase());
    types.push({ id, name, detail: t.detail, description: str(t.description, ACCOUNT_DESCRIPTION_MAX), added: true });
  }
  const allTypes = [...ACCOUNT_TYPES, ...types];
  const names = new Set(ACCOUNTS.map((a) => a.name.toLowerCase()));
  const codes = new Set(ACCOUNTS.map((a) => a.code));
  const added: Account[] = [];
  const list = Array.isArray(raw) ? raw : Array.isArray(o?.added) ? (o.added as unknown[]) : [];
  for (const r of list) {
    if (!r || typeof r !== "object") continue;
    const a = r as Record<string, unknown>;
    const name = str(a.name, ACCOUNT_NAME_MAX);
    if (!name || names.has(name.toLowerCase())) continue;
    const oldKind = kindOrNull(a.kind);
    const detail = isDetailType(a.detail) ? a.detail : oldKind ? detailOfKind(oldKind) : null;
    if (!detail) continue;
    const kind = kindOfDetail(detail);
    const typeOk = typeof a.type === "string" && allTypes.some((t) => t.id === a.type && classOfType(t) === CLASS_OF_KIND[kind]);
    const type = typeOk ? (a.type as string) : defaultTypeOf(detail, allTypes);
    let code = typeof a.code === "string" && CODE_PATTERN.test(a.code) && !codes.has(a.code) ? a.code : "";
    if (!code) code = nextCodeOf(kind, [...ACCOUNTS, ...added]);
    const openedOn = isDayKey(a.openedOn) ? a.openedOn : LAUNCH;
    const op = a.opening && typeof a.opening === "object" ? (a.opening as Record<string, unknown>) : null;
    const opening = op && typeof op.cents === "number" && Number.isFinite(op.cents) && op.cents > 0 && isDayKey(op.day) ? { cents: Math.round(op.cents), day: op.day } : null;
    names.add(name.toLowerCase());
    codes.add(code);
    added.push({ name, kind, description: str(a.description, ACCOUNT_DESCRIPTION_MAX), code, type, detail, enabled: a.enabled !== false, opening, openedOn, added: true });
  }
  const edits: Record<string, AccountEdit> = {};
  const rawEdits = o?.edits && typeof o.edits === "object" ? (o.edits as Record<string, unknown>) : {};
  for (const own of ACCOUNTS) {
    const e = rawEdits[own.name];
    if (!e || typeof e !== "object") continue;
    const x = e as Record<string, unknown>;
    const edit: AccountEdit = {};
    if (typeof x.code === "string" && x.code !== own.code && CODE_PATTERN.test(x.code) && !codes.has(x.code)) {
      codes.delete(own.code);
      codes.add(x.code);
      edit.code = x.code;
    }
    const t = allTypes.find((t) => t.id === x.type);
    if (t && t.id !== own.type && classOfType(t) === CLASS_OF_KIND[own.kind]) edit.type = t.id;
    if (typeof x.description === "string" && x.description !== own.description) edit.description = str(x.description, ACCOUNT_DESCRIPTION_MAX);
    if (x.enabled === false && !KEEP_ENABLED[own.name]) edit.enabled = false;
    if (Object.keys(edit).length) edits[own.name] = edit;
  }
  return { v: 2, added, edits, types };
}

/** Every Account Type: IDEEZA's, then the added ones. */
export const typesOf = (s: AccountsStore): AccountType[] => [...ACCOUNT_TYPES, ...s.types];

/** The whole chart, by code: IDEEZA's accounts with the admin's changes, and the added ones. */
export function chartOf(s: AccountsStore): Account[] {
  const own = ACCOUNTS.map((a) => ({ ...a, ...(s.edits[a.name] ?? {}) }));
  return [...own, ...s.added].sort((a, b) => a.code.localeCompare(b.code, "en", { numeric: true }));
}

/** One account changed (an own one becomes an edit, an added one is replaced), the rest kept. */
export function withAccount(s: AccountsStore, a: Account, previousName = a.name): AccountsStore {
  if (OWN_NAMES.has(a.name)) {
    const own = ACCOUNTS.find((x) => x.name === a.name) as Account;
    const edit: AccountEdit = {};
    if (a.code !== own.code) edit.code = a.code;
    if (a.type !== own.type) edit.type = a.type;
    if (a.description !== own.description) edit.description = a.description;
    if (!a.enabled && !KEEP_ENABLED[a.name]) edit.enabled = false;
    const edits = { ...s.edits };
    if (Object.keys(edit).length) edits[a.name] = edit;
    else delete edits[a.name];
    return { ...s, edits };
  }
  const i = s.added.findIndex((x) => x.name === previousName);
  const added = i < 0 ? [...s.added, { ...a, added: true as const }] : s.added.map((x, j) => (j === i ? { ...a, added: true as const } : x));
  return { ...s, added };
}

/** The first type whose Detail Type is this one, else the first of its side of the books. */
export function defaultTypeOf(detail: string, types: readonly AccountType[] = ACCOUNT_TYPES): string {
  const exact = types.find((t) => t.detail === detail);
  if (exact) return exact.id;
  const cls = classOfDetail(detail);
  return (types.find((t) => classOfType(t) === cls) ?? types[0]).id;
}

const FIRST_CODE: Record<AccountKind, number> = {
  Bank: 1000,
  "Accounts receivable": 1100,
  "Other current asset": 1200,
  "Fixed asset": 1500,
  "Accounts payable": 2000,
  "Other current liability": 2100,
  "Long-term liability": 2500,
  Equity: 3000,
  Income: 4000,
  "Cost of revenue": 5000,
  Expense: 6000,
  "Other expense": 7000,
};
/** The next free code for a kind: ten after the highest in its block (from its first code to the next
 *  kind's), else the first free number in it. */
export function nextCodeOf(kind: AccountKind, chart: readonly Pick<Account, "code">[]): string {
  const start = FIRST_CODE[kind];
  const end = Math.min(...Object.values(FIRST_CODE).filter((n) => n > start), 8000) - 1;
  const used = new Set(chart.map((a) => a.code));
  const inBlock = chart.map((a) => Number(a.code)).filter((n) => n >= start && n <= end);
  let n = inBlock.length ? Math.max(...inBlock) + 10 : start;
  n -= n % 10;
  while (n <= end && used.has(String(n))) n += 10;
  if (n > end) for (n = start; n <= end && used.has(String(n)); n++);
  return String(n);
}

// ── Chart of Accounts' forms ─────────────────────────────────────────────────

/** The Figma's one error words for a required field. */
export const REQUIRED = "This field is required";

/** Create New Account and Edit Account. */
export type AccountForm = {
  name: string;
  code: string;
  type: string | null;
  detail: string | null;
  description: string;
  openingBalance: string;
  openedOn: DayKey | "";
  enabled: boolean;
};

export function emptyAccountForm(today: DayKey): AccountForm {
  return { name: "", code: "", type: null, detail: null, description: "", openingBalance: "", openedOn: today, enabled: true };
}

export function editFormOf(a: Account): AccountForm {
  return { name: a.name, code: a.code, type: a.type, detail: a.detail, description: a.description, openingBalance: "", openedOn: a.openedOn, enabled: a.enabled };
}

/** A money field's words as cents: "1,250.50", "$300" → 125050, 30000; anything else NaN. */
export function centsOfWords(words: string): number {
  const t = words.replace(/[$,\s]/g, "");
  if (!t) return NaN;
  return /^\d+(\.\d{1,2})?$/.test(t) ? Math.round(Number(t) * 100) : NaN;
}

export type AccountCheck = Partial<Record<keyof AccountForm, string>>;

/** What stops a new account (Create) or a change (Edit, `editing` = the account as it is; `used` = the
 *  names the books or an entry already record under). */
export function accountErrorsOf(
  f: AccountForm,
  ctx: { chart: readonly Account[]; types: readonly AccountType[]; today: DayKey; editing?: Account | null; used?: ReadonlySet<string> },
): AccountCheck {
  const out: AccountCheck = {};
  const editing = ctx.editing ?? null;
  const others = ctx.chart.filter((a) => a.name !== editing?.name);
  const name = f.name.trim();
  if (!name) out.name = REQUIRED;
  else if (name.length > ACCOUNT_NAME_MAX) out.name = `Up to ${ACCOUNT_NAME_MAX} characters.`;
  else if (others.some((a) => a.name.toLowerCase() === name.toLowerCase())) out.name = `There is already an account named “${name}”.`;
  else if (editing && name !== editing.name && !renamable(editing, ctx.used)) out.name = "Its name can't change: entries are recorded under it.";
  const code = f.code.trim();
  if (!code) out.code = editing ? REQUIRED : undefined;
  else if (!CODE_PATTERN.test(code)) out.code = "Use 3 to 8 digits, like 1050.";
  else if (others.some((a) => a.code === code)) out.code = `Code ${code} is used by ${others.find((a) => a.code === code)?.name}.`;
  if (!out.code) delete out.code;
  const type = ctx.types.find((t) => t.id === f.type) ?? null;
  if (!type) out.type = REQUIRED;
  if (!editing) {
    if (!f.detail) out.detail = REQUIRED;
    else if (type && !detailsForType(type).includes(f.detail)) out.detail = `Pick one that fits ${type.name}.`;
    if (!f.description.trim()) out.description = REQUIRED;
    if (f.openingBalance.trim()) {
      const cents = centsOfWords(f.openingBalance);
      if (Number.isNaN(cents) || cents <= 0) out.openingBalance = "Write an amount above zero, like 1,250.00.";
    }
    if (!f.openedOn) out.openedOn = f.openingBalance.trim() ? "Pick the day of the opening balance." : undefined;
    else if (f.openedOn > ctx.today) out.openedOn = "Pick today or an earlier day.";
    if (!out.openedOn) delete out.openedOn;
  } else if (type && classOfType(type) !== CLASS_OF_KIND[editing.kind]) out.type = `Pick a type of ${CLASS_WORD[CLASS_OF_KIND[editing.kind]]} accounts: its entries stay on that side of the books.`;
  if (f.description.length > ACCOUNT_DESCRIPTION_MAX) out.description = `Up to ${ACCOUNT_DESCRIPTION_MAX} characters.`;
  if (editing && !f.enabled && KEEP_ENABLED[editing.name]) out.enabled = KEEP_ENABLED[editing.name];
  return out;
}

/** An added account no entry records under yet can still be renamed. */
export const renamable = (a: Account, used?: ReadonlySet<string>) => !OWN_NAMES.has(a.name) && !used?.has(a.name);

/** The new account a valid Create form makes (an empty Code takes the next free one). */
export function accountOfForm(f: AccountForm, chart: readonly Account[]): Account {
  const detail = f.detail ?? DETAIL_TYPES[0].name;
  const kind = kindOfDetail(detail);
  const cents = centsOfWords(f.openingBalance);
  const openedOn = f.openedOn || LAUNCH;
  return {
    name: f.name.trim(),
    kind,
    description: f.description.trim(),
    code: f.code.trim() || nextCodeOf(kind, chart),
    type: f.type ?? defaultTypeOf(detail),
    detail,
    enabled: f.enabled,
    opening: !Number.isNaN(cents) && cents > 0 ? { cents, day: openedOn } : null,
    openedOn,
    added: true,
  };
}

/** An account changed by a valid Edit form. */
export function editedAccountOf(a: Account, f: AccountForm): Account {
  return { ...a, name: f.name.trim(), code: f.code.trim(), type: f.type ?? a.type, description: f.description.trim(), enabled: KEEP_ENABLED[a.name] ? true : f.enabled };
}

/** The Journal's Add new account (JE-11): a name, its kind and a description; the rest worked out. */
export function accountOfKind(name: string, kind: AccountKind, description: string, chart: readonly Account[], types: readonly AccountType[], today: DayKey): Account {
  const detail = detailOfKind(kind);
  return { name: name.trim(), kind, description: description.trim(), code: nextCodeOf(kind, chart), type: defaultTypeOf(detail, types), detail, enabled: true, opening: null, openedOn: today, added: true };
}

/** The Journal's Add new account form (JE-11). */
export type KindForm = { name: string; kind: AccountKind | null; description: string };
export const EMPTY_KIND_FORM: KindForm = { name: "", kind: null, description: "" };

export function kindFormErrorsOf(f: KindForm, chart: readonly Account[]): Partial<Record<keyof KindForm, string>> {
  const out: Partial<Record<keyof KindForm, string>> = {};
  const name = f.name.trim();
  if (!name) out.name = "Give the account a name.";
  else if (name.length > ACCOUNT_NAME_MAX) out.name = `Up to ${ACCOUNT_NAME_MAX} characters.`;
  else if (chart.some((a) => a.name.toLowerCase() === name.toLowerCase())) out.name = `There is already an account named “${name}”.`;
  if (!f.kind) out.kind = "Pick what kind of account it is.";
  if (f.description.length > ACCOUNT_DESCRIPTION_MAX) out.description = `Up to ${ACCOUNT_DESCRIPTION_MAX} characters.`;
  return out;
}

/** Add New Account Type, and its edit (`editing` = the type as it is, `inUse` = an account takes it). */
export type TypeForm = { name: string; detail: string | null; description: string };
export const EMPTY_TYPE_FORM: TypeForm = { name: "", detail: null, description: "" };

export function typeErrorsOf(f: TypeForm, types: readonly AccountType[], editing?: AccountType | null, inUse = false): Partial<Record<keyof TypeForm, string>> {
  const out: Partial<Record<keyof TypeForm, string>> = {};
  const name = f.name.trim();
  if (!name) out.name = REQUIRED;
  else if (name.length > TYPE_NAME_MAX) out.name = `Up to ${TYPE_NAME_MAX} characters.`;
  else if (types.some((t) => t.id !== editing?.id && t.name.toLowerCase() === name.toLowerCase())) out.name = `There is already a type named “${name}”.`;
  if (!f.detail) out.detail = REQUIRED;
  else if (editing && inUse && classOfDetail(f.detail) !== classOfType(editing)) out.detail = "Accounts take this type: pick a Detail Type on the same side of the books.";
  if (f.description.length > ACCOUNT_DESCRIPTION_MAX) out.description = `Up to ${ACCOUNT_DESCRIPTION_MAX} characters.`;
  return out;
}

/** A type a valid form makes (or changes, keeping its id). */
export function typeOfForm(f: TypeForm, id: string): AccountType {
  return { id, name: f.name.trim(), detail: f.detail ?? DETAIL_TYPES[0].name, description: f.description.trim(), added: true };
}

/** A new type's id from its name, not taken by another. */
export function typeIdOf(name: string, types: readonly AccountType[]): string {
  const base =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "type";
  let id = base;
  for (let n = 2; types.some((t) => t.id === id); n++) id = `${base}-${n}`;
  return id;
}

// ── Chart of Accounts' list ──────────────────────────────────────────────────

export type ChartStatus = "enabled" | "disabled";
export const CHART_STATUSES: readonly ChartStatus[] = ["enabled", "disabled"];
/** The Figma's Status badge words. */
export const CHART_STATUS_WORD: Record<ChartStatus, string> = { enabled: "Enabled", disabled: "Disabled" };
export const statusOfAccount = (a: Pick<Account, "enabled">): ChartStatus => (a.enabled ? "enabled" : "disabled");

/** The list's search and filters: search (name, code, Detail Type), Account Type, Status, and a range of
 *  Opening Dates. */
export type ChartFilters = { q: string; type: string | "all"; status: ChartStatus | "all"; range: { from: DayKey; to: DayKey } | null };
export const NO_CHART_FILTERS: ChartFilters = { q: "", type: "all", status: "all", range: null };
export const chartFiltered = (f: ChartFilters) => f.q.trim() !== "" || f.type !== "all" || f.status !== "all" || f.range !== null;

/** The accounts a search and the filters keep, in the chart's order (by code). */
export function filterChart(chart: readonly Account[], f: ChartFilters): Account[] {
  const q = f.q.trim().toLowerCase();
  return chart.filter(
    (a) =>
      (!q || a.name.toLowerCase().includes(q) || a.code.includes(q) || a.detail.toLowerCase().includes(q)) &&
      (f.type === "all" || a.type === f.type) &&
      (f.status === "all" || statusOfAccount(a) === f.status) &&
      (!f.range || (a.openedOn >= f.range.from && a.openedOn <= f.range.to)),
  );
}

/** An Account Type's name (an id no longer on the list reads as itself). */
export const typeNameOf = (id: string, types: readonly AccountType[]) => types.find((t) => t.id === id)?.name ?? id;
/** An account takes this type (an in-use type keeps its side of the books when edited). */
export const typeInUse = (id: string, chart: readonly Pick<Account, "type">[]) => chart.some((a) => a.type === id);
/** The types an account can move to: those on its side of the books. */
export const typesForAccount = (a: Pick<Account, "kind">, types: readonly AccountType[]) => types.filter((t) => classOfType(t) === CLASS_OF_KIND[a.kind]);

/** Why an account's name can't change, or null when it can. */
export function lockedNameWhy(a: Account, used?: ReadonlySet<string>): string | null {
  if (renamable(a, used)) return null;
  return OWN_NAMES.has(a.name) ? "One of IDEEZA's own accounts: the books and the entry forms use this name." : "Entries are recorded under this name, so it stays.";
}

/** The Code a Create form suggests for a Detail Type (null with none picked). */
export const suggestedCodeOf = (detail: string | null, chart: readonly Pick<Account, "code">[]) => (detail ? nextCodeOf(kindOfDetail(detail), chart) : null);

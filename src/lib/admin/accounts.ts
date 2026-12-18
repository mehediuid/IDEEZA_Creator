// IDEEZA's chart of accounts, as Finance › Journal's entry forms pick from it (Figma Super Admin V2 ›
// Add New Journal Entry › Account dropdown, JE-08, and Add New Chart of accounts, JE-11). Finance ›
// Chart of Accounts will list and edit the same accounts.
//
// Prototype only. The accounts the books already use (lib/admin/finance-data.ts: the bank, the four
// revenue accounts, the nine costs), the ones the Figma's dropdown names (Accumulated Amortization,
// Allowance for Bad Debt, Accrued Liabilities…), and what a hand-made entry needs (Owner's loan,
// Office Equipment, VAT receivable…). An account the admin adds from a form is kept in this browser
// under ideeza:admin:accounts.
//
// Relative imports only (node:test loads this).

import { CASH, EXPENSES } from "./finance-data";

/** The Figma's "Detail Type": what kind of account it is. */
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

export type Account = { name: string; kind: AccountKind; description: string; added?: true };

export const ACCOUNTS_PAYABLE = "Accounts Payable (A/P)";
export const ACCOUNTS_RECEIVABLE = "Accounts Receivable (A/R)";
/** Where a Receive entry's cash back goes unless the admin picks another (the Figma's default). */
export const CASHBACK_ACCOUNT = "Discounts / refunds given";
/** Where an Expense entry's VAT goes: IDEEZA claims it back. */
export const VAT_ACCOUNT = "VAT receivable";

const COSTS: Account[] = EXPENSES.map(([name]) => ({
  name,
  kind: name === "AI services" ? "Cost of revenue" : "Expense",
  description: name === "AI services" ? "The AI models every build runs on." : "A running cost.",
}));

export const ACCOUNTS: readonly Account[] = [
  { name: CASH, kind: "Bank", description: "IDEEZA's bank account. Every payment goes through it." },
  { name: ACCOUNTS_RECEIVABLE, kind: "Accounts receivable", description: "Money owed to IDEEZA." },
  { name: "Allowance for Bad Debt", kind: "Accounts receivable", description: "What IDEEZA expects not to be paid." },
  { name: "Prepaid expenses", kind: "Other current asset", description: "Costs paid before the months they cover." },
  { name: VAT_ACCOUNT, kind: "Other current asset", description: "VAT paid on costs, claimed back." },
  { name: "Office Equipment", kind: "Fixed asset", description: "Computers and furniture." },
  { name: "Accumulated Depreciation on PPE", kind: "Fixed asset", description: "How much of the equipment's cost has been used up." },
  { name: "Accumulated Amortization", kind: "Fixed asset", description: "How much of software and licences has been used up." },
  { name: ACCOUNTS_PAYABLE, kind: "Accounts payable", description: "Bills IDEEZA owes its suppliers." },
  { name: "Accrued Liabilities", kind: "Other current liability", description: "Costs owed that haven't been billed yet." },
  { name: "Owner's loan", kind: "Long-term liability", description: "Money a founder put in or paid for IDEEZA." },
  { name: "Owner's equity", kind: "Equity", description: "What the founders and investors own." },
  { name: "Accumulated Adjustments", kind: "Equity", description: "Corrections to past years' figures." },
  { name: "Subscription revenue", kind: "Income", description: "Plan payments." },
  { name: "AI credit revenue", kind: "Income", description: "AI credit packs." },
  { name: "Marketplace fee revenue", kind: "Income", description: "The 2.5% fee on Marketplace sales." },
  { name: "Freelance fee revenue", kind: "Income", description: "The 10% fee on freelance work." },
  { name: CASHBACK_ACCOUNT, kind: "Income", description: "Money handed back to a payer." },
  { name: "Other income", kind: "Income", description: "Money in that isn't from IDEEZA's own sales." },
  ...COSTS,
  { name: "Withdrawal fees", kind: "Cost of revenue", description: "What the payout providers charge for each withdrawal." },
  { name: "Depreciation", kind: "Expense", description: "The part of the equipment's cost used up this month." },
  { name: "Other expense", kind: "Other expense", description: "A cost that fits no other account." },
];

/** Accounts money is paid from or into (the Receive entry's Account, the Expense entry's Payment
 *  Account): the bank kind. */
export const isBank = (a: Account) => a.kind === "Bank";

// ── Accounts added from a form ───────────────────────────────────────────────

export const ACCOUNTS_KEY = "ideeza:admin:accounts";
export const ACCOUNT_NAME_MAX = 60;
export const ACCOUNT_DESCRIPTION_MAX = 300;

/** Added accounts as saved; anything else in the record is dropped. */
export function addedAccountsOf(raw: unknown): Account[] {
  if (!Array.isArray(raw)) return [];
  const names = new Set(ACCOUNTS.map((a) => a.name.toLowerCase()));
  const out: Account[] = [];
  for (const r of raw) {
    if (!r || typeof r !== "object") continue;
    const { name, kind, description } = r as Record<string, unknown>;
    if (typeof name !== "string" || !name.trim() || !(ACCOUNT_KINDS as readonly string[]).includes(kind as string)) continue;
    if (names.has(name.trim().toLowerCase())) continue;
    names.add(name.trim().toLowerCase());
    out.push({ name: name.trim().slice(0, ACCOUNT_NAME_MAX), kind: kind as AccountKind, description: typeof description === "string" ? description.slice(0, ACCOUNT_DESCRIPTION_MAX) : "", added: true });
  }
  return out;
}

/** The whole chart: IDEEZA's accounts, then the added ones. */
export const chartOf = (added: readonly Account[]): Account[] => [...ACCOUNTS, ...added];

export type AccountForm = { name: string; kind: AccountKind | null; description: string };
export const EMPTY_ACCOUNT_FORM: AccountForm = { name: "", kind: null, description: "" };

/** What stops a new account, field by field. */
export function accountErrorsOf(f: AccountForm, chart: readonly Account[]): Partial<Record<keyof AccountForm, string>> {
  const out: Partial<Record<keyof AccountForm, string>> = {};
  const name = f.name.trim();
  if (!name) out.name = "Give the account a name.";
  else if (name.length > ACCOUNT_NAME_MAX) out.name = `Up to ${ACCOUNT_NAME_MAX} characters.`;
  else if (chart.some((a) => a.name.toLowerCase() === name.toLowerCase())) out.name = `There is already an account named “${name}”.`;
  if (!f.kind) out.kind = "Pick what kind of account it is.";
  if (f.description.length > ACCOUNT_DESCRIPTION_MAX) out.description = `Up to ${ACCOUNT_DESCRIPTION_MAX} characters.`;
  return out;
}

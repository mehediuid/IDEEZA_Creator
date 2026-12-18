// Who IDEEZA's money comes from and goes to, as Finance › Journal's entry forms pick them (Figma Super
// Admin V2 › Add New Journal Entry › Counterparty dropdown, JE-09/JE-10, Receive Entry › Received
// From, RE-04, Expense Entry › Payee, EX-06) and add one (the Figma's Add New Payer, JE-10). Finance ›
// Payers & Payees will list the same people.
//
// Prototype only. The names the books already use (Subscribers and credit buyers, Payout providers…),
// IDEEZA's suppliers by what they do (no real company is named), the creators on User Management (they
// pay for plans) and the service providers (IDEEZA pays them out). One the admin adds is kept in this
// browser under ideeza:admin:payers.
//
// Relative imports only (node:test loads this).

import type { DayKey } from "../blog/date-range";
import { isDayKey } from "../blog/date-range";
import { COUNTRY_CODES } from "../account/countries";
import { EMPTY_STORE, usersOf } from "./user-management";
import { EMPTY_PROVIDERS, providersOf } from "./service-providers";

export type PayerKind = "payer" | "payee";
export type Payer = { id: string; name: string; kind: PayerKind; about: string; added?: AddedPayer };

/** The books' own names (lib/admin/finance-data.ts bookedOn) and the suppliers a hand-made entry names. */
const BOOKS: readonly [string, PayerKind, string][] = [
  ["Subscribers and credit buyers", "payer", "Everyone who pays for a plan or AI credits, by card."],
  ["Sellers and clients", "payer", "Marketplace sellers and freelance clients: IDEEZA keeps its fee from their escrow."],
  ["Payout providers", "payee", "The services that send creators' withdrawals."],
  ["AI model providers", "payee", "The AI models every build runs on, billed weekly."],
  ["Suppliers", "payee", "Rent, utilities, office, legal and repairs, billed monthly."],
  ["IDEEZA staff", "payee", "Salaries."],
  ["Office landlord", "payee", "IDEEZA's office."],
  ["Internet provider", "payee", "The office's internet."],
  ["Computer store", "payee", "Laptops and screens."],
  ["Cloud hosting provider", "payee", "The servers IDEEZA runs on."],
  ["Accounting firm", "payee", "Year-end accounts and tax."],
  ["Law firm", "payee", "Contracts and trademarks."],
  ["Founder", "payee", "A founder who paid a cost for IDEEZA, booked as the owner's loan."],
];

let cache: { today: DayKey; rows: Payer[] } | null = null;

/** Everyone a form can pick, A to Z: the books' names, the creators and the service providers. */
function samplesOf(today: DayKey): Payer[] {
  if (cache?.today === today) return cache.rows;
  const books = BOOKS.map(([name, kind, about], i) => ({ id: `b${i}`, name, kind, about }));
  const users = usersOf(EMPTY_STORE, today)
    .filter((u) => u.status !== "invited" && u.status !== "removed")
    .map((u) => ({ id: `u-${u.id}`, name: u.name, kind: "payer" as const, about: `Creator · ${u.plan} plan` }));
  const providers = providersOf(EMPTY_PROVIDERS, today)
    .filter((p) => p.joined && p.status !== "closed")
    .map((p) => ({ id: `p-${p.id}`, name: p.name, kind: "payee" as const, about: p.kind === "freelancer" ? "Freelancer" : "Manufacturer" }));
  const seen = new Set<string>();
  const rows = [...books, ...users, ...providers].filter((p) => {
    const k = p.name.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  cache = { today, rows };
  return rows;
}

/** Every payer and payee, the added ones with them, A to Z. */
export function payersOf(added: readonly AddedPayer[], today: DayKey): Payer[] {
  const rows: Payer[] = [...samplesOf(today), ...added.map((a) => ({ id: a.id, name: a.name, kind: a.kind, about: a.company || (a.kind === "payer" ? "Payer" : "Payee"), added: a }))];
  return rows.sort((a, b) => a.name.localeCompare(b.name));
}

// ── Add New Payer (Figma JE-10) ──────────────────────────────────────────────

export const PAYERS_KEY = "ideeza:admin:payers";

export type AddedPayer = {
  id: string;
  kind: PayerKind;
  name: string;
  /** Dollars they owed (a payer) or were owed (a payee) when added. */
  openingBalance: number;
  openingDate: DayKey | null;
  email: string;
  telephone: string;
  mobile: string;
  website: string;
  company: string;
  others: string;
  country: string | null;
  state: string;
  city: string;
  postalCode: string;
  street: string;
  notes: string;
  /** The Figma's one Attachment. */
  files: PayerFile[];
  addedAt: number;
};

export type PayerFile = { name: string; size: number; type: string; url?: string };

export type PayerForm = Omit<AddedPayer, "id" | "openingBalance" | "addedAt"> & { openingBalance: string };

export const emptyPayerForm = (kind: PayerKind): PayerForm => ({
  kind,
  name: "",
  openingBalance: "",
  openingDate: null,
  email: "",
  telephone: "",
  mobile: "",
  website: "",
  company: "",
  others: "",
  country: null,
  state: "",
  city: "",
  postalCode: "",
  street: "",
  notes: "",
  files: [],
});

export const PAYER_NAME_MAX = 80;
export const PAYER_NOTES_MAX = 500;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^[+\d][\d\s().-]{5,}$/;
const URL_LIKE = /^(https?:\/\/)?[^\s.]+\.[^\s]{2,}$/i;

/** A money field's words as dollars: "1,250.50", "$300" → 1250.5, 300; anything else NaN. */
export function dollarsOf(words: string): number {
  const t = words.replace(/[$,\s]/g, "");
  if (!t) return NaN;
  return /^\d+(\.\d{1,2})?$/.test(t) ? Number(t) : NaN;
}

/** What stops a new payer or payee, field by field. */
export function payerErrorsOf(f: PayerForm, all: readonly Payer[]): Partial<Record<keyof PayerForm, string>> {
  const out: Partial<Record<keyof PayerForm, string>> = {};
  const name = f.name.trim();
  if (!name) out.name = `Give the ${f.kind} a name.`;
  else if (name.length > PAYER_NAME_MAX) out.name = `Up to ${PAYER_NAME_MAX} characters.`;
  else if (all.some((p) => p.name.toLowerCase() === name.toLowerCase())) out.name = `“${name}” is already on the list.`;
  if (f.openingBalance.trim() && Number.isNaN(dollarsOf(f.openingBalance))) out.openingBalance = "Write an amount, like 1,250.00.";
  if (f.openingBalance.trim() && !Number.isNaN(dollarsOf(f.openingBalance)) && !f.openingDate) out.openingDate = "Pick the day of the opening balance.";
  if (f.email.trim() && !EMAIL.test(f.email.trim())) out.email = "Write an email address, like name@company.com.";
  if (f.telephone.trim() && !PHONE.test(f.telephone.trim())) out.telephone = "Write a phone number, with its country code.";
  if (f.mobile.trim() && !PHONE.test(f.mobile.trim())) out.mobile = "Write a phone number, with its country code.";
  if (f.website.trim() && !URL_LIKE.test(f.website.trim())) out.website = "Write a web address, like company.com.";
  if (f.notes.length > PAYER_NOTES_MAX) out.notes = `Up to ${PAYER_NOTES_MAX} characters.`;
  return out;
}

/** The form as a payer or payee to keep. */
export function payerOf(f: PayerForm, id: string, at: number): AddedPayer {
  const balance = dollarsOf(f.openingBalance);
  return {
    ...f,
    id,
    name: f.name.trim(),
    openingBalance: Number.isNaN(balance) ? 0 : balance,
    openingDate: Number.isNaN(balance) ? null : f.openingDate,
    email: f.email.trim(),
    telephone: f.telephone.trim(),
    mobile: f.mobile.trim(),
    website: f.website.trim(),
    company: f.company.trim(),
    others: f.others.trim(),
    state: f.state.trim(),
    city: f.city.trim(),
    postalCode: f.postalCode.trim(),
    street: f.street.trim(),
    notes: f.notes.trim(),
    addedAt: at,
  };
}

const str = (v: unknown, max = 200) => (typeof v === "string" ? v.slice(0, max) : "");

/** Added payers as saved; anything else in the record is dropped. */
export function addedPayersOf(raw: unknown): AddedPayer[] {
  if (!Array.isArray(raw)) return [];
  const out: AddedPayer[] = [];
  for (const r of raw) {
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    if (typeof o.id !== "string" || typeof o.name !== "string" || !o.name.trim()) continue;
    out.push({
      id: o.id,
      kind: o.kind === "payee" ? "payee" : "payer",
      name: o.name.trim().slice(0, PAYER_NAME_MAX),
      openingBalance: typeof o.openingBalance === "number" && Number.isFinite(o.openingBalance) ? o.openingBalance : 0,
      openingDate: isDayKey(o.openingDate) ? o.openingDate : null,
      email: str(o.email),
      telephone: str(o.telephone, 40),
      mobile: str(o.mobile, 40),
      website: str(o.website),
      company: str(o.company),
      others: str(o.others),
      country: typeof o.country === "string" && COUNTRY_CODES.includes(o.country) ? o.country : null,
      state: str(o.state, 80),
      city: str(o.city, 80),
      postalCode: str(o.postalCode, 20),
      street: str(o.street),
      notes: str(o.notes, PAYER_NOTES_MAX),
      files: Array.isArray(o.files)
        ? o.files
            .filter((f): f is Record<string, unknown> => !!f && typeof f === "object" && typeof (f as { name?: unknown }).name === "string")
            .slice(0, 1)
            .map((f) => ({ name: String(f.name), size: typeof f.size === "number" ? f.size : 0, type: typeof f.type === "string" ? f.type : "", ...(typeof f.url === "string" ? { url: f.url } : null) }))
        : [],
      addedAt: typeof o.addedAt === "number" ? o.addedAt : 0,
    });
  }
  return out;
}

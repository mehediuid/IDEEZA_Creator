// Who IDEEZA's money comes from and goes to: Finance › Payers & Payees (Figma Super Admin V2 › "Payers &
// Payees — Redesign (Spec v1)", 16219:38249) lists them, and Finance › Journal's entry forms pick them
// (Add New Journal Entry › Counterparty, JE-09/JE-10; Receive Entry › Received From, RE-04; Expense
// Entry › Payee, EX-06) and add one.
//
// A counterparty (the Figma's §12 model) is a payer, a payee or both; Active or Inactive. An inactive
// one isn't offered to a new entry (an entry that already names it keeps it), and stays in the books.
//
// Prototype only. The names the books already use (Subscribers and buyers, Payout providers…),
// IDEEZA's suppliers by what they do (no real company is named), the creators on User Management (they
// pay for plans; their email and place come from there) and the service providers (IDEEZA pays them
// out; Service Providers' email and place). A creator User Management marks inactive and a provider it
// suspended start Inactive here. What the admin adds, edits and switches on or off is kept in this
// browser under ideeza:admin:payers as { v: 2, added, status } (the first version kept a plain list of
// the added ones: it is read as `added`).
//
// A counterparty's transactions (the Figma's Payer Transaction / Payee Transaction) are read from the
// books: the entries that name them, one row an entry (`partyTransactionsOf`).
//
// Relative imports only (node:test loads this). Only types from ./ledger and ./journal (they import
// this file).

import type { DayKey, DayRange } from "../blog/date-range";
import { isDayKey } from "../blog/date-range";
import { COUNTRY_CODES, countryNameOf } from "../account/countries";
import { ACCOUNTS_RECEIVABLE } from "./accounts";
import { EMPTY_STORE, usersOf, type AdminUsersStore } from "./user-management";
import { EMPTY_PROVIDERS, providersOf, type AdminProvidersStore } from "./service-providers";
import { csvOf, pdfOf, xlsxOf, type Cell, type PdfColumn, type PdfRow } from "./table-export";
import type { Posting } from "./ledger";
import type { Entry, JournalType } from "./journal";

export type PayerKind = "payer" | "payee";
export type PayerRoles = { payer: boolean; payee: boolean };
export type PayerStatus = "active" | "inactive";
export const PAYER_STATUSES: readonly PayerStatus[] = ["active", "inactive"];
export const PAYER_STATUS_WORD: Record<PayerStatus, string> = { active: "Active", inactive: "Inactive" };
/** Where a counterparty comes from: the books' own names, User Management, Service Providers, or added here. */
export type PayerSource = "books" | "creator" | "provider" | "added";

export type Payer = {
  id: string;
  name: string;
  /** Its first role: payer when it is one (the Journal's word for it). */
  kind: PayerKind;
  roles: PayerRoles;
  about: string;
  status: PayerStatus;
  /** "" when there is none (the books' collective names have no contact). */
  email: string;
  address: string;
  phone: string;
  source: PayerSource;
  added?: AddedPayer;
};

/** "Payer", "Payee", "Payer and payee". */
export const rolesWords = (r: PayerRoles) => (r.payer && r.payee ? "Payer and payee" : r.payer ? "Payer" : "Payee");
/** The first role: payer when it is one. */
export const kindOfRoles = (r: PayerRoles): PayerKind => (r.payer || !r.payee ? "payer" : "payee");
const onlyRole = (k: PayerKind): PayerRoles => ({ payer: k === "payer", payee: k === "payee" });

/** The books' own names (lib/admin/finance-data.ts bookedOn) and the suppliers a hand-made entry names. */
const BOOKS: readonly [string, PayerKind, string][] = [
  ["Subscribers and buyers", "payer", "Everyone who pays for a plan, AI credits or premium parts."],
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
  ["Investors", "payer", "Everyone who paid for shares in IDEEZA."],
  ["Token buyers", "payer", "Everyone who paid for $IDZ or a campaign's NFTs."],
];

/** The accounts a payer can be, as User Management and Service Providers have them now (the samples
 *  without them): a removed or closed one drops out, a deactivated or suspended one starts inactive. */
export type PayerPeople = { users?: AdminUsersStore; providers?: AdminProvidersStore };
let cache: { today: DayKey; users: AdminUsersStore; providers: AdminProvidersStore; rows: Payer[] } | null = null;

/** The samples as they start: the books' names, the creators and the service providers (a name once). */
function samplesOf(today: DayKey, { users: userStore = EMPTY_STORE, providers: providerStore = EMPTY_PROVIDERS }: PayerPeople = {}): Payer[] {
  if (cache?.today === today && cache.users === userStore && cache.providers === providerStore) return cache.rows;
  const books: Payer[] = BOOKS.map(([name, kind, about], i) => ({
    id: `b${i}`,
    name,
    kind,
    roles: onlyRole(kind),
    about,
    status: "active",
    email: "",
    address: "",
    phone: "",
    source: "books",
  }));
  const users: Payer[] = usersOf(userStore, today)
    .filter((u) => u.status !== "invited" && u.status !== "removed")
    .map((u) => ({
      id: `u-${u.id}`,
      name: u.name,
      kind: "payer",
      roles: onlyRole("payer"),
      about: `Creator · ${u.plan} plan`,
      status: u.status === "inactive" ? "inactive" : "active",
      email: u.email,
      address: u.location,
      phone: "",
      source: "creator",
    }));
  const providers: Payer[] = providersOf(providerStore, today)
    .filter((p) => p.joined && !p.applied && p.status !== "closed")
    .map((p) => ({
      id: `p-${p.id}`,
      name: p.name,
      kind: "payee",
      roles: onlyRole("payee"),
      about: p.kind === "freelancer" ? "Freelancer" : "Manufacturer",
      status: p.status === "suspended" ? "inactive" : "active",
      email: p.email,
      address: p.location,
      phone: "",
      source: "provider",
    }));
  const seen = new Set<string>();
  const rows = [...books, ...users, ...providers].filter((p) => {
    const k = p.name.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  cache = { today, users: userStore, providers: providerStore, rows };
  return rows;
}

/** An added one's address in one line: street, city, state, postal code, country. */
export function addressOf(a: Pick<AddedPayer, "street" | "city" | "state" | "postalCode" | "country">): string {
  return [a.street, a.city, a.state, a.postalCode, a.country ? countryNameOf(a.country) : ""].filter(Boolean).join(", ");
}

const fromAdded = (a: AddedPayer): Payer => ({
  id: a.id,
  name: a.name,
  kind: kindOfRoles(a.roles),
  roles: a.roles,
  about: a.company || rolesWords(a.roles),
  status: "active",
  email: a.email,
  address: addressOf(a),
  phone: a.telephone || a.mobile,
  source: "added",
  added: a,
});

const isList = (s: PayersStore | readonly AddedPayer[]): s is readonly AddedPayer[] => Array.isArray(s);

/** Every payer and payee, the added ones with them, A to Z, as the admin set them active or inactive.
 *  Takes the store, or (the first version, and the Journal's tests) just the added ones. */
export function payersOf(store: PayersStore | readonly AddedPayer[], today: DayKey, people: PayerPeople = {}): Payer[] {
  const added = isList(store) ? store : store.added;
  const status = isList(store) ? {} : store.status;
  const rows = [...samplesOf(today, people), ...added.map(fromAdded)].map((p) => {
    const st = status[p.id];
    return st && st !== p.status ? { ...p, status: st } : p;
  });
  return rows.sort((a, b) => a.name.localeCompare(b.name));
}

/** What a new entry can pick: the active ones. */
export const activePayersOf = (payers: readonly Payer[]) => payers.filter((p) => p.status === "active");

/** The status a counterparty starts with, before the admin changes it. */
export function defaultStatusOf(id: string, today: DayKey, people: PayerPeople = {}): PayerStatus {
  return samplesOf(today, people).find((p) => p.id === id)?.status ?? "active";
}

// ── The record ───────────────────────────────────────────────────────────────

export const PAYERS_KEY = "ideeza:admin:payers";

export type AddedPayer = {
  id: string;
  /** Its first role (a record written before roles had only this). */
  kind: PayerKind;
  roles: PayerRoles;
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
  /** The last time it was edited. */
  editedAt?: number;
};

/** What this browser keeps: the added ones, and the status the admin set on any one (sample or added). */
export type PayersStore = { v: 2; added: AddedPayer[]; status: Record<string, PayerStatus> };
export const EMPTY_PAYERS: PayersStore = { v: 2, added: [], status: {} };

/** The record as saved: the first version's plain list is its `added`; anything else is dropped. */
export function payersStoreOf(raw: unknown): PayersStore {
  if (Array.isArray(raw)) return { v: 2, added: addedPayersOf(raw), status: {} };
  if (!raw || typeof raw !== "object") return { v: 2, added: [], status: {} };
  const o = raw as Record<string, unknown>;
  const status: Record<string, PayerStatus> = {};
  if (o.status && typeof o.status === "object" && !Array.isArray(o.status))
    for (const [id, v] of Object.entries(o.status as Record<string, unknown>)) if (v === "active" || v === "inactive") status[id] = v;
  return { v: 2, added: addedPayersOf(o.added), status };
}

/** The record with an added counterparty put in, or changed (same id). */
export function withPayer(s: PayersStore, p: AddedPayer): PayersStore {
  const i = s.added.findIndex((a) => a.id === p.id);
  return { ...s, added: i < 0 ? [...s.added, p] : s.added.map((a, j) => (j === i ? p : a)) };
}

/** The record with one counterparty made active or inactive (one back at its start drops its mark). */
export function withStatus(s: PayersStore, id: string, status: PayerStatus, today: DayKey, people: PayerPeople = {}): PayersStore {
  const next = { ...s.status };
  const start = s.added.some((a) => a.id === id) ? "active" : defaultStatusOf(id, today, people);
  if (status === start) delete next[id];
  else next[id] = status;
  return { ...s, status: next };
}

/** The added payers' and payees' opening balances, for the books (lib/admin/ledger.ts PartyOpening):
 *  a payer owes it, a payee is owed it; one that is both takes it as a payer (Accounts Receivable).
 *  An inactive one's opening stays in the books. Takes the store or the added list. */
export function partyOpeningsOf(store: PayersStore | readonly AddedPayer[], today: DayKey): PartyOpeningOf[] {
  const added = isList(store) ? store : store.added;
  const rows = added
    .filter((a) => a.openingBalance > 0)
    .map((a) => ({ name: a.name, kind: a.roles ? kindOfRoles(a.roles) : a.kind, cents: Math.round(a.openingBalance * 100), day: a.openingDate ?? dayOf(a.addedAt, today) }));
  // The same openings give the same list (a status change, an edit of someone's email), so the books'
  // postings, cached by it, aren't worked out again.
  const sig = JSON.stringify(rows);
  if (lastOpenings?.sig === sig) return lastOpenings.rows;
  lastOpenings = { sig, rows };
  return rows;
}
type PartyOpeningOf = { name: string; kind: PayerKind; cents: number; day: DayKey };
let lastOpenings: { sig: string; rows: PartyOpeningOf[] } | null = null;
const dayOf = (at: number, today: DayKey): DayKey => {
  const d = new Date(at);
  if (!Number.isFinite(d.getTime())) return today;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export type PayerFile = { name: string; size: number; type: string; url?: string };

// ── Add / Edit Counterparty (Figma 16220:39473, 16244:60755; the Journal's Add New Payer, JE-10) ─────

export type PayerForm = Omit<AddedPayer, "id" | "openingBalance" | "addedAt" | "editedAt"> & { openingBalance: string };

export const emptyPayerForm = (kind: PayerKind): PayerForm => ({
  kind,
  roles: onlyRole(kind),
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

/** An added one's form, to edit it (Edit Counterparty, filled). */
export function payerFormOf(a: AddedPayer): PayerForm {
  return {
    kind: a.kind,
    roles: { ...a.roles },
    name: a.name,
    openingBalance: a.openingBalance > 0 ? a.openingBalance.toFixed(2) : "",
    openingDate: a.openingDate,
    email: a.email,
    telephone: a.telephone,
    mobile: a.mobile,
    website: a.website,
    company: a.company,
    others: a.others,
    country: a.country,
    state: a.state,
    city: a.city,
    postalCode: a.postalCode,
    street: a.street,
    notes: a.notes,
    files: [...a.files],
  };
}

export const PAYER_NAME_MAX = 80;
export const PAYER_NOTES_MAX = 500;
/** The Figma's one error (16250:64686). */
export const NAME_REQUIRED = "Name is required";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^[+\d][\d\s().-]{5,}$/;
const URL_LIKE = /^(https?:\/\/)?[^\s.]+\.[^\s]{2,}$/i;

/** A money field's words as dollars: "1,250.50", "$300" → 1250.5, 300; anything else NaN. */
export function dollarsOf(words: string): number {
  const t = words.replace(/[$,\s]/g, "");
  if (!t) return NaN;
  return /^\d+(\.\d{1,2})?$/.test(t) ? Number(t) : NaN;
}

/** What stops a new or edited payer or payee, field by field. `self`: the one being edited (its own
 *  name isn't a repeat). */
export function payerErrorsOf(f: PayerForm, all: readonly Pick<Payer, "id" | "name">[], self?: string | null): Partial<Record<keyof PayerForm, string>> {
  const out: Partial<Record<keyof PayerForm, string>> = {};
  const name = f.name.trim();
  if (!name) out.name = NAME_REQUIRED;
  else if (name.length > PAYER_NAME_MAX) out.name = `Up to ${PAYER_NAME_MAX} characters.`;
  else if (all.some((p) => p.id !== self && p.name.toLowerCase() === name.toLowerCase())) out.name = `“${name}” is already on the list.`;
  if (!f.roles.payer && !f.roles.payee) out.roles = "Tick Payer, Payee or both.";
  if (f.openingBalance.trim() && Number.isNaN(dollarsOf(f.openingBalance))) out.openingBalance = "Write an amount, like 1,250.00.";
  if (f.openingBalance.trim() && !Number.isNaN(dollarsOf(f.openingBalance)) && !f.openingDate) out.openingDate = "Pick the day of the opening balance.";
  if (f.email.trim() && !EMAIL.test(f.email.trim())) out.email = "Write an email address, like name@company.com.";
  if (f.telephone.trim() && !PHONE.test(f.telephone.trim())) out.telephone = "Write a phone number, with its country code.";
  if (f.mobile.trim() && !PHONE.test(f.mobile.trim())) out.mobile = "Write a phone number, with its country code.";
  if (f.website.trim() && !URL_LIKE.test(f.website.trim())) out.website = "Write a web address, like company.com.";
  if (f.notes.length > PAYER_NOTES_MAX) out.notes = `Up to ${PAYER_NOTES_MAX} characters.`;
  return out;
}

/** The form as a payer or payee to keep (`edited`: the one it changes, whose id and day added stay). */
export function payerOf(f: PayerForm, id: string, at: number, edited?: AddedPayer | null): AddedPayer {
  const balance = dollarsOf(f.openingBalance);
  const roles: PayerRoles = f.roles.payer || f.roles.payee ? { payer: f.roles.payer, payee: f.roles.payee } : onlyRole(f.kind);
  return {
    ...f,
    id: edited?.id ?? id,
    kind: kindOfRoles(roles),
    roles,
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
    addedAt: edited?.addedAt ?? at,
    ...(edited ? { editedAt: at } : null),
  };
}

const str = (v: unknown, max = 200) => (typeof v === "string" ? v.slice(0, max) : "");

/** Added payers as saved (the first version's list, or a store's `added`); anything else is dropped. A
 *  record written before roles has its one kind as its role. */
export function addedPayersOf(raw: unknown): AddedPayer[] {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) return addedPayersOf((raw as { added?: unknown }).added);
  if (!Array.isArray(raw)) return [];
  const out: AddedPayer[] = [];
  const seen = new Set<string>();
  for (const r of raw) {
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    if (typeof o.id !== "string" || typeof o.name !== "string" || !o.name.trim() || seen.has(o.id)) continue;
    seen.add(o.id);
    const kind: PayerKind = o.kind === "payee" ? "payee" : "payer";
    const rr = o.roles && typeof o.roles === "object" ? (o.roles as Record<string, unknown>) : null;
    const roles: PayerRoles = rr && (rr.payer === true || rr.payee === true) ? { payer: rr.payer === true, payee: rr.payee === true } : onlyRole(kind);
    out.push({
      id: o.id,
      kind: kindOfRoles(roles),
      roles,
      name: o.name.trim().slice(0, PAYER_NAME_MAX),
      openingBalance: typeof o.openingBalance === "number" && Number.isFinite(o.openingBalance) && o.openingBalance > 0 ? o.openingBalance : 0,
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
      ...(typeof o.editedAt === "number" ? { editedAt: o.editedAt } : null),
    });
  }
  return out;
}

// ── The list's search and filters (Figma: Search… · Transactors · Status) ──────

export type PayerFilters = { q: string; role: PayerKind | "all"; status: PayerStatus | "all" };
export const NO_PAYER_FILTERS: PayerFilters = { q: "", role: "all", status: "all" };
/** The Figma's Transactors menu: All · Payers · Payees (one who is both is in each). */
export const ROLE_FILTER_WORD: Record<PayerKind, string> = { payer: "Payers", payee: "Payees" };
export const isFilteredPayers = (f: PayerFilters) => !!f.q.trim() || f.role !== "all" || f.status !== "all";

/** The counterparties matching the search (name, email, address, what they are; a phone by its digits)
 *  and the two menus. */
export function filterPayers(payers: readonly Payer[], f: PayerFilters): Payer[] {
  const q = f.q.trim().toLowerCase();
  const digits = q.replace(/\D/g, "");
  return payers.filter((p) => {
    if (f.role !== "all" && !p.roles[f.role]) return false;
    if (f.status !== "all" && p.status !== f.status) return false;
    if (!q) return true;
    if ([p.name, p.email, p.address, p.about].some((s) => s.toLowerCase().includes(q))) return true;
    return digits.length >= 3 && p.phone.replace(/\D/g, "").includes(digits);
  });
}

/** Whether entries already name this counterparty (one named in an entry keeps its name, so its
 *  transactions stay with it). */
export const namedInEntries = (entries: readonly Pick<Entry, "name" | "lines">[], name: string) =>
  entries.some((e) => e.name === name || e.lines.some((l) => l.counterparty === name));

// ── Payer Transaction / Payee Transaction (Figma 16220:715368, 16220:715595) ──

/** Which side the table reads: money in from a payer, money out to a payee. */
export type TxView = PayerKind;
/** A payer's ledger shows Receive entries, a payee's Expense and Bill entries; Journal entries show in
 *  either (a reversing entry has the type of the entry it reverses). */
const VIEW_TYPES: Record<TxView, ReadonlySet<JournalType>> = { payer: new Set(["Receive", "Journal"]), payee: new Set(["Expense", "Bill", "Journal"]) };

export type PartyTxn = {
  /** The entry's id, or "opening". */
  id: string;
  /** Null for the opening balance. */
  entryId: string | null;
  number: string | null;
  day: DayKey;
  /** The money account it went through (Deposit to / Payment Account), or "" when none moved. */
  account: string;
  category: "Credit" | "Debit";
  /** "" when the entry doesn't say. */
  method: string;
  /** A reference typed in the entry's form, or "". */
  reference: string;
  /** Cents, positive. */
  amount: number;
  /** Cents, signed the view's way: + money from a payer, or to a payee. */
  signed: number;
  /** The running total after it (the view's way), in cents. */
  balance: number;
  opening: boolean;
  /** What the entry's lines say (search only). */
  description: string;
};

/** How the books' own entries were paid, from their money line's words. */
function bookedMethodOf(words: string): string {
  const w = words.toLowerCase();
  if (w.includes("card")) return "Card";
  if (w.includes("checkout")) return "Checkout";
  if (w.includes("escrow")) return "Escrow";
  if (w.includes("bank transfer") || w.includes("payout providers")) return "Bank transfer";
  return "";
}

/** How a hand-made entry was paid, and its reference, from its form (the lines that name them). */
function formFactsOf(e: Entry, name: string): { method: string; reference: string } {
  const f = e.form;
  if (!f) return { method: "", reference: "" };
  if (f.kind === "receive") {
    const mine = f.lines.filter((l) => l.from === name);
    const l = mine.find((x) => x.method || x.ref.trim()) ?? mine[0];
    return { method: l?.method ?? "", reference: l?.ref.trim() ?? "" };
  }
  if (f.kind === "expense") return { method: f.method ?? "", reference: f.ref.trim() };
  return { method: "", reference: "" };
}

/**
 * A counterparty's transactions as a payer or a payee, oldest first, each with its running balance:
 * - their opening balance (an added one's), under its role: a payer owed it (Debit), a payee was owed
 *   it (Credit);
 * - each entry in the books of the view's types that names them (its name, or a line's counterparty),
 *   one row an entry. When the entry is theirs alone and moves a money account, the row is that money
 *   (what reached the bank or left it, tax and cash back included); when it names others too, or moves
 *   no money account, it is their own lines.
 * Category is from their side (the Figma's Credit/Debit): money from a payer is a Credit, money back to
 * them (or what they owe) a Debit; money to a payee is a Debit, money back from them (or what IDEEZA
 * owes them) a Credit. The balance adds a payer's Credits and a payee's Debits, and takes away the rest.
 */
export function partyTransactionsOf(postings: readonly Posting[], name: string, view: TxView, isMoney: (account: string) => boolean): PartyTxn[] {
  const out: PartyTxn[] = [];
  const done = new Set<string>();
  const push = (t: Omit<PartyTxn, "balance" | "category" | "amount">) => {
    if (!t.signed) return;
    const credit = view === "payer" ? t.signed > 0 : t.signed < 0;
    out.push({ ...t, category: credit ? "Credit" : "Debit", amount: Math.abs(t.signed), balance: 0 });
  };
  for (const p of postings) {
    if (p.party !== name && p.payer !== name) continue;
    const e = p.entry;
    if (!e) {
      // An opening balance is two postings (Accounts Receivable or Payable, and Opening Balance Equity).
      if (done.has("opening") || p.party !== name) continue;
      done.add("opening");
      const pair = postings.filter((q) => !q.entry && q.party === name);
      const cents = pair.reduce((a, q) => a + q.debit, 0);
      const asPayer = pair.some((q) => q.account === ACCOUNTS_RECEIVABLE && q.debit > 0);
      if ((asPayer ? "payer" : "payee") !== view) continue;
      push({ id: "opening", entryId: null, number: null, day: p.day, account: "", method: "", reference: "", signed: -cents, opening: true, description: "Opening balance" });
      continue;
    }
    if (done.has(e.id)) continue;
    done.add(e.id);
    if (!VIEW_TYPES[view].has(e.type)) continue;
    const explicit = e.lines.filter((l) => l.counterparty === name);
    const alone = !e.lines.some((l) => l.counterparty && l.counterparty !== name);
    const money = e.lines.filter((l) => isMoney(l.account));
    const sign = view === "payer" ? 1 : -1;
    const signed =
      alone && money.length
        ? sign * money.reduce((a, l) => a + l.debit - l.credit, 0)
        : sign * (explicit.length ? explicit : e.lines.filter((l) => !l.counterparty)).reduce((a, l) => a + l.credit - l.debit, 0);
    const facts = e.form ? formFactsOf(e, name) : { method: e.source === "automatic" ? bookedMethodOf(money.map((l) => l.description).join(" ")) : "", reference: "" };
    push({
      id: e.id,
      entryId: e.id,
      number: e.number,
      day: e.day,
      account: [...new Set(money.map((l) => l.account))].join(", "),
      method: facts.method,
      reference: facts.reference,
      signed,
      opening: false,
      description: [...new Set(e.lines.map((l) => l.description).filter(Boolean))].join(" · "),
    });
  }
  let run = 0;
  for (const t of out) {
    run += t.signed;
    t.balance = run;
  }
  return out;
}

export type TxFilters = { q: string; account: string | null; range: DayRange | null };
export const NO_TX_FILTERS: TxFilters = { q: "", account: null, range: null };
export const isFilteredTx = (f: TxFilters) => !!f.q.trim() || !!f.account || !!f.range;

/** The money accounts a ledger's rows went through (the Deposit to / Payment Account menu). */
export const txAccountsOf = (rows: readonly PartyTxn[]) => [...new Set(rows.flatMap((r) => (r.account ? r.account.split(", ") : [])))].sort((a, b) => a.localeCompare(b));

/** "24-Apr-2024", the Figma's date. */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const txDayWords = (k: DayKey) => `${k.slice(8, 10)}-${MONTHS[Number(k.slice(5, 7)) - 1]}-${k.slice(0, 4)}`;

/** The rows shown, newest first: the search (date, account, category, method, number, reference,
 *  amount, the lines' words), the account and the date range. */
export function filterTx(rows: readonly PartyTxn[], f: TxFilters): PartyTxn[] {
  const q = f.q.trim().toLowerCase();
  const out = rows.filter((r) => {
    if (f.account && !r.account.split(", ").includes(f.account)) return false;
    if (f.range && (r.day < f.range.from || r.day > f.range.to)) return false;
    if (!q) return true;
    const plain = (r.amount / 100).toFixed(2);
    const grouped = plain.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return [txDayWords(r.day), r.account, r.category, r.method, r.number ?? "", r.reference, plain, grouped, r.description].some((s) => s.toLowerCase().includes(q));
  });
  return out.reverse();
}

/** The rows' Total Amount: what they add up to the view's way (cents, signed). */
export const txTotalOf = (rows: readonly PartyTxn[]) => rows.reduce((a, r) => a + r.signed, 0);

// ── Download (PDF · CSV · XLSX, Figma 16239:736546) ──────────────────────────

export const TX_TITLE: Record<TxView, string> = { payer: "Payer Transaction", payee: "Payee Transaction" };
export const TX_ACCOUNT_HEAD: Record<TxView, string> = { payer: "Deposit to", payee: "Payment Account" };

const slugOf = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "counterparty";
/** "ideeza-payer-transactions-subscribers-and-credit-buyers-2026-12-19.csv". */
export const txFileNameOf = (name: string, view: TxView, today: string, ext: "csv" | "xlsx" | "pdf") => `ideeza-${view}-transactions-${slugOf(name)}-${today}.${ext}`;

/** The Deposit to / Payment Account cell's words. */
export const txAccountWords = (r: PartyTxn) => (r.opening ? "Opening balance (migration)" : r.account || "No money account");
const refWords = (r: PartyTxn, sep: string) => [r.number, r.reference && `Ref. ${r.reference}`].filter(Boolean).join(sep);
/** Dollars with a plain minus: "-$1,250.00", "$0.00". */
const dollars = (c: number) => `${c < 0 ? "-" : ""}$${(Math.abs(c) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** The table as drawn: heads, the rows (dollars; Amount positive, Balance signed), then Total Amount. */
export function txTableOf(rows: readonly PartyTxn[], view: TxView): Cell[][] {
  const heads: Cell[] = ["Date", TX_ACCOUNT_HEAD[view], "Category", "Payment Method", "Reference No.", "Amount", "Balance"];
  const body: Cell[][] = rows.map((r) => [txDayWords(r.day), txAccountWords(r), r.category, r.method, refWords(r, " · "), r.amount / 100, r.balance / 100]);
  return [heads, ...body, ["", "", "", "", "Total Amount", txTotalOf(rows) / 100, ""]];
}

export const txCsv = (rows: readonly PartyTxn[], view: TxView) => csvOf(txTableOf(rows, view));
export const txXlsx = (rows: readonly PartyTxn[], view: TxView, now: Date = new Date()) => xlsxOf(txTableOf(rows, view), TX_TITLE[view], now);
export function txPdf(rows: readonly PartyTxn[], view: TxView, title: string): Uint8Array {
  const cols: PdfColumn[] = [
    ["Date", 70],
    [TX_ACCOUNT_HEAD[view], 150],
    ["Category", 60],
    ["Payment Method", 90],
    ["Reference No.", 150],
    ["Amount", 90, true],
    ["Balance", 100, true],
  ];
  const body: PdfRow[] = rows.map((r) => ({ cells: [txDayWords(r.day), txAccountWords(r), r.category, r.method || "-", refWords(r, " - ") || "-", dollars(r.amount), dollars(r.balance)] }));
  if (rows.length) body.push({ cells: ["", "", "", "", "Total Amount", dollars(txTotalOf(rows)), ""], bold: true });
  return pdfOf(cols, body, title, "No transactions.");
}

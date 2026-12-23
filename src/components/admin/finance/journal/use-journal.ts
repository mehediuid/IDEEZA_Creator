"use client";

// Finance › Journal's records, kept in this browser (Prototype only), each read through
// useSyncExternalStore so the list, an entry's details, the entry forms, Finance Analytics' Recent
// Journal Entry and every open tab see the same thing (the shape of Reports' record,
// reports/use-admin-reports.ts):
// - ideeza:admin:journal — the hand-made entries (lib/admin/journal.ts), the samples until the admin
//   changes something;
// - ideeza:admin:accounts — the accounts and account types added, and changes to IDEEZA's own
//   (Chart of Accounts, and Add new account in an entry form);
// - ideeza:admin:payers — payers and payees added or edited (Payers & Payees, and Add new payer in an
//   entry form), and the ones made active or inactive.
// - ideeza:admin:payroll — Payroll's generated months, payslip edits and payments, read with Members'
//   edits and Leave Request's decisions on it (members/records.ts);
// - ideeza:admin:withdrawals — Withdraw Request's status moves (Finance Analytics counts them too).
// A write reports whether the browser took it (a full browser refuses).

import * as React from "react";
import { ACCOUNTS_KEY, accountsStoreOf, chartOf, typesOf, withAccount, type Account, type AccountType, type AccountsStore } from "@/lib/admin/accounts";
import { JOURNAL_KEY, journalOf, journalStoreOf, type Entry, type JournalStore, type StoredEntry } from "@/lib/admin/journal";
import { postingsOf, type Posting } from "@/lib/admin/ledger";
import { PAYROLL_KEY, generatedMonthsOf, keptOf, payrollStoreOf, worldOf, type PayrollStore } from "@/lib/admin/payroll-actions";
import { WITHDRAW_KEY, withdrawStoreOf, type WithdrawStore } from "@/lib/admin/withdrawals";
import { PAYERS_KEY, activePayersOf, partyOpeningsOf, payersOf, payersStoreOf, withPayer, withStatus, type AddedPayer, type Payer, type PayerStatus, type PayersStore } from "@/lib/admin/payers";
import { fundingOf, type Funding } from "@/lib/admin/funding";
import { investorBookOf } from "@/lib/admin/investor-contacts";
import type { DayKey } from "@/lib/blog/date-range";
import { useToday } from "../../dashboard/period";
import { useCampaigns } from "../../chain/use-chain-stores";
import { useInvestorContacts } from "../../investors/use-investor-contacts";
import { useIco, useMinute, useSaleRows } from "../../tokens/use-token-stores";
import { useAdminProviders } from "../../providers/use-admin-providers";
import { useAdminUsers } from "../../users/use-admin-users";
import { LEAVE, MEMBERS, payrollWithPeople, readSlot as readRecord, useRecord } from "../../members/records";

type Slot<T> = { key: string; parse: (raw: unknown) => T; cache: { raw: string | null; value: T } | null; listeners: Set<() => void> };

function slot<T>(key: string, parse: (raw: unknown) => T): Slot<T> {
  return { key, parse, cache: null, listeners: new Set() };
}

function readSlot<T>(s: Slot<T>): T {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(s.key);
  } catch {
    raw = null;
  }
  if (s.cache && s.cache.raw === raw) return s.cache.value;
  let parsed: unknown = null;
  try {
    parsed = raw ? JSON.parse(raw) : null;
  } catch {
    parsed = null;
  }
  s.cache = { raw, value: s.parse(parsed) };
  return s.cache.value;
}

function subscribeSlot<T>(s: Slot<T>, onChange: () => void) {
  s.listeners.add(onChange);
  const onStorage = (e: StorageEvent) => {
    if (e.key === s.key) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    s.listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function writeSlot<T>(s: Slot<T>, value: unknown): boolean {
  try {
    window.localStorage.setItem(s.key, JSON.stringify(value));
  } catch {
    return false;
  }
  s.listeners.forEach((l) => l());
  return true;
}

function useSlot<T>(s: Slot<T>): T | null {
  return React.useSyncExternalStore(
    React.useCallback((cb) => subscribeSlot(s, cb), [s]),
    () => readSlot(s),
    () => null,
  );
}

/** Today for the samples' dates: the store's parse needs one before the page has read the clock. */
const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const JOURNAL = slot<JournalStore>(JOURNAL_KEY, (raw) => journalStoreOf(raw, todayKey()));
const ACCOUNTS = slot<AccountsStore>(ACCOUNTS_KEY, accountsStoreOf);
const PAYERS = slot<PayersStore>(PAYERS_KEY, payersStoreOf);

export type JournalApi = {
  /** Null until the page has read this browser (the server and the first paint). */
  store: JournalStore | null;
  /** Every entry, newest first (journalOf), or null while loading. */
  entries: Entry[] | null;
  /** The entries with another record in its place (the number an entry gets once it is saved). */
  entriesIn: (store: JournalStore) => Entry[];
  /** Add an entry or change the one with its id. */
  save: (entry: StoredEntry) => boolean;
  /** Save several at once (a reversal: nothing else changes, but one write). */
  saveAll: (entries: readonly StoredEntry[]) => boolean;
  /** Delete a draft. */
  remove: (id: string) => boolean;
  /** Put the record back as it was (Undo). */
  restore: (store: JournalStore) => boolean;
};

/** What investors and token buyers paid, from Investor › Contact's and the Tokens pages' records, or null
 *  while loading. */
function useFunding(today: DayKey | null): Funding | null {
  const contacts = useInvestorContacts().store;
  const ico = useIco().store;
  const sales = useSaleRows(today);
  const campaigns = useCampaigns().rows;
  const now = useMinute();
  return React.useMemo(
    () =>
      today && contacts && ico && sales && campaigns && now !== null
        ? fundingOf(today, { investors: investorBookOf(contacts, today), ico, sales, campaigns, now })
        : null,
    [today, contacts, ico, sales, campaigns, now],
  );
}

/** The admin's own entries alone, without the books (the bell: entries waiting for approval). */
export const useJournalStore = (): JournalStore | null => useSlot(JOURNAL);

export function useJournal(): JournalApi {
  const store = useSlot(JOURNAL);
  const payroll = usePayroll().store;
  const today = useToday();
  const funding = useFunding(today);
  // A month the admin generated in Payroll is booked on that day and paid there, payslip by payslip: the
  // books' own month-end salaries for it drop out.
  const entriesIn = React.useCallback(
    (s: JournalStore) => (payroll && today && funding ? journalOf(s, today, generatedMonthsOf(payroll), worldOf(payroll), funding) : []),
    [payroll, today, funding],
  );
  const entries = React.useMemo(() => (store && payroll && today && funding ? entriesIn(store) : null), [store, payroll, today, funding, entriesIn]);
  const saveAll = React.useCallback((list: readonly StoredEntry[]) => {
    const current = readSlot(JOURNAL);
    const ids = new Set(list.map((e) => e.id));
    const kept = current.entries.filter((e) => !ids.has(e.id));
    return writeSlot(JOURNAL, { v: 1, entries: [...kept, ...list] } satisfies JournalStore);
  }, []);
  const save = React.useCallback((entry: StoredEntry) => saveAll([entry]), [saveAll]);
  const remove = React.useCallback((id: string) => {
    const current = readSlot(JOURNAL);
    return writeSlot(JOURNAL, { v: 1, entries: current.entries.filter((e) => e.id !== id) } satisfies JournalStore);
  }, []);
  const restore = React.useCallback((s: JournalStore) => writeSlot(JOURNAL, s), []);
  return { store, entries, entriesIn, save, saveAll, remove, restore };
}

// ── Payroll (Finance › Payroll; the Journal reads which months it generated) ──

const PAYROLL = slot<PayrollStore>(PAYROLL_KEY, payrollStoreOf);

export type PayrollApi = {
  /** Null until the page has read this browser. */
  store: PayrollStore | null;
  /** Change the record from what this browser holds now; false when the browser's storage is full. */
  update: (change: (s: PayrollStore) => PayrollStore) => boolean;
  /** Put the record back as it was (Undo). */
  restore: (s: PayrollStore) => boolean;
};

export function usePayroll(): PayrollApi {
  const kept = useSlot(PAYROLL);
  const members = useRecord(MEMBERS).store;
  const leave = useRecord(LEAVE).store;
  const today = useToday();
  const store = React.useMemo(() => (kept && members && leave && today ? payrollWithPeople(kept, members, leave, today) : null), [kept, members, leave, today]);
  const update = React.useCallback(
    (change: (s: PayrollStore) => PayrollStore) =>
      writeSlot(PAYROLL, keptOf(change(payrollWithPeople(readSlot(PAYROLL), readRecord(MEMBERS), readRecord(LEAVE), todayKey())))),
    [],
  );
  const restore = React.useCallback((s: PayrollStore) => writeSlot(PAYROLL, keptOf(s)), []);
  return { store, update, restore };
}

// ── Withdraw Request (Finance › Withdraw Request; Finance Analytics' payout counts follow its moves) ──

const WITHDRAWALS = slot<WithdrawStore>(WITHDRAW_KEY, withdrawStoreOf);

export type WithdrawalsApi = {
  /** Null until the page has read this browser. */
  store: WithdrawStore | null;
  /** Change the record from what this browser holds now; false when the browser's storage is full. */
  update: (change: (s: WithdrawStore) => WithdrawStore) => boolean;
  /** Put the record back as it was (Undo). */
  restore: (s: WithdrawStore) => boolean;
};

export function useWithdrawals(): WithdrawalsApi {
  const store = useSlot(WITHDRAWALS);
  const update = React.useCallback((change: (s: WithdrawStore) => WithdrawStore) => writeSlot(WITHDRAWALS, change(readSlot(WITHDRAWALS))), []);
  const restore = React.useCallback((s: WithdrawStore) => writeSlot(WITHDRAWALS, s), []);
  return { store, update, restore };
}

export type AccountsApi = {
  /** Null until the page has read this browser. */
  store: AccountsStore | null;
  /** Every account by code (IDEEZA's with the admin's changes, and the added ones), or null. */
  chart: Account[] | null;
  /** Every Account Type (IDEEZA's, then the added ones), or null. */
  types: AccountType[] | null;
  /** Add an account, or change one (`previousName`: an added account renamed). */
  save: (a: Account, previousName?: string) => boolean;
  /** Add an Account Type, or change an added one (same id). */
  saveType: (t: AccountType) => boolean;
  /** Put the record back as it was (Undo). */
  restore: (s: AccountsStore) => boolean;
};

/** The chart of accounts and its Account Types, and the ways to change them. */
export function useAccounts(): AccountsApi {
  const store = useSlot(ACCOUNTS);
  const chart = React.useMemo(() => (store ? chartOf(store) : null), [store]);
  const types = React.useMemo(() => (store ? typesOf(store) : null), [store]);
  const save = React.useCallback((a: Account, previousName?: string) => writeSlot(ACCOUNTS, withAccount(readSlot(ACCOUNTS), a, previousName)), []);
  const saveType = React.useCallback((t: AccountType) => {
    const s = readSlot(ACCOUNTS);
    const i = s.types.findIndex((x) => x.id === t.id);
    const types = i < 0 ? [...s.types, { ...t, added: true as const }] : s.types.map((x, j) => (j === i ? { ...t, added: true as const } : x));
    return writeSlot(ACCOUNTS, { ...s, types });
  }, []);
  const restore = React.useCallback((s: AccountsStore) => writeSlot(ACCOUNTS, s), []);
  return { store, chart, types, save, saveType, restore };
}

export type PayersApi = {
  /** What a new entry can pick: the active payers and payees (an inactive one an entry already names
   *  still shows on that entry's field), or null while loading. */
  payers: Payer[] | null;
  /** Every one, inactive too (Payers & Payees; the repeated-name check), or null while loading. */
  all: Payer[] | null;
  store: PayersStore | null;
  /** Add one. */
  add: (p: AddedPayer) => boolean;
  /** Add one, or change an added one (same id). */
  save: (p: AddedPayer) => boolean;
  /** Make one active or inactive (Make Active / Make Inactive). */
  setStatus: (id: string, status: PayerStatus) => boolean;
  /** Put the record back as it was (Undo). */
  restore: (s: PayersStore) => boolean;
};

/** Every payer and payee (the samples and the added ones) and the ways to change them. */
export function usePayers(): PayersApi {
  const store = useSlot(PAYERS);
  const today = useToday();
  // The creators and service providers as User Management and Service Providers have them now.
  const users = useAdminUsers().store;
  const providers = useAdminProviders().store;
  const people = React.useMemo(() => (users && providers ? { users, providers } : null), [users, providers]);
  const all = React.useMemo(() => (store && today && people ? payersOf(store, today, people) : null), [store, today, people]);
  const payers = React.useMemo(() => (all ? activePayersOf(all) : null), [all]);
  const save = React.useCallback((p: AddedPayer) => writeSlot(PAYERS, withPayer(readSlot(PAYERS), p)), []);
  const setStatus = React.useCallback((id: string, status: PayerStatus) => writeSlot(PAYERS, withStatus(readSlot(PAYERS), id, status, todayKey(), people ?? {})), [people]);
  const restore = React.useCallback((s: PayersStore) => writeSlot(PAYERS, s), []);
  return { payers, all, store, add: save, save, setStatus, restore };
}

export type Books = {
  entries: Entry[];
  chart: Account[];
  types: AccountType[];
  /** Every posting in the books, oldest first (lib/admin/ledger.ts). */
  postings: Posting[];
  today: string;
};

/** The books as the statements and Chart of Accounts read them: the Journal's entries, the chart, and
 *  every posting (openings of accounts, payers and payees included), or null while loading. */
export function useBooks(): Books | null {
  const { entries } = useJournal();
  const { chart, types } = useAccounts();
  const payerStore = useSlot(PAYERS);
  const today = useToday();
  const parties = React.useMemo(() => (payerStore && today ? partyOpeningsOf(payerStore, today) : null), [payerStore, today]);
  return React.useMemo(
    () => (entries && chart && types && parties && today ? { entries, chart, types, postings: postingsOf(entries, chart, parties), today } : null),
    [entries, chart, types, parties, today],
  );
}

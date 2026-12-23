"use client";

// Finance › Journal (Figma Super Admin V2 › Journal — Redesign, 15980:183630): every entry in IDEEZA's
// books, newest first, in the panel's parts.
// - Header: "Journal", the days shown under it, "Sample entries", and New Entry ▾ (Journal Entry ·
//   Receive Entry · Expense Entry: the page's one brand fill).
// - Toolbar as the Figma's: search; All Dates ▾ (Finance Analytics' Select Time list and calendar,
//   kept in the address); Display ▾ ("Select how you want to display columns": Payer/Payee, Employee,
//   Transaction date ▸ Days, Weeks, Months, Quarters, Years, with Clear); Transaction Type ▾; Status ▾;
//   the Download icon (PDF · CSV · XLSX of the entries shown).
// - A Display choice turns the list into the books' summary (Figma › Display filter applied, 16007:257409;
//   journal-summary.tsx): the line under the title says "Grouped by month · Type: Receive", the Display
//   button names the choice with its count, Status steps aside (only what is in the books is summed) and
//   Download gives the summary.
// - The entries (journal-table.tsx): each entry's lines and Total, the status under its type, the
//   number opens its details (?entry=<id>, Back closes it), the ⋮ menu by status; 10 entries a page.
// - Details, reverse, delete, approve and reject (entry-details.tsx, entry-dialogs.tsx); the three
//   entry forms (entry-form.tsx; ?add=journal|receive|expense opens one, Finance Analytics' Quick Start
//   uses it). Every change is said in a toast, with Undo where it can be undone.

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowDown01Icon, Download04Icon, MoreVerticalIcon, Note01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Menu, Page, PageHeader, SearchInput, Skeleton, StateCard, type MenuItem } from "@/components/ideeza";
import { Pager, usePaged } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { TRIGGER, TRIGGER_IDLE, TRIGGER_ON } from "@/components/blog/list/popover";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import { downloadBlob } from "@/lib/data/export-browser";
import { rangeOf, type Period } from "@/lib/admin/dashboard-data";
import { FINANCE_PERIODS, FINANCE_RANGE_LABEL } from "@/lib/admin/finance-data";
import {
  DATE_DISPLAYS,
  DISPLAY_WORD,
  STATUSES,
  STATUS_WORD,
  TYPES,
  TYPE_WORD,
  approved,
  checkForm,
  closedWords,
  dayWords,
  duplicateFormOf,
  filterEntries,
  GROUPED_WORD,
  journalOf,
  menuOf,
  numbersInUseOf,
  postHeldOf,
  rejected,
  reversingEntry,
  savedEntry,
  summaryOf,
  withdrawn,
  type DisplayBy,
  type Entry,
  type EntryAction,
  type EntryForm,
  type EntryStatus,
  type FormAction,
  type FormKind,
  type JournalStore,
  type JournalType,
  type StoredEntry,
  type Summary,
  type SummaryBy,
} from "@/lib/admin/journal";
import { exportNameOf, journalCsv, journalPdf, journalXlsx, summaryCsv, summaryNameOf, summaryPdf, summaryXlsx } from "@/lib/admin/journal-export";
import { isBank } from "@/lib/admin/accounts";
import type { DayKey } from "@/lib/blog/date-range";
import { cn } from "@/lib/utils";
import { PeriodPill, usePeriodInAddress, useToday } from "../../dashboard/period";
import { adminHref } from "../../nav";
import { JournalTable, type JournalRow } from "../journal-table";
import { JournalSummary } from "./journal-summary";
import { EntryDetails } from "./entry-details";
import { DeleteDraftDialog, RejectDialog, ReverseDialog, entryWords } from "./entry-dialogs";
import { EntryFormDialog } from "./entry-form";
import { useAccounts, useJournal } from "./use-journal";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
/** The moment of a change (read when the admin acts, never while drawing). */
const clock = () => Date.now();

export const JOURNAL_HREF = adminHref("finance/journal");
/** An entry's details over the list. */
export const journalHref = (id: string) => `${JOURNAL_HREF}?${new URLSearchParams({ entry: id })}`;
/** The list with an entry form open (Finance Analytics' Quick Start). */
export const newEntryHref = (kind: FormKind) => `${JOURNAL_HREF}?add=${kind}`;

const FORM_KINDS: readonly { kind: FormKind; label: string }[] = [
  { kind: "journal", label: "Journal Entry" },
  { kind: "receive", label: "Receive Entry" },
  { kind: "expense", label: "Expense Entry" },
];
const kindOf = (v: string | null): FormKind | null => (v === "journal" || v === "1" ? "journal" : v === "receive" || v === "expense" ? v : null);

const ACTION_WORD: Record<EntryAction, string> = {
  details: "View Details",
  edit: "Edit",
  duplicate: "Duplicate",
  reverse: "Reverse Entry",
  delete: "Delete Draft",
  post: "Post",
  submit: "Submit for approval",
  approve: "Approve & Post",
  reject: "Reject",
  withdraw: "Move back to draft",
};

export function JournalPage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <Journal />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

// ── ?entry= and ?add= in the address ─────────────────────────────────────────

/** One search key that opens something over the list: opening pushes it (Back closes it); closing goes
 *  back when this page opened it, else drops it in place (a link that arrived with it). */
function useParamInAddress(name: string) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const value = search.get(name);
  const [seenWithout, setSeenWithout] = React.useState(!value);
  if (!value && !seenWithout) setSeenWithout(true);
  const openedHere = !!value && seenWithout;
  const hrefWith = React.useCallback(
    (v: string | null) => {
      const sp = new URLSearchParams(typeof window === "undefined" ? search.toString() : window.location.search);
      if (v) sp.set(name, v);
      else sp.delete(name);
      const qs = sp.toString();
      return qs ? `${pathname}?${qs}` : pathname;
    },
    [name, pathname, search],
  );
  return {
    value,
    hrefWith,
    open: (v: string) => router.push(hrefWith(v), { scroll: false }),
    /** Swap the open one for another without a new history step (the reversed pair's way across). */
    swap: (v: string) => router.replace(hrefWith(v), { scroll: false }),
    close: () => (openedHere ? router.back() : router.replace(hrefWith(null), { scroll: false })),
  };
}

// ── The page ─────────────────────────────────────────────────────────────────

type Filters = { q: string; type: JournalType | "all"; status: EntryStatus | "all"; by: DisplayBy };
const NO_FILTERS: Filters = { q: "", type: "all", status: "all", by: "none" };

type Asking = { kind: "reverse" | "delete" | "reject"; id: string } | null;
type FormOpen = { kind: FormKind; initial: EntryForm | null; editing: StoredEntry | null } | null;

function Journal() {
  const today = useToday();
  const { store, entries, saveAll, remove, restore } = useJournal();
  const { chart } = useAccounts();
  const toast = usePostToast();
  const entryParam = useParamInAddress("entry");
  const addParam = useParamInAddress("add");
  const [period, setPeriod] = usePeriodInAddress("all");
  const [filters, setFilters] = React.useState<Filters>(NO_FILTERS);
  const [asking, setAsking] = React.useState<Asking>(null);
  const [form, setForm] = React.useState<FormOpen>(null);
  const [problem, setProblem] = React.useState<{ id: string; words: string } | null>(null);

  const range = React.useMemo(() => (today ? rangeOf(period, today) : null), [period, today]);
  const shown = React.useMemo(
    () => (entries && range ? filterEntries(entries, { q: filters.q, type: filters.type, status: filters.status, range }) : []),
    [entries, range, filters.q, filters.type, filters.status],
  );
  const resetKey = `${filters.q}|${filters.type}|${filters.status}|${range?.from}|${range?.to}`;
  const { page, setPage, pageCount, pageRows } = usePaged(shown, resetKey);
  const summary = React.useMemo(() => {
    if (filters.by === "none" || !entries || !range || !chart) return null;
    const banks = new Set(chart.filter(isBank).map((a) => a.name));
    // Every status is read here: summaryOf keeps what is in the books.
    const all = filterEntries(entries, { q: filters.q, type: filters.type, status: "all", range });
    return summaryOf(all, filters.by, range, (account) => banks.has(account));
  }, [entries, range, chart, filters.by, filters.q, filters.type]);

  if (!today || !store || !entries || !range || (filters.by !== "none" && !summary)) return <Loading />;

  const byId = new Map(entries.map((e) => [e.id, e] as const));
  const storedOf = (id: string) => store.entries.find((s) => s.id === id) ?? null;
  const details = entryParam.value ? (byId.get(entryParam.value) ?? null) : null;
  const addKind = kindOf(addParam.value);
  const formOpen: FormOpen = form ?? (addKind ? { kind: addKind, initial: null, editing: null } : null);
  const askingEntry = asking ? (byId.get(asking.id) ?? null) : null;

  /** The number an entry has once the record is `next` (a posted entry is numbered then). */
  const numberIn = (next: JournalStore, id: string) => journalOf(next, today).find((e) => e.id === id)?.number ?? null;
  /** Change the record, then say it with Undo (the record as it was). */
  const change = (list: readonly StoredEntry[], words: (next: JournalStore) => string) => {
    const before = store;
    const ids = new Set(list.map((e) => e.id));
    const next: JournalStore = { v: 1, entries: [...store.entries.filter((e) => !ids.has(e.id)), ...list] };
    if (!saveAll(list)) {
      toast("This browser's storage is full, so the change wasn't saved.");
      return false;
    }
    toast(words(next), () => restore(before));
    return true;
  };

  const act = (e: Entry, a: EntryAction) => {
    const stored = storedOf(e.id);
    const now = clock();
    setProblem(null);
    if (a === "details") return entryParam.open(e.id);
    if (a === "reverse" || a === "delete" || a === "reject") return setAsking({ kind: a, id: e.id });
    if (a === "duplicate") return setForm({ kind: duplicateFormOf(e, today).kind, initial: duplicateFormOf(e, today), editing: null });
    if (!stored || !stored.form) return;
    if (a === "edit") return setForm({ kind: stored.form.kind, initial: stored.form, editing: stored });
    if (a === "withdraw") return change([withdrawn(stored, now)], () => "Moved back to a draft. Edit it, then submit it again.");
    if (a === "approve") {
      const closed = closedWords(e.day, today);
      if (closed) return setProblem({ id: e.id, words: closed });
      return change([approved(stored, now)], (next) => `${numberIn(next, e.id) ?? "The entry"} approved and posted.`);
    }
    if (a === "post" || a === "submit") {
      const action: FormAction = a;
      const check = checkForm(stored.form, action, { today, numbersInUse: numbersInUseOf(entries, e.id), editingId: e.id });
      const held = action === "post" ? postHeldOf(stored.form, stored.maker) : null;
      if (check.banner || held) return setProblem({ id: e.id, words: check.banner ?? held ?? "" });
      return change([savedEntry(stored.form, action, now, stored)], (next) =>
        action === "post" ? `${numberIn(next, e.id) ?? "The entry"} posted.` : "Submitted for approval. It waits for an approver other than you.",
      );
    }
  };

  const onFormDone = (entry: StoredEntry, action: FormAction, again: boolean) => {
    if (!again) {
      setForm(null);
      if (addParam.value) addParam.close();
    }
    const view = { label: "View", onClick: () => entryParam.open(entry.id) };
    if (action === "draft") return toast("Draft saved. It isn't in the books until it is posted.", view);
    if (action === "submit") return toast("Submitted for approval. It waits for an approver other than you.", view);
    const number = numberIn({ v: 1, entries: [...store.entries.filter((s) => s.id !== entry.id), entry] }, entry.id);
    toast(`${number ?? TYPE_WORD[entry.type]} posted.`, view);
  };

  const download = (ext: "pdf" | "csv" | "xlsx") => {
    if (summary) {
      const name = summaryNameOf(today, summary.by, ext);
      const title = `IDEEZA Journal · ${summaryWordsOf(summary, period, range, filters.type)}`;
      if (ext === "csv") downloadBlob(new Blob([summaryCsv(summary)], { type: "text/csv;charset=utf-8" }), name);
      else if (ext === "xlsx") downloadBlob(new Blob([summaryXlsx(summary) as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), name);
      else downloadBlob(new Blob([summaryPdf(summary, title) as BlobPart], { type: "application/pdf" }), name);
      return toast(`${name} is downloading: the summary of ${summary.counted.toLocaleString("en-US")} ${summary.counted === 1 ? "entry" : "entries"}.`);
    }
    const name = exportNameOf(today, ext);
    if (ext === "csv") downloadBlob(new Blob([journalCsv(shown)], { type: "text/csv;charset=utf-8" }), name);
    else if (ext === "xlsx") downloadBlob(new Blob([journalXlsx(shown) as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), name);
    else downloadBlob(new Blob([journalPdf(shown, `IDEEZA Journal · ${rangeWordsOf(period, range)}`) as BlobPart], { type: "application/pdf" }), name);
    toast(`${name} is downloading: ${shown.length.toLocaleString("en-US")} ${shown.length === 1 ? "entry" : "entries"}.`);
  };

  const header = (
    <PageHeader
      title="Journal"
      description={summary ? summaryWordsOf(summary, period, range, filters.type) : `${rangeWordsOf(period, range)} · ${entries.length.toLocaleString("en-US")} entries in the books`}
      meta={<Badge tone="neutral">Sample entries</Badge>}
      actions={<NewEntryMenu onPick={(k) => addParam.open(k)} />}
    />
  );

  const filtered = filters.q.trim() !== "" || filters.type !== "all" || (!summary && filters.status !== "all") || period.span !== "all";

  return (
    <>
      {header}
      <div className="flex flex-col gap-8">
        {entries.length > 0 && (
          <Toolbar
            filters={filters}
            onFilters={setFilters}
            period={period}
            onPeriod={setPeriod}
            today={today}
            summary={!!summary}
            canDownload={summary ? summary.groups.length > 0 : shown.length > 0}
            onDownload={download}
          />
        )}
        {entries.length === 0 ? (
          <Blank onPick={(k) => addParam.open(k)} />
        ) : summary && summary.groups.length > 0 ? (
          <JournalSummary key={summary.by} summary={summary} />
        ) : !summary && shown.length > 0 ? (
          <>
            <JournalTable
              caption="Journal"
              entries={pageRows}
              status
              hrefOf={(r) => entryParam.hrefWith(r.id)}
              menuOf={(r) => <EntryMenu e={byId.get(r.id)!} onAction={(a) => act(byId.get(r.id)!, a)} />}
            />
            <Pager page={page} pageCount={pageCount} onChange={setPage} />
          </>
        ) : (
          <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
            <p className="m-0 text-md leading-md text-text-primary">{summary ? noSummaryWords(filters, period, range) : noMatchWords(filters, period, range)}</p>
            {filtered && (
              <Button
                type="button"
                hierarchy="secondary"
                size="md"
                className={TAP}
                onClick={() => {
                  setFilters({ ...NO_FILTERS, by: filters.by });
                  setPeriod({ span: "all" });
                }}
              >
                {summary ? "Show all dates and types" : "Show all entries"}
              </Button>
            )}
          </div>
        )}
      </div>

      {details && (
        <EntryDetails
          key={details.id}
          entry={details}
          covered={!!asking || !!formOpen}
          hrefOf={(id) => entryParam.hrefWith(id)}
          onOpen={(id) => entryParam.swap(id)}
          problem={problem?.id === details.id ? problem.words : null}
          onAction={(a) => act(details, a)}
          onClose={() => {
            setProblem(null);
            entryParam.close();
          }}
        />
      )}

      {asking?.kind === "reverse" && askingEntry && (
        <ReverseDialog
          entry={askingEntry}
          today={today}
          onCancel={() => setAsking(null)}
          onReverse={(day: DayKey, reason, other) => {
            const reversal = reversingEntry(askingEntry, day, reason, other, clock());
            const ok = change([reversal], (next) => `${askingEntry.number ?? "The entry"} reversed by ${numberIn(next, reversal.id) ?? "a new entry"}.`);
            if (ok) setAsking(null);
            return ok;
          }}
        />
      )}
      <DeleteDraftDialog
        entry={asking?.kind === "delete" ? askingEntry : null}
        onCancel={() => setAsking(null)}
        onDelete={() => {
          if (!askingEntry) return;
          const before = store;
          setAsking(null);
          if (!remove(askingEntry.id)) return toast("This browser's storage is full, so the change wasn't saved.");
          if (entryParam.value === askingEntry.id) entryParam.close();
          toast(`The draft ${entryWords(askingEntry)} is deleted.`, () => restore(before));
        }}
      />
      {asking?.kind === "reject" && askingEntry && (
        <RejectDialog
          entry={askingEntry}
          onCancel={() => setAsking(null)}
          onReject={(reason) => {
            const stored = storedOf(askingEntry.id);
            if (!stored) return false;
            const ok = change([rejected(stored, reason, clock())], () => "Sent back to the Admin as a draft, with your reason.");
            if (ok) setAsking(null);
            return ok;
          }}
        />
      )}

      {formOpen && (
        <EntryFormDialog
          key={`${formOpen.kind}|${formOpen.editing?.id ?? ""}|${formOpen.initial ? "filled" : "blank"}`}
          kind={formOpen.kind}
          initial={formOpen.initial}
          editing={formOpen.editing}
          onClose={() => {
            setForm(null);
            if (addParam.value) addParam.close();
          }}
          onDone={onFormDone}
        />
      )}
    </>
  );
}

/** The days shown, as the Figma's subtitle under "Journal": the choice's name and its days. */
function rangeWordsOf(period: Period, range: { from: DayKey; to: DayKey }) {
  const days = range.from === range.to ? dayWords(range.from) : `${dayWords(range.from)} – ${dayWords(range.to)}`;
  if (period.span === "range") return days;
  const name = FINANCE_PERIODS.find((c) => c.span === period.span)?.label;
  return name ? `${name}: ${days}` : days;
}

const UNIT_WORDS: Record<Exclude<SummaryBy, "payee" | "employee">, [one: string, many: string]> = {
  days: ["day", "days"],
  weeks: ["week", "weeks"],
  months: ["month", "months"],
  quarters: ["quarter", "quarters"],
  year: ["year", "years"],
};

/** The Figma's line under the title with a Display choice: "… · Grouped by month · Type: Receive". */
function summaryWordsOf(s: Summary, period: Period, range: { from: DayKey; to: DayKey }, type: JournalType | "all"): string {
  const parts = [rangeWordsOf(period, range), `Grouped by ${GROUPED_WORD[s.by]}`];
  if (s.cut > 0 && s.by !== "payee" && s.by !== "employee") {
    const [one, many] = UNIT_WORDS[s.by];
    parts.push(`the last ${s.columns.length} ${s.columns.length === 1 ? one : many} shown`);
  }
  if (type !== "all") parts.push(`Type: ${TYPE_WORD[type]}`);
  return parts.join(" · ");
}

function noSummaryWords(f: Filters, period: Period, range: { from: DayKey; to: DayKey }): string {
  const q = f.q.trim();
  const parts = [f.type !== "all" ? `of the type ${TYPE_WORD[f.type]}` : null, period.span !== "all" ? `in ${rangeWordsOf(period, range)}` : null].filter(Boolean);
  const what = `No posted entries${parts.length ? ` ${parts.join(", ")}` : ""}`;
  return q ? `${what} match “${q}”, so there is nothing to sum up.` : `${what}, so there is nothing to sum up.`;
}

function noMatchWords(f: Filters, period: Period, range: { from: DayKey; to: DayKey }): string {
  const q = f.q.trim();
  const parts = [
    f.type !== "all" ? `of the type ${TYPE_WORD[f.type]}` : null,
    f.status !== "all" ? `with the status ${STATUS_WORD[f.status]}` : null,
    period.span !== "all" ? `in ${rangeWordsOf(period, range)}` : null,
  ].filter(Boolean);
  if (q) return `No entries match “${q}”${parts.length ? ` ${parts.join(", ")}` : ""}.`;
  return parts.length ? `No entries ${parts.join(", ")}.` : "No entries.";
}

// ── New Entry ▾ ──────────────────────────────────────────────────────────────

function NewEntryMenu({ onPick, label = "New Entry" }: { onPick: (k: FormKind) => void; label?: string }) {
  return (
    <Menu
      label={label}
      align="end"
      items={FORM_KINDS.map((f) => ({ id: f.kind, label: f.label, onSelect: () => onPick(f.kind) }))}
      trigger={(props, { open }) => (
        <Button
          {...props}
          hierarchy="primary"
          size="md"
          className={TAP}
          iconTrailing={
            <span className={cn("inline-flex transition-transform duration-fast", open && "rotate-180")}>
              <Icon icon={ArrowDown01Icon} size={18} />
            </span>
          }
        >
          {label}
        </Button>
      )}
    />
  );
}

/** The Figma's empty Journal: a box and Add New Entry ▾. */
function Blank({ onPick }: { onPick: (k: FormKind) => void }) {
  return (
    <div className="flex flex-col items-center gap-8 py-24">
      <StateCard
        tone="empty"
        icon={<Icon icon={Note01Icon} size={32} />}
        title="No entries yet"
        body="Entries show here once IDEEZA's books record a day, or you add one."
      />
      <NewEntryMenu onPick={onPick} label="Add New Entry" />
    </div>
  );
}

// ── The row menu ─────────────────────────────────────────────────────────────

function EntryMenu({ e, onAction }: { e: Entry; onAction: (a: EntryAction) => void }) {
  const items: MenuItem[] = menuOf(e).map((m) => ({
    id: m.action,
    label: ACTION_WORD[m.action],
    danger: m.action === "reverse" || m.action === "delete",
    disabled: m.held !== null,
    hint: m.held ?? undefined,
    divider: m.action === "reverse" || m.action === "delete",
    onSelect: () => onAction(m.action),
  }));
  const name = e.number ?? `${TYPE_WORD[e.type]}, ${STATUS_WORD[e.status].toLowerCase()}`;
  return (
    <Menu
      label={`Manage ${name}`}
      items={items}
      align="end"
      trigger={(props) => (
        <button
          {...props}
          type="button"
          aria-label={`More for ${name}${e.name ? `, ${e.name}` : ""}`}
          className="inline-flex size-[32px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary outline-none hover:bg-bg-subtle hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
        >
          <Icon icon={MoreVerticalIcon} size={20} />
        </button>
      )}
    />
  );
}

// ── Search, All Dates, Display, Transaction Type, Status, Download ───────────

const TYPE_OF = new Map(TYPES.map((t) => [TYPE_WORD[t], t] as const));
const STATUS_OF = new Map(STATUSES.map((s) => [STATUS_WORD[s], s] as const));

function Toolbar({
  filters,
  onFilters,
  period,
  onPeriod,
  today,
  summary,
  canDownload,
  onDownload,
}: {
  filters: Filters;
  onFilters: (f: Filters) => void;
  period: Period;
  onPeriod: (p: Period) => void;
  today: DayKey;
  /** A Display choice is on: Status steps aside and Download gives the summary. */
  summary: boolean;
  canDownload: boolean;
  onDownload: (ext: "pdf" | "csv" | "xlsx") => void;
}) {
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => onFilters({ ...filters, [k]: v });
  return (
    // Search on the left, the chips and Download on the right; narrower, the chips take their own row.
    <div className="flex flex-wrap items-center justify-between gap-6 [container-type:inline-size]">
      <SearchInput
        value={filters.q}
        onValueChange={(q) => set("q", q)}
        onClear={() => set("q", "")}
        placeholder="Search entries"
        aria-label="Search entries by number, name, account, description or memo"
        containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
      />
      <div className="flex flex-wrap items-center gap-4">
        <PeriodPill value={period} onChange={onPeriod} today={today} label="Entries" choices={FINANCE_PERIODS} rangeLabel={FINANCE_RANGE_LABEL} named tall />
        <DisplayMenu value={filters.by} onChange={(by) => set("by", by)} />
        <FilterMenu
          name="Transaction Type"
          mode="one"
          anyLabel="All"
          options={TYPES.map((t) => TYPE_WORD[t])}
          value={filters.type === "all" ? null : TYPE_WORD[filters.type]}
          onChange={(v) => set("type", (v ? TYPE_OF.get(v) : undefined) ?? "all")}
          pickedLabel={(v) => `Type · ${v}`}
        />
        {!summary && (
          <FilterMenu
            name="Status"
            mode="one"
            anyLabel="All"
            options={STATUSES.map((s) => STATUS_WORD[s])}
            value={filters.status === "all" ? null : STATUS_WORD[filters.status]}
            onChange={(v) => set("status", (v ? STATUS_OF.get(v) : undefined) ?? "all")}
          />
        )}
        <Menu
          label={summary ? "Download the summary shown" : "Download the entries shown"}
          align="end"
          items={(["pdf", "csv", "xlsx"] as const).map((ext) => ({
            id: ext,
            label: ext.toUpperCase(),
            hint: ext === "pdf" ? "To read or print" : ext === "csv" ? "Plain text, for any spreadsheet" : "An Excel workbook",
            disabled: !canDownload,
            onSelect: () => onDownload(ext),
          }))}
          trigger={(props) => (
            <button {...props} type="button" aria-label={summary ? "Download the summary shown" : "Download the entries shown"} className={cn(TRIGGER, TRIGGER_IDLE, "px-5")}>
              <Icon icon={Download04Icon} size={20} className="text-[color:var(--color-icon-default)]" />
            </button>
          )}
        />
      </div>
    </div>
  );
}

/** Display ▾: the Figma's "Select how you want to display columns", one choice, Clear. */
function DisplayMenu({ value, onChange }: { value: DisplayBy; onChange: (by: DisplayBy) => void }) {
  const items: MenuItem[] = [
    { id: "payee", label: DISPLAY_WORD.payee, selected: value === "payee", onSelect: () => onChange("payee") },
    { id: "employee", label: DISPLAY_WORD.employee, hint: "Who made the entry", selected: value === "employee", onSelect: () => onChange("employee") },
    ...DATE_DISPLAYS.map((d, i) => ({
      id: d,
      label: `Transaction date: ${DISPLAY_WORD[d]}`,
      selected: value === d,
      divider: i === 0,
      onSelect: () => onChange(d),
    })),
    ...(value !== "none" ? [{ id: "clear", label: "Clear", divider: true, onSelect: () => onChange("none") }] : []),
  ];
  const on = value !== "none";
  return (
    <Menu
      label="Select how you want to display columns"
      align="end"
      items={items}
      trigger={(props, { open }) => (
        <button {...props} type="button" aria-label={on ? `Display: ${DISPLAY_WORD[value as SummaryBy]}` : "Display"} className={cn(TRIGGER, on ? TRIGGER_ON : TRIGGER_IDLE, "relative")}>
          <span className="truncate">{on ? DISPLAY_WORD[value as SummaryBy] : "Display"}</span>
          <span className={cn("inline-flex transition-transform duration-fast", open && "rotate-180")}>
            <Icon icon={ArrowDown01Icon} size={18} />
          </span>
          {on && (
            <Badge tone="neutral" className="absolute -right-3 -top-3">
              <span aria-hidden>1</span>
            </Badge>
          )}
        </button>
      )}
    />
  );
}

// ── Loading (the panel's loading rows) ───────────────────────────────────────

function Loading() {
  return (
    <>
      <PageHeader title="Journal" meta={<Badge tone="neutral">Sample entries</Badge>} />
      <div aria-busy="true" aria-label="Loading the journal" className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-full max-w-[520px] rounded-lg" />
        </div>
        <div className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
          {Array.from({ length: 10 }, (_, i) => (
            <Skeleton key={i} className="h-[20px] w-full rounded-md" />
          ))}
        </div>
      </div>
    </>
  );
}

export type { JournalRow };

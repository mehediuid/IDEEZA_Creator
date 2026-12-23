"use client";

// Finance › Journal's three entry forms (Figma Super Admin V2 › Add New Journal Entry, 16007:257406;
// Receive Entry, 16007:257407; Expense Entry, 16007:257408), drawn with the panel's own parts: a DS
// ModalFrame (a bottom sheet under 768) titled with a "Draft" badge, the problem in a DS Banner at the top
// after a failed try (checked again as the admin types, so the marks clear), the fields over a lines
// table (a card per line in a dialog under 720 px), then Memo and Attachments, and the footer's actions
// on the right with the one brand fill, Post.
//
// - Journal: Journal Date · Journal No · Currency / FX; lines Account · Debit · Credit · Description ·
//   Counterparty with a Total row; the balance chip and Cancel · Save as draft · Submit for approval ·
//   Post & New · Post. An entry of $1,000 or more the Super Admin made waits for another approver: Post
//   is held and the footer says why.
// - Receive: Account (the bank, with its balance) · Date · Currency / FX · the Amount in large type;
//   lines Received From · Account · Description · Payment Method · Ref. No · Amount with Funds Total;
//   then Cashback goes to · Cashback memo · Cashback amount and the Total; Print · Cancel · Save as
//   draft · Post.
// - Expense: Payee · Payment Account (with its balance) · Currency / FX · the Amount; Payment Date ·
//   Payment Method · Ref No. · Tax code; lines Category · Description · Amount, each line copied or
//   removed; Funds Total, the Tax and the Total; Print · Cancel · Save as draft · Post.
//
// The accounts and people come from the chart and the payers list (this browser, Prototype only); an
// account field's "Add new account" and a people field's "Add new payer" open their dialogs and pick
// what they add. Cancel or ✕ with anything changed asks first.

import * as React from "react";
import { Copy01Icon, Delete02Icon, PlusSignIcon, PrinterIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Banner, Button, ConfirmDialog, IconButton, ModalFrame, SelectMenu, TextInput, Textarea, type SelectOption } from "@/components/ideeza";
import { AttachmentField } from "@/components/manufacturing/orders/attachment-field";
import { Field, LockedField } from "@/components/projects/details/contributors/parts";
import { isBank, type Account } from "@/lib/admin/accounts";
import { balancesOn } from "@/lib/admin/ledger";
import {
  BLANK_LINE,
  CURRENCY_WORDS,
  FILES_MAX,
  LINES_MAX,
  MEMO_MAX,
  METHODS,
  TAX_CODES,
  balanceWordsOf,
  centsWords,
  checkForm,
  dayWords,
  emptyForm,
  expenseFiguresOf,
  journalSumsOf,
  linesOfForm,
  numbersInUseOf,
  accountsNamedIn,
  postHeldOf,
  receiveFiguresOf,
  savedEntry,
  type EntryForm,
  type ExpenseForm,
  type FormAction,
  type FormKind,
  type JournalForm,
  type Method,
  type ReceiveForm,
  type StoredEntry,
  type TaxCode,
} from "@/lib/admin/journal";
import type { PayerKind } from "@/lib/admin/payers";
import { dayKey, isDayKey, type DayKey } from "@/lib/blog/date-range";
import { cn } from "@/lib/utils";
import { DOC_ACCEPT } from "../../documents/doc-files";
import { useToday } from "../../dashboard/period";
import { AddAccountDialog } from "./account-dialog";
import { AddPayerDialog, JOURNAL_FILE_TYPES, readJournalFile } from "./payer-dialog";
import { PickField, type PickOption } from "./pick-field";
import { printEntry } from "./print";
import { useAccounts, useBooks, useJournal, usePayers } from "./use-journal";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";
/** The dialog's width from which the lines are a table (a card per line under it). */
const TABLE_MIN = 720;
/** The header fields: four to a row from a 720 px dialog. */
const ROW = "grid grid-cols-1 items-start gap-8 [@container(min-width:720px)]:grid-cols-4";
/** A footer button: full width when the footer stacks under a 720 px dialog. */
const FOOT_BUTTON = cn(TAP, HELD, "w-full px-4 [@container(min-width:720px)]:w-auto [@container(min-width:720px)]:px-8");

const TITLE: Record<FormKind, [string, string]> = {
  journal: ["Add New Journal Entry", "Edit Journal Entry"],
  receive: ["Receive Entry", "Edit Receive Entry"],
  expense: ["Expense Entry", "Edit Expense Entry"],
};

const METHOD_OPTIONS: PickOption[] = METHODS.map((m) => ({ value: m, label: m }));
const METHOD_SELECT: SelectOption<Method>[] = METHODS.map((m) => ({ value: m, label: m }));
const TAX_SELECT: SelectOption<TaxCode>[] = TAX_CODES.map((t) => ({ value: t.id, label: t.label }));

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const nn = (i: number) => String(i + 1).padStart(2, "0");
const dateOrEmpty = (v: string): DayKey | "" => (isDayKey(v) ? v : "");

/** What a layer over the form is: a question, or an Add dialog that hands back what it added. */
type Layer = { t: "discard" } | { t: "clear" } | { t: "account"; put: (name: string) => void } | { t: "payer"; kind: PayerKind; put: (name: string) => void };

export function EntryFormDialog({
  kind,
  initial,
  editing,
  onClose,
  onDone,
}: {
  kind: FormKind;
  initial: EntryForm | null;
  editing: StoredEntry | null;
  onClose: () => void;
  onDone: (entry: StoredEntry, action: FormAction, again: boolean) => void;
}) {
  const today = useToday();
  const { entries, save } = useJournal();
  const { chart } = useAccounts();
  const { payers } = usePayers();
  const [form, setForm] = React.useState<EntryForm>(() => clone(initial ?? emptyForm(kind)));
  const [baseline, setBaseline] = React.useState(() => JSON.stringify(initial ?? emptyForm(kind)));
  const [editingNow, setEditingNow] = React.useState<StoredEntry | null>(editing);
  const [tried, setTried] = React.useState<FormAction | null>(null);
  const [storageFull, setStorageFull] = React.useState(false);
  const [layer, setLayer] = React.useState<Layer | null>(null);
  const [fileProblem, setFileProblem] = React.useState<string | null>(null);
  const [wide, setWide] = React.useState(true);
  const uid = React.useId();
  const topRef = React.useRef<HTMLDivElement>(null);
  const bannerRef = React.useRef<HTMLDivElement>(null);
  const contentRef = React.useRef<HTMLDivElement | null>(null);

  // The lines are a table in a dialog 720 px wide or more and a card per line under it (one or the
  // other is drawn, so no control is there twice).
  const measure = React.useCallback((el: HTMLDivElement | null) => {
    contentRef.current = el;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWide(e.contentRect.width >= TABLE_MIN));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const numbersInUse = React.useMemo(() => numbersInUseOf(entries ?? [], editingNow?.id), [entries, editingNow]);
  const ctx = today ? { today, numbersInUse, editingId: editingNow?.id ?? null } : null;
  // After a failed try the form is checked again as the admin types, so the marks clear.
  const check = tried && ctx ? checkForm(form, tried, ctx) : null;
  const banner = check?.banner ?? (storageFull ? "This browser couldn't save it: its storage is full." : null);
  const mark = (key: string) => check?.fields[key];
  const maker = editingNow?.maker ?? "super-admin";
  const held = postHeldOf(form, maker);
  const dirty = JSON.stringify(form) !== baseline;
  // Each account's balance today, from the books (the same as Chart of Accounts' Balance).
  const books = useBooks();
  const balances = React.useMemo(() => (books ? balancesOn(books.postings, books.chart, books.today) : null), [books]);
  const balanceOf = (account: string | null) => `Balance: ${centsWords(account ? (balances?.get(account) ?? 0) : 0)}`;

  // A disabled account isn't offered (Chart of Accounts); one the form already names stays.
  const named = React.useMemo(() => accountsNamedIn(form), [form]);
  const accountOptions = React.useCallback(
    (keep: (a: Account) => boolean): PickOption[] =>
      (chart ?? [])
        .filter((a) => (a.enabled || named.has(a.name)) && keep(a))
        .map((a) => ({ value: a.name, label: a.name, sub: a.kind }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [chart, named],
  );
  const allAccounts = React.useMemo(() => accountOptions(() => true), [accountOptions]);
  const bankAccounts = React.useMemo(() => accountOptions(isBank), [accountOptions]);
  const otherAccounts = React.useMemo(() => accountOptions((a) => !isBank(a)), [accountOptions]);
  const people = React.useMemo<PickOption[]>(() => (payers ?? []).map((p) => ({ value: p.name, label: p.name, sub: p.about })), [payers]);

  const requestClose = () => (dirty ? setLayer({ t: "discard" }) : onClose());

  /** After a failed try: the banner comes into view and the first marked field takes focus. */
  const showProblem = () =>
    window.requestAnimationFrame(() => {
      bannerRef.current?.scrollIntoView({ block: "nearest" });
      const el = contentRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
      if (!el) {
        bannerRef.current?.focus({ preventScroll: true });
        return;
      }
      el.focus({ preventScroll: true });
      const r = el.getBoundingClientRect();
      if (r.top < 0 || r.bottom > window.innerHeight) el.scrollIntoView({ block: "center" });
    });

  const act = (action: FormAction, again = false) => {
    if (!ctx) return;
    if (action === "post" && held) return;
    const c = checkForm(form, action, ctx);
    if (c.banner) {
      setStorageFull(false);
      setTried(action);
      showProblem();
      return;
    }
    const entry = savedEntry(form, action, Date.now(), editingNow);
    if (!save(entry)) {
      setTried(null);
      setStorageFull(true);
      window.requestAnimationFrame(() => {
        bannerRef.current?.scrollIntoView({ block: "nearest" });
        bannerRef.current?.focus({ preventScroll: true });
      });
      return;
    }
    onDone(entry, action, again);
    if (!again) return;
    // Post & New: the same dialog on a fresh form, from the top.
    const fresh = emptyForm(kind);
    setForm(fresh);
    setBaseline(JSON.stringify(fresh));
    setEditingNow(null);
    setTried(null);
    setStorageFull(false);
    setFileProblem(null);
    window.requestAnimationFrame(() => topRef.current?.scrollIntoView({ block: "start" }));
  };

  const doPrint = () => {
    if (form.kind === "journal") return;
    const figures = form.kind === "receive" ? receiveFiguresOf(form) : expenseFiguresOf(form);
    const date = form.date ? dayWords(form.date) : "Not set";
    const facts: [string, string][] =
      form.kind === "receive"
        ? [
            ["Date", date],
            ["Account", form.deposit ?? "Not set"],
            ["Amount", centsWords(figures.amount)],
          ]
        : [
            ["Payment Date", date],
            ["Payee", form.payee ?? "Not set"],
            ["Payment Account", form.paymentAccount ?? "Not set"],
            ["Payment Method", form.method ?? "Not set"],
            ["Ref No.", form.ref.trim() || "None"],
            ["Amount", centsWords(figures.amount)],
          ];
    printEntry({ title: form.kind === "receive" ? "Receive Entry" : "Expense Entry", facts, lines: linesOfForm(form).lines, memo: form.memo, note: "Not posted yet" });
  };

  const shared: Shared = {
    uid,
    wide,
    mark,
    today,
    balanceOf,
    allAccounts,
    bankAccounts,
    otherAccounts,
    people,
    addAccount: (put) => setLayer({ t: "account", put }),
    addPayer: (k, put) => setLayer({ t: "payer", kind: k, put }),
    clearLines: () => setLayer({ t: "clear" }),
  };

  const title = TITLE[kind][editingNow ? 1 : 0];
  const balance = form.kind === "journal" ? balanceWordsOf(form) : null;

  return (
    <>
      <ModalFrame
        open
        onClose={requestClose}
        covered={!!layer}
        size="xl"
        sheet
        title={
          <span className="inline-flex flex-wrap items-center gap-4">
            {title}
            <Badge tone="neutral">Draft</Badge>
          </span>
        }
        footer={
          <div className="w-full [container-type:inline-size]">
            <div className="flex flex-col gap-6 [@container(min-width:720px)]:flex-row [@container(min-width:720px)]:items-center">
              <div className="flex min-w-0 flex-col items-start gap-2 [@container(min-width:720px)]:mr-auto">
                {form.kind === "journal" ? (
                  <>
                    {balance && (
                      <Badge tone={balance.balanced ? "success" : "error"} className="whitespace-normal">
                        {balance.words}
                      </Badge>
                    )}
                    {held && (
                      <span id={`${uid}-held`} className="text-sm leading-sm text-text-secondary">
                        {held}
                      </span>
                    )}
                  </>
                ) : (
                  <Button type="button" hierarchy="ghost" size="md" className={TAP} iconLeading={<Icon icon={PrinterIcon} size={16} />} onClick={doPrint}>
                    Print
                  </Button>
                )}
              </div>
              {/* Two a row under a 720 px dialog with Post across the last one, so the foot leaves the form its room;
                  a row on the right from it. */}
              <div className="grid grid-cols-2 gap-4 [&>*:last-child]:col-span-2 [@container(min-width:720px)]:flex [@container(min-width:720px)]:flex-wrap [@container(min-width:720px)]:justify-end">
                <Button type="button" hierarchy="secondary" size="md" className={FOOT_BUTTON} onClick={requestClose}>
                  Cancel
                </Button>
                <Button type="button" hierarchy="secondary" size="md" className={FOOT_BUTTON} onClick={() => act("draft")}>
                  Save as draft
                </Button>
                {form.kind === "journal" && (
                  <>
                    <Button type="button" hierarchy="secondary" size="md" className={FOOT_BUTTON} onClick={() => act("submit")}>
                      Submit for approval
                    </Button>
                    <Button
                      type="button"
                      hierarchy="outline-brand"
                      size="md"
                      className={FOOT_BUTTON}
                      aria-disabled={!!held || undefined}
                      aria-describedby={held ? `${uid}-held` : undefined}
                      onClick={() => act("post", true)}
                    >
                      Post &amp; New
                    </Button>
                  </>
                )}
                <Button
                  type="button"
                  hierarchy="primary"
                  size="md"
                  className={FOOT_BUTTON}
                  aria-disabled={!!held || undefined}
                  aria-describedby={held ? `${uid}-held` : undefined}
                  onClick={() => act("post")}
                >
                  Post
                </Button>
              </div>
            </div>
          </div>
        }
      >
        <div ref={measure} className="relative flex flex-col gap-10 [container-type:inline-size]">
          <div ref={topRef} aria-hidden />
          {banner && (
            <div ref={bannerRef} role="alert" tabIndex={-1} className="scroll-mt-4 outline-none">
              <Banner tone="error" title="Something's not quite right">
                {banner}
              </Banner>
            </div>
          )}
          {editingNow?.rejected && (
            <Banner tone="info">{`You sent this back on ${dayWords(dayKey(editingNow.rejected.at))}: ${editingNow.rejected.reason}`}</Banner>
          )}

          {form.kind === "journal" && <JournalFields form={form} set={(fn) => setForm((f) => (f.kind === "journal" ? fn(f) : f))} s={shared} />}
          {form.kind === "receive" && <ReceiveFields form={form} set={(fn) => setForm((f) => (f.kind === "receive" ? fn(f) : f))} s={shared} />}
          {form.kind === "expense" && <ExpenseFields form={form} set={(fn) => setForm((f) => (f.kind === "expense" ? fn(f) : f))} s={shared} />}

          <div className="grid grid-cols-1 items-start gap-8 [@container(min-width:720px)]:grid-cols-2">
            <Field label="Memo" htmlFor={`${uid}-memo`} hint={`Up to ${MEMO_MAX.toLocaleString("en-US")} characters.`} hintId={`${uid}-memo-hint`}>
              <Textarea
                id={`${uid}-memo`}
                value={form.memo}
                onValueChange={(v) => setForm((f) => ({ ...f, memo: v }))}
                placeholder="Enter the description details here"
                maxLength={MEMO_MAX}
                rows={4}
                aria-describedby={`${uid}-memo-hint`}
              />
            </Field>
            <div className="flex flex-col gap-2">
              <AttachmentField
                label="Attachments"
                fieldLabel
                files={form.files}
                onFiles={(next) => setForm((f) => ({ ...f, files: next }))}
                onProblem={setFileProblem}
                max={FILES_MAX}
                types={JOURNAL_FILE_TYPES}
                accept={DOC_ACCEPT}
                readFile={readJournalFile}
                describedBy={`${uid}-files-hint`}
              />
              {fileProblem ? (
                <span id={`${uid}-files-hint`} role="alert" className="text-sm leading-sm text-[color:var(--color-input-error-text)]">
                  {fileProblem}
                </span>
              ) : (
                <span id={`${uid}-files-hint`} className="text-sm leading-sm text-[color:var(--color-input-helper)]">
                  {`Up to ${FILES_MAX} files. Max file size 20 MB.`}
                </span>
              )}
            </div>
          </div>
        </div>
      </ModalFrame>

      <ConfirmDialog
        open={layer?.t === "discard"}
        title="Discard this entry?"
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        tone="danger"
        onConfirm={onClose}
        onCancel={() => setLayer(null)}
      >
        What you wrote isn&rsquo;t saved.
      </ConfirmDialog>
      <ConfirmDialog
        open={layer?.t === "clear"}
        title="Clear all lines?"
        confirmLabel="Clear All Lines"
        tone="danger"
        icon={Delete02Icon}
        onConfirm={() => {
          setForm((f) => ({ ...f, lines: emptyForm(f.kind).lines }) as EntryForm);
          setLayer(null);
        }}
        onCancel={() => setLayer(null)}
      >
        {`This removes all ${form.lines.length} lines and what is written in them, so you can start over. It can’t be undone.`}
      </ConfirmDialog>
      <AddAccountDialog
        open={layer?.t === "account"}
        onClose={() => setLayer(null)}
        onAdded={(name) => {
          if (layer?.t === "account") layer.put(name);
          setLayer(null);
        }}
      />
      <AddPayerDialog
        open={layer?.t === "payer"}
        kind={layer?.t === "payer" ? layer.kind : "payer"}
        onClose={() => setLayer(null)}
        onAdded={(name) => {
          if (layer?.t === "payer") layer.put(name);
          setLayer(null);
        }}
      />
    </>
  );
}

// ── What the three forms share ───────────────────────────────────────────────

type Shared = {
  uid: string;
  wide: boolean;
  mark: (key: string) => string | undefined;
  today: DayKey | null;
  balanceOf: (account: string | null) => string;
  allAccounts: PickOption[];
  bankAccounts: PickOption[];
  otherAccounts: PickOption[];
  people: PickOption[];
  addAccount: (put: (name: string) => void) => void;
  addPayer: (kind: PayerKind, put: (name: string) => void) => void;
  clearLines: () => void;
};

type Setter<F> = (fn: (f: F) => F) => void;

function withLine<L>(lines: L[], i: number, patch: Partial<L>): L[] {
  return lines.map((l, j) => (j === i ? { ...l, ...patch } : l));
}

/** A text or money field in a line: a borderless input in a table cell, or a labelled DS field on a card. */
function LineText({
  look,
  id,
  label,
  value,
  onChange,
  error,
  money,
  placeholder,
  maxLength,
}: {
  look: "cell" | "field";
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  money?: boolean;
  placeholder: string;
  maxLength: number;
}) {
  const errId = `${id}-err`;
  if (look === "cell")
    return (
      <>
        <input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={label}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errId : undefined}
          inputMode={money ? "decimal" : undefined}
          placeholder={placeholder}
          maxLength={maxLength}
          autoComplete="off"
          className={cn(
            "h-full min-h-[40px] w-full min-w-0 bg-transparent px-6 text-md leading-md text-[color:var(--color-input-text)] outline-none placeholder:text-[color:var(--color-input-placeholder)] focus:ring-2 focus:ring-inset focus:ring-border-focus",
            money && "text-right tabular-nums",
            error && "ring-2 ring-inset ring-[var(--color-input-border-error)]",
          )}
        />
        {error && (
          <span id={errId} className="sr-only">
            {error}
          </span>
        )}
      </>
    );
  return (
    <Field label={label} htmlFor={id} error={error} errorId={errId}>
      <TextInput
        id={id}
        size="lg"
        value={value}
        onValueChange={onChange}
        inputMode={money ? "decimal" : undefined}
        placeholder={placeholder}
        maxLength={maxLength}
        autoComplete="off"
        invalid={!!error}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errId : undefined}
      />
    </Field>
  );
}

/** A column of a lines table: its head, its width in the table, and the control in a line. */
type Col = {
  key: string;
  head: string;
  width?: string;
  money?: boolean;
  cell: (i: number, look: "cell" | "field", id: string, label: string, error: string | undefined) => React.ReactNode;
};

/** A total under the lines: its words in one column, its sums in others. */
type Total = { label: string; at: string; cells: Record<string, { words: string; tone?: "error" }> };

/** The lines: a table from a 720 px dialog, a card per line under it; + Add Lines and Clear All Lines. */
function LinesBlock<L>({
  s,
  name,
  cols,
  lines,
  blank,
  totals,
  copy,
  onChange,
}: {
  s: Shared;
  name: string;
  cols: Col[];
  lines: L[];
  blank: () => L;
  totals: Total[];
  /** Expense lines can be copied (the Figma's copy button). */
  copy?: boolean;
  onChange: (next: L[]) => void;
}) {
  const blankWords = JSON.stringify(blank());
  const isBlank = (l: L) => JSON.stringify(l) === blankWords;
  const full = lines.length >= LINES_MAX;
  const id = (i: number, key: string) => `${s.uid}-l${i}-${key}`;
  const label = (c: Col, i: number) => `${c.head}, line ${nn(i)}`;

  const actions = (l: L, i: number) => {
    const removes = lines.length > 2;
    const empty = isBlank(l);
    return (
      <div className="flex items-center justify-end gap-1">
        {copy && (
          <IconButton
            type="button"
            hierarchy="ghost"
            size="sm"
            className={TAP}
            icon={<Icon icon={Copy01Icon} size={16} />}
            aria-label={`Copy line ${nn(i)}`}
            disabled={full || empty}
            onClick={() => onChange([...lines.slice(0, i + 1), JSON.parse(JSON.stringify(l)) as L, ...lines.slice(i + 1)])}
          />
        )}
        <IconButton
          type="button"
          hierarchy="ghost"
          size="sm"
          className={TAP}
          icon={<Icon icon={Delete02Icon} size={16} />}
          aria-label={removes ? `Remove line ${nn(i)}` : `Clear line ${nn(i)}`}
          disabled={!removes && empty}
          onClick={() => onChange(removes ? lines.filter((_, j) => j !== i) : lines.map((x, j) => (j === i ? blank() : x)))}
        />
      </div>
    );
  };

  const foot = (
    <div className={cn("flex flex-wrap items-center gap-4", s.wide && "border-t border-solid border-border-subtle px-4 py-3")}>
      <Button
        type="button"
        hierarchy="ghost"
        size="md"
        className={cn(TAP, HELD)}
        iconLeading={
          <span className="inline-flex text-[color:var(--color-icon-brand)]">
            <Icon icon={PlusSignIcon} size={16} />
          </span>
        }
        aria-disabled={full || undefined}
        aria-describedby={full ? `${s.uid}-full` : undefined}
        onClick={() => !full && onChange([...lines, blank()])}
      >
        Add Lines
      </Button>
      <Button type="button" hierarchy="ghost" size="md" className={TAP} onClick={s.clearLines}>
        Clear All Lines
      </Button>
      {full && (
        <span id={`${s.uid}-full`} className="text-sm leading-sm text-text-secondary">
          {`Up to ${LINES_MAX} lines.`}
        </span>
      )}
    </div>
  );

  if (!s.wide)
    return (
      <section aria-label={name} className="flex flex-col gap-6">
        <ol role="list" className="m-0 flex list-none flex-col gap-6 p-0">
          {lines.map((l, i) => (
            <li key={i} className="flex flex-col gap-6 rounded-xl border border-solid border-border-subtle p-6">
              <div className="flex items-center justify-between gap-4">
                <span className="text-md font-semibold leading-md text-text-primary">{`Line ${nn(i)}`}</span>
                {actions(l, i)}
              </div>
              {cols.map((c) => (
                <React.Fragment key={c.key}>{c.cell(i, "field", id(i, c.key), c.head, s.mark(`line:${i}:${c.key}`))}</React.Fragment>
              ))}
            </li>
          ))}
        </ol>
        <dl className="m-0 flex flex-col gap-3 rounded-xl bg-bg-subtle p-6">
          {totals.map((t) => (
            <div key={t.label} className="flex flex-wrap items-baseline justify-between gap-4">
              <dt className="text-md font-semibold leading-md text-text-primary">{t.label}</dt>
              <dd className="m-0 flex flex-col items-end gap-1">
                {Object.entries(t.cells).map(([key, v]) => {
                  const head = cols.find((c) => c.key === key)?.head ?? "";
                  return (
                    <span key={key} className={cn("text-md font-semibold leading-md tabular-nums", v.tone === "error" ? "text-text-error" : "text-text-primary")}>
                      {Object.keys(t.cells).length > 1 ? `${head} ${v.words}` : v.words}
                    </span>
                  );
                })}
              </dd>
            </div>
          ))}
        </dl>
        {foot}
      </section>
    );

  const th = "px-6 py-5 text-left text-md font-medium leading-md text-text-primary";
  const td = "h-[40px] border-l border-t border-solid border-border-subtle p-0 align-middle";
  return (
    <div className="overflow-hidden rounded-xl border border-solid border-border-subtle">
      <table className="w-full table-fixed border-collapse">
        <caption className="sr-only">{name}</caption>
        <colgroup>
          <col className="w-[96px]" />
          {cols.map((c) => (
            <col key={c.key} className={c.width} />
          ))}
          <col className={copy ? "w-[96px]" : "w-[48px]"} />
        </colgroup>
        <thead className="bg-bg-subtle">
          <tr>
            <th scope="col" className={th}>
              Serial No
            </th>
            {cols.map((c) => (
              <th key={c.key} scope="col" className={cn(th, c.money && "text-right")}>
                {c.head}
              </th>
            ))}
            <th scope="col" className={th}>
              <span className="sr-only">Line actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l, i) => (
            <tr key={i}>
              <th scope="row" className="border-t border-solid border-border-subtle px-6 text-left text-md font-regular leading-md text-text-secondary tabular-nums">
                {nn(i)}
              </th>
              {cols.map((c) => (
                <td key={c.key} className={td}>
                  {c.cell(i, "cell", id(i, c.key), label(c, i), s.mark(`line:${i}:${c.key}`))}
                </td>
              ))}
              <td className="border-t border-solid border-border-subtle px-2 align-middle">{actions(l, i)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot className="bg-bg-subtle">
          {totals.map((t) => (
            <tr key={t.label}>
              <td className="border-t border-solid border-border-subtle" />
              {cols.map((c) => {
                if (c.key === t.at)
                  return (
                    <th key={c.key} scope="row" className="border-t border-solid border-border-subtle px-6 py-5 text-left text-md font-semibold leading-md text-text-primary">
                      {t.label}
                    </th>
                  );
                const v = t.cells[c.key];
                return (
                  <td
                    key={c.key}
                    className={cn(
                      "border-t border-solid border-border-subtle px-6 py-5 text-md font-semibold leading-md tabular-nums",
                      c.money && "text-right",
                      v?.tone === "error" ? "text-text-error" : "text-text-primary",
                    )}
                  >
                    {v?.words}
                  </td>
                );
              })}
              <td className="border-t border-solid border-border-subtle" />
            </tr>
          ))}
        </tfoot>
      </table>
      {foot}
    </div>
  );
}

/** The Figma's Amount in large type, at the header's right. */
function AmountFigure({ id, cents }: { id: string; cents: number }) {
  return (
    <div className="flex flex-col gap-2 [@container(min-width:720px)]:items-end">
      <span id={id} className="text-md leading-md text-[color:var(--color-input-label)]">
        Amount
      </span>
      <output aria-labelledby={id} className="text-3xl font-semibold leading-3xl text-text-primary tabular-nums">
        {centsWords(cents)}
      </output>
    </div>
  );
}

function DateField({ id, label, value, onChange, error, max }: { id: string; label: string; value: DayKey | ""; onChange: (v: DayKey | "") => void; error?: string; max?: string }) {
  return (
    <Field label={label} htmlFor={id} error={error} errorId={`${id}-err`}>
      <TextInput
        id={id}
        size="lg"
        type="date"
        value={value}
        max={max}
        onValueChange={(v) => onChange(dateOrEmpty(v))}
        invalid={!!error}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-err` : undefined}
      />
    </Field>
  );
}

const CURRENCY = <LockedField label="Currency / FX" value={CURRENCY_WORDS} hint="IDEEZA keeps its books in US dollars." />;

// ── Journal ──────────────────────────────────────────────────────────────────

function JournalFields({ form, set, s }: { form: JournalForm; set: Setter<JournalForm>; s: Shared }) {
  const line = (i: number, patch: Partial<JournalForm["lines"][number]>) => set((f) => ({ ...f, lines: withLine(f.lines, i, patch) }));
  const sums = journalSumsOf(form);
  const numberErr = s.mark("number");
  const cols: Col[] = [
    {
      key: "account",
      head: "Account",
      width: "w-[22%]",
      cell: (i, look, id, label, error) => (
        <PickField
          look={look}
          id={id}
          label={look === "field" ? label : undefined}
          ariaLabel={label}
          value={form.lines[i].account}
          onChange={(v) => line(i, { account: v })}
          options={s.allAccounts}
          placeholder="Select account"
          error={error}
          search
          searchPlaceholder="Search accounts"
          add={{ label: "Add new account", at: "top", onAdd: () => s.addAccount((name) => line(i, { account: name })) }}
        />
      ),
    },
    {
      key: "debit",
      head: "Debit",
      width: "w-[13%]",
      money: true,
      cell: (i, look, id, label, error) => (
        <LineText look={look} id={id} label={label} value={form.lines[i].debit} onChange={(v) => line(i, { debit: v })} error={error} money placeholder="0.00" maxLength={20} />
      ),
    },
    {
      key: "credit",
      head: "Credit",
      width: "w-[13%]",
      money: true,
      cell: (i, look, id, label, error) => (
        <LineText look={look} id={id} label={label} value={form.lines[i].credit} onChange={(v) => line(i, { credit: v })} error={error} money placeholder="0.00" maxLength={20} />
      ),
    },
    {
      key: "description",
      head: "Description",
      cell: (i, look, id, label, error) => (
        <LineText look={look} id={id} label={label} value={form.lines[i].description} onChange={(v) => line(i, { description: v })} error={error} placeholder="Write a description" maxLength={200} />
      ),
    },
    {
      key: "counterparty",
      head: "Counterparty",
      width: "w-[20%]",
      cell: (i, look, id, label, error) => (
        <PickField
          look={look}
          id={id}
          label={look === "field" ? label : undefined}
          ariaLabel={label}
          value={form.lines[i].counterparty}
          onChange={(v) => line(i, { counterparty: v })}
          options={s.people}
          placeholder="Select name"
          error={error}
          search
          searchPlaceholder="Search people"
          avatars
          add={{ label: "Add new payer", at: "bottom", onAdd: () => s.addPayer("payer", (name) => line(i, { counterparty: name })) }}
        />
      ),
    },
  ];
  const off = sums.debit !== sums.credit;
  return (
    <>
      <div className={ROW}>
        <DateField id={`${s.uid}-date`} label="Journal Date" value={form.date} onChange={(v) => set((f) => ({ ...f, date: v }))} error={s.mark("date")} />
        <Field label="Journal No" htmlFor={`${s.uid}-number`} error={numberErr} errorId={`${s.uid}-number-err`}>
          <TextInput
            id={`${s.uid}-number`}
            size="lg"
            value={form.number}
            onValueChange={(v) => set((f) => ({ ...f, number: v }))}
            placeholder="Leave empty to number it when posted"
            maxLength={30}
            autoComplete="off"
            invalid={!!numberErr}
            aria-invalid={numberErr ? true : undefined}
            aria-describedby={numberErr ? `${s.uid}-number-err` : undefined}
          />
        </Field>
        {CURRENCY}
      </div>
      <LinesBlock
        s={s}
        name="Journal lines"
        cols={cols}
        lines={form.lines}
        blank={BLANK_LINE.journal}
        onChange={(lines) => set((f) => ({ ...f, lines }))}
        totals={[
          {
            label: "Total",
            at: "account",
            cells: { debit: { words: centsWords(sums.debit) }, credit: { words: centsWords(sums.credit), tone: off ? "error" : undefined } },
          },
        ]}
      />
    </>
  );
}

// ── Receive ──────────────────────────────────────────────────────────────────

function ReceiveFields({ form, set, s }: { form: ReceiveForm; set: Setter<ReceiveForm>; s: Shared }) {
  const line = (i: number, patch: Partial<ReceiveForm["lines"][number]>) => set((f) => ({ ...f, lines: withLine(f.lines, i, patch) }));
  const figures = receiveFiguresOf(form);
  const cashbackErr = s.mark("cashback");
  const pick = (key: "from" | "account" | "method", head: string, width: string): Col => ({
    key,
    head,
    width,
    cell: (i, look, id, label, error) => {
      const common = { look, id, label: look === "field" ? label : undefined, ariaLabel: label, error, value: form.lines[i][key] };
      if (key === "from")
        return (
          <PickField
            {...common}
            onChange={(v) => line(i, { from: v })}
            options={s.people}
            placeholder="Select payer"
            search
            searchPlaceholder="Search people"
            avatars
            add={{ label: "Add new payer", at: "bottom", onAdd: () => s.addPayer("payer", (name) => line(i, { from: name })) }}
          />
        );
      if (key === "account")
        return (
          <PickField
            {...common}
            onChange={(v) => line(i, { account: v })}
            options={s.otherAccounts}
            placeholder="Select account"
            search
            searchPlaceholder="Search accounts"
            add={{ label: "Add new account", at: "top", onAdd: () => s.addAccount((name) => line(i, { account: name })) }}
          />
        );
      return <PickField {...common} onChange={(v) => line(i, { method: v as Method })} options={METHOD_OPTIONS} placeholder="Select method" />;
    },
  });
  const cols: Col[] = [
    pick("from", "Received From", "w-[17%]"),
    pick("account", "Account", "w-[16%]"),
    {
      key: "description",
      head: "Description",
      cell: (i, look, id, label, error) => (
        <LineText look={look} id={id} label={label} value={form.lines[i].description} onChange={(v) => line(i, { description: v })} error={error} placeholder="Write a description" maxLength={200} />
      ),
    },
    pick("method", "Payment Method", "w-[15%]"),
    {
      key: "ref",
      head: "Ref. No",
      width: "w-[11%]",
      cell: (i, look, id, label, error) => <LineText look={look} id={id} label={label} value={form.lines[i].ref} onChange={(v) => line(i, { ref: v })} error={error} placeholder="Ref. no" maxLength={40} />,
    },
    {
      key: "amount",
      head: "Amount",
      width: "w-[12%]",
      money: true,
      cell: (i, look, id, label, error) => (
        <LineText look={look} id={id} label={label} value={form.lines[i].amount} onChange={(v) => line(i, { amount: v })} error={error} money placeholder="0.00" maxLength={20} />
      ),
    },
  ];
  return (
    <>
      <div className={ROW}>
        <PickField
          look="field"
          id={`${s.uid}-deposit`}
          label="Account"
          value={form.deposit}
          onChange={(v) => set((f) => ({ ...f, deposit: v }))}
          options={s.bankAccounts}
          placeholder="Select account"
          hint={s.balanceOf(form.deposit)}
          error={s.mark("deposit")}
          add={{ label: "Add new account", at: "top", onAdd: () => s.addAccount((name) => set((f) => ({ ...f, deposit: name }))) }}
        />
        <DateField id={`${s.uid}-date`} label="Date" value={form.date} onChange={(v) => set((f) => ({ ...f, date: v }))} error={s.mark("date")} />
        {CURRENCY}
        <AmountFigure id={`${s.uid}-amount`} cents={figures.amount} />
      </div>
      <LinesBlock
        s={s}
        name="Payments received"
        cols={cols}
        lines={form.lines}
        blank={BLANK_LINE.receive}
        onChange={(lines) => set((f) => ({ ...f, lines }))}
        totals={[{ label: "Funds Total", at: "ref", cells: { amount: { words: centsWords(figures.funds) } } }]}
      />
      <div className="flex flex-col gap-6">
        <div className={ROW}>
          <div aria-hidden className="hidden [@container(min-width:720px)]:block" />
          <PickField
            look="field"
            id={`${s.uid}-cashbackAccount`}
            label="Cashback goes to"
            value={form.cashbackAccount}
            onChange={(v) => set((f) => ({ ...f, cashbackAccount: v }))}
            options={s.otherAccounts}
            placeholder="Select account"
            error={s.mark("cashbackAccount")}
            search
            searchPlaceholder="Search accounts"
            add={{ label: "Add new account", at: "top", onAdd: () => s.addAccount((name) => set((f) => ({ ...f, cashbackAccount: name }))) }}
          />
          <Field label="Cashback memo" htmlFor={`${s.uid}-cashbackMemo`}>
            <TextInput
              id={`${s.uid}-cashbackMemo`}
              size="lg"
              value={form.cashbackMemo}
              onValueChange={(v) => set((f) => ({ ...f, cashbackMemo: v }))}
              placeholder="Enter a memo"
              maxLength={200}
              autoComplete="off"
            />
          </Field>
          <Field label="Cashback amount" htmlFor={`${s.uid}-cashback`} error={cashbackErr} errorId={`${s.uid}-cashback-err`}>
            <TextInput
              id={`${s.uid}-cashback`}
              size="lg"
              value={form.cashback}
              onValueChange={(v) => set((f) => ({ ...f, cashback: v }))}
              inputMode="decimal"
              placeholder="0.00"
              maxLength={20}
              autoComplete="off"
              invalid={!!cashbackErr}
              aria-invalid={cashbackErr ? true : undefined}
              aria-describedby={cashbackErr ? `${s.uid}-cashback-err` : undefined}
            />
          </Field>
        </div>
        <dl className="m-0 flex items-baseline justify-between gap-8 [@container(min-width:720px)]:ml-auto [@container(min-width:720px)]:w-1/4">
          <dt className="text-md font-semibold leading-md text-text-primary">Total</dt>
          <dd className="m-0 text-md font-semibold leading-md text-text-primary tabular-nums">{centsWords(figures.amount)}</dd>
        </dl>
      </div>
    </>
  );
}

// ── Expense ──────────────────────────────────────────────────────────────────

function ExpenseFields({ form, set, s }: { form: ExpenseForm; set: Setter<ExpenseForm>; s: Shared }) {
  const line = (i: number, patch: Partial<ExpenseForm["lines"][number]>) => set((f) => ({ ...f, lines: withLine(f.lines, i, patch) }));
  const figures = expenseFiguresOf(form);
  const tax = TAX_CODES.find((t) => t.id === form.tax) ?? TAX_CODES[0];
  const cols: Col[] = [
    {
      key: "category",
      head: "Category",
      width: "w-[28%]",
      cell: (i, look, id, label, error) => (
        <PickField
          look={look}
          id={id}
          label={look === "field" ? label : undefined}
          ariaLabel={label}
          value={form.lines[i].category}
          onChange={(v) => line(i, { category: v })}
          options={s.otherAccounts}
          placeholder="Select category"
          error={error}
          search
          searchPlaceholder="Search accounts"
          add={{ label: "Add new account", at: "top", onAdd: () => s.addAccount((name) => line(i, { category: name })) }}
        />
      ),
    },
    {
      key: "description",
      head: "Description",
      cell: (i, look, id, label, error) => (
        <LineText look={look} id={id} label={label} value={form.lines[i].description} onChange={(v) => line(i, { description: v })} error={error} placeholder="Write a description" maxLength={200} />
      ),
    },
    {
      key: "amount",
      head: "Amount",
      width: "w-[18%]",
      money: true,
      cell: (i, look, id, label, error) => (
        <LineText look={look} id={id} label={label} value={form.lines[i].amount} onChange={(v) => line(i, { amount: v })} error={error} money placeholder="0.00" maxLength={20} />
      ),
    },
  ];
  const totals: Total[] = [{ label: "Funds Total", at: "description", cells: { amount: { words: centsWords(figures.funds) } } }];
  if (tax.rate > 0) totals.push({ label: `Tax (${tax.label})`, at: "description", cells: { amount: { words: centsWords(figures.tax) } } });
  totals.push({ label: "Total", at: "description", cells: { amount: { words: centsWords(figures.amount) } } });
  const refId = `${s.uid}-ref`;
  return (
    <>
      <div className={ROW}>
        <PickField
          look="field"
          id={`${s.uid}-payee`}
          label="Payee"
          value={form.payee}
          onChange={(v) => set((f) => ({ ...f, payee: v }))}
          options={s.people}
          placeholder="Select payee"
          search
          searchPlaceholder="Search people"
          avatars
          add={{ label: "Add new payee", at: "bottom", onAdd: () => s.addPayer("payee", (name) => set((f) => ({ ...f, payee: name }))) }}
        />
        <PickField
          look="field"
          id={`${s.uid}-paymentAccount`}
          label="Payment Account"
          value={form.paymentAccount}
          onChange={(v) => set((f) => ({ ...f, paymentAccount: v }))}
          options={s.bankAccounts}
          placeholder="Select payment account"
          hint={s.balanceOf(form.paymentAccount)}
          error={s.mark("paymentAccount")}
          add={{ label: "Add new account", at: "top", onAdd: () => s.addAccount((name) => set((f) => ({ ...f, paymentAccount: name }))) }}
        />
        {CURRENCY}
        <AmountFigure id={`${s.uid}-amount`} cents={figures.amount} />
        <DateField id={`${s.uid}-date`} label="Payment Date" value={form.date} onChange={(v) => set((f) => ({ ...f, date: v }))} error={s.mark("date")} />
        <SelectMenu<Method>
          id={`${s.uid}-method`}
          label="Payment Method"
          placeholder="Select payment method"
          value={form.method}
          onChange={(v) => set((f) => ({ ...f, method: v }))}
          options={METHOD_SELECT}
        />
        <Field label="Ref No." htmlFor={refId}>
          <TextInput id={refId} size="lg" value={form.ref} onValueChange={(v) => set((f) => ({ ...f, ref: v }))} placeholder="Enter ref no." maxLength={40} autoComplete="off" />
        </Field>
        <SelectMenu<TaxCode> id={`${s.uid}-tax`} label="Tax code" placeholder="Select tax code" value={form.tax} onChange={(v) => set((f) => ({ ...f, tax: v }))} options={TAX_SELECT} />
      </div>
      <LinesBlock
        s={s}
        name="Expense lines"
        cols={cols}
        lines={form.lines}
        blank={BLANK_LINE.expense}
        copy
        onChange={(lines) => set((f) => ({ ...f, lines }))}
        totals={totals}
      />
    </>
  );
}

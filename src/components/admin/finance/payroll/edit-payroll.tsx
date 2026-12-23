"use client";

// Edit Payroll (Figma Super Admin V2 › "Payroll| Genareted Paylist | Edit Payroll", 5872:275440 …
// 5872:284110, and "AFTER — Edit Payroll (Paid requires Date+Account)", 15919:2) and Add New Bank Account
// (5872:285791 / 5872:287500), opened from a Generated payslip's ⋮ › Edit. Every Figma part, in its order:
// - Month and Net Salary boxes;
// - Earnings: Basic Salary, Bonus, the salary group's allowances, "Add another";
// - Deductions: the group's deductions, "Add another";
// - Payroll Status (Generated · Paid); with Paid, "Payment Date *" and "Account *" (the bank accounts and
//   "Add New Account");
// - Additional Earnings: "Add Additional Earnings";
// - Cancel · Update.
// Decisions (the lead's 6, and where the Figma draws nothing):
// - Basic Salary and Bonus can be changed. The group's allowances and deductions, and a day's pay off for
//   each unpaid leave, are locked (greyed, with where they come from under them): they follow the salary
//   group and the month's days. A Basic Percent allowance moves with the basic as it's typed.
// - "Add another" (Earnings, Deductions) and Additional Earnings are for this payslip only. An added row is
//   a name, an amount and a remove button (the Figma's "—"); each needs both.
// - Net Salary follows every change as it's typed (the Figma's stayed at $5,000).
// - Update waits until something changed (greyed, with why). Its problems show when it's pressed, the
//   first one focused: Paid needs the Payment Date (in the payslip's month or after it, not after today)
//   and the Account (the Figma's AFTER fix).
// - Paid posts the payment in the Journal (an Expense: Payroll expenses from the account picked) and fixes
//   the payslip; Undo in the toast takes both back.
// - "Add New Account" opens "Add New Bank Account" over Edit Payroll (the Figma's replaced it), and the new
//   account comes back picked. Name, Account Number, Branch Code and Branch Address are needed; Initial
//   Balance may stay empty (an account with nothing in it yet). The account goes into the Chart of Accounts
//   as a bank account with the next free code, its balance against Opening Balance Equity from today.
// - "Add New Account" is one name for one thing: the list row, the dialog's title (the Figma's "Add New
//   Bank Account") and its button "Add Now" stay as drawn; the three banks drawn were the
//   Figma's samples, the list is the chart's own bank accounts.

import * as React from "react";
import { MinusSignIcon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { useHoverTip } from "@/components/blog/list/hover-tip";
import { Banner, Button, IconButton, ModalFrame, SelectMenu, TextInput, type SelectOption } from "@/components/ideeza";
import { Field } from "@/components/projects/details/contributors/parts";
import { ACCOUNT_NAME_MAX, accountOfForm, defaultTypeOf, isBank, type AccountForm } from "@/lib/admin/accounts";
import { centsWords } from "@/lib/admin/journal";
import { employeeIn, groupAt, monthStartOf, monthWords, slipOf, type PayLine, type SlipEdit } from "@/lib/admin/payroll";
import {
  COMPONENT_NAME_MAX,
  SLIP_STATUS_WORD,
  amountText,
  centsOf,
  payEntryOf,
  payProblemOf,
  withSlipEdit,
  withSlipPaid,
  worldOf,
  type PayrollStore,
  type ShownSlip,
  type SlipStatus,
} from "@/lib/admin/payroll-actions";
import { isDayKey, type DayKey } from "@/lib/blog/date-range";
import { cn } from "@/lib/utils";
import { PickField, type PickOption } from "../journal/pick-field";
import { useToday } from "../../dashboard/period";
import { useAccounts, useJournal } from "../journal/use-journal";
import { Box } from "./payslip-details";
import { TAP, usePayrollPage } from "./payroll-parts";

const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";
const TWO = "grid grid-cols-1 gap-6 [@container(min-width:400px)]:grid-cols-2";
const STATUS_OPTIONS: SelectOption<SlipStatus>[] = (["generated", "paid"] as const).map((s) => ({ value: s, label: SLIP_STATUS_WORD[s] }));

// ── A button that waits, with why ────────────────────────────────────────────

/** A DS Button that can't act now: greyed, with why in the DS tooltip (hover or focus) and for screen
 *  readers. Pressing it does nothing. */
export function HeldButton({
  held,
  hierarchy = "primary",
  onPress,
  children,
  className,
  type = "button",
  form,
}: {
  held: string | null;
  hierarchy?: "primary" | "secondary";
  onPress?: () => void;
  children: React.ReactNode;
  className?: string;
  type?: "button" | "submit";
  form?: string;
}) {
  const { setAnchor, show, hide, node } = useHoverTip(held ?? "", "center", { wrap: true });
  return (
    <>
      <span ref={setAnchor} className="inline-flex" onPointerEnter={held ? show : undefined} onPointerLeave={held ? () => hide() : undefined}>
        <Button
          type={type}
          form={form}
          hierarchy={hierarchy}
          size="md"
          className={cn(TAP, HELD, className)}
          aria-disabled={held ? true : undefined}
          onFocus={held ? show : undefined}
          onBlur={held ? () => hide(true) : undefined}
          onClick={(e) => {
            if (held) {
              e.preventDefault();
              return;
            }
            onPress?.();
          }}
        >
          {children}
          {held && <span className="sr-only">{`: ${held}`}</span>}
        </Button>
      </span>
      {held && node}
    </>
  );
}

// ── The form ─────────────────────────────────────────────────────────────────

type Section = "earnings" | "deductions" | "additional";
type Row = { key: number; name: string; amount: string };
type Form = {
  basic: string;
  bonus: string;
  earnings: Row[];
  deductions: Row[];
  additional: Row[];
  status: SlipStatus;
  on: DayKey | "";
  account: string | null;
};
type Problems = Record<string, string>;

const SECTION_WORDS: Record<Section, { add: string; name: string; what: string }> = {
  earnings: { add: "Add another", name: "Enter earnings name", what: "earning" },
  deductions: { add: "Add another", name: "Enter deduction name", what: "deduction" },
  additional: { add: "Add Additional Earnings", name: "Enter earnings name", what: "additional earning" },
};

let rowSeq = 0;
const rowOf = (l?: { name: string; cents: number }): Row => ({ key: ++rowSeq, name: l?.name ?? "", amount: l ? amountText(l.cents) : "" });

function formOf(x: ShownSlip): Form {
  const basic = x.earnings.find((l) => l.kind === "basic")?.cents ?? 0;
  const bonus = x.earnings.find((l) => l.kind === "bonus")?.cents ?? 0;
  return {
    basic: amountText(basic),
    bonus: amountText(bonus),
    earnings: x.earnings.filter((l) => l.kind === "added").map(rowOf),
    deductions: x.deductions.filter((l) => l.kind === "added").map(rowOf),
    additional: x.additional.map(rowOf),
    status: "generated",
    on: "",
    account: null,
  };
}

/** The form as words to compare, row keys left out. */
const sameOf = (f: Form) =>
  JSON.stringify([
    f.basic.trim(),
    f.bonus.trim() || "0",
    ...(["earnings", "deductions", "additional"] as const).map((s) => f[s].map((r) => [r.name.trim(), r.amount.trim()])),
    f.status,
    f.on,
    f.account,
  ]);

const lines = (rows: Row[]) =>
  rows.flatMap((r) => {
    const cents = centsOf(r.amount);
    return r.name.trim() && cents !== null && cents > 0 ? [{ name: r.name.trim(), cents }] : [];
  });

/** The payslip's edit as the form stands (what can be read of it): basic and bonus only when they differ
 *  from what the person's salary gives, the added lines when there are any. */
function editOf(f: Form, base: { basic: number; bonus: number }): SlipEdit {
  const edit: SlipEdit = {};
  const basic = centsOf(f.basic);
  if (basic !== null && basic !== base.basic) edit.basic = basic;
  const bonus = f.bonus.trim() ? centsOf(f.bonus) : 0;
  if (bonus !== null && bonus !== base.bonus) edit.bonus = bonus;
  const earnings = lines(f.earnings);
  const deductions = lines(f.deductions);
  const additional = lines(f.additional);
  if (earnings.length) edit.earnings = earnings;
  if (deductions.length) edit.deductions = deductions;
  if (additional.length) edit.additional = additional;
  return edit;
}
const isEmptyEdit = (e: SlipEdit) => Object.keys(e).length === 0;

/** The month's record without this person's edit (every change taken back to their salary). */
function withoutEdit(s: PayrollStore, m: string, employee: string): PayrollStore {
  const r = s.months[m];
  if (!r || !r.edits[employee]) return s;
  const edits = { ...r.edits };
  delete edits[employee];
  return { ...s, months: { ...s.months, [m]: { ...r, edits } } };
}

function problemsOf(f: Form, net: number, month: string, today: DayKey): Problems {
  const p: Problems = {};
  const basic = centsOf(f.basic);
  if (basic === null) p.basic = "Write the basic salary, like 1,250.00.";
  else if (basic === 0) p.basic = "The basic salary can't be $0.";
  if (f.bonus.trim() && centsOf(f.bonus) === null) p.bonus = "Write an amount, like 500, or leave it empty.";
  for (const s of ["earnings", "deductions", "additional"] as const)
    for (const r of f[s]) {
      const name = r.name.trim();
      if (!name) p[`${s}-${r.key}-name`] = `Name the ${SECTION_WORDS[s].what}.`;
      else if (name.length > COMPONENT_NAME_MAX) p[`${s}-${r.key}-name`] = `Up to ${COMPONENT_NAME_MAX} characters.`;
      const cents = centsOf(r.amount);
      if (cents === null || cents === 0) p[`${s}-${r.key}-amount`] = "Write an amount above $0.";
    }
  if (!p.basic && net < 0) p.net = "The deductions come to more than the earnings. Lower a deduction or raise an earning.";
  if (f.status === "paid") {
    const pay = payProblemOf(f.on, f.account, month, today);
    if (pay?.date) p.on = pay.date;
    if (pay?.account) p.account = pay.account;
  }
  return p;
}

// ── Edit Payroll ─────────────────────────────────────────────────────────────

export function EditPayrollDialog({ x, onClose }: { x: ShownSlip; onClose: () => void }) {
  const { store, today, change } = usePayrollPage();
  const journal = useJournal();
  const { chart } = useAccounts();
  const [form, setForm] = React.useState<Form>(() => formOf(x));
  const [initial] = React.useState(() => sameOf(formOf(x)));
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [adding, setAdding] = React.useState(false);
  const id = React.useId();
  const formRef = React.useRef<HTMLFormElement>(null);

  const world = React.useMemo(() => (store ? worldOf(store) : null), [store]);
  const person = world ? employeeIn(world, x.employee) : null;
  const base = React.useMemo(() => {
    const b = person && world ? slipOf(person, x.month, world) : null;
    return { basic: b?.earnings.find((l) => l.kind === "basic")?.cents ?? 0, bonus: b?.earnings.find((l) => l.kind === "bonus")?.cents ?? 0 };
  }, [person, world, x.month]);
  const edit = React.useMemo(() => editOf(form, base), [form, base]);
  // What the payslip comes to as the form stands: the locked lines (a Basic Percent allowance moves with
  // the basic) and the Net Salary.
  const preview = React.useMemo(
    () => (person && world ? slipOf(person, x.month, world, isEmptyEdit(edit) ? undefined : edit) : null),
    [person, world, x.month, edit],
  );
  const net = preview?.net ?? x.net;
  const shown = preview ?? x;
  const group = world ? groupAt(world, x.group, x.month) : null;

  const changed = sameOf(form) !== initial;
  const problems = today ? problemsOf(form, net, x.month, today) : {};
  const ok = Object.keys(problems).length === 0;
  const show = (k: string) => (tried ? problems[k] : undefined);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const setRow = (s: Section, key: number, patch: Partial<Row>) => setForm((f) => ({ ...f, [s]: f[s].map((r) => (r.key === key ? { ...r, ...patch } : r)) }));
  const addRow = (s: Section) => setForm((f) => ({ ...f, [s]: [...f[s], rowOf()] }));
  const removeRow = (s: Section, key: number) => setForm((f) => ({ ...f, [s]: f[s].filter((r) => r.key !== key) }));

  const bankOptions: PickOption[] = React.useMemo(
    () => (chart ?? []).filter((a) => isBank(a) && a.enabled).map((a) => ({ value: a.name, label: a.name, sub: a.code })),
    [chart],
  );

  const focusFirstProblem = () => window.requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!changed || !store || !today || !person || !world) return;
    setTried(true);
    if (!ok) {
      focusFirstProblem();
      return;
    }
    const m = x.month;
    const emp = x.employee;
    const nextEdit = (s: PayrollStore) => (isEmptyEdit(edit) ? withoutEdit(s, m, emp) : withSlipEdit(s, m, emp, edit));
    if (form.status !== "paid") {
      if (change(nextEdit, `Updated ${x.name}'s payslip for ${monthWords(m)}: ${centsWords(net)} net.`)) onClose();
      else setFailed(true);
      return;
    }
    const slip = slipOf(person, m, world, isEmptyEdit(edit) ? undefined : edit);
    if (!slip || !form.on || !form.account) return;
    const at = Date.now();
    const entry = payEntryOf(slip, form.on, form.account, at);
    if (!journal.save(entry)) {
      setFailed(true);
      return;
    }
    const paid = change(
      (s) => withSlipPaid(nextEdit(s), m, emp, { on: form.on as DayKey, account: form.account as string, entry: entry.id, at, slip }),
      `Paid ${x.name}'s payslip for ${monthWords(m)} from ${form.account}: ${centsWords(slip.net)} net. The expense is in the Journal.`,
      () => journal.remove(entry.id),
    );
    if (paid) onClose();
    else {
      journal.remove(entry.id);
      setFailed(true);
    }
  };

  const lockedHint = (l: PayLine) => {
    if (l.kind === "leave") return "A day's pay off for each unpaid leave day: it follows the month's days.";
    const c = group?.components.find((g) => g.name === l.name);
    const from = group ? `the ${group.name} salary group` : "the salary group";
    if (c?.value === "percent") return `${(c.amount / 100).toLocaleString("en-US")}% of the basic, set by ${from}.`;
    return `Set by ${from}.`;
  };

  const groupEarnings = shown.earnings.filter((l) => l.kind === "group");
  const lockedDeductions = shown.deductions.filter((l) => l.kind === "group" || l.kind === "leave");
  const held = !changed ? "Change something first: nothing has changed yet." : null;

  return (
    <>
      <ModalFrame
        open
        onClose={onClose}
        title="Edit Payroll"
        description={`${x.name} · ${x.designation} · payslip ${x.id}`}
        size="sm"
        sheet
        covered={adding}
        footer={
          <div className="ml-auto flex flex-wrap items-center justify-end gap-6">
            <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClose}>
              Cancel
            </Button>
            <HeldButton type="submit" form={`${id}-form`} held={held}>
              Update
            </HeldButton>
          </div>
        }
      >
        <form id={`${id}-form`} ref={formRef} onSubmit={submit} noValidate className="relative flex flex-col gap-10 [container-type:inline-size]">
          {failed && <Banner tone="error">This browser&rsquo;s storage is full, so the payslip wasn&rsquo;t changed.</Banner>}
          <div className="grid grid-cols-2 gap-6">
            <Box label="Month" value={monthWords(x.month)} />
            <Box label="Net Salary" value={centsWords(net)} live />
          </div>

          <Block title="Earnings">
            <Money id={`${id}-basic`} label="Basic Salary" value={form.basic} onChange={(v) => set("basic", v)} error={show("basic")} />
            <div className={TWO}>
              <Money id={`${id}-bonus`} label="Bonus" value={form.bonus} onChange={(v) => set("bonus", v)} error={show("bonus")} placeholder="0" />
              {groupEarnings.map((l) => (
                <Locked key={l.name} id={`${id}-g-${l.name}`} line={l} hint={lockedHint(l)} />
              ))}
            </div>
            <Rows section="earnings" rows={form.earnings} id={id} show={show} onRow={setRow} onRemove={removeRow} />
            <AddButton label={SECTION_WORDS.earnings.add} onPress={() => addRow("earnings")} />
          </Block>

          <Block title="Deductions">
            {lockedDeductions.length > 0 && (
              <div className={TWO}>
                {lockedDeductions.map((l) => (
                  <Locked key={l.name} id={`${id}-d-${l.name}`} line={l} hint={lockedHint(l)} />
                ))}
              </div>
            )}
            <Rows section="deductions" rows={form.deductions} id={id} show={show} onRow={setRow} onRemove={removeRow} />
            <AddButton label={SECTION_WORDS.deductions.add} onPress={() => addRow("deductions")} />
            {show("net") && (
              <p role="alert" className="m-0 text-sm leading-sm text-[color:var(--color-input-error-text)]">
                {show("net")}
              </p>
            )}
          </Block>

          <div className="flex flex-col gap-6">
            <SelectMenu<SlipStatus>
              id={`${id}-status`}
              label="Payroll Status"
              placeholder="Pick a status"
              value={form.status}
              onChange={(v) => set("status", v)}
              options={STATUS_OPTIONS}
              hint={form.status === "paid" ? "Paying it posts the expense in the Journal. A paid payslip can't be changed after." : undefined}
            />
            {form.status === "paid" && today && (
              <div className={TWO}>
                <Field label="Payment Date *" htmlFor={`${id}-on`} error={show("on")} errorId={`${id}-on-err`}>
                  <TextInput
                    id={`${id}-on`}
                    size="lg"
                    type="date"
                    value={form.on}
                    min={monthStartOf(x.month)}
                    max={today}
                    onValueChange={(v) => set("on", isDayKey(v) ? v : "")}
                    invalid={!!show("on")}
                    aria-invalid={show("on") ? true : undefined}
                    aria-describedby={show("on") ? `${id}-on-err` : undefined}
                    aria-required
                  />
                </Field>
                <PickField
                  look="field"
                  id={`${id}-account`}
                  label="Account *"
                  value={form.account}
                  onChange={(v) => set("account", v)}
                  options={bankOptions}
                  placeholder="Select account"
                  error={show("account")}
                  add={{ label: "Add New Account", at: "bottom", onAdd: () => setAdding(true) }}
                />
              </div>
            )}
          </div>

          <Block title="Additional Earnings">
            <Rows section="additional" rows={form.additional} id={id} show={show} onRow={setRow} onRemove={removeRow} />
            <AddButton label={SECTION_WORDS.additional.add} onPress={() => addRow("additional")} />
          </Block>
        </form>
      </ModalFrame>
      {adding && (
        <AddBankAccountDialog
          onClose={() => setAdding(false)}
          onAdded={(name) => {
            set("account", name);
            setAdding(false);
          }}
        />
      )}
    </>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  const id = React.useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-6">
      <h3 id={id} className="m-0 text-lg font-semibold leading-lg text-text-primary">
        {title}
      </h3>
      {children}
    </section>
  );
}

function Money({
  id,
  label,
  value,
  onChange,
  error,
  placeholder = "0.00",
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  placeholder?: string;
}) {
  return (
    <Field label={label} htmlFor={id} error={error} errorId={`${id}-err`}>
      <TextInput
        id={id}
        size="lg"
        inputMode="decimal"
        prefixText="$"
        value={value}
        onValueChange={onChange}
        placeholder={placeholder}
        maxLength={16}
        autoComplete="off"
        invalid={!!error}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-err` : undefined}
      />
    </Field>
  );
}

/** A line that comes from the salary group or the days: shown, greyed, with where it comes from. */
function Locked({ id, line, hint }: { id: string; line: PayLine; hint: string }) {
  const safe = id.replace(/[^a-zA-Z0-9_-]/g, "-");
  return (
    <Field label={line.name} htmlFor={safe} hint={hint} hintId={`${safe}-hint`}>
      <TextInput id={safe} size="lg" prefixText="$" value={amountText(line.cents)} disabled readOnly aria-describedby={`${safe}-hint`} />
    </Field>
  );
}

function Rows({
  section,
  rows,
  id,
  show,
  onRow,
  onRemove,
}: {
  section: Section;
  rows: Row[];
  id: string;
  show: (k: string) => string | undefined;
  onRow: (s: Section, key: number, patch: Partial<Row>) => void;
  onRemove: (s: Section, key: number) => void;
}) {
  if (!rows.length) return null;
  const w = SECTION_WORDS[section];
  return (
    <ul className="m-0 flex list-none flex-col gap-6 p-0">
      {rows.map((r, i) => {
        const nameId = `${id}-${section}-${r.key}-name`;
        const amountId = `${id}-${section}-${r.key}-amount`;
        const nameErr = show(`${section}-${r.key}-name`);
        const amountErr = show(`${section}-${r.key}-amount`);
        const label = r.name.trim() || `New ${w.what} ${i + 1}`;
        return (
          <li key={r.key} className="flex items-start gap-4">
            <div className="grid min-w-0 flex-1 grid-cols-1 gap-4 [@container(min-width:400px)]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
              <div className="flex flex-col gap-2">
                <TextInput
                  id={nameId}
                  size="lg"
                  value={r.name}
                  onValueChange={(v) => onRow(section, r.key, { name: v })}
                  placeholder={w.name}
                  maxLength={COMPONENT_NAME_MAX + 10}
                  autoComplete="off"
                  aria-label={`${label}: name`}
                  invalid={!!nameErr}
                  aria-invalid={nameErr ? true : undefined}
                  aria-describedby={nameErr ? `${nameId}-err` : undefined}
                />
                {nameErr && (
                  <span id={`${nameId}-err`} className="text-sm leading-sm text-[color:var(--color-input-error-text)]">
                    {nameErr}
                  </span>
                )}
              </div>
              <div className="flex flex-col gap-2">
                <TextInput
                  id={amountId}
                  size="lg"
                  inputMode="decimal"
                  prefixText="$"
                  value={r.amount}
                  onValueChange={(v) => onRow(section, r.key, { amount: v })}
                  placeholder="Enter amount"
                  maxLength={16}
                  autoComplete="off"
                  aria-label={`${label}: amount`}
                  invalid={!!amountErr}
                  aria-invalid={amountErr ? true : undefined}
                  aria-describedby={amountErr ? `${amountId}-err` : undefined}
                />
                {amountErr && (
                  <span id={`${amountId}-err`} className="text-sm leading-sm text-[color:var(--color-input-error-text)]">
                    {amountErr}
                  </span>
                )}
              </div>
            </div>
            <IconButton
              hierarchy="secondary"
              size="md"
              icon={<Icon icon={MinusSignIcon} size={16} />}
              aria-label={`Remove ${label}`}
              onClick={() => onRemove(section, r.key)}
              className="mt-1 shrink-0 max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
            />
          </li>
        );
      })}
    </ul>
  );
}

function AddButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Button type="button" hierarchy="secondary" size="md" className={cn(TAP, "w-full")} iconLeading={<Icon icon={PlusSignIcon} size={16} />} onClick={onPress}>
      {label}
    </Button>
  );
}

// ── Add New Bank Account ─────────────────────────────────────────────────────

type BankForm = { name: string; balance: string; number: string; branch: string; address: string };
const EMPTY_BANK: BankForm = { name: "", balance: "", number: "", branch: "", address: "" };
const NUMBER_MAX = 34;
const BRANCH_MAX = 20;
const ADDRESS_MAX = 150;

/** What stops a new bank account: the four details it needs, a name no account has, numbers that read. */
export function bankProblemsOf(f: BankForm, names: readonly string[]): Partial<Record<keyof BankForm, string>> {
  const p: Partial<Record<keyof BankForm, string>> = {};
  const name = f.name.trim();
  if (!name) p.name = "Write the bank's name.";
  else if (name.length > ACCOUNT_NAME_MAX) p.name = `Up to ${ACCOUNT_NAME_MAX} characters.`;
  else if (names.some((n) => n.toLowerCase() === name.toLowerCase())) p.name = `There is already an account named “${name}”.`;
  if (f.balance.trim() && centsOf(f.balance) === null) p.balance = "Write an amount, like 10,000, or leave it empty.";
  const digits = f.number.replace(/[\s-]/g, "");
  if (!digits) p.number = "Write the account number.";
  else if (!/^\d{6,34}$/.test(digits)) p.number = "Use 6 to 34 digits, like 1234 1221 2112 3223.";
  if (!f.branch.trim()) p.branch = "Write the branch code.";
  else if (!/^[A-Za-z0-9-]{1,20}$/.test(f.branch.trim())) p.branch = "Use letters and digits, like 2477.";
  if (!f.address.trim()) p.address = "Write the branch address.";
  return p;
}

export function AddBankAccountDialog({ onClose, onAdded }: { onClose: () => void; onAdded: (name: string) => void }) {
  const { chart, types, save } = useAccounts();
  const today = useToday();
  const [form, setForm] = React.useState<BankForm>(EMPTY_BANK);
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const id = React.useId();
  const formRef = React.useRef<HTMLFormElement>(null);
  const problems = bankProblemsOf(
    form,
    (chart ?? []).map((a) => a.name),
  );
  const filled = !!(form.name.trim() && form.number.trim() && form.branch.trim() && form.address.trim());
  const ok = Object.keys(problems).length === 0;
  const show = (k: keyof BankForm) => (tried ? problems[k] : undefined);
  const set = (k: keyof BankForm, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!filled) return;
    setTried(true);
    if (!ok) {
      window.requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    if (!chart || !types || !today) return;
    const detail = "Cash and Cash Equivalents";
    const number = form.number.replace(/\s+/g, " ").trim();
    const f: AccountForm = {
      name: form.name.trim(),
      code: "",
      type: defaultTypeOf(detail, types),
      detail,
      description: `Account number ${number} · Branch code ${form.branch.trim()} · ${form.address.trim()}`.slice(0, 300),
      openingBalance: form.balance.trim(),
      openedOn: today,
      enabled: true,
    };
    const account = accountOfForm(f, chart);
    if (!save(account)) {
      setFailed(true);
      return;
    }
    onAdded(account.name);
  };

  const field = (
    k: keyof BankForm,
    label: string,
    placeholder: string,
    max: number,
    extra?: Partial<React.ComponentProps<typeof TextInput>>,
    hint?: string,
  ) => {
    const err = show(k);
    const fid = `${id}-${k}`;
    return (
      <Field label={label} htmlFor={fid} error={err} errorId={`${fid}-err`} hint={hint} hintId={hint ? `${fid}-hint` : undefined}>
        <TextInput
          id={fid}
          size="lg"
          value={form[k]}
          onValueChange={(v) => set(k, v)}
          placeholder={placeholder}
          maxLength={max}
          autoComplete="off"
          invalid={!!err}
          aria-invalid={err ? true : undefined}
          aria-describedby={err ? `${fid}-err` : hint ? `${fid}-hint` : undefined}
          {...extra}
        />
      </Field>
    );
  };

  return (
    <ModalFrame
      open
      onClose={onClose}
      title="Add New Bank Account"
      description="It goes into the Chart of Accounts as one of IDEEZA's bank accounts, and Edit Payroll picks it."
      size="sm"
      sheet
      footer={
        <div className="ml-auto flex flex-wrap items-center justify-end gap-6">
          <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClose}>
            Cancel
          </Button>
          <HeldButton type="submit" form={`${id}-form`} held={filled ? null : "Fill in the name, account number, branch code and branch address first."}>
            Add Now
          </HeldButton>
        </div>
      }
    >
      <form id={`${id}-form`} ref={formRef} onSubmit={submit} noValidate className="relative flex flex-col gap-8">
        {failed && <Banner tone="error">This browser&rsquo;s storage is full, so the account wasn&rsquo;t added.</Banner>}
        {field("name", "Name", "Enter bank name", ACCOUNT_NAME_MAX + 10)}
        {field("balance", "Initial Balance", "Enter initial balance", 16, { prefixText: "$", inputMode: "decimal" }, "Optional. What the account holds today.")}
        {field("number", "Account Number", "Enter account number", NUMBER_MAX + 10, { inputMode: "numeric" })}
        {field("branch", "Branch Code", "Enter branch code", BRANCH_MAX)}
        {field("address", "Branch Address", "Enter branch address", ADDRESS_MAX)}
      </form>
    </ModalFrame>
  );
}

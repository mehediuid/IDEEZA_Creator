"use client";

// Finance › Payroll › Employee Salaries › Edit Salary Details (Figma Super Admin V2 › Payroll, 6083:129740,
// frame 04), opened from a row's pencil, in the panel's own parts:
// - Who it is for (the Figma's never said) and from which payslip it counts: the first month not yet
//   paid (firstOpenMonthOf). Paid payslips stay as they were.
// - Salary Group (DS SelectMenu of the groups) and the "+" beside it (DS Tooltip "Add New Salary Group")
//   that opens Add New Salary Group over this dialog and comes back with the new group picked.
// - Annual CTC, with the Figma's line under it, moving with Basic Salary: type one and the other follows
//   (splitOf / ctcOnBasic). A new group keeps the CTC and splits it its own way.
// - Card 1, Salary Component · Monthly Amount · Annual Amount: Basic Salary (both editable, annual =
//   12 × monthly), "Earnings", Bonus (editable), the group's earnings locked (they come from the group; a
//   Basic Percent one says "50% of basic"), Cost to company in bold. Card 2, Deductions: the group's
//   deductions locked, Total Deductions, then Net Salary (the lead's addition: what the person is paid).
// - Cancel · Update, Update held until something changed and every figure is right; the page writes it
//   (withSalary) and says it in a toast with Undo.
// Words fixed from the Figma: "Cost to company" (it read "Cost To compnay"), "Earnings" (it read
// "Earning"); one money form, "$1,234.50" (it mixed "$500" and "$3333.33"); its line under Annual CTC
// keeps its words without the brackets.

import * as React from "react";
import { PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Banner, Button, ModalFrame, SelectMenu, TextInput } from "@/components/ideeza";
import { Field } from "@/components/projects/details/contributors/parts";
import { centsWords } from "@/lib/admin/journal";
import { ctcOnBasic, monthWords, splitOf, splitOnBasic, type Component, type SalaryEdit, type SalaryGroup } from "@/lib/admin/payroll";
import { amountText, centsOf, firstOpenMonthOf, worldOf, type EmployeeRow, type PayrollStore } from "@/lib/admin/payroll-actions";
import type { DayKey } from "@/lib/blog/date-range";
import { cn } from "@/lib/utils";
import { AddGroupDialog, HELD, TipIconButton, amountWords } from "./group-dialogs";
import { StaffCell, TAP } from "./payroll-parts";

/** The most a year's cost to company may be here (cents): a guard against a slip of the keys. */
export const CTC_MAX = 1_000_000_00;

/** When the edit was made (read in the Update handler, never while drawing). */
const stamp = () => Date.now();

type Texts = { ctc: string; basicM: string; basicA: string; bonusM: string; bonusA: string };

/** Cents a field holds; an empty bonus is none. */
const bonusOf = (t: string) => (t.trim() === "" ? 0 : centsOf(t));

/** What's wrong in the form, by field. */
export function salaryProblemsOf(t: Texts, group: SalaryGroup | null): Partial<Record<"group" | "ctc" | "basic" | "bonus", string>> {
  const p: Partial<Record<"group" | "ctc" | "basic" | "bonus", string>> = {};
  if (!group) p.group = "Pick a salary group.";
  const bonus = bonusOf(t.bonusM);
  if (bonus === null || bonusOf(t.bonusA) === null) p.bonus = "Type an amount, or 0 for none.";
  const ctc = centsOf(t.ctc);
  const basic = centsOf(t.basicM);
  if (ctc === null || ctc <= 0) p.ctc = "Type the Annual CTC.";
  else if (ctc > CTC_MAX) p.ctc = `Keep it to ${centsWords(CTC_MAX)} a year.`;
  if (basic === null || centsOf(t.basicA) === null) p.basic = "Type the basic salary.";
  else if (basic <= 0 && !p.ctc && group && bonus !== null) {
    const fixed = group.components.filter((c) => c.type === "earning" && c.value === "fixed").reduce((a, c) => a + c.amount, 0);
    p.ctc = `It has to be more than ${centsWords((fixed + bonus) * 12)}: the ${group.name} group's fixed allowances and the bonus for a year.`;
  } else if (basic > 0 && group && bonus !== null && splitOnBasic(basic, bonus, group).net <= 0) p.ctc = "The deductions take all of it. Raise the Annual CTC.";
  return p;
}

export function EditSalaryDialog({
  row,
  store,
  today,
  onSave,
  onCreateGroup,
  onAddComponent,
  onClose,
}: {
  row: EmployeeRow;
  store: PayrollStore;
  today: DayKey;
  /** False when the browser refused the write. */
  onSave: (edit: SalaryEdit) => boolean;
  /** The new group's id, or null when it wasn't saved. */
  onCreateGroup: (name: string, components: Component[]) => string | null;
  onAddComponent: (c: Component) => boolean;
  onClose: () => void;
}) {
  const uid = React.useId();
  const groups = worldOf(store).groups;
  const from = firstOpenMonthOf(store, row.employee.id, today);
  const [groupId, setGroupId] = React.useState<string>(row.group);
  const [t, setT] = React.useState<Texts>(() => ({
    ctc: amountText(row.ctc),
    basicM: amountText(row.basic),
    basicA: amountText(row.basic * 12),
    bonusM: amountText(row.bonus),
    bonusA: amountText(row.bonus * 12),
  }));
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [adding, setAdding] = React.useState(false);

  const group = groups.find((g) => g.id === groupId) ?? null;
  const bonus = bonusOf(t.bonusM);
  const basic = centsOf(t.basicM);
  const ctc = centsOf(t.ctc);
  const problems = salaryProblemsOf(t, group);
  const wrong = Object.keys(problems).length > 0;
  // On the CTC's month, so the Cost to company row is exactly a twelfth of the Annual CTC (no stray cent).
  const split = group && basic !== null && bonus !== null ? splitOnBasic(basic, bonus, group, ctc !== null ? Math.round(ctc / 12) : undefined) : null;
  const changed = groupId !== row.group || ctc !== row.ctc || bonus !== row.bonus;
  const shown = (k: keyof typeof problems) => (tried ? problems[k] : undefined);
  const reason = !changed ? "Change something first." : !tried && wrong ? (Object.values(problems)[0] ?? null) : null;

  // The fields move together: the one typed in keeps its words, the others follow.
  const onCtc = (v: string) => {
    const c = centsOf(v);
    const b = c !== null && group && bonus !== null ? splitOf(c, bonus, group).basic : null;
    setT((x) => ({ ...x, ctc: v, ...(b !== null ? { basicM: amountText(b), basicA: amountText(b * 12) } : {}) }));
  };
  const onBasic = (v: string, annual: boolean) => {
    const c = centsOf(v);
    const b = c === null ? null : annual ? Math.round(c / 12) : c;
    setT((x) => ({
      ...x,
      ...(annual ? { basicA: v } : { basicM: v }),
      ...(b !== null ? { [annual ? "basicM" : "basicA"]: amountText(annual ? b : b * 12) } : {}),
      ...(b !== null && group && bonus !== null ? { ctc: amountText(ctcOnBasic(b, bonus, group)) } : {}),
    }));
  };
  const onBonus = (v: string, annual: boolean) => {
    const c = bonusOf(v);
    const bo = c === null ? null : annual ? Math.round(c / 12) : c;
    setT((x) => ({
      ...x,
      ...(annual ? { bonusA: v } : { bonusM: v }),
      ...(bo !== null ? { [annual ? "bonusM" : "bonusA"]: amountText(annual ? bo : bo * 12) } : {}),
      ...(bo !== null && group && basic !== null ? { ctc: amountText(ctcOnBasic(basic, bo, group)) } : {}),
    }));
  };
  const onGroup = (id: string) => {
    setGroupId(id);
    const g = groups.find((x) => x.id === id) ?? null;
    if (!g || ctc === null || bonus === null) return;
    const b = splitOf(ctc, bonus, g).basic;
    setT((x) => ({ ...x, basicM: amountText(b), basicA: amountText(b * 12) }));
  };

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (wrong || !changed || ctc === null || bonus === null) return;
    if (!onSave({ employee: row.employee.id, from, group: groupId, ctc, bonus, at: stamp() })) setFailed(true);
  };

  const money = (cents: number) => <span className="whitespace-nowrap tabular-nums">{centsWords(cents)}</span>;
  const amountInput = (id: string, label: string, value: string, onChange: (v: string) => void, error: string | undefined, errId: string) => (
    <TextInput
      id={id}
      size="md"
      inputMode="decimal"
      prefixText="$"
      value={value}
      onValueChange={onChange}
      autoComplete="off"
      aria-label={label}
      invalid={!!error}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? errId : undefined}
    />
  );
  const lockedInput = (label: string, cents: number) => (
    <TextInput size="md" prefixText="$" value={centsWords(cents).replace(/^\$/, "")} disabled aria-label={label} title={centsWords(cents)} />
  );

  return (
    <>
      <ModalFrame
        open
        onClose={onClose}
        title="Edit Salary Details"
        description={`From the ${monthWords(from)} payslip. Paid payslips stay as they were.`}
        size="sm"
        sheet
        covered={adding}
        footer={
          <div className="flex w-full flex-col items-end gap-3">
            <div className="ml-auto flex flex-wrap items-center justify-end gap-6">
              <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClose}>
                Cancel
              </Button>
              <Button
                type="submit"
                form={`${uid}-form`}
                hierarchy="primary"
                size="md"
                className={cn(TAP, HELD)}
                aria-disabled={reason || (tried && wrong) ? true : undefined}
                aria-describedby={reason ? `${uid}-reason` : undefined}
              >
                Update
              </Button>
            </div>
            {reason && (
              <span id={`${uid}-reason`} className="text-right text-sm leading-sm text-text-secondary">
                {reason}
              </span>
            )}
          </div>
        }
      >
        <form id={`${uid}-form`} onSubmit={send} noValidate className="flex flex-col gap-8">
          {failed && <Banner tone="error">This browser&rsquo;s storage is full, so the salary wasn&rsquo;t saved.</Banner>}
          <div className="rounded-xl bg-bg-subtle px-6 py-5">
            <StaffCell name={row.employee.name} sub={`${row.designation} · ${row.department}`} />
          </div>

          <Field label="Salary Group" labelId={`${uid}-group-label`} error={shown("group")} errorId={`${uid}-group-err`}>
            <div className="flex items-start gap-4">
              <SelectMenu
                id={`${uid}-group`}
                ariaLabel="Salary Group"
                placeholder="Select Group"
                value={group ? groupId : null}
                onChange={onGroup}
                options={groups.map((g) => ({
                  value: g.id,
                  label: g.name,
                  sub: `${g.components.length} ${g.components.length === 1 ? "component" : "components"}`,
                }))}
                className="min-w-0 flex-1"
              />
              <TipIconButton
                hierarchy="secondary"
                size="lg"
                icon={
                  <span className="inline-flex text-[color:var(--color-icon-brand)]">
                    <Icon icon={PlusSignIcon} size={18} />
                  </span>
                }
                label="Add New Salary Group"
                tip="Add New Salary Group"
                onPress={() => setAdding(true)}
              />
            </div>
          </Field>

          <Field label="Annual CTC" htmlFor={`${uid}-ctc`} error={shown("ctc")} errorId={`${uid}-ctc-err`} hint="Cost to company value for the whole year.">
            <TextInput
              id={`${uid}-ctc`}
              size="lg"
              inputMode="decimal"
              prefixText="$"
              value={t.ctc}
              onValueChange={onCtc}
              placeholder="Enter Amount"
              autoComplete="off"
              invalid={!!shown("ctc")}
              aria-invalid={shown("ctc") ? true : undefined}
              aria-describedby={shown("ctc") ? `${uid}-ctc-err` : undefined}
            />
          </Field>

          {/* Card 1: what the person earns. */}
          <PayCard caption="Salary components" head="Salary Component">
            <tr>
              <th scope="row" className={NAME}>
                Basic Salary
              </th>
              <td className={CELL}>
                {amountInput(`${uid}-basic-m`, "Basic Salary, monthly amount", t.basicM, (v) => onBasic(v, false), shown("basic"), `${uid}-basic-err`)}
              </td>
              <td className={CELL}>
                {amountInput(`${uid}-basic-a`, "Basic Salary, annual amount", t.basicA, (v) => onBasic(v, true), shown("basic"), `${uid}-basic-err`)}
              </td>
            </tr>
            {shown("basic") && <ErrorRow id={`${uid}-basic-err`} words={shown("basic")!} />}
            <tr>
              <th
                scope="rowgroup"
                colSpan={3}
                className="border-t border-solid border-border-subtle px-6 pb-2 pt-5 text-left text-sm font-semibold leading-sm text-text-secondary"
              >
                Earnings
              </th>
            </tr>
            <tr>
              <th scope="row" className={NAME}>
                Bonus
                <span className="block text-sm font-regular leading-sm text-text-tertiary">Their own, on top of the group&rsquo;s</span>
              </th>
              <td className={CELL}>
                {amountInput(`${uid}-bonus-m`, "Bonus, monthly amount", t.bonusM, (v) => onBonus(v, false), shown("bonus"), `${uid}-bonus-err`)}
              </td>
              <td className={CELL}>
                {amountInput(`${uid}-bonus-a`, "Bonus, annual amount", t.bonusA, (v) => onBonus(v, true), shown("bonus"), `${uid}-bonus-err`)}
              </td>
            </tr>
            {shown("bonus") && <ErrorRow id={`${uid}-bonus-err`} words={shown("bonus")!} />}
            {(split?.earnings ?? group?.components.filter((c) => c.type === "earning").map((c) => ({ name: c.name, cents: 0, c })) ?? []).map((x) => (
              <tr key={x.name}>
                <th scope="row" className={NAME}>
                  {x.name}
                  {x.c.value === "percent" && <span className="block text-sm font-regular leading-sm text-text-tertiary">{amountWords(x.c)}</span>}
                </th>
                <td className={CELL}>{lockedInput(`${x.name}, monthly amount`, x.cents)}</td>
                <td className={CELL}>{lockedInput(`${x.name}, annual amount`, x.cents * 12)}</td>
              </tr>
            ))}
            <TotalRow label="Cost to company" monthly={split ? money(split.monthly) : DASH} annual={split ? money(split.monthly * 12) : DASH} />
          </PayCard>
          {group && (
            <p className="-mt-4 mb-0 text-sm leading-sm text-text-secondary">
              {`The allowances and deductions come from the ${group.name} group. Change them in Salary Groups Settings.`}
            </p>
          )}

          {/* Card 2: what comes off, and what is paid. */}
          <PayCard caption="Deductions" head="Deductions">
            {(split?.deductions ?? []).length === 0 && (
              <tr>
                <td colSpan={3} className="px-6 py-5 text-md leading-md text-text-secondary">
                  {group ? `The ${group.name} group has no deductions.` : "Pick a salary group to see its deductions."}
                </td>
              </tr>
            )}
            {(split?.deductions ?? []).map((x) => (
              <tr key={x.name}>
                <th scope="row" className={NAME}>
                  {x.name}
                  {x.c.value === "percent" && <span className="block text-sm font-regular leading-sm text-text-tertiary">{amountWords(x.c)}</span>}
                </th>
                <td className={CELL}>{lockedInput(`${x.name}, monthly amount`, x.cents)}</td>
                <td className={CELL}>{lockedInput(`${x.name}, annual amount`, x.cents * 12)}</td>
              </tr>
            ))}
            <TotalRow label="Total Deductions" monthly={split ? money(split.deducted) : DASH} annual={split ? money(split.deducted * 12) : DASH} />
            <TotalRow label="Net Salary" monthly={split ? money(split.net) : DASH} annual={split ? money(split.net * 12) : DASH} strong />
          </PayCard>
        </form>
      </ModalFrame>
      {adding && (
        <AddGroupDialog
          store={store}
          onClose={() => setAdding(false)}
          onAddComponent={onAddComponent}
          onCreate={(name, components) => {
            const id = onCreateGroup(name, components);
            if (!id) return false;
            setAdding(false);
            // The new group keeps the CTC and splits it its own way.
            const g: SalaryGroup = { id, name, components };
            setGroupId(id);
            if (ctc !== null && bonus !== null) {
              const b = splitOf(ctc, bonus, g).basic;
              setT((x) => ({ ...x, basicM: amountText(b), basicA: amountText(b * 12) }));
            }
            return true;
          }}
        />
      )}
    </>
  );
}

// ── The two cards ────────────────────────────────────────────────────────────

const DASH = <span className="text-text-tertiary">–</span>;
const NAME = "px-6 py-3 text-left align-middle text-md font-medium leading-md text-text-primary";
const CELL = "px-2 py-3 align-middle";

function PayCard({ caption, head, children }: { caption: string; head: string; children: React.ReactNode }) {
  const th = "px-6 py-4 text-left text-sm font-semibold leading-sm text-text-secondary";
  return (
    <div className="overflow-hidden rounded-xl border border-solid border-border-subtle">
      <table className="w-full table-fixed border-collapse">
        <caption className="sr-only">{caption}</caption>
        <colgroup>
          <col className="w-[38%]" />
          <col className="w-[31%]" />
          <col className="w-[31%]" />
        </colgroup>
        <thead className="bg-bg-subtle">
          <tr>
            <th scope="col" className={th}>
              {head}
            </th>
            <th scope="col" className={cn(th, "px-2")}>
              Monthly Amount
            </th>
            <th scope="col" className={cn(th, "px-2")}>
              Annual Amount
            </th>
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

function TotalRow({ label, monthly, annual, strong }: { label: string; monthly: React.ReactNode; annual: React.ReactNode; strong?: boolean }) {
  return (
    <tr className={cn("border-t border-solid border-border-subtle", strong && "bg-bg-subtle")}>
      <th scope="row" className="px-6 py-4 text-left text-md font-semibold leading-md text-text-primary">
        {label}
      </th>
      <td className="px-4 py-4 text-md font-semibold leading-md text-text-primary">{monthly}</td>
      <td className="px-4 py-4 text-md font-semibold leading-md text-text-primary">{annual}</td>
    </tr>
  );
}

function ErrorRow({ id, words }: { id: string; words: string }) {
  return (
    <tr>
      <td colSpan={3} className="px-6 pb-3">
        <span id={id} role="alert" className="text-sm leading-sm text-[color:var(--color-input-error-text)]">
          {words}
        </span>
      </td>
    </tr>
  );
}

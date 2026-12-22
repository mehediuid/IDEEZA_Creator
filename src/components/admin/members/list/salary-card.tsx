"use client";

// Add New Member / Edit Member Details › Salary Details (Figma part B frames 23–26 and 29, error state 24),
// in the panel's parts and on Payroll's own salary groups (Finance › Payroll › Salary Groups Settings):
// - Salary Group (DS SelectMenu of Payroll's groups) and the "+" beside it (DS Tooltip "Add New Salary
//   Group"), which opens Payroll's own Add New Salary Group dialog over this one.
// - Annual CTC, with the Figma's line under it ("Cost to company value for the whole year."). A new CTC
//   or group splits the year Payroll's way (the basic that makes it true, nothing left over).
// - Card 1, Salary Component · Monthly Amount · Annual Amount: Basic Salary (the month typed, the year
//   locked at 12 ×, as drawn), "Earnings", Bonus (month or year), the group's allowances locked (they
//   follow the basic), Special Allowance (what is left of the month: lib/admin/members-list.ts
//   salaryCardOf) as plain words, Cost to company. Less than nothing left says so under its row in the
//   error ink and holds Next / Update.
// - Card 2, Deductions: the group's deductions locked, Total Deductions.
// Words fixed from the Figma: "Earnings" (it read "Earning"), "Cost to company" (it read "Cost To
// compnay"), "Special Allowance can't be negative" (it read "Special Allowances cannot be negative"), one
// money form ("$1,234.50": it mixed "$120", "$ 2160.00" and "$ -270.00").

import * as React from "react";
import { PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { SelectMenu, TextInput } from "@/components/ideeza";
import { Field } from "@/components/projects/details/contributors/parts";
import { TipIconButton, amountWords } from "@/components/admin/finance/payroll/group-dialogs";
import { CTC_MAX } from "@/components/admin/finance/payroll/salary-dialog";
import { centsWords } from "@/lib/admin/journal";
import { amountText, centsOf } from "@/lib/admin/payroll-actions";
import type { SalaryGroup } from "@/lib/admin/payroll";
import { SPECIAL_ALLOWANCE, basicOfCtc, salaryCardOf, type SalaryCard } from "@/lib/admin/members-list";
import { cn } from "@/lib/utils";

export type SalaryTexts = { group: string | null; ctc: string; basic: string; bonusM: string; bonusA: string };
export const EMPTY_SALARY: SalaryTexts = { group: null, ctc: "", basic: "", bonusM: "", bonusA: "" };

/** Texts for a salary already set (cents). */
export const salaryTextsOf = (group: string, ctc: number, basic: number, bonus: number): SalaryTexts => ({
  group,
  ctc: amountText(ctc),
  basic: amountText(basic),
  bonusM: amountText(bonus),
  bonusA: amountText(bonus * 12),
});

export type SalaryRead = {
  group: SalaryGroup | null;
  ctc: number | null;
  basic: number | null;
  bonus: number | null;
  card: SalaryCard;
  problems: Partial<Record<"group" | "ctc" | "basic" | "bonus" | "special", string>>;
};

const bonusOf = (t: string) => (t.trim() === "" ? 0 : centsOf(t));

/** What the texts hold and what's wrong with them. */
export function readSalary(t: SalaryTexts, groups: readonly SalaryGroup[]): SalaryRead {
  const group = groups.find((g) => g.id === t.group) ?? null;
  const ctc = centsOf(t.ctc);
  const basic = centsOf(t.basic);
  const bonus = bonusOf(t.bonusM);
  const card = salaryCardOf(ctc, basic ?? 0, bonus ?? 0, group);
  const p: SalaryRead["problems"] = {};
  if (!group) p.group = "Pick a salary group.";
  if (ctc === null || ctc <= 0) p.ctc = "Type the Annual CTC.";
  else if (ctc > CTC_MAX) p.ctc = `Keep it to ${centsWords(CTC_MAX)} a year.`;
  if (basic === null || basic <= 0) p.basic = "Type the basic salary.";
  if (bonus === null || bonusOf(t.bonusA) === null) p.bonus = "Type an amount, or 0 for none.";
  if (!p.group && !p.ctc && !p.basic && !p.bonus && card.problem) {
    if (card.remainder < 0) p.special = card.problem;
    else p.ctc = card.problem;
  }
  return { group, ctc, basic, bonus, card, problems: p };
}

export function SalaryFields({
  texts,
  onTexts,
  groups,
  tried,
  onAddGroup,
}: {
  texts: SalaryTexts;
  onTexts: (t: SalaryTexts) => void;
  groups: readonly SalaryGroup[];
  /** Show the field errors (after a press of Next / Update). The negative Special Allowance always shows. */
  tried: boolean;
  onAddGroup: () => void;
}) {
  const uid = React.useId();
  const r = readSalary(texts, groups);
  const shown = (k: keyof SalaryRead["problems"]) => (tried || k === "special" ? r.problems[k] : undefined);

  // A new CTC or group splits the year Payroll's way; the basic and the bonus move only the Special Allowance.
  const resplit = (next: SalaryTexts) => {
    const g = groups.find((x) => x.id === next.group) ?? null;
    const c = centsOf(next.ctc);
    const b = bonusOf(next.bonusM);
    if (!g || c === null || c <= 0 || b === null) return next;
    return { ...next, basic: amountText(basicOfCtc(c, b, g)) };
  };
  const onBonus = (v: string, annual: boolean) => {
    const c = bonusOf(v);
    const m = c === null ? null : annual ? Math.round(c / 12) : c;
    onTexts({
      ...texts,
      ...(annual ? { bonusA: v } : { bonusM: v }),
      ...(m !== null ? { [annual ? "bonusM" : "bonusA"]: amountText(annual ? m : m * 12) } : {}),
    });
  };

  const money = (cents: number) => <span className="whitespace-nowrap tabular-nums">{centsWords(cents)}</span>;
  const input = (id: string, label: string, value: string, onChange: (v: string) => void, error?: string) => (
    <TextInput
      id={id}
      size="md"
      inputMode="decimal"
      prefixText="$"
      value={value}
      onValueChange={onChange}
      placeholder="Enter Amount"
      autoComplete="off"
      aria-label={label}
      invalid={!!error}
      aria-invalid={error ? true : undefined}
    />
  );
  const locked = (label: string, cents: number) => (
    <TextInput size="md" prefixText="$" value={centsWords(cents).replace(/^\$/, "")} disabled aria-label={label} title={centsWords(cents)} />
  );
  const c = r.card;
  const ready = !!r.group && r.ctc !== null && r.basic !== null;

  return (
    <div className="flex flex-col gap-8">
      <Field label="Salary Group" labelId={`${uid}-group-label`} error={shown("group")} errorId={`${uid}-group-err`}>
        <div className="flex items-start gap-4">
          <SelectMenu
            ariaLabel="Salary Group"
            placeholder="Select Group"
            value={r.group ? r.group.id : null}
            onChange={(id) => onTexts(resplit({ ...texts, group: id }))}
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
            onPress={onAddGroup}
          />
        </div>
      </Field>

      <Field label="Annual CTC" htmlFor={`${uid}-ctc`} error={shown("ctc")} errorId={`${uid}-ctc-err`} hint="Cost to company value for the whole year.">
        <TextInput
          id={`${uid}-ctc`}
          size="lg"
          inputMode="decimal"
          prefixText="$"
          value={texts.ctc}
          onValueChange={(v) => onTexts(resplit({ ...texts, ctc: v }))}
          placeholder="Enter Amount"
          autoComplete="off"
          invalid={!!shown("ctc")}
          aria-invalid={shown("ctc") ? true : undefined}
          aria-describedby={shown("ctc") ? `${uid}-ctc-err` : undefined}
        />
      </Field>

      <PayCard caption="Salary components" head="Salary Component">
        <tr>
          <th scope="row" className={NAME}>
            Basic Salary
          </th>
          <td className={CELL}>{input(`${uid}-basic`, "Basic Salary, monthly amount", texts.basic, (v) => onTexts({ ...texts, basic: v }), shown("basic"))}</td>
          <td className={CELL}>{locked("Basic Salary, annual amount", (r.basic ?? 0) * 12)}</td>
        </tr>
        {shown("basic") && <ErrorRow words={shown("basic")!} />}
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
          </th>
          <td className={CELL}>{input(`${uid}-bonus-m`, "Bonus, monthly amount", texts.bonusM, (v) => onBonus(v, false), shown("bonus"))}</td>
          <td className={CELL}>{input(`${uid}-bonus-a`, "Bonus, annual amount", texts.bonusA, (v) => onBonus(v, true), shown("bonus"))}</td>
        </tr>
        {shown("bonus") && <ErrorRow words={shown("bonus")!} />}
        {c.earnings.map((x) => (
          <tr key={x.name}>
            <th scope="row" className={NAME}>
              {x.name}
              {x.c.value === "percent" && <span className="block text-sm font-regular leading-sm text-text-tertiary">{amountWords(x.c)}</span>}
            </th>
            <td className={CELL}>{locked(`${x.name}, monthly amount`, x.cents)}</td>
            <td className={CELL}>{locked(`${x.name}, annual amount`, x.cents * 12)}</td>
          </tr>
        ))}
        <tr>
          <th scope="row" className={NAME}>
            {SPECIAL_ALLOWANCE}
            <span className="block text-sm font-regular leading-sm text-text-tertiary">What is left of the month</span>
          </th>
          <td className={cn(CELL, "px-4 text-md leading-md", shown("special") ? "text-[color:var(--color-input-error-text)]" : "text-text-primary")}>
            {ready ? money(c.special) : DASH}
          </td>
          <td className={cn(CELL, "px-4 text-md leading-md", shown("special") ? "text-[color:var(--color-input-error-text)]" : "text-text-primary")}>
            {ready ? money(c.special * 12) : DASH}
          </td>
        </tr>
        {shown("special") && <ErrorRow words={shown("special")!} />}
        <TotalRow label="Cost to company" monthly={r.ctc !== null ? money(c.month) : DASH} annual={r.ctc !== null ? money(c.month * 12) : DASH} />
      </PayCard>
      {r.group && (
        <p className="-mt-4 mb-0 text-sm leading-sm text-text-secondary">{`The allowances and deductions come from the ${r.group.name} group. Change them in Finance › Payroll › Salary Groups Settings.`}</p>
      )}

      <PayCard caption="Deductions" head="Deductions">
        {c.deductions.length === 0 && (
          <tr>
            <td colSpan={3} className="px-6 py-5 text-md leading-md text-text-secondary">
              {r.group ? `The ${r.group.name} group has no deductions.` : "Pick a salary group to see its deductions."}
            </td>
          </tr>
        )}
        {c.deductions.map((x) => (
          <tr key={x.name}>
            <th scope="row" className={NAME}>
              {x.name}
              {x.c.value === "percent" && <span className="block text-sm font-regular leading-sm text-text-tertiary">{amountWords(x.c)}</span>}
            </th>
            <td className={CELL}>{locked(`${x.name}, monthly amount`, x.cents)}</td>
            <td className={CELL}>{locked(`${x.name}, annual amount`, x.cents * 12)}</td>
          </tr>
        ))}
        <TotalRow label="Total Deductions" monthly={ready ? money(c.deducted) : DASH} annual={ready ? money(c.deducted * 12) : DASH} />
      </PayCard>
    </div>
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

function TotalRow({ label, monthly, annual }: { label: string; monthly: React.ReactNode; annual: React.ReactNode }) {
  return (
    <tr className="border-t border-solid border-border-subtle">
      <th scope="row" className="px-6 py-4 text-left text-md font-semibold leading-md text-text-primary">
        {label}
      </th>
      <td className="px-4 py-4 text-md font-semibold leading-md text-text-primary">{monthly}</td>
      <td className="px-4 py-4 text-md font-semibold leading-md text-text-primary">{annual}</td>
    </tr>
  );
}

function ErrorRow({ words }: { words: string }) {
  return (
    <tr>
      <td colSpan={3} className="px-6 pb-3">
        <span role="alert" className="text-sm leading-sm text-[color:var(--color-input-error-text)]">
          {words}
        </span>
      </td>
    </tr>
  );
}

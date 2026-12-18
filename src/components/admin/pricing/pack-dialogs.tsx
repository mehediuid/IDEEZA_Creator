"use client";

// The AI Credits page's two dialogs (Figma AI Credit System):
// - PackDialog: "Create new credit pack" / "Edit credit pack": Pack name, Pack price, Validity
//   (months), Base credits, Bonus credits, the Total credits box, what the pack costs with each plan's
//   discount (the Figma's discount list), and a warning when a credit in the pack costs more than a
//   custom amount's. Cancel · Create new pack / Save changes.
// - DiscountsDialog: "Manage credit purchase discounts": the share off each paid plan takes on credits,
//   monthly and yearly, each with the Figma's "Preview: 100 credits = …" line, and the Activate switch
//   ("A plan with 0% has no discount"). Cancel · Save changes.

import * as React from "react";
import { Banner, Button, ModalFrame, TextInput, Toggle } from "@/components/ideeza";
import { Field } from "@/components/projects/details/contributors/parts";
import {
  CYCLES,
  CYCLE_WORD,
  DISCOUNT_TIERS,
  EMPTY_PACK,
  VALIDITY_MAX,
  count,
  discountError,
  discountPreview,
  formTotal,
  moneyOf,
  packErrors,
  packFormOf,
  packFrom,
  perCredit,
  planIn,
  price2,
  wholeOf,
  type AdminPack,
  type CreditSettings,
  type Cycle,
  type DiscountTier,
  type Discounts,
  type PackForm,
} from "@/lib/admin/pricing";
import { cn } from "@/lib/utils";
import { Foot, HELD, STORAGE_FULL, TAP } from "./pricing-parts";
import { useAdminPricing } from "./use-admin-pricing";

/** The plans' names as the admin set them (Plan & Pricing). */
function usePlanName() {
  const { store } = useAdminPricing();
  return (t: DiscountTier) => (store ? planIn(store, t).name : t);
}

// ── A pack ───────────────────────────────────────────────────────────────────

export function PackDialog({
  editing,
  credits,
  onSave,
  onClose,
}: {
  editing: AdminPack | null;
  credits: CreditSettings;
  onSave: (p: AdminPack) => boolean;
  onClose: () => void;
}) {
  const [form, setForm] = React.useState<PackForm>(() => (editing ? packFormOf(editing) : EMPTY_PACK));
  const [touched, setTouched] = React.useState<Partial<Record<keyof PackForm, boolean>>>({});
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const nameOf = usePlanName();
  const id = React.useId();
  const list = credits.packs.list;
  const errors = packErrors(form, list, editing?.id ?? null);
  const ok = Object.keys(errors).length === 0;
  const shown = (k: keyof PackForm) => (tried || touched[k] ? errors[k] : undefined);
  const set = (k: keyof PackForm, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const total = formTotal(form);
  const price = moneyOf(form.price);
  const firstMissing = !ok ? (Object.entries(errors).find(([k]) => !shown(k as keyof PackForm))?.[1] ?? null) : null;
  const customEach = 1 / credits.usdRate;
  const dearer = ok && price !== null && total > 0 && credits.custom.on && perCredit({ price, base: total, bonus: 0 }) > customEach;

  const field = (k: keyof PackForm, label: string, extra: Partial<React.ComponentProps<typeof TextInput>> & { hint?: string } = {}) => {
    const { hint, ...rest } = extra;
    return (
      <Field label={label} htmlFor={`${id}-${k}`} error={shown(k)} errorId={`${id}-${k}-err`} hint={hint}>
        <TextInput
          id={`${id}-${k}`}
          size="lg"
          value={form[k]}
          onValueChange={(v) => set(k, v)}
          onBlur={() => setTouched((t) => ({ ...t, [k]: true }))}
          autoComplete="off"
          invalid={!!shown(k)}
          aria-invalid={!!shown(k) || undefined}
          aria-describedby={shown(k) ? `${id}-${k}-err` : undefined}
          {...rest}
        />
      </Field>
    );
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!ok) return;
    if (!onSave(packFrom(form, list, editing))) setFailed(true);
  };

  return (
    <ModalFrame
      open
      onClose={onClose}
      title={editing ? "Edit credit pack" : "Create new credit pack"}
      description={editing ? `What the ${editing.name} pack costs and gives.` : "A set amount of credits people can buy on Plan & pricing › Credits."}
      size="md"
      sheet
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-8 [container-type:inline-size]">
        {failed && <Banner tone="error">{STORAGE_FULL}</Banner>}
        <div className="grid grid-cols-1 gap-8 [@container(min-width:480px)]:grid-cols-2">
          {field("name", "Pack name", { maxLength: 40, hint: "For example Starter, Pro or Power." })}
          {field("price", "Pack price", { prefixText: "$", inputMode: "decimal" })}
          {field("validity", "Validity", { inputMode: "numeric", suffix: "Months", hint: `How long the credits last, 1 to ${VALIDITY_MAX} months.` })}
          {field("base", "Base credits", { inputMode: "numeric", suffix: "Credits" })}
          {field("bonus", "Bonus credits", { inputMode: "numeric", suffix: "Credits", hint: "Extra credits on top. Leave it empty for none." })}
          <div className="flex flex-col justify-end">
            <div role="status" aria-live="polite" className="flex items-center justify-between gap-6 rounded-xl bg-bg-subtle px-8 py-6">
              <span className="text-md leading-md text-text-secondary">Total credits</span>
              <span className="text-xl font-semibold leading-xl text-text-primary tabular-nums">{count(total)}</span>
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-5">
          <span className="text-lg font-semibold leading-lg text-text-primary">With a plan&rsquo;s discount</span>
          {price === null ? (
            <p className="m-0 text-md leading-md text-text-secondary">Type a pack price to see what each plan pays.</p>
          ) : credits.discounts.on ? (
            <ul role="list" className="m-0 flex list-none flex-col p-0">
              {DISCOUNT_TIERS.map((t, i) => {
                const d = credits.discounts.table[t];
                const at = (pct: number) => price2(price * (1 - pct / 100));
                return (
                  <li key={t} className={cn("flex flex-wrap items-baseline justify-between gap-6 py-4 text-md leading-md", i > 0 && "border-t border-solid border-border-subtle")}>
                    <span className="text-text-primary">{nameOf(t)}</span>
                    <span className="text-text-secondary tabular-nums">
                      {d.monthly === 0 && d.yearly === 0 ? `${at(0)}, no discount` : `${at(d.monthly)} monthly (${d.monthly}% off) · ${at(d.yearly)} yearly (${d.yearly}% off)`}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="m-0 text-md leading-md text-text-secondary">{`Plan discounts on credits are off, so every plan pays ${price2(price)}.`}</p>
          )}
        </div>
        {dearer && (
          <Banner tone="attention">{`A credit in this pack costs ${price2(perCredit({ price: price!, base: total, bonus: 0 }))}, more than a custom amount's ${price2(customEach)}. People would buy a custom amount instead.`}</Banner>
        )}
        <div className="flex flex-col items-end gap-3">
          <Foot>
            <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" hierarchy="primary" size="md" className={cn(TAP, HELD)} aria-disabled={!ok || undefined} aria-describedby={firstMissing ? `${id}-reason` : undefined}>
              {editing ? "Save changes" : "Create new pack"}
            </Button>
          </Foot>
          {firstMissing && (
            <span id={`${id}-reason`} className="text-right text-sm leading-sm text-text-secondary">
              {firstMissing}
            </span>
          )}
        </div>
      </form>
    </ModalFrame>
  );
}

// ── Plan discounts ───────────────────────────────────────────────────────────

type DiscountForm = Record<DiscountTier, Record<Cycle, string>>;

export function DiscountsDialog({
  credits,
  onSave,
  onClose,
}: {
  credits: CreditSettings;
  onSave: (d: CreditSettings["discounts"]) => boolean;
  onClose: () => void;
}) {
  const [on, setOn] = React.useState(credits.discounts.on);
  const [form, setForm] = React.useState<DiscountForm>(() => {
    const f = {} as DiscountForm;
    for (const t of DISCOUNT_TIERS) f[t] = { monthly: String(credits.discounts.table[t].monthly), yearly: String(credits.discounts.table[t].yearly) };
    return f;
  });
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const nameOf = usePlanName();
  const id = React.useId();
  const errorOf = (t: DiscountTier, c: Cycle) => discountError(form[t][c]);
  const ok = DISCOUNT_TIERS.every((t) => CYCLES.every((c) => !errorOf(t, c)));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!ok) return;
    const table = {} as Discounts;
    for (const t of DISCOUNT_TIERS) table[t] = { monthly: wholeOf(form[t].monthly) ?? 0, yearly: wholeOf(form[t].yearly) ?? 0 };
    if (!onSave({ on, table })) setFailed(true);
  };

  return (
    <ModalFrame open onClose={onClose} title="Manage credit purchase discounts" description="The share off credits that people on a paid plan get when they buy them." size="md" sheet>
      <form onSubmit={submit} noValidate className="flex flex-col gap-8 [container-type:inline-size]">
        {failed && <Banner tone="error">{STORAGE_FULL}</Banner>}
        <div className="flex items-center justify-between gap-6">
          <span className="flex flex-col gap-1">
            <span className="text-lg font-semibold leading-lg text-text-primary">Activate</span>
            <span className="text-sm leading-sm text-text-secondary">A plan with 0% has no discount.</span>
          </span>
          <span className={cn("inline-flex items-center", TAP)}>
            <Toggle checked={on} aria-label="Plan discounts on credits" onChange={() => setOn((v) => !v)} />
          </span>
        </div>
        <div className={cn("flex flex-col", !on && "opacity-[var(--opacity-disabled)]")}>
          {DISCOUNT_TIERS.map((t, i) => (
            <div key={t} role="group" aria-labelledby={`${id}-${t}`} className={cn("flex min-w-0 flex-col gap-4 py-6", i > 0 && "border-t border-solid border-border-subtle")}>
              <span id={`${id}-${t}`} className="text-md font-semibold leading-md text-text-primary">
                {nameOf(t)}
              </span>
              <div className="grid grid-cols-1 gap-6 [@container(min-width:480px)]:grid-cols-2">
                {CYCLES.map((c) => {
                  const raw = errorOf(t, c);
                  const err = tried || form[t][c].trim() ? raw : null;
                  const pct = wholeOf(form[t][c]);
                  return (
                    <Field
                      key={c}
                      label={CYCLE_WORD[c]}
                      htmlFor={`${id}-${t}-${c}`}
                      error={err ?? undefined}
                      errorId={`${id}-${t}-${c}-err`}
                      hint={pct !== null && !err ? `Preview: ${discountPreview(pct, credits.usdRate)}` : undefined}
                    >
                      <TextInput
                        id={`${id}-${t}-${c}`}
                        size="lg"
                        inputMode="numeric"
                        disabled={!on}
                        value={form[t][c]}
                        onValueChange={(v) => setForm((f) => ({ ...f, [t]: { ...f[t], [c]: v } }))}
                        suffix="%"
                        autoComplete="off"
                        invalid={!!err}
                        aria-invalid={!!err || undefined}
                        aria-describedby={err ? `${id}-${t}-${c}-err` : undefined}
                      />
                    </Field>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        <Foot>
          <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" hierarchy="primary" size="md" className={cn(TAP, HELD)} aria-disabled={!ok || undefined}>
            Save changes
          </Button>
        </Foot>
      </form>
    </ModalFrame>
  );
}

"use client";

// Billing Address on the payment page (plan B17, E17): Email Address, Country, Postal Code,
// Save. One record with Settings › Plan & pricing › Billing details (lib/account/billing-details):
// it opens filled from there (an empty email or country from the signed-in account) and Save
// writes it back there, so every invoice prints it too. The postcode and the country are the
// last lines of Settings' Address (lib/freelance/pay.ts).

import * as React from "react";
import { Button, SelectMenu, TextInput, type SelectOption } from "@/components/ideeza";
import { COUNTRIES } from "@/lib/account/countries";
import { useAuth } from "@/lib/account/auth";
import { billingErrors, saveBilling, useBillingDetails } from "@/lib/account/billing-details";
import { billingAddressOf, billingWithAddress, postalProblem, type BillingAddress } from "@/lib/freelance/pay";

const COUNTRY_OPTIONS: SelectOption[] = COUNTRIES.map((c) => ({ value: c.code, label: c.name }));

type Errors = Partial<Record<keyof BillingAddress, string>>;

/** The form's value (the stored address until something is typed), its errors and Save. */
export function useBillingAddress() {
  const details = useBillingDetails();
  const { account } = useAuth();
  const stored = billingAddressOf(details, account ? { email: account.email, country: account.country } : null);
  const [draft, setDraft] = React.useState<BillingAddress | null>(null);
  const [errors, setErrors] = React.useState<Errors>({});
  const [status, setStatus] = React.useState<"saved" | "failed" | null>(null);
  const value = draft ?? stored;

  const set = (k: keyof BillingAddress) => (v: string) => {
    setDraft({ ...value, [k]: v });
    setErrors((e) => ({ ...e, [k]: undefined }));
    setStatus(null);
  };

  /** Checks and saves; false (with the errors shown) when it can't. */
  const save = (): boolean => {
    const next: Errors = {};
    const email = billingErrors({ ...details, email: value.email }).email;
    if (email) next.email = email;
    const postal = postalProblem(value.postalCode);
    if (postal) next.postalCode = postal;
    setErrors(next);
    if (Object.keys(next).length) return false;
    if (!saveBilling(billingWithAddress(details, value))) {
      setStatus("failed");
      return false;
    }
    setDraft(null);
    setStatus("saved");
    return true;
  };

  return { value, set, errors, status, save };
}

export type BillingForm = ReturnType<typeof useBillingAddress>;

/** The fields; `action` is the Save button under them. */
export function BillingAddressFields({ form, action }: { form: BillingForm; action: React.ReactNode }) {
  const ids = { title: React.useId(), email: React.useId(), country: React.useId(), postal: React.useId() };
  const { value, set, errors, status } = form;
  const help = (id: string, text?: string) =>
    text ? (
      <span id={`${id}-help`} className="text-sm leading-sm text-text-error">
        {text}
      </span>
    ) : null;
  return (
    <section aria-labelledby={ids.title} className="flex flex-col gap-[16px]">
      <h2 id={ids.title} className="m-0 text-xl font-semibold leading-xl text-text-primary">
        Billing Address
      </h2>
      <div className="flex min-w-0 flex-col gap-[6px]">
        <label htmlFor={ids.email} className="text-md font-medium leading-md text-text-primary">
          Email Address
        </label>
        <TextInput
          id={ids.email}
          size="lg"
          type="email"
          autoComplete="email"
          value={value.email}
          onValueChange={set("email")}
          invalid={!!errors.email}
          aria-invalid={!!errors.email || undefined}
          aria-describedby={errors.email ? `${ids.email}-help` : undefined}
        />
        {help(ids.email, errors.email)}
      </div>
      <div className="grid grid-cols-1 gap-[16px] [@container(min-width:560px)]:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-[6px]">
          <label htmlFor={ids.country} className="text-md font-medium leading-md text-text-primary">
            Country
          </label>
          <SelectMenu id={ids.country} ariaLabel="Country" placeholder="Choose a country" value={value.country || null} onChange={set("country")} options={COUNTRY_OPTIONS} />
        </div>
        <div className="flex min-w-0 flex-col gap-[6px]">
          <label htmlFor={ids.postal} className="text-md font-medium leading-md text-text-primary">
            Postal Code
          </label>
          <TextInput
            id={ids.postal}
            size="lg"
            autoComplete="postal-code"
            value={value.postalCode}
            onValueChange={set("postalCode")}
            invalid={!!errors.postalCode}
            aria-invalid={!!errors.postalCode || undefined}
            aria-describedby={errors.postalCode ? `${ids.postal}-help` : undefined}
          />
          {help(ids.postal, errors.postalCode)}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-[12px]">
        {action}
        {status === "saved" && (
          <p role="status" className="m-0 text-sm leading-sm text-text-success">
            Saved to your billing details in Settings.
          </p>
        )}
        {status === "failed" && (
          <p role="alert" className="m-0 text-sm leading-sm text-text-error">
            This browser couldn&apos;t save it (storage is full or blocked).
          </p>
        )}
      </div>
    </section>
  );
}

/** The payment page's own Billing Address, with its Save. */
export function BillingAddress() {
  const form = useBillingAddress();
  return (
    <BillingAddressFields
      form={form}
      action={
        <Button hierarchy="secondary" size="lg" onClick={() => form.save()}>
          Save
        </Button>
      }
    />
  );
}

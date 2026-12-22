"use client";

// Review Verification's papers (Figma Super Admin V2 › Members, part C frames 51–66), each step's panel:
// - Offer Letter ("Review & Accept Offer Letter") and Identity Verification (KYC): read only, what the person
//   accepted and what the identity check found (the Figma's Verification Provider · ID · Type · Completed ·
//   Risk Level · Result).
// - NDA Review & Sign, Trial Agreement, Government Issued ID (front and back), Utility Bill Submission, Photo
//   Submission: the paper they sent. These are sample papers drawn here, plain cards that say "Sample
//   document": a prototype never shows a real-looking ID or bill.
// - Payment Details: Payment Information as the Figma lists it per method, with copy buttons on the SWIFT
//   code and account number; Edit opens "Edit Payment Details" in place (Direct Bank · PayPal · Payoneer as
//   radio cards, the bank's fields or the e-mail) and Update keeps it, said in a toast with Undo.
// Words fixed from the Figma: "e.g." (it read "eg:"), "IFSC / SWIFT Code" (it read "IFSC/ SWIFT Code*").

import * as React from "react";
import { Copy01Icon, Download04Icon, File02Icon, Image01Icon, UserIcon, IdIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Avatar, Button, IconButton, TextInput } from "@/components/ideeza";
import { Facts } from "@/components/freelance/kit";
import { usePostToast } from "@/components/innovations/toast";
import { Field } from "@/components/projects/details/contributors/parts";
import { PickField } from "@/components/admin/finance/journal/pick-field";
import { TipIconButton } from "@/components/admin/finance/payroll/group-dialogs";
import { COUNTRIES } from "@/lib/account/countries";
import { dayKey } from "@/lib/blog/date-range";
import { centsWords } from "@/lib/admin/journal";
import { dayWords } from "@/lib/admin/payroll-actions";
import { clockOf, nowMinutes } from "@/lib/admin/work-day";
import { EMAIL_RE, PAYOUT_WORD, nameOf, type Candidate, type Payout, type PayoutMethod, type Step } from "@/lib/admin/staff-members";
import { cn } from "@/lib/utils";
import { TAP } from "../list/list-parts";

/** A moment in the panel's words: "8-Sep-2099, 3:05 pm". */
export const momentWords = (at: number) => `${dayWords(dayKey(at))}, ${clockOf(nowMinutes(at))}`;

// ── A sample paper ───────────────────────────────────────────────────────────

function SamplePaper({ title, file, icon, kind = "doc" }: { title: string; file?: string; icon: typeof File02Icon; kind?: "doc" | "picture" }) {
  const lines = kind === "doc" ? [92, 100, 84, 96, 60] : [70, 48];
  return (
    <figure className="m-0 flex flex-col gap-3">
      <div
        className={cn(
          "flex flex-col justify-between gap-6 rounded-xl border border-solid border-border-subtle bg-bg-subtle px-8 py-8",
          kind === "doc" ? "aspect-[4/3] max-h-[280px]" : "aspect-[16/10] max-h-[240px]",
        )}
      >
        <div className="flex items-center gap-4">
          <span className="inline-flex size-[40px] shrink-0 items-center justify-center rounded-lg bg-bg-surface text-[color:var(--color-icon-secondary)]">
            <Icon icon={icon} size={20} />
          </span>
          <span className="min-w-0 flex-1 text-md font-medium leading-md text-text-primary">{title}</span>
          <span className="shrink-0 rounded-md border border-solid border-border-subtle bg-bg-surface px-3 py-1 text-xs leading-xs text-text-secondary">
            Sample document
          </span>
        </div>
        <div aria-hidden className="flex flex-col gap-3">
          {lines.map((w, i) => (
            <span key={i} className="block h-[8px] rounded-full bg-[var(--color-border-subtle)]" style={{ width: `${w}%` }} />
          ))}
        </div>
      </div>
      {file && (
        <figcaption className="flex flex-wrap items-center justify-between gap-4">
          <span className="inline-flex min-w-0 items-center gap-3 text-md leading-md text-text-primary">
            <Icon icon={File02Icon} size={16} />
            <span className="truncate">{file}</span>
          </span>
          <TipIconButton
            hierarchy="secondary"
            size="lg"
            icon={<Icon icon={Download04Icon} size={18} />}
            label={`Download ${file}`}
            held="A sample paper: there is no file to download."
            onPress={() => {}}
          />
        </figcaption>
      )}
    </figure>
  );
}

// ── The panels ───────────────────────────────────────────────────────────────

export const PANEL_TITLE: Record<Step, string> = {
  offer: "Review & Accept Offer Letter",
  kyc: "Identity Verification (KYC)",
  agreement: "NDA Review & Sign",
  trial: "Trial Agreement",
  id: "Government Issued ID",
  utility: "Utility Bill Submission",
  photo: "Photo Submission",
  payment: "Payment Information",
};

/** The paper itself: what the admin reads before approving. */
export function PaperBody({ step, c, sentAt, acceptedAt }: { step: Step; c: Candidate; sentAt: number; acceptedAt: number }) {
  const n = Number(c.id.replace(/\D/g, "")) || 1;
  switch (step) {
    case "offer":
      return (
        <div className="flex flex-col gap-6">
          <SamplePaper title="Offer Letter" file="IDEEZA_Offer_Letter.pdf" icon={File02Icon} />
          <Facts
            rows={[
              ["Designation", c.designation],
              ["Department", c.departments.join(", ") || "—"],
              ["Employee type", c.employeeType],
              [
                c.paidType === "Hourly" ? "Hourly Rate" : "Annual CTC",
                c.paidType === "Hourly" ? `$${c.hourlyRate ?? 0} an hour` : c.salary ? centsWords(c.salary.ctc) : "Not set yet",
              ],
              ["Joining Date", dayWords(c.joining)],
              ["Accepted", momentWords(acceptedAt)],
            ]}
          />
        </div>
      );
    case "kyc":
      return (
        <Facts
          rows={[
            ["Verification Provider", "IDEEZA identity check (sample)"],
            ["Verification ID", `KYC-${String(480000 + n * 1373).padStart(7, "0")}`],
            ["Verification Type", "Government ID and selfie"],
            ["Completed", momentWords(acceptedAt)],
            ["Risk Level", "Low"],
            ["Result", "Passed"],
          ]}
        />
      );
    case "agreement":
      return <SamplePaper title="Non-Disclosure Agreement" file="IDEEZA_NDA_Agreement.pdf" icon={File02Icon} />;
    case "trial":
      return (
        <div className="flex flex-col gap-6">
          <SamplePaper title="Trial Agreement" file="Trial_Agreement.pdf" icon={File02Icon} />
          {c.papers.trial && <Facts rows={[["Trial Period", `${dayWords(c.papers.trial.from)} to ${dayWords(c.papers.trial.to)}`]]} />}
        </div>
      );
    case "id":
      return (
        <div className="grid grid-cols-1 gap-6 [@container(min-width:560px)]:grid-cols-2">
          <SamplePaper title="NID Front Side" icon={IdIcon} kind="picture" />
          <SamplePaper title="NID Back Side" icon={IdIcon} kind="picture" />
        </div>
      );
    case "utility":
      return <SamplePaper title="Electricity Bill" file="Electricity_Bill.pdf" icon={Image01Icon} />;
    case "photo":
      return (
        <div className="flex items-center gap-6 rounded-xl border border-solid border-border-subtle bg-bg-subtle px-8 py-8">
          <Avatar size="xl" initials={`${c.firstName[0] ?? ""}${c.lastName[0] ?? ""}`} />
          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-md font-medium leading-md text-text-primary">Photo of {nameOf(c)}</span>
            <span className="text-sm leading-sm text-text-secondary">Sample document · sent {momentWords(sentAt)}</span>
          </div>
          <span className="ml-auto inline-flex text-[color:var(--color-icon-secondary)]">
            <Icon icon={UserIcon} size={20} />
          </span>
        </div>
      );
    default:
      return null;
  }
}

// ── Payment Details ──────────────────────────────────────────────────────────

const BANKS = ["Sonali Bank", "Dutch-Bangla Bank", "BRAC Bank", "Eastern Bank", "City Bank", "Prime Bank", "Islami Bank Bangladesh", "Mutual Trust Bank"];
const CURRENCIES: readonly [string, string][] = [
  ["BDT", "Bangladeshi Taka"],
  ["USD", "US Dollar"],
  ["EUR", "Euro"],
  ["GBP", "British Pound"],
  ["INR", "Indian Rupee"],
  ["AED", "UAE Dirham"],
  ["SGD", "Singapore Dollar"],
  ["CAD", "Canadian Dollar"],
];
const COUNTRY_OPTIONS = COUNTRIES.map((c) => ({ value: c.name, label: c.name }));
const BANK_OPTIONS = BANKS.map((b) => ({ value: b, label: b }));
const CURRENCY_OPTIONS = CURRENCIES.map(([code, name]) => ({ value: code, label: `${code} · ${name}` }));
const METHODS: readonly PayoutMethod[] = ["bank", "paypal", "payoneer"];

function CopyValue({ value, what }: { value: string; what: string }) {
  const toast = usePostToast();
  return (
    <span className="inline-flex items-center gap-2">
      <span className="tabular-nums">{value}</span>
      <IconButton
        type="button"
        hierarchy="ghost"
        size="sm"
        icon={<Icon icon={Copy01Icon} size={16} />}
        aria-label={`Copy the ${what}, ${value}`}
        className="max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            toast(`The ${what} is copied.`);
          } catch {
            toast(`This browser didn't allow copying. The ${what} is ${value}.`);
          }
        }}
      />
    </span>
  );
}

export function PaymentView({ p }: { p: Payout }) {
  const rows: [React.ReactNode, React.ReactNode][] =
    p.method === "bank"
      ? [
          ["Payment Method", PAYOUT_WORD.bank],
          ["Country", p.country],
          ["Bank Name", p.bank],
          ["Account Holder Name", p.holder],
          ["SWIFT Code", <CopyValue key="s" value={p.swift} what="SWIFT code" />],
          ["Account Number", <CopyValue key="a" value={p.account} what="account number" />],
          ["Currency", p.currency],
        ]
      : [
          ["Payment Method", PAYOUT_WORD[p.method]],
          [`${PAYOUT_WORD[p.method]} Email`, p.email || <span className="text-text-secondary">Not given yet</span>],
          ["Account Holder Name", p.holder],
        ];
  return <Facts rows={rows} />;
}

type PayForm = Payout;
function problemsOf(f: PayForm): Partial<Record<keyof PayForm, string>> {
  const p: Partial<Record<keyof PayForm, string>> = {};
  if (!f.holder.trim()) p.holder = "Type the account holder's name.";
  if (f.method === "bank") {
    if (!f.country) p.country = "Choose a country.";
    if (!f.bank.trim()) p.bank = "Choose their bank.";
    if (!/^[A-Za-z0-9]{8}([A-Za-z0-9]{3})?$/.test(f.swift.trim())) p.swift = "An IFSC or SWIFT code has 8 or 11 letters and digits.";
    if (!/^[0-9][0-9 -]{5,}$/.test(f.account.trim())) p.account = "Type the account number (digits).";
    if (!f.currency) p.currency = "Choose a currency.";
  } else if (!EMAIL_RE.test(f.email.trim().toLowerCase())) p.email = `Type the e-mail of their ${PAYOUT_WORD[f.method]} account.`;
  return p;
}

export function PaymentEdit({ c, onCancel, onUpdate }: { c: Candidate; onCancel: () => void; onUpdate: (p: Payout) => void }) {
  const uid = React.useId();
  const [f, setF] = React.useState<PayForm>(c.payout);
  const [tried, setTried] = React.useState(false);
  const problems = problemsOf(f);
  const first = Object.values(problems)[0] ?? null;
  const err = (k: keyof PayForm) => (tried ? problems[k] : undefined);
  const set = <K extends keyof PayForm>(k: K, v: PayForm[K]) => setF((x) => ({ ...x, [k]: v }));
  const bd = f.country === "Bangladesh";
  const text = (k: "holder" | "account" | "swift" | "email", label: string, placeholder: string, hint?: string) => (
    <Field label={label} htmlFor={`${uid}-${k}`} error={err(k)} errorId={`${uid}-${k}-err`} hint={hint}>
      <TextInput
        id={`${uid}-${k}`}
        size="lg"
        type={k === "email" ? "email" : undefined}
        value={f[k]}
        onValueChange={(v) => set(k, v)}
        placeholder={placeholder}
        autoComplete="off"
        invalid={!!err(k)}
        aria-invalid={err(k) ? true : undefined}
        aria-describedby={err(k) ? `${uid}-${k}-err` : undefined}
      />
    </Field>
  );

  return (
    <div className="flex flex-col gap-8">
      <h3 className="m-0 text-lg font-semibold leading-lg text-text-primary">Edit Payment Details</h3>
      <div role="radiogroup" aria-label="Payment method" className="grid grid-cols-1 gap-4 [@container(min-width:480px)]:grid-cols-3">
        {METHODS.map((m) => {
          const on = f.method === m;
          return (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => set("method", m)}
              className={cn(
                "flex cursor-pointer items-center gap-4 rounded-lg border border-solid px-6 py-5 text-left text-md font-medium leading-md text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus",
                on ? "border-[var(--color-bg-brand)] bg-bg-brand-subtle" : "border-border hover:border-border-strong",
                TAP,
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "inline-flex size-[16px] shrink-0 items-center justify-center rounded-full border border-solid",
                  on ? "border-[var(--color-bg-brand)]" : "border-[var(--color-input-border)]",
                )}
              >
                {on && <span className="size-[8px] rounded-full bg-[var(--color-bg-brand)]" />}
              </span>
              {PAYOUT_WORD[m]}
            </button>
          );
        })}
      </div>

      {f.method === "bank" ? (
        <div className="flex flex-col gap-6">
          <h4 className="m-0 text-md font-semibold leading-md text-text-primary">Bank Details</h4>
          <PickField
            look="field"
            label="Country"
            value={f.country || null}
            onChange={(v) => setF((x) => ({ ...x, country: v, bank: v === x.country ? x.bank : "" }))}
            options={COUNTRY_OPTIONS}
            placeholder="Select Country"
            search
            searchPlaceholder="Search your country"
            error={err("country")}
          />
          {bd ? (
            <PickField
              look="field"
              label="Bank Name"
              value={f.bank || null}
              onChange={(v) => set("bank", v)}
              options={BANK_OPTIONS}
              placeholder="Select Bank"
              search
              searchPlaceholder="Search your Bank"
              error={err("bank")}
            />
          ) : (
            <Field label="Bank Name" htmlFor={`${uid}-bank`} error={err("bank")} errorId={`${uid}-bank-err`}>
              <TextInput
                id={`${uid}-bank`}
                size="lg"
                value={f.bank}
                onValueChange={(v) => set("bank", v)}
                placeholder="Type the bank's name"
                autoComplete="off"
                invalid={!!err("bank")}
              />
            </Field>
          )}
          {text("swift", "IFSC / SWIFT Code", "e.g. IFSC or SWIFT Code", "Required for international transfers")}
          {text("holder", "Account Holder Name", "Type the name on the account")}
          {text("account", "Account Number", "Type the account number")}
          <PickField
            look="field"
            label="Select Currency"
            value={f.currency || null}
            onChange={(v) => set("currency", v)}
            options={CURRENCY_OPTIONS}
            placeholder="Select Currency"
            search
            searchPlaceholder="Search your Currency"
            error={err("currency")}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {text("email", `${PAYOUT_WORD[f.method]} Email`, "e.g. your@gmail.com", `The e-mail of their ${PAYOUT_WORD[f.method]} account`)}
          {text("holder", "Account Holder Name", "Type the name on the account")}
        </div>
      )}

      <div className="flex flex-col items-end gap-3">
        <div className="flex flex-wrap justify-end gap-6">
          <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onCancel}>
            Cancel
          </Button>
          <Button
            type="button"
            hierarchy="primary"
            size="md"
            className={cn(TAP, "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]")}
            aria-disabled={first ? true : undefined}
            aria-describedby={first ? `${uid}-held` : undefined}
            onClick={() => {
              setTried(true);
              if (first) return;
              onUpdate({
                ...f,
                holder: f.holder.trim(),
                email: f.email.trim().toLowerCase(),
                swift: f.swift.trim().toUpperCase(),
                account: f.account.trim(),
                bank: f.bank.trim(),
              });
            }}
          >
            Update
          </Button>
        </div>
        {first && (
          <span id={`${uid}-held`} className="text-right text-sm leading-sm text-text-secondary">
            {first}
          </span>
        )}
      </div>
    </div>
  );
}

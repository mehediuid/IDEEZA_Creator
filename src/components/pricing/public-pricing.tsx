"use client";

// The public Pricing page (/pricing, website P0): what IDEEZA costs, open to
// anyone, in the website's frame (dark, the landing's top bar and footer).
// Everything on it comes from the app's own data, so it never says something
// the app doesn't do:
// - the four plans (lib/create/plans.ts): price monthly or billed yearly, and
//   what each gives (`featuresOf`: Free's AI credits come once, a paid plan's
//   every month; published projects Free 3 · Tinkerer 5 · Builder 20 · Disruptor 50);
// - what a credit buys: a concept picture (CONCEPT_COST) and a whole product at
//   Low, Medium or High (`wholeProductCost`);
// - the credit packs and the custom amount (lib/create/credit-pricing.ts), with
//   the paid plans' discount;
// - Settings › Plan & pricing's own questions (plans-panel FAQ).
// No welcome-offer countdown, no coupon, no figures of our own.
//
// The way in: signed out, Start free opens Sign up and a paid plan opens Sign up
// (Sign in when this browser has an account) coming back to Settings › Plan &
// pricing; signed in, both go straight there.

import * as React from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { AiMagicIcon, ArrowDown01Icon, CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import { Badge, Segmented, buttonVariants } from "@/components/ideeza";
import { LandingEyebrow } from "@/components/landing/section-header";
import { useEntry } from "@/components/auth/use-entry";
import { FAQ, FAQ_TABS } from "@/components/credits/plans-panel";
import { CONCEPT_COST } from "@/lib/create/credits";
import { QUALITIES, QUALITY_INFO } from "@/lib/create/quality";
import { PICKABLE_KINDS, PIECES, wholeProductCost } from "@/lib/create/pieces";
import { PLANS, YEARLY_OFF, featuresOf, priceOf, type Plan } from "@/lib/create/plans";
import {
  CREDIT_PACKS,
  CUSTOM_MIN,
  CUSTOM_RATE,
  PLAN_PRICING_HREF,
  VALIDITY_MONTHS,
  discountFor,
  usd,
  type BillingCycle,
} from "@/lib/create/credit-pricing";
import { cn } from "@/lib/utils";

const n = (v: number) => v.toLocaleString("en-US");
const pct = (d: number) => `${Math.round(d * 100)}%`;
/** "$10", "$6.40": whole dollars without cents. */
const price = (v: number) => (Number.isInteger(v) ? `$${v}` : usd(v));

/** "PCB, Code, 3D Module, Assembly and Wiring": what a whole product's build makes. */
const WHOLE_PIECES = (() => {
  const names = PICKABLE_KINDS.map((k) => PIECES[k].name);
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
})();

const COLUMN = "mx-auto w-full max-w-[1260px] px-8 xl:px-0";
const CARD = "rounded-2xl border border-solid border-[var(--color-border-default)] bg-[var(--color-bg-surface)]";
const H2 = "font-display text-5xl font-semibold leading-5xl tracking-close text-[color:var(--color-text-primary)]";
const LEAD = "text-xl leading-xl text-[color:var(--color-text-secondary)]";

export function PublicPricing() {
  const [cycle, setCycle] = React.useState<BillingCycle>("monthly");
  return (
    <div className="flex flex-col gap-40 pb-40 pt-[136px] md:pt-[180px] xl:gap-48 xl:pb-48">
      <section aria-labelledby="pricing-title" className={cn(COLUMN, "flex flex-col items-center gap-16")}>
        <div className="flex flex-col items-center gap-12 text-center">
          <LandingEyebrow>Pricing</LandingEyebrow>
          <h1
            id="pricing-title"
            className="font-display text-6xl font-semibold leading-6xl tracking-snug text-[color:var(--color-text-primary)] md:text-7xl md:leading-7xl md:tracking-tight"
          >
            Start free. Pay when you build more.
          </h1>
          <p className={cn(LEAD, "max-w-[62ch]")}>
            A plan sets how many AI credits you get and how many projects you publish. Every plan, Free included, can mint, list and
            buy on the marketplace.
          </p>
        </div>
        <Segmented
          className="self-center"
          label="Billing"
          value={cycle}
          onChange={setCycle}
          options={[
            { value: "monthly", label: "Monthly" },
            { value: "yearly", label: `Yearly (save ${pct(YEARLY_OFF)})` },
          ]}
        />
        <ul role="list" className="m-0 grid w-full list-none grid-cols-1 gap-[var(--layout-gutter)] p-0 md:grid-cols-2 xl:grid-cols-4">
          {PLANS.map((p) => (
            <PlanCard key={p.tier} plan={p} cycle={cycle} />
          ))}
        </ul>
      </section>

      <CreditsBuy />
      <Packs />
      <Questions />
    </div>
  );
}

function PlanCard({ plan: p, cycle }: { plan: Plan; cycle: BillingCycle }) {
  const { signedIn, into, signUpHref } = useEntry();
  const free = p.monthly === 0;
  const { perMonth, period } = priceOf(p.tier, cycle);
  const href = free ? (signedIn ? "/" : signUpHref) : into(PLAN_PRICING_HREF);
  const label = free ? (signedIn ? "Open IDEEZA" : "Start free") : `Choose ${p.name}`;
  const [credits, ...rest] = featuresOf(p);
  return (
    <li
      className={cn(
        CARD,
        "flex flex-col gap-12 p-12",
        p.popular && "border-[var(--color-border-brand)] bg-[linear-gradient(180deg,var(--color-bg-brand-subtle),var(--color-bg-surface)_60%)]",
      )}
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-6">
          <h2 className="font-display text-3xl font-semibold leading-3xl text-[color:var(--color-text-primary)]">{p.name}</h2>
          {p.popular && <Badge tone="brand-solid" className="px-6 text-md leading-md">Most popular</Badge>}
        </div>
        <p className="text-lg leading-lg text-[color:var(--color-text-secondary)]">{p.tagline}</p>
      </div>
      <div className="flex flex-col gap-2">
        <p className="flex flex-wrap items-baseline gap-x-3">
          <span className="font-display text-5xl font-bold leading-5xl tabular-nums text-[color:var(--color-text-primary)]">{price(perMonth)}</span>
          <span className="text-lg leading-lg text-[color:var(--color-text-secondary)]">a month</span>
        </p>
        <p className="text-md leading-md text-[color:var(--color-text-tertiary)]">
          {free ? "Free for as long as you like" : cycle === "yearly" ? `${price(period)} billed once a year` : "Billed every month"}
        </p>
      </div>
      <Link href={href} className={buttonVariants({ hierarchy: p.popular ? "primary" : "secondary", size: "xl", className: "w-full" })}>
        {label}
      </Link>
      <ul role="list" className="m-0 flex list-none flex-col gap-6 p-0 text-lg leading-lg text-[color:var(--color-text-secondary)]">
        <li className="flex items-start gap-4 font-semibold text-[color:var(--color-text-primary)]">
          <span aria-hidden className="mt-1 shrink-0 text-[color:var(--color-text-brand)]">
            <HugeiconsIcon icon={AiMagicIcon} size={20} color="currentColor" strokeWidth={1.5} />
          </span>
          {credits}
        </li>
        {rest.map((f) => (
          <li key={f} className="flex items-start gap-4">
            <span aria-hidden className="mt-1 shrink-0 text-[color:var(--color-text-brand)]">
              <HugeiconsIcon icon={CheckmarkCircle02Icon} size={20} color="currentColor" strokeWidth={1.5} />
            </span>
            {f}
          </li>
        ))}
      </ul>
    </li>
  );
}

/** What a credit buys: a concept picture, and a whole product by its Quality. */
function CreditsBuy() {
  const rows = [
    { what: "A concept picture", hint: "A first draft, a refine or a regenerate", cost: CONCEPT_COST },
    ...QUALITIES.map((q) => ({ what: `A whole product, ${QUALITY_INFO[q].label}`, hint: QUALITY_INFO[q].hint, cost: wholeProductCost(q) })),
  ];
  return (
    <section aria-labelledby="credit-buys" className={cn(COLUMN, "grid grid-cols-1 gap-16 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] xl:gap-32")}>
      <div className="flex flex-col gap-8">
        <h2 id="credit-buys" className={H2}>
          What a credit buys
        </h2>
        <p className={LEAD}>
          AI work spends credits. A whole product is its {WHOLE_PIECES}, built together. Picking fewer pieces costs less.
        </p>
      </div>
      <ul role="list" className={cn(CARD, "m-0 flex list-none flex-col p-0")}>
        {rows.map((r, i) => (
          <li
            key={r.what}
            className={cn(
              "flex items-center justify-between gap-8 px-12 py-10",
              i > 0 && "border-0 border-t border-solid border-[var(--color-border-subtle)]",
            )}
          >
            <span className="flex flex-col gap-1">
              <span className="text-lg font-semibold leading-lg text-[color:var(--color-text-primary)]">{r.what}</span>
              <span className="text-md leading-md text-[color:var(--color-text-tertiary)]">{r.hint}</span>
            </span>
            <span className="shrink-0 text-lg leading-lg tabular-nums text-[color:var(--color-text-secondary)]">
              <strong className="font-display text-2xl font-semibold leading-2xl text-[color:var(--color-text-primary)]">{r.cost}</strong>{" "}
              {r.cost === 1 ? "credit" : "credits"}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Credit packs, any time, on any plan. */
function Packs() {
  const off = (tier: "builder" | "disruptor") => `${pct(discountFor(tier, "monthly"))} (${pct(discountFor(tier, "yearly"))} yearly)`;
  return (
    <section aria-labelledby="credit-packs" className={cn(COLUMN, "flex flex-col gap-16")}>
      <div className="flex flex-col gap-8">
        <h2 id="credit-packs" className={H2}>
          Need more credits?
        </h2>
        <p className={cn(LEAD, "max-w-[70ch]")}>
          Buy a pack whenever you like, on any plan. Bought credits last {VALIDITY_MONTHS} months. Builder takes {off("builder")} off every
          pack, Disruptor {off("disruptor")}.
        </p>
      </div>
      <ul role="list" className="m-0 grid list-none grid-cols-1 gap-[var(--layout-gutter)] p-0 md:grid-cols-2 xl:grid-cols-4">
        {CREDIT_PACKS.map((p) => (
          <li key={p.id} className={cn(CARD, "flex flex-col gap-4 p-12", p.popular && "border-[var(--color-border-brand)]")}>
            <span className="flex min-h-[var(--spacing-16)] items-center justify-between gap-6">
              <span className="text-lg font-semibold leading-lg text-[color:var(--color-text-secondary)]">{p.name}</span>
              {p.popular && <Badge tone="brand-solid" className="px-6 text-md leading-md">Most popular</Badge>}
            </span>
            <span className="font-display text-4xl font-semibold leading-4xl tabular-nums text-[color:var(--color-text-primary)]">
              {n(p.base + p.bonus)} credits
            </span>
            <span className="text-lg leading-lg text-[color:var(--color-text-secondary)]">
              {price(p.price)}
              {p.bonus > 0 ? ` · ${n(p.base)} + ${n(p.bonus)} bonus` : ""}
            </span>
          </li>
        ))}
        <li className={cn(CARD, "flex flex-col gap-4 p-12")}>
          <span className="flex min-h-[var(--spacing-16)] items-center text-lg font-semibold leading-lg text-[color:var(--color-text-secondary)]">Your own amount</span>
          <span className="font-display text-4xl font-semibold leading-4xl tabular-nums text-[color:var(--color-text-primary)]">
            {usd(CUSTOM_RATE)} a credit
          </span>
          <span className="text-lg leading-lg text-[color:var(--color-text-secondary)]">From {n(CUSTOM_MIN)} credits</span>
        </li>
      </ul>
    </section>
  );
}

/** Settings › Plan & pricing's own questions: the general ones, then each plan's. */
function Questions() {
  return (
    <section aria-labelledby="pricing-faq" className={cn(COLUMN, "grid grid-cols-1 gap-16 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] xl:gap-32")}>
      <h2 id="pricing-faq" className={H2}>
        Questions about pricing
      </h2>
      <div className="flex flex-col gap-16">
        {FAQ_TABS.map((t) => (
          <div key={t.id} className="flex flex-col gap-6">
            {t.id !== "general" && (
              <h3 className="font-display text-2xl font-semibold leading-2xl text-[color:var(--color-text-primary)]">{t.label}</h3>
            )}
            <ul role="list" className={cn(CARD, "m-0 flex list-none flex-col p-0")}>
              {FAQ[t.id].map((f, i) => (
                <li key={f.q} className={cn(i > 0 && "border-0 border-t border-solid border-[var(--color-border-subtle)]")}>
                  <details className="group">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-8 px-12 py-10 text-lg font-semibold leading-lg text-[color:var(--color-text-primary)] outline-none focus-visible:shadow-focus-brand [&::-webkit-details-marker]:hidden">
                      {f.q}
                      <span aria-hidden className="shrink-0 text-[color:var(--color-icon-secondary)] transition-transform duration-fast ease-standard group-open:rotate-180">
                        <HugeiconsIcon icon={ArrowDown01Icon} size={20} color="currentColor" strokeWidth={1.5} />
                      </span>
                    </summary>
                    <p className="m-0 px-12 pb-12 text-lg leading-lg text-[color:var(--color-text-secondary)]">{f.a}</p>
                  </details>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

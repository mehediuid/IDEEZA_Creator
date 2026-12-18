"use client";

// Users › Plan & Pricing (Figma Super Admin V2 › Pricing Plan, 13544:46037), every frame in the panel's
// own parts: the page header with Feature management (the Figma's button, a secondary: the page makes
// nothing new), then one table of IDEEZA's four plans (freelance DataTable): the drag handle before the
// name (the Figma's ⠿; arrows move it too), the star that marks the most popular plan (asks first, the
// Figma's dialog), the tagline, the monthly price and what a year costs, and the ⋮ menu with Edit
// pricing (the Figma's Edit Plan dialog, with its free trial) and Manage features. While this browser is
// read, the Figma's loading rows. Every change says so in the toast with Undo.
//
// Prototype only: lib/admin/pricing.ts. The order is the order creators see the plans in.

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DragDropVerticalIcon, MoreVerticalIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Banner, Button, Menu, ModalFrame, Page, PageHeader, Skeleton, TextInput, Toggle, buttonVariants } from "@/components/ideeza";
import { DataTable, type Column } from "@/components/freelance/kit";
import { Field, LockedField } from "@/components/projects/details/contributors/parts";
import { PostToastProvider } from "@/components/innovations/toast";
import {
  TRIAL_MAX_DAYS,
  YEARLY_OFF_WORDS,
  yearlyAt,
  dollars,
  dropPlan,
  movePlan,
  plansOf,
  pricingErrors,
  pricingFormOf,
  pricingFrom,
  type AdminPlan,
  type PlanTier,
  type PricingForm,
} from "@/lib/admin/pricing";
import { cn } from "@/lib/utils";
import { adminHref } from "../nav";
import { Foot, HELD, MarkPopularDialog, PopularStar, TAP, useSave } from "./pricing-parts";
import { useAdminPricing } from "./use-admin-pricing";

export const PLANS_TITLE = "Plan & Pricing";
export const PLANS_HREF = adminHref("users/plans");
export const FEATURES_HREF = `${PLANS_HREF}/features`;
export const featuresHref = (tier: PlanTier) => `${FEATURES_HREF}?plan=${tier}`;

/** Said under every pricing page's title: what a change here does today. */
export const PROTOTYPE_LINE = "Changes are kept in this browser. What creators see and pay doesn't change yet.";

export function PlansPage() {
  return (
    <PostToastProvider>
      <Page>
        <Plans />
      </Page>
    </PostToastProvider>
  );
}

function Header() {
  return (
    <PageHeader
      title={PLANS_TITLE}
      meta={<Badge tone="neutral">Prototype only</Badge>}
      description={PROTOTYPE_LINE}
      actions={
        <Link href={FEATURES_HREF} className={cn(buttonVariants({ hierarchy: "secondary", size: "md" }), TAP)}>
          Feature management
        </Link>
      }
    />
  );
}

// ── The table ────────────────────────────────────────────────────────────────

type Drag = { tier: PlanTier; over: PlanTier | null } | null;

function Plans() {
  const api = useAdminPricing();
  const { store } = api;
  const save = useSave(api);
  const router = useRouter();
  const [editing, setEditing] = React.useState<AdminPlan | null>(null);
  const [marking, setMarking] = React.useState<AdminPlan | null>(null);
  const [drag, setDrag] = React.useState<Drag>(null);
  const [said, setSaid] = React.useState("");

  if (!store) return <Loading />;
  const plans = plansOf(store);
  const order = plans.map((p) => p.tier);
  const current = plans.find((p) => p.popular) ?? null;
  const nameOf = (t: PlanTier) => plans.find((p) => p.tier === t)!.name;

  const move = (tier: PlanTier, by: -1 | 1) => {
    const next = movePlan(order, tier, by);
    if (next.join() === order.join()) return;
    if (api.change((s) => ({ ...s, order: next }))) setSaid(`${nameOf(tier)} moved to place ${next.indexOf(tier) + 1} of ${next.length}.`);
  };
  const drop = (tier: PlanTier, onto: PlanTier) => {
    if (tier === onto) return;
    // Dropped on a row below: it goes after it; above: before it.
    const after = order.indexOf(onto) > order.indexOf(tier);
    const before = after ? (order[order.indexOf(onto) + 1] ?? null) : onto;
    const next = dropPlan(order, tier, before === tier ? null : before);
    save((s) => ({ ...s, order: next }), `${nameOf(tier)} is now in place ${next.indexOf(tier) + 1}. Creators see the plans in this order.`);
  };

  const columns: readonly Column<AdminPlan>[] = [
    {
      key: "name",
      label: "Name",
      cell: (p) => (
        <span className="flex items-center gap-4">
          <Handle plan={p} first={p.tier === order[0]} last={p.tier === order[order.length - 1]} drag={drag} setDrag={setDrag} onMove={move} onDrop={drop} />
          <span className="flex min-w-0 flex-col gap-1">
            <span className="font-medium text-text-primary">{p.name}</span>
            {p.trial && <span className="text-sm leading-sm text-text-secondary">{p.trial.label}</span>}
          </span>
        </span>
      ),
    },
    {
      key: "popular",
      label: "Popular",
      cell: (p) => (
        <PopularStar
          name={p.name}
          popular={p.popular}
          onMark={() => setMarking(p)}
          onUnmark={() => save((s) => ({ ...s, popular: null }), `${p.name} is no longer marked most popular.`)}
        />
      ),
    },
    { key: "tagline", label: "Tagline", cell: (p) => <span className="text-text-secondary">{p.tagline}</span> },
    { key: "monthly", label: "Monthly", numeric: true, cell: (p) => <span className="tabular-nums">{dollars(p.monthly)}</span> },
    {
      key: "annual",
      label: "Annual",
      numeric: true,
      cell: (p) => (
        <span className="inline-flex flex-col items-end gap-1 tabular-nums">
          <span>{dollars(p.annual)}</span>
          {p.annual > 0 && <span className="text-sm leading-sm text-text-secondary">{`${dollars(p.annual / 12)} a month`}</span>}
        </span>
      ),
    },
  ];

  return (
    <>
      <Header />
      <DataTable<AdminPlan>
        caption="IDEEZA's plans, in the order creators see them"
        columns={columns}
        rows={plans}
        rowKey={(p) => p.tier}
        menuOf={(p) => (
          <PlanMenu
            name={p.name}
            onEdit={() => setEditing(p)}
            onFeatures={() => router.push(featuresHref(p.tier))}
          />
        )}
      />
      <span id="plan-move-help" className="sr-only">
        Drag it onto another plan, or press the up or down arrow. Creators see the plans in this order.
      </span>
      <span className="sr-only" role="status" aria-live="polite">
        {said}
      </span>
      {editing && (
        <EditPricingDialog
          plan={editing}
          plans={plans}
          onClose={() => setEditing(null)}
          onSave={(f) => {
            const tier = editing.tier;
            const ok = save((s) => ({ ...s, pricing: { ...s.pricing, [tier]: pricingFrom(f, tier) } }), `${f.name.trim()}'s pricing is saved.`);
            if (ok) setEditing(null);
            return ok;
          }}
        />
      )}
      {marking && (
        <MarkPopularDialog
          kind="plan"
          name={marking.name}
          current={current && current.tier !== marking.tier ? current.name : null}
          onCancel={() => setMarking(null)}
          onConfirm={() => {
            const tier = marking.tier;
            if (save((s) => ({ ...s, popular: tier }), `${marking.name} is marked most popular.`)) setMarking(null);
          }}
        />
      )}
    </>
  );
}

/** The Figma's ⠿ before a plan's name: drag it onto another row, or focus it and press ↑ ↓. */
function Handle({
  plan,
  first,
  last,
  drag,
  setDrag,
  onMove,
  onDrop,
}: {
  plan: AdminPlan;
  first: boolean;
  last: boolean;
  drag: Drag;
  setDrag: (d: Drag) => void;
  onMove: (tier: PlanTier, by: -1 | 1) => void;
  onDrop: (tier: PlanTier, onto: PlanTier) => void;
}) {
  const overOf = (x: number, y: number): PlanTier | null => {
    const el = document.elementFromPoint(x, y)?.closest("tr, li");
    const t = el?.querySelector<HTMLElement>("[data-plan]")?.dataset.plan;
    return (t as PlanTier | undefined) ?? null;
  };
  const dragging = drag?.tier === plan.tier;
  const target = !!drag && drag.over === plan.tier && drag.tier !== plan.tier;
  return (
    <button
      type="button"
      data-plan={plan.tier}
      aria-label={`Move ${plan.name}`}
      aria-describedby="plan-move-help"
      aria-keyshortcuts="ArrowUp ArrowDown"
      onKeyDown={(e) => {
        if (e.key === "ArrowUp" && !first) {
          e.preventDefault();
          onMove(plan.tier, -1);
        } else if (e.key === "ArrowDown" && !last) {
          e.preventDefault();
          onMove(plan.tier, 1);
        }
      }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        setDrag({ tier: plan.tier, over: null });
      }}
      onPointerMove={(e) => {
        if (!dragging) return;
        const over = overOf(e.clientX, e.clientY);
        if (over !== drag?.over) setDrag({ tier: plan.tier, over });
      }}
      onPointerUp={(e) => {
        if (!dragging) return;
        const over = overOf(e.clientX, e.clientY);
        setDrag(null);
        if (over) onDrop(plan.tier, over);
      }}
      onPointerCancel={() => setDrag(null)}
      className={cn(
        // Above the row's stretched link, if it has one; the row a plan is dragged over gets the focus ring's colour.
        "relative z-sticky inline-flex size-[32px] shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-[color:var(--color-icon-secondary)] outline-none hover:bg-bg-subtle hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]",
        dragging && "cursor-grabbing bg-bg-subtle text-text-primary",
        target && "ring-2 ring-border-focus",
      )}
    >
      <Icon icon={DragDropVerticalIcon} size={20} />
    </button>
  );
}

function PlanMenu({ name, onEdit, onFeatures }: { name: string; onEdit: () => void; onFeatures: () => void }) {
  return (
    <Menu
      label={`Manage ${name}`}
      align="end"
      items={[
        { id: "edit", label: "Edit pricing", onSelect: onEdit },
        { id: "features", label: "Manage features", onSelect: onFeatures },
      ]}
      trigger={(props) => (
        <button
          {...props}
          type="button"
          aria-label={`More for ${name}`}
          className="inline-flex size-[32px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary outline-none hover:bg-bg-subtle hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
        >
          <Icon icon={MoreVerticalIcon} size={20} />
        </button>
      )}
    />
  );
}

// ── Edit pricing (the Figma's Edit Plan) ─────────────────────────────────────

function EditPricingDialog({
  plan,
  plans,
  onSave,
  onClose,
}: {
  plan: AdminPlan;
  plans: readonly AdminPlan[];
  onSave: (f: PricingForm) => boolean;
  onClose: () => void;
}) {
  const [form, setForm] = React.useState<PricingForm>(() => pricingFormOf(plan));
  const [touched, setTouched] = React.useState<Partial<Record<keyof PricingForm, boolean>>>({});
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const id = React.useId();
  const free = plan.tier === "free";
  const errors = pricingErrors(form, plan.tier, plans);
  const ok = Object.keys(errors).length === 0;
  const shown = (k: keyof typeof errors) => (tried || touched[k] ? errors[k] : undefined);
  const set = <K extends keyof PricingForm>(k: K, v: PricingForm[K]) => setForm((f) => ({ ...f, [k]: v }));
  const touch = (k: keyof PricingForm) => setTouched((t) => ({ ...t, [k]: true }));
  const firstMissing = !ok ? (Object.entries(errors).find(([k]) => !shown(k as keyof typeof errors))?.[1] ?? null) : null;
  const monthly = Number(form.monthly);
  const yearHint = !free && Number.isFinite(monthly) && monthly > 0 ? `What a year costs, billed once. Plans take ${YEARLY_OFF_WORDS} a year: ${dollars(yearlyAt(monthly))}.` : "What a year costs, billed once.";

  const field = (k: "name" | "tagline" | "monthly" | "annual" | "trialDays" | "trialLabel", label: string, extra: Partial<React.ComponentProps<typeof TextInput>> & { hint?: string } = {}) => {
    const { hint, ...rest } = extra;
    return (
      <Field label={label} htmlFor={`${id}-${k}`} error={shown(k)} errorId={`${id}-${k}-err`} hint={hint}>
        <TextInput
          id={`${id}-${k}`}
          size="lg"
          value={String(form[k])}
          onValueChange={(v) => set(k, v)}
          onBlur={() => touch(k)}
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
    if (!onSave(form)) setFailed(true);
  };

  return (
    <ModalFrame open onClose={onClose} title="Edit pricing" description={`What ${plan.name} is called and what it costs.`} size="md" sheet>
      <form onSubmit={submit} noValidate className="flex flex-col gap-8 [container-type:inline-size]">
        {failed && <Banner tone="error">This browser&rsquo;s storage is full, so the pricing wasn&rsquo;t saved.</Banner>}
        <div className="grid grid-cols-1 gap-8 [@container(min-width:480px)]:grid-cols-2">
          {field("name", "Plan name", { maxLength: 40 })}
          {field("tagline", "Tagline", { maxLength: 60, hint: "The line under the name on the plan's card." })}
          {free ? (
            <>
              <LockedField label="Monthly price" value="$0" hint="The Free plan stays free." />
              <LockedField label="Annual price" value="$0" hint="The Free plan stays free." />
            </>
          ) : (
            <>
              {field("monthly", "Monthly price", { prefixText: "$", inputMode: "decimal" })}
              {field("annual", "Annual price", { prefixText: "$", inputMode: "decimal", hint: yearHint })}
            </>
          )}
        </div>
        {!free && (
          <div className="flex flex-col gap-6">
            <div className="flex items-center justify-between gap-6">
              <span id={`${id}-trial`} className="text-lg font-semibold leading-lg text-text-primary">
                Free trial period
              </span>
              <Toggle checked={form.trialOn} onChange={() => set("trialOn", !form.trialOn)} aria-label="Free trial period" />
            </div>
            {form.trialOn && (
              <div className="grid grid-cols-1 gap-8 [@container(min-width:480px)]:grid-cols-2">
                {field("trialDays", "Trial days", { inputMode: "numeric", hint: `Up to ${TRIAL_MAX_DAYS} days.` })}
                {field("trialLabel", "Trial label", { maxLength: 40, hint: "Shown on the plan's card." })}
              </div>
            )}
          </div>
        )}
        <div className="flex flex-col items-end gap-3">
          <Foot>
            <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" hierarchy="primary" size="md" className={cn(TAP, HELD)} aria-disabled={!ok || undefined} aria-describedby={firstMissing ? `${id}-reason` : undefined}>
              Save changes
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

// ── Loading (the Figma's loading rows) ───────────────────────────────────────

function Loading() {
  return (
    <>
      <Header />
      <div aria-busy="true" aria-label="Loading plans" className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-[20px] w-full rounded-md" />
        ))}
      </div>
    </>
  );
}

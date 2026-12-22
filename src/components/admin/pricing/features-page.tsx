"use client";

// Users › Plan & Pricing › Feature management: what each plan gives. Opened from the page's Feature
// management button (the plan picked is the first) and from a plan's ⋮ Manage features
// (?plan=<tier>). The plans as the panel's pill tabs; one form per plan, in the Figma's "Enable
// Features" groups, holding the limits IDEEZA really has (lib/create/plans.ts): AI credits (once on
// Free, every month on a paid plan, owner 2026-11-24), the AI queue, published projects (drafts are
// twice that), contributors, exports a month and the AI video quality. Beside it, the lines the plan's
// card says, as they will read (the creator side's own words, lib/admin/pricing.ts cardLinesOf).
// Save changes (the one brand fill) says so with Undo; Cancel puts the form back. Leaving a changed
// plan for another asks first.
//
// Prototype only: kept in this browser (ideeza:admin:pricing).

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Banner, Button, ConfirmDialog, Page, PageHeader, PillTabs, SelectMenu, Skeleton, TextInput } from "@/components/ideeza";
import { Panel } from "@/components/freelance/kit";
import { Field } from "@/components/projects/details/contributors/parts";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { PostToastProvider } from "@/components/innovations/toast";
import {
  FEATURE_MAX,
  QUEUES,
  VIDEO_QUALITIES,
  cardLinesOf,
  count,
  creditsOf,
  draftsOf,
  featureErrors,
  featureFormOf,
  featuresFrom,
  plansOf,
  wholeOf,
  type AdminPlan,
  type FeatureForm,
  type PlanTier,
  type VideoQuality,
} from "@/lib/admin/pricing";
import { cn } from "@/lib/utils";
import { FEATURES_HREF, PLANS_HREF, PLANS_TITLE, PROTOTYPE_LINE } from "./plans-page";
import { Foot, HELD, TAP, useSave } from "./pricing-parts";
import { useAdminPricing } from "./use-admin-pricing";

export const FEATURES_TITLE = "Feature management";

export function FeaturesPage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <Features />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

const TRAIL = <Breadcrumb trail={[{ label: PLANS_TITLE, href: PLANS_HREF }, { label: FEATURES_TITLE }]} />;

function Header() {
  return <PageHeader breadcrumb={TRAIL} title={FEATURES_TITLE} meta={<Badge tone="neutral">Prototype only</Badge>} description={PROTOTYPE_LINE} />;
}

function Features() {
  const api = useAdminPricing();
  const save = useSave(api);
  const search = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { store } = api;
  const plans = React.useMemo(() => (store ? plansOf(store) : []), [store]);
  const asked = search.get("plan") as PlanTier | null;
  const tier = plans.find((p) => p.tier === asked)?.tier ?? plans[0]?.tier ?? null;
  const [dirty, setDirty] = React.useState(false);
  const [leaving, setLeaving] = React.useState<PlanTier | null>(null);

  if (!store || !tier) return <Loading />;
  const plan = plans.find((p) => p.tier === tier)!;
  const credits = creditsOf(store);
  const go = (t: PlanTier) => router.replace(`${pathname ?? FEATURES_HREF}?plan=${t}`, { scroll: false });

  return (
    <>
      <Header />
      <div className="flex flex-col gap-8">
        <PillTabs<PlanTier>
          label="Plans"
          items={plans.map((p) => ({ value: p.tier, label: p.name }))}
          value={tier}
          onChange={(t) => (t === tier ? undefined : dirty ? setLeaving(t) : go(t))}
          panelId="plan-features"
          idOf={(t) => `plan-tab-${t}`}
        />
        <div id="plan-features" role="tabpanel" aria-labelledby={`plan-tab-${tier}`}>
          <FeatureForm
            key={tier}
            plan={plan}
            discounts={credits.discounts}
            onDirty={setDirty}
            onSave={(f) =>
              save((s) => ({ ...s, features: { ...s.features, [tier]: featuresFrom(f) } }), `${plan.name}'s features are saved.`)
            }
          />
        </div>
      </div>
      {leaving && (
        <ConfirmDialog
          open
          title="Leave without saving?"
          confirmLabel="Leave without saving"
          cancelLabel="Keep editing"
          tone="danger"
          onCancel={() => setLeaving(null)}
          onConfirm={() => {
            const t = leaving;
            setLeaving(null);
            setDirty(false);
            go(t);
          }}
        >
          {`Your changes to ${plan.name} aren't saved yet.`}
        </ConfirmDialog>
      )}
    </>
  );
}

function FeatureForm({
  plan,
  discounts,
  onDirty,
  onSave,
}: {
  plan: AdminPlan;
  discounts: ReturnType<typeof creditsOf>["discounts"];
  onDirty: (d: boolean) => void;
  onSave: (f: FeatureForm) => boolean;
}) {
  const saved = React.useMemo(() => featureFormOf(plan.features), [plan.features]);
  const [form, setForm] = React.useState<FeatureForm>(saved);
  const [tried, setTried] = React.useState(false);
  const id = React.useId();
  const errors = featureErrors(form);
  const ok = Object.keys(errors).length === 0;
  const changed = JSON.stringify(form) !== JSON.stringify(saved);
  const set = <K extends keyof FeatureForm>(k: K, v: FeatureForm[K]) => setForm((f) => ({ ...f, [k]: v }));
  const free = plan.tier === "free";

  // A saved form, or one put back by Undo, starts again from what is kept.
  const savedKey = JSON.stringify(saved);
  const [base, setBase] = React.useState(savedKey);
  if (base !== savedKey) {
    setBase(savedKey);
    setForm(saved);
  }
  React.useEffect(() => onDirty(changed), [changed, onDirty]);

  const shown = (k: keyof typeof errors) => (tried || form[k].trim() ? errors[k] : undefined);
  const preview = cardLinesOf(plan.tier, ok ? featuresFrom(form) : plan.features, discounts);
  const projects = wholeOf(form.projects);

  const number = (k: "credits" | "projects" | "exports" | "contributors", label: string, hint?: string) => (
    <Field label={label} htmlFor={`${id}-${k}`} error={shown(k)} errorId={`${id}-${k}-err`} hint={hint}>
      <TextInput
        id={`${id}-${k}`}
        size="lg"
        inputMode="numeric"
        value={form[k]}
        onValueChange={(v) => set(k, v)}
        autoComplete="off"
        invalid={!!shown(k)}
        aria-invalid={!!shown(k) || undefined}
        aria-describedby={shown(k) ? `${id}-${k}-err` : undefined}
        containerClassName="w-full [@container(min-width:480px)]:w-[240px]"
      />
    </Field>
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!ok || !changed) return;
    onSave(form);
  };

  return (
    <div className="grid grid-cols-1 items-start gap-10 [@container(min-width:1080px)]:grid-cols-[minmax(0,1fr)_360px]">
      <form onSubmit={submit} noValidate className="[container-type:inline-size]">
        <Panel title={`What ${plan.name} gives`}>
          <Group title="AI">
            {number("credits", free ? "AI credits, given once" : "AI credits a month", free ? "Free gives its credits once, when someone joins." : "Added every month the plan is paid.")}
            <SelectMenu<string>
              id={`${id}-queue`}
              label="AI queue"
              value={form.queue}
              onChange={(v) => set("queue", v)}
              options={QUEUES.map((q) => ({ value: q, label: q }))}
              placeholder="Pick a queue"
              hint="How soon this plan's AI work starts when many people build at once."
              className="w-full [@container(min-width:480px)]:w-[360px]"
            />
          </Group>
          <Group title="Projects">
            {number("projects", "Published projects", projects !== null && projects > 0 ? `Drafts: twice this, so ${count(draftsOf(projects))}.` : "Drafts are twice this.")}
          </Group>
          <Group title="Working with others">{number("contributors", "Contributors on a project", "0 means the plan is just for one person.")}</Group>
          <Group title="Files">{number("exports", "Exports a month", `Up to ${count(FEATURE_MAX.exports)}.`)}</Group>
          <Group title="AI video" last>
            <SelectMenu<VideoQuality>
              id={`${id}-video`}
              label="Video quality"
              value={form.video}
              onChange={(v) => set("video", v)}
              options={VIDEO_QUALITIES.map((q) => ({ value: q, label: q }))}
              placeholder="Pick a quality"
              hint="The quality of the product videos this plan's AI makes."
              className="w-full [@container(min-width:480px)]:w-[240px]"
            />
          </Group>
          <Foot>
            <Button type="button" hierarchy="secondary" size="md" className={cn(TAP, HELD)} aria-disabled={!changed || undefined} onClick={() => changed && setForm(saved)}>
              Cancel
            </Button>
            <Button type="submit" hierarchy="primary" size="md" className={cn(TAP, HELD)} aria-disabled={!ok || !changed || undefined}>
              Save changes
            </Button>
          </Foot>
          {!changed && <p className="m-0 text-right text-sm leading-sm text-text-secondary">No changes to save.</p>}
        </Panel>
      </form>
      <Panel title="On the plan's card" headingLevel={2}>
        <p className="m-0 text-md leading-md text-text-secondary">{`What Plan & pricing lists for ${plan.name}${changed ? ", with your changes" : ""}.`}</p>
        <ul role="list" className="m-0 flex list-none flex-col gap-5 p-0">
          {preview.map((line) => (
            <li key={line} className="flex items-start gap-4 text-md leading-md text-text-primary">
              <span className="mt-1 inline-flex shrink-0 text-[color:var(--color-icon-brand)]">
                <Icon icon={CheckmarkCircle02Icon} size={16} aria-hidden />
              </span>
              {line}
            </li>
          ))}
        </ul>
        {!ok && tried && <Banner tone="attention">Fix the fields marked in the form to see the card as it will read.</Banner>}
      </Panel>
    </div>
  );
}

/** One of the Figma's "Enable Features" groups: its title over its fields, a hairline under it. */
function Group({ title, last, children }: { title: string; last?: boolean; children: React.ReactNode }) {
  return (
    <fieldset className={cn("m-0 flex min-w-0 flex-col gap-6 border-0 p-0", !last && "border-b border-solid border-border-subtle pb-10")}>
      <legend className="mb-6 p-0 text-lg font-semibold leading-lg text-text-primary">{title}</legend>
      {children}
    </fieldset>
  );
}

function Loading() {
  return (
    <>
      <Header />
      <div aria-busy="true" aria-label="Loading features" className="flex flex-col gap-8">
        <Skeleton className="h-[40px] w-full max-w-[480px] rounded-lg" />
        <div className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-[20px] w-full rounded-md" />
          ))}
        </div>
      </div>
    </>
  );
}

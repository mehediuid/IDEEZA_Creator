"use client";

// Users › AI Credits (Figma Super Admin V2 › AI Credit System, 13869:99102), every frame in the panel's
// own parts. Three pill tabs, kept in the address (?tab=services / packs):
// - Base settings: the Figma's "Base Credit Rates" (USD · USDT · IDZ Token, credits for one unit and
//   what one credit costs; USD is edited in place with the pencil, ✓ asks first) and "Custom Credit"
//   (on/off asks first, the least and most a person can buy, each edited in place and asked).
// - AI services: what each piece of AI work costs, by Quality where it has levels (the Figma's AI
//   Service Credit Costs), and what a whole product comes to.
// - Credit packs: the packs (star = most popular, asks first; Visibility switch; ⋮ Edit / Delete), the
//   packs' on/off switch, Manage discounts and Add new pack (the tab's one brand fill), in
//   pack-dialogs.tsx.
// People always keep a way to buy credits: custom amounts and packs can't both be off.
//
// Prototype only: kept in this browser (ideeza:admin:pricing). The starting values are the creator
// side's own (lib/admin/pricing.ts).

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { MoreVerticalIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, ConfirmDialog, Menu, Page, PageHeader, PillTabs, Skeleton, Toggle } from "@/components/ideeza";
import { DataTable, Facts, Panel, type Column } from "@/components/freelance/kit";
import { PostToastProvider } from "@/components/innovations/toast";
import {
  CURRENCIES,
  CURRENCY_UNIT,
  CURRENCY_WORD,
  FOLLOWS_WORDS,
  QUALITIES,
  QUALITY_WORD,
  SERVICE_KEYS,
  canBuyCredits,
  count,
  creditsOf,
  creditsPer,
  creditsWord,
  limitError,
  perCreditWords,
  price2,
  productCost,
  rateError,
  rateOf,
  rateWords,
  serviceCostError,
  serviceLine,
  serviceName,
  wholeOf,
  withCredits,
  type AdminPack,
  type AdminPricingStore,
  type CreditSettings,
  type Currency,
  type Quality,
  type ServiceCost,
  type ServiceKey,
} from "@/lib/admin/pricing";
import { cn } from "@/lib/utils";
import { adminHref } from "../nav";
import { PROTOTYPE_LINE } from "./plans-page";
import { DiscountsDialog, PackDialog } from "./pack-dialogs";
import { InlineValue, MarkPopularDialog, PopularStar, TAP, useSave } from "./pricing-parts";
import { useAdminPricing, type AdminPricingApi } from "./use-admin-pricing";

export const CREDITS_TITLE = "AI Credits";
export const CREDITS_HREF = adminHref("users/credits");

type Tab = "base" | "services" | "packs";
const TABS: readonly { value: Tab; label: string }[] = [
  { value: "base", label: "Base settings" },
  { value: "services", label: "AI services" },
  { value: "packs", label: "Credit packs" },
];

/** Why people must keep one way to buy credits. */
const ONE_WAY = "People need one way to buy credits.";

export function CreditsPage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <Credits />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

function Header() {
  return <PageHeader title={CREDITS_TITLE} meta={<Badge tone="neutral">Prototype only</Badge>} description={PROTOTYPE_LINE} />;
}

/** A question the page waits on before a change (the Figma's "Are you sure…" dialogs). */
type Ask = { title: string; body: string; confirm: string; tone: "primary" | "danger"; run: () => boolean; after?: () => void };

function Credits() {
  const api = useAdminPricing();
  const search = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [ask, setAsk] = React.useState<Ask | null>(null);
  const asked = search.get("tab");
  const tab: Tab = asked === "services" || asked === "packs" ? asked : "base";

  if (!api.store) return <Loading />;
  const credits = creditsOf(api.store);
  const go = (t: Tab) => router.replace(t === "base" ? (pathname ?? CREDITS_HREF) : `${pathname ?? CREDITS_HREF}?tab=${t}`, { scroll: false });

  return (
    <>
      <Header />
      <div className="flex flex-col gap-8">
        <PillTabs<Tab> label="AI credit settings" items={TABS} value={tab} onChange={go} panelId="credit-settings" idOf={(t) => `credit-tab-${t}`} />
        <div id="credit-settings" role="tabpanel" aria-labelledby={`credit-tab-${tab}`} className="flex flex-col gap-10">
          {tab === "base" && <BaseSettings api={api} credits={credits} onAsk={setAsk} />}
          {tab === "services" && <Services api={api} credits={credits} onAsk={setAsk} />}
          {tab === "packs" && <Packs api={api} credits={credits} onAsk={setAsk} />}
        </div>
      </div>
      {ask && (
        <ConfirmDialog
          open
          title={ask.title}
          confirmLabel={ask.confirm}
          tone={ask.tone}
          onCancel={() => setAsk(null)}
          onConfirm={() => {
            if (ask.run()) ask.after?.();
            setAsk(null);
          }}
        >
          {ask.body}
        </ConfirmDialog>
      )}
    </>
  );
}

type TabProps = { api: AdminPricingApi; credits: CreditSettings; onAsk: (a: Ask) => void };

// ── Base settings ────────────────────────────────────────────────────────────

function BaseSettings({ api, credits, onAsk }: TabProps) {
  const save = useSave(api);
  const rate = credits.usdRate;
  const { custom } = credits;
  const packsOnly = { ...credits, custom: { ...custom, on: false } };
  const customHeld = custom.on && !canBuyCredits(packsOnly);

  type Row = { currency: Currency };
  const columns: readonly Column<Row>[] = [
    { key: "currency", label: "Payment currency", cell: (r) => <span className="font-medium text-text-primary">{CURRENCY_WORD[r.currency]}</span> },
    {
      key: "rate",
      label: "Conversion rate",
      cell: (r) =>
        r.currency === "usd" ? (
          <span className="inline-flex flex-wrap items-center gap-4">
            <span aria-hidden className="text-text-secondary">
              {`${CURRENCY_UNIT.usd} =`}
            </span>
            <InlineValue
              label="Credits for $1"
              value={rateWords(rate)}
              unit="Credits"
              error={rateError}
              onSave={(text, close) => {
                const next = rateOf(text)!;
                onAsk({
                  title: "Update the base rate",
                  body: `$1 buys ${rateWords(next)} credits instead of ${rateWords(rate)}, so a custom amount of credits costs $${(1 / next).toFixed(4)} a credit from now on. USDT and IDZ follow it. Credit packs keep their own prices, and credits people already bought stay as they are.`,
                  confirm: "Update the rate",
                  tone: "primary",
                  run: () => save((s) => withCredits(s, { usdRate: next }), `$1 now buys ${rateWords(next)} credits.`),
                  after: close,
                });
              }}
            />
          </span>
        ) : (
          <span className="flex flex-col gap-1">
            <span className="text-text-primary tabular-nums">{`${CURRENCY_UNIT[r.currency]} = ${rateWords(creditsPer(r.currency, rate))} credits`}</span>
            <span className="text-sm leading-sm text-text-secondary">{FOLLOWS_WORDS[r.currency]}</span>
          </span>
        ),
    },
    { key: "per", label: "Per credit cost", cell: (r) => <span className="tabular-nums">{perCreditWords(r.currency, rate)}</span> },
  ];

  const limit = (which: "min" | "max") => {
    const now = custom[which];
    const other = which === "min" ? custom.max : custom.min;
    return (
      <InlineValue
        label={which === "min" ? "Least a person can buy" : "Most a person can buy"}
        value={count(now)}
        unit="Credits"
        width="w-[200px]"
        error={(t) => limitError(which, t, other)}
        onSave={(text, close) => {
          const next = wholeOf(text)!;
          onAsk({
            title: "Update purchase limits",
            body: `People can buy ${which === "min" ? `at least ${creditsWord(next)}` : `up to ${creditsWord(next)}`} at a time as a custom amount, instead of ${count(now)}. Credits already bought stay as they are.`,
            confirm: "Update the limit",
            tone: "primary",
            run: () => save((s) => withCredits(s, { custom: { ...custom, [which]: next } }), `${which === "min" ? "The least" : "The most"} a person can buy is now ${creditsWord(next)}.`),
            after: close,
          });
        }}
      />
    );
  };

  return (
    <>
      <Panel title="Base credit rates">
        <p className="m-0 text-md leading-md text-text-secondary">What credits cost when someone buys a custom amount. Credit packs keep their own prices.</p>
        <DataTable<Row> caption="Base credit rates" columns={columns} rows={CURRENCIES.map((currency) => ({ currency }))} rowKey={(r) => r.currency} />
      </Panel>
      <Panel
        title="Custom credit"
        actions={
          <OnOff
            label="Custom credit amounts"
            on={custom.on}
            held={customHeld}
            reasonId="custom-held"
            onChange={() =>
              onAsk(
                custom.on
                  ? {
                      title: "Disable custom credits",
                      body: "People will no longer be able to buy an amount of credits of their own. They can only buy the credit packs.",
                      confirm: "Disable custom credits",
                      tone: "danger",
                      run: () => save((s) => withCredits(s, { custom: { ...custom, on: false } }), "Custom credit amounts are off."),
                    }
                  : {
                      title: "Enable custom credits",
                      body: `People can buy any amount of credits from ${count(custom.min)} to ${count(custom.max)}, at ${perCreditWords("usd", rate).replace("1 credit = ", "")} a credit.`,
                      confirm: "Enable custom credits",
                      tone: "primary",
                      run: () => save((s) => withCredits(s, { custom: { ...custom, on: true } }), "Custom credit amounts are on."),
                    },
              )
            }
          />
        }
      >
        <p className="m-0 text-md leading-md text-text-secondary">
          {custom.on ? "People can buy an amount of their own between these limits." : "Custom amounts are off. These limits apply once they are on again."}
          {customHeld && <span id="custom-held">{` They stay on while credit packs are off: ${ONE_WAY.toLowerCase()}`}</span>}
        </p>
        <dl className="m-0 flex flex-col">
          {(
            [
              ["Minimum credits purchase limit", "min"],
              ["Maximum purchase limit", "max"],
            ] as const
          ).map(([label, which], i) => (
            <div key={which} className={cn("flex flex-wrap items-center justify-between gap-6 py-6", i > 0 && "border-t border-solid border-border-subtle")}>
              <dt className="text-md leading-md text-text-primary">{label}</dt>
              <dd className="m-0">{limit(which)}</dd>
            </div>
          ))}
        </dl>
      </Panel>
    </>
  );
}

/** The Figma's "Enabled" switch beside a heading. Held when turning it off would leave no way to buy
 *  credits; the reason is said in the panel's line under the title (`reasonId`). */
export function OnOff({ label, on, held, reasonId, onChange }: { label: string; on: boolean; held: boolean; reasonId: string; onChange: () => void }) {
  return (
    <span className={cn("inline-flex items-center gap-4", TAP)}>
      <span aria-hidden className="text-md leading-md text-text-secondary">
        {on ? "Enabled" : "Disabled"}
      </span>
      <span aria-describedby={held ? reasonId : undefined}>
        <Toggle checked={on} aria-label={label} disabled={held} onChange={onChange} />
      </span>
    </span>
  );
}

// ── AI services ──────────────────────────────────────────────────────────────

function Services({ api, credits, onAsk }: TabProps) {
  const save = useSave(api);
  const { services } = credits;

  const edit = (key: ServiceKey, q: Quality | null, now: number) => (
    <InlineValue
      label={q ? `${serviceName(key)} at ${QUALITY_WORD[q]}` : serviceName(key)}
      value={String(now)}
      width={q ? "w-[96px]" : "w-[160px]"}
      unit={q ? undefined : "Credits"}
      error={serviceCostError}
      onSave={(text, close) => {
        const next = wholeOf(text)!;
        const s0 = services[key];
        const updated: ServiceCost = s0.byQuality && q ? { byQuality: true, cost: { ...s0.cost, [q]: next } } : { byQuality: false, cost: next };
        const what = q ? `${serviceName(key)} at ${QUALITY_WORD[q]}` : serviceName(key);
        onAsk({
          title: "Update service cost",
          body: `${what} takes ${creditsWord(next)} instead of ${count(now)}. Work already done keeps what it cost.`,
          confirm: "Update the cost",
          tone: "primary",
          run: () => save((s) => withCredits(s, { services: { ...creditsOf(s).services, [key]: updated } }), `${what} now takes ${creditsWord(next)}.`),
          after: close,
        });
      }}
    />
  );

  type Row = { key: ServiceKey };
  const columns: readonly Column<Row>[] = [
    {
      key: "service",
      label: "Service name",
      cell: (r) => (
        <span className="flex max-w-[360px] flex-col gap-1">
          <span className="font-medium text-text-primary">{serviceName(r.key)}</span>
          <span className="text-sm leading-sm text-text-secondary">{serviceLine(r.key)}</span>
        </span>
      ),
    },
    {
      key: "cost",
      label: "Credit cost",
      cell: (r) => {
        const s = services[r.key];
        if (!s.byQuality) return edit(r.key, null, s.cost);
        return (
          <span className="flex flex-wrap items-start gap-6">
            {QUALITIES.map((q) => (
              <span key={q} className="flex flex-col items-start gap-2 text-left">
                <span aria-hidden className="text-sm leading-sm text-text-secondary">
                  {QUALITY_WORD[q]}
                </span>
                {edit(r.key, q, s.cost[q])}
              </span>
            ))}
          </span>
        );
      },
    },
  ];

  return (
    <>
      <Panel title="AI service credit costs">
        <p className="m-0 text-md leading-md text-text-secondary">
          Credits each piece of AI work takes. Pieces with a Quality cost more at a higher one. A product&rsquo;s parts list and product videos cost nothing, so they have no row.
        </p>
        <DataTable<Row> caption="AI service credit costs" columns={columns} rows={SERVICE_KEYS.map((key) => ({ key }))} rowKey={(r) => r.key} />
      </Panel>
      <Panel title="A whole product">
        <p className="m-0 text-md leading-md text-text-secondary">What building every piece of one product comes to, its first concept picture included.</p>
        <Facts rows={QUALITIES.map((q) => [QUALITY_WORD[q], creditsWord(productCost(services, q))] as [string, string])} className="max-w-[480px]" />
      </Panel>
    </>
  );
}

// ── Credit packs ─────────────────────────────────────────────────────────────

type PackDialogState = { kind: "new" } | { kind: "edit"; pack: AdminPack } | { kind: "discounts" } | null;

function Packs({ api, credits, onAsk }: TabProps) {
  const save = useSave(api);
  const [dialog, setDialog] = React.useState<PackDialogState>(null);
  const [marking, setMarking] = React.useState<AdminPack | null>(null);
  const { packs } = credits;
  const current = packs.list.find((p) => p.id === packs.popular) ?? null;
  const put = (s: AdminPricingStore, list: AdminPack[], popular = creditsOf(s).packs.popular) =>
    withCredits(s, { packs: { ...creditsOf(s).packs, list, popular: popular && list.some((p) => p.id === popular) ? popular : null } });
  /** Whether people could still buy credits with this list of packs. */
  const leavesAWay = (list: AdminPack[], on = packs.on) => canBuyCredits({ custom: credits.custom, packs: { ...packs, on, list } });

  const columns: readonly Column<AdminPack>[] = [
    {
      key: "name",
      label: "Name",
      cell: (p) => (
        <span className="flex flex-col gap-1">
          <span className="font-medium text-text-primary">{p.name}</span>
          <span className="text-sm leading-sm text-text-secondary">{`Lasts ${p.validity} ${p.validity === 1 ? "month" : "months"}`}</span>
        </span>
      ),
    },
    {
      key: "popular",
      label: "Popular",
      cell: (p) => (
        <PopularStar
          name={p.name}
          popular={packs.popular === p.id}
          onMark={() => setMarking(p)}
          onUnmark={() => save((s) => withCredits(s, { packs: { ...creditsOf(s).packs, popular: null } }), `${p.name} is no longer marked most popular.`)}
        />
      ),
    },
    { key: "price", label: "Pack price", numeric: true, cell: (p) => <span className="tabular-nums">{price2(p.price)}</span> },
    { key: "credits", label: "Credits", numeric: true, cell: (p) => <span className="tabular-nums">{count(p.base)}</span> },
    { key: "bonus", label: "Bonus", numeric: true, cell: (p) => <span className="tabular-nums">{p.bonus ? `+${count(p.bonus)}` : "None"}</span> },
    { key: "total", label: "Total", numeric: true, cell: (p) => <span className="font-medium tabular-nums">{count(p.base + p.bonus)}</span> },
    {
      key: "visible",
      label: "Visibility",
      cell: (p) => {
        const list = packs.list.map((x) => (x.id === p.id ? { ...x, visible: !x.visible } : x));
        const held = p.visible && !leavesAWay(list);
        return (
          <span className={cn("inline-flex items-center gap-4", TAP)} title={held ? `${ONE_WAY} Turn custom amounts on first.` : undefined}>
            <Toggle
              checked={p.visible}
              disabled={held}
              aria-label={`Show ${p.name} on Plan & pricing`}
              onChange={() =>
                save((s) => put(s, list), p.visible ? `${p.name} is hidden from Plan & pricing.` : `${p.name} shows on Plan & pricing again.`)
              }
            />
            <span aria-hidden className="text-sm leading-sm text-text-secondary">
              {p.visible ? "Shown" : "Hidden"}
            </span>
          </span>
        );
      },
    },
  ];

  const packsHeld = packs.on && !canBuyCredits({ custom: credits.custom, packs: { ...packs, on: false } });

  return (
    <>
      <Panel
        title="Credit packs"
        actions={
          <>
            <OnOff
              label="Credit packs"
              on={packs.on}
              held={packsHeld}
              reasonId="packs-held"
              onChange={() =>
                onAsk(
                  packs.on
                    ? {
                        title: "Disable credit packs",
                        body: "Plan & pricing stops offering the packs. People can still buy a custom amount of credits, and credits bought with a pack stay theirs.",
                        confirm: "Disable credit packs",
                        tone: "danger",
                        run: () => save((s) => withCredits(s, { packs: { ...creditsOf(s).packs, on: false } }), "Credit packs are off."),
                      }
                    : {
                        title: "Enable credit packs",
                        body: "Plan & pricing offers the packs marked Shown again.",
                        confirm: "Enable credit packs",
                        tone: "primary",
                        run: () => save((s) => withCredits(s, { packs: { ...creditsOf(s).packs, on: true } }), "Credit packs are on."),
                      },
                )
              }
            />
            <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setDialog({ kind: "discounts" })}>
              Manage discounts
            </Button>
            <Button type="button" hierarchy="primary" size="md" className={TAP} onClick={() => setDialog({ kind: "new" })}>
              Add new pack
            </Button>
          </>
        }
      >
        <p className="m-0 text-md leading-md text-text-secondary">
          {packs.on ? "The packs people can buy on Plan & pricing › Credits, before a plan's discount." : "Credit packs are off: Plan & pricing doesn't offer them. You can still change them here."}
          {packsHeld && <span id="packs-held">{` They stay on while custom amounts are off: ${ONE_WAY.toLowerCase()}`}</span>}
        </p>
        {packs.list.length ? (
          <DataTable<AdminPack>
            caption="Credit packs"
            columns={columns}
            rows={packs.list}
            rowKey={(p) => p.id}
            menuOf={(p) => {
              const rest = packs.list.filter((x) => x.id !== p.id);
              const held = !leavesAWay(rest);
              return (
                <Menu
                  label={`Manage ${p.name}`}
                  align="end"
                  items={[
                    { id: "edit", label: "Edit", onSelect: () => setDialog({ kind: "edit", pack: p }) },
                    {
                      id: "delete",
                      label: "Delete",
                      danger: true,
                      disabled: held,
                      hint: held ? `${ONE_WAY} Turn custom amounts on first.` : undefined,
                      onSelect: () =>
                        onAsk({
                          title: `Delete the ${p.name} pack?`,
                          body: `It leaves Plan & pricing › Credits. Credits people bought with it stay theirs.`,
                          confirm: "Delete the pack",
                          tone: "danger",
                          run: () => save((s) => put(s, creditsOf(s).packs.list.filter((x) => x.id !== p.id)), `The ${p.name} pack is deleted.`),
                        }),
                    },
                  ]}
                  trigger={(props) => (
                    <button
                      {...props}
                      type="button"
                      aria-label={`More for ${p.name}`}
                      className="inline-flex size-[32px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary outline-none hover:bg-bg-subtle hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
                    >
                      <Icon icon={MoreVerticalIcon} size={20} />
                    </button>
                  )}
                />
              );
            }}
          />
        ) : (
          <p className="m-0 rounded-xl border border-dashed border-border px-8 py-10 text-center text-md leading-md text-text-secondary">
            No credit packs yet. Add one so people can buy credits in a few set amounts.
          </p>
        )}
      </Panel>
      {(dialog?.kind === "new" || dialog?.kind === "edit") && (
        <PackDialog
          editing={dialog.kind === "edit" ? dialog.pack : null}
          credits={credits}
          onClose={() => setDialog(null)}
          onSave={(pack) => {
            const editing = dialog.kind === "edit";
            const ok = save(
              (s) => {
                const list = creditsOf(s).packs.list;
                return put(s, editing ? list.map((x) => (x.id === pack.id ? pack : x)) : [...list, pack]);
              },
              editing ? `The ${pack.name} pack is saved.` : `The ${pack.name} pack is added.`,
            );
            if (ok) setDialog(null);
            return ok;
          }}
        />
      )}
      {dialog?.kind === "discounts" && (
        <DiscountsDialog
          credits={credits}
          onClose={() => setDialog(null)}
          onSave={(discounts) => {
            const ok = save((s) => withCredits(s, { discounts }), "Plan discounts on credits are saved.");
            if (ok) setDialog(null);
            return ok;
          }}
        />
      )}
      {marking && (
        <MarkPopularDialog
          kind="pack"
          name={marking.name}
          current={current && current.id !== marking.id ? current.name : null}
          onCancel={() => setMarking(null)}
          onConfirm={() => {
            const id = marking.id;
            if (save((s) => withCredits(s, { packs: { ...creditsOf(s).packs, popular: id } }), `${marking.name} is marked most popular.`)) setMarking(null);
          }}
        />
      )}
    </>
  );
}

function Loading() {
  return (
    <>
      <Header />
      <div aria-busy="true" aria-label="Loading AI credit settings" className="flex flex-col gap-8">
        <Skeleton className="h-[40px] w-full max-w-[420px] rounded-lg" />
        <div className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-[20px] w-full rounded-md" />
          ))}
        </div>
      </div>
    </>
  );
}

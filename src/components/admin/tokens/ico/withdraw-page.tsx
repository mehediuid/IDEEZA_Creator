"use client";

// Tokens › ICO › Withdraw Phase Payment Token (Figma Super Admin V2 › ICO: the empty page 13045:43771 with its
// Config ▾ menu open, the page with history 250:33819), in the panel's own parts.
// Shared decisions: money in dollars (a phase is paid in a dollar coin, USDT or USDC, one for one); each
// withdrawal said in a toast with Undo; acting on the chain asks for the wallet first; addresses short with
// a copy button.
// - Breadcrumb "ICO › Campaign Details › Withdraw Phase Payment Token" (the Figma left out the ICO root).
// - The Figma's "Config ▾ (Config / NC Phase)" is the campaign's phases: a DS Menu naming the phase shown,
//   kept in the address (?phase=), opening on the Active phase (else the newest).
// - Two figures, Sale Amount (what the phase took) and Withdrawn Amount; the grey panel's Payment Token
//   Balance (what is still in the contract, in the phase's coin) with Withdraw Tokens (the page's one brand
//   fill). The Figma draws no popup for it: it opens the Withdraw Tokens popup in the phase's coin, after
//   "Connect a Wallet" when none is connected; held with why while the balance is 0.
// - Withdrawal History: Amount · Withdrawal Date · Wallet Address, 11 rows a page, newest first; "No
//   withdrawal history available" while there is none.

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowDown01Icon, Folder02Icon, MoneyReceive01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Menu, Page, PageHeader, Skeleton, StateCard, buttonVariants, type MenuItem } from "@/components/ideeza";
import { DataTable, Pager, StatCards, type Column } from "@/components/freelance/kit";
import { PostToastProvider } from "@/components/innovations/toast";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { TRIGGER, TRIGGER_IDLE } from "@/components/blog/list/popover";
import { icoById, phaseMoneyOf, type IcoCampaign, type IcoPhase, type PaymentWithdrawal } from "@/lib/admin/ico";
import { countWords, dayWords, txOf, usdWords } from "@/lib/admin/tokens";
import { cn } from "@/lib/utils";
import { networkHoldOf } from "@/lib/admin/chains";
import { CopyAddress, usePagedBy } from "../../chain/chain-parts";
import { useNetworks } from "../../chain/use-chain-stores";
import { ConnectWalletDialog } from "../connect-wallet";
import { useMinute, useTokenWallet } from "../use-token-stores";
import { HeldButton, ICO_HREF, TAP, WITHDRAWALS_PER_PAGE, campaignHref, stampNow, useIcoChange } from "./ico-parts";
import { WithdrawDialog } from "./token-dialogs";

const TITLE = "Withdraw Phase Payment Token";
const trailOf = (id: string) => (
  <Breadcrumb trail={[{ label: "ICO", href: ICO_HREF }, { label: "Campaign Details", href: campaignHref(id) }, { label: TITLE }]} />
);

export function IcoWithdrawPage({ campaignId }: { campaignId: string }) {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading id={campaignId} />}>
          <WithdrawView campaignId={campaignId} />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

const COLUMNS: readonly Column<PaymentWithdrawal>[] = [
  { key: "amount", label: "Amount", cell: (w) => <span className="tabular-nums">{usdWords(w.amount)}</span> },
  { key: "date", label: "Withdrawal Date", cell: (w) => <span className="whitespace-nowrap tabular-nums">{dayWords(w.at)}</span> },
  { key: "wallet", label: "Wallet Address", cell: (w) => <CopyAddress address={w.wallet} what="wallet address" /> },
];

/** The phase shown first: the Active one, else the newest. */
const firstPhaseOf = (c: IcoCampaign): IcoPhase | null => c.phases.find((p) => p.active) ?? c.phases[c.phases.length - 1] ?? null;

function WithdrawView({ campaignId }: { campaignId: string }) {
  const search = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const now = useMinute();
  const { store, change } = useIcoChange();
  const networks = useNetworks().rows;
  const wallet = useTokenWallet();
  const [open, setOpen] = React.useState(false);
  const [connecting, setConnecting] = React.useState(false);
  const c = store ? icoById(store, campaignId) : null;
  const phase = c ? (c.phases.find((p) => p.id === search.get("phase")) ?? firstPhaseOf(c)) : null;
  const money = React.useMemo(() => (c && phase && store && now !== null ? phaseMoneyOf(c, phase, store, now) : null), [c, phase, store, now]);
  const { page, setPage, pageCount, pageRows } = usePagedBy(money?.history ?? [], WITHDRAWALS_PER_PAGE, phase?.id ?? "");

  if (!store || now === null || wallet.connected === null) return <Loading id={campaignId} />;
  if (!c) {
    return (
      <>
        <PageHeader breadcrumb={trailOf(campaignId)} title={TITLE} />
        <div className="flex justify-center py-32">
          <StateCard
            tone="empty"
            icon={<Icon icon={Folder02Icon} size={32} />}
            title="This campaign isn't here"
            body="The link may be wrong, or the campaign was deleted from the list."
            action={
              <Link href={ICO_HREF} className={buttonVariants({ hierarchy: "secondary", size: "md", className: TAP })}>
                Back to ICO Deploy
              </Link>
            }
          />
        </div>
      </>
    );
  }

  const pick = (id: string) => router.replace(`${pathname}?phase=${encodeURIComponent(id)}`, { scroll: false });
  const items: MenuItem[] = c.phases.map((p) => ({
    id: p.id,
    label: p.name,
    selected: p.id === phase?.id,
    hint: p.active ? "Active" : undefined,
    onSelect: () => pick(p.id),
  }));
  const phaseMenu = c.phases.length ? (
    <Menu
      label="Phase"
      align="end"
      items={items}
      trigger={(props) => (
        <button {...props} type="button" aria-label={`Phase: ${phase?.name ?? ""}`} className={cn(TRIGGER, TRIGGER_IDLE, "min-h-[40px] py-4")}>
          <span className="truncate">{phase?.name}</span>
          <Icon icon={ArrowDown01Icon} size={16} className="shrink-0" />
        </button>
      )}
    />
  ) : undefined;

  if (!phase || !money) {
    return (
      <>
        <PageHeader breadcrumb={trailOf(c.id)} title={TITLE} description={c.name} />
        <div className="flex justify-center rounded-xl border border-solid border-border-subtle px-8 py-24">
          <StateCard
            tone="empty"
            icon={<Icon icon={Folder02Icon} size={32} />}
            title="No phases yet"
            body="A phase's payments show here once the campaign has a phase. Add one on Campaign Details."
          />
        </div>
      </>
    );
  }

  const held = (networks && networkHoldOf(networks, c.networkId)) ?? (money.balance <= 0 ? `Nothing of ${phase.name}'s ${phase.currency} is left in the contract.` : null);
  const ask = () => (wallet.connected ? setOpen(true) : setConnecting(true));

  return (
    <>
      <PageHeader breadcrumb={trailOf(c.id)} title={TITLE} description={`${c.name} · ${phase.name}`} actions={phaseMenu} />
      <div className="flex flex-col gap-10">
        <StatCards
          items={[
            { label: "Sale Amount", value: usdWords(money.sale), note: `What ${phase.name} took` },
            { label: "Withdrawn Amount", value: usdWords(money.withdrawn), note: "Taken out to IDEEZA's wallet" },
          ]}
        />
        <section aria-label="Payment Token Balance" className="flex flex-col items-start gap-6 rounded-xl bg-bg-subtle px-8 py-8">
          <span className="text-md leading-md text-text-secondary">Payment Token Balance</span>
          <span className="text-3xl font-semibold leading-3xl tabular-nums text-text-brand">
            {countWords(money.balance)} {phase.currency}
          </span>
          <HeldButton held={held} hierarchy="primary" size="md" iconLeading={<Icon icon={MoneyReceive01Icon} size={16} />} onClick={ask}>
            Withdraw Tokens
          </HeldButton>
        </section>
        <section aria-labelledby="ico-history" className="flex flex-col gap-6 border-t border-solid border-border-subtle pt-10">
          <h2 id="ico-history" className="m-0 text-lg font-semibold leading-lg text-text-primary">
            Withdrawal History
          </h2>
          {money.history.length === 0 ? (
            <div className="flex justify-center rounded-xl border border-solid border-border-subtle px-8 py-24">
              <StateCard
                tone="empty"
                icon={<Icon icon={MoneyReceive01Icon} size={32} />}
                title="No withdrawal history available"
                body={`A withdrawal of ${phase.name}'s payments shows here.`}
              />
            </div>
          ) : (
            <>
              <DataTable<PaymentWithdrawal> caption={`Withdrawals of ${phase.name}`} columns={COLUMNS} rows={pageRows} rowKey={(w) => w.id} />
              <Pager page={page} pageCount={pageCount} onChange={setPage} />
            </>
          )}
        </section>
      </div>

      <ConnectWalletDialog
        open={connecting}
        onClose={() => setConnecting(false)}
        onConnected={() => setOpen(true)}
        action="To withdraw the phase's payments from the campaign's contract, connect the wallet that deployed it."
      />
      {open && wallet.address && (
        <WithdrawDialog
          unit={phase.currency}
          available={money.balance}
          onClose={() => setOpen(false)}
          onSubmit={(amount) => {
            const at = stampNow();
            const to = wallet.address ?? "";
            const ok = change(
              (s) => ({
                ...s,
                paymentWithdrawals: [
                  ...s.paymentWithdrawals,
                  { id: `pw-${at.toString(36)}`, campaignId: c.id, phaseId: phase.id, amount, wallet: to, tx: txOf(`pw:${c.id}:${at}`), at },
                ],
              }),
              `${countWords(amount)} ${phase.currency} withdrawn from ${phase.name} to your wallet.`,
            );
            if (ok) setOpen(false);
            return ok;
          }}
        />
      )}
    </>
  );
}

function Loading({ id }: { id: string }) {
  return (
    <>
      <PageHeader breadcrumb={trailOf(id)} title={TITLE} />
      <div aria-busy="true" aria-label="Loading the phase's payments" className="flex flex-col gap-10">
        <Skeleton className="h-[112px] w-full rounded-2xl" />
        <Skeleton className="h-[160px] w-full rounded-xl" />
        <Skeleton className="h-[240px] w-full rounded-xl" />
      </div>
    </>
  );
}

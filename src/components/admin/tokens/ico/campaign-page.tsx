"use client";

// Tokens › ICO › Campaign Details (Figma Super Admin V2 › ICO 102:20815: not connected 13013:41195, connected
// 13034:52363, the Phase tab 73:25340 and its menus and popups, Deposit Tokens 12969:65231, Withdraw Tokens
// 12969:64464, Purchase History 80:24678…, Referral History 84:18236… and its details 87:20169, Whitelist
// 87:22516 and Add Wallet 102:19840), in the panel's own parts, laid out as a presell campaign's page.
// Shared decisions: money in dollars, tokens with $IDZ, moments as "8-Sep-2025 | 06:12 AM" (Bangladesh time);
// every change said in a toast with Undo; a control that can't act now is greyed with why; one brand-filled
// button (Deposit Tokens); addresses short with a copy button, never an explorer link; acting on the chain
// asks for the wallet first.
// - Breadcrumb "ICO › Campaign Details"; the campaign's name under the title; Withdraw Deposited Tokens
//   (tonal, the Figma's light violet) · Deposit Tokens. Both open their popup; with no wallet connected,
//   "Connect a Wallet" comes first. Deposit waits while the sale is over; withdraw while nothing deposited
//   is left unsold.
// - The details card, three columns as drawn: Campaign Name, Total Referrals, Status, Paused, Contract
//   Address, Total Whitelist | Lockup Ends (Lockup Ended once it has), Expire Time (the D / H / M / S chips
//   to the second, the moment once it has come), Total Phase, Blockchain, Claim Amount | Max token sale,
//   Token Sold, Deposited Token, Raised Amount, Token Claimed, Current Balance ("Connect Wallet" while none
//   is). Then Withdraw Phase Payment Token (tonal), shown whether or not a wallet is connected: its page only
//   reads until you withdraw, and withdrawing asks for the wallet.
// - The Figma's four tabs, kept in the address (?tab=): Phase · Purchase History · Referral History ·
//   Whitelist.

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Folder02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Page, PageHeader, PillTabs, Skeleton, StateCard, buttonVariants } from "@/components/ideeza";
import { Panel } from "@/components/freelance/kit";
import { PostToastProvider } from "@/components/innovations/toast";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { figuresOf, icoById, icoStatusOf, pausedSinceOf, saleEndOf, type IcoCampaign, type IcoStore } from "@/lib/admin/ico";
import { countWords, dateTimeWords, idzWords, txOf, usdWords } from "@/lib/admin/tokens";
import { FactColumns } from "../../finance/income/income-parts";
import { CopyAddress } from "../../chain/chain-parts";
import { networkHoldOf } from "@/lib/admin/chains";
import { useNetworks } from "../../chain/use-chain-stores";
import { ConnectWalletDialog } from "../connect-wallet";
import { useMinute, useTokenWallet } from "../use-token-stores";
import { Countdown, HeldButton, ICO_HREF, IcoStatusBadge, LINK_BUTTON, TAP, stampNow, useIcoChange, useTreasury, withdrawHref, type Change } from "./ico-parts";
import { DepositDialog, WithdrawDialog } from "./token-dialogs";
import { PhaseTab } from "./phase-tab";
import { PurchaseTab } from "./purchase-tab";
import { ReferralTab } from "./referral-tab";
import { WhitelistTab } from "./whitelist-tab";

const TITLE = "Campaign Details";
const TRAIL = <Breadcrumb trail={[{ label: "ICO", href: ICO_HREF }, { label: "Campaign Details" }]} />;

type Tab = "phase" | "purchase" | "referral" | "whitelist";
const TABS: readonly { value: Tab; label: string }[] = [
  { value: "phase", label: "Phase" },
  { value: "purchase", label: "Purchase History" },
  { value: "referral", label: "Referral History" },
  { value: "whitelist", label: "Whitelist" },
];
const isTab = (x: string | null): x is Tab => TABS.some((t) => t.value === x);

export function IcoCampaignPage({ campaignId }: { campaignId: string }) {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <CampaignView campaignId={campaignId} />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

type Popup = "deposit" | "withdraw" | null;

function CampaignView({ campaignId }: { campaignId: string }) {
  const search = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const now = useMinute();
  const networks = useNetworks().rows;
  const { store, change } = useIcoChange();
  const wallet = useTokenWallet();
  const [popup, setPopup] = React.useState<Popup>(null);
  /** The move waiting for the wallet: it opens once "Connect a Wallet" is done. */
  const [connecting, setConnecting] = React.useState<Popup | "balance">(null);
  const c = store ? icoById(store, campaignId) : null;
  const treasury = useTreasury(c?.networkId ?? null, now);
  const raw = search.get("tab");
  const tab: Tab = isTab(raw) ? raw : "phase";
  const go = (t: Tab) => router.replace(t === "phase" ? pathname : `${pathname}?tab=${t}`, { scroll: false });

  if (!store || now === null || !networks || wallet.connected === null) return <Loading />;
  if (!c) return <NotHere />;

  const f = figuresOf(c, store, now);
  const status = icoStatusOf(c, now);
  const network = networks.find((n) => n.id === c.networkId) ?? null;
  const networkName = network?.name ?? "its blockchain";

  const ask = (p: Exclude<Popup, null>) => {
    if (wallet.connected) setPopup(p);
    else setConnecting(p);
  };
  const off = networkHoldOf(networks, c.networkId);
  // The contract never holds more than the campaign may sell.
  const room = Math.max(0, c.maxSale - f.deposited);
  const depositHeld =
    status === "expired"
      ? "The sale is over, so no more tokens go into its contract."
      : off
        ? off
        : room === 0
          ? "The contract has its Max token sale already."
          : treasury !== null && treasury <= 0
            ? `IDEEZA's wallet holds no $IDZ on ${networkName}. Mint some on $IDZ Token first.`
            : null;
  const withdrawHeld = off ?? (f.unsold <= 0 ? "Every deposited token is sold, so none can come back." : null);

  const actions = (
    <>
      <HeldButton held={withdrawHeld} hierarchy="tonal" size="md" onClick={() => ask("withdraw")}>
        Withdraw Deposited Tokens
      </HeldButton>
      <HeldButton held={depositHeld} hierarchy="primary" size="md" onClick={() => ask("deposit")}>
        Deposit Tokens
      </HeldButton>
    </>
  );

  return (
    <>
      {/* The buttons sit right of the title where they fit and wrap under it where they don't (the DS
          PageHeader's own actions slot never shrinks, so on a phone it ran past the page). */}
      <div className="mb-12 flex flex-wrap items-end justify-between gap-x-8 gap-y-6">
        <PageHeader
          className="mb-0 min-w-0 flex-1 basis-[20rem]"
          breadcrumb={TRAIL}
          title={TITLE}
          description={c.name}
          meta={c.sample ? <Badge tone="neutral">Sample campaign</Badge> : undefined}
        />
        <div className="flex min-w-0 flex-wrap items-center gap-4">{actions}</div>
      </div>
      <div className="flex flex-col gap-10">
        <Details
          c={c}
          f={f}
          now={now}
          networkName={network?.name ?? "—"}
          balance={wallet.connected ? (treasury === null ? "…" : `${countWords(treasury)} IDZ`) : null}
          onConnect={() => setConnecting("balance")}
        />
        <PillTabs<Tab> label="Campaign" items={TABS} value={tab} onChange={go} panelId="ico-panel" idOf={(t) => `ico-tab-${t}`} className="[&>*]:flex-auto [&>*]:whitespace-nowrap" />
        <div id="ico-panel" role="tabpanel" aria-labelledby={`ico-tab-${tab}`} className="flex flex-col gap-8">
          <TabBody tab={tab} c={c} store={store} now={now} change={change} />
        </div>
      </div>

      <ConnectWalletDialog
        open={connecting !== null}
        onClose={() => setConnecting(null)}
        onConnected={() => {
          if (connecting === "deposit" || connecting === "withdraw") setPopup(connecting);
          setConnecting(null);
        }}
        action={connecting === "withdraw" ? "To withdraw from the campaign's contract, connect the wallet that deployed it." : undefined}
      />
      {popup === "deposit" && wallet.address && treasury !== null && (
        <DepositDialog
          wallet={wallet.address}
          available={treasury}
          room={room}
          onClose={() => setPopup(null)}
          onSubmit={(amount) => {
            const at = stampNow();
            const ok = change(
              (s) => ({
                ...s,
                deposits: [
                  ...s.deposits,
                  { id: `dep-${at.toString(36)}`, campaignId: c.id, amount, wallet: wallet.address ?? "", tx: txOf(`dep:${c.id}:${at}`), at },
                ],
              }),
              `${idzWords(amount)} deposited into ${c.name}.`,
            );
            if (ok) setPopup(null);
            return ok;
          }}
        />
      )}
      {popup === "withdraw" && wallet.address && (
        <WithdrawDialog
          unit="IDZ"
          available={f.unsold}
          onClose={() => setPopup(null)}
          onSubmit={(amount) => {
            const at = stampNow();
            const ok = change(
              (s) => ({
                ...s,
                tokenWithdrawals: [
                  ...s.tokenWithdrawals,
                  { id: `wd-${at.toString(36)}`, campaignId: c.id, amount, wallet: wallet.address ?? "", tx: txOf(`wd:${c.id}:${at}`), at },
                ],
              }),
              `${idzWords(amount)} withdrawn from ${c.name} to your wallet.`,
            );
            if (ok) setPopup(null);
            return ok;
          }}
        />
      )}
    </>
  );
}

function TabBody({ tab, ...props }: { tab: Tab; c: IcoCampaign; store: IcoStore; now: number; change: Change }) {
  if (tab === "purchase") return <PurchaseTab {...props} />;
  if (tab === "referral") return <ReferralTab {...props} />;
  if (tab === "whitelist") return <WhitelistTab {...props} />;
  return <PhaseTab {...props} />;
}

// ── The details card ─────────────────────────────────────────────────────────

function Details({
  c,
  f,
  now,
  networkName,
  balance,
  onConnect,
}: {
  c: IcoCampaign;
  f: ReturnType<typeof figuresOf>;
  now: number;
  networkName: string;
  balance: string | null;
  onConnect: () => void;
}) {
  const status = icoStatusOf(c, now);
  const end = saleEndOf(c);
  const since = pausedSinceOf(c, now);
  const closedEarly = c.closedAt !== null && c.closedAt < c.endAt;
  return (
    <Panel>
      <FactColumns
        label="Campaign details"
        columns={[
          [
            ["Campaign Name", c.name],
            ["Total Referrals", countWords(f.referrals)],
            ["Status", <IcoStatusBadge key="s" status={status} />],
            ["Paused", since !== null ? `Paused since ${dateTimeWords(since)}` : "Not Paused"],
            ["Contract Address", <CopyAddress key="a" address={c.contract} what="contract address" />],
            ["Total Whitelist", countWords(f.whitelist)],
          ],
          [
            [now < c.lockupAt ? "Lockup Ends" : "Lockup Ended", <Countdown key="l" to={c.lockupAt} label="Lockup ends in" />],
            [closedEarly ? "Closed" : "Expire Time", closedEarly ? dateTimeWords(end) : <Countdown key="e" to={c.endAt} label="Expires in" />],
            ["Total Phase", countWords(c.phases.length)],
            ["Blockchain", networkName],
            ["Claim Amount", idzWords(f.toClaim)],
          ],
          [
            ["Max token sale", countWords(c.maxSale)],
            ["Token Sold", countWords(f.sold)],
            ["Deposited Token", idzWords(f.deposited)],
            ["Raised Amount", usdWords(f.raised)],
            ["Token Claimed", idzWords(f.claimed)],
            [
              "Current Balance",
              balance ?? (
                <button key="b" type="button" className={LINK_BUTTON} onClick={onConnect}>
                  Connect Wallet
                </button>
              ),
            ],
          ],
        ]}
      />
      <div className="flex justify-center border-t border-solid border-border-subtle pt-8">
        <Link href={withdrawHref(c.id)} className={buttonVariants({ hierarchy: "tonal", size: "md", className: TAP })}>
          Withdraw Phase Payment Token
        </Link>
      </div>
    </Panel>
  );
}

// ── Not here, loading ────────────────────────────────────────────────────────

function NotHere() {
  return (
    <>
      <PageHeader breadcrumb={TRAIL} title={TITLE} />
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

function Loading() {
  return (
    <>
      <PageHeader breadcrumb={TRAIL} title={TITLE} />
      <div aria-busy="true" aria-label="Loading the campaign" className="flex flex-col gap-10">
        <Skeleton className="h-[320px] w-full rounded-xl" />
        <Skeleton className="h-[48px] w-full rounded-lg" />
        <Skeleton className="h-[240px] w-full rounded-xl" />
      </div>
    </>
  );
}

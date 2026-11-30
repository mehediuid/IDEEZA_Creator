"use client";

// The payment page of a hire (plan B16–B25, E15–E18, F8–F12, F24, F27, F35; Figma S16–S20,
// O11–O14, O17). One page for both ways in: Hire Now on a proposal (on the proposal's terms) and
// Fund Escrow on an accepted direct offer (no proposal: on the offer's terms).
//
// Left: how you pay (the saved ways as radio rows, + Add payment method; D2's rule: the Demo
// wallet is the one that works), the token today's charge is paid in, and the Billing Address
// shared with Settings. Right (under it below a 1024 px page): the summary and the one primary.
// - Fixed: Confirm & Fund Escrow — the whole price goes into escrow.
// - Milestone: Fund Milestone 1 — milestone 1 now, each next one before its work starts.
// - Hourly: Start Hourly Contract — nothing is charged; the weekly limit, an optional monthly cap
//   and manual time are set here.
// Paying runs the Demo wallet's own request (connect, review, pay) and the hire lands in the same
// commit as the debit (rules.hire with the transaction hash), as a checkout lands a plan. Above
// "Ask before a purchase over" the button asks once more first. Then the one success modal for
// every hire (F27): "Escrow funded — order started" (hourly "Contract started") and Go to Order.
// A hire that can no longer go (already hired, a declined proposal, an offer that isn't accepted,
// an unknown id) shows a state card with the way back instead of the form.

import * as React from "react";
import Link from "next/link";
import { Alert02Icon, Tick02Icon, Wallet02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { useWalletStatus, type PayCoin } from "@/components/credits/payment-picker";
import { PurchaseConfirm } from "@/components/credits/purchase-confirm";
import { ModalFrame, NARROW_COLUMN, NARROW_WITH_RAIL, PageHeader, StateCard, TestnetDemoBadge, buttonVariants } from "@/components/ideeza";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { useWalletRequest } from "@/components/wallet/wallet-provider";
import { useDefaultToken } from "@/lib/account/payment";
import { needsConfirm } from "@/lib/create/credit-limits";
import { useMarket } from "@/lib/market/market-store";
import { centsOf } from "@/lib/freelance/money";
import { MONTHLY_PROBLEM, WEEKLY_PROBLEM, hireTargetOf, paySummaryOf, weeklyHoursOf, type HireTarget, type PaySummary } from "@/lib/freelance/pay";
import { freelancerOf } from "@/lib/freelance/people";
import { FREELANCE_HREF, jobHref, orderHref } from "@/lib/freelance/routes";
import { hire, hiredCopy, type HireInput } from "@/lib/freelance/rules";
import { changeFreelance, useFreelance } from "@/lib/freelance/store";
import type { FreelanceData, Order } from "@/lib/freelance/types";
import { useSettings } from "@/lib/settings/use-settings";
import { makerId } from "@/lib/wallet/demo-wallet";
import { shortfallOf } from "@/lib/wallet/request-view";
import { useDemoWallet } from "@/lib/wallet/use-demo-wallet";
import { cn } from "@/lib/utils";
import { FreelanceFrame } from "../freelance-frame";
import { BillingAddress } from "./billing-address";
import { ManualTime, PaySummaryCard, WeeklyLimit, type WeeklyPick } from "./pay-summary";
import { NOTHING_CHARGED, commitOf, escrowRequest } from "./use-fund";
import { AddPaymentMethod, TokenChoice, WaysToPay } from "./ways-to-pay";

export function HirePaymentPage({ jobId, proposalId }: { jobId: string; proposalId?: string }) {
  return (
    <FreelanceFrame active="jobs">
      <HirePayment jobId={jobId} proposalId={proposalId} />
    </FreelanceFrame>
  );
}

type Ready = Extract<HireTarget, { ok: true }>;

function crumbs(jobId: string | null) {
  return [
    { label: "My Jobs", href: FREELANCE_HREF },
    ...(jobId ? [{ label: "Job Details", href: jobHref(jobId) }] : []),
    { label: "Payment method" },
  ];
}

function HirePayment({ jobId, proposalId }: { jobId: string; proposalId?: string }) {
  const { data, now } = useFreelance();
  const { dialogOpen } = useWalletRequest();
  // From the moment Pay is pressed the page keeps the hire it showed, so the form stays as it was
  // under the wallet and the success modal (the live record says Order created once it lands).
  const [frozen, setFrozen] = React.useState<Ready | null>(null);
  const [orderId, setOrderId] = React.useState<string | null>(null);
  const [modalClosed, setModalClosed] = React.useState(false);
  const live = hireTargetOf(data, jobId, proposalId, now);
  const shown = frozen && !modalClosed ? frozen : live.ok ? live : null;

  if (!shown) {
    if (live.ok) return null;
    return (
      <div className="flex flex-col items-start gap-[24px]">
        <Breadcrumb trail={crumbs(data.jobs.some((j) => j.id === jobId) ? jobId : null)} />
        <StateCard
          tone={live.tone}
          titleAs="h1"
          icon={<Icon icon={live.tone === "error" ? Alert02Icon : Wallet02Icon} size={32} />}
          title={live.title}
          body={live.body}
          action={
            <Link href={live.action.href} className={buttonVariants({ hierarchy: "primary", size: "lg" })}>
              {live.action.label}
            </Link>
          }
        />
      </div>
    );
  }

  const order = orderId ? data.orders.find((o) => o.id === orderId) : undefined;
  return (
    <>
      <PayForm
        target={shown}
        onPayStart={() => setFrozen(shown)}
        onPayEnd={(id) => (id ? setOrderId(id) : setFrozen(null))}
      />
      {/* After the wallet's own "Payment successful" closes, never on top of it. */}
      {order && !modalClosed && !dialogOpen && <HiredModal order={order} onClose={() => setModalClosed(true)} />}
    </>
  );
}

function PayForm({
  target,
  onPayStart,
  onPayEnd,
}: {
  target: Ready;
  onPayStart: () => void;
  /** The new order's id once the hire landed; null when it didn't (the page lets go of the hire). */
  onPayEnd: (orderId: string | null) => void;
}) {
  const { now } = useFreelance();
  const { request } = useWalletRequest();
  const wallet = useWalletStatus();
  const demo = useDemoWallet();
  const { data: market } = useMarket();
  const defaultToken = useDefaultToken();
  const { confirmAbove } = useSettings().credits;
  // "back" is the list again after "Add a payment method" (the keyboard returns to its button).
  const [view, setView] = React.useState<"list" | "add" | "back">("list");
  const [coin, setCoin] = React.useState<PayCoin>(defaultToken);
  const [pick, setPick] = React.useState<WeeklyPick>(40);
  const [custom, setCustom] = React.useState("");
  const [monthlyOpen, setMonthlyOpen] = React.useState(false);
  const [monthly, setMonthly] = React.useState("");
  const [manual, setManual] = React.useState(true);
  const [paying, setPaying] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);
  const [asking, setAsking] = React.useState(false);
  // `paying` is state, so two presses in one tick would both read false: the lock is a ref.
  const inFlight = React.useRef(false);

  const { job, terms, source, proposal, offer } = target;
  const freelancer = freelancerOf(target.freelancerId);
  const hourly = terms.payType === "hourly";
  const weekly = pick === "custom" ? weeklyHoursOf(custom) : pick;
  const monthlyLimit = monthlyOpen ? centsOf(monthly) : null;
  const summary: PaySummary = paySummaryOf({ source, terms, delivery: proposal?.delivery ?? "", duration: job.duration, weekly, monthlyLimit });
  const charging = summary.charge > 0;

  const requestIn = (c: PayCoin) =>
    escrowRequest({
      payType: terms.payType,
      job: job.title,
      freelancerName: freelancer.name,
      milestone: terms.payType === "milestone" ? { number: 1, title: terms.milestones[0]?.title ?? "" } : undefined,
      cents: summary.escrow,
      coin: c,
    });
  const walletRequest = charging ? requestIn(coin) : null;
  // What the wallet would say at its review, said here first: the button waits with it.
  const shortIn = (r: NonNullable<typeof walletRequest>) =>
    demo && wallet.connected ? shortfallOf(r, makerId(demo.account), { wallet: demo, market, now }) : null;
  const short = walletRequest ? shortIn(walletRequest) : null;
  // When the other token covers it, the line says so (the default token is often IDZ, which a
  // whole hire rarely fits in).
  const otherCoin: PayCoin = coin === "IDZ" ? "USDT" : "IDZ";
  const otherFits = !!short && !shortIn(requestIn(otherCoin));

  const reason = !wallet.connected
    ? hourly
      ? "Connect your wallet to start the contract."
      : "Connect your wallet to pay."
    : hourly && weekly === null
      ? WEEKLY_PROBLEM
      : hourly && monthlyOpen && monthlyLimit === null
        ? MONTHLY_PROBLEM
        : short
          ? otherFits
            ? `${short.text} Pick ${otherCoin} under Select token to pay with it.`
            : short.text
          : null;

  const input: HireInput = {
    jobId: job.id,
    freelancerId: target.freelancerId,
    terms,
    ...(proposal ? { proposalId: proposal.id } : null),
    ...(offer ? { offerId: offer.id } : null),
    ...(hourly ? { weeklyLimit: weekly ?? undefined, monthlyLimit, manualAllowed: manual } : null),
  };

  const pay = async (confirmed = false) => {
    if (reason || paying || inFlight.current) return;
    setMessage(null);
    let orderId: string | undefined;
    const landed = (d: FreelanceData, txHash?: string) => {
      const h = hire(d, { ...input, ...(txHash ? { txHash } : null) }, Date.now());
      orderId = h.orderId;
      return h;
    };
    if (!walletRequest) {
      // Hourly: nothing is charged now, so no wallet request; the contract starts.
      onPayStart();
      const r = changeFreelance((d) => landed(d));
      onPayEnd(r.ok && orderId ? orderId : null);
      if (!r.ok) setMessage(r.reason);
      return;
    }
    if (!confirmed && needsConfirm(summary.charge / 100, confirmAbove)) {
      setAsking(true);
      return;
    }
    inFlight.current = true;
    setPaying(true);
    onPayStart();
    try {
      const result = await request(walletRequest, { commit: (proof) => commitOf((d) => landed(d, proof.txHash))() });
      onPayEnd(result.ok && orderId ? orderId : null);
      if (!result.ok) {
        setMessage(result.reason === "rejected" ? (result.message ?? NOTHING_CHARGED) : `${result.message || "The wallet couldn't take the payment."} Nothing was charged.`);
      }
    } finally {
      inFlight.current = false;
      setPaying(false);
    }
  };

  const limits = hourly ? (
    <>
      <WeeklyLimit
        pick={pick}
        onPick={(p) => {
          setPick(p);
          setMessage(null);
        }}
        custom={custom}
        onCustom={setCustom}
        customProblem={pick === "custom" && weekly === null ? WEEKLY_PROBLEM : null}
        monthlyOpen={monthlyOpen}
        onMonthlyOpen={(open) => {
          setMonthlyOpen(open);
          if (!open) setMonthly("");
        }}
        monthly={monthly}
        onMonthly={setMonthly}
        monthlyProblem={monthlyOpen && monthlyLimit === null ? MONTHLY_PROBLEM : null}
      />
      <ManualTime on={manual} onChange={setManual} />
    </>
  ) : undefined;

  return (
    <>
      <PageHeader breadcrumb={<Breadcrumb trail={crumbs(job.id)} />} title={view === "add" ? "Add a payment method" : "Payment method"} />
      <div className={NARROW_WITH_RAIL}>
        <div className={cn(NARROW_COLUMN, "flex flex-col gap-[32px]")}>
          {view === "add" ? (
            <AddPaymentMethod onDone={() => setView("back")} />
          ) : (
            <>
              <WaysToPay onAdd={() => setView("add")} focusAdd={view === "back"} />
              {charging && wallet.connected && <TokenChoice cents={summary.charge} coin={coin} onCoin={setCoin} />}
              <BillingAddress />
            </>
          )}
        </div>
        <div className="min-w-0">
          <PaySummaryCard
            summary={summary}
            freelancer={freelancer}
            terms={terms}
            limits={limits}
            cta={{ label: summary.primary, onClick: () => void pay(), loading: paying, reason, message }}
          />
        </div>
      </div>
      {confirmAbove !== null && (
        <PurchaseConfirm
          open={asking}
          amount={summary.charge / 100}
          limit={confirmAbove}
          what={terms.payType === "milestone" ? `Milestone 1 for ${freelancer.name}` : `The escrow for ${freelancer.name}`}
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            setAsking(false);
            void pay(true);
          }}
        />
      )}
    </>
  );
}

/** The one success modal for every hire (F27, O14): "Escrow funded — order started" or, hourly,
 *  "Contract started"; Go to Order opens the new order. */
function HiredModal({ order, onClose }: { order: Order; onClose: () => void }) {
  const copy = hiredCopy(order);
  const titleId = React.useId();
  const go = React.useRef<HTMLAnchorElement>(null);
  return (
    <ModalFrame open onClose={onClose} title={copy.title} labelledBy={titleId} describedBy={`${titleId}-body`} size="xs" initialFocus={go}>
      <div className="flex flex-col items-center gap-[16px] pb-[8px] text-center">
        <span aria-hidden className="inline-flex size-[60px] items-center justify-center rounded-full bg-bg-success text-text-on-brand">
          <Icon icon={Tick02Icon} size={36} strokeWidth={2.5} />
        </span>
        <h2 id={titleId} className="m-0 text-3xl font-semibold leading-3xl tracking-slight text-text-primary">
          {copy.title}
        </h2>
        <p id={`${titleId}-body`} className="m-0 max-w-[44ch] text-md leading-md text-text-secondary">
          {copy.body}
        </p>
        <Link ref={go} href={orderHref(order.id)} className={cn(buttonVariants({ hierarchy: "primary", size: "lg" }), "w-full")}>
          Go to Order
        </Link>
        {order.payType !== "hourly" && (
          <p className="m-0 flex flex-wrap items-center justify-center gap-[8px] text-sm leading-sm text-text-secondary">
            <TestnetDemoBadge /> Paid from your demo wallet. No real money moved.
          </p>
        )}
      </div>
    </ModalFrame>
  );
}

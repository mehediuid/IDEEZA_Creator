"use client";

// Secure Checkout for an accepted quote (plan F01–F22, X12, X19; Figma CO-22, CO-19, CO-21, CO-20,
// CO-01, CO-17, CO-02, CO-18, CO-03…CO-16). "Manufacturing Project › Quote Details › Checkout", the
// stepper Review · Shipping · Make Payment (`?step=`, so Back goes a step back), the step on the
// left and the Order Summary on the right (under it below a 1024 px page) on every step, built from
// the quote at the volume being paid for (`?volume=`, D8), the build time, the shipping method and
// the coupon (rules.checkoutSummaryOf: one price, F3).
//
// Pay & Confirm lands rules.payOrder — the order (Accepted), the quote Accepted, the draft's other
// open quotes Not chosen — and a draft from a bought Physical copy writes the units the order makes
// to that copy's units log (D2; the entry's id is `mfg_<order id>`). Card, PayPal and the saved card
// pay in test mode; Crypto pays through the demo wallet's own request (purpose "payManufacturing")
// and the order lands in the same commit as the debit, as a Freelance escrow does. Then Payment
// Successful (View Order) or Payment Failed (Retry / Cancel). From the moment Pay is pressed the
// page keeps the checkout it showed, so the form stays as it was under the wallet and the dialogs.
//
// A quote that can't be paid here (unknown, already paid, declined, expired, waiting for a parts
// review or a revised quote) shows a state card with the way back instead of the form (rule 6).

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Alert02Icon, FactoryIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { useWalletStatus } from "@/components/credits/payment-picker";
import { usePostToast } from "@/components/innovations/toast";
import { NARROW_COLUMN, NARROW_WITH_RAIL, PageHeader, StateCard, buttonVariants } from "@/components/ideeza";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { appendUnits } from "@/components/projects/purchased/units-store";
import { useWalletRequest } from "@/components/wallet/wallet-provider";
import { useDefaultToken } from "@/lib/account/payment";
import { QUOTE_VALID_DAYS, type BuildTimeId } from "@/lib/manufacturing/catalog";
import { arrivesByOf, cardBrandOf, cardErrorsOf, checkoutStepOf, coinPickOf, coinShortLine, manufacturingPayRequest, shipDateOf, type CardFields, type CheckoutStepId } from "@/lib/manufacturing/checkout";
import { manufacturerOf, type Manufacturer } from "@/lib/manufacturing/manufacturers";
import { coinAmountOf, weightKgOf } from "@/lib/manufacturing/price";
import { checkoutHref, hubHref, orderHref, quotesHref } from "@/lib/manufacturing/routes";
import {
  QUOTE_STATUS_LABEL,
  askRevision,
  checkoutSummaryOf,
  defaultAddressOf,
  draftOf,
  payOrder,
  payProblem,
  quoteOf,
  quoteStatusOf,
  requestOf,
  type PayInput,
} from "@/lib/manufacturing/rules";
import { changeManufacturing, useManufacturing } from "@/lib/manufacturing/store";
import type { Address, Draft, ManufacturingData, Quote, QuoteRequest } from "@/lib/manufacturing/types";
import { useMarket } from "@/lib/market/market-store";
import { availableOf } from "@/lib/wallet/balances";
import { makerId, readWallet, walletConnect } from "@/lib/wallet/demo-wallet";
import { shortfallOf } from "@/lib/wallet/request-view";
import { useActiveBuyer, useDemoWallet, writeDemoWallet } from "@/lib/wallet/use-demo-wallet";
import { cn } from "@/lib/utils";
import { ManufacturingFrame } from "../manufacturing-frame";
import { EMPTY_ADDRESS, addressErrorsOf, type AddressDraft } from "./address-dialogs";
import { CheckoutSummary } from "./order-summary";
import { PaymentStep, type Coin, type PayWay } from "./payment-step";
import { RequestReviseDialog } from "../quotes/dialogs";
import { FailedDialog, PaidDialog } from "./result-dialogs";
import { ReviewStep } from "./review-step";
import { rememberCard, useSavedCard } from "./saved-card";
import { ShippingStep } from "./shipping-step";
import { CheckoutStepper } from "./stepper";

export function CheckoutPage({ quoteId }: { quoteId: string }) {
  return (
    <ManufacturingFrame>
      {/* `?step=` and `?volume=` are read with useSearchParams, which needs a Suspense boundary. */}
      <React.Suspense fallback={null}>
        <Checkout quoteId={quoteId} />
      </React.Suspense>
    </ManufacturingFrame>
  );
}

/** The method the checkout opens on: FedEx, as the Figma's summary charges. */
const DEFAULT_METHOD = "fedex-express";
/** How long a test-mode card or PayPal payment takes, so Pay & Confirm shows it's working. */
const CARD_PROCESSING_MS = 900;

type Ready = { ok: true; quote: Quote; request: QuoteRequest; draft: Draft | null; m: Manufacturer; volume: number };
type Blocked = { ok: false; tone: "empty" | "error"; title: string; body: string; action: { label: string; href: string }; draftId: string | null };

/** The quote this checkout pays, at a quoted volume, or why it can't be paid here. */
function targetOf(data: ManufacturingData, quoteId: string, volumeParam: string | null, now: number): Ready | Blocked {
  const quote = quoteOf(data, quoteId);
  const request = quote ? requestOf(data, quote.requestId) : null;
  const m = quote ? manufacturerOf(quote.manufacturerId) : null;
  if (!quote || !request || !m) {
    return { ok: false, tone: "error", title: "This quote isn't here", body: "It may have been deleted with its draft.", action: { label: "Back to Manufacturing", href: hubHref("quotes") }, draftId: null };
  }
  const back = { label: "Back to Quotes", href: quotesHref(request.draftId) };
  const status = quoteStatusOf(quote, now);
  if (status === "accepted" && quote.orderId) {
    return { ok: false, tone: "empty", title: "This quote is paid", body: `Its order is ${quote.orderId}.`, action: { label: "Go to Order", href: orderHref(quote.orderId) }, draftId: request.draftId };
  }
  if (status !== "received") {
    const body = status === "expired" ? `Quotes are valid for ${QUOTE_VALID_DAYS} days. Re-Request it on the Quotes page to get a fresh one.` : `It reads ${QUOTE_STATUS_LABEL[status]}, so it can't be paid.`;
    return { ok: false, tone: "empty", title: `This quote is ${QUOTE_STATUS_LABEL[status]}`, body, action: back, draftId: request.draftId };
  }
  if (quote.revise) {
    return { ok: false, tone: "empty", title: "A revised quote is on its way", body: `${m.name} is revising this quote. The checkout opens again when it arrives.`, action: back, draftId: request.draftId };
  }
  if (!quote.partsReviewed) {
    return { ok: false, tone: "empty", title: "Review the suggested parts first", body: `${m.name} suggested other parts for some of yours. Review them on the Quotes page, then accept the quote again.`, action: back, draftId: request.draftId };
  }
  const asked = Number(volumeParam);
  const volume = quote.prices.some((p) => p.volume === asked) ? asked : (quote.prices[0]?.volume ?? request.volumes[0]);
  return { ok: true, quote, request, draft: draftOf(data, request.draftId), m, volume };
}

const crumbs = (draftId: string | null) => [
  { label: "Manufacturing", href: hubHref("quotes") },
  ...(draftId ? [{ label: "Quote Details", href: quotesHref(draftId) }] : []),
  { label: "Checkout" },
];

function Checkout({ quoteId }: { quoteId: string }) {
  const params = useSearchParams();
  const { data: live, now } = useManufacturing();
  const { dialogOpen } = useWalletRequest();
  // From the moment Pay is pressed the page keeps the record it showed (the live one says the
  // quote is paid once the order lands); it lets go when the payment didn't go or the dialog closes.
  const [frozen, setFrozen] = React.useState<ManufacturingData | null>(null);
  const [paid, setPaid] = React.useState<{ orderId: string; crypto: boolean } | null>(null);
  const data = frozen ?? live;
  const target = targetOf(data, quoteId, params.get("volume"), now);

  if (!target.ok) {
    return (
      <>
        <PageHeader breadcrumb={<Breadcrumb trail={crumbs(target.draftId)} />} title="Secure Checkout" />
        <StateCard
          tone={target.tone}
          icon={<Icon icon={target.tone === "error" ? Alert02Icon : FactoryIcon} size={32} />}
          title={target.title}
          body={target.body}
          action={
            <Link href={target.action.href} className={buttonVariants({ hierarchy: "primary", size: "lg" })}>
              {target.action.label}
            </Link>
          }
        />
      </>
    );
  }

  return (
    <>
      <CheckoutForm
        target={target}
        data={data}
        now={now}
        step={checkoutStepOf(params.get("step"))}
        onPayStart={() => setFrozen(live)}
        onPayEnd={(orderId, crypto) => (orderId ? setPaid({ orderId, crypto }) : setFrozen(null))}
      />
      {/* After the wallet's own "Payment successful" closes, never on top of it. */}
      {paid && !dialogOpen && (
        <PaidDialog
          orderId={paid.orderId}
          crypto={paid.crypto}
          onClose={() => {
            setPaid(null);
            setFrozen(null);
          }}
        />
      )}
    </>
  );
}

function CheckoutForm({
  target,
  data,
  now,
  step: asked,
  onPayStart,
  onPayEnd,
}: {
  target: Ready;
  data: ManufacturingData;
  now: number;
  step: CheckoutStepId;
  onPayStart: () => void;
  /** The new order's id once it landed; null when the payment didn't go. */
  onPayEnd: (orderId: string | null, crypto: boolean) => void;
}) {
  const router = useRouter();
  const toast = usePostToast();
  const { quote, request, draft, m, volume } = target;
  const { request: walletRequest } = useWalletRequest();
  const wallet = useWalletStatus();
  const demo = useDemoWallet();
  const { data: market } = useMarket();
  const { buyer } = useActiveBuyer();
  const savedCard = useSavedCard();
  const defaultToken = useDefaultToken();

  const [buildTime, setBuildTime] = React.useState<BuildTimeId>("standard");
  const [methodId, setMethodId] = React.useState(DEFAULT_METHOD);
  const [coupon, setCoupon] = React.useState<string | null>(null);
  const [billingSame, setBillingSame] = React.useState(true);
  const [billing, setBilling] = React.useState<AddressDraft>(EMPTY_ADDRESS);
  const [way, setWay] = React.useState<PayWay>("saved");
  const [card, setCard] = React.useState<CardFields>({ number: "", expiry: "", cvv: "" });
  const [touched, setTouched] = React.useState<Partial<Record<keyof CardFields, boolean>>>({});
  const [remember, setRemember] = React.useState(true);
  // U44: Crypto opens on the token that covers the total; a pick of yours wins after that.
  const [pickedCoin, setPickedCoin] = React.useState<Coin | null>(null);
  const [revising, setRevising] = React.useState(false);
  const [paying, setPaying] = React.useState(false);
  const [failed, setFailed] = React.useState<string | null>(null);
  // `paying` is state, so two presses in one tick would both read false: the lock is a ref.
  const inFlight = React.useRef(false);

  const shipTo: Address | null = defaultAddressOf(data);
  const cardDigits = card.number.replace(/\D/g, "");
  const baseInput: PayInput = {
    quoteId: quote.id,
    volume,
    buildTime,
    shippingMethodId: methodId,
    couponCode: coupon,
    shipToId: shipTo?.id ?? null,
    billTo: billingSame ? null : { id: "billing", ...billing, isDefault: false },
    method: way === "crypto" ? "crypto" : way === "paypal" ? "paypal" : "card",
    ...(way === "saved" ? { card: savedCard.last4 } : way === "card" ? { card: cardDigits.slice(-4) } : null),
  };
  const summary = checkoutSummaryOf(data, baseInput);

  // ── each step's reason (rule 5); a later step can't be opened before the one it needs ──
  const copy = draft?.copy ?? null;
  const reviewReason = copy && volume > copy.allowance ? `This copy can make ${copy.allowance} more ${copy.allowance === 1 ? "unit" : "units"}.` : null;
  const billingMissing = !billingSame && Object.keys(addressErrorsOf(billing)).length > 0;
  const shippingReason = !shipTo ? "Add a shipping address to continue." : billingMissing ? "Fill in the Billing Address: country, city and address." : null;
  const step: CheckoutStepId = reviewReason ? "review" : asked === "payment" && shippingReason ? "shipping" : asked;

  // Crypto (X12): the Total in the token, what the wallet holds, and the wallet's own check (it
  // also needs test ETH for the network fee).
  const ctx = { wallet: demo, market, now };
  const heldOf = (c: Coin): number => (demo ? Number(availableOf(makerId(demo.account), c, "baseSepolia", ctx)) : 0);
  const needOf = (c: Coin): number => (summary ? coinAmountOf(summary.totalCents, c) : 0);
  const coinPick = coinPickOf({ USDT: needOf("USDT"), IDZ: needOf("IDZ") }, { USDT: heldOf("USDT"), IDZ: heldOf("IDZ") }, defaultToken);
  const coin: Coin = pickedCoin ?? coinPick.coin;
  const input: PayInput = { ...baseInput, ...(way === "crypto" ? { coin } : null) };
  const coinNeed = needOf(coin);
  const balance = wallet.connected && demo ? heldOf(coin) : null;
  const payRequest = summary
    ? manufacturingPayRequest({ projectName: draft?.projectName ?? "Project", manufacturerName: m.name, quoteId: quote.id, volume, totalCents: summary.totalCents, coin })
    : null;
  const short = way === "crypto" && wallet.connected && demo && payRequest ? shortfallOf(payRequest, makerId(demo.account), ctx) : null;

  const cardErrors = cardErrorsOf(card, now);
  const cardShown = Object.fromEntries(Object.entries(cardErrors).filter(([k]) => touched[k as keyof CardFields]));
  const cardMissing = way === "card" && Object.keys(cardErrors).length > 0;
  const wayReason =
    way === "card" && Object.keys(cardErrors).length
      ? cardDigits || card.expiry || card.cvv
        ? "Check your card details."
        : "Fill in your card details."
      : way === "crypto" && !wallet.connected
        ? "Connect a wallet first."
        : (short?.text ?? null);
  const paymentReason = wayReason ?? payProblem(data, { ...input, ...(way === "crypto" ? { walletConnected: true, walletBalance: balance ?? 0 } : null) }, now);

  const go = (to: CheckoutStepId) => router.push(checkoutHref(quote.id, volume, to));

  /** payOrder, then the copy's units (D2). */
  const land = (extra: Partial<PayInput>) => {
    const r = changeManufacturing((d) => payOrder(d, { ...input, ...extra }, Date.now()));
    if (r.ok && copy) appendUnits({ id: `mfg_${r.orderId}`, copyKey: copy.copyKey, holder: buyer.id, units: volume, at: Date.now() });
    return r;
  };

  /** Pay & Confirm with the card form not filled (U22): every field says what it needs, and the
   *  keyboard goes to the first one. */
  const markCard = () => {
    setTouched({ number: true, expiry: true, cvv: true });
    window.setTimeout(() => document.querySelector<HTMLInputElement>('input[aria-invalid="true"]')?.focus(), 0);
  };

  const pay = async () => {
    if (cardMissing) {
      markCard();
      return;
    }
    if (paymentReason || inFlight.current || !payRequest) return;
    inFlight.current = true;
    setPaying(true);
    setFailed(null);
    onPayStart();
    try {
      if (way === "crypto") {
        let orderId: string | null = null;
        const result = await walletRequest(payRequest, {
          commit: (proof) => {
            const r = land({ txHash: proof.txHash, walletConnected: true, walletBalance: balance ?? 0 });
            if (!r.ok) return { ok: false, message: r.reason, conflict: true };
            orderId = r.orderId;
            return { ok: true };
          },
        });
        if (result.ok && orderId) {
          onPayEnd(orderId, true);
          return;
        }
        onPayEnd(null, true);
        setFailed(
          result.ok
            ? "The order couldn't be saved. Nothing was charged."
            : result.reason === "rejected"
              ? "Transaction rejected. Nothing was charged."
              : `${result.message || "The wallet couldn't take the payment."} Nothing was charged.`,
        );
        return;
      }
      // Card and PayPal take a moment, as a real payment does; the button shows it's working (U22).
      await new Promise((resolve) => window.setTimeout(resolve, CARD_PROCESSING_MS));
      const r = land({});
      if (!r.ok) {
        onPayEnd(null, false);
        setFailed(r.reason);
        return;
      }
      if (way === "card" && remember) rememberCard({ brand: cardBrandOf(cardDigits), last4: cardDigits.slice(-4), expiry: card.expiry.replace(/\s/g, "") });
      onPayEnd(r.orderId, false);
    } finally {
      inFlight.current = false;
      setPaying(false);
    }
  };

  /** The IDEEZA Wallet in "Connect Your Wallet": the demo wallet's current account connects. */
  const connect = () => {
    const w = readWallet();
    writeDemoWallet(walletConnect(w, makerId(w.account)));
  };

  const action =
    step === "review"
      ? { label: "Continue", onClick: () => go("shipping"), reason: reviewReason }
      : step === "shipping"
        ? { label: "Continue", onClick: () => go("payment"), reason: shippingReason }
        : { label: "Pay & Confirm", onClick: () => void pay(), reason: paying ? null : paymentReason, pressable: cardMissing, loading: paying };
  // U20: the one Arrives by date, from today, for the method picked.
  const arrivesBy = arrivesByOf(now, buildTime, quote.leadDays, methodId);

  return (
    <>
      <PageHeader breadcrumb={<Breadcrumb trail={crumbs(request.draftId)} />} title="Secure Checkout" />
      <div className={NARROW_WITH_RAIL}>
        <div className={cn(NARROW_COLUMN, "flex flex-col gap-[24px]")}>
          <CheckoutStepper current={step} onGo={go} />
          {step === "review" && (
            <ReviewStep
              m={m}
              quote={quote}
              request={request}
              volume={volume}
              buildTime={buildTime}
              onBuildTime={setBuildTime}
              onRevise={() => setRevising(true)}
              lastUnitCents={draft?.reorderOf?.unitCents ?? null}
            />
          )}
          {step === "shipping" && (
            <ShippingStep
              addresses={data.addresses}
              shipTo={shipTo}
              methodId={methodId}
              onMethod={setMethodId}
              weightKg={weightKgOf(request.parts, request.include, volume)}
              shipDate={shipDateOf(now, buildTime, quote.leadDays)}
              arrivesByFor={(id) => arrivesByOf(now, buildTime, quote.leadDays, id)}
              billingSame={billingSame}
              onBillingSame={setBillingSame}
              billing={billing}
              onBilling={setBilling}
            />
          )}
          {step === "payment" && (
            <PaymentStep
              saved={savedCard}
              way={way}
              onWay={setWay}
              card={card}
              onCard={setCard}
              cardErrors={cardShown}
              onCardBlur={(k) => setTouched((t) => ({ ...t, [k]: true }))}
              remember={remember}
              onRemember={setRemember}
              coin={coin}
              onCoin={setPickedCoin}
              coinNote={coinShortLine(coinPick)}
              coinAmount={coinNeed}
              balance={balance}
              wallet={wallet}
              onConnect={connect}
            />
          )}
        </div>
        <div className="min-w-0">
          {summary && <CheckoutSummary summary={summary} targetCents={request.targetCents} coupon={coupon} onCoupon={setCoupon} action={action} arrivesBy={arrivesBy} />}
        </div>
      </div>
      <RequestReviseDialog
        open={revising}
        onClose={() => setRevising(false)}
        onSend={(message) => {
          const r = changeManufacturing((d) => askRevision(d, quote.id, message, Date.now()));
          if (!r.ok) return r.reason;
          setRevising(false);
          toast(`Asked ${m.name} for a revised quote`);
          return null;
        }}
      />
      {failed && (
        <FailedDialog
          reason={failed}
          onCancel={() => setFailed(null)}
          onRetry={() => {
            setFailed(null);
            void pay();
          }}
        />
      )}
    </>
  );
}

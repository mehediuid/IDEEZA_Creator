"use client";

// Paying escrow from the Demo wallet (plan D2, X4): the one request a freelance payment sends —
// a hire's escrow (Confirm & Fund Escrow, Fund Milestone 1) and a later milestone's (Fund Escrow
// on an order) — and the hook the order page funds a later milestone with.
//
// The wallet's own dialog runs it (connect, review, pay) and the freelance change lands in the
// same commit as the debit, as a checkout lands a plan (credits/checkout-page.tsx). Payments
// aren't on: it is testnet, USDT one for one or IDZ at the one IDZ price.

import * as React from "react";
import { useWalletStatus } from "@/components/credits/payment-picker";
import { useWalletRequest } from "@/components/wallet/wallet-provider";
import { useDefaultToken, type PayToken } from "@/lib/account/payment";
import { coinAmount } from "@/lib/create/credit-pricing";
import { feeOf, usd2, withFee } from "@/lib/freelance/money";
import { fundTitleOf } from "@/lib/freelance/pay";
import { freelancerOf } from "@/lib/freelance/people";
import { fundStep, type Change } from "@/lib/freelance/rules";
import { changeFreelance } from "@/lib/freelance/store";
import type { FreelanceData, Order, OrderStep, PayType } from "@/lib/freelance/types";
import { useMarket } from "@/lib/market/market-store";
import { makerId } from "@/lib/wallet/demo-wallet";
import { shortfallOf } from "@/lib/wallet/request-view";
import type { WalletRequest } from "@/lib/wallet/types";
import { useDemoWallet } from "@/lib/wallet/use-demo-wallet";

export const NOTHING_CHARGED = "Payment cancelled in the wallet. Nothing was charged.";

/** The wallet request for one escrow payment. Its "Job" row names the wallet's activity line
 *  ("Funded escrow · Motor Driver Board"). */
export function escrowRequest(o: {
  payType: PayType;
  job: string;
  freelancerName: string;
  /** Which milestone this funds (1 for a hire); a fixed price names none. */
  milestone?: { number: number; title: string };
  /** What goes into escrow; the wallet charges it with the 10% platform fee on top. */
  cents: number;
  coin: PayToken;
}): WalletRequest {
  const amount = usd2(o.cents);
  return {
    kind: "transaction",
    purpose: "fundEscrow",
    identity: "maker",
    network: "baseSepolia",
    title: fundTitleOf(o.payType, o.freelancerName, o.milestone?.number),
    summary: [
      { label: "Job", value: o.job },
      { label: "Freelancer", value: o.freelancerName },
      ...(o.milestone ? [{ label: "Milestone", value: `${o.milestone.number}. ${o.milestone.title}` }] : []),
      { label: "Into escrow", value: amount },
      { label: "Platform fee (10%)", value: usd2(feeOf(o.cents)) },
      { label: "You pay", value: usd2(withFee(o.cents)) },
    ],
    note: "Testnet demo, no real money moves.",
    doneLine: `${amount} is held in escrow for ${o.freelancerName}.`,
    charge: { network: "baseSepolia", lines: [{ coin: o.coin, amount: String(coinAmount(withFee(o.cents) / 100, o.coin)) }] },
  };
}

/** A freelance change as the wallet's commit: a refusal ends the request with its reason and
 *  Close only (the order or job moved while the wallet was open, so Try again can't help). */
export function commitOf(change: (data: FreelanceData) => Change): () => { ok: true } | { ok: false; message: string; conflict: true } {
  return () => {
    const r = changeFreelance(change);
    return r.ok ? { ok: true } : { ok: false, message: r.reason, conflict: true };
  };
}

export type FundResult = { ok: true } | { ok: false; reason: string };

/**
 * Fund Escrow on a later milestone (C13, X4), for the order page: opens the Demo wallet for the
 * step's amount and lands `fundStep` in the same commit as the debit. It pays in the default token
 * when that covers it, else in the other token when that does (a milestone rarely fits in the
 * demo's IDZ); with neither, the default, and the wallet's review says what is short.
 * `ready` says the saved way to pay (the Demo wallet) is connected and `payWith` names it for
 * the confirm ("Demo wallet 0x12…ab"; the token is picked when it pays); without it the wallet's own dialog connects first.
 */
export function useFundStep(): {
  fund: (order: Order, step: OrderStep) => Promise<FundResult>;
  busy: boolean;
  ready: boolean;
  payWith: string | null;
} {
  const { request } = useWalletRequest();
  const defaultCoin = useDefaultToken();
  const wallet = useWalletStatus();
  const demo = useDemoWallet();
  const { data: market } = useMarket();
  const [busy, setBusy] = React.useState(false);
  // `busy` is state, so two presses in one tick would both read false: the lock is a ref.
  const inFlight = React.useRef(false);

  const fund = React.useCallback(
    async (order: Order, step: OrderStep): Promise<FundResult> => {
      if (inFlight.current) return { ok: false, reason: "A payment is already open in your wallet." };
      const index = order.steps.findIndex((s) => s.id === step.id);
      if (index < 0) return { ok: false, reason: "This milestone no longer exists." };
      inFlight.current = true;
      setBusy(true);
      try {
        const requestIn = (coin: PayToken) =>
          escrowRequest({
            payType: order.payType,
            job: order.title,
            freelancerName: freelancerOf(order.freelancerId).name,
            milestone: order.payType === "milestone" ? { number: index + 1, title: step.title } : undefined,
            cents: step.amount,
            coin,
          });
        const fits = (r: WalletRequest) => !demo || !shortfallOf(r, makerId(demo.account), { wallet: demo, market, now: Date.now() });
        const other: PayToken = defaultCoin === "IDZ" ? "USDT" : "IDZ";
        const inDefault = requestIn(defaultCoin);
        const inOther = requestIn(other);
        const req = fits(inDefault) || !fits(inOther) ? inDefault : inOther;
        const result = await request(req, {
          commit: (proof) => commitOf((d) => fundStep(d, order.id, step.id, Date.now(), proof.txHash))(),
        });
        if (result.ok) return { ok: true };
        if (result.reason === "rejected") return { ok: false, reason: result.message ?? NOTHING_CHARGED };
        return { ok: false, reason: `${result.message || "The wallet couldn't take the payment."} Nothing was charged.` };
      } finally {
        inFlight.current = false;
        setBusy(false);
      }
    },
    [request, defaultCoin, demo, market],
  );

  return { fund, busy, ready: wallet.connected, payWith: wallet.connected ? `Demo wallet ${wallet.short}` : null };
}

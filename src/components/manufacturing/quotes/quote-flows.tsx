"use client";

// Every step a quote button opens, in one place, so the Quotes page and the quote cards in
// Messages open the same ones (plan I03): View Details (the quote's drawer, or My Quote Details
// for a request still without a price), Withdraw (asks first, E09), Reject (CO26, E10), View Reason
// (RQ10), Review Parts (CO27, E14) — over the Quote Details drawer when opened from it — Request
// Revise (AFT02, I04) and Re-Request (UX study U41: Request Quote with that manufacturer ticked and
// the old answers filled in, to check before it goes). Decline Reason offers Find another
// manufacturer with the request's other ticks kept (U18). Round 2: the drawer's foot opens Request
// Revise (U40); Review Parts sends each part's choice, "Keep my part" asking for a new quote (U17). Each change goes through the record's rules;
// `notify` says how it went (the host's toast), a refusal in the same words.

import * as React from "react";
import { useRouter } from "next/navigation";
import { manufacturerOf } from "@/lib/manufacturing/manufacturers";
import { detailsKindOf, priceOf } from "@/lib/manufacturing/quotes-view";
import { quoteTotalCents } from "@/lib/manufacturing/price";
import { findAnotherHref, reRequestHref } from "@/lib/manufacturing/request-form";
import { approveParts, askRevision, declineParts, quoteOf, quoteStatusOf, rejectQuote, requestOf, withdrawQuote, type Change } from "@/lib/manufacturing/rules";
import { changeManufacturing, useManufacturing } from "@/lib/manufacturing/store";
import type { ManufacturingData } from "@/lib/manufacturing/types";
import { DeclinePartsDialog, DeclineReasonDialog, RejectQuoteDialog, RequestReviseDialog, ReviewPartsDialog, WithdrawRequestDialog } from "./dialogs";
import { QuoteDetailsDrawer, RequestDetailsDrawer } from "./drawers";

type Over = { kind: "withdraw" | "reject" | "reason" | "revise"; quoteId: string } | { kind: "parts" | "declineParts"; quoteId: string; volume: number };

export type QuoteFlows = {
  /** ⋯ View Details, View Quote, Accept: the drawer that fits the quote. */
  details: (quoteId: string, volume?: number) => void;
  /** My Quote Details, whatever the quote's state (a chat's request card). */
  request: (quoteId: string) => void;
  withdraw: (quoteId: string) => void;
  reject: (quoteId: string) => void;
  reason: (quoteId: string) => void;
  parts: (quoteId: string, volume?: number) => void;
  revise: (quoteId: string) => void;
  reRequest: (quoteId: string) => void;
  /** The drawers and dialogs: render once. */
  node: React.ReactNode;
};

export function useQuoteFlows(notify: (text: string) => void): QuoteFlows {
  const { data, now } = useManufacturing();
  const router = useRouter();
  const [details, setDetails] = React.useState<{ quoteId: string; volume?: number; asRequest?: boolean } | null>(null);
  const [over, setOver] = React.useState<Over | null>(null);

  const nameOf = React.useCallback(
    (quoteId: string) => {
      const q = quoteOf(data, quoteId);
      return (q && manufacturerOf(q.manufacturerId)?.name) || "The manufacturer";
    },
    [data],
  );

  /** Runs a change; true once it went (a refusal is said and false comes back). */
  const run = React.useCallback(
    (fn: (d: ManufacturingData) => Change, done: string): boolean => {
      const r = changeManufacturing(fn);
      notify(r.ok ? done : r.reason);
      return r.ok;
    },
    [notify],
  );

  const q = over ? quoteOf(data, over.quoteId) : null;
  const m = q ? manufacturerOf(q.manufacturerId) : null;
  const detailsQuote = details ? quoteOf(data, details.quoteId) : null;
  const kind = detailsQuote ? (details?.asRequest ? "request" : detailsKindOf(detailsQuote)) : null;
  const partsPrice = over?.kind === "parts" && q ? priceOf(q, over.volume) : null;
  // Find another manufacturer: the request's ticks, less the ones that said no or you said no to.
  const declinedRequest = over?.kind === "reason" && q ? requestOf(data, q.requestId) : null;
  const findHref = declinedRequest
    ? findAnotherHref(
        declinedRequest.draftId,
        declinedRequest.manufacturerIds,
        data.quotes.filter((x) => x.requestId === declinedRequest.id && ["declined", "rejected"].includes(quoteStatusOf(x, now))).map((x) => x.manufacturerId),
      )
    : null;
  const close = () => setOver(null);

  const node = (
    <>
      <QuoteDetailsDrawer
        key={`q-${details?.quoteId ?? ""}`}
        quoteId={kind === "quote" ? (details?.quoteId ?? null) : null}
        volume={details?.volume}
        covered={!!over}
        onClose={() => setDetails(null)}
        onReject={(id) => setOver({ kind: "reject", quoteId: id })}
        onReviewParts={(id, volume) => setOver({ kind: "parts", quoteId: id, volume })}
        onRevise={(id) => setOver({ kind: "revise", quoteId: id })}
      />
      <RequestDetailsDrawer
        quoteId={kind === "request" ? (details?.quoteId ?? null) : null}
        covered={!!over}
        onClose={() => setDetails(null)}
        onWithdraw={(id) => setOver({ kind: "withdraw", quoteId: id })}
      />
      <WithdrawRequestDialog
        open={over?.kind === "withdraw"}
        m={m}
        onCancel={close}
        onConfirm={() => {
          if (!over) return;
          if (run((d) => withdrawQuote(d, over.quoteId, Date.now()), `Request to ${nameOf(over.quoteId)} withdrawn`)) setDetails(null);
          close();
        }}
      />
      <RejectQuoteDialog
        open={over?.kind === "reject"}
        m={m}
        onNo={close}
        onYes={() => {
          if (!over) return;
          if (run((d) => rejectQuote(d, over.quoteId, Date.now()), `${nameOf(over.quoteId)}'s quote rejected`)) setDetails(null);
          close();
        }}
      />
      <DeclineReasonDialog open={over?.kind === "reason"} reason={q?.declineReason ?? null} findHref={findHref} onClose={close} />
      <RequestReviseDialog
        open={over?.kind === "revise"}
        onClose={close}
        onSend={(message) => {
          if (!over) return null;
          const r = changeManufacturing((d) => askRevision(d, over.quoteId, message, Date.now()));
          if (!r.ok) return r.reason;
          notify(`Revised quote asked from ${nameOf(over.quoteId)}`);
          close();
          return null;
        }}
      />
      <ReviewPartsDialog
        key={`p-${over?.quoteId ?? ""}`}
        open={over?.kind === "parts"}
        quote={over?.kind === "parts" ? q : null}
        parts={over?.kind === "parts" && q ? (requestOf(data, q.requestId)?.parts ?? []) : []}
        volume={over?.kind === "parts" ? over.volume : 0}
        costCents={partsPrice ? quoteTotalCents(partsPrice) : null}
        onClose={close}
        onApprove={() => {
          if (!over) return;
          if (run((d) => approveParts(d, over.quoteId, Date.now()), "Suggested parts accepted")) close();
        }}
        onDecline={() => over?.kind === "parts" && setOver({ kind: "declineParts", quoteId: over.quoteId, volume: over.volume })}
      />
      <DeclinePartsDialog
        key={`d-${over?.kind === "declineParts" ? over.quoteId : ""}`}
        open={over?.kind === "declineParts"}
        m={m}
        onCancel={() => over?.kind === "declineParts" && setOver({ kind: "parts", quoteId: over.quoteId, volume: over.volume })}
        onConfirm={(reason) => {
          if (!over) return;
          if (run((d) => declineParts(d, over.quoteId, Date.now(), reason), `Suggested parts declined. Talk to ${nameOf(over.quoteId)} in Messages`)) close();
        }}
      />
    </>
  );

  return {
    details: (quoteId, volume) => setDetails({ quoteId, volume }),
    request: (quoteId) => setDetails({ quoteId, asRequest: true }),
    withdraw: (quoteId) => setOver({ kind: "withdraw", quoteId }),
    reject: (quoteId) => setOver({ kind: "reject", quoteId }),
    reason: (quoteId) => setOver({ kind: "reason", quoteId }),
    parts: (quoteId, volume) => {
      const x = quoteOf(data, quoteId);
      setOver({ kind: "parts", quoteId, volume: volume ?? x?.prices[0]?.volume ?? 0 });
    },
    revise: (quoteId) => setOver({ kind: "revise", quoteId }),
    reRequest: (quoteId) => {
      const x = quoteOf(data, quoteId);
      const r = x ? requestOf(data, x.requestId) : null;
      if (!x || !r) {
        notify("This quote isn't here any more.");
        return;
      }
      router.push(reRequestHref(r.draftId, x.manufacturerId, r.id));
    },
    node,
  };
}

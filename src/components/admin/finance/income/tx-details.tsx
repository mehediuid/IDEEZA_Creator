"use client";

// One row's details on any Income Sources page: the dialog of its own source (the Report lists every
// source, so it opens whichever the row is).

import type { DayKey } from "@/lib/blog/date-range";
import type { IncomePage, ShownTx, TxAction } from "@/lib/admin/income-actions";
import { CreditDetails } from "./credit-details";
import { MarketDetails } from "./market-details";
import { PartDetails } from "./part-details";
import { ProviderDetails } from "./provider-details";
import { SubscriptionDetails } from "./subscription-details";

export function TxDetails({
  x,
  today,
  page,
  onClose,
  onAction,
  covered,
}: {
  x: ShownTx;
  today: DayKey;
  page: IncomePage;
  onClose: () => void;
  onAction: (a: TxAction) => void;
  /** A Note or Refund dialog is open over it. */
  covered?: boolean;
}) {
  const common = { today, page, onClose, onAction, covered };
  switch (x.source) {
    case "subscription":
      return <SubscriptionDetails x={x} {...common} />;
    case "credits":
      return <CreditDetails x={x} {...common} />;
    case "parts":
      return <PartDetails x={x} {...common} />;
    case "providers":
      return <ProviderDetails x={x} {...common} />;
    case "marketplace":
      return <MarketDetails x={x} {...common} />;
  }
}

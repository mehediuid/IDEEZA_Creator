"use client";

// A cancelled order gives its units back to the bought copy it was made from (plan H02, D2): paying
// wrote `mfg_<order id>` to the copy's units log (checkout-page.tsx); once the manufacturer agrees to
// the cancel, that entry leaves the log, so the copy can make those units again. It only reads the
// manufacturing record (it never plants the sample work) and works the sample manufacturers' due
// answers out in memory, so the purchased page catches a cancel that landed while you were away.

import * as React from "react";
import { removeUnits, useUnitsLog } from "@/components/projects/purchased/units-store";
import { useStoredKey } from "@/lib/key-store";
import { orderStatusOf } from "@/lib/manufacturing/rules";
import { settle } from "@/lib/manufacturing/sim";
import { decodeManufacturing, MANUFACTURING_KEY } from "@/lib/manufacturing/store";

export const UNITS_ENTRY_PREFIX = "mfg_";

export function useCancelledUnitsReturn(): void {
  const { hydrated, raw } = useStoredKey(MANUFACTURING_KEY);
  const log = useUnitsLog();
  React.useEffect(() => {
    if (!hydrated || raw === null) return;
    const ours = log.filter((e) => e.id.startsWith(UNITS_ENTRY_PREFIX));
    if (!ours.length) return;
    const decoded = decodeManufacturing(raw);
    if (!decoded) return;
    const now = Date.now();
    const { data } = settle(decoded, now);
    for (const e of ours) {
      const order = data.orders.find((o) => `${UNITS_ENTRY_PREFIX}${o.id}` === e.id);
      if (order && orderStatusOf(order, now) === "cancelled") removeUnits(e.id);
    }
  }, [hydrated, raw, log]);
}

/** Mount once where units or orders are shown. */
export function CancelledUnitsReturn(): null {
  useCancelledUnitsReturn();
  return null;
}

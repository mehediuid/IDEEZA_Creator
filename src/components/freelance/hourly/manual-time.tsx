"use client";

// Manual Time on / off (C19, C27, C32): one setting, reached from the order's ⋮ switch and from
// Order Details' "Disallow logging of manual time" box. Turning it off asks first (S29's words);
// turning it back on doesn't.

import * as React from "react";
import { ConfirmDialog } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { setManualAllowed } from "@/lib/freelance/rules";
import { changeFreelance } from "@/lib/freelance/store";
import type { Order } from "@/lib/freelance/types";

export function useManualTime(order: Order): { allowed: boolean; set: (allowed: boolean) => void; dialog: React.ReactNode } {
  const toast = usePostToast();
  const [asking, setAsking] = React.useState(false);
  const allowed = order.hourly?.manualAllowed ?? false;

  const apply = (next: boolean) => {
    const r = changeFreelance((d) => setManualAllowed(d, order.id, next));
    toast(r.ok ? (next ? "Manual time allowed" : "Manual time disallowed") : r.reason);
  };

  const set = (next: boolean) => {
    if (next === allowed) return;
    if (next) apply(true);
    else setAsking(true);
  };

  const dialog = (
    <ConfirmDialog
      open={asking}
      tone="primary"
      title="Disallow manual time logging?"
      confirmLabel="Yes, Disallow Manual Time"
      onCancel={() => setAsking(false)}
      onConfirm={() => {
        setAsking(false);
        apply(false);
      }}
    >
      Are you sure you want to disallow manual time logging for this order? Freelancers will only be able to log time using the tracker.
    </ConfirmDialog>
  );

  return { allowed, set, dialog };
}

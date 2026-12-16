"use client";

// "You're out of credits" with the way out (upgrade plan C1): when a balance
// can't pay for the next concept, say so where the prompt is, with the two
// fixes side by side — Buy credits (the dialog, in place) and the next plan up
// (plan-pitch.tsx). Nothing here stops anyone: the send stays as it was. When the
// credits come back is said only on a paid plan: Free's come once (owner 2026-11-24).
// A balance that is short but not empty says so in the AI workspace's words, "This needs 100
// credits. You have 50." (QA 2026-12-15: after a first Medium build Free has 50 left, and "You're
// out of credits" was untrue).

import * as React from "react";
import { CONCEPT_COST, useCredits } from "@/lib/create/credits";
import { useCreatePlan } from "@/lib/create/plan";
import { nextCreditsAt } from "@/lib/create/plans";
import { cn } from "@/lib/utils";
import { BuyCreditsButton } from "./buy-credits";
import { PlanPitchLine } from "./plan-pitch";

const ACTION =
  "rounded-sm text-md font-semibold leading-md text-text-link outline-none hover:text-text-link-hover focus-visible:ring-2 focus-visible:ring-border-focus";

export function OutOfCreditsLine({ className, need = CONCEPT_COST }: { className?: string; need?: number }) {
  const { hydrated, sub } = useCreatePlan();
  const { balance } = useCredits();
  const [now] = React.useState(() => Date.now());
  const nextAt = hydrated ? nextCreditsAt(sub, now) : null;
  const refill = nextAt !== null ? new Date(nextAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : null;
  return (
    <div role="status" className={cn("flex flex-col items-center gap-2 text-center", className)}>
      <p className="text-md leading-md text-text-secondary">
        {balance > 0
          ? `This needs ${need} ${need === 1 ? "credit" : "credits"}. You have ${balance}.`
          : `You're out of credits.${refill ? ` They refill on ${refill}.` : ""}`}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-2">
        <BuyCreditsButton need={need} className={ACTION}>
          Buy credits
        </BuyCreditsButton>
        <PlanPitchLine />
      </div>
    </div>
  );
}

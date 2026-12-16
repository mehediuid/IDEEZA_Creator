"use client";

// The creator journey on the phone (N3): a smaller glowing pill in the AI tab's top bar, beside ⋯ —
// "Earn 1,000" with the stage's ring — that opens the journey in a bottom sheet (M09). Only for
// Free, as on the web; the same steps, prize and Claim.

import * as React from "react";
import { Coins01Icon, GiftIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Sheet } from "@/components/mobile/kit/sheet";
import type { JourneyStage } from "@/lib/journey/steps";
import { cn } from "@/lib/utils";
import { DISPLAY, JourneyPanel, ON_STAGE, OrbitBorder, Ring, type JourneyAction } from "./journey-panel";
import { pillWords } from "./journey-pill";
import { useJourney } from "./use-journey";

export function PhoneJourneyPill({ onWrite }: { onWrite: () => void }) {
  const journey = useJourney();
  const [open, setOpen] = React.useState(false);
  const [celebrate, setCelebrate] = React.useState<JourneyStage | null>(null);

  // The last claim settles the journey, and `show` turns off at once: stay until its celebration
  // (Stage 5 done, the badge) is closed (QA 2026-12-15: it vanished before it could say so).
  if (!journey.show && !celebrate) return null;

  const words = pillWords(journey);
  const part = journey.now.claimable ? 1 : journey.now.doneInStage / journey.now.stage.steps.length;
  const dot = journey.now.news && !open && !journey.hidden;
  const close = () => {
    setOpen(false);
    setCelebrate(null);
  };
  const onAct = (a: JourneyAction) => {
    close();
    if ("focus" in a) requestAnimationFrame(onWrite);
  };

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={journey.hidden ? `${words.label} (hidden for now)` : words.label}
        onClick={() => {
          journey.markSeen();
          setOpen(true);
        }}
        className={cn(
          "relative inline-flex h-[36px] items-center gap-4 rounded-full pl-3 pr-7 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus",
          journey.hidden
            ? "border border-solid border-border bg-bg-surface pr-3 text-icon-brand"
            : cn("ix-offer-stage", ON_STAGE, words.hot && "ix-journey-hot"),
        )}
      >
        {!journey.hidden && <OrbitBorder radius={17.25} />}
        <Ring part={part} size={24}>
          <Icon icon={words.hot ? GiftIcon : Coins01Icon} size={12} className={journey.hidden ? "text-icon-secondary" : undefined} />
        </Ring>
        {!journey.hidden && (
          <span aria-hidden className="relative whitespace-nowrap text-sm font-semibold">
            {words.shortPre}
            <span className={DISPLAY}>{words.n}</span>
          </span>
        )}
        {dot && (
          <span aria-hidden className="absolute -right-1 -top-1 size-[10px] rounded-full bg-[color:var(--color-bg-warning)] ring-2 ring-[color:var(--color-bg-page)]" />
        )}
      </button>
      <Sheet open={open} onClose={close} title="Creator journey">
        <JourneyPanel
          journey={journey}
          celebrate={celebrate}
          phone
          onAct={onAct}
          onClaim={(stage) => {
            if (journey.claim(stage)) setCelebrate(stage);
          }}
          onClose={close}
        />
      </Sheet>
    </>
  );
}

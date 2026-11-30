"use client";

// View Details (D06, X8: the button had no screen): the manufacturer in the DS Drawer — a bottom
// sheet that fills the screen on a phone — with its card's facts (rating and reviews, place,
// "Sample manufacturer", what it says about itself, the fit against your draft and what fails, the
// capability and services chips, lead time, MOQ, est. cost, on-time, orders done, certifications)
// and the 14 Compare rows. The foot ticks it (Select / Selected) and asks it alone (Request
// Quote); both are off, with the reason, when it can't build the draft. While others are ticked
// the second button never drops them (UX study U18): "Add to request" ticks this one and closes,
// and once it is ticked it reads "Continue to quotes" with every tick.

import * as React from "react";
import Link from "next/link";
import { Avatar, Button, Drawer, buttonVariants } from "@/components/ideeza";
import { FactsList, MfrMeta, SampleTag } from "@/components/manufacturing/kit";
import { COMPARE_ROWS } from "@/lib/manufacturing/catalog";
import { fitOf } from "@/lib/manufacturing/fit";
import type { Manufacturer } from "@/lib/manufacturing/manufacturers";
import { manufacturerEstimateCents, servicesOf } from "@/lib/manufacturing/price";
import type { Draft } from "@/lib/manufacturing/types";
import { cn } from "@/lib/utils";
import { CapabilityChips, FitLine, MfrStats } from "./manufacturer-card";

const TAP = "[@media(pointer:coarse)]:min-h-[var(--touch-min)]";

export function ManufacturerDrawer({
  manufacturer: m,
  draft,
  onClose,
  ticked,
  onTick,
  requestHref,
  requestLabel = "Request Quote",
  onAdd,
}: {
  /** The manufacturer shown; null = closed. */
  manufacturer: Manufacturer | null;
  draft: Pick<Draft, "parts" | "include" | "quantity">;
  onClose: () => void;
  ticked?: boolean;
  /** Select / Selected in the foot; left out where ticking means nothing. */
  onTick?: () => void;
  /** Request Quote in the foot (this manufacturer alone, or every tick: see `requestLabel`). */
  requestHref?: string;
  /** The foot's second button when it goes with every tick ("Continue to quotes"). */
  requestLabel?: string;
  /** Others are ticked and this one isn't: "Add to request" ticks it in place of Request Quote. */
  onAdd?: () => void;
}) {
  const reasonId = React.useId();
  const fit = m ? fitOf(m, draft.parts, draft.include, servicesOf(draft.parts, draft.include), [draft.quantity]) : null;
  const cant = fit?.level === "cant";
  return (
    <Drawer
      open={!!m}
      onClose={onClose}
      title={m?.name ?? ""}
      description={m ? <MfrMeta m={m} reviews /> : undefined}
      width={560}
      footer={
        m && (onTick || requestHref || onAdd) ? (
          <div className="flex w-full flex-wrap items-center justify-end gap-[8px]">
            {onTick && (
              <Button hierarchy="secondary" size="md" aria-pressed={ticked} disabled={cant} aria-describedby={cant ? reasonId : undefined} onClick={onTick} className={TAP}>
                {ticked ? "Selected" : "Select"}
              </Button>
            )}
            {(requestHref || onAdd) &&
              (cant ? (
                <Button hierarchy="primary" size="md" disabled aria-describedby={reasonId} className={TAP}>
                  {onAdd ? "Add to request" : requestLabel}
                </Button>
              ) : onAdd ? (
                <Button hierarchy="primary" size="md" onClick={onAdd} className={TAP}>
                  Add to request
                </Button>
              ) : (
                <Link href={requestHref!} className={cn(buttonVariants({ hierarchy: "primary", size: "md" }), TAP)}>
                  {requestLabel}
                </Link>
              ))}
          </div>
        ) : undefined
      }
    >
      {m && fit && (
        <div className="flex flex-col gap-[24px] [container-type:inline-size]">
          <div className="flex flex-wrap items-center justify-between gap-[12px]">
            <Avatar initials={m.initials} color={m.tone} size="lg" />
            <SampleTag />
          </div>
          <p className="m-0 max-w-[62ch] text-md leading-md text-text-secondary">{m.tagline}</p>
          <FitLine fit={fit} id={reasonId} />
          <CapabilityChips m={m} parts={draft.parts} />
          <div className="border-t border-solid border-border-subtle pt-[16px]">
            <MfrStats m={m} estimateCents={manufacturerEstimateCents(m, draft)} quantity={draft.quantity} />
          </div>
          <FactsList
            rows={[
              ["Orders done", m.ordersDone.toLocaleString("en-US")],
              ["Certifications", m.certifications.join(" · ")],
            ]}
          />
          <section aria-labelledby={`${reasonId}-compare`} className="flex flex-col gap-[12px] border-t border-solid border-border-subtle pt-[16px]">
            <h3 id={`${reasonId}-compare`} className="m-0 text-lg font-semibold leading-lg text-text-primary">
              Capability
            </h3>
            <FactsList rows={COMPARE_ROWS.map((r) => [r.label, m.compare[r.key]] as const)} />
          </section>
        </div>
      )}
    </Drawer>
  );
}

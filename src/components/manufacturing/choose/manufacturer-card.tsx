"use client";

// A manufacturer's card on Select Manufacturer (D02–D09; RQ05, RQ03): the header row (initials,
// company, ★ rating · city, country, "Sample manufacturer", the tick box), the fit badge with what
// fails under it (X7), the capability chips with ✓ where they match your boards, SERVICES, the
// stats (Lead time, MOQ, Est. cost, On-time), the certifications, View Details and Request Quote.
//
// Ticked, the card takes the brand edge and keeps only View Details (RQ03). While another card is
// ticked, Request Quote reads "Add to request" and ticks this one, so the others aren't dropped
// (UX study U18). Can't build this: the tick and Request Quote are off, and the fails line is the
// reason they point to (F18). EST. COST names the quantity it prices and the price per unit (U8).
// Below a 480 px card (a phone; desktop cards are ~540 px and keep the Figma's one row) the name
// has its own row, the chip and the tick the next one (U32).
// UX study round 2: the fit counts the minimum order (U13) and a Partial fit says when it is
// likely to decline (U14); a chip is marked as matching or not only where the fit checks it (U39).
// The pieces also make the details drawer (manufacturer-drawer.tsx).

import * as React from "react";
import Link from "next/link";
import { Tick02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, Checkbox, Tag, buttonVariants } from "@/components/ideeza";
import { FitBadge, MfrAvatar, SampleTag } from "@/components/manufacturing/kit";
import { SERVICE_CHIP, chipsOf, type Fit } from "@/lib/manufacturing/fit";
import type { Manufacturer } from "@/lib/manufacturing/manufacturers";
import { pcs, usd } from "@/lib/manufacturing/money";
import { perUnitText } from "@/lib/manufacturing/quotes-view";
import { cn } from "@/lib/utils";

const CAPS = "m-0 text-xs font-semibold uppercase leading-xs tracking-caps text-text-secondary";
const TAP = "[@media(pointer:coarse)]:min-h-[var(--touch-min)]";

/** The fit badge, and what fails on a Partial fit or Can't build this. A Partial fit that can't
 *  make a board or part limit says "Likely to decline: …" before you send (U14). */
export function FitLine({ fit, id }: { fit: Fit; id?: string }) {
  const declines = fit.level === "partial" ? (fit.declines ?? []) : [];
  return (
    <div className="flex flex-col items-start gap-[4px]">
      <FitBadge fit={fit} />
      {fit.fails.length > 0 && (
        <p id={id} className={cn("m-0 text-sm leading-sm", fit.level === "cant" ? "text-text-error" : "text-text-secondary")}>
          {fit.fails.join(" · ")}
        </p>
      )}
      {declines.length > 0 && <p className="m-0 text-sm font-medium leading-sm text-text-warning">Likely to decline: {declines.join(" · ")}</p>}
    </div>
  );
}

/** Capability chips (✓ where it matches the boards) and the SERVICES chips. */
export function CapabilityChips({ m, parts }: { m: Manufacturer; parts: Parameters<typeof chipsOf>[1] }) {
  return (
    <div className="flex flex-col gap-[12px]">
      <ul role="list" aria-label="Capability" className="m-0 flex flex-wrap gap-[6px] p-0">
        {chipsOf(m, parts).map((c) => (
          <li key={c.label}>
            <Tag size="md" icon={c.ok === true ? <Icon icon={Tick02Icon} size={14} /> : undefined}>
              {c.label}
              {c.ok === false && <span className="sr-only"> (doesn&apos;t match your boards)</span>}
            </Tag>
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-[6px]">
        <p className={CAPS}>Services</p>
        <ul role="list" aria-label="Services" className="m-0 flex flex-wrap gap-[6px] p-0">
          {m.services.map((s) => (
            <li key={s}>
              <Tag size="md">{SERVICE_CHIP[s]}</Tag>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** LEAD TIME · MOQ · EST. COST (for the draft's quantity, with the price per unit) · ON-TIME. */
export function MfrStats({ m, estimateCents, quantity }: { m: Manufacturer; estimateCents: number; quantity: number }) {
  const stats: [string, React.ReactNode, string?, string[]?][] = [
    ["Lead time", `${m.leadDays} days`],
    ["MOQ", pcs(m.moq)],
    ["Est. cost", usd(estimateCents), undefined, [`for ${pcs(quantity)}`, perUnitText(estimateCents, quantity)]],
    ["On-time", `${m.onTimePct}%`, "text-text-success"],
  ];
  return (
    <dl className="m-0 grid grid-cols-2 gap-[12px] [@container(min-width:360px)]:grid-cols-4">
      {stats.map(([k, v, tone, under]) => (
        <div key={k} className="flex min-w-0 flex-col gap-[2px]">
          <dt className={CAPS}>{k}</dt>
          <dd className={cn("m-0 text-md font-semibold leading-md tabular-nums text-text-primary", tone)}>{v}</dd>
          {under?.map((line) => (
            <dd key={line} className="m-0 text-sm leading-sm tabular-nums text-text-secondary">
              {line}
            </dd>
          ))}
        </div>
      ))}
    </dl>
  );
}

export function ManufacturerCard({
  m,
  fit,
  parts,
  estimateCents,
  quantity,
  ticked,
  anyTicked,
  onTick,
  onDetails,
  requestHref,
}: {
  m: Manufacturer;
  fit: Fit;
  parts: Parameters<typeof chipsOf>[1];
  estimateCents: number;
  /** The draft's quantity, which EST. COST prices. */
  quantity: number;
  ticked: boolean;
  /** Another card is ticked: Request Quote becomes Add to request. */
  anyTicked: boolean;
  onTick: () => void;
  onDetails: () => void;
  requestHref: string;
}) {
  const reasonId = React.useId();
  const cant = fit.level === "cant";
  const ask = anyTicked ? "Add to request" : "Request Quote";
  return (
    <article
      aria-label={m.name}
      className={cn(
        "flex h-full min-w-0 flex-col gap-[16px] rounded-xl border border-solid bg-bg-surface px-[16px] py-[16px]",
        ticked ? "border-border-brand" : "border-border",
      )}
    >
      <div className="flex flex-wrap items-center gap-[12px] rounded-lg border border-solid border-border-subtle px-[12px] py-[12px]">
        <MfrAvatar m={m} size="md" className="min-w-0 basis-full [@container(min-width:480px)]:basis-0 [@container(min-width:480px)]:flex-1" />
        <SampleTag />
        <button
          type="button"
          role="checkbox"
          aria-checked={ticked}
          aria-disabled={cant || undefined}
          aria-label={`Select ${m.name}`}
          aria-describedby={cant ? reasonId : undefined}
          onClick={() => {
            if (!cant) onTick();
          }}
          className={cn(
            "ml-auto inline-flex size-[32px] shrink-0 items-center justify-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-border-focus [@media(pointer:coarse)]:size-[var(--touch-min)]",
            cant ? "cursor-not-allowed" : "cursor-pointer",
          )}
        >
          <Checkbox checked={ticked} disabled={cant} decorative size="sm" />
        </button>
      </div>
      <FitLine fit={fit} id={reasonId} />
      <CapabilityChips m={m} parts={parts} />
      <div className="border-t border-solid border-border-subtle pt-[12px]">
        <MfrStats m={m} estimateCents={estimateCents} quantity={quantity} />
      </div>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-[12px]">
        <p className="m-0 min-w-0 text-sm leading-sm text-text-secondary">{m.certifications.join(" · ")}</p>
        <div className="flex flex-wrap items-center gap-[8px]">
          <Button hierarchy="secondary" size="sm" onClick={onDetails} className={TAP}>
            View Details
          </Button>
          {!ticked &&
            (cant ? (
              <Button hierarchy="primary" size="sm" disabled aria-describedby={reasonId} className={TAP}>
                {ask}
              </Button>
            ) : anyTicked ? (
              <Button hierarchy="primary" size="sm" onClick={onTick} className={TAP}>
                {ask}
              </Button>
            ) : (
              <Link href={requestHref} className={cn(buttonVariants({ hierarchy: "primary", size: "sm" }), TAP)}>
                {ask}
              </Link>
            ))}
        </div>
      </div>
    </article>
  );
}

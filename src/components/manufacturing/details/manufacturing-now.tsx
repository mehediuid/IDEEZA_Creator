"use client";

// Where a project or a product stands in Manufacturing, on its own page (owner, 2026-11-30: "the
// product or project that is in manufacturing — some info about it should be visible on the first
// page"; then: "it's in manufacturing, and there's no way to tell"). Owner only: the caller shows
// it where the owner's facts show. Nothing in Manufacturing → nothing drawn. The way in stays the
// ⋯ menu's Send to manufacturing.
//
//   ┌──────────────────────────────────────────────────────────────────────────┐
//   │ [🏭]  In manufacturing  [Refund Requested]                  [View order] │
//   │       ORD-102389 · 200 pcs · Waiting for the manufacturer                │
//   │       Also in Manufacturing: 1 quote request                             │
//   └──────────────────────────────────────────────────────────────────────────┘
//
// The head says the stage in plain words (manufacturingHeadOf), the order's own chip and row line
// say what it waits on, and one button opens it. In a narrow column the button goes under the words.
// The status, its words and its link come from lib/manufacturing/project-status.ts (the one that
// needs the person most).

import * as React from "react";
import Link from "next/link";
import { FactoryIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { linkVariants } from "@/components/ideeza";
import { LinkButton } from "@/components/freelance/job/parts";
import { pcs } from "@/lib/manufacturing/money";
import {
  manufacturingHeadOf,
  manufacturingStatusOf,
  manufacturingWordsOf,
  type ManufacturingStatus,
  type ManufacturingTarget,
} from "@/lib/manufacturing/project-status";
import { useManufacturing } from "@/lib/manufacturing/store";
import { cn } from "@/lib/utils";
import { OrderChip } from "../kit";

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function partsOf(s: ManufacturingStatus): { chip: React.ReactNode; text: string; link: string } {
  switch (s.kind) {
    case "order":
      return { chip: <OrderChip status={s.status} />, text: [s.order.id, pcs(s.order.volume), s.line].filter(Boolean).join(" · "), link: "View order" };
    case "checkout":
      return { chip: null, text: "Not paid yet. Production starts once you pay.", link: "Continue to checkout" };
    case "quotes": {
      const words = [s.received ? count(s.received, "quote received", "quotes received") : null, s.waiting ? count(s.waiting, "manufacturer", "manufacturers") + " still quoting" : null];
      return { chip: null, text: words.filter(Boolean).join(" · "), link: "View quotes" };
    }
    case "draft":
      return { chip: null, text: "Not sent to manufacturers yet", link: "Open draft" };
    case "made":
      return { chip: <OrderChip status={s.status} />, text: `${s.order.id} · ${pcs(s.order.volume)}`, link: "View order" };
  }
}

/** "In manufacturing · In Progress · +1 quote request" for a My projects card, when it has work in
 *  Manufacturing; else nothing (owner 2026-11-30: My projects says which ones are). Plain text: the
 *  card's one link is the card itself. */
export function ManufacturingCardLine({ target }: { target: ManufacturingTarget }) {
  const { hydrated, data, now } = useManufacturing();
  const s = hydrated ? manufacturingStatusOf(data, target, now) : null;
  if (!s) return null;
  return (
    <p className="mt-[2px] flex min-w-0 items-center gap-[6px] text-sm leading-sm text-text-secondary">
      <Icon icon={FactoryIcon} size={14} className="shrink-0" />
      <span className="truncate">{manufacturingWordsOf(s)}</span>
    </p>
  );
}

export function ManufacturingNow({ target, className }: { target: ManufacturingTarget; className?: string }) {
  const { hydrated, data, now } = useManufacturing();
  const s = React.useMemo(() => (hydrated ? manufacturingStatusOf(data, target, now) : null), [hydrated, data, target, now]);
  if (!s) return null;
  const { chip, text, link } = partsOf(s);
  return (
    <section aria-label="Manufacturing" className={cn("flex items-start gap-4 rounded-lg border border-solid border-border bg-bg-surface p-4", className)}>
      <span aria-hidden className="inline-flex size-[40px] shrink-0 items-center justify-center rounded-md bg-bg-brand-subtle text-text-brand">
        <Icon icon={FactoryIcon} size={20} />
      </span>
      {/* The words, then the button: beside them while there is room, else under them (lined up with the words). */}
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-1 basis-[240px] flex-col gap-1">
          <p className="m-0 flex flex-wrap items-center gap-x-3 gap-y-1 text-md font-semibold leading-md text-text-primary">
            {manufacturingHeadOf(s)}
            {chip}
          </p>
          {text && <p className="m-0 text-sm leading-sm text-text-secondary [overflow-wrap:anywhere]">{text}</p>}
          {/* What else is open, by name, each opening its own place (owner, on "+1 more": "what is this?"). */}
          {s.others.length > 0 && (
            <p className="m-0 text-sm leading-sm text-text-secondary">
              Also in Manufacturing:{" "}
              {s.others.map((o, i) => (
                <React.Fragment key={o.label}>
                  {i > 0 && " · "}
                  <Link href={o.href} className={linkVariants({ size: "sm" })}>
                    {o.label}
                  </Link>
                </React.Fragment>
              ))}
            </p>
          )}
        </div>
        <LinkButton href={s.href} hierarchy="secondary" className="shrink-0">
          {link}
        </LinkButton>
      </div>
    </section>
  );
}

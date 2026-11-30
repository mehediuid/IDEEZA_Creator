"use client";

// Step 1, Review (F02–F05; CO-22): the manufacturer strip with "Quote #… · Accepted today", the
// Production scope locked from the quote (each service the request asked for, Included or Not
// Included) with "request a new quote", which opens Request Revise (F03, I04); the Order items with
// their spec line and "n pcs · as quoted" (F04, D8); and Build Time: the quoted time at $0.00 or
// 24 Hours at its price, which the summary shows as Expedite only when picked (F05, F24).

import * as React from "react";
import { MinusSignIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Radio, linkVariants } from "@/components/ideeza";
import { BUILD_TIMES, buildTimeLabel, type BuildTimeId } from "@/lib/manufacturing/catalog";
import { orderItemsOf, scopeRowsOf, severalProducts } from "@/lib/manufacturing/checkout";
import type { Manufacturer } from "@/lib/manufacturing/manufacturers";
import { usd2 } from "@/lib/manufacturing/money";
import { quoteCentsOf } from "@/lib/manufacturing/rules";
import type { Quote, QuoteRequest } from "@/lib/manufacturing/types";
import { cn } from "@/lib/utils";
import { MfrAvatar, PartThumb, SampleTag } from "../kit";
import { CARD, CARD_TITLE } from "./styles";

export function ReviewStep({
  m,
  quote,
  request,
  volume,
  buildTime,
  onBuildTime,
  onRevise,
  lastUnitCents = null,
}: {
  m: Manufacturer;
  quote: Quote;
  request: QuoteRequest;
  volume: number;
  buildTime: BuildTimeId;
  onBuildTime: (b: BuildTimeId) => void;
  /** "request a new quote" (F03). */
  onRevise: () => void;
  /** U29: a Re-order's last price per unit; said when this quote's differs. */
  lastUnitCents?: number | null;
}) {
  const quoted = quoteCentsOf(quote, volume);
  const unitCents = quoted !== null ? Math.round(quoted / Math.max(1, volume)) : null;
  const lastLine = lastUnitCents !== null && unitCents !== null && unitCents !== lastUnitCents ? `Last order: ${usd2(lastUnitCents)} per unit` : null;
  const scope = scopeRowsOf(request, quote);
  const items = orderItemsOf(request, volume);
  const named = severalProducts(items);
  const scopeId = React.useId();
  const itemsId = React.useId();
  return (
    <div className="flex flex-col gap-[20px]">
      <div className={cn(CARD, "flex flex-wrap items-center justify-between gap-x-[16px] gap-y-[8px]")}>
        <span className="flex min-w-0 flex-wrap items-center gap-[12px]">
          <MfrAvatar m={m} size="md" />
          <SampleTag />
        </span>
        <span className="flex flex-col items-end gap-[2px]">
          <span className="text-md leading-md text-text-secondary">Quote #{quote.id} · Accepted today</span>
          {lastLine && <span className="text-sm leading-sm text-text-secondary">{lastLine}</span>}
        </span>
      </div>

      <section aria-labelledby={scopeId} className={cn(CARD, "flex flex-col gap-[16px]")}>
        <div className="flex flex-col gap-[2px]">
          <h2 id={scopeId} className={CARD_TITLE}>
            Production scope
          </h2>
          <p className="m-0 text-sm leading-sm text-text-secondary">
            Locked from the accepted quote. To change it,{" "}
            <button type="button" onClick={onRevise} aria-haspopup="dialog" className={cn(linkVariants({ size: "sm" }), "inline underline")}>
              request a new quote
            </button>
            .
          </p>
        </div>
        <ul className="m-0 flex list-none flex-col gap-[14px] p-0">
          {scope.map((row) => (
            <li key={row.id} className="flex items-center gap-[12px]">
              <span
                aria-hidden
                className={cn(
                  "inline-flex size-[20px] shrink-0 items-center justify-center rounded-full",
                  row.included ? "bg-bg-success-subtle text-[color:var(--color-icon-success)]" : "bg-bg-warning-subtle text-[color:var(--color-icon-warning)]",
                )}
              >
                <Icon icon={row.included ? Tick02Icon : MinusSignIcon} size={12} strokeWidth={2.5} />
              </span>
              <span className="min-w-0 flex-1 text-md leading-md text-text-primary">{row.label}</span>
              <span className={cn("text-sm font-medium leading-sm", row.included ? "text-text-success" : "text-text-warning")}>{row.included ? "Included" : "Not Included"}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby={itemsId} className={cn(CARD, "flex flex-col gap-[16px]")}>
        <h2 id={itemsId} className={CARD_TITLE}>
          Order items
        </h2>
        <ul className="m-0 flex list-none flex-col gap-[14px] p-0">
          {items.map((it) => (
            <li key={it.id} className="flex flex-wrap items-center gap-x-[12px] gap-y-[8px]">
              <PartThumb src={it.image} kind={it.kind} size={40} />
              <span className="flex min-w-0 flex-1 basis-[160px] flex-col">
                <span className="text-md font-medium leading-md text-text-primary">{it.name}</span>
                <span className="text-sm leading-sm text-text-secondary">{named ? [it.productName, it.spec].filter(Boolean).join(" · ") : it.spec}</span>
              </span>
              <Badge tone="brand">{it.qty}</Badge>
            </li>
          ))}
        </ul>
      </section>

      <BuildTime leadDays={quote.leadDays} value={buildTime} onChange={onBuildTime} />
    </div>
  );
}

/** Build Time (F05): a radio row per choice, its price at the right ($0.00 for the quoted time). */
function BuildTime({ leadDays, value, onChange }: { leadDays: number; value: BuildTimeId; onChange: (b: BuildTimeId) => void }) {
  const labelId = React.useId();
  const refs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const move = (from: number, dir: 1 | -1) => {
    const next = (from + dir + BUILD_TIMES.length) % BUILD_TIMES.length;
    onChange(BUILD_TIMES[next].id);
    refs.current[next]?.focus();
  };
  return (
    <div className="flex flex-col gap-[10px]">
      <span id={labelId} className={CARD_TITLE}>
        Build Time
      </span>
      <div role="radiogroup" aria-labelledby={labelId} className="flex flex-col gap-[4px]">
        {BUILD_TIMES.map((b, i) => {
          const on = value === b.id;
          return (
            <button
              key={b.id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              onClick={() => onChange(b.id)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" || e.key === "ArrowRight") {
                  e.preventDefault();
                  move(i, 1);
                } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
                  e.preventDefault();
                  move(i, -1);
                }
              }}
              className="flex min-h-[var(--touch-min)] items-center gap-[12px] rounded-lg px-[4px] text-left outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
            >
              <Radio checked={on} decorative size="sm" />
              <span className="flex-1 text-md leading-md text-text-primary">
                {buildTimeLabel(b.id, leadDays)}
                {/* U22: the Order Summary calls it Expedite, so the choice says so too. */}
                {b.id === "rush" && <span className="text-text-secondary"> · Expedite</span>}
              </span>
              <span className="text-md leading-md tabular-nums text-text-primary">{usd2(b.cents)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

"use client";

// The Send to Manufacture screens' shared parts, all from the design system (src/components/ideeza)
// and its tokens, light and dark, so the Manufacturing page, the forms, quotes, checkout and
// orders read as one feature:
// - QuoteChip / OrderChip / FitBadge: one tone table per status (rules.ts tones).
// - MfrAvatar / MfrMeta / SampleTag: a sample manufacturer, always marked as one.
// - TypeIcons (A03), PartThumb, Money.
// - ChargeDetails (B32, C11): the estimate's lines, the PCBA group, Calculated Price, the note.
// - SummaryRail (F06): the Order Summary on every checkout step and on the order.
// - FactsList: label : value rows.
// Panel and SeeMore are the Freelance kit's, so both features share one section look.

import * as React from "react";
import { ArrowDown01Icon, ArrowUp01Icon, CircuitBoardIcon, CubeIcon, Image01Icon, SourceCodeIcon, StarIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Avatar, Badge, linkVariants, type AvatarSize, type BadgeTone } from "@/components/ideeza";
import { SPECIAL_CASES_NOTE, TERMS_LINE } from "@/lib/manufacturing/catalog";
import { FIT_LABEL, FIT_TONE, type Fit } from "@/lib/manufacturing/fit";
import { placeOf, type Manufacturer } from "@/lib/manufacturing/manufacturers";
import { usd, usd2 } from "@/lib/manufacturing/money";
import { chargeTotalCents, shownChargeLines, type ChargeLine } from "@/lib/manufacturing/price";
import { ORDER_STATUS_LABEL, ORDER_STATUS_TONE, QUOTE_STATUS_LABEL, QUOTE_STATUS_TONE, type Tone, type TypeIcon } from "@/lib/manufacturing/rules";
import type { OrderStatus, PartKind, QuoteStatus, SummaryLine } from "@/lib/manufacturing/types";
import { cn } from "@/lib/utils";

export { Panel, SeeMore } from "@/components/freelance/kit";

// ─────────────────────────── chips ───────────────────────────

const TONE: Record<Tone, BadgeTone> = { brand: "brand", neutral: "neutral", success: "success", warning: "warning", error: "error" };

/** Quote Received green, Pending amber, Declined red, Expired grey, Accepted violet, the rest grey. */
export const QuoteChip = ({ status }: { status: QuoteStatus }) => <Badge tone={TONE[QUOTE_STATUS_TONE[status]]}>{QUOTE_STATUS_LABEL[status]}</Badge>;

/** Accepted violet, In Progress / Shipped grey, Delivered green, Refund Requested amber, Disputed red… */
export const OrderChip = ({ status }: { status: OrderStatus }) => <Badge tone={TONE[ORDER_STATUS_TONE[status]]}>{ORDER_STATUS_LABEL[status]}</Badge>;

/** Meets Board Spec (green) · Partial fit (amber) · Can't build this (red), with a dot (D03). */
export function FitBadge({ fit }: { fit: Pick<Fit, "level"> }) {
  const dot = { meets: "bg-[var(--color-icon-success)]", partial: "bg-[var(--color-icon-warning)]", cant: "bg-[var(--color-icon-error)]" }[fit.level];
  return (
    <Badge tone={FIT_TONE[fit.level]} icon={<span className={cn("size-[6px] rounded-full", dot)} />}>
      {FIT_LABEL[fit.level]}
    </Badge>
  );
}

/** The sample manufacturers are prototype fillers (owner rule: mark them): one quiet chip. */
export const SampleTag = () => <Badge tone="neutral">Sample manufacturer</Badge>;

// ─────────────────────────── a manufacturer ───────────────────────────

/** "★ 4.9 · Shenzhen, CN". */
export function MfrMeta({ m, reviews = false }: { m: Manufacturer; reviews?: boolean }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-[4px] text-sm leading-sm text-text-secondary">
      <span aria-hidden className="inline-flex text-[color:var(--color-icon-warning)]">
        <Icon icon={StarIcon} size={14} />
      </span>
      <span className="font-semibold text-text-primary">{m.rating.toFixed(1)}</span>
      <span className="sr-only">out of 5</span>
      {reviews && <span>({m.reviews.toLocaleString("en-US")} reviews)</span>}
      <span aria-hidden>·</span>
      <span>{placeOf(m)}</span>
    </span>
  );
}

/** The initials avatar with the company name, and the ★ · place line under it (`meta`). */
/** A manufacturer's initials fill, dark enough for white initials (about 4.5:1, UX study U33):
 *  the 600 green and orange read about 3.3:1, so they take the 700 step of the same DS colour. */
export const mfrFillOf = (tone: string): string => tone.replace(/--color-(green|orange)-600\b/, "--color-$1-700");

export function MfrAvatar({ m, size = "sm", meta = true, className }: { m: Manufacturer; size?: AvatarSize; meta?: boolean; className?: string }) {
  return (
    <span className={cn("flex min-w-0 items-center gap-[12px]", className)}>
      <Avatar initials={m.initials} color={mfrFillOf(m.tone)} size={size} />
      <span className="flex min-w-0 flex-col gap-[2px]">
        <span className="truncate text-md font-semibold leading-md text-text-primary">{m.name}</span>
        {meta && <MfrMeta m={m} />}
      </span>
    </span>
  );
}

// ─────────────────────────── parts ───────────────────────────

const TYPE: Record<TypeIcon, { icon: typeof CubeIcon; label: string }> = {
  pcb: { icon: CircuitBoardIcon, label: "PCB" },
  code: { icon: SourceCodeIcon, label: "Code" },
  "3d": { icon: CubeIcon, label: "3D" },
};

/** "Type Included" (A03): PCB · Code · 3D, only the kinds present. */
export function TypeIcons({ types }: { types: readonly TypeIcon[] }) {
  if (!types.length) return <span className="text-md leading-md text-text-tertiary">—</span>;
  return (
    <span className="inline-flex items-center gap-[6px] text-text-secondary">
      {types.map((t, i) => (
        <React.Fragment key={t}>
          {i > 0 && (
            <span aria-hidden className="text-text-tertiary">
              ·
            </span>
          )}
          <span className="inline-flex" title={TYPE[t].label}>
            <Icon icon={TYPE[t].icon} size={18} />
          </span>
        </React.Fragment>
      ))}
      <span className="sr-only">{types.map((t) => TYPE[t].label).join(", ")}</span>
    </span>
  );
}

/** A part's or project's picture; the kind's icon on a tinted tile when there is none. */
export function PartThumb({ src, kind, size = 48, className }: { src: string | null | undefined; kind?: PartKind; size?: 32 | 40 | 48 | 64; className?: string }) {
  const box = { 32: "size-[32px]", 40: "size-[40px]", 48: "size-[48px]", 64: "size-[64px]" }[size];
  return (
    <span className={cn("inline-flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-solid border-border bg-bg-subtle text-text-tertiary", box, className)}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="size-full object-cover" />
      ) : (
        <Icon icon={kind === "pcb" ? CircuitBoardIcon : kind === "3d" ? CubeIcon : Image01Icon} size={size >= 48 ? 22 : 16} />
      )}
    </span>
  );
}

/** An amount in tabular numbers: "$1,248.45" (`two` = always two decimals, "$18.30"). */
export function Money({ cents, two = false, className }: { cents: number; two?: boolean; className?: string }) {
  return <span className={cn("tabular-nums", className)}>{two ? usd2(cents) : usd(cents)}</span>;
}

// ─────────────────────────── label : value ───────────────────────────

/** Label : value rows (a quote's What's Included, an order's facts, a PCB spec as accepted). */
export function FactsList({ rows, className }: { rows: readonly (readonly [React.ReactNode, React.ReactNode])[]; className?: string }) {
  return (
    <dl className={cn("m-0 flex flex-col gap-[10px]", className)}>
      {rows.map(([k, v], i) => (
        <div key={i} className="flex items-baseline justify-between gap-[16px]">
          <dt className="text-md leading-md text-text-secondary">{k}</dt>
          <dd className="m-0 text-right text-md font-medium leading-md text-text-primary">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

// ─────────────────────────── rails ───────────────────────────

const RAIL = "flex min-w-0 flex-col gap-[16px] rounded-xl border border-solid border-border bg-bg-surface px-[16px] py-[16px] [@container(min-width:720px)]:px-[20px] [@container(min-width:720px)]:py-[20px]";

function LineRow({ label, value, strong = false }: { label: React.ReactNode; value: React.ReactNode; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-[12px]">
      <dt className={cn("min-w-0 text-md leading-md", strong ? "font-semibold text-text-primary" : "text-text-secondary")}>{label}</dt>
      <dd className={cn("m-0 shrink-0 text-right text-md leading-md tabular-nums", strong ? "font-semibold text-text-primary" : "text-text-primary")}>{value}</dd>
    </div>
  );
}

/** "Additional charges may apply for special cases" — the link opens the short note (B32). */
function SpecialCases() {
  const [open, setOpen] = React.useState(false);
  const id = React.useId();
  return (
    <div className="flex flex-col gap-[8px]">
      <p className="m-0 text-sm leading-sm text-text-secondary">
        Additional charges may apply for{" "}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
          className={linkVariants({ color: "brand", size: "sm" })}
        >
          special cases
        </button>
      </p>
      {open && (
        <p id={id} className="m-0 rounded-lg bg-bg-subtle px-[12px] py-[10px] text-sm leading-sm text-text-secondary">
          {SPECIAL_CASES_NOTE}
        </p>
      )}
    </div>
  );
}

/**
 * Charge Details (B32, C11): a line per priced choice that adds money (the rest fold into
 * "Standard options $0.00", U36), the PCBA group (its heading `groupLabel`,
 * "Economic PCBA Price"; it opens and closes), Calculated Price = the lines' sum, and the
 * special-cases note. A null line shows "-". `estimate` adds the Estimate chip (D7).
 */
export function ChargeDetails({
  lines,
  groupLabel = "Economic PCBA Price",
  estimate = true,
  title = "Charge Details",
  className,
}: {
  lines: readonly ChargeLine[];
  groupLabel?: string;
  estimate?: boolean;
  title?: string;
  className?: string;
}) {
  const [open, setOpen] = React.useState(true);
  const groupId = React.useId();
  // Only lines that add money; the rest read as one "Standard options $0.00" (U36).
  const shown = shownChargeLines(lines);
  const top = shown.filter((l) => !l.grouped && l.kind !== "stencil");
  const group = shown.filter((l) => l.grouped);
  const after = shown.filter((l) => !l.grouped && l.kind === "stencil");
  // A line with a note says it in place of an amount: Components "You send the parts" (U3).
  const value = (l: ChargeLine) => l.note ?? (l.cents === null ? "-" : usd2(l.cents));
  return (
    <section aria-label={title} className={cn(RAIL, className)}>
      <div className="flex items-center justify-between gap-[8px]">
        <h2 className="m-0 text-lg font-semibold leading-lg text-text-primary">{title}</h2>
        {estimate && <Badge tone="neutral">Estimate</Badge>}
      </div>
      <dl className="m-0 flex flex-col gap-[10px]">
        {top.map((l) => (
          <LineRow key={l.label} label={l.label} value={value(l)} />
        ))}
      </dl>
      {group.length > 0 && (
        <div className="flex flex-col gap-[10px] border-t border-solid border-border pt-[12px]">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={groupId}
            onClick={() => setOpen(!open)}
            className="flex min-h-[24px] items-center justify-between gap-[8px] rounded-sm text-left [@media(pointer:coarse)]:min-h-[var(--touch-min)] text-md font-semibold leading-md text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
          >
            {groupLabel}
            <Icon icon={open ? ArrowUp01Icon : ArrowDown01Icon} size={16} />
          </button>
          {open && (
            <dl id={groupId} className="m-0 flex flex-col gap-[10px]">
              {group.map((l) => (
                <LineRow key={l.label} label={l.label} value={value(l)} />
              ))}
            </dl>
          )}
        </div>
      )}
      {after.length > 0 && (
        <dl className="m-0 flex flex-col gap-[10px] border-t border-solid border-border pt-[12px]">
          {after.map((l) => (
            <LineRow key={l.label} label={l.label} value={value(l)} />
          ))}
        </dl>
      )}
      <div className="flex items-baseline justify-between gap-[12px] border-t border-solid border-border pt-[12px]">
        <span className="text-md font-semibold leading-md text-text-primary">Calculated Price</span>
        <span className="text-lg font-semibold leading-lg tabular-nums text-text-brand">{usd2(chargeTotalCents(lines))}</span>
      </div>
      <SpecialCases />
    </section>
  );
}

/** A summary line's amount: credits with "−", additions after the first line with "+". */
function summaryAmount(l: SummaryLine, i: number): string {
  if (l.cents < 0) return usd(l.cents);
  const plain = i === 0 || l.label.startsWith("Shipping") || l.label.startsWith("Tax");
  return plain ? usd(l.cents) : `+${usd(l.cents)}`;
}

/**
 * The Order Summary (F06, F27: one design everywhere): the lines, an optional slot between them
 * and the Total (the coupon field at checkout), Total, "Your target was $x per unit" only with a Targeted
 * Price (F29), the main button and the terms line.
 */
export function SummaryRail({
  lines,
  totalCents,
  targetCents = null,
  action,
  terms = true,
  children,
  title = "Order Summary",
  className,
}: {
  lines: readonly SummaryLine[];
  totalCents: number;
  targetCents?: number | null;
  action?: React.ReactNode;
  terms?: boolean;
  children?: React.ReactNode;
  title?: string;
  className?: string;
}) {
  return (
    <section aria-label={title} className={cn(RAIL, className)}>
      <h2 className="m-0 text-lg font-semibold leading-lg text-text-primary">{title}</h2>
      <dl className="m-0 flex flex-col gap-[10px]">
        {lines.map((l, i) => (
          <LineRow key={`${l.label}-${i}`} label={l.label} value={summaryAmount(l, i)} />
        ))}
      </dl>
      {children}
      <div className="flex flex-col gap-[2px] border-t border-solid border-border pt-[12px]">
        <div className="flex items-baseline justify-between gap-[12px]">
          <span className="text-md font-semibold leading-md text-text-primary">Total</span>
          <span className="text-2xl font-semibold leading-2xl tabular-nums text-text-brand">{usd(totalCents)}</span>
        </div>
        {targetCents !== null && targetCents > 0 && <span className="self-end text-sm leading-sm text-text-secondary">Your target was {usd2(targetCents)} per unit</span>}
      </div>
      {action}
      {terms && <p className="m-0 text-sm leading-sm text-text-secondary">{TERMS_LINE}</p>}
    </section>
  );
}

"use client";

// The pieces every Super Admin dashboard page is drawn with (the Dashboard, Users › User Analytics): the page
// header with its one period, the totals strip, a card's head and figure, and a whole in parts. The
// look is the panel's own (owner 2026-12-13: the Figma gives the content, the design is ours): the page
// frame and Page Header every panel page has (O01, O02), the Earn cards' frame (radius 2xl, the border,
// 16 px then 24 px in), and the totals as the panel's StatCards (Freelance: one box per figure).

import * as React from "react";
import { ArrowDownRight01Icon, ArrowUpRight01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, PageHeader, Skeleton } from "@/components/ideeza";
import { StatCards } from "@/components/freelance/kit";
import { comparableOf, comparedOf, countWords, moneyWords, type PartsFigures, type Period } from "@/lib/admin/dashboard-data";
import type { DayKey } from "@/lib/blog/date-range";
import { cn } from "@/lib/utils";
import { ShareBar } from "./charts";
import { PeriodPill, type PeriodChoice } from "./period";

/** The panel's card (Earn's EARN_CARD): radius 2xl, the border, 16 px in, 24 px from a 640 px page. */
export const CARD =
  "flex min-w-0 flex-col gap-8 rounded-2xl border border-solid border-border bg-bg-surface p-8 [@container(min-width:640px)]:p-12";

/** Four across from a 1080 px page, two from 560 px, one under it. Each width says its whole range:
 *  two container rules that both match leave the column count to the stylesheet's order. */
export const QUAD =
  "grid grid-cols-1 gap-[var(--layout-gutter)] [@container(min-width:560px)_and_(max-width:1079.98px)]:grid-cols-2 [@container(min-width:1080px)]:grid-cols-4";
/** Three across from a 1080 px page, one under it. */
export const TRIO = "grid grid-cols-1 gap-[var(--layout-gutter)] [@container(min-width:1080px)]:grid-cols-3";
/** Two charts side by side from a 1080 px page. */
export const PAIR = "grid grid-cols-1 gap-[var(--layout-gutter)] [@container(min-width:1080px)]:grid-cols-2";
/** A list card beside a chart twice its width, from a 1080 px page. */
export const ONE_TWO = "grid grid-cols-1 gap-[var(--layout-gutter)] [@container(min-width:1080px)]:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]";

/** The page's header (O02) with the one period at its right. From 768 px it stays at the top of the
 *  page while the cards scroll under it, on the page's colour, a hairline under it once it is held
 *  there; on a phone it scrolls away with the page. "Sample figures" stands for the Prototype-only
 *  note: nothing here is the platform's real numbers. */
export function DashboardHeader({
  title,
  period,
  onPeriod,
  today,
  actions,
  periods,
  rangeLabel,
}: {
  title: string;
  period: Period;
  onPeriod: (p: Period) => void;
  today: DayKey | null;
  /** What sits before the period (Investor Analytics' Quick Start). */
  actions?: React.ReactNode;
  /** The period menu's rows when they aren't the Dashboard's (Finance Analytics' Select Time). */
  periods?: readonly PeriodChoice[];
  rangeLabel?: string;
}) {
  const markRef = React.useRef<HTMLDivElement>(null);
  const [held, setHeld] = React.useState(false);
  React.useEffect(() => {
    const mark = markRef.current;
    if (!mark) return;
    const io = new IntersectionObserver(([e]) => setHeld(!e.isIntersecting), { root: document.getElementById("admin-main") });
    io.observe(mark);
    return () => io.disconnect();
  }, []);
  return (
    <>
      <div ref={markRef} aria-hidden className="h-0" />
      <PageHeader
        title={title}
        meta={<Badge tone="neutral">Sample figures</Badge>}
        actions={
          <>
            {actions}
            {today ? (
              <PeriodPill value={period} onChange={onPeriod} today={today} label={title} choices={periods} rangeLabel={rangeLabel} />
            ) : (
              <Skeleton className="h-[36px] w-[240px] rounded-lg" />
            )}
          </>
        }
        className={cn(
          "-mx-[var(--layout-page-inset)] -mt-6 mb-6 border-0 border-b border-solid border-transparent bg-bg-page px-[var(--layout-page-inset)] py-6 transition-colors duration-fast md:sticky md:top-0 md:z-sticky",
          held && "md:border-border-subtle",
        )}
      />
    </>
  );
}

/** "↗ 6%": the arrow says which way it went; the ink says whether that is good: up in the success ink,
 *  down in the error ink, or the other way round for a cost (`goodWhenDown`: an expense, a churn rate,
 *  failed charges). `points` is a rate's change in percentage points ("↗ 0.3 pts"). With the words for
 *  a screen reader. */
export function Change({ value, against, goodWhenDown, points }: { value: number; against: string; goodWhenDown?: boolean; points?: boolean }) {
  const up = value >= 0;
  const good = value === 0 || up !== !!goodWhenDown;
  return (
    <span className={cn("inline-flex items-center gap-1 text-sm font-medium leading-sm tabular-nums", good ? "text-text-success" : "text-text-error")}>
      <Icon icon={up ? ArrowUpRight01Icon : ArrowDownRight01Icon} size={16} />
      {Math.abs(value)}
      {points ? " pts" : "%"}
      <span className="sr-only">
        {points ? " points" : ""}
        {up ? " more" : " less"} than {against}
      </span>
    </span>
  );
}

/** The words under a total that the period doesn't change. */
export const SINCE_LAUNCH = "Since launch";
export const SINCE_LAUNCH_MONTH = "Since launch, compared with a month ago";

export type Total = {
  label: string;
  value: string;
  change?: number;
  note: string;
  /** What the change is against, for a screen reader ("a month ago" unless said). */
  against?: string;
  goodWhenDown?: boolean;
  points?: boolean;
};

/** Totals as the panel draws counted figures: Freelance's StatCards (one box each, the figure over
 *  its label; folded into one card of rows on a phone), with what the period doesn't change in the
 *  box's quiet note and a change beside the figure. */
export function Totals({ label, items }: { label: string; items: Total[] }) {
  return (
    <section aria-label={label} className="min-w-0">
      <StatCards
        items={items.map((i) => ({
          label: i.label,
          note: i.note,
          value:
            i.change === undefined ? (
              i.value
            ) : (
              <span className="inline-flex flex-wrap items-baseline justify-end gap-x-4 [@container(min-width:560px)]:justify-start">
                {i.value}
                <Change value={i.change} against={i.against ?? "a month ago"} goodWhenDown={i.goodWhenDown} points={i.points} />
              </span>
            ),
        }))}
      />
    </section>
  );
}

/** A card's head: its title, and its controls at the right. `wrap` lets wide controls (a view menu)
 *  go under the title when the card can't hold both. */
export function Head({ id, title, children, wrap }: { id: string; title: string; children?: React.ReactNode; wrap?: boolean }) {
  return (
    <div className={cn("flex min-h-[32px] items-center justify-between gap-x-4 gap-y-3", wrap ? "flex-wrap" : "flex-nowrap")}>
      <h2 id={id} className="m-0 min-w-0 text-md font-semibold leading-md text-text-primary">
        {title}
      </h2>
      {children && <div className={cn("flex items-center gap-4", wrap ? "min-w-0 max-w-full flex-wrap" : "shrink-0")}>{children}</div>}
    </div>
  );
}

/** The figure under a head: the number, its change, and under them what it counts or what the change
 *  is against. */
export function Figure({
  value,
  change,
  note,
  against,
  goodWhenDown,
}: {
  value: string;
  change?: number;
  note: string;
  against?: string;
  goodWhenDown?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span className="text-3xl font-semibold leading-3xl tabular-nums text-text-primary">{value}</span>
        {change !== undefined && <Change value={change} against={against ?? "before"} goodWhenDown={goodWhenDown} />}
      </div>
      <span className="text-sm leading-sm text-text-tertiary">{note}</span>
    </div>
  );
}

/** "Compared with the same days last month": a card's caption for its change. */
export const comparedWords = (against: string) => `Compared with ${against}`;
/** What a card compares its period with: the words under its figure, or no change at all when the days
 *  before the period all come before launch (Finance Analytics does the same). */
export const comparisonOf = (period: Period, today: DayKey): { against?: string; words: string; hideChange: boolean } => {
  const { against } = comparedOf(period, today);
  return comparableOf(period, today) ? { against, words: comparedWords(against), hideChange: false } : { words: SINCE_LAUNCH, hideChange: true };
};

/** A whole and its parts: the figure, then one bar split into the parts with a row for each. `head`
 *  holds what sits at the card head's right (a link to the page that goes deeper). */
export function PartsCard({
  id,
  title,
  card,
  note,
  against,
  unit,
  hideChange,
  head,
  money,
  goodWhenDown,
}: {
  id: string;
  title: string;
  card: PartsFigures;
  note: string;
  against?: string;
  unit: string;
  hideChange?: boolean;
  head?: React.ReactNode;
  /** The figure and the parts are dollars. */
  money?: boolean;
  /** A cost: going down is good. */
  goodWhenDown?: boolean;
}) {
  return (
    <section aria-labelledby={id} className={CARD}>
      <Head id={id} title={title}>
        {head}
      </Head>
      <Figure
        value={money ? moneyWords(card.value) : countWords(card.value)}
        change={hideChange ? undefined : card.change}
        against={against}
        note={note}
        goodWhenDown={goodWhenDown}
      />
      <ShareBar label={`${title}, by kind`} slices={card.slices} unit={unit} money={money} />
    </section>
  );
}

export const sum = (values: number[]) => values.reduce((a, v) => a + v, 0);

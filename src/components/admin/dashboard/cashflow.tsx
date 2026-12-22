"use client";

// The Cashflow card: the Dashboard's, and Finance Analytics' (Figma 16402:27982, the same card): money
// into IDEEZA's bank accounts and money out of them, per day, week or month of the page's one period.
// Its figure is the one less the other. The Finance Figma's Inflow and Outflow read Money in and Money
// out here, as the Dashboard has them, so the same bars carry the same words on both pages.

import * as React from "react";
import { bucketsOf, moneyWords, periodTotal, valuesOf, type Period } from "@/lib/admin/dashboard-data";
import type { DayKey } from "@/lib/blog/date-range";
import { BarChart, Legend, SERIES, type ChartSeries } from "./charts";
import { CARD, Figure, Head } from "./parts";

export function CashflowCard({ today, period }: { today: DayKey; period: Period }) {
  const id = React.useId();
  const buckets = React.useMemo(() => bucketsOf(period, today), [period, today]);
  const money = React.useMemo(() => {
    const cashIn = periodTotal("cashIn", period, today);
    const cashOut = periodTotal("cashOut", period, today);
    const series: ChartSeries[] = [
      { label: "Money in", color: SERIES[0], values: valuesOf("cashIn", buckets, today) },
      { label: "Money out", color: SERIES[1], values: valuesOf("cashOut", buckets, today) },
    ];
    return { cashIn, cashOut, series };
  }, [period, buckets, today]);
  return (
    <section aria-labelledby={id} className={CARD}>
      <Head id={id} title="Cashflow" />
      <Figure value={moneyWords(money.cashIn - money.cashOut)} note="Money in, less money out" />
      <Legend
        items={[
          { label: "Money in", color: SERIES[0], value: moneyWords(money.cashIn) },
          { label: "Money out", color: SERIES[1], value: moneyWords(money.cashOut) },
        ]}
      />
      <BarChart label="Cashflow" buckets={buckets} series={money.series} money />
    </section>
  );
}

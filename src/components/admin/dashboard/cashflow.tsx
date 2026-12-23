"use client";

// The Cashflow card: the Dashboard's, and Finance Analytics' (Figma 16402:27982, the same card): money
// into IDEEZA's bank account and money out of it, per day, week or month of the page's one period, as the
// books record it (lib/admin/books.ts). Its figure is the one less the other: what the cash balance moved by.
// The Finance Figma's Inflow and Outflow read Money in and Money out here, as the Dashboard has them, so the
// same bars carry the same words on both pages.

import * as React from "react";
import { cashflowBarsOf } from "@/lib/admin/books";
import { moneyWords, type Period } from "@/lib/admin/dashboard-data";
import type { Books } from "../finance/journal/use-journal";
import { BarChart, Legend, SERIES, type ChartSeries } from "./charts";
import { CARD, Figure, Head } from "./parts";

export function CashflowCard({ books, period }: { books: Books; period: Period }) {
  const id = React.useId();
  const money = React.useMemo(() => cashflowBarsOf(books, period), [books, period]);
  const series: ChartSeries[] = [
    { label: "Money in", color: SERIES[0], values: money.moneyIn },
    { label: "Money out", color: SERIES[1], values: money.moneyOut },
  ];
  return (
    <section aria-labelledby={id} className={CARD}>
      <Head id={id} title="Cashflow" />
      <Figure value={moneyWords(money.total.in - money.total.out)} note="Money in, less money out" />
      <Legend
        items={[
          { label: "Money in", color: SERIES[0], value: moneyWords(money.total.in) },
          { label: "Money out", color: SERIES[1], value: moneyWords(money.total.out) },
        ]}
      />
      <BarChart label="Cashflow" buckets={money.buckets} series={series} money />
    </section>
  );
}

"use client";

// Freelance › Orders (plan C01–C04, S21): the counted boxes (Active Orders, In Review, In Escrow,
// Total Spent — counted from the orders, F20), the amber alert when a milestone waits for funding,
// search + Status, and the table, 10 a page. Under an order's title sits the one thing it waits on:
// "Milestone 3 awaiting funding" (amber), an hourly week's "4:30 hrs pending review" (violet), and
// the newest request's line (C43: "Refund requested · $120.00").

import * as React from "react";
import { PageHeader, StateCard, type SelectOption } from "@/components/ideeza";
import { Icon } from "@/components/dashboard/icon";
import { PackageSearchIcon } from "@hugeicons/core-free-icons";
import { PAY_WORD } from "@/lib/freelance/catalog";
import { pendingReview } from "@/lib/freelance/diary";
import { clockHours, perHour, usd } from "@/lib/freelance/money";
import { freelancerOf, matchesFreelancer } from "@/lib/freelance/people";
import { orderHref } from "@/lib/freelance/routes";
import { ORDER_STATE_LABEL, fundingNeeded, orderStateOf, orderStats, requestLines, type OrderState } from "@/lib/freelance/rules";
import { useFreelance } from "@/lib/freelance/store";
import type { Order } from "@/lib/freelance/types";
import { FreelanceFrame } from "../freelance-frame";
import { DataTable, DateText, ListToolbar, OrderStateChip, Pager, PersonCell, StatCards, usePaged, type Column } from "../kit";
import { FundingBanner } from "./funding-banner";

type StatusFilter = "all" | OrderState;

const STATUSES: SelectOption<StatusFilter>[] = [
  { value: "all", label: "All" },
  { value: "progress", label: ORDER_STATE_LABEL.progress },
  { value: "review", label: ORDER_STATE_LABEL.review },
  { value: "completed", label: ORDER_STATE_LABEL.completed },
  { value: "paused", label: ORDER_STATE_LABEL.paused },
];

/** A fixed or milestone order's whole price; an hourly order's rate. */
export function orderAmountText(order: Order): string {
  if (order.payType === "hourly") return order.hourly ? perHour(order.hourly.rate) : "—";
  return usd(order.steps.reduce((s, x) => s + x.amount, 0));
}

/** The lines under an order's title in the list (C04, C43). */
function subLines(order: Order, now: number): { text: string; tone: "warning" | "brand" | "secondary" }[] {
  const out: { text: string; tone: "warning" | "brand" | "secondary" }[] = [];
  const funding = fundingNeeded(order);
  if (funding) out.push({ text: `Milestone ${order.steps.indexOf(funding) + 1} awaiting funding`, tone: "warning" });
  // The logged hours waiting for your approval (diary.ts pendingReview; the order's banner approves them).
  if (order.payType === "hourly") {
    const pending = pendingReview(order, now).minutes;
    if (pending > 0) out.push({ text: `${clockHours(pending)} pending review`, tone: "brand" });
  }
  const request = requestLines(order)[0];
  if (request) out.push({ text: request.line, tone: "secondary" });
  return out;
}

const TONE = { warning: "text-text-warning", brand: "text-text-brand", secondary: "text-text-secondary" } as const;

export function OrdersPage() {
  return (
    <FreelanceFrame active="orders">
      <OrdersList />
    </FreelanceFrame>
  );
}

function OrdersList() {
  const { hydrated, data, now } = useFreelance();
  const [query, setQuery] = React.useState("");
  const [status, setStatus] = React.useState<StatusFilter>("all");

  const rows = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...data.orders]
      .sort((a, b) => b.createdAt - a.createdAt)
      .filter((o) => status === "all" || orderStateOf(o) === status)
      .filter((o) => !q || o.title.toLowerCase().includes(q) || matchesFreelancer(freelancerOf(o.freelancerId), q));
  }, [data.orders, query, status]);
  const paged = usePaged(rows, `${query}|${status}`);

  if (!hydrated) return null;
  const stats = orderStats(data);

  const columns: Column<Order>[] = [
    {
      key: "order",
      label: "Order",
      cell: (o) => (
        <span className="flex min-w-0 flex-col gap-1">
          <span className="line-clamp-2 text-md leading-md text-text-primary">{o.title}</span>
          {subLines(o, now).map((l) => (
            <span key={l.text} className={`text-sm leading-sm ${TONE[l.tone]}`}>
              {l.text}
            </span>
          ))}
        </span>
      ),
    },
    { key: "freelancer", label: "Freelancer", cell: (o) => <PersonCell f={freelancerOf(o.freelancerId)} /> },
    { key: "type", label: "Type", cell: (o) => PAY_WORD[o.payType] },
    {
      key: "status",
      label: "Status",
      cell: (o) => {
        const s = orderStateOf(o);
        return <OrderStateChip state={s} label={ORDER_STATE_LABEL[s]} />;
      },
    },
    { key: "due", label: "Due", cell: (o) => <DateText at={o.due} />, className: "whitespace-nowrap" },
    { key: "amount", label: "Amount", cell: (o) => orderAmountText(o), className: "whitespace-nowrap tabular-nums" },
  ];

  return (
    <>
      <PageHeader title="Orders" />
      <div className="flex flex-col gap-12">
        <StatCards
          items={[
            { label: "Active Orders", value: stats.active },
            { label: "In Review", value: stats.inReview },
            { label: "In Escrow", value: usd(stats.inEscrow) },
            { label: "Total Spent", value: usd(stats.totalSpent) },
          ]}
        />
        <FundingBanner orders={data.orders} />
        {data.orders.length === 0 ? (
          <StateCard
            tone="empty"
            icon={<Icon icon={PackageSearchIcon} size={32} />}
            title="No orders yet"
            body="When you hire a freelancer, the order shows here."
            className="self-center"
          />
        ) : (
          <div className="flex flex-col gap-8">
            <ListToolbar query={query} onQuery={setQuery} placeholder="Search orders…" status={status} onStatus={setStatus} statuses={STATUSES} />
            {rows.length === 0 ? (
              <p className="m-0 py-12 text-center text-md leading-md text-text-secondary">No orders match your search.</p>
            ) : (
              <DataTable
                caption="Orders"
                columns={columns}
                rows={paged.pageRows}
                rowKey={(o) => o.id}
                hrefOf={(o) => orderHref(o.id)}
                rowLabel={(o) => `${o.title}, ${ORDER_STATE_LABEL[orderStateOf(o)]}`}
              />
            )}
            <Pager page={paged.page} pageCount={paged.pageCount} onChange={paged.setPage} />
          </div>
        )}
      </div>
    </>
  );
}

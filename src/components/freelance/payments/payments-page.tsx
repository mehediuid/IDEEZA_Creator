"use client";

// Freelance › Payments (plan D01–D08, S41): every escrow funded, release and weekly hourly charge
// (rules.ts writes a row for each, D06). The heading says Payments (F19); the boxes count In Escrow
// (rows still held), Spent this month and Total Spent; the same funding alert as Orders; search +
// Status; the table, 10 a page; a row opens its order (X9).

import * as React from "react";
import { InvoiceIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { PageHeader, StateCard, type SelectOption } from "@/components/ideeza";
import { usd } from "@/lib/freelance/money";
import { freelancerOf, matchesFreelancer } from "@/lib/freelance/people";
import { orderHref } from "@/lib/freelance/routes";
import { paymentStats } from "@/lib/freelance/rules";
import { useFreelance } from "@/lib/freelance/store";
import type { Payment, PaymentStatus } from "@/lib/freelance/types";
import { FreelanceFrame } from "../freelance-frame";
import { DataTable, DateText, ListToolbar, PAYMENT_TYPE_WORD, Pager, PaymentChip, PersonCell, StatCards, usePaged, type Column } from "../kit";
import { FundingBanner } from "../orders/funding-banner";

type StatusFilter = "all" | PaymentStatus;

const STATUSES: SelectOption<StatusFilter>[] = [
  { value: "all", label: "All" },
  { value: "scheduled", label: "Scheduled" },
  { value: "inProgress", label: "In Progress" },
  { value: "escrow", label: "In Escrow" },
  { value: "done", label: "Done" },
];

export function PaymentsPage() {
  return (
    <FreelanceFrame active="payments">
      <PaymentsList />
    </FreelanceFrame>
  );
}

function PaymentsList() {
  const { hydrated, data, now } = useFreelance();
  const [query, setQuery] = React.useState("");
  const [status, setStatus] = React.useState<StatusFilter>("all");

  const rows = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...data.payments]
      .sort((a, b) => b.at - a.at)
      .filter((p) => status === "all" || p.status === status)
      .filter((p) => !q || p.description.toLowerCase().includes(q) || matchesFreelancer(freelancerOf(p.freelancerId), q));
  }, [data.payments, query, status]);
  const paged = usePaged(rows, `${query}|${status}`);

  if (!hydrated) return null;
  const stats = paymentStats(data, now);

  const columns: Column<Payment>[] = [
    {
      key: "description",
      label: "Description",
      cell: (p) => (
        <span className="flex min-w-0 flex-col gap-1">
          <span className="line-clamp-2 text-md leading-md text-text-primary">{p.description}</span>
          {p.note && <span className="text-sm leading-sm text-text-tertiary">{p.note}</span>}
        </span>
      ),
    },
    { key: "freelancer", label: "Freelancer", cell: (p) => <PersonCell f={freelancerOf(p.freelancerId)} /> },
    { key: "type", label: "Type", cell: (p) => PAYMENT_TYPE_WORD[p.type] },
    { key: "date", label: "Date", cell: (p) => <DateText at={p.at} />, className: "whitespace-nowrap" },
    { key: "status", label: "Status", cell: (p) => <PaymentChip status={p.status} /> },
    {
      key: "amount",
      label: "Amount",
      // A release pays the freelancer out of escrow you already funded: no second minus, so a
      // hire never reads as charged twice (Total Spent counts the escrow row only).
      cell: (p) =>
        p.type === "release" ? (
          <span className="flex flex-col gap-1">
            <span>{usd(p.amount)}</span>
            <span className="text-sm leading-sm text-text-tertiary">From escrow</span>
          </span>
        ) : (
          usd(-p.amount)
        ),
      className: "whitespace-nowrap tabular-nums",
    },
  ];

  return (
    <>
      <PageHeader title="Payments" />
      <div className="flex flex-col gap-12">
        <StatCards
          items={[
            { label: "In Escrow", value: stats.inEscrow },
            { label: `Spent (${stats.month})`, value: usd(stats.spentMonth) },
            { label: "Total Spent", value: usd(stats.totalSpent) },
          ]}
        />
        <FundingBanner orders={data.orders} />
        {data.payments.length === 0 ? (
          <StateCard
            tone="empty"
            icon={<Icon icon={InvoiceIcon} size={32} />}
            title="No payments yet"
            body="Escrow you fund, releases and hourly charges show here."
            className="self-center"
          />
        ) : (
          <div className="flex flex-col gap-8">
            <ListToolbar query={query} onQuery={setQuery} placeholder="Search payments…" status={status} onStatus={setStatus} statuses={STATUSES} />
            {rows.length === 0 ? (
              <p className="m-0 py-12 text-center text-md leading-md text-text-secondary">No payments match your search.</p>
            ) : (
              <DataTable
                caption="Payments"
                columns={columns}
                rows={paged.pageRows}
                rowKey={(p) => p.id}
                hrefOf={(p) => orderHref(p.orderId)}
                rowLabel={(p) => `${p.description}, open its order`}
              />
            )}
            <Pager page={paged.page} pageCount={paged.pageCount} onChange={paged.setPage} />
          </div>
        )}
      </div>
    </>
  );
}

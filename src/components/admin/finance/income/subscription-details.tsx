"use client";

// Subscription Details (Figma "Subscription earning" › View details, 7540:135316; its invoice tooltip
// 7540:135637 and history download 7540:135959), from any Income Sources page (the Report opens it too).
// Drawn with the details dialogs' shared look (income-parts.tsx: FactColumns, DetailsSection, DetailsFoot).
// - "Current Subscription": the payment opened, its facts in three columns as the Figma draws them (one
//   column in a narrow dialog): the subscriber, Transaction ID, Status, Plan, Duration, Activity · Auto
//   Renewal, Purchase Date, Next Billing Date, Subscribed since, Coupon, Amount (with what the coupon took
//   off) · Payment Method, Address, Email, Country, Postal Code, Note ("None" when there is none); once
//   refunded here, when and why.
// - "Subscription History": every payment of that subscriber, newest first (income.ts
//   subscriptionHistoryOf, with this browser's notes, archives and refunds on them), 10 a page; a row's
//   icon downloads its invoice (DS tooltip "Download Invoice"; a failed payment has none and says so);
//   the download menu gives the whole history as PDF · CSV · XLSX.
// - The foot: the page's menu items (Add Note, Download Invoice, Archive, Refund…) as quiet buttons.

import * as React from "react";
import { DataTable, Pager, usePaged, type Column } from "@/components/freelance/kit";
import { ModalFrame } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { CYCLE_WORD, TIER_WORD, personOf, subscriptionHistoryOf } from "@/lib/admin/income";
import { centsWords, countWords, dateWords, exportFileOf, menuOf, shownOf, type ExportKind, type ShownTx } from "@/lib/admin/income-actions";
import type { DayKey } from "@/lib/blog/date-range";
import {
  AmountText,
  DetailsFoot,
  DetailsSection,
  EmailText,
  ExportMenu,
  FactColumns,
  InvoiceButton,
  MethodText,
  NoteWords,
  PersonLead,
  TxIdCell,
  TxStatusBadge,
  refundFactsOf,
  saveFile,
  type DetailsProps,
} from "./income-parts";
import { useIncome } from "./use-income";

type Sub = Extract<ShownTx, { source: "subscription" }>;

/** The history file's name: "ideeza-subscription-history-maya-karim-2026-12-19.csv". */
const historyNameOf = (name: string, today: DayKey, kind: ExportKind) =>
  `ideeza-subscription-history-${name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")}-${today}.${kind}`;

export function SubscriptionDetails({ x, today, page, onClose, onAction, covered = false }: DetailsProps<"subscription">) {
  const toast = usePostToast();
  const { store } = useIncome();
  const person = personOf(x.person);
  const history = React.useMemo(
    () => (store ? subscriptionHistoryOf(x.slot, x.k, today, today).map((h) => shownOf(h, store) as Sub) : null),
    [store, x.slot, x.k, today],
  );
  const { page: at, setPage, pageCount, pageRows } = usePaged(history ?? [], `${x.slot}|${x.k}`);

  const downloadHistory = (kind: ExportKind) => {
    if (!history?.length) return;
    const name = historyNameOf(person.name, today, kind);
    saveFile(exportFileOf(history, "subscription", kind, { from: history[history.length - 1].day, to: today }, today), kind, name);
    toast(`${name} is downloading: ${countWords(history.length)} ${history.length === 1 ? "payment" : "payments"}.`);
  };

  const columns: readonly Column<Sub>[] = [
    { key: "id", label: "Txn ID", cell: (h) => <TxIdCell id={h.id} current={h.id === x.id} /> },
    { key: "plan", label: "Plan", cell: (h) => TIER_WORD[h.tier] },
    { key: "cycle", label: "Duration", cell: (h) => CYCLE_WORD[h.cycle] },
    { key: "amount", label: "Amount", numeric: true, cell: (h) => <AmountText x={h} cents={h.amount} /> },
    { key: "method", label: "Payment Method", cell: (h) => <MethodText m={h.method} /> },
    { key: "coupon", label: "Coupon", cell: (h) => (h.coupon ? h.coupon.code : <span className="text-text-tertiary">None</span>) },
    { key: "date", label: "Purchase Date", cell: (h) => <span className="whitespace-nowrap tabular-nums">{dateWords(h.day)}</span> },
    { key: "status", label: "Status", cell: (h) => <TxStatusBadge x={h} /> },
  ];

  return (
    <ModalFrame
      open
      onClose={onClose}
      title="Subscription Details"
      size="lg"
      sheet
      covered={covered}
      footer={<DetailsFoot items={menuOf(x, page)} onPress={(m) => onAction(m.action)} />}
    >
      <div className="flex flex-col gap-10">
        <DetailsSection title="Current Subscription">
          <FactColumns
            label="This payment"
            lead={<PersonLead person={person} />}
            columns={[
              [
                [
                  "Transaction ID",
                  <span key="f1" className="tabular-nums">
                    {x.id}
                  </span>,
                ],
                ["Status", <TxStatusBadge key="f2" x={x} />],
                ["Plan", TIER_WORD[x.tier]],
                ["Duration", CYCLE_WORD[x.cycle]],
                ["Activity", x.archived ? "Archived" : "Active"],
              ],
              [
                ["Auto Renewal", x.autoRenew ? "On" : "Off"],
                ["Purchase Date", dateWords(x.day)],
                ["Next Billing Date", dateWords(x.nextBilling)],
                ["Subscribed since", dateWords(x.joined)],
                ["Coupon", x.coupon ? x.coupon.code : "None"],
                [
                  "Amount",
                  <span key="f6" className="flex flex-col items-end gap-1">
                    <AmountText x={x} cents={x.amount} />
                    {x.coupon && x.coupon.saving > 0 && (
                      <span className="text-sm font-regular leading-sm text-text-success">{`${centsWords(x.coupon.saving)} off by coupon`}</span>
                    )}
                  </span>,
                ],
              ],
              [
                ["Payment Method", <MethodText key="f3" m={x.method} />],
                ["Address", [person.address, person.city].filter(Boolean).join(", ")],
                ["Email", <EmailText key="f4" email={person.email} />],
                ["Country", person.country],
                ["Postal Code", person.postalCode],
                ["Note", <NoteWords key="f5" note={x.note} />],
                ...refundFactsOf(x),
              ],
            ]}
          />
        </DetailsSection>

        <DetailsSection
          ruled
          title="Subscription History"
          line={
            history ? `${countWords(history.length)} ${history.length === 1 ? "payment" : "payments"} by ${person.name}, newest first` : "Loading the history"
          }
          action={<ExportMenu label={`Download ${person.name}'s subscription history`} onExport={downloadHistory} disabled={!history?.length} />}
        >
          {history && history.length > 0 && (
            <>
              <DataTable<Sub>
                caption={`Subscription history of ${person.name}`}
                columns={columns}
                rows={pageRows}
                rowKey={(h) => h.id}
                menuOf={(h) => <InvoiceButton x={h} page={page} />}
              />
              <Pager page={at} pageCount={pageCount} onChange={setPage} />
            </>
          )}
        </DetailsSection>
      </div>
    </ModalFrame>
  );
}

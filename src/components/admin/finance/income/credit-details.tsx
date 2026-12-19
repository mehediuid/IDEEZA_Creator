"use client";

// Purchase Details (Figma Super Admin V2 › IDEEZA Earning › Ai Credits › View details, 13463:93823 · 94047 ·
// 94272): one AI credit purchase, a DS ModalFrame over the page (a bottom sheet under 768 px), opened by a
// row or its ⋮ View Details (?tx=<id>, Back closes it) on AI Credits or the Report. Drawn with the details
// dialogs' shared look (income-parts.tsx: FactColumns, DetailsSection, DetailsFoot).
// - The Figma's three columns of facts (one column in a narrow dialog): the buyer, Status, Ideeza Plan ·
//   Credit Plan, Credits, Credit Expire, Amount (and the plan discount when the price was below the pack's
//   list price, naming the plan that gave it) · Purchase Date, Payment Method, Transaction ID, Note.
// - Purchase History: every credit purchase by that buyer, newest first (this one marked), 10 a page;
//   each row's Download Invoice icon (DS tooltip; greyed with its reason on a failed payment) and the
//   history as PDF · CSV · XLSX beside the heading.
// - The foot: the page's menu items other than View Details (Add Note, Download Invoice…), quiet buttons.

import * as React from "react";
import { ModalFrame } from "@/components/ideeza";
import { DataTable, Pager, usePaged, type Column } from "@/components/freelance/kit";
import { usePostToast } from "@/components/innovations/toast";
import { CYCLE_WORD, TIER_WORD, personOf, planOfPerson, purchasesOf } from "@/lib/admin/income";
import { centsWords, countWords, dateWords, exportFileOf, menuOf, shownOf, timeWords, type ExportKind, type ShownTx } from "@/lib/admin/income-actions";
import type { DayKey } from "@/lib/blog/date-range";
import {
  AmountText,
  DetailsFoot,
  DetailsSection,
  ExportMenu,
  FactColumns,
  InvoiceButton,
  MethodText,
  NoteWords,
  PersonLead,
  TxIdCell,
  TxStatusBadge,
  saveFile,
  type DetailsProps,
} from "./income-parts";
import { useIncome } from "./use-income";

/** Read at most this many of a buyer's purchases (newest first). */
const HISTORY_MAX = 100;

type CreditRow = Extract<ShownTx, { source: "credits" }>;

/** "Discount $1.50 · Builder plan, Monthly: 15% off", when the buyer's plan took something off the pack's
 *  list price; null when it didn't. */
function discountWordsOf(x: CreditRow, today: DayKey): string | null {
  if (x.list <= x.amount) return null;
  const pct = Math.round((1 - x.amount / x.list) * 100);
  const plan = planOfPerson(x.person, x.day, today);
  const cycle = plan.tier === x.plan ? `, ${CYCLE_WORD[plan.cycle]}` : "";
  return `Discount ${centsWords(x.list - x.amount)} · ${TIER_WORD[x.plan]} plan${cycle}: ${pct}% off`;
}

/** When the credits stop working, as the purchase stands. */
function expireWordsOf(x: CreditRow, today: DayKey): string {
  if (x.shown === "failed") return "None: the payment failed";
  if (x.shown === "refunded") return "None: refunded";
  return x.expires < today ? `${dateWords(x.expires)} (expired)` : dateWords(x.expires);
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export function CreditDetails({ x, today, page, onClose, onAction, covered }: DetailsProps<"credits">) {
  const { store } = useIncome();
  const toast = usePostToast();
  const person = personOf(x.person);

  // The buyer's purchases worked out once per buyer; the admin's record (a note just added) laid on after.
  const raw = React.useMemo(() => purchasesOf("credits", x.person, today, today, HISTORY_MAX), [x.person, today]);
  const history = React.useMemo(() => (store ? (raw.map((h) => shownOf(h, store)) as CreditRow[]) : []), [raw, store]);
  const { page: at, setPage, pageCount, pageRows } = usePaged(history, x.id);

  const discount = discountWordsOf(x, today);
  const download = (kind: ExportKind) => {
    if (!history.length) return;
    const name = `ideeza-ai-credit-history-${slug(person.name)}-${today}.${kind}`;
    const from = history[history.length - 1].day;
    saveFile(exportFileOf(history, "credits", kind, { from, to: today }, today), kind, name);
    toast(`${name} is downloading: ${countWords(history.length)} ${history.length === 1 ? "purchase" : "purchases"}.`);
  };

  const columns: readonly Column<CreditRow>[] = [
    { key: "id", label: "Transaction ID", cell: (h) => <TxIdCell id={h.id} current={h.id === x.id} word="This purchase" /> },
    { key: "credits", label: "Credits", numeric: true, cell: (h) => countWords(h.credits) },
    { key: "pack", label: "Credit Plan", cell: (h) => h.pack },
    { key: "amount", label: "Amount", numeric: true, cell: (h) => <AmountText x={h} cents={h.amount} /> },
    { key: "plan", label: "Ideeza Plan", cell: (h) => TIER_WORD[h.plan] },
    { key: "method", label: "Payment Method", cell: (h) => <MethodText m={h.method} /> },
    { key: "date", label: "Purchase Date", cell: (h) => <span className="whitespace-nowrap tabular-nums">{dateWords(h.day)}</span> },
    { key: "status", label: "Status", cell: (h) => <TxStatusBadge x={h} /> },
  ];

  return (
    <ModalFrame
      open
      onClose={onClose}
      covered={covered}
      title="Purchase Details"
      size="lg"
      sheet
      footer={<DetailsFoot items={menuOf(x, page)} onPress={(m) => onAction(m.action)} />}
    >
      <div className="flex flex-col gap-10">
        <FactColumns
          label="This purchase"
          lead={<PersonLead person={person} />}
          columns={[
            [
              ["Status", <TxStatusBadge key="s" x={x} />],
              ["Ideeza Plan", TIER_WORD[x.plan]],
            ],
            [
              ["Credit Plan", x.pack],
              [
                "Credits",
                <span key="c" className="tabular-nums">
                  {countWords(x.credits)}
                </span>,
              ],
              ["Credit Expire", expireWordsOf(x, today)],
              [
                "Amount",
                <span key="a" className="flex flex-col items-end gap-1">
                  <AmountText x={x} cents={x.amount} />
                  {discount && <span className="text-sm font-regular leading-sm text-text-success">{discount}</span>}
                </span>,
              ],
            ],
            [
              [
                "Purchase Date",
                <span key="d" className="tabular-nums">
                  {`${dateWords(x.day)}, ${timeWords(x.at)}`}
                </span>,
              ],
              ["Payment Method", <MethodText key="m" m={x.method} />],
              [
                "Transaction ID",
                <span key="i" className="tabular-nums">
                  {x.id}
                </span>,
              ],
              ["Note", <NoteWords key="n" note={x.note} />],
            ],
          ]}
        />

        <DetailsSection
          ruled
          title="Purchase History"
          line={
            history.length >= HISTORY_MAX
              ? `${person.name}'s newest ${countWords(HISTORY_MAX)} credit purchases`
              : `${countWords(history.length)} ${history.length === 1 ? "credit purchase" : "credit purchases"} by ${person.name}, newest first`
          }
          action={<ExportMenu label={`Download ${person.name}'s purchase history`} onExport={download} disabled={!history.length} />}
        >
          <DataTable<CreditRow>
            caption={`Purchase history of ${person.name}`}
            columns={columns}
            rows={pageRows}
            rowKey={(h) => h.id}
            menuOf={(h) => <InvoiceButton x={h} page={page} />}
          />
          <Pager page={at} pageCount={pageCount} onChange={setPage} />
        </DetailsSection>
      </div>
    </ModalFrame>
  );
}

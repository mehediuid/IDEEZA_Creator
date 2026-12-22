"use client";

// Finance › Income Sources › Premium Parts: one purchase's Transaction Details (Figma "Part & Agile Module |
// View Details", 7540:138987, and its download menu, 7540:139237), drawn with the details dialogs' shared
// look (income-parts.tsx: FactColumns, DetailsSection, DetailsFoot). Opened from any Income Sources page
// (the Report too): `page` says which, so the quiet actions in the foot follow that page's ⋮ menu
// (lib/admin/income-actions.ts menuOf).
// - The facts in three columns (one in a narrow dialog), the buyer on top of the first: the Figma's facts
//   plus what a finance admin needs to find the payment again (its id and time); Note says "None" when
//   there is none; a refund made here says when and why.
// - What was bought, a line each with its price, then Total Price (the Figma's "Part & Agile module Name"
//   box, named by what the purchase holds: "Parts bought", "Agile Module bought").
// - Purchase History: how many purchases the buyer made, the download menu (PDF · CSV · XLSX of every
//   one; a single payment's own file is its invoice, in the foot), and View All Transactions to the
//   buyer's Purchase History page (left out when that page is already open).
// - The foot: the page's menu items other than View Details, quiet; never a brand fill.
// `covered` hands the keyboard to a Note or Refund dialog opened over it (the Premium Parts pages pass it).

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LinkSquare01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { ModalFrame, buttonVariants } from "@/components/ideeza";
import { LAUNCH } from "@/lib/admin/dashboard-data";
import { personOf, purchasesOf } from "@/lib/admin/income";
import { centsWords, countWords, dateWords, exportFileOf, menuOf, shownOf, timeWords, type ExportKind, type ShownTx } from "@/lib/admin/income-actions";
import type { DayKey } from "@/lib/blog/date-range";
import { cn } from "@/lib/utils";
import { adminHref } from "../../nav";
import {
  DetailsFoot,
  DetailsSection,
  ExportMenu,
  FactColumns,
  MethodText,
  NoteWords,
  PersonLead,
  TxStatusBadge,
  refundFactsOf,
  saveFile,
  type DetailsProps,
} from "./income-parts";
import { useIncome } from "./use-income";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";

/** A buyer's Purchase History page, under Premium Parts. */
export const partsHistoryHref = (person: number) => adminHref(`finance/income-sources/premium-parts/history/${person}`);

/** How many of a buyer's purchases their history reads (a buyer has a handful; this is a guard). */
export const HISTORY_MAX = 500;

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
/** "ideeza-premium-parts-maya-karim-2026-12-19.csv". */
export const historyNameOf = (person: number, today: DayKey, kind: ExportKind) => `ideeza-premium-parts-${slug(personOf(person).name)}-${today}.${kind}`;

/** Save a buyer's purchase history: the rows given, with the admin's record on them. */
export function saveHistory(rows: readonly ShownTx[], person: number, kind: ExportKind, today: DayKey) {
  saveFile(exportFileOf(rows, "parts", kind, { from: LAUNCH, to: today }, today), kind, historyNameOf(person, today, kind));
}

/** "Part" · "Parts" · "Agile Module" · "Agile Modules". */
export const elementWords = (element: string, n: number) => (n === 1 ? element : `${element}s`);

/** A label → value box: label left and value right on a phone, three columns of label over value from a
 *  640 px box (the buyer's Purchase History page uses it for their facts). */
export function FactGrid({ rows, label }: { rows: readonly [string, React.ReactNode][]; label: string }) {
  return (
    <div className="[container-type:inline-size]">
      <dl
        aria-label={label}
        className="m-0 grid grid-cols-1 gap-5 rounded-xl border border-solid border-border px-8 py-6 [@container(min-width:640px)]:grid-cols-3 [@container(min-width:640px)]:gap-x-8 [@container(min-width:640px)]:gap-y-8 [@container(min-width:640px)]:py-8"
      >
        {rows.map(([k, v]) => (
          <div
            key={k}
            className="flex min-w-0 items-baseline justify-between gap-8 [@container(min-width:640px)]:flex-col [@container(min-width:640px)]:items-start [@container(min-width:640px)]:justify-start [@container(min-width:640px)]:gap-2"
          >
            <dt className="shrink-0 text-md leading-md text-text-secondary">{k}</dt>
            <dd className="m-0 min-w-0 text-right text-md font-medium leading-md text-text-primary [overflow-wrap:anywhere] [@container(min-width:640px)]:text-left">
              {v}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function PartDetails({ x, today, page, onClose, onAction, covered = false }: DetailsProps<"parts">) {
  const pathname = usePathname();
  const { store } = useIncome();
  const buyer = personOf(x.person);
  const historyHref = partsHistoryHref(x.person);
  const onHistory = pathname === historyHref;
  const n = x.items.length;
  const bought = React.useMemo(() => purchasesOf("parts", x.person, today, today, HISTORY_MAX), [x.person, today]);

  const download = (kind: ExportKind) => {
    if (!store) return;
    saveHistory(
      bought.map((r) => shownOf(r, store)),
      x.person,
      kind,
      today,
    );
  };

  return (
    <ModalFrame
      open
      onClose={onClose}
      covered={covered}
      title="Transaction Details"
      size="lg"
      sheet
      footer={<DetailsFoot items={menuOf(x, page)} onPress={(m) => onAction(m.action)} />}
    >
      <div className="flex flex-col gap-10">
        <FactColumns
          label="The payment"
          lead={<PersonLead person={buyer} />}
          columns={[
            [
              ["Status", <TxStatusBadge key="s" x={x} />],
              [
                "Transaction ID",
                <span key="id" className="tabular-nums">
                  {x.id}
                </span>,
              ],
              ["Purchase Date", `${dateWords(x.day)}, ${timeWords(x.at)}`],
            ],
            [
              ["Project Name", x.project],
              ["Element Type", x.element],
              ["Quantity", countWords(n)],
            ],
            [["Payment Method", <MethodText key="m" m={x.method} />], ["Note", <NoteWords key="n" note={x.note} />], ...refundFactsOf(x)],
          ]}
        />

        <DetailsSection ruled title={`${elementWords(x.element, n)} bought`}>
          <div className="rounded-xl border border-solid border-border px-8 py-3">
            <ul role="list" className="m-0 flex list-none flex-col p-0">
              {x.items.map((item, i) => (
                <li key={`${item.name}-${i}`} className="flex items-baseline justify-between gap-8 py-3">
                  <span className="min-w-0 text-md leading-md text-text-primary [overflow-wrap:anywhere]">{item.name}</span>
                  <span className="shrink-0 text-md tabular-nums leading-md text-text-primary">{centsWords(item.price)}</span>
                </li>
              ))}
            </ul>
            <div className="flex items-baseline justify-between gap-8 border-t border-solid border-border-subtle py-4">
              <span className="text-md font-medium leading-md text-text-primary">Total Price</span>
              <span className="shrink-0 text-md font-semibold tabular-nums leading-md text-text-primary">{centsWords(x.amount)}</span>
            </div>
          </div>
        </DetailsSection>

        <DetailsSection
          ruled
          title="Purchase History"
          line={`${countWords(bought.length)} ${bought.length === 1 ? "purchase" : "purchases"} by ${buyer.name}, newest first`}
          action={<ExportMenu label={`Download ${buyer.name}'s purchase history`} onExport={download} disabled={!store || !bought.length} />}
        >
          {!onHistory && (
            <Link href={historyHref} className={cn(buttonVariants({ hierarchy: "secondary", size: "md" }), "w-full", TAP)}>
              View All Transactions
              <Icon icon={LinkSquare01Icon} size={18} />
            </Link>
          )}
        </DetailsSection>
      </div>
    </ModalFrame>
  );
}

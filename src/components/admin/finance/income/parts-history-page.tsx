"use client";

// Finance › Income Sources › Premium Parts › one buyer's Purchase History (Figma "Part & Agile Module |
// History", 7540:139488), in the panel's parts. Reached from Transaction Details' View All Transactions.
// - Breadcrumb Premium Parts › the buyer; the buyer's name as the title, "Sample payments".
// - The buyer's facts: email, where they are, their plan today, how many purchases went through, what
//   IDEEZA kept from them, their first and last purchase.
// - The Figma's toolbar (search, Element type, the period opening on All dates, Status, Download of the
//   whole history the filters leave) and the same table as Premium Parts without the buyer: each row
//   opens its Transaction Details (?tx=), a download icon gives its invoice (held, with why, on a payment
//   that failed), and the ⋮ menu does the rest.
// - An id that names nobody who bought a premium part: the DS state card and Back to Premium Parts.

import * as React from "react";
import Link from "next/link";
import { CpuIcon, Download04Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Avatar, Badge, Button, Page, PageHeader, Skeleton, StateCard, buttonVariants } from "@/components/ideeza";
import { DataTable, Pager, usePaged } from "@/components/freelance/kit";
import { useHoverTip } from "@/components/blog/list/hover-tip";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { rangeOf } from "@/lib/admin/dashboard-data";
import { TIER_WORD, personOf, planOfPerson, purchasesOf } from "@/lib/admin/income";
import {
  centsWords,
  countWords,
  dateWords,
  invoiceNameOf,
  invoiceOf,
  menuOf,
  shownOf,
  totalsOf,
  type ExportKind,
  type TxAction,
} from "@/lib/admin/income-actions";
import { usePeriodInAddress, useToday } from "../../dashboard/period";
import { FactGrid, HISTORY_MAX, PartDetails, historyNameOf, saveHistory } from "./part-details";
import {
  LoadingRows,
  NO_PART_FILTERS,
  PART_COLUMNS,
  PARTS_HREF,
  Toolbar,
  filterParts,
  noMatchWords,
  rangeWordsOf,
  rowLabelOf,
  type PartFilters,
  type PartRow,
} from "./parts-page";
import { TxMenu, saveFile, useTxActions, useTxInAddress } from "./income-parts";
import { TxDetails } from "./tx-details";
import { useIncome } from "./use-income";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const trail = (last: string) => <Breadcrumb trail={[{ label: "Premium Parts", href: PARTS_HREF }, { label: last }]} />;
const BADGE = <Badge tone="neutral">Sample payments</Badge>;

/** A person's number from the address, or null when it isn't one. */
const personIdOf = (raw: string) => (/^\d{1,9}$/.test(raw) ? Number(raw) : null);

export function PartsHistoryPage({ personId }: { personId: string }) {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <History personId={personIdOf(personId)} />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

function History({ personId }: { personId: number | null }) {
  const today = useToday();
  const toast = usePostToast();
  const { store } = useIncome();
  const [period, setPeriod] = usePeriodInAddress("all");
  const [filters, setFilters] = React.useState<PartFilters>(NO_PART_FILTERS);
  const range = React.useMemo(() => (today ? rangeOf(period, today) : null), [period, today]);
  const raw = React.useMemo(() => (today && personId !== null ? purchasesOf("parts", personId, today, today, HISTORY_MAX) : null), [today, personId]);
  const rows = React.useMemo(() => (raw && store ? (raw.map((x) => shownOf(x, store)) as PartRow[]) : null), [raw, store]);
  const inRange = React.useMemo(() => (rows && range ? rows.filter((x) => x.day >= range.from && x.day <= range.to) : []), [rows, range]);
  const shown = React.useMemo(() => filterParts(inRange, filters), [inRange, filters]);
  const { page, setPage, pageCount, pageRows } = usePaged(shown, `${filters.q}|${filters.element}|${filters.status}|${range?.from}|${range?.to}`);
  const tx = useTxInAddress(store, today);
  const { act, dialogs } = useTxActions({ rows, today, onDetails: (x) => tx.open(x.id) });

  if (!today || !range || (personId !== null && !rows)) return <Loading />;

  if (personId === null || !rows || rows.length === 0) {
    return (
      <>
        <PageHeader breadcrumb={trail("Purchase History")} title="Purchase History" meta={BADGE} />
        <div className="flex justify-center py-24">
          <StateCard
            tone="empty"
            icon={<Icon icon={CpuIcon} size={32} />}
            title="This buyer isn't here"
            body="The link may be wrong, or they haven't bought a premium part or an Agile Module."
            action={
              <Link href={PARTS_HREF} className={buttonVariants({ hierarchy: "secondary", size: "md", className: TAP })}>
                Back to Premium Parts
              </Link>
            }
          />
        </div>
      </>
    );
  }

  const buyer = personOf(personId);
  const all = totalsOf(rows);
  const plan = planOfPerson(personId, today, today);
  const first = rows[rows.length - 1];
  const last = rows[0];
  const when = rangeWordsOf(period, range, today);

  const download = (kind: ExportKind) => {
    saveHistory(shown, personId, kind, today);
    toast(`${historyNameOf(personId, today, kind)} is downloading: ${countWords(shown.length)} ${shown.length === 1 ? "purchase" : "purchases"}.`);
  };

  return (
    <>
      <PageHeader
        breadcrumb={trail(buyer.name)}
        title={buyer.name}
        description="Purchase History: every premium part and Agile Module they bought."
        meta={BADGE}
      />
      <div className="flex flex-col gap-10">
        <section aria-label={`About ${buyer.name}`} className="flex flex-col gap-6">
          <div className="flex min-w-0 items-center gap-5">
            <Avatar size="lg" initials={buyer.initials} />
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-lg font-semibold leading-lg text-text-primary">{buyer.name}</span>
              <span className="truncate text-md leading-md text-text-secondary">{buyer.email}</span>
            </div>
          </div>
          <FactGrid
            label={`${buyer.name}'s facts`}
            rows={[
              ["Location", [buyer.city, buyer.country].filter(Boolean).join(", ")],
              ["Plan today", TIER_WORD[plan.tier]],
              ["Purchases", `${countWords(all.count)} (${countWords(all.success)} went through)`],
              ["Total Sales Amount", centsWords(all.kept)],
              ["First purchase", dateWords(first.day)],
              ["Last purchase", dateWords(last.day)],
            ]}
          />
        </section>

        <div className="flex flex-col gap-8">
          <Toolbar
            filters={filters}
            onFilters={setFilters}
            period={period}
            onPeriod={setPeriod}
            today={today}
            canDownload={shown.length > 0}
            onDownload={download}
            downloadLabel={`Download ${buyer.name}'s purchase history`}
          />
          {shown.length > 0 ? (
            <>
              <DataTable<PartRow>
                caption={`${buyer.name}'s premium part and Agile Module purchases`}
                columns={PART_COLUMNS}
                rows={pageRows}
                rowKey={(x) => x.id}
                hrefOf={(x) => tx.hrefWith(x.id)}
                linkScroll={false}
                rowLabel={rowLabelOf}
                menuOf={(x) => (
                  <span className="inline-flex items-center gap-2">
                    <InvoiceButton x={x} />
                    <TxMenu x={x} page="parts" onAction={(a: TxAction) => act(x, a)} />
                  </span>
                )}
              />
              <Pager page={page} pageCount={pageCount} onChange={setPage} />
            </>
          ) : (
            <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
              <p className="m-0 text-md leading-md text-text-primary">{noMatchWords(filters, period.span === "all" ? null : when)}</p>
              <Button
                type="button"
                hierarchy="secondary"
                size="md"
                className={TAP}
                onClick={() => {
                  setFilters(NO_PART_FILTERS);
                  setPeriod({ span: "all" });
                }}
              >
                Clear filters
              </Button>
            </div>
          )}
        </div>
      </div>

      {tx.row &&
        (tx.row.source === "parts" ? (
          <PartDetails
            key={tx.row.id}
            x={tx.row}
            today={today}
            page="parts"
            covered={!!dialogs}
            onClose={tx.close}
            onAction={(a) => tx.row && act(tx.row, a)}
          />
        ) : (
          <TxDetails key={tx.row.id} x={tx.row} today={today} page="parts" onClose={tx.close} onAction={(a) => tx.row && act(tx.row, a)} />
        ))}
      {dialogs}
    </>
  );
}

/** The row's invoice, as the Figma's download icon (DS Tooltip "Download Invoice"); a failed payment has
 *  none, and the tooltip says why. */
function InvoiceButton({ x }: { x: PartRow }) {
  const held = menuOf(x, "parts").find((m) => m.action === "invoice")?.held ?? null;
  const { setAnchor, show, hide, node } = useHoverTip(held ?? "Download Invoice", "center", { wrap: !!held });
  return (
    <button
      ref={setAnchor}
      type="button"
      aria-label={held ? `Download Invoice for ${x.id}: ${held}` : `Download Invoice for ${x.id}`}
      aria-disabled={held ? true : undefined}
      onPointerEnter={show}
      onPointerLeave={() => hide()}
      onFocus={show}
      onBlur={() => hide(true)}
      onClick={() => {
        if (held) return;
        saveFile(invoiceOf(x), "pdf", invoiceNameOf(x));
      }}
      className="relative z-sticky inline-flex size-[32px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary outline-none hover:bg-bg-subtle hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)] aria-disabled:hover:bg-transparent max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
    >
      <Icon icon={Download04Icon} size={20} />
      {node}
    </button>
  );
}

function Loading() {
  return (
    <>
      <PageHeader breadcrumb={trail("Purchase History")} title={<Skeleton className="h-[28px] w-[240px] rounded-md" />} meta={BADGE} />
      <div aria-busy="true" aria-label="Loading the purchase history" className="flex flex-col gap-10">
        <Skeleton className="h-[160px] w-full rounded-xl" />
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-full max-w-[520px] rounded-lg" />
        </div>
        <LoadingRows />
      </div>
    </>
  );
}

"use client";

// Finance › Income Sources › Service Providers › one freelancer's History (Figma "Service provider
// History", 7540:142871, reached from Transaction Details' "View All Transactions"), in the panel's
// parts. The Figma drew the list's twelve people again under the list's title; here it is the one
// freelancer it names:
// - Breadcrumb Service Providers › <freelancer>, their name as the title, who they are (a sample
//   freelancer links to their Service Providers details), and the Figma's three cards for their orders
//   in the period.
// - The list's toolbar (search, Status, Activity Type, the period: All dates to begin with, Download of
//   their orders shown) and table without the Name column, with the Client who paid; each row has a
//   download icon (DS tooltip "Download Invoice") and the ⋮ menu; a row opens its Transaction Details
//   (?tx=<id>, Back closes it). 10 a page.
// An id the panel doesn't know: the DS state card and Back to Service Providers.

import * as React from "react";
import NextLink from "next/link";
import { Download04Icon, UserGroupIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { AvatarLabelGroup, Badge, Button, Page, PageHeader, StateCard, buttonVariants, linkVariants } from "@/components/ideeza";
import { DataTable, Pager, usePaged, type Column } from "@/components/freelance/kit";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import { useHoverTip } from "@/components/blog/list/hover-tip";
import { rangeOf } from "@/lib/admin/dashboard-data";
import { FREELANCE_FEE_PCT, personOf, providerOf } from "@/lib/admin/income";
import {
  NO_TX_FILTERS,
  centsWords,
  countWords,
  dateWords,
  exportFileOf,
  filterTx,
  invoiceNameOf,
  invoiceOf,
  menuOf,
  type ExportKind,
  type ShownTx,
  type TxFilters,
} from "@/lib/admin/income-actions";
import { cn } from "@/lib/utils";
import { usePeriodInAddress, useToday } from "../../dashboard/period";
import { AmountText, TxMenu, TxStatusBadge, saveFile, useTxActions, useTxInAddress } from "./income-parts";
import { NoteCell, PROVIDERS_INCOME_HREF, ProviderName, historyNameOf, providerNumberOf, providerProfileHref, providerRowsOf } from "./provider-details";
import { CardsSkeleton, NoMatch, ProviderCards, ProviderToolbar, TableSkeleton, daysWordsOf, periodWordsOf } from "./providers-page";
import { TxDetails } from "./tx-details";
import { useIncome } from "./use-income";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const META = <Badge tone="neutral">Sample payments</Badge>;
const trail = (last: string) => <Breadcrumb trail={[{ label: "Service Providers", href: PROVIDERS_INCOME_HREF }, { label: last }]} />;

export function ProviderHistoryPage({ providerId }: { providerId: string }) {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <History providerId={providerId} />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

/** The row's invoice, one tap (the Figma's download icon on each history row). */
function InvoiceButton({ x }: { x: ShownTx }) {
  const held = menuOf(x, "providers").find((m) => m.action === "invoice")?.held ?? null;
  const tip = held ?? "Download Invoice";
  const { setAnchor, show, hide, node } = useHoverTip(tip);
  return (
    <>
      <button
        ref={setAnchor}
        type="button"
        aria-label={held ? `Download Invoice: ${held}` : `Download Invoice for ${x.id}`}
        aria-disabled={held ? true : undefined}
        onClick={() => {
          if (!held) saveFile(invoiceOf(x), "pdf", invoiceNameOf(x));
        }}
        onPointerEnter={show}
        onPointerLeave={() => hide()}
        onFocus={show}
        onBlur={() => hide(true)}
        className="relative z-sticky inline-flex size-[32px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary outline-none hover:bg-bg-subtle hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)] max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
      >
        <Icon icon={Download04Icon} size={20} />
      </button>
      {node}
    </>
  );
}

function History({ providerId }: { providerId: string }) {
  const today = useToday();
  const income = useIncome();
  const toast = usePostToast();
  const n = providerNumberOf(providerId);
  const [period, setPeriod] = usePeriodInAddress("all");
  const [filters, setFilters] = React.useState<TxFilters>(NO_TX_FILTERS);
  const range = React.useMemo(() => (today ? rangeOf(period, today) : null), [period, today]);
  const all = React.useMemo(() => (today && income.store && n !== null ? providerRowsOf(n, today, income.store) : null), [today, income.store, n]);
  const rows = React.useMemo(() => (all && range ? all.filter((x) => x.day >= range.from && x.day <= range.to) : null), [all, range]);
  const shown = React.useMemo(() => (rows ? filterTx(rows, filters) : []), [rows, filters]);
  const { page, setPage, pageCount, pageRows } = usePaged(shown, `${filters.q}|${filters.status}|${filters.activity}|${range?.from}|${range?.to}`);
  const tx = useTxInAddress(income.store, today);
  const { act, dialogs } = useTxActions({ rows: all, today, onDetails: (x) => tx.open(x.id) });

  if (n === null) return <Unknown />;
  if (!today || !income.store || !range) return <Loading />;

  const provider = providerOf(n);
  const profile = providerProfileHref(provider);
  const periodWords = periodWordsOf(period, range, today);
  const download = (kind: ExportKind) => {
    const name = historyNameOf(provider, today, kind);
    saveFile(exportFileOf(shown, "providers", kind, range, today), kind, name);
    toast(`${name} is downloading: ${countWords(shown.length)} ${shown.length === 1 ? "order" : "orders"} of ${provider.name}.`);
  };

  const columns: readonly Column<ShownTx>[] = [
    {
      key: "order",
      label: "Order ID",
      cell: (x) => (x.source === "providers" ? <span className="whitespace-nowrap tabular-nums text-text-brand">{x.orderId}</span> : null),
    },
    {
      key: "client",
      label: "Client",
      cell: (x) => {
        const p = personOf(x.person);
        return <AvatarLabelGroup initials={p.initials} name={p.name} supporting={p.email} className="min-w-[180px] max-w-[240px]" />;
      },
    },
    { key: "amount", label: "Order Amount", numeric: true, cell: (x) => <AmountText x={x} cents={x.amount} /> },
    { key: "fee", label: "IDEEZA Fees", numeric: true, cell: (x) => (x.source === "providers" ? <AmountText x={x} cents={x.fee} /> : null) },
    { key: "note", label: "Note", cell: (x) => <NoteCell x={x} onOpen={() => tx.open(x.id)} /> },
    { key: "date", label: "Order Date", cell: (x) => <span className="whitespace-nowrap">{dateWords(x.day)}</span> },
    { key: "status", label: "Status", cell: (x) => <TxStatusBadge x={x} /> },
  ];

  return (
    <>
      <PageHeader
        breadcrumb={trail(provider.name)}
        title={provider.name}
        description={`Every freelance order ${provider.name} was paid for, and IDEEZA's ${FREELANCE_FEE_PCT}% on it.`}
        meta={META}
      />
      <div className="flex flex-col gap-8">
        <section
          aria-label="Freelancer"
          className="flex flex-wrap items-center justify-between gap-6 rounded-xl border border-solid border-border bg-bg-surface px-8 py-6"
        >
          <ProviderName n={n} className="min-w-0" />
          <div className="flex flex-wrap items-center gap-x-8 gap-y-2 text-md leading-md text-text-secondary">
            <span className="[overflow-wrap:anywhere]">{provider.email}</span>
            {profile && (
              <NextLink href={profile} className={linkVariants({ color: "brand", size: "md" })}>
                Open in Service Providers
              </NextLink>
            )}
          </div>
        </section>
        {rows ? <ProviderCards rows={rows} note={daysWordsOf(range, today)} /> : <CardsSkeleton />}
        <ProviderToolbar
          filters={filters}
          onFilters={setFilters}
          period={period}
          onPeriod={setPeriod}
          today={today}
          canDownload={shown.length > 0}
          onDownload={download}
          placeholder="Search by Order ID or client"
        />
        {!rows ? (
          <TableSkeleton label={`Loading the orders of ${provider.name}`} />
        ) : rows.length === 0 ? (
          <div className="flex justify-center py-24">
            <StateCard
              tone="empty"
              icon={<Icon icon={UserGroupIcon} size={32} />}
              title={`No orders of ${provider.name} in ${periodWords}`}
              body="Their freelance orders show here once one is paid out from escrow."
              action={
                period.span !== "all" ? (
                  <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setPeriod({ span: "all" })}>
                    Show all dates
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : shown.length === 0 ? (
          <NoMatch filters={filters} periodWords={periodWords} onClear={() => setFilters(NO_TX_FILTERS)} />
        ) : (
          <>
            <DataTable<ShownTx>
              caption={`Orders of ${provider.name}`}
              columns={columns}
              rows={pageRows}
              rowKey={(x) => x.id}
              hrefOf={(x) => tx.hrefWith(x.id)}
              linkScroll={false}
              rowLabel={(x) => (x.source === "providers" ? `${x.orderId}, ${personOf(x.person).name}, ${centsWords(x.amount)}, open the details` : x.id)}
              menuOf={(x) => (
                <span className="flex items-center gap-2">
                  <InvoiceButton x={x} />
                  <TxMenu x={x} page="providers" onAction={(a) => act(x, a)} />
                </span>
              )}
            />
            <Pager page={page} pageCount={pageCount} onChange={setPage} />
          </>
        )}
      </div>
      {/* The details first, so a Note dialog opened from them sits on top. */}
      {tx.row && <TxDetails x={tx.row} today={today} page="providers" covered={!!dialogs} onClose={tx.close} onAction={(a) => act(tx.row!, a)} />}
      {dialogs}
    </>
  );
}

function Unknown() {
  return (
    <>
      <PageHeader breadcrumb={trail("History")} title="Freelancer not found" meta={META} />
      <div className="flex justify-center py-32">
        <StateCard
          tone="empty"
          icon={<Icon icon={UserGroupIcon} size={32} />}
          title="This freelancer isn't here"
          body="The link may be wrong. Every freelancer with an order is on Service Providers."
          action={
            <NextLink href={PROVIDERS_INCOME_HREF} className={buttonVariants({ hierarchy: "secondary", size: "md", className: TAP })}>
              Back to Service Providers
            </NextLink>
          }
        />
      </div>
    </>
  );
}

function Loading() {
  return (
    <>
      <PageHeader breadcrumb={trail("History")} title="History" meta={META} />
      <div aria-busy="true" aria-label="Loading the orders" className={cn("flex flex-col gap-8")}>
        <CardsSkeleton />
        <TableSkeleton label="Loading the orders" />
      </div>
    </>
  );
}

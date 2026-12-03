"use client";

// One order (plan G04–G15, ORD01–ORD06, ORD14–ORD18), ?tab=overview|products|progress:
// - the header (G04): breadcrumb Active Orders / Order History › Order Details, the picture and
//   name, Ordered · Est. ship · Arrives by (the date checkout promised, UX study U20; Shipped /
//   Delivered once reached), the status chip that follows the step (F31), and the order's ⋯ menu
//   (order-menu.tsx);
// - one line for what waits: until when it can be cancelled (U24), a cancel, a refund, a dispute,
//   a delivery to confirm (H02, H04, D5) with its action, or when a Completed order was paid (U30);
// - tabs Production Overview · Product Details · Production Progress (G05, F32):
//   - Overview (G06): Production scope locked from the quote, Items in this order, Shipping (the
//     tracking number once shipped, F30), the manufacturer with Message (G15), the Order Summary
//     as paid with where the money is (held by IDEEZA, then released, U21; no terms line once
//     paid, U30), Track Shipment (on once shipped, G11), Report a Problem (the app's dialog);
//   - Product Details (G07, G08, F33): PCB Items / 3D Module with Per Unit and Grand Total from the
//     accepted quote ("Before credits, shipping and tax", U30), Assembly read as On / Off, View
//     Details → the accepted spec;
//   - Production Progress (G09, F30): steps 1–7, done ✓ / current / upcoming, a time only on a
//     step that was reached.
// UX study round 2: the status's own action is in the banner above the tabs, once (Answer, Confirm
// Delivery, Open Dispute Center); the rail's Track Shipment is primary once Shipped, secondary before (U28);
// "Step 3 of 7 · PCB fabrication" on the Overview while it's made (U28); Change address beside
// Address until Shipped, "Address change requested" meanwhile (U24); a late Shipped order can
// Request Refund, and Report a Problem opens the order's own choice (report-dialog.tsx, U25);
// dates read "29 Nov" (U31).
// Below the rail width (1024 px) the rail sits under the column; rows stack on a phone.

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CircuitBoardIcon, CubeIcon, PackageSearchIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Banner, Button, PageHeader, StateCard, WITH_RAIL, buttonVariants, linkVariants } from "@/components/ideeza";
import { TabStrip } from "@/components/projects/details/tab-strip";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { manufacturerMessageHref } from "@/lib/messages/rfq-thread";
import { manufacturerOf } from "@/lib/manufacturing/manufacturers";
import { buildTimeLabel } from "@/lib/manufacturing/catalog";
import { arrivesByText, shortDate } from "@/lib/manufacturing/checkout";
import { dateTimeText } from "@/lib/manufacturing/money";
import {
  asQuoted,
  groupCentsOf,
  groupTitle,
  orderArrivesByOf,
  orderPartsOf,
  orderShipDateOf,
  partPricesOf,
  partSpecLine,
  paymentLineOf,
  scopeOf,
  standOf,
  stepLineOf,
} from "@/lib/manufacturing/orders-view";
import { disputeHref, hubHref, orderHref, type OrderTab } from "@/lib/manufacturing/routes";
import {
  addressAskedOf,
  addressText,
  canChangeAddressOf,
  currentStepOf,
  deliveredAtOf,
  isHistory,
  isLateOf,
  orderDatesOf,
  orderOf,
  orderStatusOf,
  quoteOf,
  requestOf,
  shipToOf,
  stepsOf,
  trackingOf,
  type StepView,
} from "@/lib/manufacturing/rules";
import { useManufacturing } from "@/lib/manufacturing/store";
import type { DraftPart, FileRef, ManufacturingData, Order, OrderStatus, PartKind } from "@/lib/manufacturing/types";
import { cn } from "@/lib/utils";
import { ManufacturingFrame } from "../manufacturing-frame";
import { MfrAvatar, Money, OrderChip, PartThumb, SampleTag, SummaryRail } from "../kit";
import { ChangeAddressDialog, ConfirmDeliveryDialog, RefundDialog, TrackShipmentDialog } from "./dialogs";
import { ReportProblemDialog } from "./report-dialog";
import { OrderRowMenu } from "./order-menu";
import { PcbDetailsDialog, PrintDetailsDialog } from "./spec-dialogs";

const TAP = "[@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const CARD = "flex min-w-0 flex-col gap-8 rounded-xl border border-solid border-border bg-bg-surface px-8 py-8 [@container(min-width:720px)]:px-10";
const TABS: { id: OrderTab; label: string }[] = [
  { id: "overview", label: "Production Overview" },
  { id: "products", label: "Product Details" },
  { id: "progress", label: "Production Progress" },
];
const tabOf = (v: string | null): OrderTab => (v === "products" || v === "progress" ? v : "overview");

export function OrderPage({ orderId }: { orderId: string }) {
  return (
    <ManufacturingFrame>
      <React.Suspense fallback={null}>
        <OrderBody orderId={orderId} />
      </React.Suspense>
    </ManufacturingFrame>
  );
}

function OrderBody({ orderId }: { orderId: string }) {
  const { data, now } = useManufacturing();
  const order = orderOf(data, orderId);
  if (!order) return <OrderNotFound />;
  return <OrderView order={order} data={data} now={now} />;
}

/** An order that isn't in this account's record (a stale link, another browser's order). */
function OrderNotFound() {
  return (
    <div className="flex justify-center pt-12">
      <StateCard
        tone="empty"
        titleAs="h1"
        icon={<Icon icon={PackageSearchIcon} size={32} />}
        title="This order isn't here"
        body="It may have been made in another browser, or with another account."
        action={
          <Link href={hubHref("active")} className={buttonVariants({ hierarchy: "primary", size: "md", className: TAP })}>
            Go to Manufacturing
          </Link>
        }
      />
    </div>
  );
}

type PageDialog = { kind: "confirm" } | { kind: "track" } | { kind: "refund" } | { kind: "report" } | { kind: "address" } | { kind: "spec"; part: DraftPart } | null;

function OrderView({ order, data, now }: { order: Order; data: ManufacturingData; now: number }) {
  const router = useRouter();
  const params = useSearchParams();
  const tab = tabOf(params.get("tab"));
  const [dialog, setDialog] = React.useState<PageDialog>(null);
  const status = orderStatusOf(order, now);
  const m = manufacturerOf(order.manufacturerId);
  const mfrName = m?.name ?? "the manufacturer";
  const delivered = deliveredAtOf(order, now);
  const stand = standOf(order, status, mfrName, delivered, now);
  const late = isLateOf(order, now);
  const files: FileRef[] = requestOf(data, order.requestId)?.files ?? data.drafts.find((d) => d.id === order.draftId)?.files ?? [];
  const select = (t: OrderTab) => router.replace(orderHref(order.id, t), { scroll: false });
  const back = isHistory(status) ? ({ label: "Order History", href: hubHref("history") } as const) : ({ label: "Active Orders", href: hubHref("active") } as const);

  return (
    <>
      <PageHeader
        breadcrumb={<Breadcrumb trail={[back, { label: "Order Details" }]} />}
        title={
          <span className="inline-flex min-w-0 items-center gap-6">
            <PartThumb src={order.image} size={64} />
            <span className="min-w-0">{order.projectName}</span>
          </span>
        }
        meta={<OrderChip status={status} />}
        descriptionClassName="flex flex-wrap items-center gap-x-4 gap-y-2 text-md leading-md text-text-secondary"
        description={<HeaderChips order={order} status={status} now={now} />}
        actions={<OrderRowMenu order={order} onPage />}
      />

      <div className="flex flex-col gap-10">
        {stand && (
          <Banner
            tone={stand.tone}
            action={
              addressAskedOf(order, now) ? undefined : status === "delivered" ? (
                <Button type="button" hierarchy="primary" size="sm" className={TAP} onClick={() => setDialog({ kind: "confirm" })}>
                  Confirm Delivery
                </Button>
              ) : status === "needs_answer" ? (
                <Link href={manufacturerMessageHref(order.manufacturerId, order.draftId)} className={buttonVariants({ hierarchy: "primary", size: "sm", className: TAP })}>
                  Answer
                </Link>
              ) : late ? (
                <Button type="button" hierarchy="secondary" size="sm" className={TAP} onClick={() => setDialog({ kind: "refund" })}>
                  Request Refund
                </Button>
              ) : status === "disputed" ? (
                <Link href={disputeHref(order.id)} className={buttonVariants({ hierarchy: "secondary", size: "sm", className: TAP })}>
                  Open Dispute Center
                </Link>
              ) : undefined
            }
          >
            {stand.text}
          </Banner>
        )}

        <TabStrip label="Order sections" groups={[TABS]} active={tab} onSelect={select} />

        <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="flex flex-col gap-8">
          <h2 className="m-0 text-xl font-semibold leading-xl text-text-primary">{TABS.find((t) => t.id === tab)?.label}</h2>
          {tab === "overview" && (
            <Overview
              order={order}
              status={status}
              now={now}
              payment={paymentLineOf(order, status, mfrName, delivered)}
              onTrack={() => setDialog({ kind: "track" })}
              onReport={() => setDialog({ kind: "report" })}
              onAddress={() => setDialog({ kind: "address" })}
              onProgress={() => select("progress")}
            />
          )}
          {tab === "products" && <ProductDetails order={order} data={data} onView={(part) => setDialog({ kind: "spec", part })} />}
          {tab === "progress" && <Progress steps={stepsOf(order, now)} />}
        </div>
      </div>

      <ConfirmDeliveryDialog order={order} open={dialog?.kind === "confirm"} onClose={() => setDialog(null)} />
      <TrackShipmentDialog order={order} open={dialog?.kind === "track"} onClose={() => setDialog(null)} />
      <RefundDialog order={order} open={dialog?.kind === "refund"} onClose={() => setDialog(null)} />
      <ChangeAddressDialog order={order} open={dialog?.kind === "address"} onClose={() => setDialog(null)} />
      <ReportProblemDialog order={order} open={dialog?.kind === "report"} onClose={() => setDialog(null)} onRefund={() => setDialog({ kind: "refund" })} />
      <PcbDetailsDialog order={order} part={dialog?.kind === "spec" && dialog.part.kind === "pcb" ? dialog.part : null} files={files} open={dialog?.kind === "spec"} onClose={() => setDialog(null)} />
      <PrintDetailsDialog order={order} part={dialog?.kind === "spec" && dialog.part.kind === "3d" ? dialog.part : null} files={files} open={dialog?.kind === "spec"} onClose={() => setDialog(null)} />
    </>
  );
}

/** Ordered 20 Jun · Est. ship 28 Jun · Arrives by 2 Jul — each says what happened once it has. The
 *  estimates are the dates checkout promised (U20), never the sample clock's. */
function HeaderChips({ order, status, now }: { order: Order; status: OrderStatus; now: number }) {
  const d = orderDatesOf(order);
  const step = currentStepOf(order, now);
  const stopped = status === "cancelled" || status === "cancel_requested";
  return (
    <>
      <Badge tone="brand">{`Ordered ${shortDate(d.ordered)}`}</Badge>
      {!stopped && <Badge tone="brand">{step >= 5 ? `Shipped ${shortDate(d.ship)}` : `Est. ship ${shortDate(orderShipDateOf(order))}`}</Badge>}
      {!stopped && <Badge tone="brand">{step >= 6 ? `Delivered ${shortDate(d.delivery)}` : arrivesByText(orderArrivesByOf(order))}</Badge>}
      <span className="tabular-nums">{order.id}</span>
      {order.copy && <span>{`From ${order.copy.label}`}</span>}
    </>
  );
}

// ─────────────────────────── Production Overview (G06) ───────────────────────────

type OverviewActions = { onTrack: () => void; onReport: () => void; onAddress: () => void; onProgress: () => void };

function Overview({
  order,
  status,
  now,
  payment,
  onTrack,
  onReport,
  onAddress,
  onProgress,
}: { order: Order; status: OrderStatus; now: number; payment: string } & OverviewActions) {
  const m = manufacturerOf(order.manufacturerId);
  const tracking = trackingOf(order, now);
  const reasonId = React.useId();
  const making = status === "accepted" || status === "in_progress" || status === "needs_answer";
  const asked = addressAskedOf(order, now);
  // The status's own action (Answer, Confirm Delivery, Open Dispute Center) lives once, in the
  // banner above the tabs, so it shows on every tab; the rail doesn't repeat it. Track Shipment
  // is the rail's primary once shipped, secondary before (U28).
  return (
    <div className={WITH_RAIL}>
      <div className="flex min-w-0 flex-col gap-8">
        {making && (
          <Banner
            tone="info"
            action={
              <button type="button" onClick={onProgress} className={cn(linkVariants({ size: "sm" }), TAP)}>
                See Production Progress
              </button>
            }
          >
            {stepLineOf(currentStepOf(order, now))}
          </Banner>
        )}
        <section aria-labelledby="scope-h" className={CARD}>
          <div className="flex flex-col gap-1">
            <h3 id="scope-h" className="m-0 text-lg font-semibold leading-lg text-text-primary">
              Production scope
            </h3>
            <p className="m-0 text-sm leading-sm text-text-secondary">Locked from the accepted quote — to change, request a new quote.</p>
          </div>
          <ul role="list" className="m-0 flex flex-col gap-6 p-0">
            {scopeOf(order).map((s) => (
              <li key={s} className="flex items-center gap-4">
                <span aria-hidden className="inline-flex size-[24px] shrink-0 items-center justify-center rounded-full bg-[var(--color-bg-success-subtle)] text-[color:var(--color-icon-success)]">
                  <Icon icon={Tick02Icon} size={14} />
                </span>
                <span className="min-w-0 flex-1 text-md leading-md text-text-primary">{s}</span>
                <span className="text-sm font-medium leading-sm text-text-success">Included</span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="items-h" className={CARD}>
          <h3 id="items-h" className="m-0 text-lg font-semibold leading-lg text-text-primary">
            Items in this order
          </h3>
          <ul role="list" className="m-0 flex flex-col gap-6 p-0">
            {orderPartsOf(order).map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-6 gap-y-3">
                <PartThumb src={p.image} kind={p.kind} size={48} />
                <span className="flex min-w-0 flex-1 basis-[12rem] flex-col gap-1">
                  <span className="text-md font-medium leading-md text-text-primary [overflow-wrap:anywhere]">{p.name}</span>
                  <span className="text-sm leading-sm text-text-secondary">{partSpecLine(p)}</span>
                </span>
                <Badge tone="brand">{asQuoted(order.volume)}</Badge>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="ship-h" className={CARD}>
          <h3 id="ship-h" className="m-0 text-lg font-semibold leading-lg text-text-primary">
            Shipping
          </h3>
          <dl className="m-0 flex flex-col gap-6">
            <Stacked label="Shipping Method" value={`${order.shipping.name} · ${order.shipping.days}`} />
            <div className="flex flex-col gap-1">
              <dt className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 text-sm leading-sm text-text-secondary">
                Address
                {canChangeAddressOf(order, now) && !asked && (
                  <button type="button" aria-haspopup="dialog" onClick={onAddress} className={cn(linkVariants({ size: "sm" }), TAP)}>
                    Change address
                  </button>
                )}
              </dt>
              <dd className="m-0 text-md leading-md text-text-primary [overflow-wrap:anywhere]">{addressText(shipToOf(order, now))}</dd>
              {asked && order.addressChange && (
                <dd className="m-0 text-sm leading-sm text-text-secondary [overflow-wrap:anywhere]">{`Address change requested: ${addressText(order.addressChange.to)}`}</dd>
              )}
            </div>
            <Stacked
              label="Tracking"
              value={tracking ? `${tracking.carrier} · ${tracking.number}` : status === "cancelled" || status === "cancel_requested" ? "Not shipped" : "Available once shipped"}
            />
          </dl>
        </section>
      </div>

      <aside aria-label="Manufacturer and order summary" className="flex min-w-0 flex-col gap-8">
        {m && (
          <section aria-label="Manufacturer" className="flex flex-col gap-4 rounded-xl border border-solid border-border bg-bg-surface px-8 py-6">
            <div className="flex items-center gap-6">
              <MfrAvatar m={m} size="md" className="min-w-0 flex-1" />
              <Link href={manufacturerMessageHref(order.manufacturerId, order.draftId)} className={buttonVariants({ hierarchy: "secondary", size: "sm", className: cn("shrink-0", TAP) })}>
                Message
              </Link>
            </div>
            <span className="w-fit">
              <SampleTag />
            </span>
          </section>
        )}
        <SummaryRail
          lines={order.summary.map((l) => (l.label === "Expedite" ? { ...l, label: `Expedite (${buildTimeLabel("rush", 1)})` } : l))}
          totalCents={order.totalCents}
          targetCents={order.targetCents}
          terms={false}
          action={
            <div className="flex flex-col gap-4">
              <p className="m-0 text-sm leading-sm text-text-secondary">{payment}</p>
              <div className="flex flex-col gap-2">
                <Button
                  type="button"
                  hierarchy={tracking ? "primary" : "secondary"}
                  size="lg"
                  className={cn("w-full aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]", TAP)}
                  aria-disabled={!tracking || undefined}
                  aria-describedby={tracking ? undefined : reasonId}
                  onClick={() => tracking && onTrack()}
                >
                  Track Shipment
                </Button>
                {!tracking && (
                  <span id={reasonId} className="text-sm leading-sm text-text-secondary">
                    Available once shipped.
                  </span>
                )}
              </div>
              <Button type="button" hierarchy="secondary" size="lg" aria-haspopup="dialog" className={cn("w-full", TAP)} onClick={onReport}>
                Report a Problem
              </Button>
            </div>
          }
        />
      </aside>
    </div>
  );
}

/** A label over its value, as the Shipping card draws them. */
function Stacked({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-sm leading-sm text-text-secondary">{label}</dt>
      <dd className="m-0 text-md leading-md text-text-primary [overflow-wrap:anywhere]">{value}</dd>
    </div>
  );
}

// ─────────────────────────── Product Details (G07, G08) ───────────────────────────

function ProductDetails({ order, data, onView }: { order: Order; data: ManufacturingData; onView: (p: DraftPart) => void }) {
  const parts = orderPartsOf(order);
  const base = quoteOf(data, order.quoteId)?.prices.find((p) => p.volume === order.volume)?.baseCents ?? order.summary[0]?.cents ?? 0;
  const prices = partPricesOf(order, base);
  const many = new Set(parts.map((p) => p.productName)).size > 1;
  return (
    <div className="flex flex-col gap-8">
      {(["pcb", "3d"] as PartKind[]).map((kind) => {
        const rows = parts.filter((p) => p.kind === kind);
        if (!rows.length) return null;
        return (
          <section key={kind} aria-label={groupTitle(kind, rows.length)} className="overflow-hidden rounded-xl border border-solid border-border bg-bg-surface">
            <header className="flex flex-wrap items-center justify-between gap-4 border-b border-solid border-border px-8 py-6">
              <h3 className="m-0 inline-flex items-center gap-4 text-md font-semibold leading-md text-text-primary">
                <span aria-hidden className="inline-flex text-text-secondary">
                  <Icon icon={kind === "pcb" ? CircuitBoardIcon : CubeIcon} size={18} />
                </span>
                {groupTitle(kind, rows.length)}
              </h3>
              <span className="flex flex-col items-end">
                <span className="text-sm leading-sm text-text-secondary">Grand Total</span>
                <Money cents={groupCentsOf(prices, rows, kind)} className="text-lg font-semibold leading-lg text-text-primary" />
                <span className="text-sm leading-sm text-text-secondary">Before credits, shipping and tax</span>
              </span>
            </header>
            <ul role="list" className="m-0 p-0">
              {rows.map((p) => (
                <li key={p.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-6 gap-y-4 border-b border-solid border-border px-8 py-6 last:border-b-0 [@container(min-width:720px)]:grid-cols-[auto_minmax(0,1fr)_8rem_8rem_auto]">
                  <PartThumb src={p.image} kind={p.kind} size={48} />
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="text-md font-medium leading-md text-text-primary [overflow-wrap:anywhere]">{p.name}</span>
                    {many && <span className="text-sm leading-sm text-text-secondary">{p.productName}</span>}
                    <span className="text-sm leading-sm text-text-secondary">{partSpecLine(p)}</span>
                  </span>
                  <span className="col-start-2 flex flex-wrap gap-x-10 gap-y-2 [@container(min-width:720px)]:contents">
                    <span className="flex flex-col">
                      <span className="text-sm leading-sm text-text-secondary">Per Unit</span>
                      <Money cents={prices.get(p.id)?.unitCents ?? 0} two className="text-md font-semibold leading-md text-text-primary" />
                    </span>
                    {p.kind === "pcb" ? (
                      <span className="flex flex-col">
                        <span className="text-sm leading-sm text-text-secondary">Assembly</span>
                        <span className="text-md font-semibold leading-md text-text-primary">{p.pcb?.assembly ? "On" : "Off"}</span>
                      </span>
                    ) : (
                      <span aria-hidden className="hidden [@container(min-width:720px)]:block" />
                    )}
                  </span>
                  <Button type="button" hierarchy="tonal" size="sm" className={cn("col-start-2 w-fit [@container(min-width:720px)]:col-start-auto", TAP)} onClick={() => onView(p)}>
                    View Details
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

// ─────────────────────────── Production Progress (G09, F30) ───────────────────────────

function Progress({ steps }: { steps: StepView[] }) {
  return (
    <section aria-label="Production steps" className={CARD}>
      <ol className="m-0 flex flex-col p-0">
        {steps.map((s, i) => {
          const last = i === steps.length - 1;
          const done = s.state === "done";
          const current = s.state === "current";
          return (
            <li key={s.id} aria-current={current ? "step" : undefined} className="relative flex gap-6 pb-8 last:pb-0">
              {!last && (
                <span
                  aria-hidden
                  className={cn("absolute left-[13px] top-[30px] bottom-1 w-[2px] rounded-full", done ? "bg-bg-brand" : "bg-border")}
                />
              )}
              <span
                aria-hidden
                className={cn(
                  "relative inline-flex size-[28px] shrink-0 items-center justify-center rounded-full text-sm font-semibold leading-sm",
                  done || current ? "bg-bg-brand text-text-on-brand" : "border border-solid border-border-strong bg-bg-surface text-text-secondary",
                )}
              >
                {done ? <Icon icon={Tick02Icon} size={14} /> : s.n}
              </span>
              <div className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-x-8 gap-y-1">
                <div className="flex min-w-0 flex-col gap-1">
                  <span className={cn("text-md font-medium leading-md", s.state === "upcoming" ? "text-text-secondary" : "text-text-primary")}>
                    <span className="sr-only">{`Step ${s.n}, ${done ? "done" : current ? "current" : "upcoming"}: `}</span>
                    {s.title}
                  </span>
                  <span className="text-sm leading-sm text-text-secondary">{s.line}</span>
                </div>
                {s.at !== null && (
                  <time dateTime={new Date(s.at).toISOString()} className="text-sm leading-sm tabular-nums text-text-secondary">
                    {dateTimeText(s.at)}
                  </time>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

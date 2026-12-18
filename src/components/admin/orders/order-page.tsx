"use client";

// One order (Figma Super Admin V2 › Orders | Order details, 1248:24523), in the panel's own parts:
// - the breadcrumb "Orders › Order details" and the product's name as the title (never "[Product
//   Name]"), its order number, project and day under it, and Flag or report order while it is made;
// - an order on hold: why, and the day it closes, in a DS Banner with Resume order; a closed one, the
//   same in words;
// - Order (the Figma's top card): who ordered it (their name opens their User details), the
//   manufacturer, what it makes (Type Included), Budget with the price of one, Quantity, when it
//   arrives and the status, laid out as the Manufacturing page's row cells (caption over value);
// - Product overview: the picture, name and summary, then "Parts in this order" (it opens and closes,
//   as the Figma's chevron), one group per kind as Manufacturing Details names them — PCB Items and
//   3D Module — each part with the kind's tile and how many go in one unit.
// The panel cards are the Freelance kit's Panel (manufacturing shares it).

import * as React from "react";
import Link from "next/link";
import { ArrowDown01Icon, ArrowUp01Icon, DeliveryBox01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { AvatarLabelGroup, Banner, Button, Page, PageHeader, Skeleton, StateCard, buttonVariants, linkVariants } from "@/components/ideeza";
import { Panel } from "@/components/freelance/kit";
import { PartThumb, TypeIcons, mfrFillOf } from "@/components/manufacturing/kit";
import { PostToastProvider } from "@/components/innovations/toast";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { HOLD_DAYS, dayWords, orderOf, ordersOf, partsOf, reasonsWords, typesWords, type AdminOrder, type OrderPart } from "@/lib/admin/orders";
import { usd2 } from "@/lib/manufacturing/money";
import { cn } from "@/lib/utils";
import { useToday } from "../dashboard/period";
import { adminHref } from "../nav";
import { StatusBadge, useOrderActions } from "./order-parts";
import { ORDERS_HREF } from "./orders-page";
import { disputeHref } from "../disputes/dispute-parts";
import { useOrderCases } from "../disputes/use-admin-disputes";
import { useAdminOrders } from "./use-admin-orders";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const CAPTION = "text-sm leading-sm text-text-secondary";
const TRAIL = (last: string) => <Breadcrumb trail={[{ label: "Orders", href: ORDERS_HREF }, { label: last }]} />;

export function AdminOrderPage({ orderId }: { orderId: string }) {
  return (
    <PostToastProvider>
      <Page>
        <OrderView orderId={orderId} />
      </Page>
    </PostToastProvider>
  );
}

function OrderView({ orderId }: { orderId: string }) {
  const today = useToday();
  const { store, setChange } = useAdminOrders();
  const cases = useOrderCases(today);
  const rows = React.useMemo(() => (today && store && cases ? ordersOf(store, today, cases) : []), [today, store, cases]);
  const { act, dialogs } = useOrderActions({ rows, today, changes: store?.changes ?? null, setChange });

  if (!today || !store || !cases) return <Loading />;
  const o = orderOf(rows, orderId);
  if (!o) {
    return (
      <>
        <PageHeader breadcrumb={TRAIL("Order details")} title="Order details" />
        <div className="flex justify-center py-32">
          <StateCard
            tone="empty"
            icon={<Icon icon={DeliveryBox01Icon} size={32} />}
            title="This order isn't here"
            body="The link may be wrong, or the order is no longer on the list."
            action={
              <Link href={ORDERS_HREF} className={buttonVariants({ hierarchy: "secondary", size: "md", className: TAP })}>
                Back to orders
              </Link>
            }
          />
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        breadcrumb={TRAIL("Order details")}
        title={o.product.name}
        description={`${o.id} · ${o.product.project} · Placed ${dayWords(o.placedOn)}`}
        actions={
          o.status === "in_progress" ? (
            <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => act(o, "flag")}>
              Flag or report order
            </Button>
          ) : null
        }
      />
      <div className="flex flex-col gap-10">
        <HoldNote o={o} onResume={() => act(o, "resume")} />
        <OrderPanel o={o} />
        <ProductPanel o={o} />
      </div>
      {dialogs}
    </>
  );
}

function HoldNote({ o, onResume }: { o: AdminOrder; onResume: () => void }) {
  if (!o.hold || (o.status !== "held" && o.status !== "closed")) return null;
  const why = reasonsWords(o.hold.reasons, o.hold.other).join(", ");
  if (o.status === "closed") {
    return (
      <Banner tone="info" title={`Closed on ${dayWords(o.hold.closesOn)}`}>
        It was flagged on {dayWords(o.hold.on)} for: {why}. Nobody resumed it in {HOLD_DAYS} days, so it was closed for good.
      </Banner>
    );
  }
  return (
    <Banner
      tone="error"
      title={`On hold for: ${why}`}
      action={
        <Button type="button" hierarchy="secondary" size="sm" className={cn("mt-4", TAP)} onClick={onResume}>
          Resume order
        </Button>
      }
    >
      Flagged on {dayWords(o.hold.on)}. {o.provider.name} has stopped work on it. It is closed for good on {dayWords(o.hold.closesOn)} unless you resume it.
    </Banner>
  );
}

// ── Order (the Figma's top card) ─────────────────────────────────────────────

function Cell({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <dt className={CAPTION}>{label}</dt>
      <dd className="m-0 flex min-w-0 flex-col gap-1 text-md leading-md text-text-primary">{children}</dd>
    </div>
  );
}

function arrival(o: AdminOrder): [string, string] {
  if (o.status === "completed" || o.status === "disputed") return ["Delivered", dayWords(o.dueOn)];
  if (o.status === "closed") return ["Was due", dayWords(o.dueOn)];
  return ["Arrives by", dayWords(o.dueOn)];
}

function OrderPanel({ o }: { o: AdminOrder }) {
  const [arriveLabel, arriveDay] = arrival(o);
  return (
    <Panel title="Order">
      <dl className="m-0 grid grid-cols-1 gap-x-10 gap-y-8 [@container(min-width:560px)]:grid-cols-2">
        <Cell label="Ordered by">
          <AvatarLabelGroup
            initials={o.user.initials}
            color={o.user.color}
            name={
              <Link
                href={`${adminHref("users/management")}?user=${encodeURIComponent(o.user.id)}`}
                className="rounded-sm font-medium text-text-primary outline-none hover:text-text-brand focus-visible:ring-2 focus-visible:ring-border-focus"
              >
                {o.user.name}
              </Link>
            }
            supporting={o.user.email}
          />
        </Cell>
        <Cell label="Manufacturer">
          <AvatarLabelGroup
            initials={o.provider.initials}
            color={mfrFillOf(o.provider.tone)}
            name={<span className="font-medium">{o.provider.name}</span>}
            supporting={`${o.provider.place} · Sample manufacturer`}
          />
        </Cell>
      </dl>
      <dl className="m-0 grid grid-cols-2 gap-x-10 gap-y-8 border-x-0 border-b-0 border-t border-solid border-border-subtle pt-8 [@container(min-width:560px)]:grid-cols-3 [@container(min-width:960px)]:grid-cols-5">
        <Cell label="Type included">
          <span className="inline-flex flex-wrap items-center gap-x-4 gap-y-1">
            <TypeIcons types={o.types} />
            <span aria-hidden className="text-text-secondary">
              {typesWords(o.types)}
            </span>
          </span>
        </Cell>
        <Cell label="Budget">
          <span className="font-semibold tabular-nums">{usd2(o.budgetCents)}</span>
          <span className={CAPTION}>{usd2(o.unitCents)} each</span>
        </Cell>
        <Cell label="Quantity">
          <span className="tabular-nums">{o.quantity.toLocaleString("en-US")}</span>
        </Cell>
        <Cell label={arriveLabel}>
          <span className="whitespace-nowrap">{arriveDay}</span>
          {o.status === "held" ? (
            <span className={CAPTION}>Later by every day it stays on hold</span>
          ) : (
            o.pausedDays > 0 && o.status === "in_progress" && <span className={CAPTION}>{`${o.pausedDays === 1 ? "1 day" : `${o.pausedDays} days`} later after its hold`}</span>
          )}
        </Cell>
        <Cell label="Status">
          <span className="inline-flex">
            <StatusBadge o={o} />
          </span>
          {o.dispute && (
            <Link href={disputeHref(o.dispute.caseId)} className={cn(linkVariants({ color: "brand", size: "sm" }), "w-fit")}>
              {o.dispute.open ? `Dispute ${o.dispute.caseId}` : `Dispute ${o.dispute.caseId} · resolved`}
            </Link>
          )}
        </Cell>
      </dl>
    </Panel>
  );
}

// ── Product overview ─────────────────────────────────────────────────────────

const GROUP: Record<OrderPart["kind"], string> = { pcb: "PCB Items", "3d": "3D Module" };
const itemsWord = (n: number) => `${n} ${n === 1 ? "item" : "items"}`;

function ProductPanel({ o }: { o: AdminOrder }) {
  const [open, setOpen] = React.useState(true);
  const listId = React.useId();
  const groups = (["pcb", "3d"] as const).map((k) => [k, partsOf(o, k)] as const).filter(([, ps]) => ps.length > 0);
  return (
    <Panel title="Product overview">
      <div className="flex min-w-0 items-start gap-6">
        <PartThumb src={o.product.image} size={64} />
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-md font-semibold leading-md text-text-primary">{o.product.name}</span>
          <span className={CAPTION}>From the project {o.product.project}</span>
          <p className="m-0 text-md leading-md text-text-secondary">{o.product.summary}</p>
        </div>
      </div>
      {groups.length > 0 && (
        <div className="flex flex-col gap-6">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={listId}
            onClick={() => setOpen(!open)}
            className="flex min-h-[32px] w-full cursor-pointer items-center justify-between gap-6 rounded-md text-left text-md font-semibold leading-md text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus [@media(pointer:coarse)]:min-h-[var(--touch-min)]"
          >
            Parts in this order
            <Icon icon={open ? ArrowUp01Icon : ArrowDown01Icon} size={20} className="text-text-secondary" />
          </button>
          {open && (
            <div id={listId} className="flex flex-col gap-8">
              {groups.map(([kind, parts]) => (
                <section key={kind} aria-label={`${GROUP[kind]} (${itemsWord(parts.length)})`} className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
                  <h3 className="m-0 text-md font-semibold leading-md text-text-primary">{`${GROUP[kind]} (${itemsWord(parts.length)})`}</h3>
                  <ul role="list" className="m-0 grid list-none grid-cols-1 gap-4 p-0 [@container(min-width:560px)]:grid-cols-2 [@container(min-width:960px)]:grid-cols-3">
                    {parts.map((p) => (
                      <li key={`${p.kind}:${p.name}`} className="flex min-w-0 items-center gap-5 rounded-lg bg-bg-subtle px-5 py-4">
                        <PartThumb src={null} kind={p.kind} size={40} />
                        <span className="flex min-w-0 flex-col gap-1">
                          <span className="text-md leading-md text-text-primary [overflow-wrap:anywhere]">{p.name}</span>
                          <span className={CAPTION}>{p.qty === 1 ? "1 in each unit" : `${p.qty} in each unit`}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}

// ── Loading ──────────────────────────────────────────────────────────────────

function Loading() {
  return (
    <>
      <PageHeader breadcrumb={TRAIL("Order details")} title={<Skeleton className="h-[28px] w-[240px] rounded-md" />} />
      <div aria-busy="true" aria-label="Loading the order" className="flex flex-col gap-10">
        <Skeleton className="h-[200px] w-full rounded-xl" />
        <Skeleton className="h-[280px] w-full rounded-xl" />
      </div>
    </>
  );
}


"use client";

// Users › Orders (Figma Super Admin V2 › Orders, 1248:21445), every frame in the panel's own parts —
// laid out as User Management and Freelance › Job Posts are: the page header (no main action: the
// admin doesn't place orders), search and the menus (Type · Budget · Status), one table (freelance
// DataTable with the ⋮ menu on each row), 10 a page; while this browser is read, the Figma's loading
// rows (DS Skeleton); no order at all, the DS state card (the Figma's blank screen); nothing matching,
// the Job Posts line.
//
// A row opens the order's page (/admin/users/orders/<id>); its ⋮ menu has View details and Flag or
// report order, as the Figma's menu does (Resume order on an order on hold). The Order column shows
// the product's picture and what the order makes with the creator side's Type Included icons
// (manufacturing kit TypeIcons); the manufacturer is marked as a sample one, as Send to Manufacture
// marks them. Prototype only: lib/admin/orders.ts.

import * as React from "react";
import { orderStatesOf } from "@/lib/admin/dashboard-data";
import { sampleWords } from "@/lib/admin/words";
import { useRouter } from "next/navigation";
import { DeliveryBox01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { AvatarLabelGroup, Badge, Button, Page, PageHeader, SearchInput, SelectMenu, Skeleton, StateCard } from "@/components/ideeza";
import { DataTable, Pager, usePaged, type Column } from "@/components/freelance/kit";
import { PartThumb, TypeIcons, mfrFillOf } from "@/components/manufacturing/kit";
import { PostToastProvider } from "@/components/innovations/toast";
import {
  NO_ORDER_FILTERS,
  ORDER_STATUSES,
  ORDER_TYPES,
  SORT_WORD,
  STATUS_WORD,
  TYPE_WORD,
  filterOrders,
  isFiltered,
  ordersOf,
  type AdminOrder,
  type OrderFilters,
  type OrderSort,
  type OrderStatus,
  type OrderType,
} from "@/lib/admin/orders";
import { usd2 } from "@/lib/manufacturing/money";
import { useToday } from "../dashboard/period";
import { adminHref } from "../nav";
import { OrderMenu, StatusCell, useOrderActions } from "./order-parts";
import { useOrderCases } from "../disputes/use-admin-disputes";
import { useAdminOrders } from "./use-admin-orders";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";

export const ORDERS_HREF = adminHref("users/orders");
export const orderHref = (id: string) => `${ORDERS_HREF}/${encodeURIComponent(id)}`;

export function OrdersPage() {
  return (
    <PostToastProvider>
      <Page>
        <Orders />
      </Page>
    </PostToastProvider>
  );
}

// ── The table ────────────────────────────────────────────────────────────────

function UserCell({ o }: { o: AdminOrder }) {
  return <AvatarLabelGroup initials={o.user.initials} color={o.user.color} name={o.user.name} supporting={o.user.email} className="max-w-[240px] [@container(min-width:720px)_and_(max-width:1119.98px)]:max-w-[176px]" />;
}

function OrderCell({ o }: { o: AdminOrder }) {
  return (
    <span className="flex min-w-0 max-w-[240px] items-center gap-5 [@container(min-width:720px)_and_(max-width:1119.98px)]:max-w-[144px]">
      <PartThumb src={o.product.image} size={40} />
      <span className="flex min-w-0 flex-col gap-1">
        <span className="truncate text-md font-medium leading-md text-text-primary">{o.product.name}</span>
        <TypeIcons types={o.types} />
      </span>
    </span>
  );
}

function ProviderCell({ o }: { o: AdminOrder }) {
  return (
    <AvatarLabelGroup
      initials={o.provider.initials}
      color={mfrFillOf(o.provider.tone)}
      name={o.provider.name}
      supporting="Sample manufacturer"
      className="max-w-[240px] [@container(min-width:720px)_and_(max-width:1119.98px)]:max-w-[176px]"
    />
  );
}

const COLUMNS: readonly Column<AdminOrder>[] = [
  { key: "user", label: "User", cell: (o) => <UserCell o={o} /> },
  { key: "order", label: "Order", cell: (o) => <OrderCell o={o} /> },
  { key: "provider", label: "Service provider", cell: (o) => <ProviderCell o={o} /> },
  { key: "budget", label: "Budget", numeric: true, cell: (o) => <span className="tabular-nums">{usd2(o.budgetCents)}</span> },
  { key: "quantity", label: "Quantity", numeric: true, cell: (o) => <span className="tabular-nums">{o.quantity.toLocaleString("en-US")}</span> },
  { key: "status", label: "Status", cell: (o) => <StatusCell o={o} /> },
];

// ── The page ─────────────────────────────────────────────────────────────────

/** The badge says how many of the platform's orders the samples are. */
const headerOf = (words = "Sample orders") => <PageHeader title="Orders" meta={<Badge tone="neutral">{words}</Badge>} />;

function Orders() {
  const today = useToday();
  const router = useRouter();
  const { store, setChange } = useAdminOrders();
  const [filters, setFilters] = React.useState<OrderFilters>(NO_ORDER_FILTERS);

  const cases = useOrderCases(today);
  const rows = React.useMemo(() => (today && store && cases ? ordersOf(store, today, cases) : []), [today, store, cases]);
  const shown = React.useMemo(() => filterOrders(rows, filters), [rows, filters]);
  const { page, setPage, pageCount, pageRows } = usePaged(shown, `${filters.q}|${filters.type}|${filters.status}|${filters.sort}`);
  const { act, dialogs } = useOrderActions({
    rows,
    today,
    changes: store?.changes ?? null,
    setChange,
    onDetails: (o) => router.push(orderHref(o.id)),
  });

  if (!today || !store || !cases) return <Loading />;
  const sample = sampleWords(rows.length, "orders", orderStatesOf(today).total);

  if (rows.length === 0) {
    return (
      <>
        {headerOf(sample)}
        <div className="flex justify-center py-32">
          <StateCard
            tone="empty"
            icon={<Icon icon={DeliveryBox01Icon} size={32} />}
            title="No orders yet"
            body="Orders show here once a creator sends a product to a manufacturer."
          />
        </div>
      </>
    );
  }

  return (
    <>
      {headerOf(sample)}
      <div className="flex flex-col gap-8">
        <Toolbar filters={filters} onFilters={setFilters} />
        {shown.length > 0 ? (
          <>
            <DataTable<AdminOrder>
              caption="Orders"
              columns={COLUMNS}
              rows={pageRows}
              rowKey={(o) => o.id}
              hrefOf={(o) => orderHref(o.id)}
              rowLabel={(o) => `${o.product.name}, ordered by ${o.user.name}, ${STATUS_WORD[o.status]}, open the order`}
              menuOf={(o) => <OrderMenu o={o} onAction={(a) => act(o, a)} />}
            />
            <Pager page={page} pageCount={pageCount} onChange={setPage} />
          </>
        ) : (
          <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
            <p className="m-0 text-md leading-md text-text-primary">{noMatchWords(filters)}</p>
            {isFiltered(filters) && (
              <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setFilters({ ...NO_ORDER_FILTERS, sort: filters.sort })}>
                Show all orders
              </Button>
            )}
          </div>
        )}
      </div>
      {dialogs}
    </>
  );
}

function noMatchWords(f: OrderFilters): string {
  const q = f.q.trim();
  const parts = [f.type !== "all" ? `that make ${TYPE_WORD[f.type]}` : null, f.status !== "all" ? `with the status ${STATUS_WORD[f.status]}` : null].filter(Boolean);
  if (q) return `No orders match “${q}”${parts.length ? ` ${parts.join(", ")}` : ""}.`;
  return `No orders ${parts.join(", ")}.`;
}

// ── Search and the menus ─────────────────────────────────────────────────────

const TYPE_FILTER = [{ value: "all", label: "All types" }, ...ORDER_TYPES.map((t) => ({ value: t, label: TYPE_WORD[t] }))] as { value: OrderType | "all"; label: string }[];
const SORT_FILTER = (["newest", "budget-up", "budget-down"] as const).map((s) => ({ value: s, label: SORT_WORD[s] })) as { value: OrderSort; label: string }[];
const STATUS_FILTER = [{ value: "all", label: "All statuses" }, ...ORDER_STATUSES.map((s) => ({ value: s, label: STATUS_WORD[s] }))] as {
  value: OrderStatus | "all";
  label: string;
}[];

function Toolbar({ filters, onFilters }: { filters: OrderFilters; onFilters: (f: OrderFilters) => void }) {
  const set = <K extends keyof OrderFilters>(k: K, v: OrderFilters[K]) => onFilters({ ...filters, [k]: v });
  return (
    // Search on the left, the Figma's three menus on the right; narrower, the menus take their own row.
    <div className="flex flex-wrap items-center justify-between gap-6">
      <SearchInput
        value={filters.q}
        onValueChange={(q) => set("q", q)}
        onClear={() => set("q", "")}
        placeholder="Search by user or product"
        aria-label="Search by user, product, manufacturer or order number"
        containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
      />
      <div className="grid w-full grid-cols-2 gap-4 [&>*:nth-child(3)]:col-span-2 [@container(min-width:560px)]:grid-cols-3 [@container(min-width:560px)]:[&>*:nth-child(3)]:col-span-1 [@container(min-width:1080px)]:flex [@container(min-width:1080px)]:w-auto">
        <SelectMenu<OrderType | "all"> value={filters.type} onChange={(v) => set("type", v)} options={TYPE_FILTER} placeholder="Type" ariaLabel="Type" className="[@container(min-width:1080px)]:w-[152px]" />
        <SelectMenu<OrderSort> value={filters.sort} onChange={(v) => set("sort", v)} options={SORT_FILTER} placeholder="Budget" ariaLabel="Sort by budget" className="[@container(min-width:1080px)]:w-[208px]" />
        <SelectMenu<OrderStatus | "all"> value={filters.status} onChange={(v) => set("status", v)} options={STATUS_FILTER} placeholder="Status" ariaLabel="Status" className="[@container(min-width:1080px)]:w-[168px]" />
      </div>
    </div>
  );
}

// ── Loading (the panel's loading rows) ───────────────────────────────────────

function Loading() {
  return (
    <>
      {headerOf()}
      <div aria-busy="true" aria-label="Loading orders" className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-full max-w-[560px] rounded-lg" />
        </div>
        <div className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
          {Array.from({ length: 10 }, (_, i) => (
            <Skeleton key={i} className="h-[20px] w-full rounded-md" />
          ))}
        </div>
      </div>
    </>
  );
}

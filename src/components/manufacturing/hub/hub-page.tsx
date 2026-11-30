"use client";

// The Manufacturing page (plan A02–A11; frames V3D12, SPEC08, RQ01, RQ12, ORD07, ORD12, V3D01):
// - Title "Manufacturing" and the tabs Draft · Quotes · Active Order · Order History, each with its
//   two-digit count (F1: every count is the rows under it); the open tab is the tinted pill with a
//   solid count, the My projects tabs' look. `?tab=` holds the tab, so Back and a link land on it.
// - One row card per project or order: the picture, the name and "Show Files (n)" (the files
//   dialog, X1); "Type Included" (PCB · Code · 3D, only the kinds it holds); "Cost" ⓘ (what the
//   amount is, X2) and the amount; then by tab —
//   · Draft: Select Manufacturer and ⋯ (View Details · Remove from Draft, asked first, then a
//     toast with Undo, X4);
//   · Quotes: View and ⋯ (Delete: its open requests are withdrawn, asked first, X4);
//   · Active Order / Order History: the status chip and the order's ⋯ (builder F's OrderRowMenu).
//   A draft from a bought copy names the copy under its name (A14).
// - An empty tab shows a designed empty state with the way to fill it (X3).
// Below 720 px the row stacks: picture and name with ⋯, the facts side by side, the action full width.

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { DeliveryBox01Icon, FactoryIcon, FileAttachmentIcon, MoreHorizontalIcon, Task01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { ConfirmDialog, IconButton, Menu, PageHeader, StateCard, buttonVariants, linkVariants, type MenuTriggerProps } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { OrderRowMenu } from "@/components/manufacturing/orders/order-menu";
import { changeManufacturing, useManufacturing } from "@/lib/manufacturing/store";
import { draftHref, hubHref, HUB_TABS, orderHref, quotesHref, selectHref, type HubTab } from "@/lib/manufacturing/routes";
import { countText, deleteFromQuotes, hubOf, orderOf, removeDraft, restoreDraft, type HubRow } from "@/lib/manufacturing/rules";
import type { Draft, Order } from "@/lib/manufacturing/types";
import { pcs } from "@/lib/manufacturing/money";
import { cn } from "@/lib/utils";
import { ManufacturingFrame } from "../manufacturing-frame";
import { Money, OrderChip, PartThumb, TypeIcons } from "../kit";
import { OrderStatusCell } from "../orders/order-status-cell";
import { CostInfo } from "./cost-info";
import { ShowFilesDialog, showFilesLabel } from "./show-files-dialog";
import { StartDraftDialog } from "./start-draft-dialog";

export { ShowFilesDialog } from "./show-files-dialog";

const TAB_LABEL: Record<HubTab, string> = { draft: "Draft", quotes: "Quotes", active: "Active Order", history: "Order History" };
const PANEL_ID = "manufacturing-panel";
const tabId = (t: HubTab) => `manufacturing-tab-${t}`;
const isTab = (v: string | null): v is HubTab => !!v && (HUB_TABS as readonly string[]).includes(v);

/** Touch targets on a coarse pointer (rule 8). */
const TAP = "[@media(pointer:coarse)]:min-h-[var(--touch-min)]";

export function ManufacturingPage() {
  return (
    <ManufacturingFrame>
      <React.Suspense fallback={null}>
        <Hub />
      </React.Suspense>
    </ManufacturingFrame>
  );
}

function Hub() {
  const params = useSearchParams();
  const router = useRouter();
  const { data, now } = useManufacturing();
  const { rows, counts } = React.useMemo(() => hubOf(data, now), [data, now]);
  const asked = params.get("tab");
  const tab: HubTab = isTab(asked) ? asked : "draft";
  const go = React.useCallback((t: HubTab) => router.replace(hubHref(t), { scroll: false }), [router]);

  return (
    <>
      <PageHeader title="Manufacturing" />
      <div className="flex flex-col gap-[24px]">
        <HubTabs tab={tab} counts={counts} onChange={go} />
        <div id={PANEL_ID} role="tabpanel" aria-labelledby={tabId(tab)} className="[container-type:inline-size]">
          {rows[tab].length === 0 ? (
            <EmptyTab tab={tab} counts={counts} onTab={go} />
          ) : (
            <ul role="list" aria-label={TAB_LABEL[tab]} className="m-0 flex list-none flex-col gap-[16px] p-0">
              {rows[tab].map((r) => {
                const draft = r.tab === "draft" ? (data.drafts.find((d) => d.id === r.draftId) ?? null) : null;
                return (
                  <li key={`${r.tab}-${r.id}`}>
                    <RowCard
                      row={r}
                      order={r.orderId ? orderOf(data, r.orderId) : null}
                      draft={draft ? { draft, index: data.drafts.indexOf(draft) } : null}
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}

// ─────────────────────────── tabs (A02) ───────────────────────────

/** A real ARIA tablist (as My projects): one Tab stop, ← → Home End move and select, each tab
 *  names its count. Centred as drawn from 720 px; it wraps on a phone. */
function HubTabs({ tab, counts, onChange }: { tab: HubTab; counts: Record<HubTab, number>; onChange: (t: HubTab) => void }) {
  const refs = React.useRef(new Map<HubTab, HTMLButtonElement>());
  const onKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, from: HubTab) => {
    const i = HUB_TABS.indexOf(from);
    const n = HUB_TABS.length;
    const to =
      e.key === "ArrowRight" ? HUB_TABS[(i + 1) % n] : e.key === "ArrowLeft" ? HUB_TABS[(i - 1 + n) % n] : e.key === "Home" ? HUB_TABS[0] : e.key === "End" ? HUB_TABS[n - 1] : null;
    if (!to) return;
    e.preventDefault();
    onChange(to);
    refs.current.get(to)?.focus();
  };
  return (
    <div
      role="tablist"
      aria-label="Manufacturing"
      className="flex flex-wrap items-center gap-[8px] border-b border-solid border-border pb-[16px] [@container(min-width:720px)]:justify-center"
    >
      {HUB_TABS.map((t) => {
        const active = t === tab;
        const n = counts[t];
        return (
          <button
            key={t}
            ref={(el) => {
              if (el) refs.current.set(t, el);
              else refs.current.delete(t);
            }}
            id={tabId(t)}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={PANEL_ID}
            aria-label={`${TAB_LABEL[t]}, ${n} ${n === 1 ? "item" : "items"}`}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(t)}
            onKeyDown={(e) => onKeyDown(e, t)}
            className={cn(
              "inline-flex h-[36px] items-center gap-[8px] rounded-full border border-solid px-[14px] text-md font-semibold outline-none transition-colors duration-normal ease-decelerate focus-visible:ring-2 focus-visible:ring-border-focus focus-visible:ring-offset-2 focus-visible:ring-offset-bg-page motion-reduce:transition-none [@container(max-width:559px)]:h-[44px]",
              active ? "border-transparent bg-bg-brand-subtle text-text-brand" : "border-border bg-bg-surface text-text-secondary hover:border-border-strong hover:text-text-primary",
            )}
          >
            {TAB_LABEL[t]}
            <span
              aria-hidden
              className={cn(
                "inline-flex h-[20px] min-w-[20px] items-center justify-center rounded-full px-[6px] text-sm font-semibold tabular-nums",
                active ? "bg-bg-brand text-text-on-brand" : "bg-bg-brand-subtle text-text-brand",
              )}
            >
              {countText(n)}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ─────────────────────────── a row (A03, A08, A10) ───────────────────────────

const ROW =
  "grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-[16px] gap-y-[16px] rounded-xl border border-solid border-border bg-bg-surface px-[16px] py-[16px] [@container(min-width:720px)]:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_168px_44px] [@container(min-width:720px)]:px-[20px]";

const CAPTION = "text-sm leading-sm text-text-secondary";

type KeptDraft = { draft: Draft; index: number };

function RowCard({ row, order, draft }: { row: HubRow; order: Order | null; draft: KeptDraft | null }) {
  const [filesOpen, setFilesOpen] = React.useState(false);
  const href = row.tab === "draft" ? draftHref(row.draftId) : row.tab === "quotes" ? quotesHref(row.draftId) : orderHref(row.id);
  return (
    <article aria-label={row.name} className={ROW}>
      {/* The project: picture, name (opens the same place View does), the copy it came from, Show Files. */}
      <div className="flex min-w-0 items-center gap-[12px]">
        {/* The picture opens the same place as the name (U37); one tab stop, the name's. */}
        <Link href={href} tabIndex={-1} aria-hidden className="shrink-0 rounded-md">
          <PartThumb src={row.image} size={48} />
        </Link>
        <div className="flex min-w-0 flex-col gap-[2px]">
          <Link
            href={href}
            className="truncate rounded-sm text-md font-semibold leading-md text-text-primary outline-none hover:text-text-brand focus-visible:ring-2 focus-visible:ring-border-focus"
          >
            {row.name}
          </Link>
          {row.copyLabel && <span className={cn(CAPTION, "truncate")}>{row.copyLabel}</span>}
          <button
            type="button"
            onClick={() => setFilesOpen(true)}
            className={cn(linkVariants({ size: "sm" }), "self-start [@media(pointer:coarse)]:min-h-[var(--touch-min)]")}
          >
            {showFilesLabel(row.files)}
          </button>
        </div>
      </div>

      {/* ⋯ sits beside the name on a phone, at the row's end from 720 px. */}
      <div className="col-start-2 row-start-1 flex justify-end [@container(min-width:720px)]:col-start-5">
        <RowMenu row={row} order={order} draft={draft} />
      </div>

      <div className="col-span-2 grid grid-cols-2 gap-[16px] [@container(min-width:720px)]:contents">
        <div className="flex min-w-0 flex-col gap-[4px] [@container(min-width:720px)]:col-start-2 [@container(min-width:720px)]:row-start-1">
          <span className={CAPTION}>Type Included</span>
          <TypeIcons types={row.types} />
        </div>
        <div className="flex min-w-0 flex-col gap-[2px] [@container(min-width:720px)]:col-start-3 [@container(min-width:720px)]:row-start-1">
          <span className={cn(CAPTION, "inline-flex items-center gap-[2px]")}>
            Cost
            <CostInfo note={row.costNote} label={`What the cost of ${row.name} is`} />
          </span>
          <span className="flex flex-wrap items-baseline gap-x-[8px]">
            {row.costCents === null ? (
              <span className="text-lg font-semibold leading-lg text-text-tertiary">—</span>
            ) : (
              <Money cents={row.costCents} className="text-lg font-semibold leading-lg text-text-primary" />
            )}
            {/* U5: the draft's one quantity, beside what it costs. */}
            {draft && <span className="text-md leading-md tabular-nums text-text-secondary">{pcs(draft.draft.quantity)}</span>}
          </span>
        </div>
      </div>

      <div className="col-span-2 flex min-w-0 [@container(min-width:720px)]:col-span-1 [@container(min-width:720px)]:col-start-4 [@container(min-width:720px)]:row-start-1 [@container(min-width:720px)]:justify-end">
        <RowAction row={row} />
      </div>

      <ShowFilesDialog open={filesOpen} onClose={() => setFilesOpen(false)} name={row.name} files={row.files} />
    </article>
  );
}

/** Draft: Select Manufacturer · Quotes: View · orders: the status chip. */
function RowAction({ row }: { row: HubRow }) {
  // U28: the chip, the line under it, and Answer when the order waits for you.
  if (row.status) return row.orderId ? <OrderStatusCell orderId={row.orderId} /> : <OrderChip status={row.status} />;
  const draft = row.tab === "draft";
  return (
    <Link
      href={draft ? selectHref(row.draftId) : quotesHref(row.draftId)}
      aria-label={draft ? `Select Manufacturer for ${row.name}` : `View quotes for ${row.name}`}
      className={buttonVariants({
        hierarchy: "primary",
        size: "sm",
        className: cn("w-full max-md:h-[var(--touch-min)] [@container(min-width:720px)]:w-auto", TAP),
      })}
    >
      {draft ? "Select Manufacturer" : "View"}
    </Link>
  );
}

// ─────────────────────────── ⋯ (A04, A05, A08, A09, A10) ───────────────────────────

function MoreTrigger({ label, ...props }: MenuTriggerProps & { label: string }) {
  return (
    <IconButton
      {...props}
      type="button"
      hierarchy="ghost"
      size="md"
      aria-label={label}
      icon={<Icon icon={MoreHorizontalIcon} size={20} />}
      className="max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
    />
  );
}

function RowMenu({ row, order, draft }: { row: HubRow; order: Order | null; draft: KeptDraft | null }) {
  const router = useRouter();
  const toast = usePostToast();
  const [asking, setAsking] = React.useState(false);

  if (row.tab === "active" || row.tab === "history") return order ? <OrderRowMenu order={order} /> : null;

  const onDraft = row.tab === "draft";

  // A05: remove after asking; Undo puts the draft read here back where it was.
  const remove = () => {
    setAsking(false);
    const r = changeManufacturing((d) => removeDraft(d, row.draftId));
    if (!r.ok) return toast(r.reason);
    toast(
      "Removed from Draft",
      draft
        ? () => {
            const u = changeManufacturing((d) => restoreDraft(d, draft.draft, draft.index));
            if (!u.ok) toast(u.reason);
          }
        : undefined,
    );
  };

  // A09: Delete on a Quotes row withdraws its open requests and removes the project.
  const del = () => {
    setAsking(false);
    const r = changeManufacturing((d) => deleteFromQuotes(d, row.draftId));
    toast(r.ok ? `${row.name} deleted` : r.reason);
  };

  const pending = row.quotes?.pending ?? 0;
  return (
    <>
      <Menu
        label={`${row.name} actions`}
        align="end"
        items={
          onDraft
            ? [
                { id: "view", label: "View Details", onSelect: () => router.push(draftHref(row.draftId)) },
                { id: "remove", label: "Remove from Draft", danger: true, onSelect: () => setAsking(true) },
              ]
            : [{ id: "delete", label: "Delete", danger: true, onSelect: () => setAsking(true) }]
        }
        trigger={(props) => <MoreTrigger {...props} label={`More actions for ${row.name}`} />}
      />
      {onDraft ? (
        <ConfirmDialog open={asking} title="Remove from Draft?" confirmLabel="Remove from Draft" onCancel={() => setAsking(false)} onConfirm={remove}>
          {`${row.name} leaves Draft with its specifications. You can undo this right after.`}
        </ConfirmDialog>
      ) : (
        <ConfirmDialog open={asking} title={`Delete ${row.name}?`} confirmLabel="Delete" onCancel={() => setAsking(false)} onConfirm={del}>
          {pending > 0
            ? `Its quote request is withdrawn from the ${pending === 1 ? "manufacturer" : `${pending} manufacturers`} still quoting, and the project leaves Manufacturing with its quotes. You can't undo this.`
            : "The project leaves Manufacturing with its quote requests and quotes. You can't undo this."}
        </ConfirmDialog>
      )}
    </>
  );
}

// ─────────────────────────── empty tabs (A11, X3) ───────────────────────────

function EmptyTab({ tab, counts, onTab }: { tab: HubTab; counts: Record<HubTab, number>; onTab: (t: HubTab) => void }) {
  const [picking, setPicking] = React.useState(false);
  const link = (label: string, href: string) => (
    <Link href={href} className={buttonVariants({ hierarchy: "primary", size: "md", className: TAP })}>
      {label}
    </Link>
  );
  const toTab = (label: string, t: HubTab) => (
    <button type="button" onClick={() => onTab(t)} className={buttonVariants({ hierarchy: "secondary", size: "md", className: TAP })}>
      {label}
    </button>
  );
  const card = {
    draft: {
      icon: FactoryIcon,
      title: "Nothing to manufacture yet",
      body: "Pick a built project or a Physical copy. It waits here as a draft until you pick manufacturers.",
      // U9: pick here, instead of hunting in My projects.
      action: (
        <button type="button" onClick={() => setPicking(true)} className={buttonVariants({ hierarchy: "primary", size: "md", className: TAP })}>
          Choose what to manufacture
        </button>
      ),
    },
    quotes: {
      icon: Task01Icon,
      title: "No quote requests yet",
      body: "Pick manufacturers for a draft and request quotes. The project waits here for their answers.",
      action: counts.draft > 0 ? toTab("Go to Draft", "draft") : link("Go to My projects", "/projects"),
    },
    active: {
      icon: DeliveryBox01Icon,
      title: "No active orders",
      body: "Accept a quote and pay for it. The order stays here until it's delivered and you confirm it.",
      action: counts.quotes > 0 ? toTab("Go to Quotes", "quotes") : null,
    },
    history: {
      icon: FileAttachmentIcon,
      title: "No finished orders yet",
      body: "Completed, refunded and cancelled orders show here.",
      action: counts.active > 0 ? toTab("Go to Active Order", "active") : null,
    },
  }[tab];
  return (
    <div className="flex justify-center py-[48px]">
      <StateCard tone="empty" icon={<Icon icon={card.icon} size={28} />} title={card.title} body={card.body} action={card.action ?? undefined} />
      {tab === "draft" && picking && <StartDraftDialog open={picking} onClose={() => setPicking(false)} />}
    </div>
  );
}

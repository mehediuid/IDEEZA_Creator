"use client";

// The freelance screens' shared parts, all from the design system, so Job Posts, a job, a
// proposal, the payment page, Orders, an order and Payments read as one feature:
// - StatCards: the counted boxes over a list (A23, C01, D02); the Super Admin's totals use them too.
// - Chips: one tone table for every status (job, proposal, offer, order, step, payment).
// - FreelancerAvatar / PersonCell / Rating / FreelancerCard (B13): one person, one set of facts.
// - AttachmentGrid: files as thumbnails; a picture opens large, any file shows its name and size.
// - FeeBox (E03): the amount, IDEEZA's 10% on top, what you pay, what the freelancer receives.
// - Panel: a titled section box (never a card inside a card).
// - DataTable: the list tables, which turn into stacked rows below a 720 px container (X11).
// - ListToolbar + usePaged/Pager: search, the Status filter, 10 rows a page.
// - SeeMore: a long text cut to n lines with See More / See less.

import * as React from "react";
import Link from "next/link";
import { ArrowRight01Icon, File02Icon, StarIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Avatar, Badge, ModalFrame, SearchInput, SelectMenu, Tag, type BadgeTone, type SelectOption } from "@/components/ideeza";
import { Pagination } from "@/components/projects/pagination";
import { PAGE_SIZE } from "@/lib/freelance/catalog";
import { sizeText } from "@/lib/freelance/files";
import { dateText, feeBoxOf, perHour, usd2 } from "@/lib/freelance/money";
import type { JobState, OrderState } from "@/lib/freelance/rules";
import type { Attachment, Freelancer, OfferStatus, OfferTerms, PaymentStatus, PaymentType, ProposalStatus, StepStatus } from "@/lib/freelance/types";
import { cn } from "@/lib/utils";

// ─────────────────────────── stat cards ───────────────────────────

// On a phone (under 560 px) the boxes fold into one card of rows — label left, figure right — so
// three counts take one short block instead of three full-width cards; wider, they are the boxes.
// A box may carry a quiet note under its label (the Super Admin's "Since launch").
// (Class names are written out whole: Tailwind only builds what it finds in the source.)

export type StatCardItem = { label: string; value: React.ReactNode; note?: string };

export function StatCards({ items }: { items: readonly StatCardItem[] }) {
  return (
    <dl
      className={cn(
        "m-0 grid grid-cols-1 divide-y divide-border overflow-hidden rounded-xl border border-solid border-border bg-bg-surface",
        "[@container(min-width:560px)]:divide-y-0 [@container(min-width:560px)]:gap-8 [@container(min-width:560px)]:overflow-visible [@container(min-width:560px)]:rounded-none [@container(min-width:560px)]:border-0 [@container(min-width:560px)]:bg-transparent",
        items.length === 5
          ? "[@container(min-width:560px)_and_(max-width:1079.98px)]:grid-cols-3 [@container(min-width:1080px)]:grid-cols-5"
          : items.length >= 4
            ? "[@container(min-width:560px)]:grid-cols-2 [@container(min-width:960px)]:grid-cols-4"
            : "[@container(min-width:560px)]:grid-cols-3",
      )}
    >
      {items.map((it) => (
        <div
          key={it.label}
          className={cn(
            "flex min-w-0 items-center justify-between gap-6 border-solid border-border px-8 py-6",
            "[@container(min-width:560px)]:flex-col-reverse [@container(min-width:560px)]:items-start [@container(min-width:560px)]:justify-end [@container(min-width:560px)]:gap-2 [@container(min-width:560px)]:rounded-xl [@container(min-width:560px)]:border [@container(min-width:560px)]:bg-bg-surface [@container(min-width:560px)]:py-8",
          )}
        >
          <dt className="flex flex-col gap-1 text-md leading-md text-text-secondary">
            {it.label}
            {it.note && <span className="text-sm leading-sm text-text-tertiary">{it.note}</span>}
          </dt>
          <dd className="m-0 text-right text-lg font-semibold leading-lg tabular-nums text-text-primary [@container(min-width:560px)]:text-left [@container(min-width:560px)]:text-2xl [@container(min-width:560px)]:leading-2xl">{it.value}</dd>
        </div>
      ))}
    </dl>
  );
}

// ─────────────────────────── chips ───────────────────────────

function Chip({ tone, children }: { tone: BadgeTone; children: React.ReactNode }) {
  return <Badge tone={tone}>{children}</Badge>;
}

const JOB_TONE: Record<JobState, BadgeTone> = {
  draft: "neutral",
  open: "success",
  offerPending: "warning",
  awaitingPayment: "info",
  orderCreated: "brand",
  closed: "neutral",
};
export const JobStateChip = ({ state, label }: { state: JobState; label: string }) => <Chip tone={JOB_TONE[state]}>{label}</Chip>;

const PROPOSAL: Record<ProposalStatus, [BadgeTone, string]> = {
  new: ["info", "New"],
  shortlisted: ["brand", "Shortlisted"],
  declined: ["neutral", "Declined"],
  hired: ["success", "Hired"],
};
export const ProposalChip = ({ status }: { status: ProposalStatus }) => <Chip tone={PROPOSAL[status][0]}>{PROPOSAL[status][1]}</Chip>;

const OFFER: Record<OfferStatus, [BadgeTone, string]> = {
  pending: ["warning", "Awaiting response"],
  accepted: ["success", "Accepted"],
  declined: ["error", "Declined"],
  expired: ["warning", "Expired"],
  withdrawn: ["neutral", "Withdrawn"],
  cancelled: ["neutral", "Cancelled"],
  funded: ["brand", "Order created"],
};
export const OfferChip = ({ status }: { status: OfferStatus }) => <Chip tone={OFFER[status][0]}>{OFFER[status][1]}</Chip>;

const ORDER_TONE: Record<OrderState, BadgeTone> = { progress: "brand", review: "warning", completed: "success", paused: "neutral" };
export const OrderStateChip = ({ state, label }: { state: OrderState; label: string }) => <Chip tone={ORDER_TONE[state]}>{label}</Chip>;

const STEP: Record<StepStatus, [BadgeTone, string]> = {
  awaiting: ["neutral", "Awaiting Funding"],
  escrow: ["info", "In Escrow"],
  review: ["warning", "In Review"],
  revision: ["warning", "Revision requested"],
  released: ["success", "Released"],
};
/** A step's status; In Review carries its days left ("In Review — 14d"). */
export const StepChip = ({ status, daysLeft }: { status: StepStatus; daysLeft?: number }) => (
  <Chip tone={STEP[status][0]}>{status === "review" && daysLeft !== undefined ? `In Review — ${daysLeft}d` : STEP[status][1]}</Chip>
);

const PAYMENT: Record<PaymentStatus, [BadgeTone, string]> = {
  scheduled: ["neutral", "Scheduled"],
  inProgress: ["brand", "In Progress"],
  escrow: ["info", "In Escrow"],
  done: ["success", "Done"],
};
export const PaymentChip = ({ status }: { status: PaymentStatus }) => <Chip tone={PAYMENT[status][0]}>{PAYMENT[status][1]}</Chip>;
export const PAYMENT_TYPE_WORD: Record<PaymentType, string> = { escrow: "Escrow", release: "Release", hourly: "Hourly" };

// ─────────────────────────── people ───────────────────────────

export function FreelancerAvatar({ f, size = "sm", online }: { f: Freelancer; size?: "xs" | "sm" | "md" | "lg"; online?: boolean }) {
  return (
    <span className="relative inline-flex shrink-0">
      <Avatar initials={f.initials} color={f.tone} size={size} />
      {online && (
        <span
          aria-hidden
          className="absolute bottom-0 right-0 size-[10px] rounded-full border-2 border-solid border-bg-surface bg-[var(--color-icon-success)]"
        />
      )}
    </span>
  );
}

/** Avatar and name, for a table cell. */
export function PersonCell({ f }: { f: Freelancer }) {
  return (
    <span className="flex min-w-0 items-center gap-4">
      <FreelancerAvatar f={f} size="xs" />
      <span className="truncate text-md leading-md text-text-primary">{f.name}</span>
    </span>
  );
}

/** "★ 4.9 (42 reviews)". */
export function Rating({ f, compact = false }: { f: Pick<Freelancer, "rating" | "reviews">; compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm leading-sm text-text-secondary">
      <span aria-hidden className="text-[color:var(--color-icon-warning)]">
        <Icon icon={StarIcon} size={14} />
      </span>
      <span className="font-semibold text-text-primary">{f.rating.toFixed(1)}</span>
      {!compact && <span>({f.reviews} reviews)</span>}
      <span className="sr-only">out of 5</span>
    </span>
  );
}

/** B13: who they are, with the same facts everywhere (the proposal page, order details and Browse
 *  Freelancers' details). `rate` adds their own hourly rate (Browse: what an offer would cost). */
export function FreelancerFacts({ f, rate = false }: { f: Freelancer; rate?: boolean }) {
  const facts: [string, string][] = [
    ...(rate ? [["Hourly rate", perHour(f.rate)] as [string, string]] : []),
    ["Total hours", f.totalHours.toLocaleString("en-US")],
    ["Total earnings", `${usd2(f.earned).replace(/\.00$/, "")}+`],
    ["Job success", `${f.jobSuccess}%`],
    ["Location", f.location],
    ["Member since", new Date(f.memberSince).toLocaleDateString("en-GB", { month: "short", year: "numeric" })],
  ];
  return (
    <>
      <div className="flex items-center gap-6">
        <FreelancerAvatar f={f} size="md" online={f.online} />
        <div className="flex min-w-0 flex-col gap-1">
          <span className="truncate text-lg font-semibold leading-lg text-text-primary">{f.name}</span>
          <span className="text-sm leading-sm text-text-secondary">{f.role}</span>
          <Rating f={f} />
        </div>
      </div>
      <dl className="m-0 grid grid-cols-1 gap-4">
        {facts.map(([k, v]) => (
          <div key={k} className="flex items-baseline justify-between gap-6">
            <dt className="text-md leading-md text-text-secondary">{k}</dt>
            <dd className="m-0 text-right text-md leading-md text-text-primary">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-col gap-4">
        <span className="text-sm font-semibold leading-sm text-text-secondary">Skills</span>
        <ul role="list" className="m-0 flex flex-wrap gap-4 p-0">
          {f.skills.map((s) => (
            <li key={s}>
              <Tag>{s}</Tag>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

/** The Freelancer card (S13, S33): the facts in a panel, with an optional action under them.
 *  `profileHref` adds "View profile" (their full profile, plan SvLA8d9dXxoBGBi3gGNPuS, D4). */
export function FreelancerCard({ f, action, profileHref }: { f: Freelancer; action?: React.ReactNode; profileHref?: string }) {
  return (
    <Panel title="Freelancer">
      <FreelancerFacts f={f} />
      {profileHref && (
        <Link
          href={profileHref}
          className="inline-flex items-center gap-2 self-start rounded-sm text-md font-medium leading-md text-text-brand underline-offset-4 outline-none hover:text-text-brand hover:underline focus-visible:ring-2 focus-visible:ring-border-focus"
        >
          View profile
          <Icon icon={ArrowRight01Icon} size={16} />
        </Link>
      )}
      {action}
    </Panel>
  );
}

/** The sample people are prototype fillers (owner rule: mark them): one quiet chip. */
export function SampleFreelancerMark() {
  return <Badge tone="neutral">Sample freelancer</Badge>;
}

// ─────────────────────────── sections ───────────────────────────

/** A titled box. Never nest one inside another. */
export function Panel({
  title,
  actions,
  children,
  className,
  headingLevel = 2,
}: {
  title?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  headingLevel?: 2 | 3;
}) {
  const H = headingLevel === 2 ? "h2" : "h3";
  return (
    <section className={cn("flex min-w-0 flex-col gap-8 rounded-xl border border-solid border-border bg-bg-surface px-8 py-8 [@container(min-width:720px)]:px-12 [@container(min-width:720px)]:py-10", className)}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-6">
          {title && <H className="m-0 text-xl font-semibold leading-xl text-text-primary">{title}</H>}
          {actions && <div className="flex flex-wrap items-center gap-4">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

/** Label / value rows (an overview, a summary). */
export function Facts({ rows, className }: { rows: readonly [React.ReactNode, React.ReactNode][]; className?: string }) {
  return (
    <dl className={cn("m-0 flex flex-col gap-5", className)}>
      {rows.map(([k, v], i) => (
        <div key={i} className="flex items-baseline justify-between gap-8">
          <dt className="text-md leading-md text-text-secondary">{k}</dt>
          <dd className="m-0 text-right text-md font-medium leading-md text-text-primary">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A long text cut to `lines` lines, with See More / See less when it is longer. */
export function SeeMore({ text, lines = 3, className }: { text: string; lines?: 2 | 3; className?: string }) {
  const [open, setOpen] = React.useState(false);
  const [clipped, setClipped] = React.useState(false);
  const ref = React.useRef<HTMLParagraphElement | null>(null);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el || open) return;
    const measure = () => setClipped(el.scrollHeight > el.clientHeight + 1);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [text, open]);
  return (
    <div className={cn("flex flex-col items-start gap-2", className)}>
      <p
        ref={ref}
        className={cn(
          "m-0 max-w-[72ch] whitespace-pre-line text-md leading-md text-text-secondary",
          !open && (lines === 2 ? "line-clamp-2" : "line-clamp-3"),
        )}
      >
        {text}
      </p>
      {(clipped || open) && (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="rounded-sm text-md font-semibold leading-md text-text-link outline-none hover:text-text-link-hover focus-visible:ring-2 focus-visible:ring-border-focus"
        >
          {open ? "See less" : "See More"}
        </button>
      )}
    </div>
  );
}

// ─────────────────────────── files ───────────────────────────

/** Files as thumbnails. A picture opens large; `onRemove` adds a remove button to each. */
export function AttachmentGrid({ files, onRemove, label = "Attachments" }: { files: readonly Attachment[]; onRemove?: (id: string) => void; label?: string }) {
  const [open, setOpen] = React.useState<Attachment | null>(null);
  if (!files.length) return null;
  return (
    <>
      <ul role="list" aria-label={label} className="m-0 flex flex-wrap gap-6 p-0">
        {files.map((f) => (
          <li key={f.id} className="relative">
            {f.url ? (
              <button
                type="button"
                onClick={() => setOpen(f)}
                aria-label={`Open ${f.name}`}
                className="block size-[96px] overflow-hidden rounded-lg border border-solid border-border bg-bg-subtle outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f.url} alt="" className="size-full object-cover" />
              </button>
            ) : (
              <span className="flex size-[96px] flex-col items-center justify-center gap-2 rounded-lg border border-solid border-border bg-bg-subtle px-4 text-center">
                <span aria-hidden className="text-text-secondary">
                  <Icon icon={File02Icon} size={20} />
                </span>
                <span className="line-clamp-2 break-all text-xs leading-xs text-text-primary">{f.name}</span>
                <span className="text-xs leading-xs text-text-tertiary">{sizeText(f.size)}</span>
              </span>
            )}
            {onRemove && (
              <button
                type="button"
                onClick={() => onRemove(f.id)}
                aria-label={`Remove ${f.name}`}
                className="absolute -right-3 -top-3 inline-flex size-[24px] items-center justify-center rounded-full border border-solid border-border bg-bg-surface text-md leading-md text-text-secondary shadow-1 outline-none hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus"
              >
                ×
              </button>
            )}
          </li>
        ))}
      </ul>
      {open?.url && (
        <ModalFrame open title={open.name} onClose={() => setOpen(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={open.url} alt={open.name} className="max-h-[70vh] w-full rounded-lg object-contain" />
        </ModalFrame>
      )}
    </>
  );
}

// ─────────────────────────── money ───────────────────────────

/** E03: the amount, IDEEZA's 10% added on top, what you pay (the total) and what the freelancer
 *  receives (the whole amount; owner 2026-11-26: the fee is added to the budget, not taken from
 *  it); on Send Offer a milestone offer adds what is paid now (the payment page says it once, as
 *  its charge line: `fundedNow={false}`). */
export function FeeBox({ terms, fundedNow = true }: { terms: OfferTerms; fundedNow?: boolean }) {
  const b = feeBoxOf(terms);
  const hourly = b.payType === "hourly";
  const money = (c: number) => (hourly ? perHour(c) : usd2(c));
  const rows: [string, string, boolean][] = [
    [hourly ? "Hourly rate" : "Total offer amount", money(b.amount), false],
    ["Platform fee (10%)", `+${money(b.fee)}`, false],
    [b.payType === "milestone" ? "You pay in total" : "You pay", money(b.total), true],
    ["Freelancer receives", money(b.gets), false],
  ];
  if (fundedNow && b.fundedNow !== null) rows.push(["Paid now (milestone 1 + fee)", usd2(b.fundedNow), false]);
  return (
    <dl className="m-0 flex flex-col gap-4 rounded-lg bg-bg-subtle px-8 py-6">
      {rows.map(([k, v, total]) => (
        <div key={k} className={cn("flex items-baseline justify-between gap-6", total && "border-t border-solid border-border pt-4")}>
          <dt className={cn("text-md leading-md", total ? "font-semibold text-text-primary" : "text-text-secondary")}>{k}</dt>
          <dd className={cn("m-0 text-md leading-md tabular-nums text-text-primary", total && "font-semibold")}>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

// ─────────────────────────── tables ───────────────────────────

export type Column<R> = {
  key: string;
  label: string;
  /** The cell. The first column's cell is the row's link text when `hrefOf` is given. */
  cell: (row: R) => React.ReactNode;
  /** Right-align numbers. */
  numeric?: boolean;
  /** Left out of the stacked rows (the first column is always their title). */
  hideStacked?: boolean;
  className?: string;
};

/** The Super Admin's lists carry more columns than the creator's (admin-shell.tsx turns this on): under a
 *  1120 px container their cells sit closer, and a table still wider than its box keeps its ⋮ in view. */
export const DenseTables = React.createContext(false);

/** Whether a scroll box's content is wider than the box. */
function useOverflowsX(on: boolean) {
  const ref = React.useRef<HTMLDivElement | null>(null);
  const [over, setOver] = React.useState(false);
  React.useEffect(() => {
    const el = ref.current;
    if (!on || !el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setOver(el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1));
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, [on]);
  return [ref, on && over] as const;
}

/**
 * A list table. From a 720 px container it is a table whose rows open `hrefOf(row)` (the first
 * cell holds the link, stretched over the row; a trailing › marks it); below, each row stacks as a
 * box with label / value lines. `rowLabel` names a row for the link's accessible name. `menuOf` gives
 * a row its ⋮ menu (the Contributors table's): the last cell in the table, the box's top right when
 * stacked, above the row's link either way. Rows with a menu drop the trailing ›.
 */
export function DataTable<R>({
  caption,
  columns,
  rows,
  rowKey,
  hrefOf,
  rowLabel,
  menuOf,
  linkScroll = true,
}: {
  caption: string;
  columns: readonly Column<R>[];
  rows: readonly R[];
  rowKey: (row: R) => string;
  hrefOf?: (row: R) => string;
  rowLabel?: (row: R) => string;
  menuOf?: (row: R) => React.ReactNode;
  /** false when a row's link only changes the address's query (it opens a dialog over this page), so
   *  the page keeps its place instead of going back to the top. */
  linkScroll?: boolean;
}) {
  const [first, ...rest] = columns;
  const chevron = hrefOf && !menuOf;
  const dense = React.useContext(DenseTables);
  const [boxRef, over] = useOverflowsX(dense);
  const cellX = dense ? "px-4 [@container(min-width:1120px)]:px-8" : "px-8";
  // Opaque, so the columns pass under it; the hairline says there is more to scroll to.
  const pinned = over && menuOf ? "sticky right-0 z-sticky border-0 border-l border-solid border-border-subtle" : "";
  return (
    <div className="[container-type:inline-size]">
      {/* relative: the head's screen-reader words (sr-only, absolute) stay inside this scroll box when the
          table is wider than it, so the page never scrolls sideways. */}
      <div ref={boxRef} className={cn("relative hidden overflow-x-auto rounded-xl border border-solid border-border [@container(min-width:720px)]:block", dense && "ds-scroll")}>
        <table className="w-full border-collapse text-left text-md leading-md">
          <caption className="sr-only">{caption}</caption>
          <thead className="bg-bg-subtle">
            <tr>
              {columns.map((c) => (
                <th key={c.key} scope="col" className={cn(cellX, "py-6 text-sm font-semibold leading-sm text-text-secondary", c.numeric && "text-right", c.className)}>
                  {c.label}
                </th>
              ))}
              {chevron && <th scope="col" className="w-[40px]"><span className="sr-only">Open</span></th>}
              {menuOf && <th scope="col" className={cn("w-[48px] px-4", pinned, pinned && "bg-bg-subtle")}><span className="sr-only">Actions</span></th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={rowKey(r)} className={cn("relative border-t border-solid border-border-subtle align-middle", hrefOf && "transition-colors duration-fast hover:bg-bg-subtle", over && "group/row bg-bg-page")}>
                <th scope="row" className={cn(cellX, "py-6 font-regular", first.className)}>
                  {hrefOf ? (
                    <Link
                      href={hrefOf(r)}
                      scroll={linkScroll}
                      aria-label={rowLabel?.(r)}
                      className="rounded-sm text-text-primary outline-none after:absolute after:inset-0 after:content-[''] focus-visible:ring-2 focus-visible:ring-border-focus"
                    >
                      {first.cell(r)}
                    </Link>
                  ) : (
                    first.cell(r)
                  )}
                </th>
                {rest.map((c) => (
                  <td key={c.key} className={cn(cellX, "py-6 text-text-primary", c.numeric && "text-right tabular-nums", c.className)}>
                    {c.cell(r)}
                  </td>
                ))}
                {chevron && (
                  <td className="px-4 py-6 text-text-tertiary" aria-hidden>
                    <Icon icon={ArrowRight01Icon} size={16} />
                  </td>
                )}
                {menuOf && (
                  <td className={cn("px-4 py-6 text-right", pinned, pinned && "bg-bg-page", pinned && hrefOf && "transition-colors duration-fast group-hover/row:bg-bg-subtle")}>
                    <span className="relative inline-flex">{menuOf(r)}</span>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul role="list" aria-label={caption} className={cn("m-0 flex flex-col gap-6 p-0 [@container(min-width:720px)]:hidden", dense && "[@container(min-width:600px)]:grid [@container(min-width:600px)]:grid-cols-2")}>
        {rows.map((r) => (
          <li key={rowKey(r)} className="relative flex flex-col gap-4 rounded-xl border border-solid border-border bg-bg-surface px-8 py-6">
            <div className={cn("flex min-w-0 justify-between gap-4", dense ? "items-center" : "items-start")}>
              <div className="min-w-0 flex-1 text-md font-medium leading-md text-text-primary">
                {hrefOf ? (
                  <Link href={hrefOf(r)} scroll={linkScroll} aria-label={rowLabel?.(r)} className={cn("rounded-sm outline-none after:absolute after:inset-0 after:content-[''] focus-visible:ring-2 focus-visible:ring-border-focus", dense && "block min-w-0 [&>*]:max-w-full")}>
                    {first.cell(r)}
                  </Link>
                ) : (
                  first.cell(r)
                )}
              </div>
              {menuOf && <span className={cn("relative inline-flex shrink-0", dense && "-my-4 -mr-4")}>{menuOf(r)}</span>}
            </div>
            <dl className="m-0 flex flex-col gap-3">
              {rest
                .filter((c) => !c.hideStacked)
                .map((c) => (
                  <div key={c.key} className="flex items-center justify-between gap-6">
                    <dt className={cn("text-sm leading-sm text-text-secondary", dense && "shrink-0")}>{c.label}</dt>
                    <dd className={cn("m-0 text-right text-md leading-md text-text-primary", dense && "min-w-0 [overflow-wrap:anywhere] [&>*]:max-w-full")}>{c.cell(r)}</dd>
                  </div>
                ))}
            </dl>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ─────────────────────────── lists ───────────────────────────

/** Search on the left, the Status filter on the right (A24, C03, D04). */
export function ListToolbar<V extends string>({
  query,
  onQuery,
  placeholder,
  status,
  onStatus,
  statuses,
}: {
  query: string;
  onQuery: (q: string) => void;
  placeholder: string;
  status: V;
  onStatus: (v: V) => void;
  statuses: SelectOption<V>[];
}) {
  return (
    // One row at every width: on a phone the search takes what the Status menu leaves.
    <div className="flex items-center justify-between gap-6">
      <SearchInput
        value={query}
        onValueChange={onQuery}
        onClear={() => onQuery("")}
        placeholder={placeholder}
        aria-label={placeholder}
        containerClassName="min-w-0 flex-1 [@container(min-width:560px)]:w-[320px] [@container(min-width:560px)]:flex-none"
      />
      <SelectMenu value={status} onChange={onStatus} options={statuses} placeholder="Status" ariaLabel="Status" className="w-[140px] shrink-0 [@container(min-width:560px)]:w-[200px]" />
    </div>
  );
}

/** 10 rows a page; the page resets when what is listed changes. */
export function usePaged<R>(rows: readonly R[], resetKey: string): { page: number; setPage: (p: number) => void; pageCount: number; pageRows: R[] } {
  const [page, setPage] = React.useState(1);
  const [key, setKey] = React.useState(resetKey);
  if (key !== resetKey) {
    setKey(resetKey);
    setPage(1);
  }
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const p = Math.min(page, pageCount);
  return { page: p, setPage, pageCount, pageRows: rows.slice((p - 1) * PAGE_SIZE, p * PAGE_SIZE) };
}

export function Pager({ page, pageCount, onChange }: { page: number; pageCount: number; onChange: (p: number) => void }) {
  if (pageCount <= 1) return null;
  return (
    <div className="flex justify-end">
      <Pagination page={page} pageCount={pageCount} onChange={onChange} />
    </div>
  );
}

/** A date cell. */
export const DateText = ({ at }: { at: number }) => <time dateTime={new Date(at).toISOString()}>{dateText(at)}</time>;

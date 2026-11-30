"use client";

// The two drawers a quote card's ⋯ View Details opens (plan E11, E12), shared with Messages' View
// Quote and the chat card's Accept:
// - RequestDetailsDrawer, "My Quote Details" (RQ09, F21): the manufacturer, then what you sent —
//   Production Requirement, services, assembly, files, volumes, timeline, targeted price — and
//   Cancel · Withdraw Request while it waits (D19: only before the manufacturer answers).
// - QuoteDetailsDrawer, "Quote Details" (CO24, CO25, F3): the manufacturer with Message with <contact>,
//   the Parts Review Required banner (E13) or the parts approved, What's Included, the Price
//   Breakdown for the volume picked (D8), Your Request, and Reject · Accept & Continue (to
//   checkout for that volume; off with the reason until it can go).
// Both read the record live, so a quote that lands or changes while open shows at once.
// UX study round 1: each volume and the Grand Total say their price per unit, with "Shipping and
// tax are added at checkout." under the Grand Total (U16); Accept & Continue keeps the quote as
// accepted until checkout is paid, so its card leads back there (U43).
// UX study round 2: Request Revise beside Reject in the foot (U40); one money format for every
// volume (U39); "Quoted at our minimum of 25 pcs" (U13); "Your target $x per unit · IDEEZA
// estimate $y" (U16); the Targeted Price you sent reads per unit. VolumePick is shared with the
// quote card (U15).

import * as React from "react";
import { useRouter } from "next/navigation";
import { StarIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Avatar, Banner, Button, Drawer, Radio } from "@/components/ideeza";
import { LinkButton, TAP } from "@/components/freelance/job/parts";
import { QuoteChip, SampleTag } from "@/components/manufacturing/kit";
import { manufacturerOf, placeOf, type Manufacturer } from "@/lib/manufacturing/manufacturers";
import { dateText, pcs, rangeText, usd, usd2 } from "@/lib/manufacturing/money";
import { quoteTotalCents, servicesWords } from "@/lib/manufacturing/price";
import { acceptBlockOf, breakdownOf, includedRowsOf, minimumNoteOf, moneyFor, perUnitText, priceOf, targetLineOf, totalsOf } from "@/lib/manufacturing/quotes-view";
import { checkoutHref, orderHref } from "@/lib/manufacturing/routes";
import { draftOf, quoteOf, quoteStatusOf, requestOf, startCheckout } from "@/lib/manufacturing/rules";
import { changeManufacturing, useManufacturing } from "@/lib/manufacturing/store";
import type { Quote, QuoteRequest } from "@/lib/manufacturing/types";
import { manufacturerMessageHref } from "@/lib/messages/rfq-thread";
import { cn } from "@/lib/utils";

const BOX = "flex min-w-0 flex-col gap-6 rounded-xl border border-solid border-border px-8 py-7";

/** Label : value rows with the values in one column (the drawers' info boxes). */
function Rows({ rows }: { rows: readonly (readonly [React.ReactNode, React.ReactNode, string?])[] }) {
  return (
    <dl className="m-0 grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] items-baseline gap-x-8 gap-y-4">
      {rows.map(([k, v, tone], i) => (
        <React.Fragment key={i}>
          <dt className="text-md leading-md text-text-secondary">{k}</dt>
          <dd className={cn("m-0 min-w-0 text-md leading-md text-text-primary [overflow-wrap:anywhere]", tone)}>{v}</dd>
        </React.Fragment>
      ))}
    </dl>
  );
}

function Stat({ value, label, star = false }: { value: string; label: string; star?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-xl border border-solid border-border px-6 py-5">
      <span className="inline-flex items-center gap-2 text-lg font-semibold leading-lg tabular-nums text-text-primary">
        {value}
        {star && (
          <span aria-hidden className="inline-flex text-[color:var(--color-icon-warning)]">
            <Icon icon={StarIcon} size={16} />
          </span>
        )}
      </span>
      <span className="text-sm leading-sm text-text-secondary">{label}</span>
    </div>
  );
}

/** The manufacturer at the top of both drawers (F21: rating, reviews, orders done — no hours). */
export function MfrHeader({ m, draftId, message = false }: { m: Manufacturer; draftId: string; message?: boolean }) {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-start gap-6">
        <Avatar initials={m.initials} color={m.tone} size="xl" />
        <div className="flex min-w-0 flex-col gap-2">
          <p className="m-0 text-xl font-semibold leading-xl text-text-primary">{m.name}</p>
          <p className="m-0 text-md leading-md text-text-secondary">{m.tagline}</p>
          <span className="flex flex-wrap items-center gap-3 text-sm leading-sm text-text-secondary">
            <SampleTag />
            {placeOf(m)}
          </span>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-4">
        <Stat value={m.rating.toFixed(1)} label={`${m.reviews.toLocaleString("en-US")} Reviews`} star />
        <Stat value={m.ordersDone.toLocaleString("en-US")} label="Orders done" />
        <Stat value={`${m.onTimePct}%`} label="On time" />
      </div>
      {message && (
        <LinkButton href={manufacturerMessageHref(m.id, draftId)} hierarchy="secondary" size="lg" className="w-full">
          Message with {m.contact}
        </LinkButton>
      )}
    </div>
  );
}

function sidesText(r: QuoteRequest): string {
  if (!r.services.assembly) return "No assembly";
  return [r.assemblyProcess, r.sides].filter(Boolean).join(" · ") || "Assembly";
}

// ─────────────────────────── My Quote Details (E11, RQ09) ───────────────────────────

export function RequestDetailsDrawer({
  quoteId,
  covered = false,
  onClose,
  onWithdraw,
}: {
  quoteId: string | null;
  covered?: boolean;
  onClose: () => void;
  onWithdraw: (quoteId: string) => void;
}) {
  const { data, now } = useManufacturing();
  const q = quoteId ? quoteOf(data, quoteId) : null;
  const r = q ? requestOf(data, q.requestId) : null;
  const m = q ? manufacturerOf(q.manufacturerId) : null;
  const open = !!(q && r && m);
  const pending = q ? quoteStatusOf(q, now) === "pending" : false;
  const files = r?.files.length ?? 0;
  return (
    <Drawer
      open={open}
      onClose={onClose}
      covered={covered}
      title="My Quote Details"
      footer={
        q && pending ? (
          <div className="grid w-full grid-cols-2 gap-6">
            <Button type="button" hierarchy="secondary" size="lg" className={TAP} onClick={onClose}>
              Cancel
            </Button>
            <Button type="button" hierarchy="primary" size="lg" className={TAP} onClick={() => onWithdraw(q.id)}>
              Withdraw Request
            </Button>
          </div>
        ) : (
          <Button type="button" hierarchy="secondary" size="lg" className={cn(TAP, "w-full")} onClick={onClose}>
            Close
          </Button>
        )
      }
    >
      {q && r && m && (
        <div className="flex flex-col gap-10">
          <MfrHeader m={m} draftId={r.draftId} />
          <div className="flex flex-wrap items-center gap-4">
            <QuoteChip status={quoteStatusOf(q, now)} />
            <span className="text-md leading-md text-text-secondary">
              {r.id} · sent {dateText(r.sentAt)}
            </span>
          </div>
          <section className="flex flex-col gap-3">
            <h3 className="m-0 text-lg font-semibold leading-lg text-text-primary">Production Requirement</h3>
            <p className="m-0 whitespace-pre-line text-md leading-md text-text-secondary">{r.requirement || "None given."}</p>
          </section>
          <div className={BOX}>
            <Rows
              rows={[
                ["Services", servicesWords(r.services)],
                ["Assembly", sidesText(r)],
                ["Files", `${files} ${files === 1 ? "file" : "files"}`],
                ["Quantity", pcs(r.volumes[0])],
                ...(r.volumes.length > 1 ? ([["Also priced", r.volumes.slice(1).map((v) => pcs(v)).join(" · ")]] as const) : []),
                ["Timeline", rangeText(r.timeline.from, r.timeline.to)],
                ["Targeted Price", r.targetCents !== null ? <span className="font-semibold text-text-brand">{usd2(r.targetCents)} per unit</span> : "—"],
              ]}
            />
          </div>
          {!pending && <p className="m-0 text-md leading-md text-text-secondary">You can withdraw a request only before the manufacturer responds.</p>}
        </div>
      )}
    </Drawer>
  );
}

// ─────────────────────────── Quote Details (E12, E13, CO24, CO25) ───────────────────────────

/** The volume picker (radio cards): a quote's volumes with their total and price per unit. The
 *  volumes are the request's own (Quantity + "Also price another quantity"), so it reads "Quantities you asked for"
 *  (owner 2026-11-30); on the quote card and in Quote Details alike. */
export function VolumePick({ q, volume, onPick, money = usd }: { q: Quote; volume: number; onPick: (v: number) => void; money?: (cents: number) => string }) {
  const labelId = React.useId();
  const name = React.useId();
  if (q.prices.length < 2) return null;
  return (
    <div className="flex flex-col gap-3">
      <span id={labelId} className="text-md font-medium leading-md text-text-primary">
        Quantities you asked for
      </span>
      <div role="radiogroup" aria-labelledby={labelId} className="flex flex-wrap gap-4">
        {q.prices.map((p) => {
          const on = p.volume === volume;
          return (
            <label
              key={p.volume}
              className={cn(
                "flex min-h-[40px] cursor-pointer items-center gap-4 rounded-lg border border-solid px-5 py-3 transition-colors duration-fast has-[:focus-visible]:shadow-focus-brand [@media(pointer:coarse)]:min-h-[var(--touch-min)]",
                on ? "border-border-brand" : "border-border hover:bg-bg-subtle",
              )}
            >
              <input type="radio" name={name} checked={on} onChange={() => onPick(p.volume)} className="sr-only" />
              <Radio checked={on} decorative size="sm" />
              <span className="text-md font-medium leading-md text-text-primary">{pcs(p.volume)}</span>
              <span className="text-md leading-md tabular-nums text-text-secondary">
                {money(quoteTotalCents(p))} · {perUnitText(quoteTotalCents(p), p.volume)}
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
}

export function QuoteDetailsDrawer({
  quoteId,
  volume: wanted,
  covered = false,
  onClose,
  onReject,
  onReviewParts,
  onRevise,
}: {
  quoteId: string | null;
  /** The volume to show first (the order's for an accepted quote). */
  volume?: number;
  covered?: boolean;
  onClose: () => void;
  onReject: (quoteId: string) => void;
  onReviewParts: (quoteId: string, volume: number) => void;
  /** Request Revise (U40): the same dialog as Messages. */
  onRevise: (quoteId: string) => void;
}) {
  const { data, now } = useManufacturing();
  const router = useRouter();
  const q = quoteId ? quoteOf(data, quoteId) : null;
  const r = q ? requestOf(data, q.requestId) : null;
  const m = q ? manufacturerOf(q.manufacturerId) : null;
  const draft = r ? draftOf(data, r.draftId) : null;
  const order = q?.orderId ? data.orders.find((o) => o.id === q.orderId) : undefined;
  const [picked, setPicked] = React.useState<number | null>(null);
  const first = order?.volume ?? wanted;
  const price = q ? priceOf(q, picked ?? first) : null;
  const volume = price?.volume ?? 0;
  const status = q ? quoteStatusOf(q, now) : "pending";
  const block = q ? acceptBlockOf(q, now) : null;
  const reasonId = React.useId();
  const open = !!(q && r && m && price);

  const footer = (() => {
    if (!q) return null;
    if (status === "received") {
      return (
        <div className="flex w-full flex-col gap-3">
          <div className="grid w-full grid-cols-2 gap-6">
            <Button type="button" hierarchy="secondary" size="lg" className={TAP} onClick={() => onReject(q.id)}>
              Reject
            </Button>
            <Button type="button" hierarchy="secondary" size="lg" className={TAP} disabled={!!q.revise} onClick={() => onRevise(q.id)}>
              Request Revise
            </Button>
            <Button
              type="button"
              hierarchy="primary"
              size="lg"
              className={cn(TAP, "col-span-2")}
              disabled={!!block}
              aria-describedby={block ? reasonId : undefined}
              onClick={() => {
                // Kept as accepted at this volume until paid (U43); checkout itself re-checks.
                changeManufacturing((d) => startCheckout(d, q.id, volume, Date.now()));
                router.push(checkoutHref(q.id, volume));
              }}
            >
              Accept &amp; Continue
            </Button>
          </div>
          {block && (
            <p id={reasonId} className="m-0 text-sm leading-sm text-text-secondary">
              {block}
            </p>
          )}
        </div>
      );
    }
    if (status === "accepted" && q.orderId) {
      return (
        <LinkButton href={orderHref(q.orderId)} hierarchy="primary" size="lg" className="w-full">
          Go to Order
        </LinkButton>
      );
    }
    return (
      <Button type="button" hierarchy="secondary" size="lg" className={cn(TAP, "w-full")} onClick={onClose}>
        Close
      </Button>
    );
  })();

  return (
    <Drawer open={open} onClose={onClose} covered={covered} title="Quote Details" footer={footer}>
      {q && r && m && price && (
        <div className="flex flex-col gap-10">
          <MfrHeader m={m} draftId={r.draftId} message />
          <div className="flex flex-col gap-4 border-t border-solid border-border pt-10">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h3 className="m-0 text-lg font-semibold leading-lg text-text-primary">Manufacturer&apos;s Quote</h3>
              <QuoteChip status={status} />
            </div>
            <p className="m-0 text-md leading-md text-text-secondary">
              {q.id}
              {q.revision > 0 ? ` · revised ${q.revision === 1 ? "once" : `${q.revision} times`}` : ""} · lead time {q.leadDays} {q.leadDays === 1 ? "day" : "days"}
              {q.validUntil !== undefined ? ` · ${status === "expired" ? "expired" : "valid until"} ${dateText(q.validUntil)}` : ""}
            </p>
          </div>

          {status === "received" && q.substitutes.length > 0 && !q.partsReviewed && q.partsDeclined && (
            <Banner
              tone="attention"
              title="Suggested parts declined"
              action={
                <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => onReviewParts(q.id, volume)}>
                  Review Parts
                </Button>
              }
            >
              Talk to the manufacturer in Messages: they can update this quote with your own parts.
            </Banner>
          )}
          {status === "received" && q.substitutes.length > 0 && !q.partsReviewed && !q.partsDeclined && (
            <Banner
              tone="attention"
              title="Parts Review Required"
              action={
                <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => onReviewParts(q.id, volume)}>
                  Review Parts
                </Button>
              }
            >
              The manufacturer can&apos;t get some of your parts and suggests others. Accept them, or decline and talk it over in Messages.
            </Banner>
          )}
          {q.substitutes.length > 0 && q.partsReviewed && (
            <Banner
              tone="good"
              action={
                <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => onReviewParts(q.id, volume)}>
                  View Parts
                </Button>
              }
            >
              You accepted {q.substitutes.length} suggested {q.substitutes.length === 1 ? "part" : "parts"}.
            </Banner>
          )}
          {status === "received" && q.revise && <Banner tone="info">You asked for a revised quote. It&apos;s on its way; this quote stays as it is until then.</Banner>}

          <VolumePick q={q} volume={volume} onPick={setPicked} money={moneyFor(totalsOf(q))} />
          {(minimumNoteOf(q, r) || status === "received") && (
            <div className="flex flex-col gap-1">
              {minimumNoteOf(q, r) && <p className="m-0 text-md font-medium leading-md text-text-warning">{minimumNoteOf(q, r)}</p>}
              {status === "received" && <p className="m-0 text-md leading-md tabular-nums text-text-secondary">{targetLineOf(r, volume)}</p>}
            </div>
          )}

          <section aria-label="What's Included" className={BOX}>
            <h4 className="m-0 text-md font-semibold leading-md text-text-primary">What&apos;s Included</h4>
            <Rows
              rows={includedRowsOf(q, r).map((row) => [row.label, row.included ? "Included" : "Not Included", row.included ? "text-text-success" : "text-text-warning"] as const)}
            />
          </section>

          <section aria-label="Price Breakdown" className={BOX}>
            <h4 className="m-0 text-md font-semibold leading-md text-text-primary">Price Breakdown</h4>
            <dl className="m-0 flex flex-col gap-4">
              {breakdownOf(price, moneyFor(totalsOf(q))).map((l) => (
                <div key={l.label} className={cn("flex items-baseline justify-between gap-8", l.total && "border-t border-solid border-border pt-4")}>
                  <dt className={cn("text-md leading-md", l.total ? "font-semibold text-text-primary" : "text-text-secondary")}>{l.label}</dt>
                  <dd className={cn("m-0 text-md leading-md tabular-nums", l.total ? "text-lg font-semibold leading-lg text-text-brand" : "text-text-primary")}>{l.value}</dd>
                </div>
              ))}
            </dl>
            <div className="flex flex-col items-end gap-1 text-right">
              <p className="m-0 text-md leading-md tabular-nums text-text-secondary">
                {pcs(volume)} · {perUnitText(quoteTotalCents(price), volume)}
              </p>
              <p className="m-0 text-sm leading-sm text-text-secondary">Shipping and tax are added at checkout.</p>
            </div>
          </section>

          <section aria-label="Your Request" className={BOX}>
            <h4 className="m-0 text-md font-semibold leading-md text-text-primary">Your Request</h4>
            <Rows
              rows={[
                ["Project Name", draft?.projectName ?? "—"],
                ["Quantity", pcs(volume)],
                ["Need by", dateText(r.timeline.to)],
              ]}
            />
          </section>
        </div>
      )}
    </Drawer>
  );
}

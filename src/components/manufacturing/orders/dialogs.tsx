"use client";

// The order's dialogs, opened from its ⋯ menu (G02, G03) on a Manufacturing row and on the order:
// - Order Cancel Request (H01, AFT06–AFT07): Select Reason, Description; Cancel · Request.
// - Request Refund (H03, AFT09–AFT11, F37, D11): Select Reason, Amount up to what you paid,
//   Description; Cancel · Request.
// - Order Cancel Request also says until when and for how much (UX study U24).
// - Confirm Delivery (G12, X15, D5): asks "Release $x to …?", says a refund or a dispute ends with
//   it (U23), then the order is Completed.
// - Public Review (G13, F34, ORD05): 1–5 stars, Share your experience, Post anonymously; Skip for
//   now · Submit Feedback; once per order, after delivery.
// - Track Shipment (G11, X16): the carrier and its sample tracking number.
// - UX study U25/U26: Request Refund takes photos or files (the Dispute Center's Attachment field)
//   and says what happens when the manufacturer doesn't agree; a late Shipped order asks with
//   "Not delivered" / "Late delivery". U24: Change address (checkout's own address dialog, then the
//   request). U25: the order's Report a Problem = Message the manufacturer · Request a refund ·
//   Report a bug (the app's feedback form). U31: the review is "Leave a review".
// Every change goes through rules.ts; a form's problem shows when its button is pressed (and then
// follows the form as it's fixed), a refusal from the store shows the same way.

import * as React from "react";
import { Copy01Icon, StarIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Checkbox, ConfirmDialog, IconButton, ModalFrame, SelectMenu, Textarea, TextInput } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { CANCEL_REASONS } from "@/lib/manufacturing/catalog";
import { manufacturerOf } from "@/lib/manufacturing/manufacturers";
import { shortDate } from "@/lib/manufacturing/checkout";
import { centsOf, dateText, usd } from "@/lib/manufacturing/money";
import { cancelRuleOf, orderArrivesByOf } from "@/lib/manufacturing/orders-view";
import {
  addressText,
  confirmDelivery,
  deliveredAtOf,
  orderOf,
  orderStatusOf,
  paidCentsOf,
  refundProblem,
  refundReasonsOf,
  requestAddressChange,
  requestCancel,
  requestRefund,
  reviewOrder,
  shipToOf,
  trackingOf,
  type DisputeFile,
} from "@/lib/manufacturing/rules";
import { changeManufacturing, useManufacturing } from "@/lib/manufacturing/store";
import type { Order } from "@/lib/manufacturing/types";
import { AddressDialog } from "../checkout/address-dialogs";
import { FactsList } from "../kit";
import { AttachmentField } from "./attachment-field";

export type OrderDialogProps = { order: Order; open: boolean; onClose: () => void };

const TAP = "[@media(pointer:coarse)]:min-h-[var(--touch-min)]";

/** A field's label over its control, in the input label's ink (as SelectMenu draws its own). */
function FieldLabel({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="w-fit text-md leading-md text-[color:var(--color-input-label)]">
      {children}
    </label>
  );
}

/** Each opening starts from the form's first state (adjusted while rendering, not in an effect). */
function useOnOpen(open: boolean, reset: () => void) {
  const [wasOpen, setWasOpen] = React.useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) reset();
  }
}

/** The order as it is now (a sample manufacturer may have moved it since the row drew). */
function useLiveOrder(order: Order): { live: Order; now: number } {
  const { data, now } = useManufacturing();
  return { live: orderOf(data, order.id) ?? order, now };
}

/** The send: the problem shows once the button is pressed; a refusal from the store too. */
function useSend(problem: string | null, run: () => { ok: true } | { ok: false; reason: string }, onDone: () => void) {
  const [tried, setTried] = React.useState(false);
  const [refused, setRefused] = React.useState<string | null>(null);
  const send = () => {
    setTried(true);
    setRefused(null);
    if (problem) return;
    const r = run();
    if (!r.ok) {
      setRefused(r.reason);
      return;
    }
    onDone();
  };
  const reset = () => {
    setTried(false);
    setRefused(null);
  };
  return { shown: refused ?? (tried ? problem : null), blocked: !!problem, send, reset };
}

/** Two equal buttons as the Figma draws them, with the problem above. */
function Footer({
  cancel,
  label,
  blocked,
  shown,
  errorId,
  onSend,
  onCancel,
  note,
}: {
  cancel: string;
  label: string;
  blocked: boolean;
  shown: string | null;
  errorId: string;
  onSend: () => void;
  onCancel: () => void;
  /** One line under the buttons. */
  note?: string;
}) {
  return (
    <div className="flex w-full flex-col gap-6">
      {shown && (
        <p id={errorId} role="alert" className="m-0 text-md leading-md text-text-error">
          {shown}
        </p>
      )}
      <div className="grid w-full grid-cols-2 gap-6">
        <Button type="button" hierarchy="secondary" size="lg" className={`w-full ${TAP}`} onClick={onCancel}>
          {cancel}
        </Button>
        <Button
          type="button"
          hierarchy="primary"
          size="lg"
          aria-disabled={blocked || undefined}
          aria-describedby={shown ? errorId : undefined}
          className={`w-full aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)] ${TAP}`}
          onClick={onSend}
        >
          {label}
        </Button>
      </div>
      {note && <p className="m-0 text-sm leading-sm text-text-secondary">{note}</p>}
    </div>
  );
}

// ─────────────────────────── Order Cancel Request (H01, H02) ───────────────────────────

export function CancelOrderDialog({ order, open, onClose }: OrderDialogProps) {
  const toast = usePostToast();
  const [reason, setReason] = React.useState<string | null>(null);
  const [text, setText] = React.useState("");
  const m = manufacturerOf(order.manufacturerId);
  const problem = !reason ? "Select a reason." : reason === "Others" && !text.trim() ? "Describe your reason." : null;
  const form = useSend(
    problem,
    () => changeManufacturing((d) => requestCancel(d, order.id, { reason: reason ?? "", text }, Date.now())),
    () => {
      toast(`Cancel requested. If ${m?.name ?? "the manufacturer"} agrees, the ${usd(order.totalCents)} you paid comes back.`);
      onClose();
    },
  );
  useOnOpen(open, () => {
    setReason(null);
    setText("");
    form.reset();
  });
  const textId = React.useId();
  const errorId = React.useId();
  return (
    <ModalFrame
      open={open}
      onClose={onClose}
      size="sm"
      sheet
      title="Order Cancel Request"
      description={cancelRuleOf(order)}
      footer={<Footer cancel="Cancel" label="Request" blocked={form.blocked} shown={form.shown} errorId={errorId} onSend={form.send} onCancel={onClose} />}
    >
      <div className="flex flex-col gap-10">
        <SelectMenu label="Select Reason" value={reason} onChange={setReason} options={CANCEL_REASONS.map((r) => ({ value: r, label: r }))} placeholder="Select Reason" />
        <div className="flex flex-col gap-2">
          <FieldLabel htmlFor={textId}>Description</FieldLabel>
          <Textarea id={textId} rows={5} maxLength={2000} placeholder="Describe your reason" value={text} onValueChange={setText} />
        </div>
      </div>
    </ModalFrame>
  );
}

// ─────────────────────────── Request Refund (H03, H04) ───────────────────────────

export function RefundDialog({ order, open, onClose }: OrderDialogProps) {
  const toast = usePostToast();
  const { live, now } = useLiveOrder(order);
  const [reason, setReason] = React.useState<string | null>(null);
  const [amount, setAmount] = React.useState("");
  const [text, setText] = React.useState("");
  const [files, setFiles] = React.useState<DisputeFile[]>([]);
  const [fileProblem, setFileProblem] = React.useState<string | null>(null);
  const cents = centsOf(amount) ?? 0;
  const max = paidCentsOf(live);
  const m = manufacturerOf(order.manufacturerId);
  const reasons = refundReasonsOf(live, now);
  const problem = !reason ? "Select a reason." : amount.trim() && !centsOf(amount) ? "Enter an amount in dollars, like 120 or 120.50." : refundProblem(live, { reason, cents, text, files }, now);
  const form = useSend(
    problem,
    () => changeManufacturing((d) => requestRefund(d, order.id, { reason: reason ?? "", cents, text, files }, Date.now())),
    () => {
      toast(`Refund of ${usd(cents)} requested. ${m?.name ?? "The manufacturer"} answers soon.`);
      onClose();
    },
  );
  useOnOpen(open, () => {
    setReason(null);
    setAmount("");
    setText("");
    setFiles([]);
    setFileProblem(null);
    form.reset();
  });
  const amountId = React.useId();
  const hintId = React.useId();
  const textId = React.useId();
  const errorId = React.useId();
  return (
    <ModalFrame
      open={open}
      onClose={onClose}
      size="sm"
      sheet
      title="Request Refund"
      footer={
        <Footer
          cancel="Cancel"
          label="Request"
          blocked={form.blocked}
          shown={fileProblem ?? form.shown}
          errorId={errorId}
          onSend={form.send}
          onCancel={onClose}
          note="If they don't agree, IDEEZA decides and holds the money until then."
        />
      }
    >
      <div className="flex flex-col gap-10">
        <SelectMenu label="Select Reason" value={reasons.includes(reason ?? "") ? reason : null} onChange={setReason} options={reasons.map((r) => ({ value: r, label: r }))} placeholder="Select Reason" />
        <div className="flex flex-col gap-2">
          <FieldLabel htmlFor={amountId}>Amount</FieldLabel>
          <TextInput id={amountId} size="lg" inputMode="decimal" prefixText="$" placeholder="0.00" value={amount} onValueChange={setAmount} aria-describedby={hintId} />
          <span id={hintId} className="text-sm leading-sm text-text-secondary">
            {`Up to ${usd(max)}, what you paid.`}
          </span>
        </div>
        <div className="flex flex-col gap-2">
          <FieldLabel htmlFor={textId}>Description</FieldLabel>
          <Textarea id={textId} rows={5} maxLength={2000} placeholder="Describe your reason" value={text} onValueChange={setText} />
        </div>
        <AttachmentField label="Photos or files" files={files} onFiles={setFiles} onProblem={setFileProblem} />
      </div>
    </ModalFrame>
  );
}

// ─────────────────────────── Confirm Delivery (G12, X15) ───────────────────────────

export function ConfirmDeliveryDialog({ order, open, onClose }: OrderDialogProps) {
  const toast = usePostToast();
  const m = manufacturerOf(order.manufacturerId);
  const name = m?.name ?? "the manufacturer";
  const confirm = () => {
    const r = changeManufacturing((d) => confirmDelivery(d, order.id, Date.now()));
    toast(r.ok ? `Delivery confirmed. ${usd(order.totalCents)} released to ${name}.` : r.reason);
    onClose();
  };
  return (
    <ConfirmDialog open={open} tone="primary" title={`Release ${usd(order.totalCents)} to ${name}?`} confirmLabel="Confirm Delivery" onConfirm={confirm} onCancel={onClose}>
      {`Confirm that ${order.projectName} arrived as agreed. IDEEZA pays ${name} what it holds for this order, and the order is Completed and moves to Order History. After this you can't ask for a refund or open a dispute for this order. Check the units first.`}
    </ConfirmDialog>
  );
}

// ─────────────────────────── Public Review (G13, F34) ───────────────────────────

/** 1–5 stars as one radio group (one Tab stop, the arrows move the choice). */
function StarRating({ value, onChange, labelId }: { value: number; onChange: (n: number) => void; labelId: string }) {
  const refs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const move = (e: React.KeyboardEvent, from: number) => {
    const to = e.key === "ArrowRight" || e.key === "ArrowUp" ? Math.min(5, from + 1) : e.key === "ArrowLeft" || e.key === "ArrowDown" ? Math.max(1, from - 1) : e.key === "Home" ? 1 : e.key === "End" ? 5 : null;
    if (to === null) return;
    e.preventDefault();
    onChange(to);
    refs.current[to - 1]?.focus();
  };
  return (
    <div role="radiogroup" aria-labelledby={labelId} className="flex items-center gap-2">
      {[1, 2, 3, 4, 5].map((n) => {
        const on = n <= value;
        return (
          <button
            key={n}
            ref={(el) => {
              refs.current[n - 1] = el;
            }}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} ${n === 1 ? "star" : "stars"}`}
            tabIndex={value === n || (value === 0 && n === 1) ? 0 : -1}
            onClick={() => onChange(n)}
            onKeyDown={(e) => move(e, value || 1)}
            className={`inline-flex size-[36px] items-center justify-center rounded-md outline-none transition-colors duration-fast focus-visible:ring-2 focus-visible:ring-border-focus [@media(pointer:coarse)]:size-[var(--touch-min)] ${
              on ? "text-text-brand" : "text-border-strong hover:text-text-brand"
            }`}
          >
            <Icon icon={StarIcon} size={24} className="[&_path]:fill-current" />
          </button>
        );
      })}
    </div>
  );
}

export function ReviewDialog({ order, open, onClose }: OrderDialogProps) {
  const toast = usePostToast();
  const { live, now } = useLiveOrder(order);
  const [stars, setStars] = React.useState(0);
  const [text, setText] = React.useState("");
  const [anonymous, setAnonymous] = React.useState(false);
  const problem = live.review ? "You've reviewed this order." : deliveredAtOf(live, now) === null ? "You can review an order once it's delivered." : stars < 1 ? "Pick 1 to 5 stars." : null;
  const form = useSend(
    problem,
    () => changeManufacturing((d) => reviewOrder(d, order.id, { stars, text, anonymous }, Date.now())),
    () => {
      toast("Thanks. Your review is posted.");
      onClose();
    },
  );
  useOnOpen(open, () => {
    setStars(0);
    setText("");
    setAnonymous(false);
    form.reset();
  });
  const rateId = React.useId();
  const textId = React.useId();
  const errorId = React.useId();
  return (
    <ModalFrame
      open={open}
      onClose={onClose}
      size="sm"
      sheet
      title="Leave a review"
      description="Your review helps other founders make informed choices"
      footer={<Footer cancel="Skip for now" label="Submit Feedback" blocked={form.blocked} shown={form.shown} errorId={errorId} onSend={form.send} onCancel={onClose} />}
    >
      <div className="flex flex-col gap-10">
        <div className="flex flex-col gap-4">
          <span id={rateId} className="text-md font-medium leading-md text-text-primary">
            Rate Your Experience
          </span>
          <StarRating value={stars} onChange={setStars} labelId={rateId} />
        </div>
        <div className="flex flex-col gap-2">
          <FieldLabel htmlFor={textId}>Share your experience</FieldLabel>
          <Textarea id={textId} rows={4} maxLength={2000} placeholder="What stood out about working with them?" value={text} onValueChange={setText} />
        </div>
        <label className="flex min-h-[32px] w-fit cursor-pointer items-center gap-5 rounded-lg has-[:focus-visible]:shadow-focus-brand [@media(pointer:coarse)]:min-h-[var(--touch-min)]">
          <input type="checkbox" checked={anonymous} onChange={() => setAnonymous(!anonymous)} className="sr-only" />
          <Checkbox checked={anonymous} decorative size="sm" />
          <span className="text-md leading-md text-text-primary">Post anonymously</span>
        </label>
      </div>
    </ModalFrame>
  );
}

// ─────────────────────────── Track Shipment (G11, X16) ───────────────────────────

export function TrackShipmentDialog({ order, open, onClose }: OrderDialogProps) {
  const toast = usePostToast();
  const { live, now } = useLiveOrder(order);
  const tracking = trackingOf(live, now);
  const delivered = deliveredAtOf(live, now);
  const copy = async () => {
    if (!tracking) return;
    try {
      await navigator.clipboard.writeText(tracking.number);
      toast("Tracking number copied");
    } catch {
      toast("Couldn't copy here. Select the number and copy it.");
    }
  };
  const shippedAt = live.stepAt[5];
  const rows: (readonly [React.ReactNode, React.ReactNode])[] = tracking
    ? [
        ["Carrier", tracking.carrier],
        [
          "Tracking number",
          <span key="n" className="inline-flex items-center gap-2">
            <span className="tabular-nums [overflow-wrap:anywhere]">{tracking.number}</span>
            <IconButton type="button" hierarchy="ghost" size="sm" aria-label="Copy tracking number" icon={<Icon icon={Copy01Icon} size={16} />} onClick={() => void copy()} className="[@media(pointer:coarse)]:size-[var(--touch-min)]" />
          </span>,
        ],
        ["Shipping Method", `${live.shipping.name} · ${live.shipping.days}`],
        ["Shipped", dateText(shippedAt)],
        delivered !== null ? ["Delivered", dateText(delivered)] : ["Arrives by", shortDate(orderArrivesByOf(live))],
        ["Address", addressText(shipToOf(live, now))],
      ]
    : [];
  return (
    <ModalFrame open={open} onClose={onClose} size="sm" sheet title="Track Shipment">
      {tracking ? (
        <div className="flex flex-col gap-8">
          <FactsList rows={rows} />
          <span className="w-fit">
            <Badge tone="neutral">Sample tracking number · Prototype only</Badge>
          </span>
        </div>
      ) : (
        <p className="m-0 text-md leading-md text-text-secondary">{`Tracking is available once ${live.projectName} ships${orderStatusOf(live, now) === "cancelled" ? ". This order was cancelled before it shipped." : "."}`}</p>
      )}
    </ModalFrame>
  );
}

// ─────────────────────────── Change address (UX study U24) ───────────────────────────

/** Checkout's own "Add new Address" dialog; once saved, the order asks the manufacturer to ship
 *  there. They agree after a few seconds (a bell notice says so); until then the order says
 *  "Address change requested". */
export function ChangeAddressDialog({ order, open, onClose }: OrderDialogProps) {
  const toast = usePostToast();
  const m = manufacturerOf(order.manufacturerId);
  if (!open) return null;
  return (
    <AddressDialog
      open
      address={null}
      onClose={onClose}
      onSaved={(id) => {
        const r = changeManufacturing((d) => requestAddressChange(d, order.id, id, Date.now()));
        toast(r.ok ? `Address change sent to ${m?.name ?? "the manufacturer"}. They answer soon.` : r.reason);
        onClose();
      }}
    />
  );
}

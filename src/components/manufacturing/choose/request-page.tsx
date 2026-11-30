"use client";

// Request Quote (plan D11–D20; RQ02): breadcrumb "Manufacturing Details › Select Manufacturer ›
// Request Quote" (U31), then
// - What the manufacturer will receive: each included board and 3D part with its spec chips, and
//   the files that go with them (D11);
// - What you need Quoted: the six service cards, ticked to match the spec (D12, servicesOf), with
//   the Assembly options (SMT / Through-hole (THT) / Mixed, Single-side / Double-side) while PCB
//   Assembly is ticked (D13);
// - Send to: the picked manufacturers, ⊗ removes one, Add Another returns to the list with the
//   picks kept (D14);
// - Quantity & Timeline: Quantity (the draft's one quantity, D8: changing it here moves PCB Qty and
//   Qty too; the Figma's "Volume"), Targeted Price (optional), Timeline (D15). Under Quantity a
//   quiet "+ Also price another quantity" (the Figma's Add Volume, owner 2026-11-30: it only asks
//   prices, the order is one quantity picked when accepting): up to two more, each its own row
//   with ✕, and one line saying what it does;
// - Production Requirement (optional, D16);
// and the sticky Your Request rail, which only ever reads the form (F20): Board, Service, Assembly,
// Recipients, Quantity (+ Also priced), Duration; READY TO SEND, live (D18: files attached, the spec complete — a
// link to the part when not — recipients selected); Send quote request, greyed with the reason
// until it can go; the withdraw line (D19). Sending shows "Quote request sent to n manufacturers"
// and opens the draft's Quotes page (D20, X9); the draft moves to the Quotes tab with it.
// UX study round 1: a bought copy's draft adds READY TO SEND's "Within your copy's n units" (U12);
// `?from=<request>` (Re-Request) opens with that request's answers filled in (U41); below a
// 1024 px page a sticky bar keeps "n of 3 ready · Send quote request" in reach (U32).
// UX study round 2: each Send to row repeats its fit when it isn't a full one — "Minimum order 25:
// you asked for 20" (U13), "Likely to decline: …" (U14); Targeted Price is per unit and the rail
// shows it with Requirement: Added / None (U16); the rail says Project, not Board (U39); READY TO
// SEND adds the neutral "Boards come without parts" when assembly isn't asked (U1); after sending,
// focus lands on the Quotes page's heading (U33).

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Add01Icon, Alert02Icon, CancelCircleIcon, CheckmarkCircle02Icon, Delete02Icon, File02Icon, InformationCircleIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Checkbox, IconButton, NumberInput, PageHeader, TextInput, Textarea, WITH_RAIL, buttonVariants, linkVariants } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { useMainScrollPadding } from "@/components/dashboard/main-scroll";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { MfrAvatar, PartThumb, SampleTag } from "@/components/manufacturing/kit";
import { fitOf } from "@/lib/manufacturing/fit";
import { pcs, usd2 } from "@/lib/manufacturing/money";
import { ManufacturingFrame } from "@/components/manufacturing/manufacturing-frame";
import { ChoiceChips } from "@/components/manufacturing/choice-chips";
import { ASSEMBLY_PROCESSES, ASSEMBLY_SIDE_OPTIONS, SERVICES } from "@/lib/manufacturing/catalog";
import { manufacturerOf, type Manufacturer } from "@/lib/manufacturing/manufacturers";
import { centsOf, rangeText } from "@/lib/manufacturing/money";
import { servicesOf } from "@/lib/manufacturing/price";
import {
  assemblyText,
  bareBoardsLineOf,
  copyReadyOf,
  dateInputOf,
  defaultTimeline,
  msOfDateInput,
  prefillOf,
  quotesAfterSendHref,
  recipientsText,
  requirementText,
  servicesText,
  sidesOf,
  specChipsOf,
  ticksOf,
  volumeOf,
  volumesText,
} from "@/lib/manufacturing/request-form";
import { draftHref, selectHref } from "@/lib/manufacturing/routes";
import { QUANTITY_MAX, draftOf, quantityProblem, readyToSendOf, requestOf, requestProblem, sendRequest, setQuantity, type RequestInput } from "@/lib/manufacturing/rules";
import { changeManufacturing, useManufacturing } from "@/lib/manufacturing/store";
import type { Draft, ManufacturingData, QuoteRequest, ServiceId } from "@/lib/manufacturing/types";
import { cn } from "@/lib/utils";
import { FitLine } from "./manufacturer-card";
import { DraftMissing, useTicks } from "./parts";

const TAP = "[@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const LABEL = "text-md font-medium leading-md text-text-primary";
const ERROR = "text-sm leading-sm text-[color:var(--color-input-error-text)]";
const OUTLINE_LINK = cn(buttonVariants({ hierarchy: "outline-brand", size: "sm" }), TAP);

export function RequestQuotePage({ draftId }: { draftId: string }) {
  return (
    <ManufacturingFrame>
      <React.Suspense fallback={null}>
        <RequestBody draftId={draftId} />
      </React.Suspense>
    </ManufacturingFrame>
  );
}

function RequestBody({ draftId }: { draftId: string }) {
  const { hydrated, data, now } = useManufacturing();
  if (!hydrated) return null;
  const draft = draftOf(data, draftId);
  if (!draft) return <DraftMissing />;
  return <RequestForm data={data} draft={draft} now={now} />;
}

/** A grey section bar, its heading and the action at its end (RQ02). */
function SectionBar({ id, title, action }: { id: string; title: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-[8px] rounded-lg bg-bg-subtle px-[12px] py-[8px]">
      <h2 id={id} className="m-0 text-md font-semibold leading-md text-text-primary">
        {title}
      </h2>
      {action}
    </div>
  );
}

/** A pick-one row of radio chips (Assembly options; rule: a one-of choice is a radio, never tabs):
 *  the shared ChoiceChips, as on PCB Details. */
function RadioChips<V extends string>({ label, options, value, onChange }: { label: string; options: readonly V[]; value: V | null; onChange: (v: V) => void }) {
  return <ChoiceChips label={label} value={value ?? ""} options={options.map((o) => ({ value: o }))} onChange={(v) => onChange(v as V)} />;
}

type Form = {
  services: Record<ServiceId, boolean>;
  process: NonNullable<QuoteRequest["assemblyProcess"]>;
  sides: NonNullable<QuoteRequest["sides"]>;
  volume: string;
  extra: { key: number; text: string }[];
  target: string;
  from: string;
  to: string;
  requirement: string;
};

/** Quantities a request may price besides the one it orders (three in all, as the Figma's "3 volumes quoted"). */
const MORE_QUANTITIES = 2;

function RequestForm({ data, draft, now }: { data: ManufacturingData; draft: Draft; now: number }) {
  const router = useRouter();
  const toast = usePostToast();
  const clean = React.useCallback((ids: string[]) => ticksOf(ids, draft), [draft]);
  const [ids, setIds] = useTicks(clean);
  const fromId = useSearchParams().get("from");
  const barRef = useMainScrollPadding("bottom");
  const [form, setForm] = React.useState<Form>(() => {
    // Re-Request (U41): the old request's answers, for this draft only (or the order a Re-order repeats, U29).
    const old = fromId ? requestOf(data, fromId) : null;
    if (old && (old.draftId === draft.id || draft.reorderOf?.requestId === old.id)) {
      const p = prefillOf(old, Date.now());
      return {
        services: p.services,
        process: p.process ?? "SMT",
        sides: p.sides ?? sidesOf(draft.parts, draft.include),
        volume: String(p.volumes[0] ?? draft.quantity),
        extra: p.volumes.slice(1).map((v, i) => ({ key: -(i + 1), text: String(v) })),
        target: p.target,
        from: dateInputOf(p.from),
        to: dateInputOf(p.to),
        requirement: p.requirement,
      };
    }
    const t = defaultTimeline(Date.now());
    return {
      services: servicesOf(draft.parts, draft.include),
      process: "SMT",
      sides: sidesOf(draft.parts, draft.include),
      volume: String(draft.quantity),
      extra: [],
      target: "",
      from: dateInputOf(t.from),
      to: dateInputOf(t.to),
      requirement: "",
    };
  });
  const [sending, setSending] = React.useState(false);
  const nextKey = React.useRef(1);
  const fid = {
    received: React.useId(),
    services: React.useId(),
    sendTo: React.useId(),
    quantity: React.useId(),
    requirement: React.useId(),
    volume: React.useId(),
    volumeError: React.useId(),
    target: React.useId(),
    targetError: React.useId(),
    from: React.useId(),
    to: React.useId(),
    timelineError: React.useId(),
    reason: React.useId(),
  };

  const set = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));
  const included = draft.parts.filter((p) => draft.include[p.kind]);
  const products = new Set(draft.parts.map((p) => p.productName));
  const recipients = ids.map((id) => manufacturerOf(id)).filter((m): m is Manufacturer => !!m);

  // The Volume field is the draft's one quantity (D8): a valid change is saved at once.
  const volume = volumeOf(form.volume);
  const volumeError = volume === null ? "Enter a whole number of 1 or more." : quantityProblem(draft, volume);
  const setVolume = (text: string) => {
    set({ volume: text });
    const n = volumeOf(text);
    if (n !== null && n !== draft.quantity && !quantityProblem(draft, n)) {
      const res = changeManufacturing((d) => setQuantity(d, draft.id, n, Date.now()));
      if (!res.ok) toast(res.reason);
    }
  };
  const extras = form.extra.map((x) => ({ ...x, n: volumeOf(x.text) }));
  // An empty extra row is not asked yet (no error before typing); a typed one must be a whole number.
  const extraError = extras.find((x) => x.text.trim() && x.n === null) ? "Enter each extra quantity as a whole number, or remove it." : null;
  const targetCents = form.target.trim() ? centsOf(form.target) : null;
  const targetError = form.target.trim() && targetCents === null ? "Enter an amount such as 100, or leave it empty." : null;
  const from = msOfDateInput(form.from);
  const to = msOfDateInput(form.to, true);
  const timelineError = from === null || to === null ? "Pick the first and the last day." : null;

  const volumes = [volume ?? 0, ...extras.flatMap((x) => (x.n === null ? [] : [x.n]))];
  const input: RequestInput = {
    draftId: draft.id,
    services: form.services,
    assemblyProcess: form.services.assembly ? form.process : null,
    sides: form.services.assembly ? form.sides : null,
    volumes,
    targetCents,
    timeline: { from: from ?? 0, to: to ?? 0 },
    requirement: form.requirement,
    manufacturerIds: ids,
  };
  // The old request's volume is the draft's one quantity again (D8), when the copy allows it.
  const prefillVolume = React.useRef<number | null>(volume);
  React.useEffect(() => {
    // Once, on opening: later changes go through the Volume field.
    const n = prefillVolume.current;
    prefillVolume.current = null;
    if (n !== null && n !== draft.quantity && !quantityProblem(draft, n)) changeManufacturing((d) => setQuantity(d, draft.id, n, Date.now()));
  }, [draft]);
  const copyLine = copyReadyOf(draft, volumes);
  const ready: { id: string; label: string; ok: boolean; href?: string }[] = [...readyToSendOf(draft, ids), ...(copyLine ? [{ id: "copy", ...copyLine }] : [])];
  const readyCount = ready.filter((l) => l.ok).length;
  // U1: a neutral line, not counted and never blocking.
  const bareBoards = bareBoardsLineOf(draft.parts, draft.include, form.services);
  const reason = volumeError ?? extraError ?? targetError ?? timelineError ?? requestProblem(data, input, now);

  const send = () => {
    if (reason || sending) return;
    setSending(true);
    const res = changeManufacturing((d) => sendRequest(d, input, Date.now()));
    if (!res.ok) {
      setSending(false);
      toast(res.reason);
      return;
    }
    const n = ids.length;
    toast(`Quote request sent to ${n} ${n === 1 ? "manufacturer" : "manufacturers"}`);
    router.push(quotesAfterSendHref(draft.id));
  };

  return (
    <>
      <PageHeader
        breadcrumb={<Breadcrumb trail={[{ label: "Manufacturing Details", href: draftHref(draft.id) }, { label: "Select Manufacturer", href: selectHref(draft.id, ids) }, { label: "Request Quote" }]} />}
        title="Request Quote"
      />
      <div className={WITH_RAIL}>
        <div className="flex min-w-0 flex-col gap-[24px] rounded-xl border border-solid border-border bg-bg-surface px-[16px] py-[16px] [container-type:inline-size] [@container(min-width:720px)]:px-[20px] [@container(min-width:720px)]:py-[20px]">
          {/* D11 */}
          <section aria-labelledby={fid.received} className="flex flex-col gap-[16px] rounded-xl border border-solid border-border px-[16px] py-[16px]">
            <div className="flex flex-wrap items-center justify-between gap-[8px]">
              <h2 id={fid.received} className="m-0 text-lg font-semibold leading-lg text-text-primary">
                What the manufacturer will receive
              </h2>
              <Badge tone="neutral" icon={<Icon icon={File02Icon} size={14} />}>
                {draft.files.length} {draft.files.length === 1 ? "File" : "Files"}
              </Badge>
            </div>
            {included.length ? (
              <ul role="list" className="m-0 flex flex-col gap-[16px] p-0">
                {included.map((p) => (
                  <li key={p.id} className="flex items-start gap-[12px]">
                    <PartThumb src={p.image} kind={p.kind} size={48} />
                    <div className="flex min-w-0 flex-col gap-[6px]">
                      <span className="text-md font-semibold leading-md text-text-primary">
                        {p.name}
                        {products.size > 1 && <span className="font-regular text-text-secondary"> · {p.productName}</span>}
                      </span>
                      <ul role="list" aria-label={`${p.name} specification`} className="m-0 flex flex-wrap gap-[6px] p-0">
                        {specChipsOf(p).map((c) => (
                          <li key={c}>
                            <Badge tone="brand">{c}</Badge>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="m-0 text-md leading-md text-text-secondary">
                Nothing is ticked to manufacture. Tick boards or 3D parts on{" "}
                <Link href={draftHref(draft.id)} className={linkVariants()}>
                  Manufacturing Details
                </Link>
                .
              </p>
            )}
          </section>

          {/* D12, D13 */}
          <section aria-labelledby={fid.services} className="flex flex-col gap-[12px]">
            <SectionBar id={fid.services} title="What you need Quoted" />
            <div className="grid grid-cols-1 gap-[12px] [@container(min-width:560px)]:grid-cols-2">
              {SERVICES.map((s) => {
                const on = form.services[s.id];
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    onClick={() => set({ services: { ...form.services, [s.id]: !on } })}
                    className={cn(
                      "flex items-start gap-[12px] rounded-xl border border-solid bg-bg-surface px-[16px] py-[12px] text-left outline-none transition-colors duration-fast focus-visible:ring-2 focus-visible:ring-border-focus motion-reduce:transition-none",
                      on ? "border-border-brand" : "border-border hover:bg-bg-subtle",
                    )}
                  >
                    <Checkbox checked={on} decorative size="sm" className="mt-[2px] shrink-0" />
                    <span className="flex min-w-0 flex-col gap-[2px]">
                      <span className="text-md font-semibold leading-md text-text-primary">{s.title}</span>
                      <span className="text-sm leading-sm text-text-secondary">{s.subtitle}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            {form.services.assembly && (
              <div className="flex flex-col gap-[12px] rounded-xl bg-bg-subtle px-[16px] py-[12px]">
                <p className="m-0 text-xs font-semibold uppercase leading-xs tracking-caps text-text-secondary">Assembly options</p>
                <RadioChips label="Assembly process" options={ASSEMBLY_PROCESSES} value={form.process} onChange={(process) => set({ process })} />
                <RadioChips label="Assembly sides" options={ASSEMBLY_SIDE_OPTIONS} value={form.sides} onChange={(sides) => set({ sides })} />
              </div>
            )}
          </section>

          {/* D14 */}
          <section aria-labelledby={fid.sendTo} className="flex flex-col gap-[12px]">
            <SectionBar
              id={fid.sendTo}
              title="Send to"
              action={
                <Link href={selectHref(draft.id, ids)} className={OUTLINE_LINK}>
                  Add Another
                </Link>
              }
            />
            {recipients.length ? (
              <ul role="list" className="m-0 grid grid-cols-1 gap-[12px] p-0 [@container(min-width:560px)]:grid-cols-2">
                {recipients.map((m) => (
                  <li key={m.id} className="flex min-w-0 items-center gap-[8px] rounded-xl border border-solid border-border px-[12px] py-[12px]">
                    <div className="flex min-w-0 flex-1 flex-col items-start gap-[8px]">
                      <MfrAvatar m={m} size="md" className="max-w-full" />
                      <SampleTag />
                      <SendToFit m={m} draft={draft} services={form.services} volumes={volumes} />
                    </div>
                    <IconButton
                      hierarchy="ghost"
                      size="md"
                      aria-label={`Remove ${m.name}`}
                      icon={<Icon icon={CancelCircleIcon} />}
                      onClick={() => setIds(ids.filter((x) => x !== m.id))}
                      className="[@media(pointer:coarse)]:size-[var(--touch-min)]"
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="m-0 text-md leading-md text-text-secondary">No manufacturer picked yet. Add Another opens the list.</p>
            )}
          </section>

          {/* D15 */}
          <section aria-labelledby={fid.quantity} className="flex flex-col gap-[12px]">
            <SectionBar id={fid.quantity} title="Quantity & Timeline" />
            <div className="grid grid-cols-1 items-start gap-[16px] [@container(min-width:560px)]:grid-cols-2 [@container(min-width:880px)]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.5fr)]">
              <div className="flex min-w-0 flex-col gap-[6px]">
                <label htmlFor={fid.volume} className={LABEL}>
                  Quantity
                </label>
                <NumberInput
                  id={fid.volume}
                  size="lg"
                  min={1}
                  max={draft.copy ? draft.copy.allowance : QUANTITY_MAX}
                  value={form.volume}
                  onChange={setVolume}
                  stepsWhat="quantity"
                  ariaDescribedBy={volumeError ? fid.volumeError : undefined}
                />
                {volumeError && (
                  <span id={fid.volumeError} className={ERROR}>
                    {volumeError}
                  </span>
                )}
                {form.extra.length > 0 && (
                  <ul role="list" aria-label="Also price for" className="m-0 mt-[6px] flex flex-col gap-[12px] p-0">
                    {form.extra.map((x, i) => (
                      <li key={x.key} className="flex flex-col gap-[6px]">
                        <label htmlFor={`${fid.volume}-${x.key}`} className={LABEL}>
                          Also price for
                        </label>
                        <div className="flex items-center gap-[8px]">
                          <NumberInput
                            id={`${fid.volume}-${x.key}`}
                            size="lg"
                            min={1}
                            max={draft.copy ? draft.copy.allowance : QUANTITY_MAX}
                            value={x.text}
                            placeholder="e.g. 250"
                            onChange={(text) => set({ extra: form.extra.map((y) => (y.key === x.key ? { ...y, text } : y)) })}
                            stepsWhat={`extra quantity ${i + 1}`}
                            className="min-w-0 flex-1"
                          />
                          <IconButton
                            hierarchy="ghost"
                            size="lg"
                            aria-label={`Remove extra quantity ${x.text || i + 1}`}
                            icon={<Icon icon={Delete02Icon} />}
                            onClick={() => set({ extra: form.extra.filter((y) => y.key !== x.key) })}
                            className="[@media(pointer:coarse)]:size-[var(--touch-min)]"
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                {extraError && <span className={ERROR}>{extraError}</span>}
                {form.extra.length < MORE_QUANTITIES && (
                  <button
                    type="button"
                    onClick={() => set({ extra: [...form.extra, { key: nextKey.current++, text: "" }] })}
                    className={cn(linkVariants({ size: "sm" }), "mt-[2px] inline-flex items-center gap-[6px] self-start [@media(pointer:coarse)]:min-h-[var(--touch-min)]")}
                  >
                    <Icon icon={Add01Icon} size={16} />
                    Also price another quantity
                  </button>
                )}
                {form.extra.length > 0 && (
                  <span className="text-sm leading-sm text-text-secondary">Manufacturers price each quantity. You order one of them when you accept.</span>
                )}
              </div>
              <div className="flex min-w-0 flex-col gap-[6px]">
                <label htmlFor={fid.target} className={LABEL}>
                  Targeted Price (per unit) <span className="font-regular text-text-secondary">(optional)</span>
                </label>
                <TextInput
                  id={fid.target}
                  size="lg"
                  inputMode="decimal"
                  prefixText="$"
                  placeholder="e.g. 100"
                  value={form.target}
                  invalid={!!targetError}
                  aria-describedby={targetError ? fid.targetError : undefined}
                  onValueChange={(target) => set({ target })}
                />
                {targetError && (
                  <span id={fid.targetError} className={ERROR}>
                    {targetError}
                  </span>
                )}
              </div>
              <fieldset className="m-0 flex min-w-0 flex-col gap-[6px] border-0 p-0 [@container(min-width:560px)]:col-span-2 [@container(min-width:880px)]:col-span-1">
                <legend className={cn(LABEL, "mb-[6px] p-0")}>Timeline</legend>
                <div className="grid grid-cols-2 gap-[8px]">
                  <TextInput
                    id={fid.from}
                    size="lg"
                    type="date"
                    aria-label="Timeline starts"
                    min={dateInputOf(now)}
                    value={form.from}
                    onValueChange={(v) => set({ from: v })}
                    aria-describedby={timelineError ? fid.timelineError : undefined}
                  />
                  <TextInput
                    id={fid.to}
                    size="lg"
                    type="date"
                    aria-label="Timeline ends"
                    min={form.from || dateInputOf(now)}
                    value={form.to}
                    onValueChange={(v) => set({ to: v })}
                    aria-describedby={timelineError ? fid.timelineError : undefined}
                  />
                </div>
                {timelineError && (
                  <span id={fid.timelineError} className={ERROR}>
                    {timelineError}
                  </span>
                )}
              </fieldset>
            </div>
          </section>

          {/* D16 */}
          <section aria-labelledby={fid.requirement} className="flex flex-col gap-[12px]">
            <SectionBar id={fid.requirement} title="Production Requirement" />
            <label htmlFor={`${fid.requirement}-field`} className={LABEL}>
              Requirement <span className="font-regular text-text-secondary">(optional)</span>
            </label>
            <Textarea id={`${fid.requirement}-field`} rows={5} placeholder="Write your message here..." value={form.requirement} onValueChange={(requirement) => set({ requirement })} />
          </section>
        </div>

        {/* D17–D19 */}
        <aside
          aria-label="Your Request"
          className="flex min-w-0 flex-col gap-[16px] rounded-xl border border-solid border-border bg-bg-surface px-[16px] py-[16px] [@container(min-width:720px)]:px-[20px] [@container(min-width:720px)]:py-[20px] [@container(min-width:1024px)]:sticky [@container(min-width:1024px)]:top-[var(--layout-page-inset)]"
        >
          <h2 className="m-0 text-lg font-semibold leading-lg text-text-primary">Your Request</h2>
          <dl className="m-0 flex flex-col gap-[10px]">
            {(
              [
                ["Project", draft.projectName],
                ["Service", servicesText(form.services)],
                ["Assembly", assemblyText(form.services, form.process, form.sides)],
                ["Recipients", recipientsText(ids.length)],
                ["Quantity", volume !== null ? pcs(volume) : "—"],
                ...(volumes.length > 1 ? ([["Also priced", !extraError ? `${volumesText(volumes.slice(1))} pcs` : "—"]] as const) : []),
                ["Duration", from !== null && to !== null ? rangeText(from, to) : "—"],
                ["Targeted Price", targetCents !== null && !targetError ? `${usd2(targetCents)} per unit` : "—"],
                ["Requirement", requirementText(form.requirement)],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="flex items-baseline justify-between gap-[16px]">
                <dt className="shrink-0 text-md leading-md text-text-secondary">{k}</dt>
                <dd className="m-0 text-right text-md font-medium leading-md text-text-primary">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-col gap-[10px] border-t border-solid border-border pt-[12px]">
            <p className="m-0 text-xs font-semibold uppercase leading-xs tracking-caps text-text-secondary">Ready to send</p>
            <ul role="list" className="m-0 flex flex-col gap-[8px] p-0">
              {ready.map((l) => (
                <li key={l.id} className="flex items-start gap-[8px] text-md leading-md">
                  <span aria-hidden className={cn("mt-[2px] inline-flex shrink-0", l.ok ? "text-[color:var(--color-icon-success)]" : "text-[color:var(--color-icon-warning)]")}>
                    <Icon icon={l.ok ? CheckmarkCircle02Icon : Alert02Icon} size={18} />
                  </span>
                  <span className="sr-only">{l.ok ? "Done: " : "Not yet: "}</span>
                  {l.href ? (
                    <Link href={l.href} className={cn("min-w-0", linkVariants())}>
                      {l.label}
                    </Link>
                  ) : (
                    <span className={cn("min-w-0", l.ok ? "text-text-secondary" : "text-text-primary")}>{l.label}</span>
                  )}
                </li>
              ))}
              {bareBoards && (
                <li className="flex items-start gap-[8px] text-md leading-md">
                  <span aria-hidden className="mt-[2px] inline-flex shrink-0 text-[color:var(--color-icon-secondary)]">
                    <Icon icon={InformationCircleIcon} size={18} />
                  </span>
                  <span className="sr-only">Note: </span>
                  <span className="min-w-0 text-text-secondary">{bareBoards}</span>
                </li>
              )}
            </ul>
          </div>
          <div className="flex flex-col gap-[8px] border-t border-solid border-border pt-[12px]">
            <Button hierarchy="primary" size="lg" className={cn("w-full", TAP)} disabled={!!reason} loading={sending} aria-describedby={reason ? fid.reason : undefined} onClick={send}>
              Send quote request
            </Button>
            {reason && (
              <p id={fid.reason} className="m-0 text-sm leading-sm text-text-secondary">
                {reason}
              </p>
            )}
            <p className="m-0 text-sm leading-sm text-text-secondary">You can withdraw any request before a manufacturer responds.</p>
          </div>
        </aside>
      </div>
      {/* U32: below a 1024 px page the rail sits under the form, so the send stays in reach. */}
      <div
        ref={barRef}
        role="region"
        aria-label="Send your request"
        className="sticky bottom-[16px] z-10 mt-[16px] flex flex-wrap items-center justify-between gap-[12px] rounded-xl border border-solid border-border bg-bg-surface px-[16px] py-[12px] shadow-2 [@container(min-width:1024px)]:hidden"
      >
        <p className="m-0 text-md font-semibold leading-md text-text-primary">
          {readyCount} of {ready.length} ready
        </p>
        <Button hierarchy="primary" size="md" className={TAP} disabled={!!reason} loading={sending} aria-describedby={reason ? fid.reason : undefined} onClick={send}>
          Send quote request
        </Button>
      </div>
    </>
  );
}

/** A Send to row's fit when it isn't a full one (U13, U14): the badge, what fails and "Likely to
 *  decline" — the same line as the manufacturer's card on Select Manufacturer. */
function SendToFit({ m, draft, services, volumes }: { m: Manufacturer; draft: Draft; services: Record<ServiceId, boolean>; volumes: number[] }) {
  const fit = fitOf(m, draft.parts, draft.include, services, volumes.filter((v) => v > 0));
  if (fit.level === "meets") return null;
  return <FitLine fit={fit} />;
}

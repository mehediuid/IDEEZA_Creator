"use client";

// Manufacturing Details (plan B01–B07; frames SPEC09, V3D03): what a draft will have made.
// - Breadcrumb "Manufacturing › Manufacturing Details", the project's name as the title
//   (F41: never "[Project Name]") and Select Manufacturer, the page's next step: off, with the
//   reason, while both groups are left out (rule 5). Under the title: the draft's one quantity
//   (D8), and for a draft from a bought copy the copy with its units left (A14, X20).
// - A group per kind the draft holds: "PCB Items (n items)" and "3D Module (n items)", each with
//   its checkbox (B02: a group left out leaves the request and the cost), its icon and Grand Total
//   = Per Unit × the quantity of its rows (B06, an estimate, D7).
// - A board row: picture, name, its spec in one line (layers · size · finish), Per Unit, the
//   Assembly switch (B07: the PCB form's "PCB Assembly" switch, one setting) and Edit
//   Specification; a 3D row: picture, name, material · finish · size, Per Unit, Edit
//   Specification. With several products each row names its product (X22).
// Below 720 px a row stacks: the part, then Per Unit and Assembly side by side, then the button.

import * as React from "react";
import Link from "next/link";
import { CircuitBoardIcon, CubeIcon, FactoryIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Banner, Button, Checkbox, NumberInput, PageHeader, StateCard, Toggle, buttonVariants, linkVariants } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { finishWord } from "@/lib/manufacturing/catalog";
import { parseQty } from "@/lib/manufacturing/pcb-form";
import { dateText, pcs, usd, usd2 } from "@/lib/manufacturing/money";
import { draftEstimateCents, groupTotalCents, partUnitCents } from "@/lib/manufacturing/price";
import { hubHref, pcbSpecHref, printSpecHref, selectHref } from "@/lib/manufacturing/routes";
import { QUANTITY_MAX, draftOf, quantityProblem, setAssembly, setInclude, setQuantity, updateDraftFromProject } from "@/lib/manufacturing/rules";
import { changeManufacturing, useManufacturing } from "@/lib/manufacturing/store";
import type { Draft, DraftPart, PartKind } from "@/lib/manufacturing/types";
import { cn } from "@/lib/utils";
import { ManufacturingFrame } from "../manufacturing-frame";
import { PartThumb } from "../kit";
import { useUncheckedProducts } from "./build-check";
import { useProjectNow } from "./project-now";

const TAP = "[@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const CAPTION = "text-sm leading-sm text-text-secondary";

const GROUP: Record<PartKind, { title: string; icon: typeof CubeIcon }> = {
  pcb: { title: "PCB Items", icon: CircuitBoardIcon },
  "3d": { title: "3D Module", icon: CubeIcon },
};

/** Why Select Manufacturer can't go yet, or null. */
const NOTHING_TICKED = "Tick PCB Items or 3D Module to choose what gets made.";

const mm = (n: number) => String(Math.round(n * 100) / 100);

/** U7: the finish said in full on Details, so "with lead" is never hidden ("HASL (with lead)"). */
const finishText = (finish: string) => (finish === "HASL(with lead)" ? "HASL (with lead)" : finishWord(finish));

/** B04: "4 Layer · 92 × 64 mm · ENIG" — B05: "PETG · Surface finish · 110 × 80 × 24 mm". */
export function partSummaryOf(p: DraftPart): string {
  if (p.kind === "pcb" && p.pcb) return `${p.pcb.layers} Layer · ${mm(p.pcb.widthMm)} × ${mm(p.pcb.heightMm)} mm · ${finishText(p.pcb.surfaceFinish)}`;
  if (p.kind === "3d" && p.print) {
    const size = p.sizeMm ? ` · ${mm(p.sizeMm.l)} × ${mm(p.sizeMm.w)} × ${mm(p.sizeMm.h)} mm` : "";
    return `${p.print.material} · ${p.print.surfaceFinish ? "Surface finish" : "No surface finish"}${size}`;
  }
  return "";
}

/** U34: "Made from Smart Plant Pot's build of 29 Nov 2026" (the newest build when products differ). */
function madeFromLine(draft: Draft): string | null {
  const at = Math.max(0, ...(draft.madeFrom ?? []).map((m) => m.at));
  return at ? `Made from ${draft.projectName}'s build of ${dateText(at)}` : null;
}

const itemsWord = (n: number) => `${n} ${n === 1 ? "item" : "items"}`;

export function DraftDetailsPage({ draftId }: { draftId: string }) {
  return (
    <ManufacturingFrame>
      <Details draftId={draftId} />
    </ManufacturingFrame>
  );
}

function Details({ draftId }: { draftId: string }) {
  const { data } = useManufacturing();
  const draft = draftOf(data, draftId);
  const toast = usePostToast();
  const reasonId = React.useId();
  const now = useProjectNow(draft);
  const unchecked = useUncheckedProducts(draft);
  useMadeToast(draft);

  if (!draft) {
    return (
      <div className="flex justify-center py-[64px]">
        <StateCard
          tone="empty"
          titleAs="h1"
          icon={<Icon icon={FactoryIcon} size={28} />}
          title="This draft isn't here any more"
          body="It may have been removed from Draft or deleted from Quotes."
          action={
            <Link href={hubHref("draft")} className={buttonVariants({ hierarchy: "primary", size: "md", className: TAP })}>
              Go to Manufacturing
            </Link>
          }
        />
      </div>
    );
  }

  const kinds = (["pcb", "3d"] as const).filter((k) => draft.parts.some((p) => p.kind === k));
  const blocked = kinds.some((k) => draft.include[k]) ? null : NOTHING_TICKED;
  const manyProducts = new Set(draft.parts.map((p) => p.productName)).size > 1;

  const change = (fn: Parameters<typeof changeManufacturing>[0]): boolean => {
    const r = changeManufacturing(fn);
    if (!r.ok) toast(r.reason);
    return r.ok;
  };
  const updateFromProject = () => {
    if (now.state !== "changed") return;
    if (change((d) => updateDraftFromProject(d, draft.id, now.fresh, Date.now()))) toast("Draft updated from the project");
  };

  return (
    <>
      <PageHeader
        breadcrumb={<Breadcrumb trail={[{ label: "Manufacturing", href: hubHref("draft") }, { label: "Manufacturing Details" }]} />}
        title={draft.projectName}
        descriptionClassName="flex flex-wrap items-center gap-x-[16px] gap-y-[4px] text-md leading-md text-text-secondary"
        description={<HeaderFacts draft={draft} />}
        actions={
          blocked ? (
            <Button type="button" hierarchy="primary" size="lg" aria-disabled aria-describedby={reasonId} className={cn("cursor-not-allowed opacity-60", TAP)}>
              Select Manufacturer
            </Button>
          ) : (
            <>
              {/* U8: the one number for the whole project, said as what it is (under the header on a phone). */}
              <EstimateLine draft={draft} className="max-w-[320px] max-md:hidden" />
              <Link href={selectHref(draft.id)} className={buttonVariants({ hierarchy: "primary", size: "lg", className: TAP })}>
                Select Manufacturer
              </Link>
            </>
          )
        }
      />
      {!blocked && <EstimateLine draft={draft} className="-mt-[8px] mb-[12px] md:hidden" />}
      <QuantityRow key={`${draft.id}:${draft.quantity}`} draft={draft} onChange={(q) => change((d) => setQuantity(d, draft.id, q, Date.now()))} />
      {blocked && (
        <p id={reasonId} className="-mt-[8px] mb-[16px] text-sm leading-sm text-text-secondary [@container(min-width:720px)]:text-right">
          {blocked}
        </p>
      )}
      {now.state === "changed" && (
        <Banner
          tone="info"
          className="mb-[16px]"
          action={
            <Button type="button" hierarchy="secondary" size="sm" onClick={updateFromProject} className={cn("mt-[8px]", TAP)}>
              Update from project
            </Button>
          }
        >
          The project has changed since this draft was made
        </Banner>
      )}
      {unchecked.map((u) => (
        <Banner
          key={u.productId}
          tone="info"
          className="mb-[16px]"
          action={
            <Link href={u.href} className={buttonVariants({ hierarchy: "secondary", size: "sm", className: cn("mt-[8px]", TAP) })}>
              Open build check
            </Link>
          }
        >
          {`${u.name}'s build check hasn't run. Run it before ordering so the manufacturer gets a checked design.`}
        </Banner>
      ))}
      {draft.copy && <p className="-mt-[8px] mb-[16px] text-md leading-md text-text-secondary">Files go to the manufacturer with your request. You don&apos;t need to download them.</p>}
      <div className="flex flex-col gap-[24px] [container-type:inline-size]">
        {kinds.map((kind) => (
          <PartGroup
            key={kind}
            draft={draft}
            kind={kind}
            manyProducts={manyProducts}
            onInclude={(on) => change((d) => setInclude(d, draft.id, kind, on, Date.now()))}
            onAssembly={(partId, on) => change((d) => setAssembly(d, draft.id, partId, on, Date.now()))}
          />
        ))}
      </div>
    </>
  );
}

function EstimateLine({ draft, className }: { draft: Draft; className?: string }) {
  return (
    <p className={cn("m-0 text-sm leading-sm text-text-secondary", className)}>
      Estimate <span className="font-semibold tabular-nums text-text-primary">{usd2(draftEstimateCents(draft))}</span> for {draft.quantity.toLocaleString("en-US")} of everything ticked · before shipping · quotes give the real price
    </p>
  );
}

/** The copy the draft was made from (A14) and the build it was made from (U34). The quantity has
 *  its own row under the header (U5). */
function HeaderFacts({ draft }: { draft: Draft }) {
  const made = madeFromLine(draft);
  if (!draft.copy && !made) return null;
  return (
    <>
      {draft.copy && (
        <Link href={draft.copy.href} className={linkVariants()}>
          {draft.copy.label}
        </Link>
      )}
      {made && <span>{made}</span>}
    </>
  );
}

const unitsWord = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "unit" : "units"}`;

/**
 * The draft's one quantity (D8, UX study U5): a DS Number Input, any whole number from 1 (up to the
 * rules' maximum), a copy's capped by its units left with the cap beside it. A valid number is
 * written at once (PCB Qty, Qty and Volume follow it); a wrong one stays in the box with its reason.
 */
function QuantityRow({ draft, onChange }: { draft: Draft; onChange: (qty: number) => boolean }) {
  const [text, setText] = React.useState(String(draft.quantity));
  const id = React.useId();
  const errorId = `${id}-error`;
  const capId = `${id}-cap`;
  const max = draft.copy ? Math.min(QUANTITY_MAX, Math.max(1, draft.copy.allowance)) : QUANTITY_MAX;
  const n = parseQty(text);
  const problem = n === null ? "Enter a whole number of 1 or more." : quantityProblem(draft, n);
  const commit = (v: string) => {
    setText(v);
    const q = parseQty(v);
    if (q !== null && q !== draft.quantity && !quantityProblem(draft, q)) onChange(q);
  };
  return (
    <div className="-mt-[8px] mb-[16px] flex flex-wrap items-center gap-x-[12px] gap-y-[6px]">
      <label htmlFor={id} className="text-md font-semibold leading-md text-text-primary">
        Quantity
      </label>
      <NumberInput
        id={id}
        value={text}
        min={1}
        max={max}
        onChange={commit}
        onBlur={() => {
          if (problem) setText(String(draft.quantity));
        }}
        stepsWhat="quantity"
        ariaDescribedBy={[problem ? errorId : null, draft.copy ? capId : null].filter(Boolean).join(" ") || undefined}
        className={cn("w-[160px]", problem && "border-[var(--color-input-border-error)]")}
      />
      <span className={CAPTION}>{draft.copy ? <span id={capId}>{unitsWord(draft.copy.allowance)} left on your copy</span> : "of each part"}</span>
      {problem && (
        <p id={errorId} role="alert" className="m-0 basis-full text-sm leading-sm text-[color:var(--color-input-error-text)]">
          {problem}
        </p>
      )}
    </div>
  );
}

/** U9: "Draft made from Smart Plant Pot" once, when Send to manufacturing made a new draft
 *  (`?made=1` from send-to-manufacturing.ts; the toast host is the /manufacturing layout's). */
function useMadeToast(draft: Draft | null) {
  const toast = usePostToast();
  const said = React.useRef(false);
  const name = draft?.projectName ?? null;
  React.useEffect(() => {
    if (said.current || !name) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("made") !== "1") return;
    said.current = true;
    url.searchParams.delete("made");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    toast(`Draft made from ${name}`);
  }, [name, toast]);
}

// ─────────────────────────── a group (B02, B06) ───────────────────────────

function PartGroup({
  draft,
  kind,
  manyProducts,
  onInclude,
  onAssembly,
}: {
  draft: Draft;
  kind: PartKind;
  manyProducts: boolean;
  onInclude: (on: boolean) => void;
  onAssembly: (partId: string, on: boolean) => void;
}) {
  const headId = React.useId();
  const parts = draft.parts.filter((p) => p.kind === kind);
  const on = draft.include[kind];
  const g = GROUP[kind];
  const title = `${g.title} (${itemsWord(parts.length)})`;
  return (
    <section aria-labelledby={headId} className="flex min-w-0 flex-col rounded-xl border border-solid border-border bg-bg-surface">
      <div className="flex items-center justify-between gap-[16px] border-x-0 border-b border-t-0 border-solid border-border px-[16px] py-[12px] [@container(min-width:720px)]:px-[20px]">
        <div className="flex min-w-0 items-center gap-[12px]">
          {/* The whole label is the control; the DS box is its picture. */}
          <button
            type="button"
            role="checkbox"
            aria-checked={on}
            aria-labelledby={headId}
            onClick={() => onInclude(!on)}
            className="inline-flex size-[32px] shrink-0 items-center justify-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-border-focus [@media(pointer:coarse)]:size-[var(--touch-min)]"
          >
            <Checkbox checked={on} decorative size="sm" />
          </button>
          <span aria-hidden className="inline-flex text-text-secondary">
            <Icon icon={g.icon} size={20} />
          </span>
          <h2 id={headId} className="m-0 truncate text-md font-semibold leading-md text-text-primary">
            {title}
          </h2>
          {!on && <Badge tone="neutral">Left out</Badge>}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-[2px]">
          <span className={CAPTION}>Grand Total</span>
          <span className={cn("text-lg font-semibold leading-lg tabular-nums", on ? "text-text-primary" : "text-text-tertiary")}>{usd(groupTotalCents(draft, kind))}</span>
          <span className={cn(CAPTION, "text-text-tertiary")}>{on ? `For ${pcs(draft.quantity)} of each part` : "Not in the request"}</span>
        </div>
      </div>
      <ul role="list" className="m-0 flex list-none flex-col p-0">
        {parts.map((p) => (
          <li key={p.id} className="border-x-0 border-b-0 border-t border-solid border-border first:border-t-0">
            <PartRow draft={draft} part={p} manyProducts={manyProducts} onAssembly={(v) => onAssembly(p.id, v)} />
          </li>
        ))}
      </ul>
    </section>
  );
}

// ─────────────────────────── a row (B03–B05, B07) ───────────────────────────

const PART_ROW =
  "grid min-w-0 grid-cols-2 items-center gap-x-[16px] gap-y-[12px] px-[16px] py-[16px] [@container(min-width:720px)]:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_auto] [@container(min-width:720px)]:px-[20px]";

function PartRow({ draft, part, manyProducts, onAssembly }: { draft: Draft; part: DraftPart; manyProducts: boolean; onAssembly: (on: boolean) => void }) {
  const board = part.kind === "pcb";
  const assembly = !!part.pcb?.assembly;
  const href = board ? pcbSpecHref(draft.id, part.id) : printSpecHref(draft.id, part.id);
  return (
    <div className={PART_ROW}>
      <div className="col-span-2 flex min-w-0 items-center gap-[12px] [@container(min-width:720px)]:col-span-1">
        <PartThumb src={part.image} kind={part.kind} size={48} />
        <div className="flex min-w-0 flex-col gap-[2px]">
          <span className="flex min-w-0 flex-wrap items-center gap-x-[8px] gap-y-[2px]">
            <span className="text-md font-semibold leading-md text-text-primary [overflow-wrap:anywhere]">{part.name}</span>
            {manyProducts && <Badge tone="neutral">{part.productName}</Badge>}
          </span>
          <span className={CAPTION}>{partSummaryOf(part)}</span>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-[2px]">
        <span className={CAPTION}>Per Unit</span>
        <span className="text-md font-semibold leading-md tabular-nums text-text-primary">{usd2(partUnitCents(part, draft.quantity))}</span>
      </div>

      {/* A 3D row keeps the column empty, as drawn, so Edit Specification lines up. */}
      <div className="flex min-w-0 flex-col items-start gap-[4px]">
        {board && (
          <>
            <span className={CAPTION} aria-hidden>
              Assembly
            </span>
            <Toggle checked={assembly} onChange={() => onAssembly(!assembly)} aria-label={`Assembly for ${part.name}`} />
            {/* U1: what the switch means, in its own words as it changes. */}
            <span className={CAPTION}>
              {assembly ? "Parts soldered on, ready to use" : "Bare boards: no parts soldered on"}
            </span>
          </>
        )}
      </div>

      <div className="col-span-2 flex [@container(min-width:720px)]:col-span-1 [@container(min-width:720px)]:justify-end">
        <Link
          href={href}
          aria-label={`Edit Specification of ${part.name}`}
          className={buttonVariants({ hierarchy: "tonal", size: "sm", className: cn("w-full max-md:h-[var(--touch-min)] [@container(min-width:720px)]:w-auto", TAP) })}
        >
          Edit Specification
        </Link>
      </div>
    </div>
  );
}

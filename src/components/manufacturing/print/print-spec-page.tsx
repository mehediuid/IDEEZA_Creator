"use client";

// 3D Details (plan C01–C11; V3D04–V3D11): a 3D part's specification, as the Figma draws it —
// breadcrumb "Manufacturing › Manufacturing Details › 3D Details", the part's name and
// Save change; a form card with the 3D Layout Viewer row (its eye opens the part's own model,
// F15), 3D Technology, Material (the list follows the technology, F16), Color, Surface Finish, Qty,
// Product Desc (the two-level menu, F17) and Remark 3D; Charge Details on the right (below the
// form on a phone), whose lines follow every choice and the quantity (F3, D7: an estimate).
//
// Qty is the draft's one quantity (D8): saving it here moves PCB Qty and Volume too. Save change is
// on once something changed (F6) and the form can be saved, else greyed with the reason; it saves
// and returns to Manufacturing Details. Leaving with changes not saved asks first (X5).

import * as React from "react";
import { useRouter } from "next/navigation";
import { ViewIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Banner, Button, ConfirmDialog, IconButton, NumberInput, PageHeader, Textarea, WITH_RAIL } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { ChargeDetails, PartThumb } from "@/components/manufacturing/kit";
import { ManufacturingFrame } from "@/components/manufacturing/manufacturing-frame";
import { Missing, DraftMissing } from "@/components/manufacturing/choose/parts";
import { PRINT_COLORS, TECHNOLOGIES, defaultPrintSpec, materialsOf } from "@/lib/manufacturing/catalog";
import { usd2 } from "@/lib/manufacturing/money";
import { chargeTotalCents, printChargeLines } from "@/lib/manufacturing/price";
import { volumeOf } from "@/lib/manufacturing/request-form";
import { draftHref, hubHref } from "@/lib/manufacturing/routes";
import { draftOf, markReviewed, printSpecProblem, quantityProblem, QUANTITY_MAX, savePrintSpec } from "@/lib/manufacturing/rules";
import { changeManufacturing, useManufacturing } from "@/lib/manufacturing/store";
import type { Draft, DraftPart, PrintSpec } from "@/lib/manufacturing/types";
import { PHONE_BAR, SAME_QTY } from "../pcb/fields";
import { FieldRow, RadioCards } from "./radio-cards";
import { ProductDescField } from "./product-desc-field";
import { useLeaveGuard } from "./use-leave-guard";
import { ViewerDialog } from "./viewer-dialog";

export function PrintSpecPage({ draftId, partId }: { draftId: string; partId: string }) {
  return (
    <ManufacturingFrame>
      <PrintSpecBody draftId={draftId} partId={partId} />
    </ManufacturingFrame>
  );
}

function PrintSpecBody({ draftId, partId }: { draftId: string; partId: string }) {
  const { hydrated, data } = useManufacturing();
  if (!hydrated) return null;
  const draft = draftOf(data, draftId);
  if (!draft) return <DraftMissing />;
  const part = draft.parts.find((p) => p.id === partId && p.kind === "3d");
  if (!part)
    return <Missing title="We couldn't find this 3D part" body="It isn't in this draft any more, or the link is wrong." backHref={draftHref(draft.id)} backLabel="Back to Manufacturing Details" />;
  return <PrintForm key={part.id} draft={draft} part={part} />;
}

const same = (a: PrintSpec, b: PrintSpec) => JSON.stringify(a) === JSON.stringify(b);

function PrintForm({ draft, part }: { draft: Draft; part: DraftPart }) {
  const router = useRouter();
  const toast = usePostToast();
  const saved = part.print ?? defaultPrintSpec();
  const [spec, setSpec] = React.useState<PrintSpec>(saved);
  const [qtyText, setQtyText] = React.useState(String(draft.quantity));
  const [viewing, setViewing] = React.useState(false);
  const qtyId = React.useId();
  const qtyErrorId = React.useId();
  const descLabelId = React.useId();
  const remarkId = React.useId();
  const reasonId = React.useId();

  const qty = volumeOf(qtyText);
  const qtyError = qty === null ? "Enter a whole number of 1 or more." : quantityProblem(draft, qty);
  const specError = printSpecProblem(spec);
  const dirty = !same(spec, saved) || qty !== draft.quantity;
  const reason = !dirty ? "Change something to save it." : (qtyError ?? specError);
  const lines = printChargeLines(spec, part.sizeMm, qty !== null && !qtyError ? qty : draft.quantity);
  const guard = useLeaveGuard(dirty);

  const set = (patch: Partial<PrintSpec>) => setSpec((s) => ({ ...s, ...patch }));
  const setTechnology = (technology: string) =>
    setSpec((s) => {
      const list = materialsOf(technology);
      return { ...s, technology, material: list.includes(s.material) ? s.material : (list[0] ?? "") };
    });

  const save = () => {
    if (reason || qty === null) return;
    const res = changeManufacturing((d) => savePrintSpec(d, draft.id, part.id, spec, qty, Date.now()));
    if (!res.ok) {
      toast(res.reason);
      return;
    }
    // U10: looked at, so PCB Details' Next skips this part.
    changeManufacturing((d) => markReviewed(d, draft.id, part.id, Date.now()));
    toast(`${part.name} saved`);
    router.push(draftHref(draft.id));
  };

  return (
    <>
      <PageHeader
        breadcrumb={
          <Breadcrumb trail={[{ label: "Manufacturing", href: hubHref() }, { label: "Manufacturing Details", href: draftHref(draft.id) }, { label: "3D Details" }]} />
        }
        title={part.name}
        actions={
          <>
            <Button hierarchy="primary" size="md" disabled={!!reason} aria-describedby={reason ? reasonId : undefined} onClick={save} className="[@media(pointer:coarse)]:min-h-[var(--touch-min)]">
              Save change
            </Button>
            {reason && (
              <span id={reasonId} className="sr-only">
                {reason}
              </span>
            )}
          </>
        }
      />
      <div className={WITH_RAIL}>
        <section aria-label="3D specification" className="flex min-w-0 flex-col gap-[24px] rounded-xl border border-solid border-border bg-bg-surface px-[16px] py-[16px] [@container(min-width:720px)]:px-[24px] [@container(min-width:720px)]:py-[20px]">
          <Banner tone="info">Every field already has a standard setting that works for most enclosures. Change only what you need.</Banner>
          <div className="flex items-center gap-[16px] rounded-xl border border-solid border-border px-[12px] py-[12px]">
            <PartThumb src={part.image} kind="3d" size={64} />
            <span className="min-w-0 flex-1 text-md font-medium leading-md text-text-primary">3D Layout Viewer</span>
            <IconButton hierarchy="ghost" size="lg" aria-label={`Open ${part.name} in the 3D viewer`} icon={<Icon icon={ViewIcon} />} onClick={() => setViewing(true)} className="[@media(pointer:coarse)]:size-[var(--touch-min)]" />
          </div>
          <RadioCards label="3D Technology" choices={TECHNOLOGIES} value={spec.technology} onChange={setTechnology} helper="Not sure? Keep the default — it suits most enclosures." />
          <RadioCards label="Material" choices={materialsOf(spec.technology).map((value) => ({ value }))} value={spec.material} onChange={(material) => set({ material })} />
          <RadioCards label="Color" choices={PRINT_COLORS} value={spec.color} onChange={(color) => set({ color })} />
          <RadioCards
            label="Surface Finish"
            wide
            choices={[{ value: "Yes" }, { value: "No" }]}
            value={spec.surfaceFinish ? "Yes" : "No"}
            onChange={(v) => set({ surfaceFinish: v === "Yes" })}
          />
          <FieldRow label="Qty" labelId={`${qtyId}-label`} htmlFor={qtyId}>
            <div className="flex max-w-[360px] flex-col gap-[4px]">
              <NumberInput
                id={qtyId}
                size="lg"
                min={1}
                max={draft.copy ? draft.copy.allowance : QUANTITY_MAX}
                value={qtyText}
                onChange={setQtyText}
                stepsWhat="quantity"
                ariaDescribedBy={[qtyError ? qtyErrorId : null, `${qtyId}-same`].filter(Boolean).join(" ")}
              />
              <span id={`${qtyId}-same`} className="text-sm leading-sm text-text-secondary">
                {SAME_QTY}
              </span>
              {qtyError && (
                <span id={qtyErrorId} className="text-sm leading-sm text-[color:var(--color-input-error-text)]">
                  {qtyError}
                </span>
              )}
            </div>
          </FieldRow>
          <FieldRow label="Product Desc" labelId={descLabelId}>
            <ProductDescField
              labelId={descLabelId}
              value={spec.productDesc}
              onChange={(productDesc) => set({ productDesc })}
              error={spec.productDesc && "other" in spec.productDesc && !spec.productDesc.other.trim() ? "Describe the Product Desc to save it." : null}
            />
            <p className="m-0 mt-[8px] text-sm leading-sm text-text-secondary">Used on the customs form when the parts ship to you. The default fits an enclosure.</p>
          </FieldRow>
          <div className="flex flex-col gap-[8px]">
            <label htmlFor={remarkId} className="text-md font-medium leading-md text-text-primary">
              Remark 3D <span className="font-regular text-text-secondary">(optional)</span>
            </label>
            <Textarea id={remarkId} rows={3} placeholder="Describe your Request" value={spec.remark} onValueChange={(remark) => set({ remark })} />
          </div>
        </section>
        <ChargeDetails lines={lines} className="[@container(min-width:1024px)]:sticky [@container(min-width:1024px)]:top-[var(--layout-page-inset)]" />
      </div>
      {/* U32: the estimate and Save change ride along on a phone. */}
      <div role="region" aria-label="Estimate and save" className={PHONE_BAR}>
        <p className="m-0 flex flex-col">
          <span className="text-sm leading-sm text-text-secondary">Calculated Price</span>
          <span className="text-lg font-semibold leading-lg tabular-nums text-text-brand">{usd2(chargeTotalCents(lines))}</span>
        </p>
        <Button hierarchy="primary" size="lg" disabled={!!reason} aria-describedby={reason ? reasonId : undefined} onClick={save} className="[@media(pointer:coarse)]:min-h-[var(--touch-min)]">
          Save change
        </Button>
      </div>
      {viewing && <ViewerDialog part={part} open onClose={() => setViewing(false)} />}
      <ConfirmDialog open={guard.asking} title="Leave without saving?" confirmLabel="Leave" onConfirm={guard.leave} onCancel={guard.stay}>
        Your changes to {part.name} won&apos;t be kept.
      </ConfirmDialog>
    </>
  );
}

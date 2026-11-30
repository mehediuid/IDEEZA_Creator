"use client";

// PCB Details (plan rows B08–B33 with X5, X6, X23; Figma SPEC07, SPEC01–SPEC06): the board you
// clicked on Manufacturing Details, with its own data (F5).
// - Header: breadcrumb "Manufacturing › Manufacturing Details › PCB Details", the board's
//   name, "Part 1 of 2" under it, Save change (on once something changed, F6) and Next (saving
//   first; greyed with the reason while the form has a problem). Next names its step (UX study
//   U10): "Next: PlantPal enclosure" while a part of the draft hasn't been looked at (saved or
//   passed with Next), then "Next: Select Manufacturer" (F14's destination).
// - U4: the build's own Layers chip reads "2 · your design"; another value, or another size, shows
//   a DS warning in its row; a bought copy's Layers and Dimensions are the creator's (locked).
// - The form, top to bottom as drawn: the detected line (B10), the board's top and bottom (B11),
//   Base Material with its ⓘ card (B12), Layers 1 · 2 · 4 · 6 (F7), Dimensions in mm, PCB Qty (the
//   draft's one quantity, D8), Product type; PCB Specifications (B17–B19); High-spec Options
//   (B20–B22); the PCB Assembly switch with Assembly Details and the assembly fields (B24–B26); the
//   Stencil switch with its fields (B31). Every pick-one field is radio chips; a greyed choice
//   says why (X6).
// - Charge Details beside it (under it on a phone): a line per priced choice for the PCB Qty, the
//   PCBA group while assembly is on, the stencil while it is on — every number follows the form
//   (B32, F13), the same price model as Per Unit on Details.
// - Leaving with changes not saved asks first (X5). Save change returns to Details.
// Nothing is written until Save change (or Next): the switches here are the form's, the row's
// Assembly switch on Details writes at once — the saved spec is the one setting (B07).

import * as React from "react";
import Link from "next/link";
import { Alert02Icon, CircuitBoardIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Banner, Button, PageHeader, Radio, SelectMenu, StateCard, TextInput, Textarea, Toggle, WITH_RAIL, buttonVariants } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import {
  ADVANCED_OPTIONS,
  ASSEMBLY_SIDE_CARDS,
  ASSEMBLY_SIDES,
  BASE_MATERIALS,
  DELIVERY_FORMATS,
  DIFFERENT_DESIGNS,
  EDGE_PLATING,
  ELECTRICAL_TEST,
  FIDUCIALS,
  LAYERS,
  MARK_ON_PCB,
  MATERIAL_TYPES,
  MIN_VIA,
  OUTER_COPPER,
  OUTLINE_TOLERANCE,
  PACKAGE_BOX,
  PARTS_SELECTION,
  PCB_COLORS,
  PCBA_DIFFERENCE,
  PCBA_TYPES,
  PRODUCT_TYPES,
  SILKSCREENS,
  STENCIL_NOTES,
  STENCIL_PROCESS,
  STENCIL_SIDES,
  STENCIL_SIZES,
  STENCIL_THICKNESS,
  SURFACE_FINISHES,
  THICKNESSES,
  TOOLING_HOLES,
  UL_MARKING,
  VIA_COVERING,
  VIA_PLATING,
  defaultAssembly,
  defaultPcbSpec,
  defaultStencil,
  type Choice,
} from "@/lib/manufacturing/catalog";
import {
  designLockOf,
  detectedLine,
  dimsProblem,
  layersWarning,
  mmText,
  mmTyping,
  nextPartOf,
  parseMm,
  partPositionOf,
  qtyChoices,
  sizeWarning,
  specChanged,
  yourDesignLabel,
} from "@/lib/manufacturing/pcb-form";
import { usd2 } from "@/lib/manufacturing/money";
import { chargeTotalCents, pcbChargeLines, pcbaGroupLabel } from "@/lib/manufacturing/price";
import { MANUFACTURING_HREF, draftHref, pcbSpecHref, printSpecHref, selectHref } from "@/lib/manufacturing/routes";
import { draftOf, markReviewed, pcbSpecProblem, quantityProblem, savePcbSpec } from "@/lib/manufacturing/rules";
import { changeManufacturing, useManufacturing } from "@/lib/manufacturing/store";
import type { AssemblySpec, Draft, DraftPart, PcbSpec, StencilSpec } from "@/lib/manufacturing/types";
import { cn } from "@/lib/utils";
import { ChargeDetails } from "../kit";
import { ManufacturingFrame } from "../manufacturing-frame";
import { AssemblyDetailsDialog } from "./assembly-details-dialog";
import { BoardView } from "./board-view";
import { FieldError, FieldRow, FieldTip, HelpNote, Hint, LABEL, NO_YES, PHONE_BAR, RadioChips, SAME_QTY, SectionHead, TAP, yes, type ChipOption } from "./fields";
import { MaterialInfo } from "./material-info";
import { useLeaveGuard } from "./use-leave-guard";

export function PcbSpecPage({ draftId, partId }: { draftId: string; partId: string }) {
  return (
    <ManufacturingFrame>
      <PcbSpecBody draftId={draftId} partId={partId} />
    </ManufacturingFrame>
  );
}

function PcbSpecBody({ draftId, partId }: { draftId: string; partId: string }) {
  const { data } = useManufacturing();
  const draft = draftOf(data, draftId);
  const part = draft?.parts.find((p) => p.id === partId) ?? null;
  const icon = <Icon icon={CircuitBoardIcon} size={24} />;
  const action = "max-md:min-h-[var(--touch-min)]";
  if (!draft)
    return (
      <StateCard
        tone="empty"
        titleAs="h1"
        icon={icon}
        title="This draft isn't here any more"
        body="It may have been removed from Manufacturing."
        action={
          <Link href={MANUFACTURING_HREF} className={cn(buttonVariants({ hierarchy: "primary", size: "lg" }), action)}>
            Go to Manufacturing
          </Link>
        }
      />
    );
  if (!part || part.kind !== "pcb")
    return (
      <StateCard
        tone="empty"
        titleAs="h1"
        icon={icon}
        title={part ? "This part isn't a board" : "This board isn't in the draft any more"}
        action={
          <Link href={part ? printSpecHref(draft.id, part.id) : draftHref(draft.id)} className={cn(buttonVariants({ hierarchy: "primary", size: "lg" }), action)}>
            {part ? "Open its 3D Details" : "Back to Manufacturing Details"}
          </Link>
        }
      />
    );
  return <PcbForm key={`${draft.id}:${part.id}`} draft={draft} part={part} />;
}

const savedSpecOf = (part: DraftPart): PcbSpec => part.pcb ?? defaultPcbSpec(part.detected ?? { layers: 2, widthMm: 50, heightMm: 50 });

const chips = (choices: readonly Choice[]): ChipOption[] => choices.map((c) => ({ value: c.value, off: c.off }));
const numberChips = (values: readonly number[]): ChipOption[] => values.map((n) => ({ value: String(n) }));

/** U6: one plain sentence for each factory word a first-timer stops at. */
const TIPS = {
  materialType: "The exact grade of board material. The first one suits most boards; a higher TG number stands more heat.",
  surfaceFinish: "The coating on the copper pads. With lead is cheapest; LeadFree HASL or ENIG for products you'll sell.",
  outerCopper: "How thick the copper is on the outer layers. 1 oz suits most boards; 2 oz carries more current.",
  viaCovering: "Whether the small holes that join the layers are covered. Tented, covered with solder mask, suits most boards.",
  minVia: "The smallest hole drilled between layers. Keep the largest size unless your design uses smaller holes.",
  goldFingers: "Gold-plated contacts along one edge, for a board that plugs into a slot like a memory card.",
  castellated: "Half-holes cut along the board's edge, so it can be soldered onto another board like a part.",
  edgePlating: "Copper plated around the board's outer edge, used to shield or ground it.",
  blindSlots: "Slots milled part of the way into the board, not all the way through.",
  stencil: "A thin metal sheet with a hole for each pad, used to spread solder paste before the parts are placed.",
} as const;

/** A row of radio chips under its label. */
function ChipsRow({
  id,
  label,
  value,
  options,
  onChange,
  after,
  tip,
}: {
  id: string;
  label: string;
  value: string;
  options: readonly ChipOption[];
  onChange: (v: string) => void;
  after?: React.ReactNode;
  /** A one-sentence tip beside the label (U6). */
  tip?: string;
}) {
  const chipsEl = <RadioChips labelledBy={id} value={value} options={options} onChange={onChange} />;
  return (
    <FieldRow label={label} labelId={id} extra={tip ? <FieldTip label={label} text={tip} /> : undefined}>
      {after ? (
        <div className="flex flex-wrap items-center gap-[12px]">
          {chipsEl}
          {after}
        </div>
      ) : (
        chipsEl
      )}
    </FieldRow>
  );
}

/** No · Yes chips over a boolean. */
function FlagRow({ id, label, value, onChange, options = NO_YES, tip }: { id: string; label: string; value: boolean; onChange: (v: boolean) => void; options?: readonly ChipOption[]; tip?: string }) {
  return <ChipsRow id={id} label={label} value={yes(value)} options={options} onChange={(v) => onChange(v === "Yes")} tip={tip} />;
}

function PcbForm({ draft, part }: { draft: Draft; part: DraftPart }) {
  const toast = usePostToast();
  const saved = { spec: savedSpecOf(part), qty: draft.quantity };
  const [spec, setSpec] = React.useState<PcbSpec>(saved.spec);
  const [qty, setQty] = React.useState(draft.quantity);
  const [dims, setDims] = React.useState({ w: mmText(saved.spec.widthMm), h: mmText(saved.spec.heightMm) });
  const [assemblyOpen, setAssemblyOpen] = React.useState(false);
  // A switch turned off and on again brings back what was picked under it.
  const lastAssembly = React.useRef<AssemblySpec | null>(saved.spec.assembly);
  const lastStencil = React.useRef<StencilSpec | null>(saved.spec.stencil);

  const dirty = specChanged(saved, { spec, qty });
  const problem = pcbSpecProblem(spec) ?? quantityProblem(draft, qty);
  const { go, dialog } = useLeaveGuard(dirty);

  const set = <K extends keyof PcbSpec>(key: K, value: PcbSpec[K]) => setSpec((s) => ({ ...s, [key]: value }));
  const setA = <K extends keyof AssemblySpec>(key: K, value: AssemblySpec[K]) => setSpec((s) => (s.assembly ? { ...s, assembly: { ...s.assembly, [key]: value } } : s));
  const setS = <K extends keyof StencilSpec>(key: K, value: StencilSpec[K]) => setSpec((s) => (s.stencil ? { ...s, stencil: { ...s.stencil, [key]: value } } : s));

  const toggleAssembly = () =>
    setSpec((s) => {
      if (s.assembly) {
        lastAssembly.current = s.assembly;
        return { ...s, assembly: null };
      }
      return { ...s, assembly: lastAssembly.current ?? defaultAssembly() };
    });
  const toggleStencil = () =>
    setSpec((s) => {
      if (s.stencil) {
        lastStencil.current = s.stencil;
        return { ...s, stencil: null };
      }
      return { ...s, stencil: lastStencil.current ?? defaultStencil() };
    });

  const write = (): boolean => {
    const r = changeManufacturing((d) => savePcbSpec(d, draft.id, part.id, spec, qty, Date.now()));
    if (!r.ok) toast(r.reason);
    return r.ok;
  };
  // U10: this part has been looked at, so Next on another part's page skips it.
  const reviewed = () => changeManufacturing((d) => markReviewed(d, draft.id, part.id, Date.now()));
  const nextPart = nextPartOf(draft, part.id);
  const nextLabel = `Next: ${nextPart ? nextPart.name : "Select Manufacturer"}`;
  const nextHref = nextPart ? (nextPart.kind === "pcb" ? pcbSpecHref(draft.id, nextPart.id) : printSpecHref(draft.id, nextPart.id)) : selectHref(draft.id);
  const position = partPositionOf(draft, part.id);
  const lock = designLockOf(draft);
  // The toast host is the /manufacturing layout's, so "<board> saved" stays up on Details.
  const saveChange = () => {
    if (!dirty || !write()) return;
    reviewed();
    toast(`${part.name} saved`);
    go(draftHref(draft.id));
  };
  const next = () => {
    if (problem) {
      toast(problem);
      return;
    }
    if (dirty && !write()) return;
    reviewed();
    go(nextHref);
  };

  const ids = React.useId();
  const L = (key: string) => `${ids}-${key}`;
  const tap = "max-md:min-h-[var(--touch-min)]";
  const dimsBad = dimsProblem(dims.w, dims.h);
  // Which box is wrong: empty or not a size, or past the largest board.
  const parseMmOk = (t: string) => {
    const n = parseMm(t);
    return n !== null && n <= 500;
  };
  const lines = pcbChargeLines(spec, qty, part.bom);
  const swatches = (list: readonly (Choice & { swatch: string })[]): ChipOption[] => list.map((c) => ({ value: c.value, off: c.off, swatch: c.swatch }));

  return (
    <>
      <PageHeader
        breadcrumb={
          <Breadcrumb
            trail={[
              { label: "Manufacturing", href: MANUFACTURING_HREF },
              { label: "Manufacturing Details", href: draftHref(draft.id) },
              { label: "PCB Details" },
            ]}
          />
        }
        title={part.name}
        description={position && position.of > 1 ? `Part ${position.n} of ${position.of}` : undefined}
        descriptionClassName="text-md leading-md text-text-secondary"
        actions={
          <>
            <Hint text={dirty ? undefined : "Nothing changed yet"}>
              <Button type="button" hierarchy="secondary" size="lg" aria-disabled={!dirty || undefined} className={cn(tap, "aria-disabled:cursor-not-allowed aria-disabled:opacity-60")} onClick={saveChange}>
                Save change
              </Button>
            </Hint>
            <Hint text={problem ? `Fix the form first: ${problem}` : undefined}>
              <Button type="button" hierarchy="primary" size="lg" aria-disabled={!!problem || undefined} className={cn(tap, "aria-disabled:cursor-not-allowed aria-disabled:opacity-60")} onClick={next}>
                {nextLabel}
              </Button>
            </Hint>
          </>
        }
      />

      <div className={WITH_RAIL}>
        <section aria-label="PCB specification" className="flex min-w-0 flex-col gap-[20px] rounded-xl border border-solid border-border bg-bg-surface p-[16px] [container-type:inline-size] [@container(min-width:720px)]:p-[20px]">
          <Banner tone="info">Every field already has a standard setting that works for most boards. Change only what you need.</Banner>
          {part.detected && <p className="m-0 text-md leading-md text-text-secondary">{detectedLine(part.detected)}</p>}
          <div className="grid grid-cols-2 gap-[12px] rounded-lg bg-bg-subtle p-[12px] [@container(min-width:560px)]:gap-[24px] [@container(min-width:560px)]:p-[20px]">
            <BoardView part={part} spec={spec} side="top" label="Top side of the board" className="block aspect-[4/3] w-full" />
            <BoardView part={part} spec={spec} side="bottom" label="Bottom side of the board" className="block aspect-[4/3] w-full" />
          </div>

          <FieldRow label="Base Material" labelId={L("material")} extra={<MaterialInfo material={spec.baseMaterial} />}>
            <RadioChips labelledBy={L("material")} value={spec.baseMaterial} options={chips(BASE_MATERIALS)} onChange={(v) => set("baseMaterial", v)} />
          </FieldRow>
          <FieldRow label="Layers" labelId={L("layers")}>
            <div className="flex flex-col gap-[8px]">
              <RadioChips
                labelledBy={L("layers")}
                value={String(spec.layers)}
                options={LAYERS.map((n) => ({
                  value: String(n),
                  label: part.detected?.layers === n ? yourDesignLabel(n) : String(n),
                  off: lock && n !== spec.layers ? lock : undefined,
                }))}
                onChange={(v) => set("layers", Number(v))}
              />
              {/* A copy's other layer counts are greyed with the lock as their reason (said under the chips). */}
              {!lock && <DesignWarning text={layersWarning(part.detected, spec.layers)} />}
            </div>
          </FieldRow>
          <FieldRow label="Dimensions" labelId={L("dims")}>
            <div role="group" aria-labelledby={L("dims")} className="flex flex-col gap-[6px]">
              <div className="flex flex-wrap items-center gap-[8px]">
                <TextInput
                  aria-label="Width (mm)"
                  inputMode="decimal"
                  value={dims.w}
                  disabled={!!lock}
                  invalid={!!dimsBad && parseMmOk(dims.w) === false}
                  aria-invalid={(!!dimsBad && parseMmOk(dims.w) === false) || undefined}
                  aria-describedby={dimsBad ? L("dims-error") : lock ? L("dims-lock") : undefined}
                  onValueChange={(v) => {
                    const t = mmTyping(v);
                    setDims((d) => ({ ...d, w: t }));
                    set("widthMm", parseMm(t) ?? 0);
                  }}
                  containerClassName="w-[112px]"
                />
                <span aria-hidden className="text-md leading-md text-text-secondary">
                  ×
                </span>
                <TextInput
                  aria-label="Height (mm)"
                  inputMode="decimal"
                  value={dims.h}
                  disabled={!!lock}
                  invalid={!!dimsBad && parseMmOk(dims.h) === false}
                  aria-invalid={(!!dimsBad && parseMmOk(dims.h) === false) || undefined}
                  aria-describedby={dimsBad ? L("dims-error") : lock ? L("dims-lock") : undefined}
                  onValueChange={(v) => {
                    const t = mmTyping(v);
                    setDims((d) => ({ ...d, h: t }));
                    set("heightMm", parseMm(t) ?? 0);
                  }}
                  containerClassName="w-[112px]"
                />
                <SelectMenu ariaLabel="Unit" placeholder="mm" value="mm" onChange={() => undefined} options={[{ value: "mm", label: "mm" }]} disabled className="w-[112px]" />
              </div>
              {/* U33: one live error, tied to both boxes. */}
              <div role="alert" id={L("dims-error")}>
                {dimsBad && <FieldError>{dimsBad}</FieldError>}
              </div>
              {lock ? <Locked text={lock} id={L("dims-lock")} /> : !dimsBad && <DesignWarning text={sizeWarning(part.detected, spec.widthMm, spec.heightMm)} />}
            </div>
          </FieldRow>
          <FieldRow label="PCB Qty" labelId={L("qty")}>
            <SelectMenu
              ariaLabel="PCB Qty"
              placeholder="Pick a quantity"
              value={String(qty)}
              onChange={(v) => setQty(Number(v))}
              options={qtyChoices(qty, draft.copy).map((c) => ({ value: String(c.value), label: c.value.toLocaleString("en-US"), disabled: !!c.off, info: c.off }))}
              hint={[
                SAME_QTY,
                draft.copy ? `${draft.copy.allowance.toLocaleString("en-US")} ${draft.copy.allowance === 1 ? "unit" : "units"} left on your copy` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
              className="w-full max-w-[360px]"
            />
          </FieldRow>
          <ChipsRow id={L("product")} label="Product type" value={spec.productType} options={chips(PRODUCT_TYPES)} onChange={(v) => set("productType", v)} />

          <SectionHead title="PCB Specifications" />
          <ChipsRow id={L("designs")} label="Different Design" value={String(spec.differentDesign)} options={numberChips(DIFFERENT_DESIGNS)} onChange={(v) => set("differentDesign", Number(v))} />
          <ChipsRow id={L("delivery")} label="Delivery Format" value={spec.deliveryFormat} options={chips(DELIVERY_FORMATS)} onChange={(v) => set("deliveryFormat", v)} />
          <ChipsRow id={L("thickness")} label="PCB Thickness" value={spec.thickness} options={chips(THICKNESSES)} onChange={(v) => set("thickness", v)} />
          <ChipsRow id={L("color")} label="PCB Color" value={spec.color} options={swatches(PCB_COLORS)} onChange={(v) => set("color", v)} />
          <ChipsRow id={L("silk")} label="Silkscreen" value={spec.silkscreen} options={swatches(SILKSCREENS)} onChange={(v) => set("silkscreen", v)} />
          <ChipsRow id={L("mtype")} label="Material Type" tip={TIPS.materialType} value={spec.materialType} options={chips(MATERIAL_TYPES)} onChange={(v) => set("materialType", v)} />
          <ChipsRow id={L("finish")} label="Surface Finish" tip={TIPS.surfaceFinish} value={spec.surfaceFinish} options={chips(SURFACE_FINISHES)} onChange={(v) => set("surfaceFinish", v)} />

          <SectionHead title="High-spec Options" />
          <ChipsRow id={L("copper")} label="Outer Copper Weight" tip={TIPS.outerCopper} value={spec.outerCopper} options={chips(OUTER_COPPER)} onChange={(v) => set("outerCopper", v)} />
          <ChipsRow id={L("via")} label="Via Covering" tip={TIPS.viaCovering} value={spec.viaCovering} options={chips(VIA_COVERING)} onChange={(v) => set("viaCovering", v)} />
          <ChipsRow id={L("plating")} label="Via Plating Method" value={spec.viaPlating} options={chips(VIA_PLATING)} onChange={(v) => set("viaPlating", v)} />
          <ChipsRow id={L("minvia")} label="Min via hole size/diameter" tip={TIPS.minVia} value={spec.minVia} options={chips(MIN_VIA)} onChange={(v) => set("minVia", v)} />
          <ChipsRow id={L("outline")} label="Board Outline Tolerance" value={spec.outlineTolerance} options={chips(OUTLINE_TOLERANCE)} onChange={(v) => set("outlineTolerance", v)} />
          <FlagRow id={L("confirm")} label="Confirm Production file" value={spec.confirmFile} onChange={(v) => set("confirmFile", v)} />
          <ChipsRow id={L("mark")} label="Mark on PCB" value={spec.markOnPcb} options={chips(MARK_ON_PCB)} onChange={(v) => set("markOnPcb", v)} />
          <ChipsRow id={L("etest")} label="Electrical Test" value={spec.electricalTest} options={chips(ELECTRICAL_TEST)} onChange={(v) => set("electricalTest", v)} />
          <FlagRow id={L("gold")} label="Gold Fingers" tip={TIPS.goldFingers} value={spec.goldFingers} onChange={(v) => set("goldFingers", v)} />
          <FlagRow id={L("castellated")} label="Castellated Holes" tip={TIPS.castellated} value={spec.castellated} onChange={(v) => set("castellated", v)} />
          <FlagRow id={L("edge")} label="Edge Plating" tip={TIPS.edgePlating} value={spec.edgePlating} onChange={(v) => set("edgePlating", v)} options={chips(EDGE_PLATING)} />
          <FlagRow id={L("slots")} label="Blind Slots" tip={TIPS.blindSlots} value={spec.blindSlots} onChange={(v) => set("blindSlots", v)} />
          <ChipsRow id={L("ul")} label="UL Marking" value={spec.ulMarking} options={chips(UL_MARKING)} onChange={(v) => set("ulMarking", v)} />
          <FlagRow id={L("humidity")} label="Humidity Indicator Card" value={spec.humidityCard} onChange={(v) => set("humidityCard", v)} />

          <SectionHead title="PCB Assembly">
            {spec.assembly && (
              <Button type="button" hierarchy="tonal" size="sm" className={TAP} onClick={() => setAssemblyOpen(true)}>
                Assembly Details
              </Button>
            )}
            <Toggle checked={!!spec.assembly} onChange={toggleAssembly} aria-label="PCB Assembly" />
          </SectionHead>
          {spec.assembly && <AssemblyFields ids={L} part={part} spec={spec} assembly={spec.assembly} setA={setA} />}

          <SectionHead title="Stencil" helper="Order together with PCB" tip={TIPS.stencil}>
            <Toggle checked={!!spec.stencil} onChange={toggleStencil} aria-label="Stencil" />
          </SectionHead>
          {spec.stencil && <StencilFields ids={L} stencil={spec.stencil} setS={setS} />}
        </section>

        <div className="min-w-0 [@container(min-width:1024px)]:sticky [@container(min-width:1024px)]:top-[24px]">
          <ChargeDetails lines={lines} groupLabel={pcbaGroupLabel(spec)} />
        </div>
      </div>

      {/* U32: on a phone the price sits far below the choices, so the estimate and Next ride along. */}
      <div role="region" aria-label="Estimate and next step" className={PHONE_BAR}>
        <p className="m-0 flex flex-col">
          <span className="text-sm leading-sm text-text-secondary">Calculated Price</span>
          <span className="text-lg font-semibold leading-lg tabular-nums text-text-brand">{usd2(chargeTotalCents(lines))}</span>
        </p>
        <Button type="button" hierarchy="primary" size="lg" aria-disabled={!!problem || undefined} className={cn(tap, "min-w-0 aria-disabled:cursor-not-allowed aria-disabled:opacity-60")} onClick={next}>
          <span className="truncate">{nextLabel}</span>
        </Button>
      </div>

      {spec.assembly && <AssemblyDetailsDialog open={assemblyOpen} onClose={() => setAssemblyOpen(false)} part={part} spec={spec} quantity={qty} />}
      {dialog}
    </>
  );
}

/** U4: when the board leaves the build's design, one quiet line under the field, as the DS input's
 *  helper sits under it (owner 2026-11-30: the filled warning box hung under the chips "looks very
 *  bad" — rule: no banner under a form): the warning icon and ink, no fill, no frame. Announced
 *  politely when it appears. */
function DesignWarning({ text }: { text: string | null }) {
  return (
    <p aria-live="polite" className={cn("m-0 flex items-start gap-[6px] text-sm leading-sm text-text-warning", !text && "sr-only")}>
      {text && (
        <>
          <span aria-hidden className="mt-[1px] inline-flex shrink-0 text-[color:var(--color-icon-warning)]">
            <Icon icon={Alert02Icon} size={16} />
          </span>
          <span className="min-w-0">{text}</span>
        </>
      )}
    </p>
  );
}

/** U4: a bought copy's Layers and Dimensions are the creator's. */
function Locked({ text, id }: { text: string; id?: string }) {
  return (
    <p id={id} className="m-0 text-sm leading-sm text-text-secondary">
      {text}
    </p>
  );
}

// ─────────────────────────── assembly (B24–B26) ───────────────────────────

function AssemblyFields({
  ids,
  part,
  spec,
  assembly,
  setA,
}: {
  ids: (key: string) => string;
  part: DraftPart;
  spec: PcbSpec;
  assembly: AssemblySpec;
  setA: <K extends keyof AssemblySpec>(key: K, value: AssemblySpec[K]) => void;
}) {
  const side = (v: string) => setA("side", v as AssemblySpec["side"]);
  return (
    <>
      {/* The picture cards and the chips under them are one setting (F8). */}
      <FieldRow label="Assembly Side" labelId={ids("side-cards")}>
        {/* Real radio buttons (no hidden inputs, see choice-chips.tsx): one Tab stop, arrows swap. */}
        <div role="radiogroup" aria-labelledby={ids("side-cards")} className="grid grid-cols-2 gap-[12px]">
          {ASSEMBLY_SIDE_CARDS.map((c, i) => {
            const on = assembly.side === c.side;
            const other = ASSEMBLY_SIDE_CARDS[(i + 1) % ASSEMBLY_SIDE_CARDS.length];
            return (
              <button
                key={c.side}
                type="button"
                role="radio"
                aria-checked={on}
                tabIndex={on ? 0 : -1}
                onClick={() => side(c.side)}
                onKeyDown={(e) => {
                  if (["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(e.key)) {
                    e.preventDefault();
                    side(other.side);
                    (e.currentTarget.parentElement?.children[(i + 1) % ASSEMBLY_SIDE_CARDS.length] as HTMLElement | undefined)?.focus();
                  }
                }}
                style={{ borderWidth: "var(--border-width-1-5)" }}
                className={cn(
                  "flex cursor-pointer flex-col gap-[8px] rounded-xl border-solid bg-[var(--color-input-bg)] p-[12px] text-left outline-none transition-[border-color,box-shadow] duration-fast focus-visible:shadow-focus-brand motion-reduce:transition-none",
                  on ? "border-[var(--color-border-brand)]" : "border-[var(--color-input-border)] hover:border-[var(--color-input-border-hover)]",
                )}
              >
                <BoardView
                  part={part}
                  spec={{ ...spec, assembly: { ...assembly, side: c.side } }}
                  side={c.side === "Top Side" ? "top" : "bottom"}
                  label=""
                  className={cn("pointer-events-none block aspect-[4/3] w-full", !on && "opacity-50")}
                />
                <span className="flex items-center justify-between gap-[8px]">
                  <span className={cn("text-md leading-md", on ? "font-medium text-text-brand" : "text-[color:var(--color-input-text)]")}>{c.label}</span>
                  <Radio checked={on} decorative size="sm" className="shrink-0" />
                </span>
              </button>
            );
          })}
        </div>
      </FieldRow>
      <ChipsRow
        id={ids("pcba")}
        label="PCBA Type"
        value={assembly.pcbaType}
        options={chips(PCBA_TYPES)}
        onChange={(v) => setA("pcbaType", v as AssemblySpec["pcbaType"])}
        after={<HelpNote label="What's the difference?" lines={PCBA_DIFFERENCE} />}
      />
      <ChipsRow id={ids("side")} label="Assembly Side (same as above)" value={assembly.side} options={chips(ASSEMBLY_SIDES)} onChange={side} />
      <ChipsRow id={ids("tooling")} label="Tooling holes" value={assembly.toolingHoles} options={chips(TOOLING_HOLES)} onChange={(v) => setA("toolingHoles", v as AssemblySpec["toolingHoles"])} />
      <FlagRow id={ids("placement")} label="Confirm Parts Placement" value={assembly.confirmPlacement} onChange={(v) => setA("confirmPlacement", v)} />
      <FlagRow id={ids("stencil-storage")} label="Stencil Storage" value={assembly.stencilStorage} onChange={(v) => setA("stencilStorage", v)} />
      <FlagRow id={ids("fixture")} label="Fixture Storage" value={assembly.fixtureStorage} onChange={(v) => setA("fixtureStorage", v)} />
      <FieldRow label="Parts Selection" labelId={ids("parts")}>
        <div className="flex flex-col gap-[8px]">
          <RadioChips labelledBy={ids("parts")} value={assembly.partsSelection} options={chips(PARTS_SELECTION)} onChange={(v) => setA("partsSelection", v as AssemblySpec["partsSelection"])} />
          {/* U3: what the pick means, as it changes. */}
          <p className="m-0 text-sm leading-sm text-text-secondary">
            {assembly.partsSelection === "By Manufacturer" ? "The manufacturer buys every part on the parts list" : "You send the parts to the manufacturer"}
          </p>
        </div>
      </FieldRow>

      <SectionHead title="Advanced Options" />
      {ADVANCED_OPTIONS.map((o, i) => (
        <FieldRow key={o.label} label={o.label} labelId={ids(`adv-${i}`)}>
          <SelectMenu
            ariaLabel={o.label}
            placeholder={o.default}
            value={assembly.advanced[o.label] ?? o.default}
            onChange={(v) => setA("advanced", { ...assembly.advanced, [o.label]: v })}
            options={o.options.map((v) => ({ value: v, label: v }))}
            className="w-full max-w-[256px]"
          />
        </FieldRow>
      ))}
      {/* F11: a text box, not the drawn No/Yes select. */}
      <FieldRow label="PCBA remark" htmlFor={ids("remark")}>
        <Textarea id={ids("remark")} value={assembly.remark} onValueChange={(v) => setA("remark", v)} placeholder="Describe your Request" rows={3} />
      </FieldRow>
    </>
  );
}

// ─────────────────────────── stencil (B31) ───────────────────────────

const CUSTOM_MAX_MM = 736;

function StencilFields({ ids, stencil, setS }: { ids: (key: string) => string; stencil: StencilSpec; setS: <K extends keyof StencilSpec>(key: K, value: StencilSpec[K]) => void }) {
  const custom = stencil.size.kind === "custom" ? stencil.size : null;
  const [size, setSize] = React.useState({ w: custom ? mmText(custom.widthMm) : "", h: custom ? mmText(custom.heightMm) : "" });
  const [qtyText, setQtyText] = React.useState(String(stencil.qty));
  const setCustom = (w: string, h: string) => {
    setSize({ w, h });
    setS("size", { kind: "custom", widthMm: Math.min(CUSTOM_MAX_MM, parseMm(w) ?? 0), heightMm: Math.min(CUSTOM_MAX_MM, parseMm(h) ?? 0) });
  };
  const sizeBad = !!custom && (parseMm(size.w) === null || parseMm(size.h) === null);
  const qtyBad = !(Number.isInteger(stencil.qty) && stencil.qty >= 1);
  const engraveBad = stencil.engrave !== null && !stencil.engrave.trim();

  return (
    <>
      <FlagRow id={ids("framework")} label="Framework" value={stencil.framework} onChange={(v) => setS("framework", v)} />
      <FlagRow id={ids("step")} label="Step Stencil" value={stencil.stepStencil} onChange={(v) => setS("stepStencil", v)} />
      <ChipsRow id={ids("sside")} label="Stencil Side" value={stencil.side} options={chips(STENCIL_SIDES)} onChange={(v) => setS("side", v)} />
      <FieldRow label="Dimensions" labelId={ids("ssize")}>
        <div className="flex flex-col gap-[12px]">
          <RadioChips labelledBy={ids("ssize")}
            value={custom ? "Custom Size" : "Standard Size"}
            options={[{ value: "Standard Size" }, { value: "Custom Size" }]}
            onChange={(v) => (v === "Custom Size" ? setCustom(size.w, size.h) : setS("size", { kind: "standard", id: STENCIL_SIZES[0].id }))}
          />
          {custom ? (
            <div role="group" aria-label="Custom stencil size" className="flex flex-col gap-[6px]">
              <div className="flex flex-wrap items-center gap-[8px]">
                <TextInput aria-label="Stencil width (mm)" inputMode="decimal" placeholder="Width" value={size.w} invalid={parseMm(size.w) === null} onValueChange={(v) => setCustom(v, size.h)} suffix="mm" containerClassName="w-[132px]" />
                <span aria-hidden className="text-md leading-md text-text-secondary">
                  ×
                </span>
                <TextInput aria-label="Stencil height (mm)" inputMode="decimal" placeholder="Height" value={size.h} invalid={parseMm(size.h) === null} onValueChange={(v) => setCustom(size.w, v)} suffix="mm" containerClassName="w-[132px]" />
              </div>
              {sizeBad && (
                <FieldError>
                  Enter the stencil&apos;s width and height in mm, up to {CUSTOM_MAX_MM} × {CUSTOM_MAX_MM}.
                </FieldError>
              )}
            </div>
          ) : (
            <SelectMenu
              ariaLabel="Stencil size"
              placeholder="Pick a size"
              value={stencil.size.kind === "standard" ? stencil.size.id : null}
              onChange={(id) => setS("size", { kind: "standard", id })}
              options={STENCIL_SIZES.map((s) => ({ value: s.id, label: s.label }))}
              className="w-full max-w-[440px]"
            />
          )}
        </div>
      </FieldRow>
      <FieldRow label="Stencil Qty" htmlFor={ids("sqty")}>
        <div className="flex flex-col gap-[6px]">
          <TextInput
            id={ids("sqty")}
            inputMode="numeric"
            value={qtyText}
            invalid={qtyBad}
            onValueChange={(v) => {
              setQtyText(v);
              setS("qty", /^\d+$/.test(v.trim()) ? Number(v.trim()) : 0);
            }}
            containerClassName="w-[112px]"
          />
          {qtyBad && <FieldError>Stencil Qty is 1 or more.</FieldError>}
        </div>
      </FieldRow>
      <FieldRow label="Thickness" labelId={ids("sthick")}>
        <div className="flex flex-col gap-[12px]">
          <RadioChips labelledBy={ids("sthick")}
            value={stencil.thickness.by === "customer" ? "Select by Customer" : "Select by Manufacturer"}
            options={[{ value: "Select by Manufacturer" }, { value: "Select by Customer" }]}
            onChange={(v) => setS("thickness", v === "Select by Customer" ? { by: "customer", value: stencil.thickness.by === "customer" ? stencil.thickness.value : "" } : { by: "manufacturer" })}
          />
          {stencil.thickness.by === "customer" && (
            <div className="flex flex-col gap-[8px]">
              <span id={ids("sthick-v")} className={LABEL}>
                Stencil thickness
              </span>
              <RadioChips labelledBy={ids("sthick-v")}
                value={stencil.thickness.value}
                options={STENCIL_THICKNESS.map((t) => ({ value: t }))}
                onChange={(t) => setS("thickness", { by: "customer", value: t })}
              />
              {!stencil.thickness.value && <FieldError>Pick a stencil thickness.</FieldError>}
            </div>
          )}
        </div>
      </FieldRow>
      <ChipsRow id={ids("sprocess")} label="Stencil Process Type" value={stencil.processType} options={chips(STENCIL_PROCESS)} onChange={(v) => setS("processType", v)} />
      <ChipsRow id={ids("fiducials")} label="Fiducials" value={stencil.fiducials} options={chips(FIDUCIALS)} onChange={(v) => setS("fiducials", v)} />
      <FlagRow id={ids("sconfirm")} label="Confirm Production file" value={stencil.confirmFile} onChange={(v) => setS("confirmFile", v)} />
      <FieldRow label="Engrave Text" labelId={ids("engrave")}>
        <div className="flex flex-col gap-[12px]">
          <RadioChips labelledBy={ids("engrave")} value={yes(stencil.engrave !== null)} options={NO_YES} onChange={(v) => setS("engrave", v === "Yes" ? (stencil.engrave ?? "") : null)} />
          {stencil.engrave !== null && (
            <div className="flex flex-col gap-[6px]">
              <TextInput aria-label="Text to engrave" placeholder="Text to engrave" value={stencil.engrave} invalid={engraveBad} maxLength={40} onValueChange={(v) => setS("engrave", v)} containerClassName="w-full max-w-[360px]" />
              {engraveBad && <FieldError>Type the text to engrave.</FieldError>}
            </div>
          )}
        </div>
      </FieldRow>
      <ChipsRow id={ids("package")} label="Package Box" value={stencil.packageBox} options={chips(PACKAGE_BOX)} onChange={(v) => setS("packageBox", v)} />
      <div className="flex flex-col gap-[8px]">
        <label htmlFor={ids("sremark")} className={LABEL}>
          Remark Stencil (optional)
        </label>
        <Textarea id={ids("sremark")} value={stencil.remark} onValueChange={(v) => setS("remark", v)} placeholder="Describe your Request" rows={4} />
      </div>
      <div className="flex flex-col gap-[6px]">
        <p className={cn("m-0", LABEL)}>Note:</p>
        {STENCIL_NOTES.map((n) => (
          <p key={n} className="m-0 text-md leading-md text-text-secondary">
            {n}
          </p>
        ))}
      </div>
    </>
  );
}

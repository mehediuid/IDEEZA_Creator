"use client";

// PCB Details' form parts, all from the design system and its tokens:
// - FieldRow: the label column (200 px) beside the control, the label over it on a narrow form
//   (the form card is its own container, so this follows the card, not the window). The label is
//   the DS input label (text md, input-label ink), as SelectMenu and TextInput draw theirs.
// - RadioChips: every pick-one field of the form (B12–B31) as the shared ChoiceChips.
// - SectionHead: a section's heading ("PCB Specifications") after an A24 Divider, with what the
//   Figma puts on its right (a helper line, Assembly Details, a switch). It sits on the card's own
//   surface: on a grey band the DS Toggle's off track is the band's colour in the dark theme and
//   only its knob showed.
// - HelpNote: the DS Link (A03, brand) as a button that opens a short note in place.
// - FieldError: the DS input error line.

import * as React from "react";
import { Divider, linkVariants } from "@/components/ideeza";
import { InfoTip } from "@/components/projects/editions/create-dialog";
import { cn } from "@/lib/utils";
import { ChoiceChips, type ChipOption } from "../choice-chips";

export { Hint, NO_YES, TAP, yes, type ChipOption } from "../choice-chips";

/** The forms' sticky bar on a phone (U32: the estimate and the page's main action), drawn as
 *  Select Manufacturer's; gone from 720 px, where Charge Details sits beside the form. */
export const PHONE_BAR =
  "sticky bottom-[16px] z-10 mt-[16px] flex items-center justify-between gap-[12px] rounded-xl border border-solid border-border bg-bg-surface px-[16px] py-[12px] shadow-2 min-[720px]:hidden";

/** The PCB Qty and Qty helper (UX study U5): the draft's one quantity is set on Manufacturing Details. */
export const SAME_QTY = "Same quantity for every part · change it on Manufacturing Details";

/** The DS input label: text md in the input-label ink. */
export const LABEL = "text-md leading-md text-[color:var(--color-input-label)]";

// ─────────────────────────── a field row ───────────────────────────

export function FieldRow({
  label,
  labelId,
  htmlFor,
  extra,
  children,
  className,
}: {
  label: React.ReactNode;
  /** The id a radio group or a select points at for its name. */
  labelId?: string;
  /** A text box's id: the label is then a real <label>. */
  htmlFor?: string;
  /** Beside the label (the ⓘ of Base Material). */
  extra?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("grid grid-cols-1 items-start gap-[8px] [@container(min-width:560px)]:grid-cols-[200px_minmax(0,1fr)] [@container(min-width:560px)]:gap-[24px]", className)}>
      <div className="relative flex min-h-[20px] items-center gap-[6px] [@container(min-width:560px)]:min-h-[36px]">
        {htmlFor ? (
          <label id={labelId} htmlFor={htmlFor} className={LABEL}>
            {label}
          </label>
        ) : (
          <span id={labelId} className={LABEL}>
            {label}
          </span>
        )}
        {extra}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

// ─────────────────────────── radio chips ───────────────────────────

export function RadioChips({ labelledBy, value, options, onChange }: { labelledBy: string; value: string; options: readonly ChipOption[]; onChange: (value: string) => void }) {
  return <ChoiceChips labelledBy={labelledBy} value={value} options={options} onChange={onChange} />;
}

// ─────────────────────────── a section's heading ───────────────────────────

export function SectionHead({ title, titleId, helper, tip, children }: { title: string; titleId?: string; helper?: string; tip?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-[16px] pt-[8px]">
      <Divider />
      <div className="flex min-h-[36px] flex-wrap items-center gap-x-[12px] gap-y-[4px]">
        <h2 id={titleId} className="m-0 text-lg font-semibold leading-lg text-text-primary">
          {title}
        </h2>
        {tip && <FieldTip label={title} text={tip} />}
        {helper && <span className="min-w-0 text-sm leading-sm text-text-secondary">{helper}</span>}
        {children && <span className="ml-auto flex items-center gap-[12px]">{children}</span>}
      </div>
    </div>
  );
}

// ─────────────────────────── a field's tip (U6) ───────────────────────────

/** One plain sentence about a factory word, beside its label: the shared InfoTip (hover, focus,
 *  tap; Escape hides it). */
export function FieldTip({ label, text }: { label: string; text: string }) {
  return <InfoTip label={`What ${label} means`} text={text} wrap />;
}

// ─────────────────────────── a help note ───────────────────────────

/** A link that opens a short note in place (F10: "What's the difference?"). It sits in a wrapping
 *  row after the chips; the note takes the row's whole width under them. */
export function HelpNote({ label, lines }: { label: string; lines: readonly string[] }) {
  const [open, setOpen] = React.useState(false);
  const id = React.useId();
  return (
    <>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} className={cn(linkVariants({ color: "brand", size: "md" }), "self-center")}>
        {label}
      </button>
      {open && (
        <div id={id} className="flex basis-full flex-col gap-[6px] rounded-lg bg-bg-subtle px-[12px] py-[10px]">
          {lines.map((l) => (
            <p key={l} className="m-0 text-sm leading-sm text-text-secondary">
              {l}
            </p>
          ))}
        </div>
      )}
    </>
  );
}

// ─────────────────────────── an error line ───────────────────────────

/** The DS input error line (SelectMenu's): text sm in the input-error ink. */
export function FieldError({ children }: { children: React.ReactNode }) {
  return <p className="m-0 text-sm leading-xs text-[color:var(--color-input-error-text)]">{children}</p>;
}

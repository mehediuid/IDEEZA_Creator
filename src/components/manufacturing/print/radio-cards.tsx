"use client";

// A pick-one row of 3D Details (C03–C06), drawn as the Figma draws it: the field's name on the
// left (the DS input label), then the shared ChoiceChips as equal cells — the same chip, Radio and
// states as PCB Details. Below a 720 px page container the name sits over the cards.

import * as React from "react";
import { ChoiceChips } from "../choice-chips";

export type CardChoice = { value: string; label?: string; swatch?: string; off?: string };

/** The label column and the field beside it, as every row of the form is laid out. */
export function FieldRow({ label, labelId, htmlFor, children }: { label: React.ReactNode; labelId: string; htmlFor?: string; children: React.ReactNode }) {
  const Tag = htmlFor ? "label" : "span";
  return (
    <div className="grid grid-cols-1 items-start gap-[8px] [@container(min-width:720px)]:grid-cols-[160px_minmax(0,1fr)] [@container(min-width:720px)]:gap-[16px]">
      <Tag id={labelId} {...(htmlFor ? { htmlFor } : null)} className="text-md leading-md text-[color:var(--color-input-label)] [@container(min-width:720px)]:pt-[8px]">
        {label}
      </Tag>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function RadioCards({
  label,
  choices,
  value,
  onChange,
  wide = false,
  helper,
}: {
  label: string;
  choices: readonly CardChoice[];
  value: string;
  onChange: (v: string) => void;
  /** Two cards that share the row (Surface Finish's Yes / No). */
  wide?: boolean;
  /** One line under the cards (U6: "Not sure? Keep the default…"). */
  helper?: string;
}) {
  const labelId = React.useId();
  return (
    <FieldRow label={label} labelId={labelId}>
      <ChoiceChips labelledBy={labelId} value={value} options={choices} onChange={onChange} layout={wide ? "pair" : "grid"} />
      {helper && <p className="m-0 mt-[8px] text-sm leading-sm text-[color:var(--color-input-helper)]">{helper}</p>}
    </FieldRow>
  );
}

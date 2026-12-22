"use client";

// A picture upload for the Presell forms (the Figma's "Image" row in Create Presell Campaign, 12873:227960:
// the label with "(File type: jpg, png)" under it, "Choose Image" on the right, then each picture as a
// 116 px tile with a trash button on it). A picture is shrunk to a JPEG of at most 1280 px and kept in this
// browser with the record (Prototype only: there is no file server). Choose Image is held, with why, once
// the field holds as many pictures as it may.

import * as React from "react";
import { Delete02Icon, Upload04Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, IconButton } from "@/components/ideeza";
import { shrink } from "@/components/manufacturing/orders/dispute-files";
import { cn } from "@/lib/utils";
import { HELD, TAP } from "./presell-parts";

const ACCEPT = ".jpg,.jpeg,.png,image/jpeg,image/png";
const isPicture = (f: File) => /^image\/(png|jpe?g)$/.test(f.type) || /\.(png|jpe?g)$/i.test(f.name);

export function PictureField({
  id,
  label,
  pictures,
  max,
  onChange,
  error,
  nameOf,
  hint,
}: {
  id: string;
  label: string;
  pictures: readonly string[];
  max: number;
  onChange: (next: string[]) => void;
  error?: string;
  /** What each tile is, for its alt text and its trash button ("Picture 2"). */
  nameOf: (i: number) => string;
  /** The line under the tiles while nothing is wrong. */
  hint: string;
}) {
  const input = React.useRef<HTMLInputElement>(null);
  const [problem, setProblem] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const full = pictures.length >= max;
  const heldWords = full ? (max === 1 ? "Remove the picture to choose another." : `Up to ${max} pictures. Remove one to add another.`) : null;

  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    setProblem(null);
    const room = max - pictures.length;
    const picked = Array.from(files);
    const refused = picked.filter((f) => !isPicture(f));
    const next: string[] = [];
    for (const f of picked.filter(isPicture).slice(0, room)) {
      const url = await shrink(f);
      if (url) next.push(url);
      else refused.push(f);
    }
    setBusy(false);
    if (next.length) onChange([...pictures, ...next]);
    if (refused.length) setProblem(`${refused.map((f) => f.name).join(", ")} ${refused.length === 1 ? "isn't" : "aren't"} a jpg or png picture.`);
    else if (picked.filter(isPicture).length > room) setProblem(`Only ${room} more ${room === 1 ? "picture fits" : "pictures fit"}: up to ${max}.`);
  };

  const helpId = `${id}-help`;
  const says = error ?? problem;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span id={`${id}-label`} className="text-md leading-md text-[color:var(--color-input-label)]">
            {label}
          </span>
          <span className="text-sm leading-sm text-[color:var(--color-input-helper)]">(File type: jpg, png)</span>
        </div>
        <Button
          id={id}
          type="button"
          hierarchy="secondary"
          size="md"
          className={cn(TAP, HELD)}
          iconLeading={<Icon icon={Upload04Icon} size={16} />}
          aria-disabled={full || busy || undefined}
          aria-describedby={helpId}
          onClick={() => !full && !busy && input.current?.click()}
        >
          {busy ? "Adding…" : "Choose Image"}
        </Button>
        <input
          ref={input}
          id={`${id}-file`}
          type="file"
          accept={ACCEPT}
          multiple={max > 1}
          tabIndex={-1}
          aria-labelledby={`${id}-label`}
          className="sr-only"
          onChange={(e) => {
            void add(e.target.files);
            e.target.value = "";
          }}
        />
      </div>
      {pictures.length > 0 && (
        <ul role="list" aria-labelledby={`${id}-label`} className="m-0 flex list-none flex-wrap gap-4 p-0">
          {pictures.map((src, i) => (
            <li key={`${i}:${src.slice(-24)}`} className="relative size-[116px] overflow-hidden rounded-lg border border-solid border-border-subtle bg-bg-subtle">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={nameOf(i)} className="size-full object-cover" />
              <IconButton
                type="button"
                hierarchy="secondary"
                size="sm"
                icon={<Icon icon={Delete02Icon} size={16} />}
                aria-label={`Remove ${nameOf(i).toLowerCase()}`}
                className="absolute right-2 top-2"
                onClick={() => {
                  setProblem(null);
                  onChange(pictures.filter((_, j) => j !== i));
                }}
              />
            </li>
          ))}
        </ul>
      )}
      <span
        id={helpId}
        role={says ? "alert" : undefined}
        className={cn("text-sm leading-sm", says ? "text-[color:var(--color-input-error-text)]" : "text-[color:var(--color-input-helper)]")}
      >
        {says ?? heldWords ?? hint}
      </span>
    </div>
  );
}

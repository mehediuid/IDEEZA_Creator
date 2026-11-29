"use client";

// The ⓘ beside Base Material (B12, D9): the picked material's card in a DS Popover — its name,
// "Recommended" for FR-4, what it is, Tg, Dk, Rigidity, Typical use, Relative cost, Lead time impact
// and the advice line. It opens on click (a tap on a phone), closes on Escape, a click outside or
// a second click. Anchored under the label cell, so it stays inside a phone's width.

import * as React from "react";
import { InformationCircleIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Popover } from "@/components/ideeza";
import { BASE_MATERIAL_FACTS } from "@/lib/manufacturing/catalog";
import { cn } from "@/lib/utils";
import { TAP } from "./fields";

export function MaterialInfo({ material }: { material: string }) {
  const facts = BASE_MATERIAL_FACTS[material];
  const [open, setOpen] = React.useState(false);
  const [arrow, setArrow] = React.useState<number | null>(null);
  const wrapRef = React.useRef<HTMLDivElement>(null);
  const buttonRef = React.useRef<HTMLButtonElement>(null);
  const id = React.useId();

  React.useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  React.useLayoutEffect(() => {
    const b = buttonRef.current;
    if (open && b) setArrow(b.offsetLeft + b.offsetWidth / 2 - 6);
  }, [open]);

  if (!facts) return null;
  return (
    <div ref={wrapRef} className="contents">
      <button
        ref={buttonRef}
        type="button"
        aria-label={`About ${facts.name}`}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && open) {
            e.preventDefault();
            e.stopPropagation();
            setOpen(false);
          }
        }}
        className={cn(
          "inline-flex size-[24px] shrink-0 items-center justify-center rounded-full text-text-tertiary outline-none transition-colors duration-fast hover:bg-bg-subtle hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus",
          TAP,
          "[@media(pointer:coarse)]:size-[var(--touch-min)]",
        )}
      >
        <Icon icon={InformationCircleIcon} size={18} />
      </button>
      {open && (
        <Popover
          id={id}
          role="dialog"
          aria-label={`${facts.name} facts`}
          placement="bottom"
          arrowOffset={arrow}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              setOpen(false);
              buttonRef.current?.focus();
            }
          }}
          title={
            <span className="flex items-center justify-between gap-[8px]">
              <span className="font-semibold">{facts.name}</span>
              {facts.recommended && <Badge tone="brand">Recommended</Badge>}
            </span>
          }
          className="absolute left-0 top-full z-popover mt-[8px]"
        >
          <div className="flex flex-col gap-[10px]">
            <p className="m-0 text-sm leading-sm text-text-secondary">{facts.subtitle}</p>
            <dl className="m-0 flex flex-col gap-[6px] border-t border-solid border-border-subtle pt-[10px]">
              {facts.rows.map(([k, v]) => (
                <div key={k} className="flex items-baseline justify-between gap-[12px]">
                  <dt className="text-sm leading-sm text-text-tertiary">{k}</dt>
                  <dd className="m-0 text-right text-sm font-medium leading-sm text-text-primary">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="m-0 rounded-lg bg-bg-subtle px-[12px] py-[8px] text-sm leading-sm text-text-secondary">{facts.advice}</p>
          </div>
        </Popover>
      )}
    </div>
  );
}

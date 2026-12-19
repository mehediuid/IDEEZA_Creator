"use client";

// Select Manufacturer's four filters (D01): Capability · Lead Time · Region · Certification, each a
// dropdown chip as drawn. Capability, Region and Certification pick any number (the list keeps
// manufacturers that match all capabilities, and any region or certification picked — rules in
// manufacturers.ts matchesFilters); Lead Time picks one ("Up to 7 days") or Any. The chip names
// its filter, and how many are picked once it narrows the list, tinted while it does.
//
// The trigger and panel are the Blog toolbar's filter chip and floating panel (popover.ts: the DS
// Menu's surface, portalled, clamped, never clipped). A multi-pick panel stays open while you tick;
// Clear empties it. Keyboard: Enter, Space or ↓ opens on the first row; ↑ ↓ Home End move; Space
// or Enter ticks; Escape closes back to the chip; Tab closes it and moves on.

import * as React from "react";
import { createPortal } from "react-dom";
import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Checkbox, Radio } from "@/components/ideeza";
import { PANEL, TRIGGER, TRIGGER_IDLE, TRIGGER_ON, useAnchoredPanel } from "@/components/blog/list/popover";
import { cn } from "@/lib/utils";

const ROW =
  "flex w-full shrink-0 cursor-pointer items-center gap-6 rounded-md px-6 py-5 text-left text-md font-medium leading-md text-text-primary outline-none transition-colors duration-fast motion-reduce:transition-none focus:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus [@media(pointer:coarse)]:min-h-[var(--touch-min)]";

type Props =
  | { name: string; mode: "many"; options: readonly string[]; value: readonly string[]; onChange: (v: string[]) => void }
  | {
      name: string;
      mode: "one";
      options: readonly string[];
      anyLabel: string;
      value: string | null;
      onChange: (v: string | null) => void;
      /** The chip's words once one is picked (default: the pick itself), e.g. "Type · Receive". */
      pickedLabel?: (v: string) => string;
    };

export function FilterMenu(props: Props) {
  const { name } = props;
  const panelId = React.useId();
  const [open, setOpen] = React.useState(false);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const rowRefs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const focusFirst = React.useRef(false);

  const count = props.mode === "many" ? props.value.length : props.value ? 1 : 0;
  const label = props.mode === "one" && props.value ? (props.pickedLabel?.(props.value) ?? props.value) : count ? `${name} · ${count}` : name;

  const close = React.useCallback((restoreFocus: boolean) => {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus({ preventScroll: true });
  }, []);
  useAnchoredPanel({ open, triggerRef, panelRef, align: "start", onDismiss: close });

  React.useLayoutEffect(() => {
    if (!open || !focusFirst.current) return;
    focusFirst.current = false;
    rowRefs.current[0]?.focus({ preventScroll: true });
  }, [open]);

  const rows: { key: string; label: string; on: boolean; value: string | null }[] =
    props.mode === "many"
      ? props.options.map((o) => ({ key: o, label: o, on: props.value.includes(o), value: o }))
      : [null, ...props.options].map((o) => ({ key: o ?? "any", label: o ?? props.anyLabel, on: props.value === o, value: o }));

  const choose = (value: string | null) => {
    if (props.mode === "many") {
      if (value === null) return;
      props.onChange(props.value.includes(value) ? props.value.filter((x) => x !== value) : [...props.value, value]);
      return;
    }
    props.onChange(value);
    close(true);
  };

  const onRowKey = (e: React.KeyboardEvent, i: number) => {
    const n = rows.length + (props.mode === "many" ? 1 : 0);
    const to = e.key === "ArrowDown" ? (i + 1) % n : e.key === "ArrowUp" ? (i - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : null;
    if (to !== null) {
      e.preventDefault();
      rowRefs.current[to]?.focus({ preventScroll: true });
    } else if (e.key === "Escape") {
      e.preventDefault();
      close(true);
    } else if (e.key === "Tab") close(false);
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={count ? `${name}: ${count} picked` : name}
        onClick={() => {
          focusFirst.current = true;
          setOpen((o) => !o);
        }}
        onKeyDown={(e) => {
          if (open || e.key !== "ArrowDown") return;
          e.preventDefault();
          focusFirst.current = true;
          setOpen(true);
        }}
        className={cn(TRIGGER, count ? TRIGGER_ON : TRIGGER_IDLE, "min-h-[40px] py-4")}
      >
        <span className="truncate">{label}</span>
        <Icon icon={ArrowDown01Icon} size={16} className="shrink-0" />
      </button>
      {open
        ? createPortal(
            <div ref={panelRef} id={panelId} role="menu" aria-label={name} className={cn(PANEL, "flex w-max min-w-[240px] max-w-[calc(100vw-16px)] flex-col gap-1 p-2")}>
              {rows.map((r, i) => (
                <button
                  key={r.key}
                  ref={(el) => {
                    rowRefs.current[i] = el;
                  }}
                  type="button"
                  role={props.mode === "many" ? "menuitemcheckbox" : "menuitemradio"}
                  aria-checked={r.on}
                  tabIndex={-1}
                  onClick={() => choose(r.value)}
                  onKeyDown={(e) => onRowKey(e, i)}
                  onPointerMove={(e) => {
                    if (document.activeElement !== e.currentTarget) e.currentTarget.focus({ preventScroll: true });
                  }}
                  className={ROW}
                >
                  {props.mode === "many" ? <Checkbox checked={r.on} decorative size="sm" /> : <Radio checked={r.on} decorative size="sm" />}
                  <span className="min-w-0 flex-1">{r.label}</span>
                </button>
              ))}
              {props.mode === "many" && (
                <div className="mt-1 border-t border-solid border-border-subtle pt-1">
                  <button
                    ref={(el) => {
                      rowRefs.current[rows.length] = el;
                    }}
                    type="button"
                    tabIndex={-1}
                    aria-disabled={count === 0 || undefined}
                    onClick={() => {
                      if (count) props.onChange([]);
                    }}
                    onKeyDown={(e) => onRowKey(e, rows.length)}
                    className={cn(ROW, "aria-disabled:cursor-not-allowed aria-disabled:text-text-disabled")}
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

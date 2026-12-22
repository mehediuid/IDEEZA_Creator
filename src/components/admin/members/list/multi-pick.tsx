"use client";

// Add New Member's Department for a Super Technician or Technician (Figma part C frames 20/21, 23/24): pick
// several, each picked one a removable chip in the field. In the panel's parts: the field is the DS
// SelectMenu's bordered box holding DS Tags with their ✕, the button at its end opens the Blog toolbar's
// floating panel (popover.ts: portalled, clamped, never clipped) with a DS Checkbox per row, as the
// Select Manufacturer filters do. Keyboard: Enter, Space or ↓ opens on the first row; ↑ ↓ Home End move;
// Space or Enter ticks; Escape closes back to the button.

import * as React from "react";
import { createPortal } from "react-dom";
import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Checkbox, Tag } from "@/components/ideeza";
import { PANEL, useAnchoredPanel } from "@/components/blog/list/popover";
import { cn } from "@/lib/utils";

const ROW =
  "flex w-full shrink-0 cursor-pointer items-center gap-6 rounded-md px-6 py-5 text-left text-md font-medium leading-md text-text-primary outline-none transition-colors duration-fast motion-reduce:transition-none focus:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus [@media(pointer:coarse)]:min-h-[var(--touch-min)]";

export function MultiPick({
  label,
  options,
  value,
  onChange,
  placeholder,
  error,
  disabled,
}: {
  label: string;
  options: readonly string[];
  value: readonly string[];
  onChange: (v: string[]) => void;
  placeholder: string;
  error?: string;
  disabled?: boolean;
}) {
  const uid = React.useId();
  const [open, setOpen] = React.useState(false);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const rowRefs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const focusFirst = React.useRef(false);

  const close = React.useCallback((restore: boolean) => {
    setOpen(false);
    if (restore) triggerRef.current?.focus({ preventScroll: true });
  }, []);
  useAnchoredPanel({ open, triggerRef, panelRef, align: "end", onDismiss: close });
  React.useLayoutEffect(() => {
    if (!open || !focusFirst.current) return;
    focusFirst.current = false;
    rowRefs.current[0]?.focus({ preventScroll: true });
  }, [open]);

  const toggle = (o: string) => onChange(value.includes(o) ? value.filter((x) => x !== o) : options.filter((x) => x === o || value.includes(x)));
  const onRowKey = (e: React.KeyboardEvent, i: number) => {
    const n = options.length;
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
    <div className="flex flex-col gap-2">
      <span id={`${uid}-label`} className="w-fit text-md leading-md text-[color:var(--color-input-label)]">
        {label}
      </span>
      <div
        className={cn(
          "flex min-h-[40px] items-center gap-3 rounded-lg border border-solid bg-[var(--color-input-bg)] py-2 pl-4 pr-2",
          error ? "border-[var(--color-input-border-error)]" : "border-[var(--color-input-border)]",
          disabled && "opacity-[var(--opacity-disabled)]",
        )}
      >
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          {value.length === 0 ? (
            <span className="px-2 text-md leading-md text-[color:var(--color-input-placeholder)]">{placeholder}</span>
          ) : (
            value.map((v) => (
              <Tag key={v} size="md" onDismiss={() => onChange(value.filter((x) => x !== v))} dismissLabel={`Remove ${v}`} disabled={disabled}>
                {v}
              </Tag>
            ))
          )}
        </div>
        <button
          ref={triggerRef}
          type="button"
          disabled={disabled}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={open ? `${uid}-panel` : undefined}
          aria-labelledby={`${uid}-label`}
          aria-describedby={error ? `${uid}-err` : undefined}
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
          className="inline-flex size-[32px] shrink-0 cursor-pointer items-center justify-center rounded-md text-text-secondary outline-none hover:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-border-focus disabled:cursor-not-allowed max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
        >
          <Icon icon={ArrowDown01Icon} size={16} />
        </button>
      </div>
      {error && (
        <span id={`${uid}-err`} className="text-sm leading-sm text-[color:var(--color-input-error-text)]">
          {error}
        </span>
      )}
      {open
        ? createPortal(
            <div
              ref={panelRef}
              id={`${uid}-panel`}
              role="menu"
              aria-label={label}
              className={cn(PANEL, "flex w-max min-w-[220px] max-w-[calc(100vw-16px)] flex-col gap-1 p-2")}
            >
              {options.map((o, i) => (
                <button
                  key={o}
                  ref={(el) => {
                    rowRefs.current[i] = el;
                  }}
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={value.includes(o)}
                  tabIndex={-1}
                  onClick={() => toggle(o)}
                  onKeyDown={(e) => onRowKey(e, i)}
                  onPointerMove={(e) => {
                    if (document.activeElement !== e.currentTarget) e.currentTarget.focus({ preventScroll: true });
                  }}
                  className={ROW}
                >
                  <Checkbox checked={value.includes(o)} decorative size="sm" />
                  <span className="min-w-0 flex-1">{o}</span>
                </button>
              ))}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

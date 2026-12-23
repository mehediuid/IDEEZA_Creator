"use client";

// Email's small shared parts: the tooltip on an icon (the Figma's "Refresh", "Edit", "Move to Inbox",
// "Delete Permanently"), the Trash tag of a mail's folder, a file chip (the Figma's DOC blue · PDF red ·
// XLS green tiles, in the DS's icon colours), the person / group mark before a name, and the By Date
// calendar (one day, the panel's calendar look).

import * as React from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Cancel01Icon,
  Doc01Icon,
  Download04Icon,
  File02Icon,
  Image01Icon,
  Pdf01Icon,
  UserGroupIcon,
  UserIcon,
  Xls01Icon,
} from "@hugeicons/core-free-icons";
import { Icon, type IconValue } from "@/components/dashboard/icon";
import { Badge, Button, Checkbox, IconButton, Tooltip, iconButtonVariants, type BadgeTone } from "@/components/ideeza";
import { PANEL, useAnchoredPanel } from "@/components/blog/list/popover";
import { addDays, addMonths, monthGrid, monthOf, sameMonth, shiftMonth, weekEnd, weekStart, WEEKDAYS, type DayKey, type Month } from "@/lib/blog/date-range";
import { fileKindOf, sizeWords, type Box, type FileKind, type MailFile } from "@/lib/admin/email";
import { cn } from "@/lib/utils";

export const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
export const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";
/** An icon button grown to the touch size on a phone and a coarse pointer. */
export const TAP_SQUARE = "max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]";

/** A tooltip over its one child, shown on hover and keyboard focus (the label is the child's own name). */
export function Tip({ label, children, side = "top", className }: { label: string; children: React.ReactNode; side?: "top" | "bottom"; className?: string }) {
  return (
    <span className={cn("group/tip relative inline-flex", className)}>
      {children}
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute left-1/2 z-popover hidden -translate-x-1/2 [@media(hover:hover)]:group-hover/tip:flex group-has-[:focus-visible]/tip:flex",
          side === "top" ? "bottom-full mb-1" : "top-full mt-1 [&>span]:flex-col-reverse [&_svg]:rotate-180",
        )}
      >
        <Tooltip label={label} />
      </span>
    </span>
  );
}

/** An icon button with its tooltip (the Figma's "Refresh", "Edit", "Move to Inbox", "Delete Permanently"). */
export function TipIcon({
  icon,
  label,
  onClick,
  size = "sm",
  side,
}: {
  icon: IconValue;
  label: string;
  onClick: () => void;
  size?: "sm" | "md";
  side?: "top" | "bottom";
}) {
  return (
    <Tip label={label} side={side}>
      <IconButton
        type="button"
        hierarchy="ghost"
        size={size}
        aria-label={label}
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
        icon={<Icon icon={icon} size={size === "sm" ? 16 : 20} />}
        className={cn("text-text-secondary hover:text-text-primary", TAP_SQUARE)}
      />
    </Tip>
  );
}

/** Trash's tag of the folder a mail came from: Inbox brand, Draft warning, Sent success (the Figma's). */
const BOX_TONE: Record<Box, BadgeTone> = { inbox: "brand", draft: "warning", sent: "success" };
const BOX_WORD: Record<Box, string> = { inbox: "Inbox", draft: "Draft", sent: "Sent" };
export const BoxTag = ({ box }: { box: Box }) => <Badge tone={BOX_TONE[box]}>{BOX_WORD[box]}</Badge>;

/** The person or two-people mark before a name, in the name's own ink. */
export function PartyMark({ group }: { group: boolean }) {
  return (
    <span aria-hidden className="inline-flex shrink-0">
      <Icon icon={group ? UserGroupIcon : UserIcon} size={16} />
    </span>
  );
}

export const GroupBadge = () => <Badge tone="brand">Group</Badge>;

const KIND_ICON: Record<FileKind, { icon: IconValue; tone: string; word: string }> = {
  doc: { icon: Doc01Icon, tone: "text-badge-blue-text", word: "Word document" },
  pdf: { icon: Pdf01Icon, tone: "text-text-error", word: "PDF" },
  sheet: { icon: Xls01Icon, tone: "text-text-success", word: "Spreadsheet" },
  image: { icon: Image01Icon, tone: "text-text-brand", word: "Picture" },
  other: { icon: File02Icon, tone: "text-text-secondary", word: "File" },
};

/** A file of a mail (a12, b22): kind, name, size on a grey tile. `onRemove` while writing (✕); reading,
 *  a file this browser kept downloads. */
export function FileChip({ file, onRemove, className }: { file: MailFile; onRemove?: () => void; className?: string }) {
  const k = KIND_ICON[fileKindOf(file.name)];
  return (
    <span className={cn("flex min-w-0 items-center gap-6 rounded-lg bg-bg-subtle px-6 py-4", className)}>
      <span aria-hidden className={cn("inline-flex shrink-0", k.tone)}>
        <Icon icon={k.icon} size={24} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-md font-medium leading-md text-text-primary" title={file.name}>
          {file.name}
        </span>
        <span className="text-sm leading-sm text-text-secondary">
          <span className="sr-only">{k.word}, </span>
          {sizeWords(file.size)}
        </span>
      </span>
      {onRemove ? (
        <IconButton
          type="button"
          hierarchy="ghost"
          size="sm"
          aria-label={`Remove ${file.name}`}
          onClick={onRemove}
          icon={<Icon icon={Cancel01Icon} size={16} />}
          className={TAP_SQUARE}
        />
      ) : file.url ? (
        <a href={file.url} download={file.name} aria-label={`Download ${file.name}`} className={cn(iconButtonVariants({ hierarchy: "ghost", size: "sm" }), TAP_SQUARE)}>
          <Icon icon={Download04Icon} size={16} />
        </a>
      ) : null}
    </span>
  );
}

export function FileGrid({ files, onRemove, columns = 2 }: { files: readonly MailFile[]; onRemove?: (i: number) => void; columns?: 2 | 3 }) {
  return (
    <div className="[container-type:inline-size]">
      <ul
        className={cn(
          "m-0 grid list-none grid-cols-1 gap-4 p-0 [@container(min-width:480px)]:grid-cols-2",
          columns === 3 && "[@container(min-width:720px)]:grid-cols-3",
        )}
      >
        {files.map((f, i) => (
          <li key={`${f.name}-${i}`} className="min-w-0">
            <FileChip file={f} onRemove={onRemove ? () => onRemove(i) : undefined} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A mail's files while writing it (the composer, Forward: b10, a17): one full-width grey row each,
 *  "name (size)" and ✕. */
export function FileRows({ files, onRemove }: { files: readonly MailFile[]; onRemove: (i: number) => void }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label="Attached files">
      {files.map((f, i) => (
        <li key={`${f.name}-${i}`} className="flex min-w-0 items-center gap-4 rounded-md bg-bg-subtle py-1 pl-8 pr-2">
          <span className="min-w-0 flex-1 truncate text-md leading-md text-text-primary" title={f.name}>
            {f.name} ({sizeWords(f.size)})
          </span>
          <IconButton
            type="button"
            hierarchy="ghost"
            size="sm"
            aria-label={`Remove ${f.name}`}
            onClick={() => onRemove(i)}
            icon={<Icon icon={Cancel01Icon} size={16} />}
            className={TAP_SQUARE}
          />
        </li>
      ))}
    </ul>
  );
}

// ── By Date: a one-day calendar ──────────────────────────────────────────────

const dayLabel = (k: DayKey) => new Date(`${k}T00:00:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const FOCUSABLE = 'button:not([disabled]):not([tabindex="-1"])';

/** The panel's calendar for one day under `anchorRef`: ‹ month ›, Monday first, the day picked in the
 *  brand. Arrows move a day / week, Home End the week's ends, Page Up / Down a month, Enter picks, Escape
 *  closes. Days after `max` can't be picked. */
export function DayPicker({
  anchorRef,
  value,
  max,
  onPick,
  onClose,
}: {
  anchorRef: React.RefObject<HTMLElement | null>;
  value: DayKey;
  max: DayKey;
  onPick: (d: DayKey) => void;
  onClose: (restore: boolean) => void;
}) {
  const monthId = React.useId();
  const panelRef = React.useRef<HTMLDivElement>(null);
  const [view, setView] = React.useState<Month>(() => monthOf(value));
  const [focusDay, setFocusDay] = React.useState<DayKey>(value);
  const follow = React.useRef(true);
  useAnchoredPanel({ open: true, triggerRef: anchorRef, panelRef, align: "end", onDismiss: onClose, remeasure: view });

  React.useLayoutEffect(() => {
    if (!follow.current) return;
    follow.current = false;
    panelRef.current?.querySelector<HTMLElement>(`[data-day="${focusDay}"]`)?.focus({ preventScroll: true });
  }, [focusDay, view]);

  const clamp = (k: DayKey) => (k > max ? max : k);
  const moveTo = (k: DayKey) => {
    const c = clamp(k);
    follow.current = true;
    setFocusDay(c);
    if (!sameMonth(c, view)) setView(monthOf(c));
  };
  const maxMonth = monthOf(max);
  const canNext = view.year < maxMonth.year || (view.year === maxMonth.year && view.month < maxMonth.month);
  const turn = (n: number) => {
    setView((v) => shiftMonth(v, n));
    setFocusDay((k) => clamp(addMonths(k, n)));
  };
  const onGridKey = (e: React.KeyboardEvent) => {
    const step: Record<string, (k: DayKey) => DayKey> = {
      ArrowLeft: (k) => addDays(k, -1),
      ArrowRight: (k) => addDays(k, 1),
      ArrowUp: (k) => addDays(k, -7),
      ArrowDown: (k) => addDays(k, 7),
      Home: weekStart,
      End: weekEnd,
      PageUp: (k) => addMonths(k, -1),
      PageDown: (k) => addMonths(k, 1),
    };
    const go = step[e.key];
    if (!go) return;
    e.preventDefault();
    moveTo(go(focusDay));
  };
  const onPanelKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onClose(true);
      return;
    }
    if (e.key !== "Tab") return;
    const items = Array.from(panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    if (!items.length) return;
    const at = items.indexOf(document.activeElement as HTMLElement);
    if (e.shiftKey && at <= 0) {
      e.preventDefault();
      items[items.length - 1].focus();
    } else if (!e.shiftKey && at === items.length - 1) {
      e.preventDefault();
      items[0].focus();
    }
  };
  const heading = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric" }).format(new Date(view.year, view.month, 1));
  if (typeof document === "undefined") return null;
  return createPortal(
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="true"
      aria-label="Pick a day"
      onKeyDown={onPanelKey}
      className={cn(PANEL, "flex w-[320px] max-w-[calc(100vw-16px)] flex-col gap-4 p-8")}
    >
      <div className="flex items-center justify-between gap-4 border-0 border-b border-solid border-border-subtle pb-6">
        <IconButton
          type="button"
          hierarchy="secondary"
          size="md"
          aria-label="Previous month"
          onClick={() => turn(-1)}
          icon={<Icon icon={ArrowLeft01Icon} size={16} />}
        />
        <p id={monthId} aria-live="polite" className="m-0 text-md font-medium leading-md text-text-primary">
          {heading}
        </p>
        <IconButton
          type="button"
          hierarchy="secondary"
          size="md"
          aria-label={canNext ? "Next month" : "Next month: nothing after this"}
          aria-disabled={canNext ? undefined : true}
          onClick={() => canNext && turn(1)}
          icon={<Icon icon={ArrowRight01Icon} size={16} />}
          className={HELD}
        />
      </div>
      <table role="grid" aria-labelledby={monthId} onKeyDown={onGridKey} className="w-full table-fixed border-separate border-spacing-0">
        <thead>
          <tr>
            {WEEKDAYS.map((d, i) => (
              <th key={i} scope="col" abbr={d.name} aria-label={d.name} className="h-[36px] p-0 text-center text-md font-regular leading-md text-text-tertiary">
                {d.short}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {monthGrid(view).map((week) => (
            <tr key={week[0].key}>
              {week.map((d) => {
                const k = d.key;
                const picked = k === value;
                const out = k > max;
                return (
                  <td key={k} role="gridcell" aria-selected={picked} className="p-0 py-1">
                    <Button
                      type="button"
                      hierarchy={picked ? "primary" : "ghost"}
                      size="md"
                      data-day={k}
                      tabIndex={k === focusDay ? 0 : -1}
                      aria-label={out ? `${dayLabel(k)}, after today` : dayLabel(k)}
                      aria-disabled={out ? true : undefined}
                      onClick={() => !out && onPick(k)}
                      onFocus={() => k !== focusDay && setFocusDay(k)}
                      className={cn(
                        "w-full px-0 font-regular tracking-normal tabular-nums [@media(pointer:coarse)]:h-[var(--touch-min)]",
                        !picked && !d.inMonth && "text-text-tertiary hover:text-text-tertiary",
                        HELD,
                      )}
                    >
                      {d.day}
                    </Button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>,
    document.body,
  );
}

/** A select box with its own name: a native checkbox (keyboard and form semantics come with it) drawn
 *  with the DS Checkbox, as the panel's CheckRow. */
export function SelectBox({ checked, indeterminate, onChange, label }: { checked: boolean; indeterminate?: boolean; onChange: () => void; label: string }) {
  const ref = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => {
    if (ref.current) ref.current.indeterminate = !!indeterminate;
  }, [indeterminate]);
  return (
    <label
      onClick={(e) => e.stopPropagation()}
      className="relative z-sticky inline-flex size-[32px] shrink-0 cursor-pointer items-center justify-center rounded-md has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-border-focus max-md:size-[var(--touch-min)]"
    >
      <input ref={ref} type="checkbox" checked={checked} onChange={onChange} aria-label={label} className="sr-only" />
      <Checkbox decorative size="sm" checked={checked} indeterminate={indeterminate} />
    </label>
  );
}

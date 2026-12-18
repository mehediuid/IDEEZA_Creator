"use client";

// The Dashboard's period controls (Figma Super Admin V2 › Dashboard(filter dorpdawon)):
//   • PeriodPill — the Dashboard's one period, in its header (owner 2026-12-13: one place for the
//     whole page, not a control on every card), naming the days shown ("January 1 – December 31,
//     2026"): Weekly · Monthly · Yearly · Date Range (the Figma's 255 × 150 menu, 2675:14827); Date
//     Range opens the Figma's calendar (2675:16696): ‹ month ›, Monday first, a band between the two
//     days picked. The first day picked starts the range, the second ends it, either order.
//   • usePeriodInAddress — the period kept in the page's address (?period=month, or ?from=…&to=…),
//     so a link opens on the same days and Back/reload keep them.
//   • ViewMenu — "User Activity ▾" / "User Fraud Cases ▾": which people the chart counts. A card's
//     own choice, not a period, so it stays on its card.
// They are the DS Menu; the calendar is the Blog filter's panel rules (popover.ts) and days
// (lib/blog/date-range.ts), drawn as the Figma draws this one.

import * as React from "react";
import { createPortal } from "react-dom";
import { ArrowDown01Icon, ArrowLeft01Icon, ArrowRight01Icon, Calendar03Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { IconButton, Menu } from "@/components/ideeza";
import { PANEL, useAnchoredPanel } from "@/components/blog/list/popover";
import {
  addDays,
  addMonths,
  dayKey,
  dayName,
  monthGrid,
  monthOf,
  ordered,
  pickDay,
  sameMonth,
  shiftMonth,
  weekEnd,
  weekStart,
  WEEKDAYS,
  type DayKey,
  type DayRange,
  type Month,
} from "@/lib/blog/date-range";
import { isPreset, rangeOf, rangeWords, type Period, type Preset, type Span } from "@/lib/admin/dashboard-data";
import { cn } from "@/lib/utils";

const SPAN_WORDS: Record<Span, string> = { week: "Weekly", month: "Monthly", year: "Yearly" };
const SPANS: Span[] = ["week", "month", "year"];

/** A row of the period menu. The Dashboard's are Weekly · Monthly · Yearly; Finance Analytics passes its
 *  Figma's Select Time list. */
export type PeriodChoice = { span: Span | Preset; label: string };
const DASHBOARD_CHOICES: readonly PeriodChoice[] = SPANS.map((s) => ({ span: s, label: SPAN_WORDS[s] }));

/** A quiet text trigger with a chevron that turns while its menu is open (the Figma's "Monthly ▾"). */
const TEXT_TRIGGER =
  "inline-flex min-h-[32px] items-center gap-2 rounded-md px-2 text-md font-regular leading-md text-text-primary outline-none transition-colors duration-fast hover:bg-bg-surface-raised focus-visible:ring-2 focus-visible:ring-border-focus [@media(pointer:coarse)]:min-h-[var(--touch-min)]";

function Chevron({ open }: { open: boolean }) {
  return (
    <span aria-hidden className={cn("text-[color:var(--color-icon-secondary)] transition-transform duration-fast", open && "rotate-180")}>
      <Icon icon={ArrowDown01Icon} size={20} />
    </span>
  );
}

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;

/** The period the address names, or the page's own to begin with (the Dashboard's year: the Figma draws
 *  January to December; the Journal's All dates). */
function periodFromAddress(search: string, fallback: Period["span"] = "year"): Period {
  const q = new URLSearchParams(search);
  const span = q.get("period");
  if (span === "week" || span === "month" || span === "year" || (span && isPreset(span))) return { span };
  const from = q.get("from");
  const to = q.get("to");
  if (from && to && DAY_KEY.test(from) && DAY_KEY.test(to)) return { span: "range", range: from <= to ? { from, to } : { from: to, to: from } };
  return { span: fallback === "range" ? "year" : fallback };
}

/** The Dashboard's one period, read from the page's address and written back to it (replacing the
 *  entry, so Back leaves the Dashboard rather than stepping through periods). Read in the first state:
 *  nothing drawn from it shows before the day is known on this device, so the server's page and the
 *  first draw here agree. */
export function usePeriodInAddress(fallback: Exclude<Period["span"], "range"> = "year"): [Period, (p: Period) => void] {
  const [period, setPeriod] = React.useState<Period>(() =>
    typeof window === "undefined" ? { span: fallback } : periodFromAddress(window.location.search, fallback),
  );
  const change = React.useCallback((p: Period) => {
    setPeriod(p);
    const url = new URL(window.location.href);
    for (const k of ["period", "from", "to"]) url.searchParams.delete(k);
    if (p.span === "range") {
      url.searchParams.set("from", p.range.from);
      url.searchParams.set("to", p.range.to);
    } else if (p.span !== fallback) url.searchParams.set("period", p.span);
    window.history.replaceState(window.history.state, "", url);
  }, [fallback]);
  return [period, change];
}

/** The address's words for a period ("?period=month", "?from=…&to=…", nothing for the year), so a link
 *  to another dashboard page keeps the period you picked. */
export function periodSearch(p: Period): string {
  if (p.span === "range") return `?${new URLSearchParams({ from: p.range.from, to: p.range.to })}`;
  return p.span === "year" ? "" : `?period=${p.span}`;
}

export function ViewMenu<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { id: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  const current = options.find((o) => o.id === value) ?? options[0];
  return (
    <Menu
      label={label}
      align="end"
      items={options.map((o) => ({ id: o.id, label: o.label, selected: o.id === value, onSelect: () => onChange(o.id) }))}
      trigger={(props, { open }) => (
        <button {...props} type="button" aria-label={`${label}: ${current.label}`} className={TEXT_TRIGGER}>
          {current.label}
          <Chevron open={open} />
        </button>
      )}
    />
  );
}

/** The pill (A07's field edge and fill, 36 tall) naming the days shown, its menu, and the calendar. */
export function PeriodPill({
  value,
  onChange,
  today,
  label,
  choices = DASHBOARD_CHOICES,
  rangeLabel = "Date Range",
  named = false,
  tall = false,
}: {
  value: Period;
  onChange: (p: Period) => void;
  today: DayKey;
  label: string;
  choices?: readonly PeriodChoice[];
  /** The last row's words: it opens the calendar. */
  rangeLabel?: string;
  /** The pill names the choice ("All dates", "Last week"), the days under the page's title (the
   *  Journal's Figma); a custom range still shows its days. */
  named?: boolean;
  /** 40 tall, beside the toolbar's 40 px filter chips (the Journal). */
  tall?: boolean;
}) {
  const anchorRef = React.useRef<HTMLSpanElement>(null);
  const [calendar, setCalendar] = React.useState(false);
  const days = rangeWords(rangeOf(value, today));
  const words = (named && value.span !== "range" && choices.find((c) => c.span === value.span)?.label) || days;
  const custom = value.span === "range" ? value.range : null;
  return (
    <>
      <span ref={anchorRef} className="inline-flex min-w-0">
        <Menu
          label={`${label}: period`}
          align="end"
          items={[
            ...choices.map((c) => ({ id: c.span, label: c.label, selected: value.span === c.span, onSelect: () => onChange({ span: c.span }) })),
            {
              id: "range",
              label: rangeLabel,
              selected: value.span === "range",
              hint: custom ? rangeWords(custom) : "Pick the days",
              onSelect: () => setCalendar(true),
            },
          ]}
          trigger={(props) => (
            <button
              {...props}
              type="button"
              aria-label={`${label}: ${words === days ? days : `${words}, ${days}`}, change the period`}
              className={cn(tall ? "h-[40px]" : "h-[36px]", "inline-flex min-w-0 items-center gap-3 rounded-lg border border-solid border-border bg-bg-surface px-5 text-md font-regular leading-md text-text-primary outline-none transition-colors duration-fast hover:border-border-strong focus-visible:ring-2 focus-visible:ring-border-focus [@media(pointer:coarse)]:h-[var(--touch-min)]")}
            >
              <Icon icon={Calendar03Icon} size={20} className="shrink-0 text-[color:var(--color-icon-default)]" />
              <span className="truncate tabular-nums">{words}</span>
            </button>
          )}
        />
      </span>
      {calendar && (
        <RangeCalendar
          anchorRef={anchorRef}
          value={custom ?? rangeOf(value, today)}
          today={today}
          onPick={(range) => {
            onChange({ span: "range", range });
            setCalendar(false);
          }}
          onClose={() => setCalendar(false)}
        />
      )}
    </>
  );
}

const FOCUSABLE = 'button:not([disabled]):not([tabindex="-1"])';

/** The Figma's calendar: the month between round ‹ › buttons, a hairline, Monday-first days, the two
 *  days picked filled in the brand, a band between. Keyboard as the WAI-ARIA date picker dialog: ← →
 *  a day, ↑ ↓ a week, Home End the week's ends, Page Up / Down a month, Enter picks, Escape closes. */
function RangeCalendar({
  anchorRef,
  value,
  today,
  onPick,
  onClose,
}: {
  anchorRef: React.RefObject<HTMLElement | null>;
  value: DayRange;
  today: DayKey;
  onPick: (r: DayRange) => void;
  onClose: () => void;
}) {
  const monthId = React.useId();
  const panelRef = React.useRef<HTMLDivElement>(null);
  const [view, setView] = React.useState<Month>(() => monthOf(value.from));
  const [focusDay, setFocusDay] = React.useState<DayKey>(value.from);
  const [pending, setPending] = React.useState<DayKey | null>(null);
  const [preview, setPreview] = React.useState<DayKey | null>(null);
  const follow = React.useRef(true);

  const close = React.useCallback(
    (restore: boolean) => {
      onClose();
      if (restore) anchorRef.current?.querySelector("button")?.focus({ preventScroll: true });
    },
    [onClose, anchorRef],
  );
  useAnchoredPanel({ open: true, triggerRef: anchorRef, panelRef, align: "end", onDismiss: close, remeasure: view });

  React.useLayoutEffect(() => {
    if (!follow.current) return;
    follow.current = false;
    panelRef.current?.querySelector<HTMLElement>(`[data-day="${focusDay}"]`)?.focus({ preventScroll: true });
  }, [focusDay, view]);

  const moveTo = (k: DayKey) => {
    follow.current = true;
    setFocusDay(k);
    if (!sameMonth(k, view)) setView(monthOf(k));
    if (pending) setPreview(k);
  };

  const pick = (k: DayKey) => {
    const next = pickDay(pending, k);
    if (next.range) {
      onPick(next.range);
      anchorRef.current?.querySelector("button")?.focus({ preventScroll: true });
      return;
    }
    setPending(next.pending);
    setPreview(k);
    setFocusDay(k);
  };

  const turn = (n: number) => {
    setView((v) => shiftMonth(v, n));
    setFocusDay((k) => addMonths(k, n));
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
      close(true);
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

  const band: DayRange | null = pending ? ordered(pending, preview ?? pending) : value;
  const heading = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric" }).format(new Date(view.year, view.month, 1));

  return createPortal(
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="true"
      aria-label="Date Range"
      onKeyDown={onPanelKey}
      className={cn(PANEL, "flex w-[320px] max-w-[calc(100vw-16px)] flex-col gap-4 p-8")}
    >
      <div className="flex items-center justify-between gap-4 border-0 border-b border-solid border-border-subtle pb-6">
        <IconButton type="button" hierarchy="secondary" size="md" aria-label="Previous month" onClick={() => turn(-1)} icon={<Icon icon={ArrowLeft01Icon} size={16} />} />
        <p id={monthId} aria-live="polite" className="m-0 text-md font-medium leading-md text-text-primary">
          {heading}
        </p>
        <IconButton type="button" hierarchy="secondary" size="md" aria-label="Next month" onClick={() => turn(1)} icon={<Icon icon={ArrowRight01Icon} size={16} />} />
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
              {week.map((d, col) => {
                const k = d.key;
                const start = !!band && k === band.from;
                const end = !!band && k === band.to;
                const inside = !!band && k > band.from && k < band.to;
                const filled = start || end;
                const banded = !!band && band.from !== band.to && (inside || filled);
                return (
                  <td
                    key={k}
                    role="gridcell"
                    aria-selected={filled || inside}
                    className={cn(
                      "p-0 py-1",
                      banded && "bg-bg-brand-subtle bg-clip-content",
                      banded && (start || col === 0) && "rounded-l-lg",
                      banded && (end || col === 6) && "rounded-r-lg",
                    )}
                  >
                    <button
                      type="button"
                      data-day={k}
                      tabIndex={k === focusDay ? 0 : -1}
                      aria-label={dayName(k, band)}
                      aria-current={k === today ? "date" : undefined}
                      onClick={() => pick(k)}
                      onFocus={() => {
                        if (k !== focusDay) setFocusDay(k);
                        if (pending) setPreview(k);
                      }}
                      onPointerEnter={() => pending && setPreview(k)}
                      className={cn(
                        "flex h-[32px] w-full cursor-pointer items-center justify-center rounded-lg border border-solid text-md leading-md tabular-nums outline-none transition-colors duration-fast motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-border-focus focus-visible:ring-offset-2 focus-visible:ring-offset-bg-surface [@media(pointer:coarse)]:h-[var(--touch-min)]",
                        filled
                          ? "border-transparent bg-bg-brand font-medium text-text-on-brand"
                          : cn(
                              "hover:bg-bg-subtle",
                              k === today ? "border-[color:var(--color-icon-secondary)] font-semibold" : "border-transparent",
                              d.inMonth ? "text-text-primary" : "text-text-tertiary",
                            ),
                      )}
                    >
                      {d.day}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p role="status" className="m-0 text-sm leading-sm text-text-secondary">
        {pending ? "Now pick the last day." : "Pick the first day, then the last."}
      </p>
    </div>,
    document.body,
  );
}

const noSubscribe = () => () => {};

/** Today in this browser's calendar, or null while the server draws the page: the figures are the
 *  browser's day's, so the server (another time zone on a host) draws none and nothing mismatches. */
export function useToday(): DayKey | null {
  return React.useSyncExternalStore(noSubscribe, () => dayKey(Date.now()), () => null);
}

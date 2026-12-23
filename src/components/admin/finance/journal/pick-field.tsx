"use client";

// Finance › Journal's pick field (Figma Super Admin V2 › Add New Journal Entry › Account dropdown, JE-08,
// and Counterparty dropdown, JE-09; Receive Entry's Account and Received From, RE-03/RE-04; Expense
// Entry's Payee and Category): one choice from a list, with what the DS SelectMenu doesn't have — a
// search box at the top of the panel, a person's avatar before each name, and an "Add new …" row on top
// (accounts) or at the foot (people), drawn in brand ink after the DS PlusSignIcon.
//
// Drawn in SelectMenu's look: the bordered 40 px field (`look="field"`), or a borderless cell that fills
// its table cell (`look="cell"`, focus and error as an inset ring). The panel portals to <body> with
// `position: fixed`, clamped into the viewport and flipped above near the bottom, so the dialog's
// scrolling body never clips it. Keyboard: ↑ ↓ Home End move (`aria-activedescendant`), Enter picks,
// Escape and Tab close with focus back on the field; with a search box, typing filters; without one, a
// letter jumps to the next name starting with it.

import * as React from "react";
import { createPortal } from "react-dom";
import { ArrowDown01Icon, PlusSignIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Avatar, SearchInput } from "@/components/ideeza";
import { initialsOf } from "@/lib/admin/user-management";
import { cn } from "@/lib/utils";

export type PickOption = { value: string; label: string; sub?: string };

export type PickFieldProps = {
  value: string | null;
  onChange: (v: string) => void;
  options: readonly PickOption[];
  placeholder: string;
  /** The visible label over a `field` (a `cell` is named by `ariaLabel`). */
  label?: string;
  ariaLabel?: string;
  hint?: string;
  error?: string;
  /** field: SelectMenu's bordered 40 px field; cell: borderless in a table cell. */
  look: "field" | "cell";
  /** A DS SearchInput at the top of the panel, focused when it opens. */
  search?: boolean;
  searchPlaceholder?: string;
  /** A DS Avatar (initials) before each option, as the Figma's people list. */
  avatars?: boolean;
  /** "Add new account" on top, "Add new payer" at the foot. */
  add?: { label: string; at: "top" | "bottom"; onAdd: () => void };
  id?: string;
  /** More words that describe the field (read after its own error or hint). */
  describedBy?: string;
  disabled?: boolean;
};

const MARGIN = 8;
const GAP = 4;
const MAX_PANEL_H = 320;
/** A row's height and the search box's band, to place the panel before it is drawn. */
const ROW_H = 36;
const SEARCH_H = 52;
/** A cell's panel is at least this wide, so a name isn't cut to a few letters. */
const CELL_PANEL_MIN = 264;

type Pos = { top: number; left: number; width: number; maxH: number };
type Row = { kind: "add" } | { kind: "option"; o: PickOption };

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(v, hi));

export function PickField({
  value,
  onChange,
  options,
  placeholder,
  label,
  ariaLabel,
  hint,
  error,
  look,
  search = false,
  searchPlaceholder = "Search",
  avatars = false,
  add,
  id,
  describedBy,
  disabled,
}: PickFieldProps): React.JSX.Element {
  const uid = React.useId();
  const triggerId = id ?? `${uid}-trigger`;
  const labelId = `${uid}-label`;
  const listId = `${uid}-list`;
  const hintId = `${uid}-hint`;
  const errorId = `${uid}-error`;
  const rowId = (i: number) => `${uid}-row-${i}`;

  const [open, setOpen] = React.useState(false);
  const [pos, setPos] = React.useState<Pos | null>(null);
  const [query, setQuery] = React.useState("");
  const [active, setActive] = React.useState(-1);

  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const listRef = React.useRef<HTMLDivElement>(null);
  const searchRef = React.useRef<HTMLInputElement>(null);

  const q = query.trim().toLowerCase();
  const shown = q ? options.filter((o) => o.label.toLowerCase().includes(q) || (o.sub ?? "").toLowerCase().includes(q)) : options;
  const rows: Row[] = [
    ...(add?.at === "top" ? [{ kind: "add" } as const] : []),
    ...shown.map((o) => ({ kind: "option", o }) as const),
    ...(add?.at === "bottom" ? [{ kind: "add" } as const] : []),
  ];
  // A value no longer on the list (an account renamed elsewhere) still shows what it holds.
  const selectedLabel = value ? (options.find((o) => o.value === value)?.label ?? value) : null;

  const place = React.useCallback(
    (count: number) => {
      const r = triggerRef.current?.getBoundingClientRect();
      if (!r) return;
      const width = Math.min(look === "cell" ? Math.max(r.width, CELL_PANEL_MIN) : r.width, window.innerWidth - MARGIN * 2);
      const natural = Math.min(MAX_PANEL_H, count * ROW_H + (search ? SEARCH_H : 0) + MARGIN * 2);
      const below = window.innerHeight - r.bottom - GAP - MARGIN;
      const above = r.top - GAP - MARGIN;
      const flip = natural > below && above > below;
      const maxH = Math.max(120, Math.min(MAX_PANEL_H, flip ? above : below));
      const height = Math.min(natural, maxH);
      setPos({
        top: clamp(flip ? r.top - GAP - height : r.bottom + GAP, MARGIN, Math.max(MARGIN, window.innerHeight - MARGIN - height)),
        left: clamp(r.left, MARGIN, Math.max(MARGIN, window.innerWidth - MARGIN - width)),
        width,
        maxH,
      });
    },
    [look, search],
  );

  const firstActive = (list: Row[]) => {
    const sel = list.findIndex((row) => row.kind === "option" && row.o.value === value);
    if (sel >= 0) return sel;
    const firstOption = list.findIndex((row) => row.kind === "option");
    return firstOption >= 0 ? firstOption : list.length ? 0 : -1;
  };

  const openPanel = () => {
    if (disabled) return;
    const all: Row[] = [...(add?.at === "top" ? [{ kind: "add" } as const] : []), ...options.map((o) => ({ kind: "option", o }) as const), ...(add?.at === "bottom" ? [{ kind: "add" } as const] : [])];
    setQuery("");
    setActive(firstActive(all));
    place(Math.max(all.length, 1));
    setOpen(true);
  };

  const close = React.useCallback((restoreFocus: boolean) => {
    setOpen(false);
    setPos(null);
    setQuery("");
    // preventScroll: the dialog's body keeps its own scroll after a choice.
    if (restoreFocus) triggerRef.current?.focus({ preventScroll: true });
  }, []);

  const pick = (i: number) => {
    const row = rows[i];
    if (!row) return;
    if (row.kind === "add") {
      // The trigger takes focus first, so the dialog that opens hands it back there when it closes.
      close(true);
      add?.onAdd();
      return;
    }
    onChange(row.o.value);
    close(true);
  };

  // Focus lives in the panel while it is open: in its search box, or on the listbox itself, so the
  // roving `aria-activedescendant` is read out.
  React.useEffect(() => {
    if (!open || !pos) return;
    if (search) searchRef.current?.focus({ preventScroll: true });
    else listRef.current?.focus({ preventScroll: true });
  }, [open, pos, search]);

  React.useEffect(() => {
    if (open && active >= 0) document.getElementById(rowId(active))?.scrollIntoView({ block: "nearest" });
    // rowId is stable for this component.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, active]);

  React.useEffect(() => {
    if (!open) return;
    const inPanel = (n: Node | null) => !!n && !!panelRef.current?.contains(n);
    const onPointerDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (inPanel(t) || triggerRef.current?.contains(t)) return;
      close(inPanel(document.activeElement));
    };
    // The dialog's body scrolled under the panel: follow the field.
    const onScroll = (e: Event) => {
      if (!inPanel(e.target as Node)) place(Math.max(rows.length, 1));
    };
    const onResize = () => place(Math.max(rows.length, 1));
    document.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResize);
    };
  }, [open, close, place, rows.length]);

  const jump = (ch: string) => {
    const n = rows.length;
    const from = active >= 0 ? active + 1 : 0;
    for (let k = 0; k < n; k++) {
      const i = (from + k) % n;
      const row = rows[i];
      if (row.kind === "option" && row.o.label.toLowerCase().startsWith(ch.toLowerCase())) {
        setActive(i);
        return;
      }
    }
  };

  const onTriggerKey = (e: React.KeyboardEvent) => {
    if (open) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Home" || e.key === "End") {
      e.preventDefault();
      openPanel();
    }
  };

  const onPanelKey = (e: React.KeyboardEvent) => {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setActive((a) => Math.min(rows.length - 1, a + 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        setActive((a) => Math.max(0, a - 1));
        break;
      case "Home":
        // In the search box Home and End move the caret.
        if (search) break;
        e.preventDefault();
        setActive(rows.length ? 0 : -1);
        break;
      case "End":
        if (search) break;
        e.preventDefault();
        setActive(rows.length - 1);
        break;
      case "Enter":
        e.preventDefault();
        if (active >= 0) pick(active);
        break;
      case "Escape":
        // Here, so the dialog around the field stays open (ModalFrame skips a prevented Escape).
        e.preventDefault();
        e.stopPropagation();
        close(true);
        break;
      case "Tab":
        // The panel is a portal at the end of <body>: Tab goes on from the field.
        e.preventDefault();
        close(true);
        break;
      default:
        if (!search && e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
          e.preventDefault();
          jump(e.key);
        }
    }
  };

  const describedByAll = [error ? errorId : null, !error && hint ? hintId : null, describedBy ?? null].filter(Boolean).join(" ") || undefined;
  const activeId = open && active >= 0 && active < rows.length ? rowId(active) : undefined;

  const trigger = (
    <button
      ref={triggerRef}
      id={triggerId}
      type="button"
      disabled={disabled}
      role="combobox"
      aria-haspopup="listbox"
      aria-expanded={open}
      aria-controls={open ? listId : undefined}
      aria-labelledby={label ? `${labelId} ${triggerId}` : undefined}
      aria-label={label ? undefined : ariaLabel}
      aria-describedby={describedByAll}
      aria-invalid={error ? true : undefined}
      onClick={() => (open ? close(true) : openPanel())}
      onKeyDown={onTriggerKey}
      className={cn(
        "flex w-full items-center justify-between gap-4 text-left text-md leading-md outline-none",
        look === "field"
          ? cn(
              "h-[40px] rounded-[var(--radius-xl)] border-[length:var(--border-width-1-5)] border-solid px-6 transition-[border-color,box-shadow] duration-fast",
              disabled
                ? "cursor-not-allowed border-[var(--color-input-border-disabled)] bg-[var(--color-input-bg-disabled)] text-text-disabled"
                : "bg-[var(--color-input-bg)] text-[color:var(--color-input-text)]",
              !disabled && error && "border-[var(--color-input-border-error)] focus-visible:shadow-focus-danger",
              !disabled &&
                !error &&
                (open
                  ? "border-[var(--color-input-border-focus)]"
                  : "border-[var(--color-input-border)] hover:border-[var(--color-input-border-hover)] focus-visible:border-[var(--color-input-border-focus)] focus-visible:shadow-focus-brand"),
            )
          : cn(
              "h-full min-h-[40px] bg-transparent px-6 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus",
              disabled ? "cursor-not-allowed text-text-disabled" : "text-[color:var(--color-input-text)] hover:bg-bg-subtle",
              error && "ring-2 ring-inset ring-[var(--color-input-border-error)]",
              open && !error && "ring-2 ring-inset ring-border-focus",
            ),
      )}
    >
      <span className={cn("min-w-0 flex-1 truncate", !selectedLabel && "text-[color:var(--color-input-placeholder)]")}>{selectedLabel ?? placeholder}</span>
      <span className={cn("inline-flex shrink-0", disabled ? "text-text-disabled" : "text-text-tertiary")}>
        <Icon icon={ArrowDown01Icon} size={16} />
      </span>
    </button>
  );

  const panel =
    open && pos
      ? createPortal(
          <div
            ref={panelRef}
            onKeyDown={onPanelKey}
            style={{ top: pos.top, left: pos.left, width: pos.width, maxHeight: pos.maxH }}
            className="fixed z-popover flex flex-col overflow-hidden rounded-lg border border-solid border-border bg-bg-surface shadow-2"
          >
            {search && (
              <div className="shrink-0 p-3">
                <SearchInput
                  ref={searchRef}
                  value={query}
                  onValueChange={(v) => {
                    setQuery(v);
                    const t = v.trim().toLowerCase();
                    const next = t ? options.filter((o) => o.label.toLowerCase().includes(t) || (o.sub ?? "").toLowerCase().includes(t)) : options;
                    const list: Row[] = [...(add?.at === "top" ? [{ kind: "add" } as const] : []), ...next.map((o) => ({ kind: "option", o }) as const), ...(add?.at === "bottom" ? [{ kind: "add" } as const] : [])];
                    setActive(t ? list.findIndex((row) => row.kind === "option") : firstActive(list));
                  }}
                  onClear={() => setQuery("")}
                  placeholder={searchPlaceholder}
                  aria-label={searchPlaceholder}
                  role="combobox"
                  aria-expanded
                  aria-controls={listId}
                  aria-activedescendant={activeId}
                  aria-autocomplete="list"
                />
              </div>
            )}
            <div
              ref={listRef}
              id={listId}
              role="listbox"
              tabIndex={search ? undefined : -1}
              aria-labelledby={label ? labelId : undefined}
              aria-label={label ? undefined : ariaLabel}
              aria-activedescendant={search ? undefined : activeId}
              className={cn("flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-2 outline-none", search && "pt-0")}
            >
              {rows.map((row, i) => {
                const isActive = i === active;
                if (row.kind === "add")
                  return (
                    <div
                      key="add"
                      id={rowId(i)}
                      role="option"
                      aria-selected={false}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => pick(i)}
                      onMouseEnter={() => setActive(i)}
                      className={cn(
                        "flex shrink-0 cursor-pointer items-center gap-4 rounded-md px-6 py-3 text-md font-medium leading-md text-text-brand [@media(pointer:coarse)]:min-h-[var(--touch-min)]",
                        add?.at === "top" ? "mb-1 border-b border-solid border-border-subtle" : "mt-1 border-t border-solid border-border-subtle",
                        isActive && "bg-bg-subtle",
                      )}
                    >
                      <span aria-hidden className="inline-flex shrink-0 text-[color:var(--color-icon-brand)]">
                        <Icon icon={PlusSignIcon} size={16} />
                      </span>
                      {add?.label}
                    </div>
                  );
                const selected = row.o.value === value;
                return (
                  <div
                    key={row.o.value}
                    id={rowId(i)}
                    role="option"
                    aria-selected={selected}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pick(i)}
                    onMouseEnter={() => setActive(i)}
                    className={cn(
                      "flex shrink-0 cursor-pointer items-center gap-4 rounded-md px-6 py-3 text-md leading-md [@media(pointer:coarse)]:min-h-[var(--touch-min)]",
                      selected ? "bg-bg-brand-subtle text-text-brand" : "text-text-primary",
                      isActive && !selected && "bg-bg-subtle",
                      isActive && selected && "border-l-2 border-solid border-border-brand",
                    )}
                  >
                    {avatars && <Avatar initials={initialsOf(row.o.label) || "?"} size="xs" />}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{row.o.label}</span>
                      {row.o.sub && <span className="block truncate text-sm leading-sm text-text-tertiary">{row.o.sub}</span>}
                    </span>
                    {selected && (
                      <span aria-hidden className="inline-flex shrink-0 text-[color:var(--color-icon-brand)]">
                        <Icon icon={Tick02Icon} size={16} />
                      </span>
                    )}
                  </div>
                );
              })}
              {!shown.length && (
                <div role="presentation" className="px-6 py-4 text-sm leading-sm text-text-tertiary">
                  {q ? "No match" : "Nothing to choose yet"}
                </div>
              )}
            </div>
          </div>,
          document.body,
        )
      : null;

  if (look === "cell")
    return (
      <>
        {trigger}
        {error && (
          <span id={errorId} className="sr-only">
            {error}
          </span>
        )}
        {panel}
      </>
    );

  return (
    <div className="flex w-full flex-col gap-2">
      {label && (
        <span id={labelId} onClick={() => triggerRef.current?.focus()} className="w-fit text-md leading-md text-[color:var(--color-input-label)]">
          {label}
        </span>
      )}
      {trigger}
      {error ? (
        <span id={errorId} className="text-sm leading-sm text-[color:var(--color-input-error-text)]">
          {error}
        </span>
      ) : hint ? (
        <span id={hintId} className="text-sm leading-sm text-[color:var(--color-input-helper)]">
          {hint}
        </span>
      ) : null}
      {panel}
    </div>
  );
}

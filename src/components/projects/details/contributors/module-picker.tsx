"use client";

// "Modules they can work in" (G08, G10, G11; D10): a field holding the ticked
// modules as chips — the first two, then "+n more" — and a panel to tick them:
// search, Select all modules, the three groups (the build pieces, Project
// level, Restricted · spends money or affects IP), "n of 21 selected" and
// Done. One list everywhere (F30, contributor-access.ts MODULES).
//
// The panel portals to <body> with `position: fixed`, like SelectMenu, so the
// dialog's scrolling body never clips it. Focus stays in its search box; ↑/↓
// move through the rows (`aria-activedescendant`), Enter ticks one, and
// Escape, Tab or Done close it with focus back on the field's button.

import * as React from "react";
import { createPortal } from "react-dom";
import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, Checkbox, SearchInput, Tag } from "@/components/ideeza";
import {
  MODULE_GROUPS,
  chipsOf,
  moduleLabel,
  orderModules,
  searchModules,
  selectedLine,
  toggleModule,
  type ModuleDef,
} from "@/lib/manual/contributor-access";
import type { ModuleId } from "@/lib/manual/p2-types";
import { cn } from "@/lib/utils";

const MARGIN = 8;
const GAP = 4;
const MAX_PANEL_H = 420;

type Pos = { top: number; left: number; width: number; maxH: number };

export function ModulePicker({
  value,
  onChange,
  labelId,
  describedBy,
  invalid,
  placeholder = "Select modules",
}: {
  value: readonly ModuleId[];
  onChange: (next: ModuleId[]) => void;
  /** The field's visible label, which names the button and the list. */
  labelId: string;
  describedBy?: string;
  /** G11: drawn in the error colour. */
  invalid?: boolean;
  placeholder?: string;
}) {
  const uid = React.useId();
  const listId = `${uid}-list`;
  const optId = (i: number) => `${uid}-opt-${i}`;
  const [open, setOpen] = React.useState(false);
  const [pos, setPos] = React.useState<Pos | null>(null);
  const [query, setQuery] = React.useState("");
  const [active, setActive] = React.useState(0);
  const fieldRef = React.useRef<HTMLDivElement>(null);
  const buttonRef = React.useRef<HTMLButtonElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const searchRef = React.useRef<HTMLInputElement>(null);

  const shown = searchModules(query);
  // Row 0 is "Select all modules"; the rest are the shown modules, in order.
  const rows: (ModuleDef | "all")[] = ["all", ...shown];
  const ticked = new Set(value);
  const shownTicked = shown.filter((m) => ticked.has(m.id)).length;
  const allOn = shown.length > 0 && shownTicked === shown.length;
  const someOn = shownTicked > 0 && !allOn;
  const { shown: chips, more } = chipsOf(value);

  const place = React.useCallback(() => {
    const r = fieldRef.current?.getBoundingClientRect();
    if (!r) return;
    const width = Math.min(r.width, window.innerWidth - MARGIN * 2);
    const below = window.innerHeight - r.bottom - GAP - MARGIN;
    const above = r.top - GAP - MARGIN;
    const flip = below < 280 && above > below;
    const maxH = Math.max(200, Math.min(MAX_PANEL_H, flip ? above : below));
    const top = flip ? Math.max(MARGIN, r.top - GAP - maxH) : r.bottom + GAP;
    const left = Math.min(Math.max(MARGIN, r.left), Math.max(MARGIN, window.innerWidth - MARGIN - width));
    setPos({ top, left, width, maxH });
  }, []);

  const openPanel = () => {
    place();
    setQuery("");
    setActive(0);
    setOpen(true);
  };

  const close = React.useCallback(() => {
    setOpen(false);
    setPos(null);
    // After the dialog's own Tab handling has run for this key press.
    requestAnimationFrame(() => buttonRef.current?.focus({ preventScroll: true }));
  }, []);

  React.useEffect(() => {
    if (open && pos) searchRef.current?.focus({ preventScroll: true });
  }, [open, pos]);

  React.useEffect(() => {
    if (!open) return;
    const inside = (n: Node | null) => !!n && (!!panelRef.current?.contains(n) || !!fieldRef.current?.contains(n));
    const onPointerDown = (e: PointerEvent) => {
      if (!inside(e.target as Node)) {
        setOpen(false);
        setPos(null);
      }
    };
    const onScroll = (e: Event) => {
      if (!panelRef.current?.contains(e.target as Node)) place();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", place);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", place);
    };
  }, [open, place]);

  React.useEffect(() => {
    if (open) document.getElementById(optId(active))?.scrollIntoView({ block: "nearest" });
    // optId is stable for this component.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, active]);

  const toggleRow = (row: ModuleDef | "all") => {
    if (row === "all") {
      const ids = shown.map((m) => m.id);
      onChange(allOn ? value.filter((id) => !ids.includes(id)) : orderModules([...value, ...ids]));
    } else {
      onChange(toggleModule(value, row.id));
    }
  };

  const onKey = (e: React.KeyboardEvent) => {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setActive((a) => Math.min(rows.length - 1, a + 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        setActive((a) => Math.max(0, a - 1));
        break;
      case "Enter":
        e.preventDefault();
        if (rows[active]) toggleRow(rows[active]);
        break;
      case "Escape":
        // Here, so the dialog around the field stays open.
        e.preventDefault();
        e.stopPropagation();
        close();
        break;
      case "Tab":
        e.preventDefault();
        close();
        break;
    }
  };

  const groups = MODULE_GROUPS.map((g) => ({ ...g, modules: shown.filter((m) => m.group === g.id) })).filter((g) => g.modules.length);

  return (
    <>
      <div
        ref={fieldRef}
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("button")) return;
          if (open) close();
          else openPanel();
        }}
        className={cn(
          "flex min-h-[40px] w-full cursor-pointer items-center gap-[var(--spacing-4)] rounded-[var(--radius-xl)] border-[length:var(--border-width-1-5)] border-solid bg-[var(--color-input-bg)] py-[var(--spacing-2)] pl-[var(--spacing-4)] pr-[var(--spacing-2)] transition-[border-color,box-shadow] [transition-duration:var(--motion-duration-fast)]",
          invalid
            ? "border-[var(--color-input-border-error)] bg-[var(--color-bg-error-subtle)]"
            : open
              ? "border-[var(--color-input-border-focus)]"
              : "border-[var(--color-input-border)] hover:border-[var(--color-input-border-hover)]",
        )}
      >
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-[var(--spacing-2)]">
          {chips.length ? (
            chips.map((id) => (
              <Tag key={id} size="sm" selected onDismiss={() => onChange(value.filter((x) => x !== id))} dismissLabel={`Remove ${moduleLabel(id)}`}>
                {moduleLabel(id)}
              </Tag>
            ))
          ) : (
            <span className="px-[var(--spacing-2)] text-md leading-md text-[color:var(--color-input-placeholder)]">{placeholder}</span>
          )}
          {more > 0 && <span className="text-sm leading-sm text-text-tertiary">+{more} more</span>}
        </div>
        <button
          ref={buttonRef}
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-labelledby={labelId}
          aria-describedby={describedBy}
          onClick={() => (open ? close() : openPanel())}
          className="inline-flex size-[32px] shrink-0 items-center justify-center rounded-lg text-text-tertiary outline-none hover:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-border-focus [@media(pointer:coarse)]:size-[var(--touch-min)]"
        >
          <Icon icon={ArrowDown01Icon} size={16} />
        </button>
      </div>

      {open && pos
        ? createPortal(
            <div
              ref={panelRef}
              onKeyDown={onKey}
              style={{ top: pos.top, left: pos.left, width: pos.width, maxHeight: pos.maxH }}
              className="fixed z-popover flex flex-col overflow-hidden rounded-xl border border-solid border-border-subtle bg-bg-surface shadow-2"
            >
              <div className="p-[var(--spacing-3)]">
                <SearchInput
                  ref={searchRef}
                  value={query}
                  onValueChange={(q) => {
                    setQuery(q);
                    setActive(0);
                  }}
                  onClear={() => setQuery("")}
                  placeholder="Search modules"
                  aria-label="Search modules"
                  role="combobox"
                  aria-expanded
                  aria-controls={listId}
                  aria-activedescendant={optId(active)}
                  aria-autocomplete="list"
                />
              </div>
              <div
                id={listId}
                role="listbox"
                aria-multiselectable
                aria-labelledby={labelId}
                className="min-h-0 flex-1 overflow-y-auto px-[var(--spacing-2)] pb-[var(--spacing-2)]"
              >
                <Row id={optId(0)} active={active === 0} selected={allOn} onPick={() => toggleRow("all")} onHover={() => setActive(0)}>
                  <Checkbox checked={allOn} indeterminate={someOn} size="sm" decorative />
                  <span className="min-w-0 flex-1 font-medium text-text-primary">Select all modules</span>
                </Row>
                {groups.map((g) => (
                  <div key={g.id} role="group" aria-label={g.label}>
                    <div
                      aria-hidden
                      className={cn(
                        "border-t border-solid border-border-subtle px-[var(--spacing-4)] pb-[var(--spacing-2)] pt-[var(--spacing-4)] text-xs font-bold uppercase leading-xs tracking-caps",
                        g.id === "restricted" ? "text-text-warning" : "text-text-tertiary",
                      )}
                    >
                      {g.label}
                    </div>
                    {g.modules.map((m) => {
                      const i = rows.indexOf(m);
                      const on = ticked.has(m.id);
                      return (
                        <Row key={m.id} id={optId(i)} active={active === i} selected={on} onPick={() => toggleRow(m)} onHover={() => setActive(i)}>
                          <Checkbox checked={on} size="sm" decorative />
                          <span className="min-w-0 flex-1 truncate text-text-primary">{m.label}</span>
                          <span className={cn("shrink-0 text-right text-sm leading-sm", m.group === "restricted" ? "text-text-warning" : "text-text-tertiary")}>
                            {m.hint}
                          </span>
                        </Row>
                      );
                    })}
                  </div>
                ))}
                {!shown.length && <p className="px-[var(--spacing-4)] py-[var(--spacing-4)] text-sm leading-sm text-text-tertiary">No module matches “{query.trim()}”.</p>}
              </div>
              <div className="flex items-center justify-between gap-4 border-t border-solid border-border-subtle px-[var(--spacing-4)] py-[var(--spacing-2)]">
                <span className="text-sm leading-sm text-text-secondary" aria-live="polite">
                  {selectedLine(value)}
                </span>
                <Button type="button" hierarchy="ghost" size="sm" className="text-text-brand" onClick={close}>
                  Done
                </Button>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

function Row({
  id,
  active,
  selected,
  onPick,
  onHover,
  children,
}: {
  id: string;
  active: boolean;
  selected: boolean;
  onPick: () => void;
  onHover: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      id={id}
      role="option"
      aria-selected={selected}
      // The search box keeps the focus; a press only ticks.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onPick}
      onMouseEnter={onHover}
      className={cn(
        "flex cursor-pointer items-center gap-[var(--spacing-4)] rounded-[var(--radius-md)] px-[var(--spacing-4)] py-[var(--spacing-3)] text-md leading-md transition-colors [transition-duration:var(--motion-duration-fast)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]",
        selected ? "bg-[var(--color-bg-brand-subtle)]" : active && "bg-bg-subtle",
        active && selected && "shadow-[inset_2px_0_0_0_var(--color-border-brand)]",
      )}
    >
      {children}
    </div>
  );
}

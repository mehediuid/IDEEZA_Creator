"use client";

// Product Desc (C08, C09; F17): the field opens the Figma's two-level menu — the five categories,
// each opening its items "Plastic Enclosure – HS Code 392690" and Other. Once picked the field
// shows the item (F17: it never kept showing a category); Other reads "Other" and a "Describe
// Product Desc" field appears beside it, needed before Save change.
//
// The field is drawn as the DS SelectMenu's trigger; the panel is the DS Menu's surface and rows,
// portalled to <body> and clamped into the viewport (blog/list/popover.ts), so it never clips.
// With room, the items fly out beside the categories, as drawn; on a narrow screen a category opens
// its items in place, with a row back to the categories.
//
// Keyboard (a menu button with a submenu): Enter, Space or ↓ opens it on the category of the
// current pick; ↑ ↓ move, → or Enter opens a category's items, ← goes back, Enter picks; Escape
// closes back to the field; Tab closes it and moves on.

import * as React from "react";
import { createPortal } from "react-dom";
import { ArrowDown01Icon, ArrowLeft01Icon, ArrowRight01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { TextInput } from "@/components/ideeza";
import { useAnchoredPanel } from "@/components/blog/list/popover";
import { OTHER, PRODUCT_DESC, productDescItemLabel, productDescText } from "@/lib/manufacturing/catalog";
import type { ProductDesc } from "@/lib/manufacturing/types";
import { cn } from "@/lib/utils";

/** Both columns side by side from this viewport width; one column below it. */
const TWO_COLUMNS_MIN = 720;

type Row = { kind: "item"; item: string; hs: string } | { kind: "other" };

const rowsOf = (category: number): Row[] => [
  ...PRODUCT_DESC[category].items.map((i): Row => ({ kind: "item", item: i.item, hs: i.hs })),
  { kind: "other" },
];

const isPicked = (value: ProductDesc | null, category: number, row: Row): boolean => {
  if (!value) return false;
  if (row.kind === "other") return "other" in value;
  return !("other" in value) && value.category === PRODUCT_DESC[category].category && value.item === row.item;
};

const ROW =
  "flex w-full shrink-0 items-center gap-[8px] rounded-md px-[12px] py-[10px] text-left text-md font-medium leading-md tracking-normal outline-none transition-colors duration-fast motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus [@media(pointer:coarse)]:min-h-[var(--touch-min)]";

export function ProductDescField({
  labelId,
  value,
  onChange,
  error,
}: {
  labelId: string;
  value: ProductDesc | null;
  onChange: (next: ProductDesc) => void;
  /** Why Other can't be saved yet ("Describe the Product Desc."). */
  error: string | null;
}) {
  const triggerId = React.useId();
  const menuId = React.useId();
  const itemsId = React.useId();
  const describeId = React.useId();
  const errorId = React.useId();
  const [open, setOpen] = React.useState(false);
  const [wide, setWide] = React.useState(true);
  /** The category whose items show, and whether focus is in its items (one column: shown alone). */
  const [cat, setCat] = React.useState(0);
  const [inItems, setInItems] = React.useState(false);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const catRefs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const itemRefs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const focusNext = React.useRef<{ list: "cat" | "item"; i: number } | null>(null);

  const isOther = !!value && "other" in value;
  const pickedCat = value && !("other" in value) ? Math.max(0, PRODUCT_DESC.findIndex((c) => c.category === value.category)) : 0;

  const close = React.useCallback((restoreFocus: boolean) => {
    setOpen(false);
    setInItems(false);
    if (restoreFocus) triggerRef.current?.focus({ preventScroll: true });
  }, []);

  useAnchoredPanel({ open, triggerRef, panelRef, align: "start", onDismiss: close, remeasure: `${cat}:${inItems}:${wide}` });

  const openMenu = () => {
    setWide(window.innerWidth >= TWO_COLUMNS_MIN);
    setCat(pickedCat);
    setInItems(false);
    focusNext.current = { list: "cat", i: pickedCat };
    setOpen(true);
  };

  // Focus follows the keyboard once the rows it moves to are drawn.
  React.useLayoutEffect(() => {
    const f = focusNext.current;
    if (!open || !f) return;
    focusNext.current = null;
    (f.list === "cat" ? catRefs.current[f.i] : itemRefs.current[f.i])?.focus({ preventScroll: true });
  });

  const pick = (row: Row) => {
    const category = PRODUCT_DESC[cat].category;
    if (row.kind === "other") onChange({ other: value && "other" in value ? value.other : "" });
    else onChange({ category, item: row.item, hs: row.hs });
    close(true);
  };

  const openItems = (i: number) => {
    setCat(i);
    setInItems(true);
    const at = rowsOf(i).findIndex((r) => isPicked(value, i, r));
    focusNext.current = { list: "item", i: Math.max(0, at) };
  };

  const onCatKey = (e: React.KeyboardEvent, i: number) => {
    const n = PRODUCT_DESC.length;
    const go = (to: number) => {
      e.preventDefault();
      setCat(to);
      catRefs.current[to]?.focus({ preventScroll: true });
    };
    if (e.key === "ArrowDown") go((i + 1) % n);
    else if (e.key === "ArrowUp") go((i - 1 + n) % n);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(n - 1);
    else if (e.key === "ArrowRight" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openItems(i);
    }
  };

  const onItemKey = (e: React.KeyboardEvent, i: number, rows: Row[]) => {
    const n = rows.length;
    const go = (to: number) => {
      e.preventDefault();
      itemRefs.current[to]?.focus({ preventScroll: true });
    };
    if (e.key === "ArrowDown") go((i + 1) % n);
    else if (e.key === "ArrowUp") go((i - 1 + n) % n);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(n - 1);
    else if (e.key === "ArrowLeft") {
      e.preventDefault();
      setInItems(false);
      focusNext.current = { list: "cat", i: cat };
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      pick(rows[i]);
    }
  };

  const onPanelKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      close(true);
    } else if (e.key === "Tab") close(false);
  };

  const rows = rowsOf(cat);
  const showCats = wide || !inItems;
  const showItems = wide || inItems;

  return (
    <div className={cn("grid gap-[8px]", isOther && "[@container(min-width:560px)]:grid-cols-2")}>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-labelledby={`${labelId} ${triggerId}`}
        onClick={() => (open ? close(true) : openMenu())}
        onKeyDown={(e) => {
          if (open || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
          e.preventDefault();
          openMenu();
        }}
        className={cn(
          "flex h-[40px] w-full min-w-0 items-center justify-between gap-[var(--spacing-4)] rounded-[var(--radius-xl)] border-[length:var(--border-width-1-5)] border-solid bg-[var(--color-input-bg)] px-[var(--spacing-6)] text-left text-[length:var(--font-size-md)] leading-md text-[color:var(--color-input-text)] outline-none transition-[border-color,box-shadow] [transition-duration:var(--motion-duration-fast)] focus-visible:border-[var(--color-input-border-focus)] focus-visible:shadow-focus-brand [@media(pointer:coarse)]:min-h-[var(--touch-min)]",
          open ? "border-[var(--color-input-border-focus)]" : "border-[var(--color-input-border)] hover:border-[var(--color-input-border-hover)]",
        )}
      >
        <span className={cn("min-w-0 flex-1 truncate", !value && "text-[color:var(--color-input-placeholder)]")}>{value ? productDescText(value) : "Pick what the part is"}</span>
        <span aria-hidden className="inline-flex text-text-tertiary">
          <Icon icon={ArrowDown01Icon} size={16} />
        </span>
      </button>
      {isOther && value && "other" in value && (
        <div className="flex min-w-0 flex-col gap-[4px]">
          <TextInput
            id={describeId}
            size="lg"
            aria-label="Describe Product Desc"
            placeholder="Describe Product Desc"
            value={value.other}
            invalid={!!error}
            aria-describedby={error ? errorId : undefined}
            onValueChange={(v) => onChange({ other: v })}
          />
          {error && (
            <span id={errorId} className="text-sm leading-sm text-[color:var(--color-input-error-text)]">
              {error}
            </span>
          )}
        </div>
      )}
      {open
        ? createPortal(
            <div
              ref={panelRef}
              onKeyDown={onPanelKey}
              className="fixed left-0 top-0 z-popover flex max-w-[calc(100vw-16px)] gap-[4px] overflow-y-auto rounded-xl border border-solid border-border-subtle bg-bg-surface p-2 shadow-2 outline-none transition-none motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 motion-safe:duration-fast"
            >
              {showCats && (
                <div id={menuId} role="menu" aria-label="Product Desc categories" className="flex w-[min(320px,calc(100vw-32px))] flex-col gap-1">
                  {PRODUCT_DESC.map((c, i) => {
                    const active = i === cat && (wide || inItems);
                    return (
                      <button
                        key={c.category}
                        ref={(el) => {
                          catRefs.current[i] = el;
                        }}
                        type="button"
                        role="menuitem"
                        aria-haspopup="menu"
                        aria-expanded={wide ? i === cat : false}
                        aria-controls={wide && i === cat ? itemsId : undefined}
                        tabIndex={-1}
                        onClick={() => openItems(i)}
                        onPointerMove={() => {
                          if (wide && cat !== i) setCat(i);
                        }}
                        onKeyDown={(e) => onCatKey(e, i)}
                        className={cn(ROW, "cursor-pointer text-text-primary focus:bg-bg-subtle", active && "bg-bg-subtle")}
                      >
                        <span className="min-w-0 flex-1">{c.category}</span>
                        <span aria-hidden className="inline-flex text-text-tertiary">
                          <Icon icon={ArrowRight01Icon} size={16} />
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
              {showItems && (
                <div
                  id={itemsId}
                  role="menu"
                  aria-label={PRODUCT_DESC[cat].category}
                  className={cn("flex w-[min(360px,calc(100vw-32px))] flex-col gap-1", wide && "border-l border-solid border-border-subtle pl-[4px]")}
                >
                  {!wide && (
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => {
                        setInItems(false);
                        focusNext.current = { list: "cat", i: cat };
                      }}
                      className={cn(ROW, "cursor-pointer text-text-secondary focus:bg-bg-subtle")}
                    >
                      <Icon icon={ArrowLeft01Icon} size={16} />
                      <span className="min-w-0 flex-1">{PRODUCT_DESC[cat].category}</span>
                    </button>
                  )}
                  {rows.map((r, i) => {
                    const picked = isPicked(value, cat, r);
                    return (
                      <button
                        key={r.kind === "other" ? OTHER : r.item}
                        ref={(el) => {
                          itemRefs.current[i] = el;
                        }}
                        type="button"
                        role="menuitemradio"
                        aria-checked={picked}
                        tabIndex={-1}
                        onClick={() => pick(r)}
                        onPointerMove={(e) => {
                          if (inItems && document.activeElement !== e.currentTarget) e.currentTarget.focus({ preventScroll: true });
                        }}
                        onFocus={() => {
                          if (!inItems) setInItems(true);
                        }}
                        onKeyDown={(e) => onItemKey(e, i, rows)}
                        className={cn(ROW, "cursor-pointer", picked ? "bg-bg-brand-subtle text-text-brand" : "text-text-primary focus:bg-bg-subtle")}
                      >
                        <span className="min-w-0 flex-1">{r.kind === "other" ? OTHER : productDescItemLabel(r.item, r.hs)}</span>
                        {picked && (
                          <span aria-hidden className="inline-flex text-[color:var(--color-icon-brand)]">
                            <Icon icon={Tick02Icon} size={16} />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

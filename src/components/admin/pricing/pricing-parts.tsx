"use client";

// Parts Plan & Pricing and AI Credits share, drawn with the panel's own pieces:
// - PopularStar: the Figma's star in a list row (a plan, a credit pack) with the "Popular" badge beside
//   the marked one. Marking another asks first (the Figma's "Mark as most popular" dialog, in plain
//   words); the marked one's star takes the mark off, with Undo in the toast.
// - useSave: one way to make a change, say it in the shared toast and offer Undo (the record as it was).
// - InlineValue: the Figma's value in a field with a pencil beside it; the pencil makes it editable with
//   ✓ and ✕ (Enter and Escape), and ✓ asks first (the Figma's "Are you sure…" dialogs) before saving.
// - Foot, TAP, HELD: the dialogs' foot and the touch / held looks the other admin pages use.

import * as React from "react";
import { Cancel01Icon, PencilEdit02Icon, StarIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, ConfirmDialog, IconButton, TextInput } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import type { AdminPricingStore } from "@/lib/admin/pricing";
import { cn } from "@/lib/utils";
import type { AdminPricingApi } from "./use-admin-pricing";

export const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
export const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";
export const STORAGE_FULL = "This browser's storage is full, so the change wasn't saved.";

export function Foot({ children }: { children: React.ReactNode }) {
  return <div className="ml-auto flex flex-wrap items-center justify-end gap-6">{children}</div>;
}

/** Make a change, say it with Undo. False when the browser refused it (the toast says so). */
export function useSave(api: Pick<AdminPricingApi, "change" | "put">) {
  const toast = usePostToast();
  return React.useCallback(
    (fn: (s: AdminPricingStore) => AdminPricingStore, words: string) => {
      const before = api.change(fn);
      if (!before) {
        toast(STORAGE_FULL);
        return false;
      }
      toast(words, () => api.put(before));
      return true;
    },
    [api, toast],
  );
}

// ── The popular star ─────────────────────────────────────────────────────────

/** The star and, on the marked one, the Popular badge. `onMark` asks first; `onUnmark` doesn't. */
export function PopularStar({ name, popular, onMark, onUnmark }: { name: string; popular: boolean; onMark: () => void; onUnmark: () => void }) {
  return (
    // Above a row's stretched link, if it has one, so the star gets the click.
    <span className="relative z-sticky inline-flex items-center gap-4">
      <button
        type="button"
        aria-pressed={popular}
        aria-label={popular ? `${name} is marked most popular. Take the mark off` : `Mark ${name} as most popular`}
        onClick={popular ? onUnmark : onMark}
        className={cn(
          "inline-flex size-[32px] shrink-0 cursor-pointer items-center justify-center rounded-lg outline-none hover:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-border-focus max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]",
          popular ? "text-[color:var(--color-icon-brand)]" : "text-[color:var(--color-icon-secondary)] hover:text-text-primary",
        )}
      >
        {/* A filled star for the marked one: its fill, not its colour alone, says so. */}
        <Icon icon={StarIcon} size={20} className={popular ? "[&_path]:fill-current" : undefined} />
      </button>
      {popular && <Badge tone="brand">Popular</Badge>}
    </span>
  );
}

/** "Mark Pro as most popular": what changes, said plainly (the Figma's {Package Name} dialog). */
export function MarkPopularDialog({
  kind,
  name,
  current,
  onConfirm,
  onCancel,
}: {
  kind: "plan" | "pack";
  name: string;
  /** The one marked now, if any. */
  current: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const where = kind === "plan" ? "Plan & pricing shows" : "Credits shows";
  return (
    <ConfirmDialog open title={`Mark ${name} as most popular`} confirmLabel="Yes, mark it" tone="primary" onConfirm={onConfirm} onCancel={onCancel}>
      {`${where} ${name} as the most popular ${kind}.${current ? ` ${current} stops being marked; nothing else about it changes.` : ""}`}
    </ConfirmDialog>
  );
}

// ── A value edited in place ──────────────────────────────────────────────────

/**
 * The Figma's field with a pencil: read-only until the pencil is pressed, then editable with ✓ (save)
 * and ✕ (cancel); Enter and Escape do the same. ✓ checks the value (`error`), then `onSave` — which
 * asks first and answers whether it saved; while it asks, the field stays open.
 */
export function InlineValue({
  label,
  value,
  unit,
  error,
  onSave,
  width = "w-[160px]",
}: {
  /** Names the field and its buttons ("USD rate"). */
  label: string;
  value: string;
  /** The unit inside the field ("Credits"). */
  unit?: string;
  error: (text: string) => string | null;
  /** Called with a value that passed `error`; true once it is saved (the field closes). */
  onSave: (text: string, close: () => void) => void;
  width?: string;
}) {
  const [editing, setEditing] = React.useState(false);
  const [text, setText] = React.useState(value);
  const [problem, setProblem] = React.useState<string | null>(null);
  const ref = React.useRef<HTMLInputElement>(null);
  const pencil = React.useRef<HTMLButtonElement>(null);
  const id = React.useId();

  const open = () => {
    setText(value);
    setProblem(null);
    setEditing(true);
    requestAnimationFrame(() => ref.current?.select());
  };
  const close = () => {
    setEditing(false);
    setProblem(null);
    requestAnimationFrame(() => pencil.current?.focus());
  };
  const save = () => {
    const p = error(text);
    setProblem(p);
    if (p) return;
    if (text.trim() === value) return close();
    onSave(text.trim(), close);
  };

  return (
    <span className="inline-flex max-w-full flex-col gap-2">
      <span className="inline-flex max-w-full items-center gap-3">
        <TextInput
          ref={ref}
          id={id}
          size="md"
          value={editing ? text : value}
          onValueChange={setText}
          readOnly={!editing}
          inputMode="decimal"
          aria-label={label}
          invalid={!!problem}
          aria-invalid={!!problem || undefined}
          aria-describedby={problem ? `${id}-err` : undefined}
          suffix={unit}
          containerClassName={cn("min-w-0", width, !editing && "[&_input]:cursor-default")}
          onKeyDown={(e) => {
            if (!editing) return;
            if (e.key === "Enter") {
              e.preventDefault();
              save();
            } else if (e.key === "Escape") {
              e.preventDefault();
              close();
            }
          }}
        />
        {editing ? (
          <>
            <IconButton type="button" hierarchy="ghost" size="md" aria-label={`Save ${label}`} onClick={save} className="text-[color:var(--color-icon-success)]" icon={<Icon icon={Tick02Icon} size={20} />} />
            <IconButton type="button" hierarchy="ghost" size="md" aria-label={`Cancel the change to ${label}`} onClick={close} className="text-[color:var(--color-icon-error)]" icon={<Icon icon={Cancel01Icon} size={20} />} />
          </>
        ) : (
          <IconButton ref={pencil} type="button" hierarchy="ghost" size="md" aria-label={`Change ${label}`} onClick={open} icon={<Icon icon={PencilEdit02Icon} size={20} />} />
        )}
      </span>
      {problem && (
        <span id={`${id}-err`} role="alert" className="text-sm leading-sm text-[color:var(--color-input-error-text)]">
          {problem}
        </span>
      )}
    </span>
  );
}

"use client";

// What Profile and Settings share: a field with its label and error, and the dialogs' foot
// (Cancel · action on the right, the reason a held action waits under it).

import * as React from "react";
import { Button } from "@/components/ideeza";
import { cn } from "@/lib/utils";

export const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";
export const STORAGE_FULL = "This browser’s storage is full, so nothing was saved.";

export function AccountField({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string | null;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label htmlFor={id} className="w-fit text-md leading-md text-[color:var(--color-input-label)]">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} role="alert" className="m-0 text-sm leading-sm text-text-error">
          {error}
        </p>
      )}
    </div>
  );
}

export function DialogFoot({
  onCancel,
  action,
  onAction,
  held,
  failed,
  busy,
}: {
  onCancel: () => void;
  action: string;
  onAction: () => void;
  held?: string | null;
  failed?: string | null;
  busy?: boolean;
}) {
  const id = React.useId();
  const words = failed || held;
  return (
    <div className="flex w-full flex-col items-end gap-3">
      <div className="flex flex-wrap items-center justify-end gap-6">
        <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="button"
          hierarchy="primary"
          size="md"
          loading={busy}
          className={cn(TAP, HELD)}
          aria-disabled={!!held || undefined}
          aria-describedby={words ? id : undefined}
          onClick={onAction}
        >
          {action}
        </Button>
      </div>
      {words && (
        <span
          id={id}
          role={failed ? "alert" : undefined}
          className={cn("text-right text-sm leading-sm", failed ? "text-text-error" : "text-text-secondary")}
        >
          {words}
        </span>
      )}
    </div>
  );
}

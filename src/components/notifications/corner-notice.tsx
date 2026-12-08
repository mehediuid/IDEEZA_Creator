"use client";

// One quiet card in the bottom-right corner for what a page has to say on its own (owner 2026-12-08, on the
// "Build ready to review · RC Car is ready · Open build" toast sitting over Home's heading and prompt: "weird; it
// shouldn't cover the content all at once; show it somewhere else, simply, minimal, premium"). It joins the corner
// the background videos already report in (the root layout's toast layer), never over a page's heading, prompt or
// first row; on a phone it sits at the foot, the screen's width. What it is: a small mark in its tone (no tinted
// tile, no coloured edge), its words on two lines (what happened, then what it is), at most one action on the
// right and ✕. The build attention toast and the daily summary use it.

import * as React from "react";
import { AlertCircleIcon, Cancel01Icon, Notification03Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { buttonVariants, IconButton } from "@/components/ideeza";
import { cn } from "@/lib/utils";

export type CornerTone = "done" | "info" | "warning" | "error";

/** The action's look (a Link or a button drawn as the DS small secondary button). */
export const CORNER_ACTION = buttonVariants({ hierarchy: "secondary", size: "sm", className: "shrink-0" });

const MARK: Record<CornerTone, { icon: typeof Tick02Icon; ink: string }> = {
  done: { icon: Tick02Icon, ink: "text-[var(--color-icon-brand)]" },
  info: { icon: Notification03Icon, ink: "text-[var(--color-icon-brand)]" },
  warning: { icon: AlertCircleIcon, ink: "text-[var(--color-icon-warning)]" },
  error: { icon: AlertCircleIcon, ink: "text-[var(--color-icon-error)]" },
};

/** How long a card that only tells (no answer needed) stays before it goes to the bell; held while the pointer
 *  or the keyboard is on it, and kept up by "Keep notices until I close them". */
export const CORNER_HIDE_MS = 8000;

export function CornerNotice({
  tone,
  title,
  line,
  action,
  closeLabel,
  onClose,
  onHold,
}: {
  tone: CornerTone;
  /** What happened: "RC Car is ready". */
  title: string;
  /** What it is, quieter: "Build ready to review". */
  line?: string;
  action?: React.ReactNode;
  closeLabel: string;
  onClose: () => void;
  /** The pointer or the focus came onto the card (true) or left it (false): its timer waits meanwhile. */
  onHold?: (held: boolean) => void;
}) {
  const mark = MARK[tone];
  return (
    <div
      role="status"
      aria-live="polite"
      onPointerEnter={() => onHold?.(true)}
      onPointerLeave={() => onHold?.(false)}
      onFocus={() => onHold?.(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) onHold?.(false);
      }}
      className="pointer-events-auto flex w-full items-center gap-4 rounded-xl border border-solid border-border bg-bg-surface py-3 pl-6 pr-3 shadow-3 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-normal md:w-[360px]"
    >
      <Icon icon={mark.icon} size={20} className={cn("shrink-0", mark.ink)} />
      <div className="min-w-0 flex-1">
        <p className="m-0 line-clamp-2 text-sm font-semibold leading-sm text-text-primary">{title}</p>
        {line && <p className="m-0 truncate text-xs leading-xs text-text-tertiary">{line}</p>}
      </div>
      {action}
      <IconButton
        type="button"
        hierarchy="ghost"
        size="sm"
        aria-label={closeLabel}
        icon={<Icon icon={Cancel01Icon} />}
        onClick={onClose}
        className="shrink-0 [@media(pointer:coarse)]:size-[var(--touch-min)]"
      />
    </div>
  );
}

"use client";

// IDEEZA Design System — Banner (Figma M01 Alert, Size=SM)
//
// One line saying where a step or a job stands. Four tones, each earning its
// place: `good` (it passed), `attention` (something needs fixing before Next),
// `info` (a state the user is waiting out — queued, starting shortly) and
// `error` (it failed, and not through anything the user did). There is
// deliberately no tone for "nothing to report" — a banner that says nothing is
// noise, and an empty state belongs in the panel it describes, not here.
//
// `info` and `error` arrived with the build page, which had grown its own
// second Banner with its own tone table and its own hardcoded padding. One
// atom now carries both — the package flow's pass/fail line and the build
// page's queue, partial-failure and system-failure banners.
//
// It is a polite live region: the pin/pad match re-evaluates on every pad edit,
// so an assertive alert would interrupt the user mid-drag on every change.

import * as React from "react";
import {
  AlertCircleIcon,
  CancelCircleHalfDotIcon,
  CheckmarkCircle04Icon,
  InformationCircleIcon,
} from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { cn } from "@/lib/utils";

// M01's Severity, redrawn 2026-12-05 (owner, on the AI workspace's warning: "this design looks very
// bad — improve the warnings; we'll update the design system if needed"). Before, each tone filled the
// box with its subtle colour at full strength, drew a bright tone edge and set a solid disc behind the
// icon, so in the dark theme a warning was a loud brown slab and an error a red one, and the icon sat
// in the middle of a long message. Now the box is a faint wash of the tone's own colour (its icon
// colour at the DS pressed opacity, 12 %) with the tone's edge at the disabled opacity (40 %), both
// mixed toward transparent so the box sits quietly on any surface; the tone lives in the icon, with
// no disc, beside the title's first line; the title takes the page's ink, the message under it the
// secondary ink at the same Body size, and the actions sit under the words with room between them.
const TONES = {
  good: {
    box: "border-[color:color-mix(in_srgb,var(--color-border-success)_calc(var(--opacity-disabled)*100%),transparent)] bg-[color:color-mix(in_srgb,var(--color-icon-success)_calc(var(--opacity-pressed)*100%),transparent)]",
    icon: "text-[color:var(--color-icon-success)]",
    action: "text-[color:var(--color-icon-success)]",
    glyph: CheckmarkCircle04Icon,
  },
  attention: {
    box: "border-[color:color-mix(in_srgb,var(--color-border-warning)_calc(var(--opacity-disabled)*100%),transparent)] bg-[color:color-mix(in_srgb,var(--color-icon-warning)_calc(var(--opacity-pressed)*100%),transparent)]",
    icon: "text-[color:var(--color-icon-warning)]",
    action: "text-[color:var(--color-icon-warning)]",
    glyph: AlertCircleIcon,
  },
  info: {
    box: "border-[color:color-mix(in_srgb,var(--color-border-blue)_calc(var(--opacity-disabled)*100%),transparent)] bg-[color:color-mix(in_srgb,var(--color-icon-blue)_calc(var(--opacity-pressed)*100%),transparent)]",
    icon: "text-[color:var(--color-icon-blue)]",
    action: "text-[color:var(--color-icon-blue)]",
    glyph: InformationCircleIcon,
  },
  error: {
    box: "border-[color:color-mix(in_srgb,var(--color-border-error)_calc(var(--opacity-disabled)*100%),transparent)] bg-[color:color-mix(in_srgb,var(--color-icon-error)_calc(var(--opacity-pressed)*100%),transparent)]",
    icon: "text-[color:var(--color-icon-error)]",
    action: "text-[color:var(--color-icon-error)]",
    glyph: CancelCircleHalfDotIcon,
  },
} as const;

export type BannerTone = keyof typeof TONES;

/** Each tone's wash + edge, icon ink and glyph, for a DS notice of another shape (the AI workspace's
 *  credit notice tucked under its chat box, 2026-12-05) so it never draws a tone of its own. */
export const BANNER_TONES: Record<BannerTone, { box: string; icon: string; action: string; glyph: (typeof TONES)[BannerTone]["glyph"] }> = TONES;

export interface BannerProps {
  tone: BannerTone;
  /** Optional heading above the message (M01's title, with the message as its description). */
  title?: React.ReactNode;
  /** The message; a title-only banner leaves it out. */
  children?: React.ReactNode;
  /**
   * A control the banner offers with its message — e.g. Preview as buyer's
   * Exit preview (PPL-5), or a pending-version notice's Review version /
   * Open chat (COR-18). It sits under the text, as M01's action row does, in
   * the tone's icon colour.
   */
  action?: React.ReactNode;
  className?: string;
}

export function Banner({ tone, title, children, action, className }: BannerProps) {
  const t = TONES[tone];
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        // M01 SM pads 12 / 14 inside its stroke; the CSS border sits outside, so it comes off the padding.
        "flex items-start gap-[var(--spacing-5)] rounded-[var(--radius-xl)] border-[length:var(--border-width-1)] border-solid",
        "px-[calc(var(--spacing-7)_-_var(--border-width-1))] py-[calc(var(--spacing-6)_-_var(--border-width-1))]",
        "font-[family-name:var(--font-family-body)] text-[length:var(--font-size-md)] leading-md text-[color:var(--color-text-primary)]",
        t.box,
        className,
      )}
    >
      {/* The tone's icon, no disc, on the first line's height. */}
      <span aria-hidden className={cn("inline-flex h-[var(--line-height-md)] shrink-0 items-center", t.icon)}>
        <Icon icon={t.glyph} size={18} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-[var(--spacing-2)]">
        {title ? (
          <>
            <div className="font-semibold">{title}</div>
            {children != null && <div className="text-[color:var(--color-text-secondary)]">{children}</div>}
          </>
        ) : (
          <div className="font-medium">{children}</div>
        )}
        {action && <div className={cn("flex flex-wrap items-center gap-[var(--spacing-4)] pt-[var(--spacing-2)] font-medium", t.action)}>{action}</div>}
      </div>
    </div>
  );
}

"use client";

// Low · Medium · High — one menu, two places (owner, 2026-11-01): beside the
// mic on Home, where the idea starts at a Quality, and on each concept card
// under What to build, where that product's Quality can change before it is
// built. The DS menu in its single-choice form; each level has one plain
// line on what it trades and, where the caller knows it, what it costs.

import * as React from "react";
import { ArrowDown01Icon, DashboardSpeed02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Menu } from "@/components/ideeza/menu";
import { Button } from "@/components/ideeza/button";
import { cn } from "@/lib/utils";
import { QUALITIES, QUALITY_INFO, type RenderQuality } from "@/lib/create/quality";
import { OUTLINE_BUTTON_SM } from "./buttons";

export function QualityMenu({
  value,
  onChange,
  variant,
  price,
  name,
  fold,
}: {
  value: RenderQuality;
  onChange: (q: RenderQuality) => void;
  /** `toolbar`: the Home composer's quiet 40 px row. `card`: the 32 px
   *  outline a card's section heading uses. `button`: the DS A01 ghost
   *  button (the AI workspace's composer, drawn from DS parts only). */
  variant: "toolbar" | "card" | "button";
  /** What a level costs, said after its line ("5 credits"). */
  price?: (q: RenderQuality) => string;
  /** Whose Quality this is, for a reader on a card with several beside it. */
  name?: string;
  /** `button` only: inside a `composer` container narrower than 320 px the button is its icon alone, still the
   *  menu (owner 2026-12-06: in a chat column dragged small, "Medium quality" pushed Send out of the box). */
  fold?: boolean;
}) {
  const label = QUALITY_INFO[value].label;
  return (
    <Menu
      label={name ? `Quality for ${name}` : "Quality"}
      align={variant === "card" ? "end" : "start"}
      items={QUALITIES.map((q) => ({
        id: q,
        label: QUALITY_INFO[q].label,
        hint: price ? `${QUALITY_INFO[q].hint} · ${price(q)}` : QUALITY_INFO[q].hint,
        selected: q === value,
        onSelect: () => onChange(q),
      }))}
      trigger={(props, { open }) =>
        variant === "button" ? (
          <Button
            {...props}
            type="button"
            hierarchy="ghost"
            // The DS's small button (Label 12), as the card's buttons above the box: a control in the chat box, not a
            // heading (owner 2026-12-06: at MD it was the loudest words in the column).
            size="sm"
            aria-label={name ? `Quality for ${name}: ${label}` : `Quality: ${label}`}
            title={fold ? `Quality: ${label}` : undefined}
            iconLeading={<Icon icon={DashboardSpeed02Icon} />}
            iconTrailing={fold ? undefined : <Icon icon={ArrowDown01Icon} />}
            className={cn(
              open && "bg-bg-subtle text-text-primary",
              // Narrow: a square icon button, the size of the box's other small controls.
              fold && "[@container_composer_(max-width:319px)]:w-[32px] [@container_composer_(max-width:319px)]:justify-center [@container_composer_(max-width:319px)]:px-0",
            )}
          >
            {fold ? (
              <span className="hidden items-center gap-[var(--spacing-3)] [@container_composer_(min-width:320px)]:inline-flex">
                {`${label} quality`}
                <span aria-hidden className="inline-flex size-[var(--btn-icon-size)] shrink-0 [&_svg]:size-full">
                  <Icon icon={ArrowDown01Icon} />
                </span>
              </span>
            ) : (
              `${label} quality`
            )}
          </Button>
        ) : (
        <button
          {...props}
          type="button"
          aria-label={name ? `Quality for ${name}: ${label}` : `Quality: ${label}`}
          className={
            variant === "card"
              ? cn(OUTLINE_BUTTON_SM, open && "border-border-strong text-text-primary")
              : cn(
                  "inline-flex h-[40px] items-center gap-3 rounded-lg px-6 text-md font-medium outline-none transition-colors duration-fast",
                  "focus-visible:ring-2 focus-visible:ring-border-focus",
                  open
                    ? "bg-bg-surface-raised text-text-primary"
                    : "text-text-secondary hover:bg-bg-surface-raised hover:text-text-primary",
                )
          }
        >
          <Icon icon={DashboardSpeed02Icon} size={variant === "card" ? 14 : undefined} />
          {label} quality
          <Icon icon={ArrowDown01Icon} size={variant === "card" ? 14 : 16} />
        </button>
        )
      }
    />
  );
}

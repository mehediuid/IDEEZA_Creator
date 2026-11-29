"use client";

// Cost ⓘ (A07, X2, D7): the info icon beside "Cost" says what the amount is — a draft's IDEEZA
// estimate, the lowest quote received, or what was paid (rules.hubOf writes the words). The DS
// A19 Tooltip over a 24 px button (44 px on touch), shown on hover and focus, toggled by a tap,
// closed by Escape; the button names the note for assistive tech.

import * as React from "react";
import { InformationCircleIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Tooltip } from "@/components/ideeza";

export function CostInfo({ note, label = "What this cost is" }: { note: string; label?: string }) {
  const [show, setShow] = React.useState(false);
  const tipId = React.useId();
  return (
    <span className="relative inline-flex align-middle">
      <button
        type="button"
        aria-label={label}
        aria-describedby={show ? tipId : undefined}
        aria-expanded={show}
        onMouseEnter={() => setShow(true)}
        onMouseLeave={() => setShow(false)}
        onFocus={() => setShow(true)}
        onBlur={() => setShow(false)}
        onClick={() => setShow((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && show) {
            e.preventDefault();
            e.stopPropagation();
            setShow(false);
          }
        }}
        className="inline-flex size-[24px] shrink-0 items-center justify-center rounded-full text-text-tertiary outline-none transition-colors duration-fast hover:bg-bg-subtle hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus [@media(pointer:coarse)]:-my-[10px] [@media(pointer:coarse)]:size-[var(--touch-min)]"
      >
        <Icon icon={InformationCircleIcon} size={16} />
      </button>
      {show && (
        <span id={tipId} className="pointer-events-none absolute bottom-full left-1/2 z-popover mb-[4px] -translate-x-1/2">
          <Tooltip label={note} wrap />
        </span>
      )}
    </span>
  );
}

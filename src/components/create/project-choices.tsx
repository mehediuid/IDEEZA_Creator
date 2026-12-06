"use client";

// The two radio cards a build's Save asks with: New project or A project I have. The picked
// card opens what it needs under its head (the name and description, or the project list).

import * as React from "react";
import { Radio } from "@/components/ideeza";
import { cn } from "@/lib/utils";

/** "Where should it go?" as two clear choices (owner 2026-11-24; asked at Save since 2026-12-03):
 *  New project (its name field) and A project I have (the list of projects). Each is a card whose head is the radio;
 *  what the picked one needs sits under it in the same card. Arrow keys move between them. */
export function ProjectChoices({
  label,
  mode,
  onMode,
  newWhy,
  existingWhy,
  newBody,
  existingBody,
}: {
  label: string;
  mode: "new" | "existing";
  onMode: (m: "new" | "existing") => void;
  newWhy: string;
  existingWhy: string;
  newBody: React.ReactNode;
  existingBody: React.ReactNode;
}) {
  const refs = React.useRef<Record<"new" | "existing", HTMLButtonElement | null>>({ new: null, existing: null });
  const choices = [
    { id: "new" as const, title: "New project", why: newWhy, body: newBody },
    { id: "existing" as const, title: "A project I have", why: existingWhy, body: existingBody },
  ];
  const go = (to: "new" | "existing") => {
    onMode(to);
    refs.current[to]?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-col gap-6">
      {choices.map((c) => {
        const on = mode === c.id;
        const other = c.id === "new" ? "existing" : "new";
        return (
          <div
            key={c.id}
            className={cn(
              "flex flex-col rounded-xl border border-solid bg-bg-surface transition-colors duration-fast",
              on ? "border-border-brand" : "border-border",
            )}
          >
            <button
              ref={(el) => {
                refs.current[c.id] = el;
              }}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              onClick={() => onMode(c.id)}
              onKeyDown={(e) => {
                if (["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"].includes(e.key)) {
                  e.preventDefault();
                  go(other);
                }
              }}
              className={cn(
                "flex w-full items-start gap-6 rounded-xl px-8 py-6 text-left outline-none transition-colors duration-fast focus-visible:ring-2 focus-visible:ring-border-focus",
                !on && "hover:bg-bg-subtle",
              )}
            >
              <Radio checked={on} decorative size="sm" className="mt-1 shrink-0" />
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-md font-medium text-text-primary">{c.title}</span>
                <span className="text-sm leading-relaxed text-text-tertiary">{c.why}</span>
              </span>
            </button>
            {on && <div className="flex flex-col gap-6 pb-8 pl-24 pr-8">{c.body}</div>}
          </div>
        );
      })}
    </div>
  );
}

"use client";

// A person as Settings shows them: the DS Avatar with initials and the name, with the Figma's mark on the
// avatar's corner when they are working now (green), said in words for a screen reader. No mark otherwise.

import { Avatar } from "@/components/ideeza";
import { initialsOf } from "../../finance/payroll/payroll-parts";

export function PersonWithPresence({ name, working }: { name: string; working: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-4">
      <span className="relative inline-flex shrink-0">
        <Avatar initials={initialsOf(name)} size="sm" />
        {working && (
          <span
            aria-hidden
            className="absolute -right-1 -top-1 size-[10px] rounded-full border-2 border-solid border-[color:var(--color-bg-surface)] bg-[color:var(--color-icon-success)]"
          />
        )}
      </span>
      <span className="min-w-0 truncate text-md font-medium leading-md text-text-primary">
        {name}
        <span className="sr-only">{working ? ", working now" : ", not working now"}</span>
      </span>
    </span>
  );
}

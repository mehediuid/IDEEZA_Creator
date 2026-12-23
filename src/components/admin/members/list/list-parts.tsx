"use client";

// The Members list's small parts, shared by the list, the Add / Edit dialog and Review Verification:
// - MemberAvatar: the DS Avatar with the person's initials (the staff have no photos) and the Figma's
//   presence dot, which here means "working now" (clocked in today and not on a break): the success dot
//   while they work, the error dot when they don't, no dot for a new member (they don't work here yet;
//   the Figma gave invited people the green dot). Said in words for a screen reader and in the DS Tooltip.
// - MemberStatusBadge: the Figma's coloured chips as DS Badges with its words (one word fixed: "In
//   Active" kept as drawn, it is the panel's own word for the status), and the red dot on "Approved n/N"
//   while a rejected paper waits to be sent again.
// - Addresses: a member's profile, their tracking settings, their Review Verification.

import * as React from "react";
import { Avatar, Badge, type BadgeTone } from "@/components/ideeza";
import { useHoverTip } from "@/components/blog/list/hover-tip";
import { initialsOf } from "@/components/admin/finance/payroll/payroll-parts";
import type { MemberRow } from "@/lib/admin/members-list";
import type { ListStatus } from "@/lib/admin/staff-members";
import { cn } from "@/lib/utils";

export const MEMBERS_HREF = "/admin/members/members";
export const profileHref = (id: string) => `${MEMBERS_HREF}/${encodeURIComponent(id)}`;
export const verificationHref = (id: string) => `${MEMBERS_HREF}/${encodeURIComponent(id)}/verification`;
export const trackingHref = (id: string) => `/admin/members/settings/tracking/${encodeURIComponent(id)}`;

export const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
export const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";

export function MemberAvatar({ name, online, size = "xs" }: { name: string; online: boolean | null; size?: "xs" | "sm" | "xl" }) {
  const words = online === null ? "" : online ? "Working now" : "Not working now";
  const { setAnchor, show, hide, node } = useHoverTip(words);
  return (
    <span ref={setAnchor} className="relative inline-flex shrink-0" onPointerEnter={words ? show : undefined} onPointerLeave={words ? () => hide() : undefined}>
      <Avatar initials={initialsOf(name)} size={size} />
      {online !== null && (
        <>
          <span
            aria-hidden
            className={cn(
              "absolute bottom-0 right-0 size-[8px] rounded-full ring-2 ring-bg-page",
              online ? "bg-[var(--color-icon-success)]" : "bg-[var(--color-icon-error)]",
            )}
          />
          <span className="sr-only">{`, ${words.toLowerCase()}`}</span>
          {node}
        </>
      )}
    </span>
  );
}

const TONE: Record<ListStatus, BadgeTone> = {
  active: "success",
  inactive: "neutral",
  invited: "neutral",
  onboarding: "blue",
  review: "warning",
  approving: "brand",
  expired: "error",
};

export function MemberStatusBadge({ row }: { row: Pick<MemberRow, "status" | "statusWord" | "waitingAgain"> }) {
  return (
    <span className="relative inline-flex">
      <Badge tone={TONE[row.status]} className={cn("whitespace-nowrap", row.status === "inactive" && "text-text-tertiary")}>
        {row.statusWord}
      </Badge>
      {row.waitingAgain && (
        <>
          <span aria-hidden className="absolute -right-1 -top-1 size-[8px] rounded-full bg-[var(--color-icon-error)] ring-2 ring-bg-page" />
          <span className="sr-only">, a rejected paper waits to be sent again</span>
        </>
      )}
    </span>
  );
}

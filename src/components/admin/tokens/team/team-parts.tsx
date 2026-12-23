"use client";

// Tokens › Team & Advisors' shared parts (Figma Super Admin V2 › Team & Advisors 12858:34660):
// - the address's dialogs: ?vesting=<id> opens Team Vesting Details, ?add=1 Add New Vesting, ?edit=<id> Edit
//   Vesting (Token Analytics links to them), Back or ✕ closes;
// - a part's marker (the Figma's: Claimed green, Not Claimed plain, Release Tokens brand; Upcoming, a state
//   it doesn't draw, plain too);
// - the date-and-time field the Figma draws as one box ("24.02.2025 | 06:12 AM" with a calendar): here the
//   browser's own day and time pickers side by side under one label (the Figma's calendar and time picker
//   are drawings of what a browser shows);
// - a vesting back into its form (Edit Vesting), and the typed "20 $IDZ" read as a number.

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Badge, TextInput, type BadgeTone } from "@/components/ideeza";
import { fieldsOf } from "@/lib/admin/tokens";
import { BLOCK_STATUS_WORD, type BlockDraft, type BlockStatus, type Vesting, type VestingDraft } from "@/lib/admin/team-vesting";

export { HELD, TAP, usePagedBy } from "../../presell/presell-parts";

/** The Figma's rows a page (frame 03). */
export const VESTINGS_PER_PAGE = 14;

const TONE: Record<BlockStatus, BadgeTone> = { claimed: "success", "not-claimed": "neutral", due: "brand", upcoming: "neutral", expired: "error" };
export function BlockStatusBadge({ status }: { status: BlockStatus }) {
  return <Badge tone={TONE[status]}>{BLOCK_STATUS_WORD[status]}</Badge>;
}

// ── The address ──────────────────────────────────────────────────────────────

export type TeamDialog = { kind: "details"; id: string } | { kind: "add" } | { kind: "edit"; id: string } | null;

export function useTeamDialog() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const vesting = search.get("vesting");
  const edit = search.get("edit");
  const open: TeamDialog = edit ? { kind: "edit", id: edit } : vesting ? { kind: "details", id: vesting } : search.get("add") === "1" ? { kind: "add" } : null;
  const hrefOf = React.useCallback(
    (param: "vesting" | "edit" | "add" | null, value = "1") => {
      const sp = new URLSearchParams(search.toString());
      sp.delete("vesting");
      sp.delete("edit");
      sp.delete("add");
      if (param) sp.set(param, value);
      const qs = sp.toString();
      return qs ? `${pathname}?${qs}` : pathname;
    },
    [pathname, search],
  );
  return {
    open,
    hrefOf,
    go: (param: "vesting" | "edit" | "add" | null, value?: string) => router.replace(hrefOf(param, value), { scroll: false }),
  };
}

// ── The form ─────────────────────────────────────────────────────────────────

/** "20 $IDZ", "1,000" → "1000". */
export const tokensIn = (t: string) =>
  t
    .replace(/\$?IDZ/gi, "")
    .replace(/,/g, "")
    .trim();
export const cleanDraft = (d: VestingDraft): VestingDraft => ({ ...d, blocks: d.blocks.map((b) => ({ ...b, allocation: tokensIn(b.allocation) })) });

export function draftOfVesting(v: Vesting): VestingDraft {
  return {
    memberId: v.member.id,
    networkId: v.networkId,
    wallet: v.wallet,
    blocks: v.blocks.map((b): BlockDraft => {
      const rel = fieldsOf(b.releaseAt);
      const cliff = b.cliffAt !== null ? fieldsOf(b.cliffAt) : { day: "", time: "" };
      const end = fieldsOf(b.endAt);
      return {
        id: b.id,
        kind: b.kind,
        allocation: String(b.allocation),
        releaseDay: rel.day,
        releaseTime: rel.time,
        cliffDay: cliff.day,
        cliffTime: cliff.time,
        endDay: end.day,
        endTime: end.time,
      };
    }),
  };
}

/** A day and a time under one label. */
export function DateTimeField({
  id,
  label,
  day,
  time,
  onDay,
  onTime,
  error,
  disabled,
  min,
}: {
  id: string;
  label: string;
  day: string;
  time: string;
  onDay: (v: string) => void;
  onTime: (v: string) => void;
  error?: string;
  disabled?: boolean;
  min?: string;
}) {
  return (
    <div role="group" aria-labelledby={`${id}-label`} className="flex min-w-0 flex-col gap-2">
      <span id={`${id}-label`} className="w-fit text-md leading-md text-[color:var(--color-input-label)]">
        {label}
      </span>
      <div className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-3">
        <TextInput
          id={id}
          size="lg"
          type="date"
          value={day}
          min={min}
          onValueChange={(v) => onDay(/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "")}
          aria-label={`${label}, day`}
          disabled={disabled}
          invalid={!!error}
          aria-invalid={!!error || undefined}
          aria-describedby={error ? `${id}-err` : undefined}
        />
        <TextInput
          size="lg"
          type="time"
          value={time}
          onValueChange={onTime}
          aria-label={`${label}, time`}
          disabled={disabled}
          invalid={!!error}
          aria-invalid={!!error || undefined}
          aria-describedby={error ? `${id}-err` : undefined}
        />
      </div>
      {error && (
        <span id={`${id}-err`} role="alert" className="text-sm leading-sm text-[color:var(--color-input-error-text)]">
          {error}
        </span>
      )}
    </div>
  );
}

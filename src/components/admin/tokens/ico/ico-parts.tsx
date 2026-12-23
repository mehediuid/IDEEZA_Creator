"use client";

// Tokens › ICO's shared parts (Figma Super Admin V2 › ICO 102:20815, ICO / Campaign Creation 12851:81169), in
// the panel's own parts:
// - the links (the ICO Deploy list, a campaign, its Withdraw Phase Payment Token page);
// - the Figma's status pills as DS Badges: Ongoing (violet), Expired (red); the paused mark (the Figma's "II"
//   after the badge, named for a screen reader and in a DS Tooltip) — only on a running campaign: an ended
//   one isn't paused any more (the Figma drew it on Expired rows too);
// - the Figma's D / H / M / S countdown chips (to the second), or the moment once it has come;
// - IDEEZA's IDZ on a network (the "Current Balance" and every popup's "AVAILABLE BALANCE": the one number,
//   token-dashboard's treasuryOf over every Tokens record);
// - a button held with its reason (greyed, still focusable, the reason in a DS Tooltip on hover or focus);
// - the moment a change is made (read when the admin acts, never while drawing).

import * as React from "react";
import { PauseIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, type BadgeTone, type ButtonProps } from "@/components/ideeza";
import { useHoverTip } from "@/components/blog/list/hover-tip";
import { usePostToast } from "@/components/innovations/toast";
import { ICO_STATUS_WORD, icoStatusOf, isPaused, type IcoCampaign, type IcoStatus, type IcoStore } from "@/lib/admin/ico";
import { salesOf } from "@/lib/admin/private-sale";
import { vestingsOf } from "@/lib/admin/team-vesting";
import { treasuryOf } from "@/lib/admin/token-dashboard";
import { countdownOf, dateTimeWords, fieldsOf } from "@/lib/admin/tokens";
import { cn } from "@/lib/utils";
import { adminHref } from "../../nav";
import { useAirdrop, useCoins, useIco, useSales, useSecond, useStake, useVesting } from "../use-token-stores";

export const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
/** A held button looks held but stays focusable, so its reason is read. */
export const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";

export const ICO_HREF = adminHref("tokens/ico");
export const ICO_REFER_HREF = adminHref("tokens/ico-refer");
export const campaignHref = (id: string) => `${ICO_HREF}/${encodeURIComponent(id)}`;
export const withdrawHref = (id: string, phaseId?: string) => `${campaignHref(id)}/withdraw${phaseId ? `?phase=${encodeURIComponent(phaseId)}` : ""}`;

/** The Figma's rows a page. */
export const CAMPAIGNS_PER_PAGE = 14;
export const PHASES_PER_PAGE = 9;
export const BUYERS_PER_PAGE = 10;
export const REFERRERS_PER_PAGE = 8;
export const REFERRED_PER_PAGE = 7;
export const WITHDRAWALS_PER_PAGE = 11;
/** Whitelist cards: the Figma draws 9 cards and no pager; three rows of four a page, with the pager. */
export const WALLETS_PER_PAGE = 12;
export const REFER_LIST_PER_PAGE = 14;

/** The moment a change is made (read when the admin acts, never while drawing). */
export const stampNow = () => Date.now();

/** A brand-ink text button (the Figma's purple underlined "Connect Wallet"). */
export const LINK_BUTTON =
  "cursor-pointer rounded-sm border-0 bg-transparent p-0 text-text-brand underline underline-offset-2 outline-none hover:text-text-brand-hover focus-visible:ring-2 focus-visible:ring-border-focus";

// ── Changing the record ──────────────────────────────────────────────────────

/** Change the ICO record, say it in a toast and offer Undo (the record put back as it was); false when the
 *  browser refused the write (it says so). `undo: false` for what can't be undone on the chain. */
export type Change = (fn: (s: IcoStore) => IcoStore, words: string, undo?: boolean) => boolean;

export function useIcoChange(): { store: IcoStore | null; change: Change } {
  const toast = usePostToast();
  const api = useIco();
  const { store, update, restore } = api;
  const change = React.useCallback<Change>(
    (fn, words, undo = true) => {
      if (!store) return false;
      const before = store;
      if (!update(fn)) {
        toast("This browser's storage is full, so the change wasn't kept.");
        return false;
      }
      toast(words, undo ? () => void restore(before) : undefined);
      return true;
    },
    [store, update, restore, toast],
  );
  return { store, change };
}

/** What every Campaign Details tab is given. */
export type TabProps = { c: IcoCampaign; store: IcoStore; now: number; change: Change };

// ── Status ───────────────────────────────────────────────────────────────────

const TONE: Record<IcoStatus, BadgeTone> = { ongoing: "brand", expired: "error" };

export function IcoStatusBadge({ status }: { status: IcoStatus }) {
  return <Badge tone={TONE[status]}>{ICO_STATUS_WORD[status]}</Badge>;
}

/** The Figma's "II" after the badge on a paused campaign, with what it means on hover or focus. */
export function PausedMark({ since }: { since: number }) {
  const words = `Paused since ${dateTimeWords(since)}`;
  const { setAnchor, show, hide, node } = useHoverTip(words, "center", { wrap: true });
  return (
    <span
      ref={setAnchor}
      tabIndex={0}
      onPointerEnter={show}
      onPointerLeave={() => hide()}
      onFocus={show}
      onBlur={() => hide(true)}
      className="relative z-sticky inline-flex shrink-0 rounded-sm text-[color:var(--color-icon-secondary)] outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
    >
      <Icon icon={PauseIcon} size={20} aria-hidden />
      <span className="sr-only">{words}</span>
      {node}
    </span>
  );
}

/** The status cell: the badge, and the pause mark while a running campaign is paused. */
export function IcoStatusCell({ c, now }: { c: IcoCampaign; now: number }) {
  const status = icoStatusOf(c, now);
  return (
    <span className="inline-flex items-center gap-4">
      <IcoStatusBadge status={status} />
      {isPaused(c, now) && c.pausedAt !== null && <PausedMark since={c.pausedAt} />}
    </span>
  );
}

// ── Countdown chips ──────────────────────────────────────────────────────────

const pad = (n: number) => String(n).padStart(2, "0");

/** The Figma's "D: 02  H: 12  M: 34  S: 10" to a moment, ticking each second; once it has come, the moment. */
export function Countdown({ to, label }: { to: number; label: string }) {
  const now = useSecond();
  if (now === null) return <span className="text-text-tertiary">…</span>;
  if (to <= now) return <span className="tabular-nums">{dateTimeWords(to)}</span>;
  const c = countdownOf(to, now);
  return (
    <span role="timer" aria-label={`${label}: ${c.d} days, ${c.h} hours, ${c.m} minutes left`} className="inline-flex flex-wrap justify-end gap-2">
      {(
        [
          ["D", c.d],
          ["H", c.h],
          ["M", c.m],
          ["S", c.s],
        ] as const
      ).map(([k, v]) => (
        <span key={k} aria-hidden className="rounded-sm bg-bg-subtle px-2 text-sm font-regular leading-sm tabular-nums text-text-secondary">
          {k}: {pad(v)}
        </span>
      ))}
    </span>
  );
}

// ── IDEEZA's IDZ on a network ────────────────────────────────────────────────

/** What IDEEZA's wallet holds of a network's IDZ now: minted, less what is in the ICO contracts, staking
 *  rewards, airdrops, private sale releases and team releases. Null until every record is read. */
export function useTreasury(networkId: string | null, now: number | null): number | null {
  const coins = useCoins().store;
  const ico = useIco().store;
  const stake = useStake().store;
  const airdrop = useAirdrop().store;
  const sales = useSales().store;
  const vesting = useVesting().store;
  return React.useMemo(() => {
    if (!networkId || now === null || !coins || !ico || !stake || !airdrop || !sales || !vesting) return null;
    const today = fieldsOf(now).day;
    return treasuryOf(networkId, { coins, ico, stake, airdrop, sales: salesOf(sales, today), vestings: vestingsOf(vesting, today), now });
  }, [networkId, now, coins, ico, stake, airdrop, sales, vesting]);
}

// ── A button held with its reason ────────────────────────────────────────────

/** A DS Button that, while `held` names a reason, looks held, does nothing, and says why on hover or focus. */
export function HeldButton({ held, onClick, className, children, ...props }: ButtonProps & { held: string | null }) {
  const { setAnchor, show, hide, node } = useHoverTip(held ?? "", "center", { wrap: true });
  const reasonId = React.useId();
  return (
    <span
      ref={held ? setAnchor : undefined}
      className="relative inline-flex"
      onPointerEnter={held ? show : undefined}
      onPointerLeave={held ? () => hide() : undefined}
    >
      <Button
        {...props}
        type="button"
        aria-disabled={held ? true : undefined}
        aria-describedby={held ? reasonId : undefined}
        onFocus={held ? show : undefined}
        onBlur={held ? () => hide(true) : undefined}
        onClick={held ? undefined : onClick}
        className={cn(TAP, HELD, className)}
      >
        {children}
      </Button>
      {held && (
        <span id={reasonId} className="sr-only">
          {held}
        </span>
      )}
      {held && node}
    </span>
  );
}

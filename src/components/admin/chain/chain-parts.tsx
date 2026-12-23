"use client";

// Blockchain Network › Blockchain Network and Collections: the parts both pages share.
// - CopyAddress: an address as the Figma draws it (short, then the copy icon). The short form comes from
//   lib/admin/chains.ts (shortAddress); the copy puts the whole address on the clipboard and says so.
//   Never a link to a block explorer (the testnet demo rule): `tone="link"` only gives it the link ink
//   the Figma's Collection Address column has.
// - CopyText: a web address as text with its copy button (an explorer URL, an External Link).
// - NetworkStatusBadge: the Figma's Active (green) / Inactive (grey).
// - RowMenu: the row's ⋮ (the DS Menu), above the row's stretched link.
// - usePagedBy: the Figma's own rows a page (14 networks, 13 collections), the page back to 1 when what
//   is listed changes (the freelance kit's usePaged keeps 10).
// - What holds a network or a collection, so Delete (and a collection's chain and type) wait with why.

import * as React from "react";
import { Copy01Icon, MoreVerticalIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, IconButton, Menu, type MenuItem } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { useHoverTip } from "@/components/blog/list/hover-tip";
import {
  NETWORK_STATUS_WORD,
  holdingsWords,
  projectCountsOf,
  shortAddress,
  type AdminCollection,
  type ChainNetwork,
  type Holdings,
  type NetworkStatus,
} from "@/lib/admin/chains";
import type { Campaign, UtilityProject } from "@/lib/admin/presell";
import type { DayKey } from "@/lib/blog/date-range";
import { cn } from "@/lib/utils";
import { adminHref } from "../nav";

export const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
/** A held button looks held but stays focusable, so its reason is read (the Invite user dialog's). */
export const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";

export const NETWORKS_HREF = adminHref("blockchain-network/network");
export const COLLECTIONS_HREF = adminHref("blockchain-network/collections");
export const networkHref = (id: string) => `${NETWORKS_HREF}/${encodeURIComponent(id)}`;
/** The details page's ERC-20 Tokens section (the row menu's "ERC Tokens"). */
export const ERC_SECTION = "erc-20-tokens";

/** The moment a change is made (read when the admin acts, never while drawing). */
export const nowMs = () => Date.now();

// ── Addresses ────────────────────────────────────────────────────────────────

function useCopy() {
  const toast = usePostToast();
  return React.useCallback(
    async (text: string, done: string) => {
      try {
        await navigator.clipboard.writeText(text);
        toast(done);
      } catch {
        toast("This browser didn't allow copying. Select it and copy it by hand.");
      }
    },
    [toast],
  );
}

/** "0xCa…bfAD" and the copy icon; the whole address is the copy and the screen reader's words. */
export function CopyAddress({ address, what, tone = "plain" }: { address: string; what: string; tone?: "plain" | "link" }) {
  const copy = useCopy();
  return (
    <span className="relative z-sticky inline-flex items-center gap-2">
      <span title={address} className={cn("whitespace-nowrap font-mono text-sm leading-sm tabular-nums", tone === "link" ? "text-text-brand" : "text-text-primary")}>
        <span aria-hidden>{shortAddress(address)}</span>
        <span className="sr-only">{address}</span>
      </span>
      <IconButton
        type="button"
        hierarchy="ghost"
        size="sm"
        icon={<Icon icon={Copy01Icon} size={16} />}
        aria-label={`Copy the ${what}`}
        className={TAP}
        onClick={() => void copy(address, `${what[0].toUpperCase()}${what.slice(1)} copied.`)}
      />
    </span>
  );
}

/** A web address as text you can copy (never a link: the testnet demo rule). `cut` keeps it to its cell,
 *  the whole address in the DS Tooltip on hover or focus. */
export function CopyText({ text, what, cut = false }: { text: string; what: string; cut?: boolean }) {
  const copy = useCopy();
  const { setAnchor, show, hide, node } = useHoverTip(text, "start", { wrap: true });
  return (
    <span className="relative z-sticky inline-flex min-w-0 max-w-full items-center gap-2">
      {cut ? (
        <span
          ref={setAnchor}
          tabIndex={0}
          onPointerEnter={show}
          onPointerLeave={() => hide()}
          onFocus={show}
          onBlur={() => hide(true)}
          className="relative inline-flex min-w-0 max-w-[220px] rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
        >
          <span className="truncate text-sm leading-sm text-text-primary">{text}</span>
          {node}
        </span>
      ) : (
        <span className="min-w-0 break-all text-sm leading-sm text-text-primary">{text}</span>
      )}
      <IconButton
        type="button"
        hierarchy="ghost"
        size="sm"
        icon={<Icon icon={Copy01Icon} size={16} />}
        aria-label={`Copy the ${what}`}
        className={cn(TAP, "shrink-0")}
        onClick={() => void copy(text, `${what[0].toUpperCase()}${what.slice(1)} copied.`)}
      />
    </span>
  );
}

// ── Status ───────────────────────────────────────────────────────────────────

export function NetworkStatusBadge({ status }: { status: NetworkStatus }) {
  return <Badge tone={status === "active" ? "success" : "neutral"}>{NETWORK_STATUS_WORD[status]}</Badge>;
}

// ── The row's ⋮ ──────────────────────────────────────────────────────────────

export function RowMenu({ label, items }: { label: string; items: MenuItem[] }) {
  return (
    <Menu
      label={label}
      align="end"
      items={items}
      trigger={(props) => (
        // Income Sources' ⋮ (income-parts TxMenu): above the row's stretched link.
        <button
          {...props}
          type="button"
          aria-label={label}
          className="relative z-sticky inline-flex size-[32px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary outline-none hover:bg-bg-subtle hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
        >
          <Icon icon={MoreVerticalIcon} size={20} />
        </button>
      )}
    />
  );
}

// ── Paging (the Figma's own rows a page) ─────────────────────────────────────

export function usePagedBy<R>(rows: readonly R[], size: number, resetKey: string) {
  const [page, setPage] = React.useState(1);
  const [key, setKey] = React.useState(resetKey);
  if (key !== resetKey) {
    setKey(resetKey);
    setPage(1);
  }
  const pageCount = Math.max(1, Math.ceil(rows.length / size));
  const p = Math.min(page, pageCount);
  return { page: p, setPage, pageCount, pageRows: rows.slice((p - 1) * size, p * size) };
}

// ── What holds a network or a collection ─────────────────────────────────────

/** What a collection holds: the creators' minted projects in it, its Utility Projects and
 *  the campaigns that sell it. */
export function collectionHoldingsOf(c: AdminCollection, ctx: { today: DayKey; utility: readonly UtilityProject[]; campaigns: readonly Campaign[] }): Holdings {
  return {
    projects: projectCountsOf(ctx.today).get(c.id) ?? 0,
    utility: ctx.utility.filter((u) => u.collectionId === c.id).length,
    campaigns: ctx.campaigns.filter((x) => x.collectionId === c.id).length,
  };
}

/** "It holds 12 minted projects, so " + what can't be done. */
export const collectionHeldWords = (h: Holdings, so: string) => `It holds ${holdingsWords(h)}, so ${so}.`;

export type NetworkUsers = { collections: number; campaigns: number; coins?: number; sales?: number; stakes?: number };
/** What is on a network: its collections and the campaigns that sell on it, and Tokens' IDZ coins, ICO
 *  campaigns and stake contracts (counted by the network they name). */
export function networkUsersOf(
  n: ChainNetwork,
  ctx: { collections: readonly AdminCollection[]; campaigns: readonly Campaign[] } & Partial<Record<"coins" | "sales" | "stakes", readonly { networkId: string }[]>>,
): NetworkUsers {
  const on = (rows: readonly { networkId: string }[] | undefined) => rows?.filter((x) => x.networkId === n.id).length ?? 0;
  return { collections: on(ctx.collections), campaigns: on(ctx.campaigns), coins: on(ctx.coins), sales: on(ctx.sales), stakes: on(ctx.stakes) };
}

/** Why a network can't be deleted ("6 collections and 4 campaigns are on it, so it can't be deleted."), or
 *  null when nothing is on it. */
export function networkHeldWords(u: NetworkUsers): string | null {
  const parts: string[] = [];
  const add = (n: number | undefined, one: string, many: string) => {
    if (n) parts.push(`${n} ${n === 1 ? one : many}`);
  };
  add(u.collections, "collection", "collections");
  add(u.campaigns, "campaign", "campaigns");
  add(u.coins, "$IDZ coin", "$IDZ coins");
  add(u.sales, "ICO campaign", "ICO campaigns");
  add(u.stakes, "stake contract", "stake contracts");
  if (!parts.length) return null;
  const total = u.collections + u.campaigns + (u.coins ?? 0) + (u.sales ?? 0) + (u.stakes ?? 0);
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts[0];
  return `${list} ${total === 1 ? "is" : "are"} on it, so it can't be deleted.`;
}

"use client";

// Products › Campaign's and Utility Project's shared parts (Figma Super Admin V2 › "Presell campagin"
// 12873:224691, "Utility project" 13402:114495), in the panel's own parts:
// - the campaign status badge (the Figma's colours: Ongoing violet, Completed green, Expired red,
//   Scheduled amber, Canceled grey) and the Starts at / Ends at words in the status's text colour;
// - the row's ⋮ menu (View Details · Cancel, or View Details · Reveal, as the Figma draws per status);
// - the campaign moves, one way for the list and the details page: Cancel asks first (the Figma's "Cancel
//   Campaign?", danger) and is said in a toast with Undo; Reveal asks first (on the chain a reveal can't
//   be undone, so it has no Undo) and then shows the Figma's "Campaign Revealed!" with Ok;
// - an address or a hash shown short with a copy button (never a link to a block explorer);
// - paging by the Figma's own rows a page (14 campaigns, 13 NFTs, 9 Utility cards).

import * as React from "react";
import { Copy01Icon, MoreVerticalIcon, ViewIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, ConfirmDialog, IconButton, IntentBadge, Menu, ModalFrame, type BadgeTone, type MenuItem } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { shortAddress } from "@/lib/admin/chains";
import {
  CAMPAIGN_STATUS_WORD,
  campaignActionsOf,
  campaignStatusOf,
  canceled,
  claimsAt,
  revealed,
  withCampaign,
  type Campaign,
  type CampaignStatus,
  type CampaignsStore,
} from "@/lib/admin/presell";
import { cn } from "@/lib/utils";
import type { StoreApi } from "../chain/use-chain-stores";
import { adminHref } from "../nav";

export const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
/** A held button looks held but stays focusable, so its reason is read. */
export const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";

export const CAMPAIGNS_HREF = adminHref("products/campaign");
export const campaignHref = (id: string, tab?: "purchase") => `${CAMPAIGNS_HREF}/${encodeURIComponent(id)}${tab ? `?tab=${tab}` : ""}`;
export const UTILITY_HREF = adminHref("products/utility-project");

/** The Figma's rows a page. */
export const CAMPAIGNS_PER_PAGE = 14;
export const NFTS_PER_PAGE = 13;
export const UTILITY_PER_PAGE = 9;

// ── Status ───────────────────────────────────────────────────────────────────

const TONE: Record<CampaignStatus, BadgeTone> = { ongoing: "brand", completed: "success", expired: "error", scheduled: "warning", canceled: "neutral" };
/** The Figma draws the two date cells in the status's colour (body ink once Completed). */
export const DATE_INK: Record<CampaignStatus, string> = {
  ongoing: "text-text-brand",
  completed: "text-text-primary",
  expired: "text-text-error",
  scheduled: "text-text-warning",
  canceled: "text-text-tertiary",
};

export function CampaignStatusBadge({ status }: { status: CampaignStatus }) {
  return <Badge tone={TONE[status]}>{CAMPAIGN_STATUS_WORD[status]}</Badge>;
}

// ── Paging by a page's own size ──────────────────────────────────────────────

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

// ── A short address with its copy button ─────────────────────────────────────

/** "0x3f2a…9b1c" and a copy button; the whole address goes to the clipboard. */
export function CopyText({ value, what }: { value: string; what: string }) {
  const toast = usePostToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      toast(`${what} copied.`);
    } catch {
      toast(`This browser didn't allow copying. The ${what.toLowerCase()} is ${value}.`);
    }
  };
  return (
    <span className="inline-flex items-center gap-2">
      <span className="whitespace-nowrap font-regular tabular-nums" title={value}>
        {shortAddress(value)}
      </span>
      <IconButton
        type="button"
        hierarchy="ghost"
        size="sm"
        icon={<Icon icon={Copy01Icon} size={16} />}
        aria-label={`Copy the ${what.toLowerCase()}, ${value}`}
        className="relative z-sticky text-[color:var(--color-icon-brand)] max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
        onClick={copy}
      />
    </span>
  );
}

// ── The ⋮ trigger ────────────────────────────────────────────────────────────

/** The row's or card's ⋮ (above a row's stretched link). */
export function DotsMenu({ label, items }: { label: string; items: MenuItem[] }) {
  return (
    <Menu
      label={label}
      align="end"
      items={items}
      trigger={(props) => (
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

/** The campaign row's ⋮: View Details, then Cancel or Reveal as its status allows. */
export function CampaignMenu({ c, status, onDetails, onCancel, onReveal }: { c: Campaign; status: CampaignStatus; onDetails: () => void; onCancel: () => void; onReveal: () => void }) {
  const items: MenuItem[] = campaignActionsOf(status).map((a) =>
    a === "details"
      ? { id: a, label: "View Details", onSelect: onDetails }
      : a === "cancel"
        ? { id: a, label: "Cancel", danger: true, onSelect: onCancel }
        : { id: a, label: "Reveal", onSelect: onReveal },
  );
  return <DotsMenu label={`Actions for ${c.name}`} items={items} />;
}

// ── Cancel and Reveal ────────────────────────────────────────────────────────

type Ask = { to: "cancel" | "reveal" | "revealed"; id: string } | null;

/** Cancel and Reveal, one way for the list and the details: each asks first; Cancel is said in a toast with
 *  Undo (the record put back), Reveal ends on the Figma's "Campaign Revealed!". */
export function useCampaignMoves(api: StoreApi<CampaignsStore, Campaign>, now: number | null) {
  const toast = usePostToast();
  const { store, rows, update, restore } = api;
  const [ask, setAsk] = React.useState<Ask>(null);
  const target = ask && rows ? (rows.find((c) => c.id === ask.id) ?? null) : null;
  const close = () => setAsk(null);

  const allowed = React.useCallback(
    (c: Campaign, a: "cancel" | "reveal") => now !== null && campaignActionsOf(campaignStatusOf(c, now)).includes(a),
    [now],
  );
  const cancel = React.useCallback((c: Campaign) => allowed(c, "cancel") && setAsk({ to: "cancel", id: c.id }), [allowed]);
  const reveal = React.useCallback((c: Campaign) => allowed(c, "reveal") && setAsk({ to: "reveal", id: c.id }), [allowed]);

  const doCancel = () => {
    if (!target || !store) return close();
    const before = store;
    if (!update((s) => withCampaign(s, canceled(target, Date.now())))) {
      toast("This browser's storage is full, so the change wasn't kept.");
      return close();
    }
    close();
    toast(`${target.name} is canceled.`, () => {
      restore(before);
    });
  };
  const doReveal = () => {
    if (!target || !store) return close();
    if (!update((s) => withCampaign(s, revealed(target, Date.now())))) {
      toast("This browser's storage is full, so the change wasn't kept.");
      return close();
    }
    setAsk({ to: "revealed", id: target.id });
  };

  const claimed = target && now !== null ? claimsAt(target, now).length : 0;
  const dialogs = (
    <>
      <ConfirmDialog
        open={ask?.to === "cancel" && !!target}
        title="Cancel Campaign?"
        confirmLabel="Yes, cancel it"
        cancelLabel="Keep it"
        tone="danger"
        onConfirm={doCancel}
        onCancel={close}
      >
        {target
          ? `Are you sure you want to cancel ${target.name}? No one can claim its NFTs from now on${claimed ? `; the ${claimed} already claimed stay with their buyers` : ""}. It stays on your campaign list as Canceled.`
          : ""}
      </ConfirmDialog>
      <ConfirmDialog
        open={ask?.to === "reveal" && !!target}
        title={target ? `Reveal ${target.name}?` : "Reveal?"}
        confirmLabel="Reveal"
        tone="primary"
        icon={ViewIcon}
        onConfirm={doReveal}
        onCancel={close}
      >
        {target
          ? `Buyers see the NFT they claimed in place of “${target.placeholder.name}”, and the campaign is Completed. On the chain a reveal can't be undone.`
          : ""}
      </ConfirmDialog>
      <ModalFrame
        open={ask?.to === "revealed" && !!target}
        onClose={close}
        title="Campaign Revealed!"
        icon={<IntentBadge tone="primary" icon={ViewIcon} />}
        size="xs"
        sheet
        footer={
          <Button type="button" hierarchy="primary" size="md" className={cn("w-full", TAP)} onClick={close}>
            Ok
          </Button>
        }
      >
        <p className="m-0 text-md leading-md text-text-secondary">{target ? `${target.name} is revealed. Buyers now see the NFT they claimed.` : ""}</p>
      </ModalFrame>
    </>
  );
  return { cancel, reveal, dialogs, covered: !!ask };
}

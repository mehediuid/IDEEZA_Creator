"use client";

// What the admin does to a network, one way for the list and the details page:
// - the row's ⋮ (Figma 2324:461005): View Details · Inactive chain (Active chain on an inactive one) ·
//   Edit blockchain network · ERC Tokens (the details page's ERC-20 Tokens) · Delete (danger; greyed with
//   why while a collection, a campaign, a coin, an ICO campaign or a stake contract is on it);
// - Create / Edit in the drawer (network-form.tsx); Inactive / Active at once; Delete after the Figma's
//   confirm (2373:66564, naming the network). Each change is said in a toast with Undo (the record put
//   back as it was).

import * as React from "react";
import { useRouter } from "next/navigation";
import { Delete02Icon } from "@hugeicons/core-free-icons";
import { ConfirmDialog, type MenuItem } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import {
  EMPTY_NETWORK_DRAFT,
  draftOfNetwork,
  networkOfDraft,
  withNetwork,
  withNetworkStatus,
  withoutNetwork,
  type ChainNetwork,
  type NetworkDraft,
  type NetworksStore,
} from "@/lib/admin/chains";
import { ERC_SECTION, networkHeldWords, nowMs, networkHref, networkUsersOf } from "./chain-parts";
import { NetworkFormDrawer } from "./network-form";
import { useCampaigns, useCollections, useNetworks } from "./use-chain-stores";
import { icoCampaignsOf } from "@/lib/admin/ico";
import { stakeContractsOf } from "@/lib/admin/stake-admin";
import { coinsOf } from "@/lib/admin/tokens";
import { useCoins, useIco, useStake } from "../tokens/use-token-stores";

type Open = { kind: "create" } | { kind: "edit"; id: string } | { kind: "delete"; id: string } | null;

const FULL = "This browser's storage is full, so the change wasn't kept.";

export function useNetworkActions() {
  const router = useRouter();
  const toast = usePostToast();
  const networks = useNetworks();
  const collections = useCollections();
  const campaigns = useCampaigns();
  const coins = useCoins().store;
  const ico = useIco().store;
  const stake = useStake().store;
  const [open, setOpen] = React.useState<Open>(null);

  const rows = networks.rows;
  const byId = React.useCallback((id: string) => rows?.find((n) => n.id === id) ?? null, [rows]);

  /** Why it can't be deleted now, or null; said while they are still being read. */
  const heldOf = React.useCallback(
    (n: ChainNetwork): string | null =>
      collections.rows && campaigns.rows && coins && ico && stake
        ? networkHeldWords(
            networkUsersOf(n, { collections: collections.rows, campaigns: campaigns.rows, coins: coinsOf(coins), sales: icoCampaignsOf(ico), stakes: stakeContractsOf(stake) }),
          )
        : "Checking what is on it…",
    [collections.rows, campaigns.rows, coins, ico, stake],
  );

  const change = React.useCallback(
    (fn: (s: NetworksStore) => NetworksStore, words: string): boolean => {
      const before = networks.store;
      if (!before) return false;
      if (!networks.update(fn)) {
        toast(FULL);
        return false;
      }
      toast(words, () => {
        networks.restore(before);
      });
      return true;
    },
    [networks, toast],
  );

  const toggle = React.useCallback(
    (n: ChainNetwork) => {
      const to = n.status === "active" ? "inactive" : "active";
      change((s) => withNetworkStatus(s, n, to, nowMs()), to === "inactive" ? `${n.name} is Inactive now.` : `${n.name} is Active again.`);
    },
    [change],
  );

  const menuItemsOf = React.useCallback(
    (n: ChainNetwork): MenuItem[] => {
      const held = heldOf(n);
      return [
        { id: "details", label: "View Details", onSelect: () => router.push(networkHref(n.id)) },
        { id: "status", label: n.status === "active" ? "Inactive chain" : "Active chain", onSelect: () => toggle(n) },
        { id: "edit", label: "Edit blockchain network", onSelect: () => setOpen({ kind: "edit", id: n.id }) },
        { id: "erc", label: "ERC Tokens", onSelect: () => router.push(`${networkHref(n.id)}#${ERC_SECTION}`) },
        { id: "delete", label: "Delete", danger: !held, disabled: !!held, hint: held ?? undefined, onSelect: () => setOpen({ kind: "delete", id: n.id }) },
      ];
    },
    [heldOf, router, toggle],
  );

  const editing = open?.kind === "edit" ? byId(open.id) : null;
  const deleting = open?.kind === "delete" ? byId(open.id) : null;
  const close = () => setOpen(null);

  const save = (d: NetworkDraft): boolean => {
    const n = networkOfDraft(d, editing, nowMs());
    const ok = change((s) => withNetwork(s, n), editing ? `Changes to ${n.name} are saved.` : `${n.name} is created.`);
    if (ok) close();
    return ok;
  };

  const dialogs = (
    <>
      {rows && (open?.kind === "create" || editing) && (
        <NetworkFormDrawer
          key={editing?.id ?? "create"}
          initial={editing ? draftOfNetwork(editing) : EMPTY_NETWORK_DRAFT}
          editing={editing}
          rows={rows}
          onSave={save}
          onClose={close}
        />
      )}
      <ConfirmDialog
        open={!!deleting}
        title="Delete Blockchain Network?"
        confirmLabel="Yes, Delete"
        tone="danger"
        icon={Delete02Icon}
        onConfirm={() => {
          if (!deleting) return;
          if (heldOf(deleting)) return close();
          if (change((s) => withoutNetwork(s, deleting.id), `${deleting.name} is deleted.`)) close();
        }}
        onCancel={close}
      >
        {deleting ? `Are you sure you want to delete ${deleting.name} from your blockchain list? Once deleted, it is gone from the list.` : ""}
      </ConfirmDialog>
    </>
  );

  return {
    rows,
    collections: collections.rows,
    menuItemsOf,
    openCreate: () => setOpen({ kind: "create" }),
    openEdit: (n: ChainNetwork) => setOpen({ kind: "edit", id: n.id }),
    dialogs,
  };
}

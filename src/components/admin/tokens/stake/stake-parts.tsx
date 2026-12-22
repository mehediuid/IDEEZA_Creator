"use client";

// Tokens › Stake's shared parts (Figma Super Admin V2 › "Stake" 12969:98184), one place for the list and
// Stake Details:
// - the contract's status badge (the Figma's chips: Active green, Pause yellow, Blocked red) and a config's
//   (Active green, Inactive grey);
// - the contract row's ⋮ (frame 04): Edit · View Details · Create Stake Config · Deposit Reward $IDZ · Pause
//   Contract · Block Contract (danger) · Delete (danger). A paused contract reads Resume Contract in Pause's
//   place, a blocked one Unblock Contract in Block's (states the Figma doesn't draw). A row that can't act now
//   stays greyed with why (a blocked contract takes no new config or reward; Delete while stakes are in it);
// - the contract moves (Pause / Resume / Block / Unblock / Delete), each asking first (the Figma draws no
//   confirm; on the chain none can be taken back silently) and said in a toast with Undo. A creator-side
//   contract's status is written to the creator side's own record (wallet/use-earn-stores useStakeAdmin), so
//   creators see it at once; the others to this browser's Stake record;
// - the tokens a network offers for a reward (IDZ, the network's own coin, its ERC-20 tokens: the Figma's
//   "IDZ · MATIC-Native Token · USDT-USDT …" list).

import * as React from "react";
import { Delete02Icon, PauseIcon, PlayIcon, SquareLock02Icon, SquareUnlock02Icon } from "@hugeicons/core-free-icons";
import { Badge, ConfirmDialog, type BadgeTone, type MenuItem, type SelectOption } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import type { ChainNetwork } from "@/lib/admin/chains";
import {
  CONTRACT_STATUS_WORD,
  configsOf,
  contractDeleteHoldOf,
  contractFiguresOf,
  statusOfContract,
  type AdminStakeContract,
  type StakeStore,
} from "@/lib/admin/stake-admin";
import type { ContractStatus } from "@/lib/wallet/staking";
import { withContractStatus } from "@/lib/wallet/staking";
import { useStakeAdmin, writeStakeAdmin } from "@/lib/wallet/use-earn-stores";
import { adminHref } from "../../nav";
import { DotsMenu } from "../../presell/presell-parts";
import { useStake } from "../use-token-stores";

export { CopyText, DotsMenu, HELD, TAP, usePagedBy } from "../../presell/presell-parts";

export const STAKE_HREF = adminHref("tokens/stake");
export const contractHref = (id: string) => `${STAKE_HREF}/${encodeURIComponent(id)}`;

/** The Figma's rows a page: 14 contracts (frame 03), 8 configs and 8 stakes (frames 19, 26). */
export const CONTRACTS_PER_PAGE = 14;
export const CONFIGS_PER_PAGE = 8;

// ── Status ───────────────────────────────────────────────────────────────────

const CONTRACT_TONE: Record<ContractStatus, BadgeTone> = { active: "success", paused: "warning", blocked: "error" };
export function ContractStatusBadge({ status }: { status: ContractStatus }) {
  return <Badge tone={CONTRACT_TONE[status]}>{CONTRACT_STATUS_WORD[status]}</Badge>;
}
export function ConfigStatusBadge({ active }: { active: boolean }) {
  return <Badge tone={active ? "success" : "neutral"}>{active ? "Active" : "Inactive"}</Badge>;
}

// ── Tokens a network offers ──────────────────────────────────────────────────

/** IDZ first, then the network's own coin, then its ERC-20 tokens (the Figma's list, from Blockchain Network). */
export function rewardTokensOf(n: ChainNetwork | null): SelectOption[] {
  const out: SelectOption[] = [{ value: "IDZ", label: "IDZ", sub: "IDEEZA Token" }];
  if (!n) return out;
  if (n.symbol && n.symbol !== "IDZ") out.push({ value: n.symbol, label: n.symbol, sub: "Native Token" });
  for (const t of n.tokens) if (!out.some((o) => o.value === t.symbol)) out.push({ value: t.symbol, label: t.symbol, sub: t.name });
  return out;
}
/** "$IDZ" for IDEEZA's token, the symbol for any other. */
export const tokenWords = (symbol: string) => (symbol.toUpperCase() === "IDZ" ? "$IDZ" : symbol);

/** Why nothing new can go into a contract now, or null. */
export function newWorkHoldOf(status: ContractStatus, network: ChainNetwork | null): string | null {
  if (status === "blocked") return "This contract is blocked. Unblock it first.";
  if (network && network.status !== "active") return `${network.name} is inactive on Blockchain Network.`;
  return null;
}

// ── The contract's ⋮ ─────────────────────────────────────────────────────────

export type ContractMove = "pause" | "resume" | "block" | "unblock" | "delete";

export function ContractMenu({
  c,
  status,
  network,
  deleteHold,
  onEdit,
  onDetails,
  onConfig,
  onDeposit,
  onMove,
}: {
  c: AdminStakeContract;
  status: ContractStatus;
  network: ChainNetwork | null;
  deleteHold: string | null;
  onEdit: () => void;
  onDetails: () => void;
  onConfig: () => void;
  onDeposit: () => void;
  onMove: (m: ContractMove) => void;
}) {
  const hold = newWorkHoldOf(status, network);
  const items: MenuItem[] = [
    { id: "edit", label: "Edit", onSelect: onEdit },
    { id: "details", label: "View Details", onSelect: onDetails },
    { id: "config", label: "Create Stake Config", disabled: !!hold, hint: hold ?? undefined, onSelect: onConfig },
    { id: "deposit", label: "Deposit Reward $IDZ", disabled: !!hold, hint: hold ?? undefined, onSelect: onDeposit },
    status === "paused"
      ? { id: "resume", label: "Resume Contract", onSelect: () => onMove("resume") }
      : {
          id: "pause",
          label: "Pause Contract",
          disabled: status === "blocked",
          hint: status === "blocked" ? "A blocked contract can't be paused. Unblock it first." : undefined,
          onSelect: () => onMove("pause"),
        },
    status === "blocked"
      ? { id: "unblock", label: "Unblock Contract", onSelect: () => onMove("unblock") }
      : { id: "block", label: "Block Contract", danger: true, onSelect: () => onMove("block") },
    { id: "delete", label: "Delete", danger: !deleteHold, disabled: !!deleteHold, hint: deleteHold ?? undefined, onSelect: () => onMove("delete") },
  ];
  return <DotsMenu label={`Actions for ${c.name}`} items={items} />;
}

// ── The moves ────────────────────────────────────────────────────────────────

const AFTER: Record<Exclude<ContractMove, "delete">, ContractStatus> = { pause: "paused", resume: "active", block: "blocked", unblock: "active" };

const ASK: Record<ContractMove, { title: string; confirm: string; tone: "danger" | "primary"; icon: typeof PauseIcon }> = {
  pause: { title: "Pause this contract?", confirm: "Pause Contract", tone: "primary", icon: PauseIcon },
  resume: { title: "Resume this contract?", confirm: "Resume Contract", tone: "primary", icon: PlayIcon },
  block: { title: "Block this contract?", confirm: "Block Contract", tone: "danger", icon: SquareLock02Icon },
  unblock: { title: "Unblock this contract?", confirm: "Unblock Contract", tone: "primary", icon: SquareUnlock02Icon },
  delete: { title: "Delete this contract?", confirm: "Delete", tone: "danger", icon: Delete02Icon },
};

function askWordsOf(m: ContractMove, c: AdminStakeContract, configs: number): string {
  const creators = c.creator ? " Creators see this in their wallet at once." : "";
  if (m === "pause") return `${c.name} takes no new stake, claim or withdrawal until you resume it. Stakes in it keep counting.${creators}`;
  if (m === "resume") return `${c.name} takes stakes, claims and withdrawals again.${creators}`;
  if (m === "block") return `${c.name} is frozen: nothing can be staked, claimed or withdrawn until you unblock it.${creators}`;
  if (m === "unblock") return `${c.name} is Active again: people can stake, claim and withdraw.${creators}`;
  return `${c.name} leaves the Stake Deploy list${configs ? ` with its ${configs} stake ${configs === 1 ? "config" : "configs"}` : ""}.`;
}

const TOAST: Record<ContractMove, (name: string) => string> = {
  pause: (n) => `${n} is paused.`,
  resume: (n) => `${n} is Active again.`,
  block: (n) => `${n} is blocked.`,
  unblock: (n) => `${n} is unblocked and Active again.`,
  delete: (n) => `${n} is deleted.`,
};

/** Pause, Resume, Block, Unblock and Delete, one way for the list and Stake Details. `onDeleted` runs after
 *  a delete (Stake Details goes back to the list). */
export function useContractMoves(now: number | null, onDeleted?: () => void) {
  const toast = usePostToast();
  const { store, update, restore } = useStake();
  const shared = useStakeAdmin();
  const [ask, setAsk] = React.useState<{ move: ContractMove; c: AdminStakeContract } | null>(null);
  const close = () => setAsk(null);

  const statusOf = React.useCallback(
    (c: AdminStakeContract): ContractStatus | null => (store && shared ? statusOfContract(c, store, shared) : null),
    [store, shared],
  );
  const deleteHoldOf = React.useCallback(
    (c: AdminStakeContract): string | null => (store && now !== null ? contractDeleteHoldOf(c, contractFiguresOf(c, store, now)) : "Reading the contract…"),
    [store, now],
  );

  const move = React.useCallback(
    (c: AdminStakeContract, m: ContractMove) => {
      if (m === "delete" && deleteHoldOf(c)) return;
      setAsk({ move: m, c });
    },
    [deleteHoldOf],
  );

  const run = () => {
    if (!ask || !store || !shared) return close();
    const { move: m, c } = ask;
    let ok: boolean;
    let undo: () => void;
    if (m === "delete") {
      const before: StakeStore = store;
      ok = update((s) => ({ ...s, deletedContracts: [...new Set([...s.deletedContracts, c.id])] }));
      undo = () => restore(before);
    } else if (c.creator) {
      const before = shared;
      ok = writeStakeAdmin(withContractStatus(shared, c.id, AFTER[m]));
      undo = () => writeStakeAdmin(before);
    } else {
      const before: StakeStore = store;
      const to = AFTER[m];
      ok = update((s) => {
        const status = { ...s.status };
        if (to === "active") delete status[c.id];
        else status[c.id] = to;
        return { ...s, status };
      });
      undo = () => restore(before);
    }
    close();
    if (!ok) {
      toast("This browser's storage is full, so the change wasn't kept.");
      return;
    }
    toast(TOAST[m](c.name), undo);
    if (m === "delete") onDeleted?.();
  };

  const a = ask ? ASK[ask.move] : null;
  const dialogs = (
    <ConfirmDialog
      open={!!ask}
      title={a?.title ?? ""}
      confirmLabel={a?.confirm ?? "Confirm"}
      tone={a?.tone ?? "primary"}
      icon={a?.icon}
      onConfirm={run}
      onCancel={close}
    >
      {ask && store ? askWordsOf(ask.move, ask.c, configsOf(store, ask.c.id).length) : ""}
    </ConfirmDialog>
  );
  return { move, dialogs, open: !!ask, statusOf, deleteHoldOf };
}

"use client";

// Tokens › Stake's forms, opened one way from the Stake Deploy list and from Stake Details: Create New Stake
// Contract and its Edit, Create New Stake Config and Edit Stake Config, Deposit Reward. Each save writes this
// browser's Stake record and is said in a toast with Undo (the record put back as it was).

import * as React from "react";
import { usePostToast } from "@/components/innovations/toast";
import { networkById } from "@/lib/admin/chains";
import {
  configsOf,
  configStakedOf,
  stakeContractById,
  stakeContractsOf,
  type AdminStakeContract,
  type RewardDeposit,
  type StakeConfig,
  type StakeStore,
} from "@/lib/admin/stake-admin";
import { countWords } from "@/lib/admin/tokens";
import { useNetworks } from "../../chain/use-chain-stores";
import { useStake } from "../use-token-stores";
import { ConfigDialog } from "./config-dialog";
import { ContractDialog } from "./contract-dialog";
import { DepositDialog } from "./deposit-dialog";
import { tokenWords } from "./stake-parts";
import { useTreasury } from "./use-treasury";

type Open =
  | { kind: "add" }
  | { kind: "edit"; id: string }
  | { kind: "config"; id: string }
  | { kind: "edit-config"; id: string; configId: string }
  | { kind: "deposit"; id: string }
  | null;

export function useStakeDialogs(now: number | null, onAdded?: (c: AdminStakeContract) => void) {
  const toast = usePostToast();
  const { store, update, restore } = useStake();
  const nets = useNetworks().rows;
  const treasury = useTreasury(now);
  const [open, setOpen] = React.useState<Open>(null);
  const close = () => setOpen(null);

  const keep = (change: (s: StakeStore) => StakeStore, words: string): boolean => {
    if (!store) return false;
    const before = store;
    if (!update(change)) return false;
    close();
    toast(words, () => {
      restore(before);
    });
    return true;
  };

  const rows = store ? stakeContractsOf(store) : [];
  const c = open && open.kind !== "add" && store ? stakeContractById(store, open.id) : null;
  const network = c && nets ? networkById(nets, c.networkId) : null;

  let dialog: React.ReactNode = null;
  if (store && open?.kind === "add") {
    dialog = (
      <ContractDialog
        editing={null}
        rows={rows}
        staked={0}
        onClose={close}
        onSave={(x) => {
          const ok = keep(
            (s) => ({ ...s, contracts: { ...s.contracts, [x.id]: x } }),
            `${x.name} is deployed on ${nets ? (networkById(nets, x.networkId)?.name ?? "its blockchain") : "its blockchain"}.`,
          );
          if (ok) onAdded?.(x);
          return ok;
        }}
      />
    );
  } else if (store && c && open?.kind === "edit" && now !== null) {
    const staked = configsOf(store, c.id).reduce((n, cfg) => n + configStakedOf(cfg.id, c.id, now, store), 0);
    dialog = (
      <ContractDialog
        editing={c}
        rows={rows}
        staked={staked}
        onClose={close}
        onSave={(x) => keep((s) => ({ ...s, contracts: { ...s.contracts, [x.id]: x } }), `${x.name} is saved.`)}
      />
    );
  } else if (store && c && (open?.kind === "config" || open?.kind === "edit-config")) {
    const siblings = configsOf(store, c.id);
    const editing = open.kind === "edit-config" ? (siblings.find((x) => x.id === open.configId) ?? null) : null;
    dialog = (
      <ConfigDialog
        contract={c}
        network={network}
        editing={editing}
        siblings={siblings}
        onClose={close}
        onSave={(x: StakeConfig) =>
          keep(
            (s) => ({ ...s, configs: { ...s.configs, [x.id]: x } }),
            editing ? `${x.name} is updated.` : `${x.name} is created in ${c.name}${x.active ? "" : " as Inactive"}.`,
          )
        }
      />
    );
  } else if (store && c && open?.kind === "deposit") {
    dialog = (
      <DepositDialog
        c={c}
        network={network}
        balance={treasury ? treasury(c.networkId) : null}
        onClose={close}
        onDeposit={(d: RewardDeposit) =>
          keep((s) => ({ ...s, deposits: [...s.deposits, d] }), `${countWords(d.amount)} ${tokenWords(d.token)} deposited into ${c.name} as rewards.`)
        }
      />
    );
  }

  return {
    openAdd: () => setOpen({ kind: "add" }),
    openEdit: (x: AdminStakeContract) => setOpen({ kind: "edit", id: x.id }),
    openConfig: (x: AdminStakeContract) => setOpen({ kind: "config", id: x.id }),
    openEditConfig: (x: AdminStakeContract, cfg: StakeConfig) => setOpen({ kind: "edit-config", id: x.id, configId: cfg.id }),
    openDeposit: (x: AdminStakeContract) => setOpen({ kind: "deposit", id: x.id }),
    dialog,
    covered: !!dialog,
  };
}

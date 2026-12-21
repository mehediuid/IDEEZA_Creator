"use client";

// Tokens › Stake › "Stake Deploy" (Figma Super Admin V2 › Stake 12969:98184: the list 98185, its row ⋮ 98712,
// loading 98321, blank 98706), in the panel's own parts, laid out as Withdraw Request's list.
// - Header "Stake Deploy", "Sample contracts". Toolbar as the Figma's: search by name or chain id, and
//   "Add New Contract" (the page's one brand fill) on the right.
// - The table (freelance DataTable): Contract Name · Chain ID · Contract Address (short, with copy; never a
//   link to a block explorer) · Max Token Per Wallet · Max Token Amount · Status (Active / Pause / Blocked) ·
//   ⋮ (stake-parts ContractMenu). 14 a page; a row opens Stake Details. DS Skeleton rows while the records
//   are read; the no-match line with Clear filters; the Figma's blank card (a DS StateCard, its placeholder
//   words made real) with a secondary Add New Contract when there are none.
// Shared decisions: tokens in countWords / idzWords; every change said in a toast with Undo; a control that
// can't act now greyed with why; acting on the chain (deploy, deposit, create a config) connects the wallet
// first. Sample contracts: the creator side's four (their Pause / Block reach creators) and an older pool.

import * as React from "react";
import { useRouter } from "next/navigation";
import { Layers01Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Page, PageHeader, SearchInput, Skeleton, StateCard } from "@/components/ideeza";
import { DataTable, Pager, type Column } from "@/components/freelance/kit";
import { cn } from "@/lib/utils";
import { PostToastProvider } from "@/components/innovations/toast";
import { networkById } from "@/lib/admin/chains";
import { CONTRACT_STATUS_WORD, stakeContractsOf, statusOfContract, type AdminStakeContract } from "@/lib/admin/stake-admin";
import { idzWords } from "@/lib/admin/tokens";
import type { ContractStatus } from "@/lib/wallet/staking";
import { useStakeAdmin } from "@/lib/wallet/use-earn-stores";
import { useNetworks } from "../../chain/use-chain-stores";
import { useMinute, useStake } from "../use-token-stores";
import { CONTRACTS_PER_PAGE, ContractMenu, ContractStatusBadge, CopyText, TAP, contractHref, useContractMoves, usePagedBy } from "./stake-parts";
import { useStakeDialogs } from "./stake-dialogs";

const TITLE = "Stake Deploy";
const HEADER_META = <Badge tone="neutral">Sample contracts</Badge>;

type Row = AdminStakeContract & { status: ContractStatus };

export function StakePage() {
  return (
    <PostToastProvider>
      <Page>
        <Contracts />
      </Page>
    </PostToastProvider>
  );
}

const COLUMNS: readonly Column<Row>[] = [
  { key: "name", label: "Contract Name", cell: (c) => <span className="font-medium text-text-primary">{c.name}</span>, className: "min-w-[180px]" },
  { key: "chain", label: "Chain ID", cell: (c) => <span className="whitespace-nowrap tabular-nums">{c.chainId}</span> },
  { key: "address", label: "Contract Address", cell: (c) => <CopyText value={c.address} what="Contract address" /> },
  { key: "per", label: "Max Token Per Wallet", cell: (c) => <span className="whitespace-nowrap tabular-nums">{idzWords(c.maxPerWallet)}</span> },
  { key: "max", label: "Max Token Amount", cell: (c) => <span className="whitespace-nowrap tabular-nums">{idzWords(c.maxAmount)}</span> },
  { key: "status", label: "Status", cell: (c) => <ContractStatusBadge status={c.status} /> },
];

function Contracts() {
  const router = useRouter();
  const now = useMinute();
  const { store } = useStake();
  const shared = useStakeAdmin();
  const nets = useNetworks().rows;
  const [q, setQ] = React.useState("");
  const moves = useContractMoves(now);
  const forms = useStakeDialogs(now);

  const rows: Row[] | null = React.useMemo(
    () => (store && shared ? stakeContractsOf(store).map((c) => ({ ...c, status: statusOfContract(c, store, shared) })) : null),
    [store, shared],
  );
  const listed = React.useMemo(() => {
    if (!rows) return [];
    const t = q.trim().toLowerCase();
    return t ? rows.filter((c) => c.name.toLowerCase().includes(t) || String(c.chainId).includes(t)) : rows;
  }, [rows, q]);
  const { page, setPage, pageCount, pageRows } = usePagedBy(listed, CONTRACTS_PER_PAGE, q);

  const add = (
    <Button
      type="button"
      hierarchy="primary"
      size="md"
      className={cn(TAP, "ml-auto")}
      iconLeading={<Icon icon={PlusSignIcon} size={16} />}
      onClick={forms.openAdd}
    >
      Add New Contract
    </Button>
  );

  const loading = !rows || !nets || now === null;
  return (
    <>
      <PageHeader title={TITLE} meta={HEADER_META} />
      {loading ? (
        <Loading />
      ) : rows.length === 0 ? (
        <div className="flex justify-center py-24">
          <StateCard
            tone="empty"
            icon={<Icon icon={Layers01Icon} size={32} />}
            title="No stake contracts yet"
            body="Deploy a stake contract, then add the configs people can stake in."
            action={
              <Button
                type="button"
                hierarchy="secondary"
                size="md"
                className={TAP}
                iconLeading={<Icon icon={PlusSignIcon} size={16} />}
                onClick={forms.openAdd}
              >
                Add New Contract
              </Button>
            }
          />
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          <div className="flex flex-wrap items-center justify-between gap-6 [container-type:inline-size]">
            <SearchInput
              value={q}
              onValueChange={setQ}
              onClear={() => setQ("")}
              placeholder="Search by name or chain id"
              aria-label="Search by name or chain id"
              containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
            />
            {add}
          </div>
          {listed.length > 0 ? (
            <>
              <DataTable<Row>
                caption="Stake contracts"
                columns={COLUMNS}
                rows={pageRows}
                rowKey={(c) => c.id}
                hrefOf={(c) => contractHref(c.id)}
                rowLabel={(c) => `${c.name}, chain ID ${c.chainId}, ${CONTRACT_STATUS_WORD[c.status]}, stake details`}
                menuOf={(c) => (
                  <ContractMenu
                    c={c}
                    status={c.status}
                    network={networkById(nets, c.networkId)}
                    deleteHold={moves.deleteHoldOf(c)}
                    onEdit={() => forms.openEdit(c)}
                    onDetails={() => router.push(contractHref(c.id))}
                    onConfig={() => forms.openConfig(c)}
                    onDeposit={() => forms.openDeposit(c)}
                    onMove={(m) => moves.move(c, m)}
                  />
                )}
              />
              <Pager page={page} pageCount={pageCount} onChange={setPage} />
            </>
          ) : (
            <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
              <p className="m-0 text-md leading-md text-text-primary">No stake contracts match “{q.trim()}”.</p>
              <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setQ("")}>
                Clear filters
              </Button>
            </div>
          )}
        </div>
      )}
      {forms.dialog}
      {moves.dialogs}
    </>
  );
}

function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading stake contracts" className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-6">
        <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
        <Skeleton className="h-[40px] w-[180px] rounded-lg" />
      </div>
      <div className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
        {Array.from({ length: CONTRACTS_PER_PAGE }, (_, i) => (
          <Skeleton key={i} className="h-[20px] w-full rounded-md" />
        ))}
      </div>
    </div>
  );
}

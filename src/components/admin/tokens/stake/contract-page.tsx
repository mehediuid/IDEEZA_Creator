"use client";

// Tokens › Stake › one contract, "Stake Details" (Figma Super Admin V2 › Stake 12969:100592, empty 100757,
// config ⋮ 100895 / 102228, currency lists 101061 / 101227, Staking History 101393 … 101730, Edit Stake
// Config 102394, Delete 102543), in the panel's own parts, laid out as a campaign's details page:
// - breadcrumb Stake Deploy › Stake Details (the Figma's page has no way back), title "Stake Details", the
//   contract's name under it;
// - the info card (freelance Panel + FactColumns): Contract Name, Chain Name, Chain ID, Status, Contract
//   Address (short, with copy), Total Config | Max Token Per Wallet, Max Token Amount, Total Stake Amount,
//   Current Stake Amount, Deposit Amount and Total Claim Amount, the last two each with the Figma's currency
//   list IDZ · USD · AUD · GBP · CAD (lib/admin/stake-admin.ts contractFiguresOf, inCurrency: the figure
//   follows the pick; the Figma showed "$1000" while IDZ was picked);
// - the Figma's two tabs, Config List · Staking History (DS PillTabs, kept in the address ?tab=history);
// - Config List: search by config name, "Add New Stake Config" (the page's one brand fill; greyed with why on
//   a blocked contract), the table Config Name · APR · Reward Interval · Lockup Period · Stake Amount · Auto
//   Renewal · Grace Period · Status · ⋮ (Inactive or Active · Edit · Delete; Delete greyed while people
//   still have IDZ in it; it asks first, "Delete stake config"), 8 a page; "No config found" when empty;
// - Staking History: the Figma repeats the config table here; this lists the stakes instead (who staked,
//   how much, when, the lockup's end, where it stands, the reward): Stake ID · User · Config Name · Stake
//   Amount · Staked on · Lockup ends · Status · Reward, with "Search by config or user name" and the Figma's
//   Config Name filter (its label names the pick), 8 a page.
// A creator-side config can't change on the creator side (its options are fixed in its code): its Edit and
// Inactive / Active say so (Prototype only). Every change is said in a toast with Undo.

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowDown01Icon, Delete02Icon, Folder02Icon, Layers01Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import {
  Badge,
  Button,
  ConfirmDialog,
  Menu,
  Page,
  PageHeader,
  PillTabs,
  SearchInput,
  Skeleton,
  StateCard,
  buttonVariants,
  type BadgeTone,
} from "@/components/ideeza";
import { DataTable, Pager, Panel, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { networkById } from "@/lib/admin/chains";
import {
  STAKE_CURRENCIES,
  STAKE_PHASE_WORD,
  aprWords,
  configDeleteHoldOf,
  configOpenAt,
  configStakedOf,
  withConfigActive,
  configsOf,
  contractFiguresOf,
  inCurrency,
  spanWords,
  stakeContractById,
  stakePhaseOf,
  stakerOf,
  stakesOfContract,
  statusOfContract,
  type AdminStake,
  type AdminStakeContract,
  type StakeConfig,
  type StakeCurrency,
  type StakePhase,
  type StakeStore,
} from "@/lib/admin/stake-admin";
import { countWords, dateTimeWords, idzWords } from "@/lib/admin/tokens";
import { useStakeAdmin } from "@/lib/wallet/use-earn-stores";
import { cn } from "@/lib/utils";
import { FactColumns, PersonCell } from "../../finance/income/income-parts";
import { useNetworks } from "../../chain/use-chain-stores";
import { useMinute, useStake } from "../use-token-stores";
import { CREATOR_CONFIG_LINE } from "./config-dialog";
import {
  CONFIGS_PER_PAGE,
  ConfigStatusBadge,
  ContractStatusBadge,
  CopyText,
  DotsMenu,
  HELD,
  STAKE_HREF,
  TAP,
  newWorkHoldOf,
  tokenWords,
  usePagedBy,
} from "./stake-parts";
import { useStakeDialogs } from "./stake-dialogs";

const TITLE = "Stake Details";
const TRAIL = <Breadcrumb trail={[{ label: "Stake Deploy", href: STAKE_HREF }, { label: "Stake Details" }]} />;

type Tab = "configs" | "history";
const TABS: readonly { value: Tab; label: string }[] = [
  { value: "configs", label: "Config List" },
  { value: "history", label: "Staking History" },
];

export function ContractPage({ contractId }: { contractId: string }) {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <ContractView contractId={contractId} />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

function ContractView({ contractId }: { contractId: string }) {
  const search = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const now = useMinute();
  const { store } = useStake();
  const shared = useStakeAdmin();
  const nets = useNetworks().rows;
  const forms = useStakeDialogs(now);
  const tab: Tab = search.get("tab") === "history" ? "history" : "configs";
  const go = (t: Tab) => router.replace(t === "configs" ? pathname : `${pathname}?tab=${t}`, { scroll: false });

  if (!store || !shared || !nets || now === null) return <Loading />;
  const c = stakeContractById(store, contractId);
  if (!c) {
    return (
      <>
        <PageHeader breadcrumb={TRAIL} title={TITLE} />
        <div className="flex justify-center py-32">
          <StateCard
            tone="empty"
            icon={<Icon icon={Folder02Icon} size={32} />}
            title="This contract isn't here"
            body="The link may be wrong, or the contract was deleted from Stake Deploy."
            action={
              <Link href={STAKE_HREF} className={buttonVariants({ hierarchy: "secondary", size: "md", className: TAP })}>
                Back to Stake Deploy
              </Link>
            }
          />
        </div>
      </>
    );
  }
  const status = statusOfContract(c, store, shared);
  const network = networkById(nets, c.networkId);
  const hold = newWorkHoldOf(status, network);
  const add = (
    <Button
      type="button"
      hierarchy="primary"
      size="md"
      className={cn(TAP, HELD)}
      iconLeading={<Icon icon={PlusSignIcon} size={16} />}
      aria-disabled={!!hold || undefined}
      aria-describedby={hold ? "stake-add-hold" : undefined}
      onClick={() => !hold && forms.openConfig(c)}
    >
      Add New Stake Config
    </Button>
  );
  // A held Add New Stake Config says why under it.
  const addButton = hold ? (
    <div className="ml-auto flex flex-col items-end gap-2">
      {add}
      <span id="stake-add-hold" className="text-right text-sm leading-sm text-text-secondary">
        {hold}
      </span>
    </div>
  ) : (
    <div className="ml-auto">{add}</div>
  );

  return (
    <>
      <PageHeader breadcrumb={TRAIL} title={TITLE} description={c.name} />
      <div className="flex flex-col gap-10">
        <Info c={c} store={store} now={now} status={status} chainName={network?.name ?? "—"} />
        <PillTabs<Tab> label="Stake contract" items={TABS} value={tab} onChange={go} panelId="stake-panel" idOf={(t) => `stake-tab-${t}`} />
        <div id="stake-panel" role="tabpanel" aria-labelledby={`stake-tab-${tab}`} className="flex flex-col gap-8">
          {tab === "configs" ? (
            <ConfigList c={c} store={store} now={now} add={addButton} onEdit={(cfg) => forms.openEditConfig(c, cfg)} />
          ) : (
            <History c={c} store={store} now={now} add={addButton} />
          )}
        </div>
      </div>
      {forms.dialog}
    </>
  );
}

// ── The info card ────────────────────────────────────────────────────────────

const MONEY: Partial<Record<StakeCurrency, Intl.NumberFormat>> = {};
function currencyWords(idz: number, cur: StakeCurrency): string {
  if (cur === "IDZ") return idzWords(Math.round(idz * 100) / 100);
  MONEY[cur] ??= new Intl.NumberFormat("en-US", { style: "currency", currency: cur, minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return MONEY[cur]!.format(inCurrency(idz, cur));
}

/** A figure with the Figma's currency list beside it. */
function InCurrency({ idz, label }: { idz: number; label: string }) {
  const [cur, setCur] = React.useState<StakeCurrency>("IDZ");
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span className="tabular-nums">{currencyWords(idz, cur)}</span>
      <Menu
        label={`${label} in`}
        align="end"
        items={STAKE_CURRENCIES.map((x) => ({ id: x, label: x, selected: x === cur, onSelect: () => setCur(x) }))}
        trigger={(props) => (
          <button
            {...props}
            type="button"
            aria-label={`Show the ${label.toLowerCase()} in another currency, now ${cur}`}
            className="inline-flex min-h-[28px] cursor-pointer items-center gap-1 rounded-md px-2 text-sm font-medium leading-sm text-text-secondary outline-none hover:bg-bg-subtle hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]"
          >
            {cur}
            <Icon icon={ArrowDown01Icon} size={16} />
          </button>
        )}
      />
    </span>
  );
}

function Info({
  c,
  store,
  now,
  status,
  chainName,
}: {
  c: AdminStakeContract;
  store: StakeStore;
  now: number;
  status: ReturnType<typeof statusOfContract>;
  chainName: string;
}) {
  const f = contractFiguresOf(c, store, now);
  return (
    <div className="[container-type:inline-size]">
      <Panel>
        <FactColumns
          label="Stake contract"
          columns={[
            [
              ["Contract Name", c.name],
              ["Chain Name", chainName],
              [
                "Chain ID",
                <span key="chain" className="tabular-nums">
                  {c.chainId}
                </span>,
              ],
              ["Status", <ContractStatusBadge key="status" status={status} />],
              ["Contract Address", <CopyText key="address" value={c.address} what="Contract address" />],
              ["Total Config", countWords(f.configs)],
            ],
            [
              ["Max Token Per Wallet", idzWords(c.maxPerWallet)],
              ["Max Token Amount", idzWords(c.maxAmount)],
              ["Total Stake Amount", idzWords(f.totalStaked)],
              ["Current Stake Amount", idzWords(f.currentStaked)],
              ["Deposit Amount", <InCurrency key="deposit" idz={f.deposited} label="Deposit Amount" />],
              ["Total Claim Amount", <InCurrency key="claim" idz={f.claimed} label="Total Claim Amount" />],
            ],
          ]}
        />
      </Panel>
    </div>
  );
}

// ── Config List ──────────────────────────────────────────────────────────────

/** The config itself, without what the row adds. */
function configOf(row: ConfigRow): StakeConfig {
  const x: StakeConfig & Partial<ConfigRow> = { ...row };
  delete x.staked;
  delete x.open;
  return x;
}
type ConfigRow = StakeConfig & { staked: number; open: boolean };
const DASH = <span className="text-text-tertiary">—</span>;

const CONFIG_COLUMNS: readonly Column<ConfigRow>[] = [
  { key: "name", label: "Config Name", cell: (x) => <span className="font-medium text-text-primary">{x.name}</span>, className: "min-w-[160px]" },
  { key: "apr", label: "APR", cell: (x) => <span className="tabular-nums">{aprWords(x.aprBps)}</span> },
  { key: "interval", label: "Reward Interval", cell: (x) => <span className="whitespace-nowrap">{spanWords(x.interval)}</span> },
  { key: "lockup", label: "Lockup Period", cell: (x) => <span className="whitespace-nowrap">{spanWords(x.lockup)}</span> },
  { key: "staked", label: "Stake Amount", cell: (x) => <span className="whitespace-nowrap tabular-nums">{idzWords(x.staked)}</span> },
  { key: "renewal", label: "Auto Renewal", cell: (x) => (x.autoRenewal ? "On" : "Off") },
  { key: "grace", label: "Grace Period", cell: (x) => (x.grace ? <span className="whitespace-nowrap">{spanWords(x.grace)}</span> : DASH) },
  { key: "status", label: "Status", cell: (x) => <ConfigStatusBadge active={x.open} /> },
];

function ConfigList({
  c,
  store,
  now,
  add,
  onEdit,
}: {
  c: AdminStakeContract;
  store: StakeStore;
  now: number;
  add: React.ReactNode;
  onEdit: (cfg: StakeConfig) => void;
}) {
  const toast = usePostToast();
  const { update, restore } = useStake();
  const [q, setQ] = React.useState("");
  const [deleting, setDeleting] = React.useState<ConfigRow | null>(null);
  const rows: ConfigRow[] = React.useMemo(() => configsOf(store, c.id).map((x) => ({ ...x, staked: configStakedOf(x.id, c.id, now, store), open: configOpenAt(x, now) })), [store, c.id, now]);
  const listed = React.useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? rows.filter((x) => x.name.toLowerCase().includes(t)) : rows;
  }, [rows, q]);
  const { page, setPage, pageCount, pageRows } = usePagedBy(listed, CONFIGS_PER_PAGE, q);

  const keep = (change: (s: StakeStore) => StakeStore, words: string) => {
    const before = store;
    if (!update(change)) {
      toast("This browser's storage is full, so the change wasn't kept.");
      return;
    }
    toast(words, () => {
      restore(before);
    });
  };
  const flip = (x: ConfigRow) =>
    keep(
      (s) => ({ ...s, configs: { ...s.configs, [x.id]: withConfigActive(configOf(x), !x.active, Date.now()) } }),
      `${x.name} is ${x.active ? "Inactive: it takes no new stakes" : "Active: it takes stakes again"}.${x.creator ? " Creators keep seeing it as before (Prototype only)." : ""}`,
    );
  const remove = () => {
    if (!deleting) return;
    const x = deleting;
    setDeleting(null);
    // Nobody stakes in it from now on; what was staked before stays in the figures.
    keep((s) => ({ ...s, configs: { ...s.configs, [x.id]: withConfigActive(configOf(x), false, Date.now()) }, deletedConfigs: [...new Set([...s.deletedConfigs, x.id])] }), `${x.name} is deleted from ${c.name}.`);
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-6 [container-type:inline-size]">
        <SearchInput
          value={q}
          onValueChange={setQ}
          onClear={() => setQ("")}
          placeholder="Search by config name"
          aria-label="Search by config name"
          containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
        />
        {add}
      </div>
      {rows.length === 0 ? (
        <div className="flex justify-center rounded-xl border border-solid border-border-subtle px-8 py-24">
          <StateCard
            tone="empty"
            icon={<Icon icon={Layers01Icon} size={32} />}
            title="No config found"
            body={`Add a stake config to let people stake ${tokenWords(c.stakeToken)} in ${c.name}.`}
          />
        </div>
      ) : listed.length === 0 ? (
        <NoMatch words={`No configs match “${q.trim()}”.`} onClear={() => setQ("")} />
      ) : (
        <>
          <DataTable<ConfigRow>
            caption={`The stake configs of ${c.name}`}
            columns={CONFIG_COLUMNS}
            rows={pageRows}
            rowKey={(x) => x.id}
            rowLabel={(x) => `${x.name}, ${aprWords(x.aprBps)}, ${x.open ? "Active" : "Inactive"}`}
            menuOf={(x) => {
              const hold = configDeleteHoldOf(x.staked);
              // Past its window it takes no stakes whatever the switch says.
              const over = x.endsAt !== null && now >= x.endsAt ? `It stopped taking stakes on ${dateTimeWords(x.endsAt)}.` : null;
              const creatorHint = x.creator ? "Creators keep seeing it as before · Prototype only" : undefined;
              return (
                <DotsMenu
                  label={`Actions for ${x.name}`}
                  items={[
                    { id: "flip", label: x.open ? "Inactive" : "Active", disabled: !!over, hint: over ?? creatorHint, onSelect: () => flip(x) },
                    { id: "edit", label: "Edit", hint: creatorHint, onSelect: () => onEdit(x) },
                    { id: "delete", label: "Delete", danger: !hold, disabled: !!hold, hint: hold ?? undefined, onSelect: () => setDeleting(x) },
                  ]}
                />
              );
            }}
          />
          <Pager page={page} pageCount={pageCount} onChange={setPage} />
        </>
      )}
      <ConfirmDialog
        open={!!deleting}
        title="Delete stake config"
        confirmLabel="Yes, Delete"
        tone="danger"
        icon={Delete02Icon}
        onConfirm={remove}
        onCancel={() => setDeleting(null)}
      >
        {deleting
          ? `Are you sure you want to delete ${deleting.name} from your list? If you delete it now, it leaves your stake config list for good.${deleting.creator ? ` ${CREATOR_CONFIG_LINE}` : ""}`
          : ""}
      </ConfirmDialog>
    </>
  );
}

function NoMatch({ words, onClear }: { words: string; onClear: () => void }) {
  return (
    <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
      <p className="m-0 text-md leading-md text-text-primary">{words}</p>
      <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClear}>
        Clear filters
      </Button>
    </div>
  );
}

// ── Staking History ──────────────────────────────────────────────────────────

type StakeRow = AdminStake & { n: number; config: string; phase: StakePhase };
const PHASE_TONE: Record<StakePhase, BadgeTone> = { locked: "brand", grace: "warning", open: "success", withdrawn: "neutral" };

const STAKE_COLUMNS: readonly Column<StakeRow>[] = [
  { key: "id", label: "Stake ID", cell: (x) => <span className="whitespace-nowrap tabular-nums">STK-{x.n}</span> },
  { key: "user", label: "User", cell: (x) => <PersonCell person={stakerOf(x)} />, className: "min-w-[200px] max-w-[240px]" },
  { key: "config", label: "Config Name", cell: (x) => x.config, className: "min-w-[140px]" },
  { key: "amount", label: "Stake Amount", cell: (x) => <span className="whitespace-nowrap tabular-nums">{idzWords(x.amount)}</span> },
  { key: "at", label: "Staked on", cell: (x) => <span className="whitespace-nowrap tabular-nums">{dateTimeWords(x.at)}</span> },
  { key: "ends", label: "Lockup ends", cell: (x) => <span className="whitespace-nowrap tabular-nums">{dateTimeWords(x.lockEndsAt)}</span> },
  { key: "status", label: "Status", cell: (x) => <Badge tone={PHASE_TONE[x.phase]}>{STAKE_PHASE_WORD[x.phase]}</Badge> },
  {
    key: "reward",
    label: "Reward",
    cell: (x) => (
      <span className="flex flex-col">
        <span className="whitespace-nowrap tabular-nums">{idzWords(x.reward)}</span>
        <span className="whitespace-nowrap text-sm leading-sm text-text-secondary">{countWords(x.claimed)} claimed</span>
      </span>
    ),
  },
];

function History({ c, store, now, add }: { c: AdminStakeContract; store: StakeStore; now: number; add: React.ReactNode }) {
  const [q, setQ] = React.useState("");
  const [config, setConfig] = React.useState<string | null>(null);
  const configs = React.useMemo(() => configsOf(store, c.id), [store, c.id]);
  const rows: StakeRow[] = React.useMemo(() => {
    const byId = new Map(configs.map((x) => [x.id, x] as const));
    return stakesOfContract(c.id, now, store)
      .map((x, i) => {
        const cfg = byId.get(x.configId) ?? null;
        return { ...x, n: i + 1, config: cfg?.name ?? "Deleted config", phase: stakePhaseOf(x, cfg, now) };
      })
      .reverse();
  }, [configs, c.id, now, store]);
  const listed = React.useMemo(() => {
    const t = q.trim().toLowerCase();
    return rows.filter((x) => (!config || x.config === config) && (!t || x.config.toLowerCase().includes(t) || stakerOf(x).name.toLowerCase().includes(t)));
  }, [rows, q, config]);
  const { page, setPage, pageCount, pageRows } = usePagedBy(listed, CONFIGS_PER_PAGE, `${q}|${config}`);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-6 [container-type:inline-size]">
        <div className="flex min-w-0 flex-wrap items-center gap-4 [@container(min-width:560px)]:flex-nowrap">
          <SearchInput
            value={q}
            onValueChange={setQ}
            onClear={() => setQ("")}
            placeholder="Search by config or user name"
            aria-label="Search by config or user name"
            containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
          />
          <FilterMenu
            name="Config Name"
            mode="one"
            anyLabel="All configs"
            options={configs.map((x) => x.name)}
            value={config}
            onChange={setConfig}
            pickedLabel={(v) => `Config Name · ${v}`}
          />
        </div>
        {add}
      </div>
      {rows.length === 0 ? (
        <div className="flex justify-center rounded-xl border border-solid border-border-subtle px-8 py-24">
          <StateCard
            tone="empty"
            icon={<Icon icon={Layers01Icon} size={32} />}
            title="No stakes yet"
            body={`A stake shows here once someone stakes ${tokenWords(c.stakeToken)} in ${c.name}.`}
          />
        </div>
      ) : listed.length === 0 ? (
        <NoMatch
          words={q.trim() ? `No stakes match “${q.trim()}”${config ? ` in ${config}` : ""}.` : `No stakes in ${config}.`}
          onClear={() => {
            setQ("");
            setConfig(null);
          }}
        />
      ) : (
        <>
          <p className="m-0 text-sm leading-sm text-text-secondary">
            {countWords(listed.length)} {listed.length === 1 ? "stake" : "stakes"}, newest first
          </p>
          <DataTable<StakeRow>
            caption={`Stakes in ${c.name}`}
            columns={STAKE_COLUMNS}
            rows={pageRows}
            rowKey={(x) => x.id}
            rowLabel={(x) => `STK-${x.n}, ${stakerOf(x).name}, ${idzWords(x.amount)}, ${STAKE_PHASE_WORD[x.phase]}`}
          />
          <Pager page={page} pageCount={pageCount} onChange={setPage} />
        </>
      )}
    </>
  );
}

function Loading() {
  return (
    <>
      <PageHeader breadcrumb={TRAIL} title={TITLE} />
      <div aria-busy="true" aria-label="Loading the stake contract" className="flex flex-col gap-10">
        <Skeleton className="h-[240px] w-full rounded-xl" />
        <Skeleton className="h-[44px] w-full max-w-[400px] rounded-lg" />
        <div className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
          {Array.from({ length: CONFIGS_PER_PAGE }, (_, i) => (
            <Skeleton key={i} className="h-[20px] w-full rounded-md" />
          ))}
        </div>
      </div>
    </>
  );
}

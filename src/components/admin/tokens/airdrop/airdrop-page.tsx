"use client";

// Tokens › Airdrop (Figma Super Admin V2 › "Airdrop" 207:35653: the list 186:58986, loading 250:110701, empty
// 1457:90267, one person's airdrops 196:79851, Send Airdrops 196:82764 … 207:34289, Deposit to Contract
// 12864:20469), in the panel's own parts. Points (1 point = 1 IDZ) given to people (lib/admin/airdrop.ts).
// - Header: "Airdrop", how many people got airdrops and how many requests wait for approval, "Sample
//   airdrops".
// - Toolbar as the Figma's: "Search by Chain ID or user name" (the network's chain id, or the person's name
//   or email) on the left, "Send New Airdrop" on the right (the page's one brand fill).
// - The table (freelance DataTable), one row a person, the Figma's columns in order: Name · Total Token (the
//   points claimed as IDZ) · Total Point (every point given) · Chain Name (the network from Blockchain
//   Network) · Wallet Address (short, with a copy button) · Last Requested Airdrop (the newest airdrop's
//   points over its $IDZ) · Status: "Approve" while that request waits (a toast with Undo), else its status.
//   12 a page; a row opens the person's airdrops (?person=<key>, Back closes).
// - DS Skeleton rows while the browser is read (18, as the Figma's loading frame); the no-match line with
//   Clear filters; the Figma's empty frame as a DS StateCard, its words made a sentence.
// Shared decisions (Tokens): tokens as counts, moments in Bangladesh time; every change is said in a toast
// with Undo; addresses short with a copy button, never a link to a block explorer; creating the airdrop
// contract and depositing into it act on the chain, so they connect the wallet first. Prototype only.

import * as React from "react";
import { AirdropIcon, SentIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Page, PageHeader, SearchInput, Skeleton, StateCard } from "@/components/ideeza";
import { DataTable, Pager, type Column } from "@/components/freelance/kit";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import {
  airdropsOf,
  approvedAirdrop,
  contractOfNetwork,
  createdContract,
  depositedContract,
  recipientsOf,
  sentAirdropsOf,
  type Airdrop,
  type AirdropStore,
  type RecipientRow,
} from "@/lib/admin/airdrop";
import { countWords, idzWords } from "@/lib/admin/tokens";
import { useNetworks } from "../../chain/use-chain-stores";
import { CopyText, TAP, usePagedBy } from "../../presell/presell-parts";
import { ConnectWalletDialog } from "../connect-wallet";
import { useAirdrop, useMinute, useTokenWallet } from "../use-token-stores";
import { useParamInAddress } from "../private-sale/sale-parts";
import { AirdropStatusBadge, ApproveButton, PointsText, STATUS_WORD, chainIdOf, networkNameOf, pointsWords } from "./airdrop-parts";
import { PersonDialog } from "./person-dialog";
import { DepositDialog, SendAirdropsDialog, type SendTab } from "./send-dialog";
import { useTreasury } from "./use-treasury";

const TITLE = "Airdrop";
const HEADER_META = <Badge tone="neutral">Sample airdrops</Badge>;
/** The Figma's 12 rows a page, and 18 loading rows. */
export const AIRDROPS_PER_PAGE = 12;
const LOADING_ROWS = 18;

export function AirdropPage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <Airdrops />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

/** What waits for the wallet: making the contract, or opening the deposit, on a network. */
type ChainStep = { kind: "create" | "deposit"; networkId: string } | { kind: "connect" };

function Airdrops() {
  const minute = useMinute();
  const toast = usePostToast();
  const wallet = useTokenWallet();
  const networks = useNetworks().rows;
  const { store, update, restore } = useAirdrop();
  // The clock is the minute, moved on to the newest thing done here: a request approved or an airdrop sent
  // this minute shows at once instead of at the next minute.
  const now = React.useMemo(
    () => (minute === null || !store ? minute : Math.max(minute, ...store.sent.map((a) => a.at), ...Object.values(store.approved))),
    [minute, store],
  );
  const treasury = useTreasury(now);
  const person = useParamInAddress("person");
  const [q, setQ] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [depositOn, setDepositOn] = React.useState<string | null>(null);
  const [connect, setConnect] = React.useState<ChainStep | null>(null);

  const all = React.useMemo(() => (store && now !== null ? airdropsOf(store, now) : null), [store, now]);
  const rows = React.useMemo(() => (all && now !== null ? recipientsOf(all, now) : null), [all, now]);
  const listed = React.useMemo(() => {
    if (!rows) return [];
    const t = q.trim().toLowerCase();
    if (!t) return rows;
    return rows.filter(
      (r) => r.name.toLowerCase().includes(t) || r.email.toLowerCase().includes(t) || String(chainIdOf(networks, r.networkId) ?? "").includes(t),
    );
  }, [rows, q, networks]);
  const { page, setPage, pageCount, pageRows } = usePagedBy(listed, AIRDROPS_PER_PAGE, q);

  if (!rows || !store || now === null || !networks) return <Loading />;

  /** Keep a change, say it, offer Undo; false when the browser refused it. */
  const keep = (change: (s: AirdropStore) => AirdropStore, words: string): boolean => {
    const before = store;
    if (!update(change)) {
      toast("This browser's storage is full, so the change wasn't kept.");
      return false;
    }
    toast(words, () => {
      restore(before);
    });
    return true;
  };

  const approve = (r: { name: string }, a: Airdrop) =>
    keep((s) => approvedAirdrop(s, a, Date.now()), `${pointsWords(a.points)} approved for ${r.name}. They have 30 days to claim them.`);

  const send = (tab: SendTab, networkId: string, system: Parameters<typeof sentAirdropsOf>[1], outside: Parameters<typeof sentAirdropsOf>[2]): boolean => {
    const at = Date.now();
    const sent = sentAirdropsOf(networkId, tab === "system" ? system : [], tab === "outside" ? outside : [], at);
    const points = sent.reduce((n, a) => n + a.points, 0);
    const ok = keep(
      (s) => ({ ...s, sent: [...s.sent, ...sent] }),
      `${sent.length} ${sent.length === 1 ? "airdrop" : "airdrops"} sent on ${networkNameOf(networks, networkId)}: ${pointsWords(points)}.`,
    );
    if (ok) setSending(false);
    return ok;
  };

  const create = (networkId: string) => {
    if (wallet.connected !== true) return setConnect({ kind: "create", networkId });
    keep(
      (s) => createdContract(s, networkId, Date.now()),
      `The airdrop contract is deployed on ${networkNameOf(networks, networkId)}. Deposit $IDZ into it before you send.`,
    );
  };
  const openDeposit = (networkId: string) => {
    if (wallet.connected !== true) return setConnect({ kind: "deposit", networkId });
    setDepositOn(networkId);
  };
  const deposit = (networkId: string, amount: number) => {
    const ok = keep(
      (s) => depositedContract(s, networkId, amount, Date.now()),
      `${idzWords(amount)} deposited into the airdrop contract on ${networkNameOf(networks, networkId)}.`,
    );
    if (ok) setDepositOn(null);
    return ok;
  };

  const waiting = rows.filter((r) => r.lastStatus === "pending").length;
  const line = `${countWords(rows.length)} ${rows.length === 1 ? "person" : "people"} got airdrops, ${countWords(waiting)} ${waiting === 1 ? "request waits" : "requests wait"} for approval`;

  const columns: readonly Column<RecipientRow>[] = [
    { key: "name", label: "Name", cell: (r) => <span className="block min-w-[140px]">{r.name}</span> },
    { key: "tokens", label: "Total Token", numeric: true, cell: (r) => countWords(r.tokens) },
    { key: "points", label: "Total Point", numeric: true, cell: (r) => countWords(r.points) },
    { key: "chain", label: "Chain Name", cell: (r) => <span className="whitespace-nowrap">{networkNameOf(networks, r.networkId)}</span> },
    { key: "wallet", label: "Wallet Address", cell: (r) => <CopyText value={r.wallet} what="Wallet address" /> },
    { key: "last", label: "Last Requested Airdrop", cell: (r) => <PointsText points={r.last.points} /> },
    {
      key: "status",
      label: "Status",
      cell: (r) =>
        r.lastStatus === "pending" ? (
          <ApproveButton label={`Approve ${pointsWords(r.last.points)} for ${r.name}`} onApprove={() => approve(r, r.last)} />
        ) : (
          <AirdropStatusBadge status={r.lastStatus} />
        ),
    },
  ];

  const openPerson = person.id ? (rows.find((r) => r.key === person.id) ?? null) : null;
  const depositNet = depositOn ? networks.find((n) => n.id === depositOn) : null;
  const newAirdrop = (hierarchy: "primary" | "secondary") => (
    <Button type="button" hierarchy={hierarchy} size="md" className={TAP} iconLeading={<Icon icon={SentIcon} size={16} />} onClick={() => setSending(true)}>
      Send New Airdrop
    </Button>
  );

  return (
    <>
      <PageHeader title={TITLE} description={line} meta={HEADER_META} />
      {rows.length === 0 ? (
        <div className="flex justify-center py-24">
          <StateCard
            tone="empty"
            icon={<Icon icon={AirdropIcon} size={32} />}
            title="No airdrops found"
            body="Please send a new airdrop: points to IDEEZA users, or $IDZ to people outside IDEEZA."
            action={newAirdrop("secondary")}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          <div className="flex flex-wrap items-center justify-between gap-6 [container-type:inline-size]">
            <SearchInput
              value={q}
              onValueChange={setQ}
              onClear={() => setQ("")}
              placeholder="Search by Chain ID or user name"
              aria-label="Search by Chain ID, user name or email"
              containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
            />
            <div className="ml-auto">{newAirdrop("primary")}</div>
          </div>
          {listed.length > 0 ? (
            <>
              <DataTable<RecipientRow>
                caption="People who got airdrops"
                columns={columns}
                rows={pageRows}
                rowKey={(r) => r.key}
                hrefOf={(r) => person.hrefWith(r.key)}
                linkScroll={false}
                rowLabel={(r) => `${r.name}, ${pointsWords(r.points)}, ${STATUS_WORD[r.lastStatus]}, their airdrops`}
              />
              <Pager page={page} pageCount={pageCount} onChange={setPage} />
            </>
          ) : (
            <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
              <p className="m-0 text-md leading-md text-text-primary">No one matches &ldquo;{q.trim()}&rdquo;.</p>
              <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setQ("")}>
                Clear filters
              </Button>
            </div>
          )}
        </div>
      )}

      {openPerson && (
        <PersonDialog key={openPerson.key} r={openPerson} now={now} covered={false} onApprove={(a) => approve(openPerson, a)} onClose={person.close} />
      )}
      {sending && (
        <SendAirdropsDialog
          store={store}
          networks={networks}
          covered={!!connect || !!depositOn}
          onSend={send}
          onCreateContract={create}
          onDeposit={openDeposit}
          onConnect={() => setConnect({ kind: "connect" })}
          onClose={() => setSending(false)}
        />
      )}
      {depositNet && contractOfNetwork(store, depositNet.id) && (
        <DepositDialog
          key={depositNet.id}
          network={depositNet}
          room={treasury ? treasury(depositNet.id) : 0}
          covered={!!connect}
          onConfirm={(amount) => deposit(depositNet.id, amount)}
          onClose={() => setDepositOn(null)}
        />
      )}
      <ConnectWalletDialog
        open={!!connect}
        onClose={() => setConnect(null)}
        action={
          connect?.kind === "deposit"
            ? "Depositing sends $IDZ from IDEEZA's wallet into the airdrop contract, so connect it first."
            : "The airdrop contract is made from IDEEZA's wallet, so connect it first."
        }
        onConnected={() => {
          const c = connect;
          setConnect(null);
          if (c?.kind === "create")
            keep(
              (s) => createdContract(s, c.networkId, Date.now()),
              `The airdrop contract is deployed on ${networkNameOf(networks, c.networkId)}. Deposit $IDZ into it before you send.`,
            );
          else if (c?.kind === "deposit") setDepositOn(c.networkId);
        }}
      />
    </>
  );
}

function Rows() {
  return (
    <div aria-busy="true" aria-label="Loading airdrops" className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
      {Array.from({ length: LOADING_ROWS }, (_, i) => (
        <Skeleton key={i} className="h-[20px] w-full rounded-md" />
      ))}
    </div>
  );
}

function Loading() {
  return (
    <>
      <PageHeader title={TITLE} meta={HEADER_META} />
      <div aria-busy="true" aria-label="Loading airdrops" className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[36px] w-[180px] rounded-lg" />
        </div>
        <Rows />
      </div>
    </>
  );
}

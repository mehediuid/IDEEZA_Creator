"use client";

// Tokens › Private Sale (Figma Super Admin V2 › "Private Sale" 186:34709: the list 186:34711, its ⋮ menu
// 186:34832, the loading list 250:123604, the empty list 250:124755, Add New 186:34953 / 186:35675 /
// 186:35260, Approve Token 186:35413 / 186:35544, Details 6426:389953, Edit 6426:308213, Delete 6426:309684),
// in the panel's own parts. IDZ sold outside the ICO, to one person at an agreed price (lib/admin/private-sale.ts).
// - Header: "Private Sale", how many sales and how many still wait for tokens, "Sample sales".
// - Toolbar as the Figma's: "Search by user name" (also their email) on the left, "Input Private Sale" on the
//   right (the page's one brand fill).
// - The table (freelance DataTable), every Figma column in its order: Name · Email · Phone Number · Token ·
//   Remaining · Investment (the coin's icon, what was paid in it, the dollars under it) · Wallet Address
//   (short, with a copy button) · Status (Pending while tokens remain to release, Approved once none do) ·
//   ⋮ (Approve · View Details · Edit · Delete). 12 a page, as the Figma; a row opens Private Sale Details
//   (?sale=<id>, Back closes).
// - Approve is greyed once nothing remains, with why (the Figma offers it on an Approved row); Delete is
//   greyed once tokens went to the wallet (saleDeleteHoldOf).
// - DS Skeleton rows while the browser is read (14, as the Figma's loading frame); the no-match line with
//   Clear filters; the Figma's empty frame as a DS StateCard, its "No any [Contents] found" made a sentence.
// Shared decisions (Tokens): money in dollars, tokens as counts, moments in Bangladesh time; every change
// is said in a toast with Undo; addresses short with a copy button, never a link to a block explorer;
// Approve acts on the chain, so it connects the wallet first when none is. Prototype only.

import * as React from "react";
import { Agreement01Icon, Delete02Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, ConfirmDialog, Page, PageHeader, SearchInput, Skeleton, StateCard, type MenuItem } from "@/components/ideeza";
import { DataTable, Pager, type Column } from "@/components/freelance/kit";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import {
  RELEASE_NETWORK,
  SALE_STATUS_WORD,
  availableOf,
  releasedSale,
  remainingOf,
  saleDeleteHoldOf,
  saleOfDraft,
  saleStatusOf,
  withSale,
  withoutSale,
  type PrivateSale,
  type SaleDraft,
} from "@/lib/admin/private-sale";
import { countWords, fieldsOf, idzWords } from "@/lib/admin/tokens";
import { EmailText } from "../../finance/income/income-parts";
import { CopyText, DotsMenu, TAP, usePagedBy } from "../../presell/presell-parts";
import { ConnectWalletDialog } from "../connect-wallet";
import { networkHoldOf } from "@/lib/admin/chains";
import { useNetworks } from "../../chain/use-chain-stores";
import { useMinute, useSaleRows, useSales, useTokenWallet } from "../use-token-stores";
import { ApproveDialog, SaleDetailsDialog } from "./sale-dialogs";
import { SaleFormDialog } from "./sale-form";
import { InvestmentText, SaleStatusBadge, useParamInAddress } from "./sale-parts";

const TITLE = "Private Sale";
const HEADER_META = <Badge tone="neutral">Sample sales</Badge>;
/** The Figma's 12 rows a page, and 14 loading rows. */
export const SALES_PER_PAGE = 12;
const LOADING_ROWS = 14;

const COLUMNS: readonly Column<PrivateSale>[] = [
  { key: "name", label: "Name", cell: (x) => <span className="block">{x.name}</span> },
  { key: "email", label: "Email", cell: (x) => <EmailText email={x.email} /> },
  { key: "phone", label: "Phone Number", cell: (x) => <span className="whitespace-nowrap tabular-nums">{x.phone}</span> },
  { key: "token", label: "Token", numeric: true, cell: (x) => countWords(x.tokens) },
  { key: "remaining", label: "Remaining", numeric: true, cell: (x) => countWords(remainingOf(x)) },
  { key: "investment", label: "Investment", cell: (x) => <InvestmentText x={x} /> },
  { key: "wallet", label: "Wallet Address", cell: (x) => <CopyText value={x.wallet} what="Wallet address" /> },
  { key: "status", label: "Status", cell: (x) => <SaleStatusBadge x={x} /> },
];

export function PrivateSalePage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <Sales />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

type Ask = { kind: "form"; id: string | null } | { kind: "approve"; id: string } | { kind: "delete"; id: string } | null;

function Sales() {
  const now = useMinute();
  const toast = usePostToast();
  const wallet = useTokenWallet();
  const { store, update, restore } = useSales();
  const details = useParamInAddress("sale");
  const [q, setQ] = React.useState("");
  const [ask, setAsk] = React.useState<Ask>(null);
  const [connect, setConnect] = React.useState<{ id: string; amount: number } | null>(null);

  const today = now ? fieldsOf(now).day : null;
  const rows = useSaleRows(today);
  const networks = useNetworks().rows;
  // Releases go out on IDEEZA's network: none while it is Inactive.
  const releaseHeld = networks ? networkHoldOf(networks, RELEASE_NETWORK) : "Reading Blockchain Network…";
  const listed = React.useMemo(() => {
    if (!rows) return [];
    const t = q.trim().toLowerCase();
    return t ? rows.filter((x) => x.name.toLowerCase().includes(t) || x.email.toLowerCase().includes(t)) : rows;
  }, [rows, q]);
  const { page, setPage, pageCount, pageRows } = usePagedBy(listed, SALES_PER_PAGE, q);

  if (!rows || !store || now === null) return <Loading />;

  const byId = (id: string | null) => (id ? (rows.find((x) => x.id === id) ?? null) : null);
  const close = () => setAsk(null);
  const pending = rows.filter((x) => saleStatusOf(x) === "pending").length;
  const line = `${countWords(rows.length)} ${rows.length === 1 ? "private sale" : "private sales"}, ${countWords(pending)} still waiting for tokens`;

  /** Keep a change, say it, and offer Undo; false when the browser refused it. */
  const keep = (change: Parameters<typeof update>[0], words: string): boolean => {
    const before = store;
    if (!update(change)) return false;
    toast(words, () => {
      restore(before);
    });
    return true;
  };

  const save = (draft: SaleDraft, prev: PrivateSale | null): boolean => {
    const x = saleOfDraft(draft, prev, Date.now());
    const ok = keep(
      (s) => withSale(s, x),
      prev ? `${x.name}'s private sale is updated.` : `${x.name}'s private sale of ${idzWords(x.tokens)} is added. It waits for you to approve the tokens.`,
    );
    if (ok) close();
    return ok;
  };

  const release = (x: PrivateSale, amount: number): boolean => {
    const next = releasedSale(x, amount, Date.now());
    const done = remainingOf(next) === 0;
    const ok = keep((s) => withSale(s, next), `${idzWords(amount)} released to ${x.name}'s wallet.${done ? ` The sale is ${SALE_STATUS_WORD.approved}.` : ""}`);
    if (ok) close();
    return ok;
  };

  const approveWith = (x: PrivateSale, amount: number): boolean => {
    if (wallet.connected !== true) {
      setConnect({ id: x.id, amount });
      return true;
    }
    return release(x, amount);
  };

  const menuOf = (x: PrivateSale) => {
    const done = remainingOf(x) === 0;
    const held = saleDeleteHoldOf(x);
    const items: MenuItem[] = [
      {
        id: "approve",
        label: "Approve",
        disabled: done || !!releaseHeld,
        hint: done ? "Every token is released to this wallet." : (releaseHeld ?? undefined),
        onSelect: () => setAsk({ kind: "approve", id: x.id }),
      },
      { id: "details", label: "View Details", onSelect: () => details.open(x.id) },
      { id: "edit", label: "Edit", onSelect: () => setAsk({ kind: "form", id: x.id }) },
      {
        id: "delete",
        label: "Delete",
        divider: true,
        danger: !held,
        disabled: !!held,
        hint: held ?? undefined,
        onSelect: () => setAsk({ kind: "delete", id: x.id }),
      },
    ];
    return <DotsMenu label={`Actions for ${x.name}'s private sale`} items={items} />;
  };

  const input = (
    <Button
      type="button"
      hierarchy="primary"
      size="md"
      className={TAP}
      iconLeading={<Icon icon={PlusSignIcon} size={16} />}
      onClick={() => setAsk({ kind: "form", id: null })}
    >
      Input Private Sale
    </Button>
  );

  const open = byId(details.id);
  const editing = ask?.kind === "form" ? byId(ask.id) : null;
  const approving = ask?.kind === "approve" ? byId(ask.id) : null;
  const deleting = ask?.kind === "delete" ? byId(ask.id) : null;

  return (
    <>
      <PageHeader title={TITLE} description={line} meta={HEADER_META} />
      {rows.length === 0 ? (
        <div className="flex justify-center py-24">
          <StateCard
            tone="empty"
            icon={<Icon icon={Agreement01Icon} size={32} />}
            title="No private sales found"
            body="Please input a new private sale: who bought $IDZ, their wallet and what they paid."
            action={
              <Button
                type="button"
                hierarchy="secondary"
                size="md"
                className={TAP}
                iconLeading={<Icon icon={PlusSignIcon} size={16} />}
                onClick={() => setAsk({ kind: "form", id: null })}
              >
                Input Private Sale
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
              placeholder="Search by user name"
              aria-label="Search by user name or email"
              containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
            />
            <div className="ml-auto">{input}</div>
          </div>
          {listed.length > 0 ? (
            <>
              <DataTable<PrivateSale>
                caption="Private sales"
                columns={COLUMNS}
                rows={pageRows}
                rowKey={(x) => x.id}
                hrefOf={(x) => details.hrefWith(x.id)}
                linkScroll={false}
                rowLabel={(x) => `${x.name}, ${idzWords(x.tokens)}, ${SALE_STATUS_WORD[saleStatusOf(x)]}, private sale details`}
                menuOf={menuOf}
              />
              <Pager page={page} pageCount={pageCount} onChange={setPage} />
            </>
          ) : (
            <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
              <p className="m-0 text-md leading-md text-text-primary">No private sales match &ldquo;{q.trim()}&rdquo;.</p>
              <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setQ("")}>
                Clear filters
              </Button>
            </div>
          )}
        </div>
      )}

      {open && <SaleDetailsDialog key={open.id} x={open} now={now} onClose={details.close} />}
      {ask?.kind === "form" && (ask.id === null || editing) && (
        <SaleFormDialog key={ask.id ?? "new"} editing={editing} rows={rows} onSave={(d) => save(d, editing)} onClose={close} />
      )}
      {approving && (
        <ApproveDialog
          key={approving.id}
          x={approving}
          available={availableOf(rows)}
          covered={!!connect}
          onApprove={(amount) => approveWith(approving, amount)}
          onConnect={() => setConnect({ id: approving.id, amount: 0 })}
          onClose={close}
        />
      )}
      <ConnectWalletDialog
        open={!!connect}
        onClose={() => setConnect(null)}
        action="Approving sends $IDZ from IDEEZA's wallet to the buyer's, so connect the wallet that holds IDEEZA's $IDZ first."
        onConnected={() => {
          const c = connect;
          setConnect(null);
          const x = c ? byId(c.id) : null;
          if (x && c && c.amount > 0) release(x, c.amount);
        }}
      />
      <ConfirmDialog
        open={!!deleting}
        title="Delete Private Sale?"
        confirmLabel="Yes, Delete"
        icon={Delete02Icon}
        onConfirm={() => {
          if (!deleting) return;
          if (keep((s) => withoutSale(s, deleting.id), `${deleting.name}'s private sale is deleted.`)) close();
        }}
        onCancel={close}
      >
        {deleting
          ? `Are you sure you want to delete ${deleting.name}'s private sale of ${idzWords(deleting.tokens)}? It leaves this list, and its tokens go back to the Private Sale share.`
          : ""}
      </ConfirmDialog>
    </>
  );
}

function Rows() {
  return (
    <div aria-busy="true" aria-label="Loading private sales" className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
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
      <div aria-busy="true" aria-label="Loading private sales" className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[36px] w-[180px] rounded-lg" />
        </div>
        <Rows />
      </div>
    </>
  );
}

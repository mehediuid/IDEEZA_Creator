"use client";

// Tokens › $IDZ Token (Figma Super Admin V2 › IDEEZ Token 11322:12401: the list 11322:12841, its hover
// 11322:12402 and row menu 11322:12621), in the panel's own parts, laid out as Blockchain Network's list:
// - "$IDZ Token", the line under it saying how many coins there are and which is the default, "Sample
//   coins"; the toolbar as the Figma's: "Search by coin name" (also its symbol or chain) on the left, "Add
//   New" (the page's one brand fill) on the right, opening Add New IDEEZA Coin.
// - The table (freelance DataTable): Name (the coin's picture beside it) · Chain ID · Symbol · Chain Name ·
//   Contract Address (short, with its copy; never an explorer link) · Is Default (Yes on the default coin;
//   the Figma drew "No" on every row) · ⋮ View Details · Mint Token · Delete · Make as Default, each that
//   can't act now greyed with why. A row opens Token Details. The Figma's 14 rows a page.
// - Every change (a coin added, deleted, made default, a mint) says itself in a toast with Undo.
// - DS Skeleton rows while the coins are read; a no-match line with Clear filters; a DS StateCard when
//   there is no coin at all.
// Shared decisions (Tokens' brief): money in dollars, tokens as "1,000 $IDZ", moments in the Figma's day
// form in Bangladesh time; addresses short with a copy button.

import * as React from "react";
import { Coins01Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Page, PageHeader, SearchInput, Skeleton, StateCard } from "@/components/ideeza";
import { DataTable, Pager, type Column } from "@/components/freelance/kit";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import { coinOfDraft, withCoin, type IdzCoin } from "@/lib/admin/tokens";
import { CopyAddress, RowMenu, usePagedBy } from "../../chain/chain-parts";
import { useCoins } from "../use-token-stores";
import { CoinFormDrawer } from "./coin-form";
import { CoinName, TAP, chainNameOf, coinHref, coinWords, useCoinActions, useCoinBook, type CoinBook } from "./coin-parts";

const TITLE = "$IDZ Token";
const META = <Badge tone="neutral">Sample coins</Badge>;
/** The Figma's rows a page. */
export const COINS_PER_PAGE = 14;

export function CoinsPage() {
  return (
    <PostToastProvider>
      <Page>
        <Coins />
      </Page>
    </PostToastProvider>
  );
}

function columnsOf(book: CoinBook): Column<IdzCoin>[] {
  const chainIdOf = (c: IdzCoin) => book.networks.find((n) => n.id === c.networkId)?.chainId ?? null;
  return [
    { key: "name", label: "Name", cell: (c) => <CoinName c={c} isDefault={c.id === book.defaultId} />, className: "min-w-[180px]" },
    { key: "chain-id", label: "Chain ID", cell: (c) => <span className="tabular-nums">{chainIdOf(c) ?? "—"}</span> },
    { key: "symbol", label: "Symbol", cell: (c) => `$${c.symbol}` },
    { key: "chain", label: "Chain Name", cell: (c) => <span className="whitespace-nowrap">{chainNameOf(c, book.networks)}</span> },
    { key: "contract", label: "Contract Address", cell: (c) => <CopyAddress address={c.contract} what={`${c.symbol} contract address`} /> },
    { key: "default", label: "Is Default", cell: (c) => (c.id === book.defaultId ? <Badge tone="brand">Yes</Badge> : "No") },
  ];
}

const matches = (c: IdzCoin, q: string, book: CoinBook) => {
  const t = q.trim().toLowerCase();
  if (!t) return true;
  return [c.name, c.symbol, chainNameOf(c, book.networks)].some((x) => x.toLowerCase().includes(t));
};

function Coins() {
  const toast = usePostToast();
  const book = useCoinBook();
  const { update, restore } = useCoins();
  const { menuOf, dialogs } = useCoinActions(book);
  const [q, setQ] = React.useState("");
  const [adding, setAdding] = React.useState(false);

  const listed = React.useMemo(() => (book ? book.coins.filter((c) => matches(c, q, book)) : []), [book, q]);
  const { page, setPage, pageCount, pageRows } = usePagedBy(listed, COINS_PER_PAGE, q);

  if (!book) return <Loading />;

  const def = book.coins.find((c) => c.id === book.defaultId) ?? null;
  const line = `${book.coins.length} ${book.coins.length === 1 ? "coin" : "coins"}${def ? ` · The default coin is ${def.symbol} on ${chainNameOf(def, book.networks)}` : " · No coin is the default"}`;

  const create = (d: Parameters<typeof coinOfDraft>[0]) => {
    const coin = coinOfDraft(d, Date.now());
    const before = book.store;
    if (!update((s) => withCoin(s, coin))) return false;
    setAdding(false);
    toast(`${coinWords(coin, book.networks)} is created.`, () => {
      restore(before);
    });
    return true;
  };

  return (
    <>
      <PageHeader title={TITLE} description={line} meta={META} />
      <div className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6 [container-type:inline-size]">
          <SearchInput
            value={q}
            onValueChange={setQ}
            onClear={() => setQ("")}
            placeholder="Search by coin name"
            aria-label="Search by coin name, symbol or chain name"
            containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
          />
          <Button type="button" hierarchy="primary" size="md" className={TAP} iconLeading={<Icon icon={PlusSignIcon} size={16} />} onClick={() => setAdding(true)}>
            Add New
          </Button>
        </div>

        {book.coins.length === 0 ? (
          <div className="flex justify-center py-24">
            <StateCard
              tone="empty"
              icon={<Icon icon={Coins01Icon} size={32} />}
              title="No IDEEZA coins yet"
              body="Add the $IDZ coin on a network with Add New. Its contract is deployed there, and you can mint it from this list."
            />
          </div>
        ) : listed.length === 0 ? (
          <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
            <p className="m-0 text-md leading-md text-text-primary">No coins match “{q.trim()}”.</p>
            <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setQ("")}>
              Clear filters
            </Button>
          </div>
        ) : (
          <>
            <DataTable<IdzCoin>
              caption="IDEEZA coins"
              columns={columnsOf(book)}
              rows={pageRows}
              rowKey={(c) => c.id}
              hrefOf={(c) => coinHref(c.id)}
              rowLabel={(c) => `${c.name}, ${c.symbol} on ${chainNameOf(c, book.networks)}${c.id === book.defaultId ? ", the default coin" : ""}, view details`}
              menuOf={(c) => <RowMenu label={`Actions for ${c.name} on ${chainNameOf(c, book.networks)}`} items={menuOf(c)} />}
            />
            <Pager page={page} pageCount={pageCount} onChange={setPage} />
          </>
        )}
      </div>

      {adding && <CoinFormDrawer coins={book.coins} networks={book.networks} onSave={create} onClose={() => setAdding(false)} />}
      {dialogs}
    </>
  );
}

function Loading() {
  return (
    <>
      <PageHeader title={TITLE} meta={META} />
      <div aria-busy="true" aria-label="Loading the IDEEZA coins" className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[36px] w-[120px] rounded-lg" />
        </div>
        <div className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-[20px] w-full rounded-md" />
          ))}
        </div>
      </div>
    </>
  );
}

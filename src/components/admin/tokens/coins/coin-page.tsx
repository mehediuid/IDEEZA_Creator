"use client";

// Tokens › $IDZ Token › one coin (Figma "View details > Coin Minter History" 11322:14044 and its Date range
// filter 11322:14339 · 12917:52776 · 12917:55074), in the panel's own parts, laid out as a Blockchain
// Network's details page:
// - the breadcrumb "$IDZ Token › Token Details" (the Figma's "$IDZ Coin › View Details": one name for the
//   list), the title "Token Details" (the Figma's frames also said "Coin Details"), the coin's name and
//   network under it, and "Mint Token" (the page's one brand fill; the row menu's words) opening Mint Tokens;
// - the details card: Coin Name · Chain ID · Symbol · Contract Address beside Chain Name · Total Minted
//   Token (every mint of the coin, lib/admin/tokens.ts mintedOf) · External Link · App URL (web addresses
//   as text with their copy: never a link), the coin's picture, then its Description;
// - "Minting History": search by Transaction ID or wallet (the Figma's "Search by Chin Name": one coin's
//   history has one chain), the panel's Date Range filter, and the table Transaction ID (short, with its
//   copy, not an explorer link) · Minted Amount · Wallet Address · Date & Time, newest first, the Figma's
//   five rows a page; a no-match line with Clear filters.
// Not found = a DS StateCard with the way back to the list.

import * as React from "react";
import Link from "next/link";
import { Coins01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Page, PageHeader, SearchInput, Skeleton, StateCard, buttonVariants } from "@/components/ideeza";
import { DataTable, Pager, Panel, type Column } from "@/components/freelance/kit";
import { PostToastProvider } from "@/components/innovations/toast";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { DateRangeFilter } from "@/components/blog/list/date-range-filter";
import type { DayRange } from "@/lib/blog/date-range";
import { clockWords, dayWords, fieldsOf, idzWords, mintedOf, mintsOf, networkOfCoin, type IdzCoin, type Mint } from "@/lib/admin/tokens";
import { CopyAddress, CopyText, usePagedBy } from "../../chain/chain-parts";
import { FactColumns } from "../../finance/income/income-parts";
import { CoinPicture, COINS_HREF, TAP, chainNameOf, useCoinActions, useCoinBook, type CoinBook } from "./coin-parts";

const TITLE = "Token Details";
const TRAIL = <Breadcrumb trail={[{ label: "$IDZ Token", href: COINS_HREF }, { label: TITLE }]} />;
/** The Figma's rows a page. */
export const MINTS_PER_PAGE = 5;

export function CoinPage({ coinId }: { coinId: string }) {
  return (
    <PostToastProvider>
      <Page>
        <CoinView coinId={coinId} />
      </Page>
    </PostToastProvider>
  );
}

function CoinView({ coinId }: { coinId: string }) {
  const book = useCoinBook();
  const { dialogs, openMint } = useCoinActions(book);
  if (!book) return <Loading />;
  const c = book.coins.find((x) => x.id === coinId) ?? null;
  if (!c) {
    return (
      <>
        <PageHeader breadcrumb={TRAIL} title={TITLE} />
        <div className="flex justify-center py-32">
          <StateCard
            tone="empty"
            icon={<Icon icon={Coins01Icon} size={32} />}
            title="This coin isn't here"
            body="The link may be wrong, or the coin was deleted."
            action={
              <Link href={COINS_HREF} className={buttonVariants({ hierarchy: "secondary", size: "md", className: TAP })}>
                Back to $IDZ Token
              </Link>
            }
          />
        </div>
      </>
    );
  }
  return (
    <>
      <PageHeader
        breadcrumb={TRAIL}
        title={TITLE}
        meta={c.id === book.defaultId ? <Badge tone="brand">Default coin</Badge> : undefined}
        description={`${c.name} (${c.symbol}) on ${chainNameOf(c, book.networks)}`}
        actions={
          <Button type="button" hierarchy="primary" size="md" className={TAP} onClick={() => openMint(c)}>
            Mint Token
          </Button>
        }
      />
      <div className="flex flex-col gap-12 [container-type:inline-size]">
        <DetailsCard c={c} book={book} />
        <MintingHistory c={c} book={book} />
      </div>
      {dialogs}
    </>
  );
}

function DetailsCard({ c, book }: { c: IdzCoin; book: CoinBook }) {
  const n = networkOfCoin(c, book.networks);
  return (
    <Panel>
      <div className="grid grid-cols-1 gap-8 [@container(min-width:1024px)]:grid-cols-[minmax(0,1fr)_auto]">
        <FactColumns
          label="The coin's details"
          columns={[
            [
              ["Coin Name", c.name],
              ["Chain ID", n ? String(n.chainId) : "—"],
              ["Symbol", `$${c.symbol}`],
              ["Contract Address", <CopyAddress key="contract" address={c.contract} what={`${c.symbol} contract address`} />],
            ],
            [
              ["Chain Name", n ? <span key="chain" className="inline-flex flex-wrap items-center justify-end gap-3">{n.name}{n.status !== "active" && <Badge tone="neutral">Inactive</Badge>}</span> : "A deleted network"],
              ["Total Minted Token", <span key="minted" className="tabular-nums">{idzWords(mintedOf(book.store, c.id))}</span>],
              ["External Link", c.externalLink ? <CopyText key="link" text={c.externalLink} what="external link" cut /> : "Not added"],
              ["App URL", c.appUrl ? <CopyText key="app" text={c.appUrl} what="app URL" cut /> : "Not added"],
            ],
          ]}
        />
        <div className="flex items-center justify-center rounded-xl bg-bg-subtle px-12 py-8">
          <CoinPicture c={c} size={160} />
        </div>
      </div>
      <div className="flex flex-col gap-3 border-0 border-t border-solid border-border-subtle pt-8">
        <h2 className="m-0 text-md font-semibold leading-md text-text-primary">Description</h2>
        <p className="m-0 text-md font-regular leading-md text-text-secondary">{c.description}</p>
      </div>
    </Panel>
  );
}

const MINT_COLUMNS: readonly Column<Mint>[] = [
  { key: "tx", label: "Transaction ID", cell: (m) => <CopyAddress address={m.tx} what="transaction ID" tone="link" /> },
  { key: "amount", label: "Minted Amount", numeric: true, cell: (m) => <span className="whitespace-nowrap tabular-nums">{idzWords(m.amount)}</span> },
  { key: "wallet", label: "Wallet Address", cell: (m) => <CopyAddress address={m.wallet} what="wallet address" /> },
  {
    key: "at",
    label: "Date & Time",
    cell: (m) => (
      // The Figma's "10-10-2025| 6:30:00": the day, the time under it in the quiet ink.
      <span className="flex flex-col tabular-nums">
        <span className="whitespace-nowrap">{dayWords(m.at)}</span>
        <span className="whitespace-nowrap text-sm leading-sm text-text-secondary">{clockWords(m.at)}</span>
      </span>
    ),
  },
];

function MintingHistory({ c, book }: { c: IdzCoin; book: CoinBook }) {
  const [q, setQ] = React.useState("");
  const [range, setRange] = React.useState<DayRange | null>(null);
  const all = React.useMemo(() => mintsOf(book.store, c.id), [book.store, c.id]);
  const listed = React.useMemo(() => {
    const t = q.trim().toLowerCase();
    return all.filter((m) => {
      if (t && !m.tx.toLowerCase().includes(t) && !m.wallet.toLowerCase().includes(t)) return false;
      if (range) {
        const day = fieldsOf(m.at).day;
        if (day < range.from || day > range.to) return false;
      }
      return true;
    });
  }, [all, q, range]);
  const { page, setPage, pageCount, pageRows } = usePagedBy(listed, MINTS_PER_PAGE, `${q}|${range?.from}|${range?.to}`);
  const filtered = q.trim() !== "" || range !== null;

  return (
    <section aria-labelledby="minting-history" className="flex flex-col gap-8 border-0 border-t border-solid border-border-subtle pt-12">
      <h2 id="minting-history" className="m-0 text-xl font-semibold leading-xl text-text-primary">
        Minting History
      </h2>
      <div className="flex flex-wrap items-center justify-between gap-6">
        <SearchInput
          value={q}
          onValueChange={setQ}
          onClear={() => setQ("")}
          placeholder="Search by Transaction ID"
          aria-label="Search by Transaction ID or wallet address"
          containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
        />
        <DateRangeFilter value={range} onChange={setRange} />
      </div>
      {all.length === 0 ? (
        <p className="m-0 rounded-xl border border-solid border-border-subtle px-8 py-10 text-md leading-md text-text-secondary">
          Nothing is minted on this coin yet. Mint it with Mint Token.
        </p>
      ) : listed.length === 0 ? (
        <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
          <p className="m-0 text-md leading-md text-text-primary">{q.trim() ? `No mints match “${q.trim()}”${range ? " in these dates" : ""}.` : "No mints in these dates."}</p>
          {filtered && (
            <Button
              type="button"
              hierarchy="secondary"
              size="md"
              className={TAP}
              onClick={() => {
                setQ("");
                setRange(null);
              }}
            >
              Clear filters
            </Button>
          )}
        </div>
      ) : (
        <>
          <DataTable<Mint> caption={`Minting history of ${c.name} (${c.symbol})`} columns={MINT_COLUMNS} rows={pageRows} rowKey={(m) => m.id} />
          <Pager page={page} pageCount={pageCount} onChange={setPage} />
        </>
      )}
    </section>
  );
}

function Loading() {
  return (
    <>
      <PageHeader breadcrumb={TRAIL} title={TITLE} />
      <div aria-busy="true" aria-label="Loading the coin" className="flex flex-col gap-12">
        <Skeleton className="h-[280px] w-full rounded-xl" />
        <Skeleton className="h-[240px] w-full rounded-xl" />
      </div>
    </>
  );
}

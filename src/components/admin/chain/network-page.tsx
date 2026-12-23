"use client";

// One blockchain network (Figma "Block chain Network( View details)" 2332:23340 and "View IDEEZA Token
// details" 2365:55021), in the panel's own parts:
// - the breadcrumb "Blockchain Network › Blockchain Network details", the network's name as the title with
//   its status and chain id beside it, and "Edit blockchain network" (the page's one brand fill: the
//   list's drawer, filled);
// - two cards side by side from a 1024 px page: Basic Information (Symbol, Public NFT price, Active
//   chain, Created at) and Block explorer (Name, URL as text to copy, ERC721 Contract, ERC721
//   Marketplace, each short with its copy);
// - "ERC-20 Tokens" (the row menu's "ERC Tokens" lands here): Name · Symbol · Address (the Figma's
//   "Chain Name" column holds the tokens' names);
// - "IDEEZA Token" ($IDZ Token's coins on this network, or a line where it has none): Name · Symbol · Description (cut; whole in the popup) · Contract Address · External
//   Link (text to copy, never a link: the testnet demo rule) · ⋮ View Details → "IDEEZA Token Details",
//   the description as read-only words (the Figma drew it in a text box).
// Not found = a DS StateCard with the way back to the list.

import * as React from "react";
import Link from "next/link";
import { Database02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, ModalFrame, Page, PageHeader, Skeleton, StateCard, buttonVariants } from "@/components/ideeza";
import { DataTable, Facts, Panel, type Column } from "@/components/freelance/kit";
import { PostToastProvider } from "@/components/innovations/toast";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { createdWords, ideezaTokensOf, nftPriceWords, type ChainNetwork, type Erc20, type IdeezaToken } from "@/lib/admin/chains";
import { coinsOf } from "@/lib/admin/tokens";
import { useCoins } from "../tokens/use-token-stores";
import { CopyAddress, CopyText, ERC_SECTION, NETWORKS_HREF, NetworkStatusBadge, RowMenu, TAP } from "./chain-parts";
import { useNetworkActions } from "./network-actions";

const TRAIL = <Breadcrumb trail={[{ label: "Blockchain Network", href: NETWORKS_HREF }, { label: "Blockchain Network details" }]} />;
const H2 = "m-0 text-xl font-semibold leading-xl text-text-primary";

export function NetworkPage({ networkId }: { networkId: string }) {
  return (
    <PostToastProvider>
      <Page>
        <NetworkView networkId={networkId} />
      </Page>
    </PostToastProvider>
  );
}

function NetworkView({ networkId }: { networkId: string }) {
  const { rows, openEdit, dialogs } = useNetworkActions();
  const coins = useCoins().store;
  const [token, setToken] = React.useState<IdeezaToken | null>(null);
  const n = rows?.find((x) => x.id === networkId) ?? null;

  // "ERC Tokens" from the list's ⋮ comes with #erc-20-tokens: the browser can't scroll to it before the
  // page has read this browser, so it is brought into view (and its heading focused) once it is drawn.
  const found = !!n;
  React.useEffect(() => {
    if (!found || window.location.hash !== `#${ERC_SECTION}`) return;
    const h = document.getElementById(`${ERC_SECTION}-title`);
    h?.scrollIntoView({ block: "start" });
    h?.focus({ preventScroll: true });
  }, [found]);

  if (!rows || !coins) return <Loading />;
  if (!n) {
    return (
      <>
        <PageHeader breadcrumb={TRAIL} title="Blockchain Network details" />
        <div className="flex justify-center py-32">
          <StateCard
            tone="empty"
            icon={<Icon icon={Database02Icon} size={32} />}
            title="This network isn't here"
            body="The link may be wrong, or the network was deleted."
            action={
              <Link href={NETWORKS_HREF} className={buttonVariants({ hierarchy: "secondary", size: "md", className: TAP })}>
                Back to Blockchain Network
              </Link>
            }
          />
        </div>
      </>
    );
  }

  const idz = ideezaTokensOf(n, coinsOf(coins));
  return (
    <>
      <PageHeader
        breadcrumb={TRAIL}
        title={n.name}
        meta={<NetworkStatusBadge status={n.status} />}
        description={`Chain ID ${n.chainId}`}
        actions={
          <Button type="button" hierarchy="primary" size="md" className={TAP} onClick={() => openEdit(n)}>
            Edit blockchain network
          </Button>
        }
      />
      <div className="flex flex-col gap-12 [container-type:inline-size]">
        <div className="grid grid-cols-1 items-start gap-8 [@container(min-width:1024px)]:grid-cols-2">
          <Panel title="Basic Information" headingLevel={2}>
            <Facts
              rows={[
                ["Symbol", n.symbol],
                ["Public NFT price", nftPriceWords(n)],
                ["Active chain", <span key="a" className="break-all">{n.activeChain}</span>],
                ["Created at", createdWords(n.createdAt)],
              ]}
            />
          </Panel>
          <Panel title="Block explorer" headingLevel={2}>
            <Facts
              rows={[
                ["Name", n.explorer.name],
                ["URL", <CopyText key="u" text={n.explorer.url} what="block explorer URL" />],
                ["ERC721 Contract", <CopyAddress key="c" address={n.erc721} what="ERC721 contract address" />],
                ["ERC721 Marketplace", <CopyAddress key="m" address={n.erc721Market} what="ERC721 Marketplace address" />],
              ]}
            />
          </Panel>
        </div>

        <Erc20Section n={n} />

        <section aria-labelledby="ideeza-token-title" className="flex flex-col gap-8 border-x-0 border-b-0 border-t border-solid border-border-subtle pt-12">
          <h2 id="ideeza-token-title" className={H2}>
            IDEEZA Token
          </h2>
          {idz.length ? (
            <DataTable<IdeezaToken>
              caption={`IDEEZA Token on ${n.name}`}
              columns={tokenColumns(n)}
              rows={idz}
              rowKey={(t) => t.id}
              menuOf={(t) => <RowMenu label={`Actions for ${t.name}`} items={[{ id: "details", label: "View Details", onSelect: () => setToken(t) }]} />}
            />
          ) : (
            <p className="m-0 rounded-xl border border-solid border-border-subtle px-8 py-10 text-md leading-md text-text-secondary">
              No IDEEZA token on this network yet. Add one on $IDZ Token.
            </p>
          )}
        </section>
      </div>

      {token && <TokenDetails t={token} onClose={() => setToken(null)} />}
      {dialogs}
    </>
  );
}

const ERC_COLUMNS: readonly Column<Erc20>[] = [
  { key: "name", label: "Name", cell: (t) => <span className="block min-w-[140px]">{t.name}</span> },
  { key: "symbol", label: "Symbol", cell: (t) => <span className="text-text-secondary">{t.symbol}</span> },
  { key: "address", label: "Address", cell: (t) => <CopyAddress address={t.address} what={`${t.symbol} contract address`} /> },
];

function Erc20Section({ n }: { n: ChainNetwork }) {
  return (
    <section id={ERC_SECTION} aria-labelledby={`${ERC_SECTION}-title`} className="flex scroll-mt-12 flex-col gap-8">
      <h2 id={`${ERC_SECTION}-title`} tabIndex={-1} className={`${H2} outline-none`}>
        ERC-20 Tokens
      </h2>
      {n.tokens.length ? (
        <DataTable<Erc20> caption={`ERC-20 tokens on ${n.name}`} columns={ERC_COLUMNS} rows={n.tokens} rowKey={(t) => t.id} />
      ) : (
        <p className="m-0 rounded-xl border border-solid border-border-subtle px-8 py-10 text-md leading-md text-text-secondary">
          No ERC-20 tokens on this network yet. Add them with Edit blockchain network.
        </p>
      )}
    </section>
  );
}

function tokenColumns(n: ChainNetwork): Column<IdeezaToken>[] {
  return [
    { key: "name", label: "Name", cell: (t) => <span className="block min-w-[120px]">{t.name}</span> },
    { key: "symbol", label: "Symbol", cell: (t) => <span className="text-text-secondary">{t.symbol}</span> },
    { key: "description", label: "Description", cell: (t) => <span className="block max-w-[240px] truncate text-text-secondary">{t.description}</span> },
    { key: "contract", label: "Contract Address", cell: (t) => <CopyAddress address={t.contract} what={`${t.symbol} contract address on ${n.name}`} /> },
    { key: "link", label: "External Link", cell: (t) => <CopyText text={t.link} what="external link" cut /> },
  ];
}

/** "IDEEZA Token Details" (2365:55848): its facts, then its description as words to read. */
function TokenDetails({ t, onClose }: { t: IdeezaToken; onClose: () => void }) {
  return (
    <ModalFrame open onClose={onClose} title="IDEEZA Token Details" size="sm" sheet>
      <div className="flex flex-col gap-8 rounded-xl border border-solid border-border-subtle px-8 py-8">
        <Facts
          rows={[
            ["IDEEZA Token", t.name],
            ["Symbol", t.symbol],
            ["Contract address", <CopyAddress key="c" address={t.contract} what={`${t.symbol} contract address`} />],
            ["External Link", <CopyText key="l" text={t.link} what="external link" />],
          ]}
        />
        <div className="flex flex-col gap-3">
          <h3 className="m-0 text-md font-semibold leading-md text-text-primary">IDEEZA Token Description</h3>
          <p className="m-0 text-md font-regular leading-md text-text-secondary">{t.description}</p>
        </div>
      </div>
    </ModalFrame>
  );
}

function Loading() {
  return (
    <>
      <PageHeader breadcrumb={TRAIL} title="Blockchain Network details" />
      <div aria-busy="true" aria-label="Loading the network" className="flex flex-col gap-8">
        <div className="grid grid-cols-1 gap-8 xl:grid-cols-2">
          <Skeleton className="h-[200px] w-full rounded-xl" />
          <Skeleton className="h-[200px] w-full rounded-xl" />
        </div>
        <Skeleton className="h-[220px] w-full rounded-xl" />
      </div>
    </>
  );
}

"use client";

// One presell campaign (Figma Super Admin V2 › "Presell campagin" › Campaign details: Running 12873:225719,
// Complete 12873:226204, Expired 12873:225840, Cancelled 12873:226442; Claimed NFT List 12873:226561, Not
// Revealed 14835:31923, blank 12873:229100; Cancel's confirm 14835:31237), in the panel's own parts, laid out
// as a dispute's case page:
// - the breadcrumb "Campaigns › Presell campaign details", the title "Presell Campaign Details" with the
//   campaign's name under it, and its one action by status: Cancel (Ongoing, Scheduled: secondary, a
//   danger confirm) or Reveal (Expired: the page's one brand fill); none once Completed or Canceled;
// - the Figma's pill tabs, Details & Overview · Purchase NFT, kept in the address (?tab=purchase);
// - Details & Overview: General Information (its status badge at the head; three columns split by
//   hairlines: Campaign Name, Blockchain Mint, Collection Name, Collection Address (short, with copy) |
//   Number of NFTs, Number of Claimed NFTs, Number of Unclaimed NFTs | Price per NFT, Campaign Start Date,
//   Campaign End Date; then Description), the NFT card (NFT Name, NFT Description, its picture) and the
//   Utility card (the Figma's icon rows: Join Exclusive Group, the offer, how long it lasts);
// - Purchase NFT: every NFT of the drop by token id (User · Token ID · Transaction ID (short, with copy) ·
//   Minted At · Status: Not Revealed until the reveal, then Claimed; Not Claimed when nobody has it, with
//   "—" for what it has no claim for), 13 rows a page; "No claimed NFTs yet" while nothing is claimed.

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { DiscountTag01Icon, Folder02Icon, HourglassIcon, Image01Icon, UserGroupIcon, ViewIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Page, PageHeader, PillTabs, Skeleton, StateCard, buttonVariants, type BadgeTone } from "@/components/ideeza";
import { DataTable, Pager, Panel, type Column } from "@/components/freelance/kit";
import { PostToastProvider } from "@/components/innovations/toast";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { collectionById, networkById } from "@/lib/admin/chains";
import {
  NFT_ROW_WORD,
  buyerOf,
  campaignById,
  campaignStatusOf,
  claimsAt,
  endAtOf,
  featureLinesOf,
  momentWords,
  nftRowsOf,
  priceWords,
  startAtOf,
  type Campaign,
  type NftRow,
} from "@/lib/admin/presell";
import { FactColumns, PersonCell } from "../finance/income/income-parts";
import { useCampaigns, useCollections, useNetworks, useNow } from "../chain/use-chain-stores";
import { CAMPAIGNS_HREF, CampaignStatusBadge, CopyText, NFTS_PER_PAGE, TAP, useCampaignMoves, usePagedBy } from "./presell-parts";

const TITLE = "Presell Campaign Details";
const TRAIL = <Breadcrumb trail={[{ label: "Campaigns", href: CAMPAIGNS_HREF }, { label: "Presell campaign details" }]} />;

type Tab = "details" | "purchase";
const TABS: readonly { value: Tab; label: string }[] = [
  { value: "details", label: "Details & Overview" },
  { value: "purchase", label: "Purchase NFT" },
];

export function CampaignPage({ campaignId }: { campaignId: string }) {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <CampaignView campaignId={campaignId} />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

function CampaignView({ campaignId }: { campaignId: string }) {
  const search = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const now = useNow();
  const api = useCampaigns();
  const nets = useNetworks().rows;
  const cols = useCollections().rows;
  const { cancel, reveal, dialogs } = useCampaignMoves(api, now);
  const tab: Tab = search.get("tab") === "purchase" ? "purchase" : "details";
  const go = (t: Tab) => router.replace(t === "details" ? pathname : `${pathname}?tab=${t}`, { scroll: false });

  if (!api.rows || !nets || !cols || now === null) return <Loading />;
  const c = campaignById(api.rows, campaignId);
  if (!c) {
    return (
      <>
        <PageHeader breadcrumb={TRAIL} title={TITLE} />
        <div className="flex justify-center py-32">
          <StateCard
            tone="empty"
            icon={<Icon icon={Folder02Icon} size={32} />}
            title="This campaign isn't here"
            body="The link may be wrong, or the campaign is no longer on the list."
            action={
              <Link href={CAMPAIGNS_HREF} className={buttonVariants({ hierarchy: "secondary", size: "md", className: TAP })}>
                Back to the campaigns
              </Link>
            }
          />
        </div>
      </>
    );
  }

  const status = campaignStatusOf(c, now);
  const action =
    status === "ongoing" || status === "scheduled" ? (
      <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => cancel(c)}>
        Cancel
      </Button>
    ) : status === "expired" ? (
      <Button type="button" hierarchy="primary" size="md" className={TAP} iconLeading={<Icon icon={ViewIcon} size={16} />} onClick={() => reveal(c)}>
        Reveal
      </Button>
    ) : undefined;
  const network = networkById(nets, c.networkId);
  const collection = collectionById(cols, c.collectionId);

  return (
    <>
      <PageHeader breadcrumb={TRAIL} title={TITLE} description={c.name} actions={action} />
      <div className="flex flex-col gap-10">
        <PillTabs<Tab> label="Campaign" items={TABS} value={tab} onChange={go} panelId="campaign-panel" idOf={(t) => `campaign-tab-${t}`} />
        <div id="campaign-panel" role="tabpanel" aria-labelledby={`campaign-tab-${tab}`} className="flex flex-col gap-10">
          {tab === "details" ? (
            <Overview c={c} now={now} network={network?.name ?? "—"} collection={collection?.name ?? "—"} address={collection?.address ?? null} />
          ) : (
            <PurchaseNfts c={c} now={now} />
          )}
        </div>
      </div>
      {dialogs}
    </>
  );
}

// ── Details & Overview ───────────────────────────────────────────────────────

function Overview({ c, now, network, collection, address }: { c: Campaign; now: number; network: string; collection: string; address: string | null }) {
  const claimed = claimsAt(c, now).length;
  const features = featureLinesOf(c);
  return (
    <div className="[container-type:inline-size]">
      <div className="flex flex-col gap-10">
        <Panel title="General Information" actions={<CampaignStatusBadge status={campaignStatusOf(c, now)} />}>
          <FactColumns
            label="General Information"
            columns={[
              [
                ["Campaign Name", c.name],
                ["Blockchain Mint", network],
                ["Collection Name", collection],
                ["Collection Address", address ? <CopyText value={address} what="Collection address" /> : "—"],
              ],
              [
                ["Number of NFTs", String(c.nftCount)],
                ["Number of Claimed NFTs", String(claimed)],
                ["Number of Unclaimed NFTs", String(Math.max(0, c.nftCount - claimed))],
              ],
              [
                ["Price per NFT", priceWords(c)],
                ["Campaign Start Date", momentWords(startAtOf(c))],
                ["Campaign End Date", momentWords(endAtOf(c))],
              ],
            ]}
          />
          <div className="flex flex-col gap-3 border-t border-solid border-border-subtle pt-8">
            <h3 className="m-0 text-md font-semibold leading-md text-text-primary">Description</h3>
            <p className="m-0 whitespace-pre-line break-words text-md font-regular leading-md text-text-secondary">{c.description || "No description."}</p>
          </div>
        </Panel>
        <div className="grid grid-cols-1 items-stretch gap-10 [@container(min-width:1024px)]:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
          <Panel>
            <div className="grid grid-cols-1 gap-8 [@container(min-width:720px)]:grid-cols-2">
              <div className="flex min-w-0 flex-col gap-6">
                <div className="flex flex-col gap-2">
                  <span className="text-md leading-md text-text-secondary">NFT Name</span>
                  <span className="text-md font-medium leading-md text-text-primary">{c.placeholder.name}</span>
                </div>
                <div className="flex flex-col gap-3 border-t border-solid border-border-subtle pt-6">
                  <h3 className="m-0 text-md font-semibold leading-md text-text-primary">NFT Description</h3>
                  <p className="m-0 whitespace-pre-line break-words text-md font-regular leading-md text-text-secondary">{c.placeholder.description || "No description."}</p>
                </div>
              </div>
              {c.placeholder.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.placeholder.image} alt={`${c.placeholder.name}, the picture buyers see before the reveal`} className="aspect-[3/2] w-full rounded-lg bg-bg-subtle object-cover" />
              ) : (
                <div className="flex aspect-[3/2] w-full flex-col items-center justify-center gap-2 rounded-lg bg-bg-subtle text-text-tertiary">
                  <Icon icon={Image01Icon} size={24} />
                  <span className="text-sm leading-sm">No picture added</span>
                </div>
              )}
            </div>
          </Panel>
          <Panel>
            {features.length ? (
              <ul role="list" aria-label="Utility NFT Features" className="m-0 flex list-none flex-col gap-6 p-0">
                {features.map((line) => (
                  <li key={line} className="flex items-center gap-5">
                    <span aria-hidden className="inline-flex size-[44px] shrink-0 items-center justify-center rounded-lg bg-bg-brand-subtle text-[color:var(--color-icon-brand)]">
                      <Icon icon={line.startsWith("Join") ? UserGroupIcon : line.startsWith("Subscription for") ? HourglassIcon : DiscountTag01Icon} size={24} />
                    </span>
                    <span className="text-lg font-medium leading-lg text-text-primary">{line}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="m-0 text-md leading-md text-text-secondary">No utility features: the NFT gives no group place and no subscription offer.</p>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}

// ── Purchase NFT ─────────────────────────────────────────────────────────────

const ROW_TONE: Record<NftRow["state"], BadgeTone> = { "not-revealed": "neutral", claimed: "success", "not-claimed": "brand" };
const DASH = <span className="text-text-tertiary">—</span>;

const NFT_COLUMNS: readonly Column<NftRow>[] = [
  { key: "user", label: "User", cell: (r) => (r.claim ? <PersonCell person={buyerOf(r.claim)} /> : DASH), className: "min-w-[200px] max-w-[240px]" },
  { key: "token", label: "Token ID", cell: (r) => <span className="tabular-nums">{r.tokenId}</span> },
  { key: "tx", label: "Transaction ID", cell: (r) => (r.claim ? <CopyText value={r.claim.tx} what="Transaction ID" /> : DASH) },
  { key: "minted", label: "Minted At", cell: (r) => (r.claim ? <span className="whitespace-nowrap tabular-nums">{momentWords(r.claim.at)}</span> : DASH) },
  { key: "status", label: "Status", cell: (r) => <Badge tone={ROW_TONE[r.state]}>{NFT_ROW_WORD[r.state]}</Badge> },
];

function PurchaseNfts({ c, now }: { c: Campaign; now: number }) {
  const rows = React.useMemo(() => nftRowsOf(c, now), [c, now]);
  const claimed = rows.filter((r) => r.claim).length;
  const { page, setPage, pageCount, pageRows } = usePagedBy(rows, NFTS_PER_PAGE, c.id);
  if (claimed === 0) {
    return (
      <div className="flex justify-center rounded-xl border border-solid border-border-subtle px-8 py-24">
        <StateCard
          tone="empty"
          icon={<Icon icon={Folder02Icon} size={32} />}
          title="No claimed NFTs yet"
          body={`An NFT shows here once a buyer claims it: ${c.nftCount} ${c.nftCount === 1 ? "NFT is" : "NFTs are"} in this campaign.`}
        />
      </div>
    );
  }
  return (
    <>
      <DataTable<NftRow>
        caption={`The NFTs of ${c.name}`}
        columns={NFT_COLUMNS}
        rows={pageRows}
        rowKey={(r) => String(r.tokenId)}
        rowLabel={(r) => `Token ${r.tokenId}, ${NFT_ROW_WORD[r.state]}`}
      />
      <Pager page={page} pageCount={pageCount} onChange={setPage} />
    </>
  );
}

// ── Loading ──────────────────────────────────────────────────────────────────

function Loading() {
  return (
    <>
      <PageHeader breadcrumb={TRAIL} title={TITLE} />
      <div aria-busy="true" aria-label="Loading the campaign" className="flex flex-col gap-10">
        <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
        <Skeleton className="h-[320px] w-full rounded-xl" />
        <Skeleton className="h-[240px] w-full rounded-xl" />
      </div>
    </>
  );
}

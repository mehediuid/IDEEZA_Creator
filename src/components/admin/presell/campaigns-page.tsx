"use client";

// Products › Campaign (Figma Super Admin V2 › "Presell campagin", 12873:224691: the list 12873:224692, its
// loading 12873:225241 and blank 12873:225713 frames, the ⋮ menus per status 12873:229141 · 229278 ·
// 224828, Reveal's "Campaign Revealed!" 12873:224965), in the panel's own parts, laid out as Withdraw
// Request's list:
// - Header "Presell Campaigns", "Sample campaigns", Create New Campaign (the page's one brand fill).
// - Search by name or chain id (a campaign's network and its chain id), 14 rows a page.
// - The table (freelance DataTable): Campaign Name · Blockchain · Collection Name · Starts at · Ends at ·
//   Status · ⋮. The dates are the panel's day with the Figma's time, in the status's colour as the Figma
//   draws them. A row opens the campaign's details; ⋮ is View Details · Cancel (Scheduled, Ongoing) or
//   View Details · Reveal (Expired); Completed and Canceled have View Details only.
// - Cancel asks first ("Cancel Campaign?", danger) and is said in a toast with Undo; Reveal asks first
//   (a reveal can't be undone on the chain) and ends on the Figma's "Campaign Revealed!" with Ok.
// - DS Skeleton rows while it loads; a no-match line with Clear search; the Figma's blank frame (its
//   template words made a sentence) as a DS StateCard with Create New Campaign when there is none.
// Decisions shared with the NFT pages: dates in the panel's day form ("15-Dec-2026 | 12:00 AM"), sample
// values from lib/admin/presell.ts, every change in a toast with Undo, a held action greyed with why.

import * as React from "react";
import { useRouter } from "next/navigation";
import { Folder02Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Page, PageHeader, SearchInput, Skeleton, StateCard } from "@/components/ideeza";
import { DataTable, Pager, type Column } from "@/components/freelance/kit";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import { collectionById, networkById } from "@/lib/admin/chains";
import { CAMPAIGN_STATUS_WORD, campaignStatusOf, endAtOf, filterCampaigns, momentWords, startAtOf, withCampaign, type Campaign, type CampaignStatus } from "@/lib/admin/presell";
import { cn } from "@/lib/utils";
import { useCampaigns, useCollections, useNetworks, useNow, useUtility } from "../chain/use-chain-stores";
import { CampaignFormDrawer } from "./campaign-form";
import { CAMPAIGNS_PER_PAGE, CampaignMenu, CampaignStatusBadge, DATE_INK, TAP, campaignHref, useCampaignMoves, usePagedBy } from "./presell-parts";

const TITLE = "Presell Campaigns";
const HEADER_META = <Badge tone="neutral">Sample campaigns</Badge>;

export function CampaignsPage() {
  return (
    <PostToastProvider>
      <Page>
        <Campaigns />
      </Page>
    </PostToastProvider>
  );
}

type Row = { c: Campaign; status: CampaignStatus; network: string; collection: string };

function DateCell({ ms, status }: { ms: number; status: CampaignStatus }) {
  return <span className={cn("whitespace-nowrap tabular-nums", DATE_INK[status])}>{momentWords(ms)}</span>;
}

const COLUMNS: readonly Column<Row>[] = [
  { key: "name", label: "Campaign Name", cell: (r) => r.c.name, className: "min-w-[180px]" },
  { key: "network", label: "Blockchain", cell: (r) => r.network },
  { key: "collection", label: "Collection Name", cell: (r) => r.collection },
  { key: "starts", label: "Starts at", cell: (r) => <DateCell ms={startAtOf(r.c)} status={r.status} /> },
  { key: "ends", label: "Ends at", cell: (r) => <DateCell ms={endAtOf(r.c)} status={r.status} /> },
  { key: "status", label: "Status", cell: (r) => <CampaignStatusBadge status={r.status} /> },
];

function Campaigns() {
  const router = useRouter();
  const toast = usePostToast();
  const now = useNow();
  const api = useCampaigns();
  const nets = useNetworks().rows;
  const cols = useCollections().rows;
  const utility = useUtility().rows;
  const { cancel, reveal, dialogs, covered } = useCampaignMoves(api, now);
  const [q, setQ] = React.useState("");
  const [creating, setCreating] = React.useState(false);

  const rows = React.useMemo<Row[] | null>(() => {
    if (!api.rows || !nets || !cols || now === null) return null;
    return api.rows.map((c) => ({
      c,
      status: campaignStatusOf(c, now),
      network: networkById(nets, c.networkId)?.name ?? "—",
      collection: collectionById(cols, c.collectionId)?.name ?? "—",
    }));
  }, [api.rows, nets, cols, now]);
  const listed = React.useMemo(() => {
    if (!rows || !nets) return [];
    const keep = new Set(filterCampaigns(rows.map((r) => r.c), q, nets).map((c) => c.id));
    return rows.filter((r) => keep.has(r.c.id));
  }, [rows, nets, q]);
  const { page, setPage, pageCount, pageRows } = usePagedBy(listed, CAMPAIGNS_PER_PAGE, q);

  if (!rows || !api.store || !nets || !cols || !utility || now === null) return <Loading />;

  const createButton = (hierarchy: "primary" | "secondary") => (
    <Button type="button" hierarchy={hierarchy} size="md" className={TAP} iconLeading={<Icon icon={PlusSignIcon} size={16} />} onClick={() => setCreating(true)}>
      Create New Campaign
    </Button>
  );

  return (
    <>
      <PageHeader
        title={TITLE}
        description={rows.length ? `${rows.length} ${rows.length === 1 ? "campaign" : "campaigns"}, the latest start first` : undefined}
        meta={HEADER_META}
        actions={rows.length ? createButton("primary") : undefined}
      />
      {rows.length === 0 ? (
        // The Figma's blank frame: no search, no button in the header, the way in on the card.
        <div className="flex justify-center rounded-xl border border-solid border-border-subtle px-8 py-32">
          <StateCard
            tone="empty"
            icon={<Icon icon={Folder02Icon} size={32} />}
            title="No presell campaigns yet"
            body="Create a campaign to sell a Presell collection's Utility Projects as NFTs."
            action={createButton("secondary")}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          <SearchInput
            value={q}
            onValueChange={setQ}
            onClear={() => setQ("")}
            placeholder="Search by name or chain id"
            aria-label="Search campaigns by name, network or chain id"
            containerClassName="min-w-0 w-full md:w-[320px]"
          />
          {listed.length > 0 ? (
            <>
              <DataTable<Row>
                caption="Presell campaigns"
                columns={COLUMNS}
                rows={pageRows}
                rowKey={(r) => r.c.id}
                hrefOf={(r) => campaignHref(r.c.id)}
                rowLabel={(r) => `${r.c.name}, ${CAMPAIGN_STATUS_WORD[r.status]}, details`}
                menuOf={(r) => (
                  <CampaignMenu c={r.c} status={r.status} onDetails={() => router.push(campaignHref(r.c.id))} onCancel={() => cancel(r.c)} onReveal={() => reveal(r.c)} />
                )}
              />
              <Pager page={page} pageCount={pageCount} onChange={setPage} />
            </>
          ) : (
            <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
              <p className="m-0 text-md leading-md text-text-primary">{`No campaigns match “${q.trim()}”. Search by a campaign's name, its network or its chain id.`}</p>
              <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setQ("")}>
                Clear search
              </Button>
            </div>
          )}
        </div>
      )}

      {creating && (
        <CampaignFormDrawer
          covered={covered}
          networks={nets}
          collections={cols}
          utility={utility}
          campaigns={api.rows ?? []}
          now={now}
          onSave={(campaign) => {
            const before = api.store;
            if (!before || !api.update((s) => withCampaign(s, campaign))) return false;
            setCreating(false);
            setQ("");
            setPage(1);
            toast(`${campaign.name} is created. It starts ${momentWords(startAtOf(campaign))}.`, () => {
              api.restore(before);
            });
            return true;
          }}
          onClose={() => setCreating(false)}
        />
      )}
      {dialogs}
    </>
  );
}

// ── Loading (the Figma's 14 skeleton rows) ───────────────────────────────────

function Loading() {
  return (
    <>
      <PageHeader title={TITLE} meta={HEADER_META} />
      <div aria-busy="true" aria-label="Loading presell campaigns" className="flex flex-col gap-8">
        <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
        <div className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
          {Array.from({ length: CAMPAIGNS_PER_PAGE }, (_, i) => (
            <Skeleton key={i} className="h-[20px] w-full rounded-md" />
          ))}
        </div>
      </div>
    </>
  );
}

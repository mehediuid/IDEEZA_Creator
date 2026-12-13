"use client";

// MarketplacePage — /marketplace, Explore marketplace (Phase 2 spec §2.4;
// P2-MARKETPLACE-2…7, -19). The My projects shell (my-projects.tsx): the
// h1 and its count line, the Testnet demo banner with the Shopping as switch
// under them, the For sale · Sold · Purchased tabs, the toolbar, the card grid
// and the pagination.
//
// - Other creators' samples are always here too (owner, 2026-11-16: the data
//   Innovations always has): every sample post that is for sale is a card,
//   "By {creator}", read from code with its demo purchases (sample-market.ts),
//   so a new account never finds an empty marketplace.
// - This browser's own items are real local data: the listings, sales and bids
//   (`useMarket`), every project's copy tracks (`useProjectsEditions`), the
//   projects and their builds for the name, cover and product count, and the
//   active demo buyer. `marketItemsOf` makes one item per live listing (an
//   auction ended but not closed included), one per sale, and one per project
//   selling copies without a live Main card; paused and removed listings
//   appear in no tab. `filterMarket` counts
//   the tabs, filters by type, sorts and pages.
// - Purchased is the active buyer's holdings, one card per project, their
//   share summed over every purchase (P2-MARKETPLACE-19).
// - A copy a holder bought and sells on (resales.ts, the details page's "From
//   holders") is a For sale card of its own (design gap 36, 2026-12-06):
//   `resaleItemsOf`, one per listing still held by its seller, its project's
//   name and cover, a Physical copy's units left with its seller now. Search,
//   Type (Buy now), sort and paging read it as any other item.
// - A card whose Main NFT is on sale says where its token stands, "Minted" or
//   "Lazy mint" (design gap 37): the project's mint record (`mintViewOf`), else
//   its listing's minting type.
// - Search matches the project name, product names and descriptions with
//   My projects' own `matchProject`. The tab counts are over every item, as
//   on My projects; the search narrows the grid.
// - The view lives in the URL (`?tab=&q=&type=&sort=&page=`), written with
//   replaceState and defaults left out (LST-28).
// - Until the projects, builds and market stores are read, six skeleton
//   cards; the counts read "—".

import * as React from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Search01Icon, ShoppingBag01Icon, Store01Icon, Tag01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, SearchInput, SelectMenu, StateCard, buttonVariants, type SelectOption } from "@/components/ideeza";
import { PAGE_GRID, Page } from "@/components/ideeza/page";
import { PageHeader } from "@/components/ideeza/page-header";
import { useMinuteClock } from "@/components/create/build-status";
import { Pagination } from "@/components/projects/pagination";
import { StorageErrorBanner } from "@/components/projects/storage-error-banner";
import { useCreateHistory } from "@/lib/create/history";
import { matchProject, projectSummary, type ProjectSummary } from "@/lib/manual/project-summary";
import { useManualProjects, type ManualProject } from "@/lib/manual/projects";
import { useProjectsEditions } from "@/lib/market/editions-store";
import { useMarket } from "@/lib/market/market-store";
import {
  filterMarket,
  marketItemsOf,
  marketQueryString,
  parseMarketQuery,
  resaleItemsOf,
  type MarketItem,
  type ResaleProjectLike,
  type MarketQuery,
} from "@/lib/market/market-list";
import { holdingOf } from "@/lib/market/sales";
import { holderNowOf } from "@/lib/market/purchases";
import { copyUnitsOf, unitsAllowanceOf } from "@/lib/market/units";
import { mintViewOf } from "@/lib/wallet/mint";
import { useResales } from "@/components/projects/purchased/resales-store";
import { useUnitsLog } from "@/components/projects/purchased/units-store";
import { sampleCoverOf, sampleMarketItemsOf, sampleMarketOf, sampleMatches } from "@/lib/market/sample-market";
import { useSampleSales } from "@/components/mobile/project-earn/buyer/sample-sales-store";
import { useActiveBuyer } from "@/lib/wallet/use-demo-wallet";
import { cn } from "@/lib/utils";
import { DemoBuyerBanner } from "./demo-buyer-banner";
import { ListingCard, ListingCardSkeleton, type CardStats } from "./listing-card";
import { useCreator } from "./use-creator-name";
import { countsOf, useReactions } from "@/lib/innovations/reactions";
import { postIdOfProject } from "@/lib/innovations/slug";
import { ownProjectBaseOf } from "@/lib/innovations/item-counts";
import { recordSearch } from "@/lib/data/activity-log";
import { motionReduced } from "@/lib/settings/appearance";

type Tab = MarketQuery["tab"];

const TABS: { id: Tab; label: string }[] = [
  { id: "forSale", label: "For sale" },
  { id: "sold", label: "Sold" },
  { id: "purchased", label: "Purchased" },
];

const TYPE_OPTIONS: SelectOption<MarketQuery["type"]>[] = [
  { value: "all", label: "All" },
  { value: "buyNow", label: "Buy now" },
  { value: "auction", label: "Auction" },
];

const SORT_OPTIONS: SelectOption<MarketQuery["sort"]>[] = [
  { value: "newest", label: "Newest listed" },
  { value: "ending", label: "Ending soon" },
  { value: "priceAsc", label: "Price: low to high" },
  { value: "priceDesc", label: "Price: high to low" },
];

const PANEL_ID = "market-panel";
const tabId = (tab: Tab) => `market-tab-${tab}`;
// As many columns as fit, each card the design system's Asset Card (listing-card.tsx) at every width.
const GRID = PAGE_GRID;
// A link dressed as the quiet button; the reset colours every a:hover as a link.
const QUIET_LINK = cn(
  buttonVariants({ hierarchy: "secondary", size: "md" }),
  "hover:text-[color:var(--color-button-secondary-text)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]",
);

/** One card per project the active buyer holds (P2-MARKETPLACE-19): the newest held sale carries the
 *  buyer's whole share of the project; their older sales of it stay on Sold only. */
function oneCardPerHolding(items: MarketItem[], holdingPct: (projectId: string) => number): MarketItem[] {
  const newest = new Map<string, MarketItem>();
  for (const it of items) {
    if (!it.holding) continue;
    const cur = newest.get(it.projectId);
    if (!cur || it.sortAt > cur.sortAt) newest.set(it.projectId, it);
  }
  return items.map((it) => {
    if (!it.holding) return it;
    return newest.get(it.projectId) === it
      ? { ...it, holding: { sharePct: holdingPct(it.projectId) } }
      : { ...it, holding: null };
  });
}

export function MarketplacePage() {
  const { hydrated, projects } = useManualProjects();
  const { hydrated: buildsHydrated, builds } = useCreateHistory();
  const market = useMarket();
  const sampleSales = useSampleSales();
  const resales = useResales();
  const unitsLog = useUnitsLog();
  const { reactions } = useReactions();
  const me = useCreator();
  const { buyer } = useActiveBuyer();
  const pathname = usePathname();
  const params = useSearchParams();
  const now = useMinuteClock();

  // ── the view (LST-28's pattern: the field keeps its own copy of q) ──
  const query = React.useMemo(() => parseMarketQuery(params), [params]);
  const [text, setText] = React.useState(query.q);
  const [seenQ, setSeenQ] = React.useState(query.q);
  if (seenQ !== query.q) {
    setSeenQ(query.q);
    if (text.trim() !== query.q) setText(query.q);
  }
  const view = React.useMemo<MarketQuery>(() => ({ ...query, q: text.trim() }), [query, text]);
  const write = React.useCallback(
    (next: MarketQuery) => window.history.replaceState(null, "", `${pathname}${marketQueryString(next)}`),
    [pathname],
  );
  const changeView = (patch: Partial<Omit<MarketQuery, "page">>) => write({ ...view, ...patch, page: 1 });
  const changeQuery = (next: string) => {
    recordSearch("explore", next);
    setText(next);
    write({ ...view, q: next.trim(), page: 1 });
  };

  // ── the data ──
  const allIds = React.useMemo(() => projects.map((p) => p.id), [projects]);
  const editions = useProjectsEditions(allIds);
  const ready = hydrated && buildsHydrated && market.hydrated && editions.hydrated;
  // The copies holders sell on now: listed, and still held by whoever listed them.
  const onResale = React.useMemo(
    () => resales.filter((r) => r.status === "listed" && holderNowOf(r.copyKey, sampleSales, market.data.sales, resales) === r.sellerId),
    [resales, sampleSales, market.data.sales],
  );
  const listed = React.useMemo(() => {
    const ids = new Set([
      ...market.data.listings.map((l) => l.projectId),
      ...editions.record.filter((t) => t.listing).map((t) => t.projectId),
      ...onResale.filter((r) => r.source === "own").map((r) => r.projectId),
    ]);
    return projects.filter((p) => ids.has(p.id));
  }, [projects, market.data.listings, editions.record, onResale]);
  // The grid reads a summary's name, cover, product count and products only — none of which the Brief
  // draft or the clips change — so it is derived without them.
  const summaries = React.useMemo(
    () =>
      new Map<string, { project: ManualProject; summary: ProjectSummary }>(
        listed.map((p) => [
          p.id,
          { project: p, summary: projectSummary(p, { builds, brief: null, videoJobs: [], now, projects, market: market.data }) },
        ]),
      ),
    [listed, builds, now, projects, market.data],
  );
  const base = React.useMemo(() => {
    const like = [...summaries.values()].map(({ project: p, summary: s }) => ({
      id: s.id,
      name: s.name,
      cover: s.cover,
      productCount: s.productCount,
      locked: s.lock !== null,
      mint: mintViewOf(p, null, market.data.sales).status,
    }));
    const all = marketItemsOf(market.data.listings, like, market.data.sales, market.data.bids, buyer.id, now, editions.record);
    const own = oneCardPerHolding(all, (id) => holdingOf(id, buyer.id, market.data.sales)?.sharePct ?? 0);
    return [...own, ...sampleMarketItemsOf(sampleSales, buyer.id)];
  }, [summaries, market.data, buyer.id, now, editions.record, sampleSales]);
  // A holder's copy names its project as the grid does: this browser's summary, else the sample's post.
  const items = React.useMemo(() => {
    const projectOf = (id: string): ResaleProjectLike | null => {
      const row = summaries.get(id);
      if (row) {
        const s = row.summary;
        return { name: s.name, cover: s.cover, productCount: s.productCount, productIdOf: (n) => s.products.find((x) => x.name === n)?.id ?? null };
      }
      const m = sampleMarketOf(id);
      if (!m) return null;
      return {
        name: m.post.title,
        cover: sampleCoverOf(m.post),
        productCount: m.post.products.length,
        creator: m.post.creator.name,
        productIdOf: (n) => m.post.products.find((x) => x.name === n)?.id ?? null,
      };
    };
    const unitsOf = (r: (typeof onResale)[number]) => {
      const u = copyUnitsOf(r.copyKey, unitsAllowanceOf(r.use), r.sellerId, unitsLog);
      return { left: u.left, of: u.allowance };
    };
    return [...base, ...resaleItemsOf(onResale, (r) => r.sellerId, projectOf, unitsOf)];
  }, [base, onResale, summaries, unitsLog]);

  const counts = React.useMemo(() => filterMarket(items, { ...view, q: "", page: 1 }).counts, [items, view]);
  const result = React.useMemo(() => {
    const matched = view.q
      ? items.filter((it) => {
          const row = summaries.get(it.projectId);
          if (row) return matchProject(row.summary, row.project.description, view.q).hit;
          const sample = sampleMarketOf(it.projectId);
          return sample ? sampleMatches(sample, view.q) : false;
        })
      : items;
    const r = filterMarket(matched, { ...view, q: "" });
    return { ...r, page: Math.min(Math.max(1, view.page), r.pages) };
  }, [items, summaries, view]);

  // ── a page turn goes to the results and focuses their heading (LST-27) ──
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const resultsRef = React.useRef<HTMLDivElement>(null);
  const searchRef = React.useRef<HTMLInputElement>(null);
  const changePage = (page: number) => {
    write({ ...view, page });
    const still = motionReduced();
    resultsRef.current?.scrollIntoView({ block: "start", behavior: still ? "auto" : "smooth" });
    headingRef.current?.focus({ preventScroll: true });
  };
  const clearSearch = () => {
    changeQuery("");
    searchRef.current?.focus();
  };

  // A card's Innovations counts (M25's stats): a sample's, or a project shared there; none otherwise.
  const statsOf = (projectId: string): CardStats | null => {
    const sample = sampleMarketOf(projectId);
    if (sample) return countsOf(reactions, sample.post.id, sample.post.base);
    const row = summaries.get(projectId);
    return row && typeof row.project.showcasedAt === "number"
      ? countsOf(reactions, postIdOfProject(projectId), ownProjectBaseOf(projectId))
      : null;
  };

  const forSale = ready ? counts.forSale : null;
  const tabLabel = TABS.find((t) => t.id === view.tab)?.label ?? "For sale";
  const filtered = view.tab !== "purchased";

  return (
    // The page container is what the toolbar, the tabs and the pagination ask about.
    <Page>
      <MarketplaceHeader forSale={forSale} />
      {/* Notices sit under the title, never above it. */}
      <StorageErrorBanner className="mb-8" />
      <DemoBuyerBanner className="mb-10" />

      <MarketTabs tab={view.tab} counts={ready ? counts : null} onChange={(tab) => changeView({ tab })} />

      <div role="tabpanel" id={PANEL_ID} aria-labelledby={tabId(view.tab)}>
        <h2 ref={headingRef} tabIndex={-1} className="sr-only">
          {tabLabel}
        </h2>

        {/* Search, then Type and Sort (For sale and Sold only). Below a 720 px page search takes the row and
            the two menus share the next. */}
        <div className="mt-8 grid grid-cols-2 gap-6 [@container(min-width:720px)]:flex [@container(min-width:720px)]:items-center">
          <form
            role="search"
            onSubmit={(e) => e.preventDefault()}
            className="col-span-2 [@container(min-width:720px)]:max-w-[420px] [@container(min-width:720px)]:flex-1"
          >
            <SearchInput
              ref={searchRef}
              value={text}
              onValueChange={changeQuery}
              onClear={() => searchRef.current?.focus()}
              onKeyDown={(e) => {
                if (e.key === "Escape" && text) {
                  e.preventDefault();
                  changeQuery("");
                }
              }}
              placeholder="Search listings"
              aria-label="Search listings"
              enterKeyHint="search"
              className="text-[length:var(--font-size-md)]"
              containerClassName="min-h-[44px] [&>button]:before:-inset-[15.5px]"
            />
          </form>
          {filtered && (
            <>
              <SelectMenu<MarketQuery["type"]>
                ariaLabel="Type"
                value={view.type}
                onChange={(type) => changeView({ type })}
                options={TYPE_OPTIONS}
                placeholder="All"
                className="[&>button]:min-h-[44px] [@container(min-width:720px)]:ml-auto [@container(min-width:720px)]:w-[160px] [@container(min-width:720px)]:shrink-0"
              />
              <SelectMenu<MarketQuery["sort"]>
                ariaLabel="Sort"
                value={view.sort}
                onChange={(sort) => changeView({ sort })}
                options={SORT_OPTIONS}
                placeholder="Newest listed"
                className="[&>button]:min-h-[44px] [@container(min-width:720px)]:w-[200px] [@container(min-width:720px)]:shrink-0"
              />
            </>
          )}
        </div>

        <div ref={resultsRef} className="scroll-mt-8" />

        {!ready ? (
          <ListingsSkeleton className="mt-8" />
        ) : result.items.length === 0 ? (
          counts[view.tab] > 0 && view.q ? (
            <StateCard
              tone="empty"
              icon={<Icon icon={Search01Icon} size={32} />}
              title={`No listings match “${view.q}”`}
              body={`Nothing in ${tabLabel} has that in a project or product name or description.`}
              action={
                <Button type="button" hierarchy="secondary" size="md" onClick={clearSearch}>
                  Clear search
                </Button>
              }
              className="mt-12"
            />
          ) : counts[view.tab] > 0 ? (
            // The Type filter alone emptied the tab.
            <StateCard
              tone="empty"
              icon={<Icon icon={Search01Icon} size={32} />}
              title={`No ${TYPE_OPTIONS.find((o) => o.value === view.type)?.label ?? ""} listings in ${tabLabel}`}
              body="Choose All under Type to see every listing here."
              action={
                <Button type="button" hierarchy="secondary" size="md" onClick={() => changeView({ type: "all" })}>
                  Show every type
                </Button>
              }
              className="mt-12"
            />
          ) : (
            <EmptyTab tab={view.tab} buyerName={buyer.name} onForSale={() => changeView({ tab: "forSale" })} />
          )
        ) : (
          <>
            <ul role="list" className={cn(GRID, "mt-8")}>
              {result.items.map((item) => (
                <li key={item.resale?.id ?? item.sale?.id ?? item.listing?.id ?? `copies:${item.projectId}`}>
                  <ListingCard
                    item={item}
                    tab={view.tab}
                    now={now}
                    heldPct={view.tab === "forSale" ? (holdingOf(item.projectId, buyer.id, market.data.sales)?.sharePct ?? null) : null}
                    creator={item.creator ?? me.name}
                    stats={statsOf(item.projectId)}
                  />
                </li>
              ))}
            </ul>
            {result.pages > 1 ? <Pagination page={result.page} pageCount={result.pages} onChange={changePage} /> : null}
          </>
        )}
      </div>
    </Page>
  );
}

// ───────────────────────── header and loading ─────────────────────────

/** The page's header, shared with the route's loading fallback so the title
 *  is on the frame's edge before the market is read. `null` until it is. */
export function MarketplaceHeader({ forSale }: { forSale: number | null }) {
  return (
    <PageHeader
      title="Explore marketplace"
      descriptionClassName="text-md text-text-secondary"
      description={
        <span aria-live="polite">
          {forSale === null ? "—" : forSale === 0 ? "Nothing for sale" : `${forSale} for sale`}
        </span>
      }
    />
  );
}

/** Six skeleton cards on the grid's own edges. */
export function ListingsSkeleton({ className }: { className?: string }) {
  return (
    <ul role="list" aria-hidden className={cn(GRID, className)}>
      {Array.from({ length: 6 }).map((_, i) => (
        <li key={i}>
          <ListingCardSkeleton />
        </li>
      ))}
    </ul>
  );
}

// ───────────────────────── tabs ─────────────────────────

// My projects' ARIA tablist (LST-8): one Tab stop, ← → Home End move and select, every tab names its
// count, and all of them control the one panel.
function MarketTabs({
  tab,
  counts,
  onChange,
}: {
  tab: Tab;
  counts: Record<Tab, number> | null;
  onChange: (tab: Tab) => void;
}) {
  const refs = React.useRef(new Map<Tab, HTMLButtonElement>());
  const ids = TABS.map((t) => t.id);
  const onKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, from: Tab) => {
    const i = ids.indexOf(from);
    const to =
      e.key === "ArrowRight"
        ? ids[(i + 1) % ids.length]
        : e.key === "ArrowLeft"
          ? ids[(i - 1 + ids.length) % ids.length]
          : e.key === "Home"
            ? ids[0]
            : e.key === "End"
              ? ids[ids.length - 1]
              : null;
    if (!to) return;
    e.preventDefault();
    onChange(to);
    refs.current.get(to)?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label="Explore marketplace"
      className="flex flex-wrap items-center gap-4 border-b border-solid border-border pb-8"
    >
      {TABS.map((t) => {
        const active = t.id === tab;
        const n = counts ? counts[t.id] : null;
        return (
          <button
            key={t.id}
            ref={(el) => {
              if (el) refs.current.set(t.id, el);
              else refs.current.delete(t.id);
            }}
            id={tabId(t.id)}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={PANEL_ID}
            aria-label={`${t.label}, ${n === null ? "not counted yet" : n === 1 ? "1 listing" : `${n} listings`}`}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(t.id)}
            onKeyDown={(e) => onKeyDown(e, t.id)}
            className={cn(
              "inline-flex h-[36px] items-center gap-4 rounded-full border border-solid px-7 text-md font-semibold outline-none transition-colors duration-normal ease-decelerate focus-visible:ring-2 focus-visible:ring-border-focus focus-visible:ring-offset-2 focus-visible:ring-offset-bg-page motion-reduce:transition-none [@container(max-width:559px)]:h-[44px]",
              active
                ? "border-transparent bg-bg-brand-subtle text-text-brand"
                : "border-border bg-bg-surface text-text-secondary hover:border-border-strong hover:text-text-primary",
            )}
          >
            {t.label}
            <span
              aria-hidden
              className={cn(
                "inline-flex h-[20px] min-w-[20px] items-center justify-center rounded-full px-3 text-sm font-semibold tabular-nums",
                active ? "bg-bg-brand text-text-on-brand" : "bg-bg-subtle text-text-secondary",
              )}
            >
              {n ?? "—"}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ───────────────────────── empty tabs (P2-MARKETPLACE-7) ─────────────────────────

function EmptyTab({ tab, buyerName, onForSale }: { tab: Tab; buyerName: string; onForSale: () => void }) {
  if (tab === "sold") {
    return (
      <StateCard
        tone="empty"
        icon={<Icon icon={Tag01Icon} size={32} />}
        title="Nothing sold yet"
        body="A sale shows here once a demo creator buys a listing."
        className="mt-12"
      />
    );
  }
  if (tab === "purchased") {
    return (
      <StateCard
        tone="empty"
        icon={<Icon icon={ShoppingBag01Icon} size={32} />}
        title={`${buyerName} hasn't bought anything yet`}
        body={`Buy a listing under For sale while shopping as ${buyerName}.`}
        action={
          <Button type="button" hierarchy="secondary" size="md" onClick={onForSale}>
            See what&apos;s for sale
          </Button>
        }
        className="mt-12"
      />
    );
  }
  return (
    <StateCard
      tone="empty"
      icon={<Icon icon={Store01Icon} size={32} />}
      title="Nothing for sale yet"
      body="A project shows here once it's added to the marketplace. Open a minted project and choose Add to marketplace."
      action={
        <Link href="/projects" className={QUIET_LINK}>
          Go to My projects
        </Link>
      }
      className="mt-12"
    />
  );
}

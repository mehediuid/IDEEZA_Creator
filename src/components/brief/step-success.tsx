"use client";

// Success — the mint flow's last step (Build and Earn P1-2), as the Brief's
// Step 4 was.
//
// Reached once the commit's wallet request confirmed and its writes landed.
// A Sell is listed on Explore marketplace (P2-LISTING-22), and a Sell or a
// Give only commits once every product's video is ready (C5), so they arrive
// here finished. Only a Save can mint while a video still renders: it shows
// "Mint complete" and the renders' progress, then turns "Saved" as they land.
//
// Under the subline: the ownership proof (P2-MINT-6's MintProofCard); for a
// Sell, the listing's terms as the listing record holds them now, and "View
// on marketplace"; the posters, each opening its video: the project video's
// first, named after the project (owner, 2026-10-21), then the ready
// products'; then Go to My Projects and Showcase (P2-VIDEO-16).

import * as React from "react";
import Link from "next/link";
import { EyeIcon, PlayIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { ProgressBar, TestnetDemoBadge } from "@/components/ideeza";
import { dialogBlockerOf } from "@/components/projects/details/readiness-dialog";
import { ShareDialog } from "@/components/projects/share-dialog";
import { useMinuteClock, useProjectPageData } from "@/components/projects/details/use-project-page-data";
import { useVideoJobs } from "@/components/video-jobs/video-jobs-provider";
import { HeldBlock } from "@/components/video-jobs/held-block";
import { hold, heldId, heldOf, useHeld } from "@/lib/market/held";
import { VideoPlayerDialog, useClipUrl } from "@/components/video-jobs/video-player";
import { MintProofCard } from "@/components/wallet/mint-proof-card";
import {
  LISTING_HOME_NOTE,
  VIEW_ON_MARKETPLACE,
  liveSubline,
  pendingCardLine,
  pendingSubline,
  showcaseGateLine,
} from "@/lib/brief/success-copy";
import type { MintState } from "@/lib/brief/mint-flow";
import type { Intent } from "@/lib/brief/types";
import { can } from "@/lib/manual/permissions";
import type { ProjectProduct } from "@/lib/manual/project-read";
import { displayProductName } from "@/lib/manual/products-tab-view";
import { useManualProjects } from "@/lib/manual/projects";
import type { SharePost } from "@/lib/manual/share-post";
import { SUCCESS_SHOWCASE, shareAnnouncement } from "@/lib/manual/showcase-copy";
import { videosBlockerOf } from "@/lib/manual/readiness";
import { listingViewOf } from "@/lib/market/listing";
import { termsLineOf } from "@/lib/market/listing-flow";
import { useMarket } from "@/lib/market/market-store";
import type { ListingMetadata } from "@/lib/market/types";
import { productVideoStatus } from "@/lib/video/product-video";
import { useProjectVideos } from "@/lib/video/store";
import { needsProjectVideo } from "@/lib/video/project-video";
import { PROJECT_VIDEO_KEY, type VideoTake } from "@/lib/video/types";
import { PROJECT_VIDEO_TITLE } from "@/lib/video/video-copy";
import { MintStep, TAP } from "./brief-card";

const HEADING_LIVE_BY_INTENT: Record<Intent, string> = {
  sell: "Listed on the marketplace",
  give: "Given to the community",
  save: "Saved",
};

const NO_METADATA: ListingMetadata = { name: "", description: "", products: [], cover: null, at: 0 };

export function StepSuccess({
  state,
  onBrowse,
  projectName,
  projectId,
  products,
  sharing = false,
}: {
  /** Opened to share a Draft on Innovations (`earnShareMintHref`): the heading says where it went. */
  sharing?: boolean;
  state: Pick<MintState, "intent">;
  onBrowse: (href: string) => void;
  projectName: string;
  /** The project this brief minted — what Showcase flags (COM-56). */
  projectId: string | null;
  /** Its current products, one video each. */
  products: ProjectProduct[];
}) {
  const { jobs, now } = useVideoJobs();
  const { record: videos } = useProjectVideos(projectId);
  const { projects } = useManualProjects();
  const { data: market } = useMarket();
  const minute = useMinuteClock();
  const intent = (state.intent || "sell") as Intent;
  const project = projectId ? (projects.find((p) => p.id === projectId) ?? null) : null;
  const [watching, setWatching] = React.useState<{ take: VideoTake; name: string } | null>(null);

  const rows = products.map((p) => ({
    product: p,
    status: productVideoStatus(videos?.products[p.id], jobs, now),
  }));
  const rendering = rows.filter((r) => r.status.state === "rendering").length;
  const ready = rows.flatMap((r) =>
    r.status.state === "ready" ? [{ product: r.product, take: r.status.take }] : [],
  );
  const own = productVideoStatus(videos?.products[PROJECT_VIDEO_KEY], jobs, now);
  // With one product its poster already is the project's (owner, 2026-11-17).
  const projectTake = needsProjectVideo(products) && own.state === "ready" ? own.take : null;
  const projectLabel = projectName.trim() || PROJECT_VIDEO_TITLE;
  // Live once nothing renders any more (only a Save can arrive with a render running).
  const isLive = rendering === 0;
  // A Sell signed while its videos still render or wait for review (owner, 2026-11-18): minted, and
  // the listing waits off the marketplace — never "Listed" until it is.
  const { store: heldStore } = useHeld();
  const waitingSale = intent === "sell" && projectId ? heldOf(heldStore, projectId).some((i) => i.kind === "main") : false;
  // Shared from a Draft: on Innovations now, or the post waits for its videos (brief-app holds it).
  const waitingShare = sharing && projectId ? heldOf(heldStore, projectId).some((i) => i.kind === "share") : false;
  const sharedNow = sharing && typeof project?.showcasedAt === "number";
  const heading = waitingSale
    ? "Minted · listing waits for videos"
    : waitingShare
      ? "Minted · your post waits for videos"
      : sharedNow
        ? "Shared on Innovations"
        : isLive || intent === "give"
          ? HEADING_LIVE_BY_INTENT[intent]
          : "Mint complete";
  const subline = waitingSale
    ? "It goes on Explore marketplace by itself when every video is ready — we'll tell you."
    : waitingShare
      ? "It goes on Innovations by itself when every video is ready — we'll tell you."
      : sharedNow
        ? "Anyone can see it on Innovations. It isn't for sale until you sell it."
        : isLive
      ? liveSubline(intent, ready.length > 0 || projectTake !== null)
      : pendingSubline(intent);

  // The listing as its record holds it now, so an edit from the rail shows here too.
  const listing =
    intent === "sell" && projectId
      ? listingViewOf(projectId, { ...market, now: minute, current: NO_METADATA })
      : null;
  const listed = listing && listing.kind !== "none" ? listing.listing : null;
  const onMarket = listing?.kind === "live" || listing?.kind === "paused";

  // The tick sits over the title, on the frame's left edge like it.
  const tick = (
    <div
      className={[
        "mb-12 flex h-[64px] w-[64px] items-center justify-center rounded-full shadow-2",
        isLive ? "bg-bg-success-subtle" : "bg-bg-brand-subtle",
      ].join(" ")}
    >
      <svg
        width="32"
        height="32"
        viewBox="0 0 24 24"
        fill="none"
        stroke={isLive ? "var(--color-text-success)" : "var(--color-text-brand)"}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d="M5 13l4 4 10-10" />
      </svg>
    </div>
  );

  return (
    <MintStep
      lead={tick}
      title={heading}
      description={subline}
      descriptionClassName="max-w-[460px] text-md text-text-secondary"
    >
      <div className="flex w-full flex-col gap-12">
        {project?.mint ? (
          <MintProofCard record={project.mint} owner intent={intent} className="w-full text-left" />
        ) : null}

        {listed ? (
          <section
            aria-label="Listing"
            className="flex w-full flex-col gap-3 rounded-lg border border-solid border-border bg-bg-surface p-8 text-left"
          >
            <div className="flex flex-wrap items-center gap-4">
              <h2 className="m-0 text-md font-semibold text-text-primary">Listing</h2>
              <TestnetDemoBadge />
            </div>
            <p className="m-0 text-md font-medium tabular-nums text-text-primary">{termsLineOf(listed)}</p>
            <p className="m-0 text-md text-text-secondary">{LISTING_HOME_NOTE}</p>
            {/* Only while there is a listing to see: a removed or ended one opens nothing there. */}
            {onMarket && (
              <Link
                href={`/marketplace/${projectId}`}
                className={`mt-2 inline-flex min-h-[32px] items-center self-start rounded-md text-md font-semibold text-text-brand underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-border-focus ${TAP}`}
              >
                {VIEW_ON_MARKETPLACE}
              </Link>
            )}
          </section>
        ) : null}

        {projectId && <SuccessHeld projectId={projectId} />}

        {!isLive && <PendingCard rows={rows} rendering={rendering} />}

        {(projectTake || ready.length > 0) && (
          <section aria-label="Videos" className="flex w-full flex-col gap-5 text-left">
            <div className="text-md font-medium text-text-tertiary">{projectName || "Videos"}</div>
            <ul role="list" className="m-0 grid list-none grid-cols-2 gap-4 p-0 md:grid-cols-3">
              {projectTake && (
                <li key={PROJECT_VIDEO_KEY}>
                  <PosterTile
                    take={projectTake}
                    name={projectLabel}
                    onOpen={() => setWatching({ take: projectTake, name: projectLabel })}
                  />
                </li>
              )}
              {ready.map(({ product, take }) => (
                <li key={product.id}>
                  <PosterTile
                    take={take}
                    name={displayProductName(product.name)}
                    onOpen={() => setWatching({ take, name: displayProductName(product.name) })}
                  />
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="flex w-full flex-col items-stretch gap-5 text-center">
          <button
            type="button"
            onClick={() => onBrowse("/projects")}
            className="inline-flex items-center justify-center gap-4 rounded-3xl border-none bg-bg-brand px-12 py-7 text-md font-bold text-text-on-brand outline-none focus-visible:ring-2 focus-visible:ring-border-focus focus-visible:ring-offset-2"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            </svg>
            Go to My Projects
          </button>

          {projectId && <SuccessShowcase projectId={projectId} />}

          <div className="flex items-center justify-center">
            <Link
              href="/"
              className={`inline-flex items-center rounded-full bg-bg-brand-subtle px-6 py-3 text-md font-bold text-text-brand no-underline outline-none focus-visible:ring-2 focus-visible:ring-border-focus ${TAP}`}
            >
              Back to home
            </Link>
          </div>
        </div>

        {projectId && (
          <VideoPlayerDialog
            open={watching !== null}
            take={watching?.take ?? null}
            productName={watching?.name ?? ""}
            projectId={projectId}
            onClose={() => setWatching(null)}
          />
        )}
      </div>
    </MintStep>
  );
}

/** A ready product's poster; pressing it opens the video (P2-VIDEO-16). */
function PosterTile({ take, name, onOpen }: { take: VideoTake; name: string; onOpen: () => void }) {
  const clip = useClipUrl(take.id);
  const [broken, setBroken] = React.useState(false);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Play ${name} video`}
      className="group relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-md border-0 bg-bg-surface-raised p-0 outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
    >
      {clip.state === "ready" && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={clip.posterUrl} alt="" className="absolute inset-0 h-full w-full object-cover" onError={() => setBroken(true)} />
      ) : null}
      <span className="relative inline-flex h-[32px] w-[32px] items-center justify-center rounded-full bg-bg-surface text-text-brand shadow-2">
        <Icon icon={PlayIcon} size={14} />
      </span>
      <span className="absolute inset-x-0 bottom-0 truncate bg-[color-mix(in_srgb,var(--color-bg-overlay)_calc(var(--opacity-overlay)*100%),transparent)] px-3 py-1 text-left text-sm font-semibold text-text-on-brand">
        {name}
      </span>
    </button>
  );
}

/**
 * Showcase, offered the moment the outcome is chosen (COM-56): after any of
 * the three intents. It flags the project (COR-105) — the Showcase badge and
 * the Showcase tab of My projects follow it — and posts nothing, because the
 * Innovations feed isn't open. A mint with Share to Innovations ticked
 * arrives already showcased (the Brief's commit writes the same flag), so the
 * step opens on the status row and nothing takes focus until a press.
 *
 * P2-VIDEO-16 and the owner, 2026-10-12: a press always opens the share
 * dialog over this step (share-dialog.tsx) — the products' videos, made there
 * when one is missing, then the post's story and status — and its Share
 * shares with that post. The videos can be made
 * without leaving it; its CTA then showcases.
 */
function SuccessShowcase({ projectId }: { projectId: string }) {
  const data = useProjectPageData(projectId, "project");
  const { setShowcase } = useManualProjects();
  const [said, setSaid] = React.useState("");
  const [gateOpen, setGateOpen] = React.useState(false);
  const lineId = React.useId();
  const doneId = React.useId();
  const showRef = React.useRef<HTMLButtonElement>(null);
  const undoRef = React.useRef<HTMLButtonElement>(null);
  const project = data.state === "ready" ? data.project : null;
  const on = typeof project?.showcasedAt === "number";
  const { store: held } = useHeld();
  const waitingShare = project ? heldOf(held, project.id).some((i) => i.kind === "share") : false;
  // The control that replaces the one just pressed takes focus once it has rendered.
  const focusNext = React.useRef<"show" | "undo" | null>(null);
  React.useEffect(() => {
    const target =
      focusNext.current === "undo" ? undoRef.current : focusNext.current === "show" ? showRef.current : null;
    focusNext.current = null;
    target?.focus();
  }, [on]);

  if (data.state !== "ready" || !project) return null;
  const { view, brief } = data;
  const status = view.summary.status;
  if (!can({ kind: "local-owner" }, "project.showcase", { status })) return null;
  const readiness = view.videos.readiness.showcase;
  const blocked = dialogBlockerOf(readiness) !== null;
  // Every product's video ready but not the project video: say what is left, not "3 of 3".
  const productsFail = readiness.rules.some((r) => r.id === "videos" && !r.ok);
  const gateLine = productsFail
    ? showcaseGateLine(readiness.counts.ready, readiness.counts.total)
    : (videosBlockerOf(readiness) ?? showcaseGateLine(readiness.counts.ready, readiness.counts.total));

  const flip = (next: boolean, post?: SharePost) => {
    focusNext.current = next ? "undo" : "show";
    // A video still being made (owner, 2026-11-18): the post waits off Innovations, then goes live.
    if (next && post && videosBlockerOf(readiness)) {
      hold({ id: heldId(), projectId: project.id, kind: "share", at: Date.now(), story: post.story });
      setSaid(HELD_SHARE_ANNOUNCEMENT);
      return;
    }
    setShowcase(project.id, next, undefined, post);
    setSaid(shareAnnouncement(next, project.name));
  };
  // Already waiting for its videos: SuccessHeld shows it.
  if (waitingShare) return null;

  return (
    <div className="flex w-full flex-col items-stretch gap-3">
      {on ? (
        <div className="flex min-h-[44px] items-center gap-4 rounded-3xl border border-solid border-border-subtle bg-bg-surface py-2 pl-10 pr-2 text-left">
          <span aria-hidden className="inline-flex shrink-0 text-[color:var(--color-icon-info)]">
            <Icon icon={EyeIcon} size={18} />
          </span>
          <p id={doneId} className="m-0 min-w-0 flex-1 text-md text-text-primary">
            {SUCCESS_SHOWCASE.done}
          </p>
          <button
            ref={undoRef}
            type="button"
            onClick={() => flip(false)}
            aria-describedby={doneId}
            className="inline-flex min-h-[44px] shrink-0 items-center rounded-3xl px-8 text-md font-semibold text-text-primary outline-none transition-colors duration-normal ease-decelerate hover:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-border-focus"
          >
            {SUCCESS_SHOWCASE.undo}
          </button>
        </div>
      ) : (
        <>
          <button
            ref={showRef}
            type="button"
            // Always the share dialog: the videos, then the post's story and status (owner, 2026-10-12).
            onClick={() => setGateOpen(true)}
            aria-describedby={lineId}
            className="inline-flex min-h-[44px] items-center justify-center gap-4 rounded-3xl border border-solid border-border bg-bg-surface px-12 py-6 text-md font-semibold text-text-primary outline-none transition-colors duration-normal ease-decelerate hover:bg-bg-surface-raised focus-visible:ring-2 focus-visible:ring-border-focus"
          >
            <Icon icon={EyeIcon} size={16} />
            {SUCCESS_SHOWCASE.action}
          </button>
          <p id={lineId} className="m-0 text-md text-text-secondary">
            {blocked ? gateLine : SUCCESS_SHOWCASE.line}
          </p>
        </>
      )}
      <p role="status" className="sr-only">
        {said}
      </p>
      {gateOpen && (
        <ShareDialog
          project={project}
          view={view}
          brief={brief}
          onShared={(post) => {
            setGateOpen(false);
            flip(true, post);
          }}
          onClose={() => {
            setGateOpen(false);
            requestAnimationFrame(() => showRef.current?.focus());
          }}
        />
      )}
    </div>
  );
}

/** What this mint signed that waits for its videos (owner, 2026-11-18): the listing, the post. */
function SuccessHeld({ projectId }: { projectId: string }) {
  const data = useProjectPageData(projectId, "project");
  const { store } = useHeld();
  const items = heldOf(store, projectId);
  if (data.state !== "ready" || items.length === 0) return null;
  return (
    <section aria-label="Waiting for videos" className="flex w-full flex-col gap-5 text-left">
      {items.map((item) => (
        <HeldBlock key={item.id} item={item} projectId={projectId} products={data.view.products} />
      ))}
    </section>
  );
}

const HELD_SHARE_ANNOUNCEMENT = "Your post goes on Innovations when every video is ready.";

/** A Save's videos still rendering: each one's progress, and that they need no one to wait. */
function PendingCard({
  rows,
  rendering,
}: {
  rows: { product: ProjectProduct; status: ReturnType<typeof productVideoStatus> }[];
  rendering: number;
}) {
  return (
    <div className="flex w-full flex-col gap-5 rounded-lg border border-solid border-border-brand bg-bg-brand-subtle p-8 text-left">
      <div className="text-md font-bold text-text-brand">{pendingCardLine(rendering)}</div>
      <ul role="list" className="m-0 flex list-none flex-col gap-4 p-0">
        {rows.map(({ product, status }) =>
          status.state === "rendering" ? (
            <li key={product.id} className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-4 text-md font-semibold text-text-brand">
                <span className="truncate">{displayProductName(product.name)}</span>
                <span className="tabular-nums">{status.eta} left</span>
              </div>
              <ProgressBar value={status.progress} label={`${displayProductName(product.name)} video`} />
            </li>
          ) : null,
        )}
      </ul>
    </div>
  );
}

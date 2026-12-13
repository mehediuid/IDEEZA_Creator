"use client";

// One product of an Innovations post (plan §6, decision D2; mockup
// Product.dc.html): what it is and what it is made of. Media, the 3D model,
// the parts list and the specs are open to everyone; the PCB, the firmware
// and the wiring come with a copy, so their tabs say what a copy includes and
// where to get one, and never show the files.
//
// - A post of this browser's own project is the project's own product page in
//   its "post" context (product-page.tsx, plan §6): the real media, 3D model,
//   parts and specs, read as a visitor, with this view's locked pieces and
//   links. A sample post has no project behind it, so this page draws it: its
//   3D tab shows its render and says so, and its parts are the post's list.
// - A product has its own thread (gap 6, 2026-12-13): its Comments close the
//   main column, and the header's link and the rail's Questions go there. The
//   post's thread stays the project's. Its views and appreciations (gap 15)
//   sit under the header; a visitor's visit counts once a day.

import * as React from "react";
import Link from "next/link";
import { ArrowRight01Icon, CpuIcon, SquareLock02Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { MediaLightbox } from "@/components/projects/details/media-tab";
import { LiveRegion, usePageArrival } from "@/components/projects/details/arrival";
import { TabStrip, type TabDef } from "@/components/projects/details/tab-strip";
import { DeliverablesAccess, ProductPiecePanel } from "@/components/projects/product/product-deliverables";
import { productsOf, useCreateHistory, type BuildJob, type BuildProduct } from "@/lib/create/history";
import { useCommentCount, type CommentSeed } from "@/lib/innovations/comments-store";
import { postHref, postProductHref } from "@/lib/innovations/slug";
import { productThreadId } from "@/lib/innovations/threads";
import { SampleProductComments } from "./comments/item-comments";
import { ItemCountsLine, sampleProductItem } from "./item-counts";
import { ME_ID, PIECE_LABEL, type InnovationPost, type PostPiece, type PostProduct } from "@/lib/innovations/types";
import { cn } from "@/lib/utils";
import { CARD, ImageGone, partsLabel, PostBreadcrumb, PostImg } from "./post-bits";
import { lightboxTile, PostVideoStage } from "./post-media";
import { POST_COLUMNS, POST_CONTENT, POST_PAGE, PostMissing, PostProductSkeleton } from "./post-states";
import { ProductPage } from "@/components/projects/product/product-page";
import { isLockedPiece, LockedPiecePanel, PostProductLinks, type LockedId } from "./post-product-bits";
import { ActivityNow } from "@/components/projects/details/activity/now-block";
import { useMinuteClock } from "@/components/projects/details/use-project-page-data";
import { sampleJourneyOf } from "@/lib/innovations/sample-activity";
import { usePost, type MinePostFacts } from "./use-post";
import { usePurchased } from "@/components/projects/purchased/use-purchased";
import { heldFilesHrefOf } from "@/lib/market/purchases";

type TabId = "media" | "3d" | "parts" | "pcb" | "code" | "wiring";
const isLocked = (t: TabId): t is LockedId => isLockedPiece(t);

export function PostProductPage({ slug, productId }: { slug: string; productId: string }) {
  const data = usePost(slug);
  if (data.state === "loading") return <PostProductSkeleton />;
  if (data.state === "missing") return <PostMissing />;
  const product = data.post.products.find((p) => p.id === productId);
  // The project's own product page, read as a visitor (plan §6).
  if (data.post.source === "mine" && data.post.projectId) {
    return <ProductPage id={data.post.projectId} productId={productId} context="post" />;
  }
  if (!product) {
    return (
      <PostMissing
        title="We couldn't find this product"
        body="The link may be wrong, or the product is no longer in this post."
        back={{ label: "Back to the post", href: postHref(data.post.slug) }}
      />
    );
  }
  return <ProductBody key={`${data.post.id}:${product.id}`} post={data.post} product={product} seed={data.seed} mine={data.mine} />;
}

/** The build behind a "mine" product, when this browser still has it. */
function useBuildOf(product: PostProduct): { job: BuildJob; bp: BuildProduct } | null {
  const { builds } = useCreateHistory();
  return React.useMemo(() => {
    if (!product.build) return null;
    const job = builds.find((b) => b.id === product.build?.buildId);
    const bp = job ? productsOf(job).find((p) => p.id === product.build?.productId) : null;
    return job && bp ? { job, bp } : null;
  }, [builds, product.build]);
}

/** A product's thread starts empty (gap 6): a sample's seeded conversation is its post's. */
const NO_SEED: CommentSeed = () => [];

function ProductBody({ post, product, mine }: { post: InnovationPost; product: PostProduct; seed: CommentSeed; mine: MinePostFacts | null }) {
  const index = post.products.indexOf(product);
  const comments = useCommentCount(productThreadId(post.id, product.id), NO_SEED);
  const { titleRef, live } = usePageArrival(`${post.id}:${product.id}`, product.name, `${product.name} · ${post.title} · Innovations · IDEEZA`);

  const threadHref = "#comments";
  const owner = post.creator.id === ME_ID;
  const meta = [`Product ${index + 1} of ${post.products.length}`, product.parts.length > 0 ? partsLabel(product.parts.length) : null].filter(Boolean).join(" · ");

  return (
    <div className={POST_PAGE}>
      <div className={POST_CONTENT}>
        <PostBreadcrumb trail={[{ label: post.title, href: postHref(post.slug) }, { label: product.name }]} />

        <PostProductLinks post={post} productId={product.id} comments={comments} />

        <header className="flex items-start gap-8 max-md:gap-6">
          <span className="relative flex size-[80px] shrink-0 items-center justify-center overflow-hidden rounded-xl border border-solid border-border bg-bg-surface-raised text-text-tertiary max-md:size-[64px]">
            {product.image ? (
              <PostImg src={product.image} className="absolute inset-0 h-full w-full object-cover" fallback={<ImageGone />} />
            ) : (
              <Icon icon={CpuIcon} size={24} />
            )}
          </span>
          <div className="flex min-w-0 flex-col gap-3">
            <h1 ref={titleRef} tabIndex={-1} className="text-4xl font-semibold leading-4xl tracking-near text-text-primary outline-none max-md:text-2xl max-md:leading-2xl max-md:tracking-normal">
              {product.name}
            </h1>
            <p className="text-md leading-md text-text-secondary">{meta}</p>
            {product.summary && <p className="max-w-[62ch] text-md leading-relaxed text-text-primary">{product.summary}</p>}
            <ItemCountsLine item={sampleProductItem(post, product.id)} countView={!owner} />
            <SampleProductActivity post={post} productId={product.id} name={product.name} />
          </div>
        </header>

        <div className={POST_COLUMNS}>
          <div className="flex min-w-0 flex-col gap-8">
            <PostProductTabs post={post} product={product} mine={mine} />
            <SampleProductComments post={post} productId={product.id} linkPath={postProductHref(post.slug, product.id)} />
          </div>

          <aside aria-label="Product facts" className="flex min-w-0 flex-col gap-8">
            {product.specs.length > 0 && (
              <section aria-label="Specs" className={cn(CARD, "flex flex-col gap-6")}>
                <h2 className="text-lg font-bold leading-lg text-text-primary">Specs</h2>
                <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-8 gap-y-4 text-md leading-md">
                  {product.specs.map((s) => (
                    <React.Fragment key={s.label}>
                      <dt className="text-text-secondary">{s.label}</dt>
                      <dd className="text-right font-semibold text-text-primary">{s.value}</dd>
                    </React.Fragment>
                  ))}
                </dl>
              </section>
            )}
            <section aria-label="Open to everyone" className={cn(CARD, "flex flex-col gap-6")}>
              <h2 className="text-lg font-bold leading-lg text-text-primary">Open to everyone</h2>
              <ul role="list" className="flex flex-col gap-4 text-md leading-md">
                <li className="flex items-start gap-4 text-text-primary">
                  <span aria-hidden className="mt-1 text-text-success">
                    <Icon icon={Tick02Icon} size={16} strokeWidth={2} />
                  </span>
                  Media, 3D model, parts list and specs
                </li>
                <li className="flex items-start gap-4 text-text-secondary">
                  <span aria-hidden className="mt-1">
                    <Icon icon={SquareLock02Icon} size={16} />
                  </span>
                  PCB, firmware and wiring come with a copy
                </li>
              </ul>
            </section>
            <Link
              href={threadHref}
              className={cn(CARD, "group flex items-center gap-6 outline-none transition-colors duration-normal ease-decelerate hover:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-border-focus motion-reduce:transition-none")}
            >
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-md font-semibold leading-md text-text-primary">Questions about {product.name}?</span>
                <span className="text-sm leading-sm text-text-secondary">
                  Ask in the comments below.
                  {comments ? ` ${comments} ${comments === 1 ? "comment" : "comments"} so far.` : ""}
                </span>
              </span>
              <span aria-hidden className="shrink-0 text-text-tertiary transition-transform duration-fast group-hover:translate-x-1 motion-reduce:transition-none">
                <Icon icon={ArrowRight01Icon} size={18} />
              </span>
            </Link>
          </aside>
        </div>
      </div>
      <LiveRegion text={live} />
    </div>
  );
}

// ─────────────────────────── tabs and panels ───────────────────────────

/** What the product includes, a tab each: Media, the 3D model and the parts open to everyone, then
 *  the PCB, firmware and wiring that come with a copy (D2). Explore marketplace's page for a
 *  sample's product shows the same tabs (marketplace/sample-product-page.tsx). */
export function PostProductTabs({ post, product, mine }: { post: InnovationPost; product: PostProduct; mine: MinePostFacts | null }) {
  const build = useBuildOf(product);
  const open: TabDef<TabId>[] = [];
  // Media leads and opens on the product's video (owner, 2026-10-13).
  if (product.video || product.image) open.push({ id: "media", label: "Media" });
  for (const k of ["3d", "parts"] as const) if (product.pieces.includes(k)) open.push({ id: k, label: PIECE_LABEL[k] });
  // A holder of a Physical NFT (or the whole project) has these pieces: no lock on their tabs (plan D6).
  const { ready, purchases } = usePurchased();
  const projectId = post.source === "sample" ? post.id.replace(/^sample:/, "") : post.projectId;
  const held = ready && projectId !== null && post.creator.id !== ME_ID && heldFilesHrefOf(purchases, projectId) !== null;
  const locked: TabDef<TabId>[] = (["pcb", "code", "wiring"] as const)
    .filter((k) => product.pieces.includes(k as PostPiece))
    .map((k) => ({ id: k, label: PIECE_LABEL[k], icon: held ? undefined : <Icon icon={SquareLock02Icon} size={14} /> }));
  const first = open[0]?.id ?? locked[0]?.id ?? null;
  const [tab, setTab] = React.useState<TabId | null>(first);
  if (!tab) return <p className="text-md leading-md text-text-secondary">This product has nothing to show yet.</p>;
  return (
    <>
      <TabStrip label="What this product includes" groups={[open, locked]} active={tab} onSelect={setTab} />
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="min-w-0 [container-type:inline-size]">
        {tab === "media" && <MediaPanel post={post} product={product} mine={mine} />}
        {tab === "3d" && <ModelPanel post={post} product={product} build={build} />}
        {tab === "parts" && <PartsPanel post={post} product={product} build={build} />}
        {isLocked(tab) && <LockedPiecePanel post={post} kind={tab} />}
      </div>
    </>
  );
}

/** The product's video first, at full width; then its image. */
function MediaPanel({ post, product, mine }: { post: InnovationPost; product: PostProduct; mine: MinePostFacts | null }) {
  const [zoom, setZoom] = React.useState(false);
  return (
    <div className="grid grid-cols-1 gap-8 [@container(min-width:640px)]:grid-cols-2">
      {product.video && (
        <div className="[@container(min-width:640px)]:col-span-2">
          <PostVideoStage post={post} mine={mine} video={product.video} />
        </div>
      )}
      {product.image && (
        <button
          type="button"
          onClick={() => setZoom(true)}
          aria-label={`${product.name}, its image. Open it larger`}
          className="relative block aspect-[4/3] w-full cursor-zoom-in overflow-hidden rounded-xl border border-solid border-border bg-bg-surface-raised p-0 outline-none focus-visible:ring-2 focus-visible:ring-border-focus focus-visible:ring-offset-2 focus-visible:ring-offset-bg-page"
        >
          <PostImg src={product.image} className="absolute inset-0 h-full w-full object-cover" fallback={<ImageGone label="Image didn't load" />} />
        </button>
      )}
      {zoom && product.image && (
        <MediaLightbox tiles={[lightboxTile(product.image, `${post.title}, ${product.name}`)]} index={0} onIndexChange={() => {}} onClose={() => setZoom(false)} />
      )}
    </div>
  );
}

/** The product's render with a note, where there is no 3D file to show. */
function RenderInstead({ product, note }: { product: PostProduct; note: string }) {
  return (
    <div className="flex flex-col gap-6">
      <div className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden rounded-xl border border-solid border-border bg-bg-surface-raised text-text-tertiary">
        {product.image ? (
          <PostImg
            src={product.image}
            alt={`${product.name}, its render`}
            className="absolute inset-0 h-full w-full object-contain"
            fallback={<ImageGone label="Image didn't load" />}
          />
        ) : (
          <Icon icon={CpuIcon} size={32} />
        )}
      </div>
      <p className="max-w-[62ch] text-md leading-md text-text-secondary">{note}</p>
    </div>
  );
}

function ModelPanel({ post, product, build }: { post: InnovationPost; product: PostProduct; build: { job: BuildJob; bp: BuildProduct } | null }) {
  if (build) {
    return (
      <DeliverablesAccess.Provider value={false}>
        <ProductPiecePanel job={build.job} product={build.bp} kind="3d" chatHref={null} />
      </DeliverablesAccess.Provider>
    );
  }
  const note =
    post.source === "sample"
      ? "This sample post has no 3D file; this is its render."
      : "This product's build isn't in this browser, so there is no 3D model to show; this is its concept image.";
  return <RenderInstead product={product} note={note} />;
}

function PartsPanel({ post, product, build }: { post: InnovationPost; product: PostProduct; build: { job: BuildJob; bp: BuildProduct } | null }) {
  if (build) {
    return (
      <DeliverablesAccess.Provider value={false}>
        <ProductPiecePanel job={build.job} product={build.bp} kind="parts" chatHref={null} />
      </DeliverablesAccess.Provider>
    );
  }
  if (product.parts.length === 0) {
    return <p className="text-md leading-md text-text-secondary">{post.source === "sample" ? "This sample post lists no parts." : "This product's parts list isn't in this browser."}</p>;
  }
  return (
    <div className="flex flex-col gap-6">
      <div role="region" aria-label="Parts list, scrollable" tabIndex={0} className="overflow-x-auto rounded-xl border border-solid border-border bg-bg-surface outline-none focus-visible:ring-2 focus-visible:ring-border-focus">
        <table className="w-full min-w-[480px] border-collapse text-left text-md leading-md">
          <thead className="bg-bg-subtle text-sm font-semibold leading-sm text-text-secondary">
            <tr>
              <th scope="col" className="w-[48px] px-8 py-5 font-semibold">
                #
              </th>
              <th scope="col" className="px-4 py-5 font-semibold">
                Part
              </th>
              <th scope="col" className="w-[64px] px-4 py-5 text-right font-semibold">
                Qty
              </th>
              <th scope="col" className="px-8 py-5 font-semibold">
                Used for
              </th>
            </tr>
          </thead>
          <tbody>
            {product.parts.map((p, i) => (
              <tr key={`${p.name}:${i}`} className="border-t border-solid border-border">
                <td className="px-8 py-5 tabular-nums text-text-secondary">{i + 1}</td>
                <td className="px-4 py-5 font-semibold text-text-primary">{p.name}</td>
                <td className="px-4 py-5 text-right tabular-nums text-text-primary">{p.qty}</td>
                <td className="px-8 py-5 text-text-secondary">{p.use}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="max-w-[62ch] text-md leading-md text-text-secondary">The parts list is open to everyone, so anyone can see what goes into it.</p>
    </div>
  );
}

/** The product's own Activity, as on a product page read by a visitor (a sample post's journey). */
export function SampleProductActivity({ post, productId, name }: { post: InnovationPost; productId: string; name: string }) {
  // As on the post page: the journey's own clock until hydrated, so the server and the browser agree.
  const now = useMinuteClock();
  const journey = React.useMemo(() => sampleJourneyOf(post, now > 0 ? now : undefined), [post, now]);
  return (
    <ActivityNow
      projectId={post.id}
      target={{ kind: "product", productId }}
      defaultAt={post.createdAt}
      heading={`${name} activity`}
      journey={journey}
    />
  );
}

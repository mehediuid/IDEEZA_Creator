"use client";

// The product view (#8, #15, #18, #19, #23): the dev flow's middle column,
// every part of it kept, with its fixes. One product fills the column edge to
// edge (owner 2026-12-05: "out of the box, a full layout"): the tab row is a
// strip across the top, the 3D model and the picture fill the space under it,
// the other pieces sit in it with the page's gutter; the column's own height
// (the scroll box is a size container) gives the piece the rest of the column.
// No stepper under it (owner 2026-12-06: it repeated the tabs' marks; the
// conversation's build card and Downloads say the rest). Each tab shows the piece
// alone — no side column, no 3D side panel, no upgrade nudge (owner 2026-12-03).
// The 3D model has its Explode card at the bottom and every part can be picked
// (owner 2026-12-06): the pick is a tag in the chat box (part-pick.tsx).
//
//   • All products — the run's name and how many products over one card per
//     product: picture, name, a two-line description, then what it needs ("1
//     question", "1 issue"; nothing when it needs nothing — no "Draft" tag, owner
//     2026-12-06), its own line while it builds and a bar (#8), and the pieces it
//     was built with, each with its mark ("All 6 pieces built", a warning on the
//     piece with an issue) — so it is plain that everything of every product was
//     made and where something waits (owner 2026-12-05).
//   • A product of several — over it (owner 2026-12-05): ‹ back to the cards,
//     then a tab per product, so it is plain which one you are in and how many
//     there are, each with a mark where it needs you (a hand: a question; a
//     warning: an issue to review). Everything there is about that product: the
//     header counts its needs, the card above the composer walks only its own.
//     (All products itself has no such row: the cards say it.)
//   • A product — the dev flow's tab row (3D model · Schematic · Board · Picture,
//     then Code · Parts, #19), each tab named with its icon and state mark; the
//     piece in view. It opens on the 3D model once there is one (#18).

import * as React from "react";
import { AlertCircleIcon, ArrowLeft01Icon, HandIcon, Image01Icon, Refresh01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, IconButton, ProgressBar, Spinner } from "@/components/ideeza";
import { CreditBadge } from "@/components/credits/credit-badge";
import { KIND_ICON } from "@/components/create/build-status";
import dynamic from "next/dynamic";
import { DeliverablePanel } from "@/components/create/review-outputs";
import {
  ITEM_SUBTITLES,
  useCreateHistory,
  type BuildItem,
  type BuildItemKind,
  type BuildJob,
  type BuildProduct,
} from "@/lib/create/history";
import { deriveAssembly, enclosureOnly } from "@/lib/three/assembly";
import { TabStrip } from "@/components/projects/details/tab-strip";
import { PIECE_NAME, STEP_ORDER, TABS, type ProductLine } from "@/lib/ai-run/status";
import type { TabKey } from "@/lib/ai-run/store";
import { cn } from "@/lib/utils";
import type { WorkspaceProduct } from "./types";
import { issuesWords, questionsWords } from "./needs";
import { tagOf, usePartPick } from "./part-pick";

/** All products' cards on the canvas. */
const CARD = "overflow-hidden rounded-2xl border border-solid border-border bg-bg-surface [container-type:inline-size]";

/** The page's side gutter, as the canvas around All products uses it. */
const GUTTER = "px-[var(--layout-gutter)]";

/** The 3D viewer, loaded on demand (three.js in its own chunk), filling the space it is given. */
const ModelFill = dynamic(() => import("@/components/create/model-panel/model-panel").then((m) => m.ModelPanel), {
  ssr: false,
  loading: () => (
    <div role="status" className="flex min-h-[320px] flex-1 items-center justify-center gap-4 bg-bg-subtle text-md text-text-secondary">
      <Spinner />
      Loading the 3D viewer…
    </div>
  ),
});

export function ProductView({
  job,
  products,
  productId,
  onProduct,
  tab,
  onTab,
  title,
  reviewOf,
}: {
  job: BuildJob;
  products: WorkspaceProduct[];
  /** "all" or a product id. */
  productId: string;
  onProduct: (id: string) => void;
  tab: TabKey;
  onTab: (tab: TabKey) => void;
  /** The run's name, over the All products cards (the dev flow's "RC Car"). */
  title: string;
  /** A product's pieces whose checks noted something, one entry per open issue (its tab marks it). */
  reviewOf: (productId: string) => BuildItemKind[];
}) {
  const many = products.length > 1;
  const all = productId === "all" && many;
  const product = all ? null : (products.find((p) => p.id === productId) ?? products[0]);
  if (all) {
    return (
      <div className="p-[var(--layout-gutter)]">
        <ProductGrid title={title} products={products} reviewOf={reviewOf} onOpen={onProduct} />
      </div>
    );
  }
  if (!product) return null;
  const card = <ProductCard job={job} product={product} nested={many} tab={tab} onTab={onTab} review={reviewOf(product.id)} />;
  if (!many) return card;
  // A product of several: back to all of them and a tab per product over it, then the product taking the rest of the column.
  return (
    <div className="flex h-[100cqh] min-h-[528px] w-full flex-col">
      <ProductTabs products={products} productId={product.id} onProduct={onProduct} />
      {card}
    </div>
  );
}

// ───────────────────────────── shared bits ─────────────────────────────

const BUSY: ProductLine["phase"][] = ["reading", "drawing", "queued", "building"];

function StateDot({ product }: { product: WorkspaceProduct }) {
  const phase = product.line.phase;
  const tone =
    phase === "failed" || phase === "concept-failed"
      ? "bg-[var(--color-icon-error)]"
      : phase === "ready"
        ? product.issues > 0
          ? "bg-[var(--color-icon-warning)]"
          : "bg-[var(--color-icon-success)]"
        : "bg-[var(--color-icon-brand)]";
  return <span aria-hidden className={cn("size-[8px] shrink-0 rounded-full", tone)} />;
}

/** A product's own line (#8), with its mark. */
function LineText({ product }: { product: WorkspaceProduct }) {
  return (
    <p className="flex min-w-0 items-center gap-3 text-md leading-md text-text-secondary">
      {BUSY.includes(product.line.phase) ? <Spinner size={16} /> : <StateDot product={product} />}
      <span className="min-w-0">{product.line.text}</span>
    </p>
  );
}

const count = (k: number, one: string) => `${k} ${k === 1 ? one : `${one}s`}`;

/** What the product needs from you, short (owner 2026-12-05: "Needs you · 1 question" / "Needs review · 1 issue"
 *  was not good copy, small information is enough): "1 question", then (once built) "1 issue", each with the mark
 *  its product tab carries (hand / warning). */
function needsOf(product: WorkspaceProduct): { tone: "brand" | "warning"; words: string }[] {
  const out: { tone: "brand" | "warning"; words: string }[] = [];
  if (product.openQuestions > 0) out.push({ tone: "brand", words: questionsWords(product.openQuestions) });
  if (product.line.phase === "ready" && product.issues > 0) out.push({ tone: "warning", words: issuesWords(product.issues) });
  return out;
}

/** Everything the product needs from you, on its card (owner 2026-12-05: a card that showed only its question hid
 *  its Board issue, so the cards didn't add up to the conversation's "2 issues to review"). */
function NeedsBadges({ product }: { product: WorkspaceProduct }) {
  const needs = needsOf(product);
  // Nothing to say when it needs nothing (owner 2026-12-06: no "Draft" tag here).
  if (needs.length === 0) return null;
  return (
    <span className="flex flex-wrap gap-2">
      {needs.map((n) => (
        <Badge key={n.tone} tone={n.tone} icon={<Icon icon={n.tone === "brand" ? HandIcon : AlertCircleIcon} size={12} />}>
          {n.words}
        </Badge>
      ))}
    </span>
  );
}

/** The pieces a product's build makes, in the dev flow's order (the picture is the card's own). */
function piecesOf(product: WorkspaceProduct): BuildItem[] {
  const booked = product.booked;
  if (!booked) return [];
  return STEP_ORDER.flatMap((k) => {
    if (k === "concept") return [];
    const item = booked.items.find((i) => i.kind === k && i.status !== "skipped");
    return item ? [item] : [];
  });
}

/** "All 6 pieces built" / "5 of 6 pieces built": built, not "ready" — a piece can be built and still have an issue
 *  marked beside it (review 2026-12-06). The picture is the card's own, not one of the pieces. */
function piecesLineOf(items: BuildItem[]): string {
  const ready = items.filter((i) => i.status === "ready").length;
  return ready === items.length ? `All ${items.length} pieces built` : `${ready} of ${items.length} pieces built`;
}

// ───────────────────────────── the products' tabs ─────────────────────────────

/** Over a product of several (owner 2026-12-05): ‹ back to the cards, then a tab per product — which one you are
 *  in and how many there are — each with its mark. A 48 px row with a hairline under it, as the pieces' tab row
 *  under it and the conversation's head beside it; the tabs scroll sideways where they don't fit. */
function ProductTabs({
  products,
  productId,
  onProduct,
}: {
  products: WorkspaceProduct[];
  productId: string;
  onProduct: (id: string) => void;
}) {
  return (
    <div className="flex h-[48px] shrink-0 items-end border-b border-solid border-border">
      {/* The same box as a tab (36 tall, 44 on touch, a 2 px line under it), so the arrow sits on the tabs' text
          line, not in the middle of the 48 px row (owner 2026-12-06: "back arrow er alignment thik nei"). */}
      <div className="flex h-[36px] shrink-0 items-center self-end border-b-2 border-solid border-transparent pl-[var(--layout-gutter)] max-md:h-[var(--touch-min)] [@media(pointer:coarse)]:h-[var(--touch-min)]">
        <IconButton
          size="sm"
          className="-ml-4"
          aria-label="All products"
          icon={<Icon icon={ArrowLeft01Icon} />}
          onClick={() => onProduct("all")}
        />
      </div>
      <TabStrip
        label="Products"
        groups={[
          products.map((p) => ({
            id: p.id,
            label: p.name,
            mark: <ProductMark product={p} />,
          })),
        ]}
        active={productId}
        onSelect={onProduct}
        idOf={(id) => `ai-product-tab-${id}`}
        panelOf={(id) => productPanelId(id)}
        className="min-w-0 flex-1 border-b-0"
        rowClassName="pl-2 pr-[var(--layout-gutter)]"
      />
    </div>
  );
}

const productPanelId = (id: string) => `ai-product-${id}`;

/** A product's tab mark: a hand while a question waits on you, a warning while an issue waits for review (both
 *  when it has both), a spinner while it draws or builds, an error when it didn't finish, a quiet tick when ready. */
function ProductMark({ product }: { product: WorkspaceProduct }) {
  const phase = product.line.phase;
  if (phase === "failed" || phase === "concept-failed") {
    return (
      <>
        <Icon icon={AlertCircleIcon} size={14} className="text-[var(--color-icon-error)]" />
        <span className="sr-only">, didn&apos;t finish</span>
      </>
    );
  }
  if (BUSY.includes(phase)) {
    return (
      <>
        <Spinner size={16} />
        <span className="sr-only">, building</span>
      </>
    );
  }
  const asks = product.openQuestions > 0;
  const issues = phase === "ready" && product.issues > 0;
  if (!asks && !issues) {
    return phase === "ready" ? (
      <>
        <Icon icon={Tick02Icon} size={14} className="text-[var(--color-icon-secondary)]" />
        <span className="sr-only">, ready</span>
      </>
    ) : null;
  }
  return (
    <>
      {asks && <Icon icon={HandIcon} size={14} className="text-[var(--color-icon-brand)]" />}
      {issues && <Icon icon={AlertCircleIcon} size={14} className="text-[var(--color-icon-warning)]" />}
      <span className="sr-only">{`, ${[asks && questionsWords(product.openQuestions), issues && issuesWords(product.issues)].filter(Boolean).join(", ")}`}</span>
    </>
  );
}

// ───────────────────────────── all products ─────────────────────────────

function ProductGrid({
  title,
  products,
  reviewOf,
  onOpen,
}: {
  title: string;
  products: WorkspaceProduct[];
  reviewOf: (productId: string) => BuildItemKind[];
  onOpen: (id: string) => void;
}) {
  return (
    <section aria-labelledby="ai-all-products" className="flex w-full flex-col gap-8">
      {/* The run's name with how many products: the run is often named as its first product, so the heading
          would read as that product's name alone. */}
      <h2 id="ai-all-products" className="text-lg font-semibold text-text-primary">
        {title}
        <span className="font-regular text-text-tertiary">{` · ${count(products.length, "product")}`}</span>
      </h2>
      <ul role="list" className="grid grid-cols-[repeat(auto-fill,minmax(min(280px,100%),1fr))] gap-10">
        {products.map((p) => {
          const pieces = piecesOf(p);
          const review = reviewOf(p.id);
          const needs = needsOf(p).map((n) => (n.tone === "brand" ? `${n.words} for you` : `${n.words} to review`));
          const said = p.line.phase === "ready" && pieces.length > 0 ? piecesLineOf(pieces) : p.line.text;
          return (
            <li key={p.id} className="flex">
              <button
                type="button"
                onClick={() => onOpen(p.id)}
                aria-label={`${p.name}: ${[said, ...needs].join(", ")}. Open it`}
                className={cn(
                  CARD,
                  "flex w-full flex-col text-left outline-none transition-colors duration-fast hover:border-border-strong focus-visible:ring-2 focus-visible:ring-border-focus",
                )}
              >
                <span className="relative block aspect-[4/3] w-full overflow-hidden bg-bg-subtle">
                  {p.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.imageUrl} alt="" loading="lazy" decoding="async" className="block h-full w-full object-cover" />
                  ) : (
                    <span className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-8 text-center text-sm text-text-secondary">
                      {p.conceptStatus === "pending" && <Spinner size={20} />}
                      {p.conceptStatus === "failed" ? "The picture didn't come out." : "Drawing the concept picture"}
                    </span>
                  )}
                </span>
                <span className="flex flex-col gap-4 px-8 py-7">
                  {/* The name has the card's width (a tag beside it broke it in two and cut the description to
                      three words); what it needs sits under it. */}
                  <span className="flex flex-col gap-1">
                    <span className="text-lg font-semibold leading-lg text-text-primary">{p.name}</span>
                    {p.description && <span className="line-clamp-2 text-sm text-text-tertiary">{p.description}</span>}
                  </span>
                  <NeedsBadges product={p} />
                  {/* Its own line and bar while it builds (#8); a finished one says it in its tag. */}
                  {BUSY.includes(p.line.phase) || p.line.phase === "failed" || p.line.phase === "concept-failed" ? (
                    <LineText product={p} />
                  ) : null}
                  {BUSY.includes(p.line.phase) && p.line.total > 0 && (
                    <ProgressBar value={p.line.progress} label={`${p.name}: ${p.line.text}`} />
                  )}
                  {/* What it was built with, each piece with its tab's mark (owner 2026-12-05): that everything was made. */}
                  {pieces.length > 0 && (
                    <span className="flex flex-col gap-3 border-t border-solid border-border pt-6">
                      {p.line.phase === "ready" && <span className="text-sm text-text-tertiary">{piecesLineOf(pieces)}</span>}
                      <span className="flex flex-wrap gap-x-8 gap-y-2">
                        {pieces.map((i) => (
                          <span
                            key={i.kind}
                            className={cn(
                              "inline-flex items-center gap-2 text-sm",
                              i.status === "ready" || i.status === "building"
                                ? "text-text-secondary"
                                : i.status === "failed"
                                  ? "text-text-error"
                                  : "text-text-tertiary",
                            )}
                          >
                            {PIECE_NAME[i.kind]}
                            <PieceMark item={i} review={review.includes(i.kind)} />
                          </span>
                        ))}
                      </span>
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ───────────────────────────── one product ─────────────────────────────

function ProductCard({
  job,
  product,
  nested = false,
  tab,
  onTab,
  review,
}: {
  job: BuildJob;
  product: WorkspaceProduct;
  /** Under the products' strip (several products): it takes the rest of the column's height. */
  nested?: boolean;
  tab: TabKey;
  onTab: (tab: TabKey) => void;
  review: BuildItemKind[];
}) {
  const baseId = React.useId();
  const booked = product.booked;
  const itemOf = (kind: BuildItemKind) => booked?.items.find((i) => i.kind === kind && i.status !== "skipped");
  const hasPicture = !!product.imageUrl || product.conceptStatus === "pending" || product.conceptStatus === "failed";
  const tabs = TABS.filter((t) => (t.key === "concept" ? hasPicture : !!itemOf(t.key as BuildItemKind)));
  const keys = tabs.map((t) => t.key);
  const shown: TabKey = keys.includes(tab) ? tab : (keys[0] ?? "concept");
  const panelId = `${baseId}-panel`;
  const tabId = (k: TabKey) => `${baseId}-tab-${k}`;

  return (
    // The column's own height (100cqh of the scroll box): the tab strip on its top edge, the piece under it
    // (a long one scrolls inside). Never shorter than 480 px.
    <section
      id={productPanelId(product.id)}
      aria-label={product.name}
      className={cn("flex w-full flex-col [container-type:inline-size]", nested ? "min-h-0 flex-1" : "h-[100cqh] min-h-[480px]")}
    >
      {/* The dev flow's tab row: the panel's own tab strip (the product page's), one row that scrolls and never
          wraps, 48 px tall so its hairline runs on from the conversation's head. The header names the product. */}
      <div className="flex h-[48px] shrink-0 items-end border-b border-solid border-border">
        {tabs.length > 0 && (
          <TabStrip
            label={`Pieces of ${product.name}`}
            groups={[
              tabs.map((t) => {
                const concept = t.key === "concept";
                const item = concept ? undefined : itemOf(t.key as BuildItemKind);
                return {
                  id: t.key,
                  label: t.label,
                  icon: <Icon icon={concept ? Image01Icon : KIND_ICON[t.key as BuildItemKind]} size={16} />,
                  mark: concept ? (
                    <PictureMark product={product} />
                  ) : (
                    item && <PieceMark item={item} review={review.includes(t.key as BuildItemKind)} />
                  ),
                };
              }),
            ]}
            active={shown}
            onSelect={(k) => onTab(k)}
            idOf={tabId}
            panelOf={() => panelId}
            // One row that scrolls sideways where it can't show every tab: no scroll bar, the mouse wheel moves it
            // (owner 2026-12-06: "keep it scrolling sideways… no scroll bar needed, the mouse scrolls it").
            className="min-w-0 flex-1 border-b-0"
            rowClassName={GUTTER}
          />
        )}
      </div>

      {/* The 3D model and the picture fill the space; the other pieces sit in it with the gutter. */}
      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={tabId(shown)}
        className={cn("flex min-h-0 min-w-0 flex-1 flex-col", !fills(shown, booked) && cn(GUTTER, "ds-scroll overflow-y-auto py-8"))}
      >
        {shown === "concept" ? (
          <ConceptPanel product={product} />
        ) : (
          booked && <PiecePanel job={job} product={booked} kind={shown as BuildItemKind} />
        )}
      </div>
    </section>
  );
}

/** The views that fill the space edge to edge: the picture and a ready 3D model (a piece still on its way is a note). */
function fills(tab: TabKey, booked: BuildProduct | undefined): boolean {
  if (tab === "concept") return true;
  if (tab !== "3d" && tab !== "assembly") return false;
  return booked?.items.find((i) => i.kind === tab)?.status === "ready";
}

/** The picture tab's mark: drawn, drawing or didn't come out (#25: in words too). */
function PictureMark({ product }: { product: WorkspaceProduct }) {
  if (product.imageUrl) {
    return (
      <>
        <Icon icon={Tick02Icon} size={14} className="text-[var(--color-icon-secondary)]" />
        <span className="sr-only">, ready</span>
      </>
    );
  }
  if (product.conceptStatus === "failed") {
    return (
      <>
        <Icon icon={AlertCircleIcon} size={14} className="text-[var(--color-icon-error)]" />
        <span className="sr-only">, didn&apos;t come out</span>
      </>
    );
  }
  return (
    <>
      <Spinner size={16} />
      <span className="sr-only">, drawing</span>
    </>
  );
}

/** The tab's small mark, with its state in words for screen readers (#25). */
function PieceMark({ item, review = false }: { item: BuildItem; review?: boolean }) {
  // Quiet: the tick says the piece is there; colour only where something needs the maker.
  if (item.status === "ready" && review) {
    return (
      <>
        <Icon icon={AlertCircleIcon} size={14} className="text-[var(--color-icon-warning)]" />
        <span className="sr-only">, has an issue</span>
      </>
    );
  }
  if (item.status === "ready") {
    return (
      <>
        <Icon icon={Tick02Icon} size={14} className="text-[var(--color-icon-secondary)]" />
        <span className="sr-only">, ready</span>
      </>
    );
  }
  if (item.status === "failed") {
    return (
      <>
        <Icon icon={AlertCircleIcon} size={14} className="text-[var(--color-icon-error)]" />
        <span className="sr-only">, didn&apos;t finish</span>
      </>
    );
  }
  if (item.status === "building") {
    return (
      <>
        <Spinner size={16} />
        <span className="sr-only">, building</span>
      </>
    );
  }
  return <span className="sr-only">, waiting to start</span>;
}

function ConceptPanel({ product }: { product: WorkspaceProduct }) {
  return (
    <figure className="relative flex min-h-[320px] flex-1 items-center justify-center overflow-hidden bg-bg-subtle">
      {product.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={product.imageUrl} alt={`Concept of ${product.name}`} className="absolute inset-0 block size-full object-contain" />
      ) : product.conceptStatus === "failed" ? (
        <p className="p-8 text-center text-md text-text-secondary">The picture didn&apos;t come out.</p>
      ) : (
        <p role="status" className="flex items-center gap-4 p-8 text-md text-text-secondary">
          <Spinner size={20} />
          Drawing the concept picture
        </p>
      )}
    </figure>
  );
}

function PiecePanel({ job, product, kind }: { job: BuildJob; product: BuildProduct; kind: BuildItemKind }) {
  const item = product.items.find((i) => i.kind === kind);
  if (!item) return null;
  if (item.status !== "ready") return <PieceNotReady job={job} product={product} item={item} />;
  return <ReadyPiece job={job} product={product} kind={kind} />;
}

/** A piece not there yet, or one that didn't finish — the review card's own frame (#15). */
function PieceNotReady({ job, product, item }: { job: BuildJob; product: BuildProduct; item: BuildItem }) {
  const { retryBuildItem, retryBuild } = useCreateHistory();
  const name = PIECE_NAME[item.kind];
  const frame =
    "flex min-h-[280px] flex-col items-center justify-center gap-4 rounded-xl border border-solid border-border bg-bg-subtle p-10 text-center";

  if (item.status === "failed") {
    const whole = job.failure === "system";
    return (
      <div className={frame}>
        <Icon icon={AlertCircleIcon} size={24} className="text-[var(--color-icon-error)]" />
        <p className="text-md font-semibold text-text-primary">{whole ? "The build didn't finish." : `The ${name} didn't finish.`}</p>
        <p className="max-w-[44ch] text-sm text-text-secondary">
          {whole
            ? job.creditsRefunded
              ? "It stopped on our side. Your credits are back."
              : "It stopped on our side. Your credits go back to you."
            : "The other pieces aren't affected. Trying again costs nothing."}
        </p>
        <Button
          type="button"
          hierarchy="secondary"
          size="md"
          iconLeading={<Icon icon={Refresh01Icon} size={16} />}
          onClick={() => (whole ? retryBuild(job.id) : retryBuildItem(job.id, item.kind, product.id))}
        >
          Try again
          <CreditBadge credits={0} />
        </Button>
      </div>
    );
  }

  const busy = item.status === "building";
  return (
    <div className={frame} role="status">
      {busy && <Spinner size={20} />}
      <p className="text-md font-semibold text-text-primary">{busy ? `Building the ${name}` : `The ${name} starts soon`}</p>
      {busy && <ProgressBar value={item.progress} label={`Building the ${name}`} className="w-full max-w-[320px]" />}
      <p className="max-w-[44ch] text-sm text-text-secondary">{ITEM_SUBTITLES[item.kind]}. It shows here as soon as it&apos;s ready.</p>
    </div>
  );
}

/** A finished piece, exactly as the review card shows it: the model, or the artifact with what it covers. */
function ReadyPiece({ job, product, kind }: { job: BuildJob; product: BuildProduct; kind: BuildItemKind }) {
  const { setBuildModelFailed } = useCreateHistory();
  // Explode, then pick any part: it goes with the next message as a tag (owner 2026-12-06).
  const { picked, setPicked } = usePartPick();
  const isPrimary = product.id === "primary";
  const assembly = React.useMemo(
    () =>
      deriveAssembly({
        title: product.title,
        parts: product.parts,
        spec: product.spec,
        meshUrl: isPrimary ? job.modelGlbUrl : undefined,
      }),
    [product.title, product.parts, product.spec, isPrimary, job.modelGlbUrl],
  );

  if (kind === "3d" || kind === "assembly") {
    // The dev flow has no Assembly tab: the 3D model shows the board inside once the assembly is built.
    const shellOnly = kind === "3d" && product.items.some((i) => i.kind === "assembly" && i.status !== "skipped" && i.status !== "ready");
    const shellNote = !isPrimary ? null : job.modelFailed ? "failed" : !job.modelGlbUrl ? "pending" : null;
    return (
      <ModelFill
        key={`${product.id}-${kind}`}
        bare
        fill
        assembly={shellOnly ? enclosureOnly(assembly) : assembly}
        shellNote={shellNote}
        onRetryMesh={() => setBuildModelFailed(job.id, false)}
        pick={{
          selectedId: picked?.productId === product.id ? picked.id : null,
          onSelect: (part) => setPicked(part ? tagOf(part, product.id) : null),
        }}
      />
    );
  }

  // The piece itself, nothing beside it: the dev flow's middle shows only the view (s3).
  return (
    <div className="min-w-0 overflow-x-auto rounded-xl">
      <DeliverablePanel kind={kind} product={product} />
    </div>
  );
}

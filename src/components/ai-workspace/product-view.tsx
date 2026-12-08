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
// (owner 2026-12-06); a picked part is named in a bar under it, and its Add to
// chat puts it in the chat box as a tag (owner 2026-12-08, part-bar.tsx). On the
// Schematic and the PCB a click picks a part the same way, with View on PCB /
// View on schematic beside it; the Schematic has Jump to section and its facts.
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
import { Badge, Button, Divider, IconButton, ProgressBar, Segmented, Spinner } from "@/components/ideeza";
import { KIND_ICON } from "@/components/create/build-status";
import dynamic from "next/dynamic";
import { DeliverablePanel } from "@/components/create/review-outputs";
import {
  useCreateHistory,
  type BuildItem,
  type BuildItemKind,
  type BuildJob,
  type BuildProduct,
} from "@/lib/create/history";
import { boardOnly, deriveAssembly, enclosureOnly, type AssemblyPart } from "@/lib/three/assembly";
import { TabStrip } from "@/components/projects/details/tab-strip";
import { PIECE_NAME, STEP_ORDER, TABS, type ProductLine } from "@/lib/ai-run/status";
import type { TabKey } from "@/lib/ai-run/store";
import { cn } from "@/lib/utils";
import type { WorkspaceProduct } from "./types";
import { issuesWords, questionsWords } from "./needs";
import { tagOf, usePartPick } from "./part-pick";
import type { CheckRow } from "@/lib/pcb/design-check";
import { DrawingPartBar, LayersMenu, PartBar, PickHint, SectionJump, SheetFacts, ShowFindingLater } from "./part-bar";
import { SHOW } from "./view";
import { agentTabsOf } from "./piece-tabs";
import { ZoomFrame } from "./zoom-frame";
import { ModuleCanvas } from "./module-canvas";
import { DesignCheckPanel } from "./design-check-panel";
import { EditManually, EditedByHand, useHandEdit } from "./hand-edit";
import { FirmwareView } from "./firmware-view";
import { DrawingZoom, PieceEditor } from "./piece-editor";
import { DotField } from "./reading-field";
import { PIECE_DOING, PieceForming, pieceLabelOf, type FormingState } from "./piece-forming";
import type { HandPiece } from "@/lib/ai-run/hand-edit";

/** All products' cards on the canvas. */
const CARD = "overflow-hidden rounded-2xl border border-solid border-border bg-bg-surface [container-type:inline-size]";

/** The page's side gutter, as the canvas around All products uses it. */
const GUTTER = "px-8";

/** The 3D viewer, loaded on demand (three.js in its own chunk), filling the space it is given. */
const ModelFill = dynamic(() => import("@/components/create/model-panel/model-panel").then((m) => m.ModelPanel), {
  ssr: false,
  loading: () => (
    <div role="status" className="flex min-h-[320px] flex-1 items-center justify-center gap-4 bg-bg-subtle text-sm text-text-secondary">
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
      <div className="p-8">
        <ProductGrid title={title} products={products} reviewOf={reviewOf} onOpen={onProduct} />
      </div>
    );
  }
  if (!product) return null;
  // The agent view (D7): the header's product ▾ picks the product, so no products' row over it.
  const nested = many && SHOW.tabRows;
  const card = <ProductCard job={job} product={product} nested={nested} tab={tab} onTab={onTab} review={reviewOf(product.id)} />;
  if (!nested) return card;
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
    <p className="flex min-w-0 items-center gap-3 text-sm leading-sm text-text-secondary">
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
    <div className="flex h-[40px] shrink-0 items-end border-b border-solid border-border">
      {/* The same box as a tab (36 tall, 44 on touch, a 2 px line under it), so the arrow sits on the tabs' text
          line, not in the middle of the 48 px row (owner 2026-12-06: "back arrow er alignment thik nei"). */}
      <div className="flex h-[32px] shrink-0 items-center self-end border-b-2 border-solid border-transparent pl-8 max-md:h-[var(--touch-min)] [@media(pointer:coarse)]:h-[var(--touch-min)]">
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
        rowClassName="pl-2 pr-8"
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
      <h2 id="ai-all-products" className="text-sm font-semibold text-text-primary">
        {title}
        <span className="font-regular text-text-tertiary">{` · ${count(products.length, "product")}`}</span>
      </h2>
      <ul role="list" className="grid grid-cols-[repeat(auto-fill,minmax(min(280px,100%),1fr))] gap-6">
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
                    <span className="text-sm font-semibold leading-md text-text-primary">{p.name}</span>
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
  // The agent view: the header's tabs, in their order (D2); the piece fills the column with no row of its own.
  const tabs: { key: TabKey; label: string }[] = SHOW.tabRows
    ? TABS.filter((t) => (t.key === "concept" ? hasPicture : !!itemOf(t.key as BuildItemKind)))
    : agentTabsOf(product);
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
      {SHOW.tabRows && (
      <div className="flex h-[40px] shrink-0 items-end border-b border-solid border-border">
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
      )}

      {/* The 3D model and the picture fill the space; the other pieces sit in it with the gutter. */}
      <div
        id={panelId}
        role={SHOW.tabRows ? "tabpanel" : "region"}
        aria-labelledby={SHOW.tabRows ? tabId(shown) : undefined}
        aria-label={SHOW.tabRows ? undefined : `${tabs.find((t) => t.key === shown)?.label ?? "Picture"} of ${product.name}`}
        className={cn("flex min-h-0 min-w-0 flex-1 flex-col", !fills(shown, booked) && cn(GUTTER, "ds-scroll overflow-y-auto py-8"))}
      >
        {shown === "concept" ? (
          <ConceptPanel product={product} />
        ) : (
          booked && <PiecePanel job={job} product={booked} kind={shown as BuildItemKind} onTab={onTab} />
        )}
      </div>
    </section>
  );
}

/** The views that fill the space edge to edge: the picture and a ready 3D model (a piece still on its way is a note). */
function fills(tab: TabKey, booked: BuildProduct | undefined): boolean {
  if (tab === "concept") return true;
  // A piece on its way, stopped or not finished is the forming canvas, edge to edge.
  const status = booked?.items.find((i) => i.kind === tab)?.status;
  if (status && status !== "ready") return true;
  // The agent view: the PCB and the Schematic sit in their zoom frame, which keeps its own gutter; the Firmware is
  // the code editor's own view, edge to edge.
  if (!SHOW.tabRows && (tab === "pcb" || tab === "wiring" || tab === "code")) return booked?.items.find((i) => i.kind === tab)?.status === "ready";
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
  // The agent view: a drawn picture can be looked at closer and full screen.
  if (!SHOW.tabRows && product.imageUrl) {
    return (
      <ZoomFrame label="the picture" fill>
        <ConceptFigure product={product} />
      </ZoomFrame>
    );
  }
  return <ConceptFigure product={product} />;
}

function ConceptFigure({ product }: { product: WorkspaceProduct }) {
  if (product.imageUrl) {
    return (
      <figure className="relative flex min-h-[320px] flex-1 items-center justify-center overflow-hidden bg-bg-subtle">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={product.imageUrl} alt={`Concept of ${product.name}`} className="absolute inset-0 block size-full object-contain" />
      </figure>
    );
  }
  return <ConceptWaiting failed={product.conceptStatus === "failed"} />;
}

/** The picture on its way, or one that didn't come out: the drawing cards' dot field over the canvas (the same
 *  language as every piece's forming canvas), its words in the middle; still when it didn't come out. */
function ConceptWaiting({ failed }: { failed: boolean }) {
  const words = React.useRef<HTMLDivElement>(null);
  return (
    <div className="relative flex min-h-[320px] flex-1 items-center justify-center overflow-hidden p-[var(--layout-gutter)]">
      <DotField around={words} rest={failed} />
      <div ref={words} role="status" className="relative flex max-w-[400px] flex-col items-center gap-2 text-center">
        <p className="flex items-center gap-2 text-sm font-medium leading-sm text-text-primary">
          {failed && <Icon icon={AlertCircleIcon} size={16} className="text-[var(--color-icon-error)]" />}
          {failed ? "The picture didn't come out" : "Drawing the picture"}
        </p>
        {!failed && <p className="text-sm leading-sm text-text-tertiary">It shows here as soon as it&apos;s drawn.</p>}
      </div>
    </div>
  );
}

function PiecePanel({ job, product, kind, onTab }: { job: BuildJob; product: BuildProduct; kind: BuildItemKind; onTab: (tab: TabKey) => void }) {
  const item = product.items.find((i) => i.kind === kind);
  if (!item) return null;
  if (item.status !== "ready") return <PieceNotReady job={job} product={product} item={item} />;
  return <ReadyPiece job={job} product={product} kind={kind} onTab={onTab} />;
}

/** A piece not there yet, or one that didn't finish: the canvas itself, the piece taking shape on its dot grid
 *  (piece-forming.tsx; owner 2026-12-08: the old box was the same on every tab, "not worth looking at"). Its words sit
 *  under the drawing: what it is doing and how far it is, stopped and how to carry on, or why it didn't finish. */
function PieceNotReady({ job, product, item }: { job: BuildJob; product: BuildProduct; item: BuildItem }) {
  const { retryBuildItem, retryBuild } = useCreateHistory();
  const name = pieceLabelOf(item.kind);
  const stage = React.useRef<HTMLDivElement>(null);
  const words = React.useRef<HTMLDivElement>(null);
  const failed = item.status === "failed";
  const busy = item.status === "building";
  // Stopped from the conversation (D8): it says so and how to carry on, never "Building" while nothing moves.
  const stopped = !failed && !!job.pausedAt;
  const state: FormingState = failed ? "failed" : stopped ? "stopped" : busy ? "building" : "waiting";
  const whole = failed && job.failure === "system";
  const pct = Math.round(item.progress);
  const title = failed
    ? whole
      ? "The build didn't finish"
      : `The ${name} didn't finish`
    : stopped
      ? `The ${name} is stopped`
      : busy
        ? `Building the ${name}`
        : `The ${name} starts soon`;
  return (
    <div className="relative flex min-h-[360px] flex-1 flex-col items-center justify-center gap-8 overflow-hidden px-[var(--layout-gutter)] py-12">
      <PieceForming kind={item.kind} progress={item.progress} state={state} stage={stage} words={words} />
      <div
        ref={stage}
        className="relative aspect-[20/11] w-full max-w-[520px] shrink-0"
        {...(busy || stopped
          ? { role: "progressbar", "aria-label": title, "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": pct }
          : { "aria-hidden": true })}
      />
      <div ref={words} role="status" className="relative flex max-w-[400px] flex-col items-center gap-2 text-center">
        <p className="flex items-center gap-2 text-sm font-medium leading-sm text-text-primary">
          {failed && <Icon icon={AlertCircleIcon} size={16} className="text-[var(--color-icon-error)]" />}
          {title}
          {(busy || stopped) && <span className="font-regular tabular-nums text-text-tertiary">· {pct} %</span>}
        </p>
        <p className="text-sm leading-sm text-text-tertiary">
          {failed
            ? whole
              ? job.creditsRefunded
                ? "It stopped on our side. Your credits are back."
                : "It stopped on our side. Your credits go back to you."
              : "The other pieces aren't affected. Trying again uses no more credits."
            : stopped
              ? "You stopped it. Say continue in the conversation to carry on."
              : PIECE_DOING[item.kind]}
        </p>
        {failed && (
          <Button
            type="button"
            hierarchy="secondary"
            size="sm"
            className="mt-2"
            iconLeading={<Icon icon={Refresh01Icon} size={16} />}
            onClick={() => (whole ? retryBuild(job.id) : retryBuildItem(job.id, item.kind, product.id))}
          >
            Try again
          </Button>
        )}
      </div>
    </div>
  );
}

/** A finished piece, exactly as the review card shows it: the model, or the artifact with what it covers. */
function ReadyPiece({
  job,
  product,
  kind,
  onTab,
}: {
  job: BuildJob;
  product: BuildProduct;
  kind: BuildItemKind;
  /** View on PCB / View on schematic: the other drawing's tab. */
  onTab: (tab: TabKey) => void;
}) {
  const { setBuildModelFailed } = useCreateHistory();
  // Explode, then pick any part (owner 2026-12-06); the pick is named in a bar under the model and goes with the next
  // message only through its Add to chat (owner 2026-12-08: "picking it needs no tag in the chat, I add it if I want").
  const { picked, setPicked } = usePartPick();
  const [picked3d, setPicked3d] = React.useState<string | null>(null);
  // The PCB in the agent view: flat (2D) first, or the board alone in 3D.
  const [boardView, setBoardView] = React.useState<"2d" | "3d">("2d");
  // The design check panel at the PCB's right (owner 2026-12-08): opened from the check under the board, for this
  // product; it stays as the maker left it when they come back to the PCB.
  const [checkFor, setCheckFor] = React.useState<string | null>(null);
  // A finding asked for from the PCB in 3D: shown once the board is flat again.
  const [showLater, setShowLater] = React.useState<CheckRow | null>(null);
  // What a hand edit saved (Edit manually): shown in the piece's place until IDEEZA AI makes a newer version.
  const hand = useHandEdit();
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
  // Where this product's documents are (its saved row, or the run): the Schematic and PCB draw from them.
  const host = SHOW.tabRows ? null : (hand?.hostOf(product.id) ?? null);
  // Edit manually on this piece: the canvas IS the editor, on this piece only (no dialog, no other page).
  const piece = HAND_PIECE_OF[kind];
  const editing = !!piece && !!host && hand?.editing?.productId === product.id && hand.editing.piece === piece;
  if (editing && piece && host) {
    return (
      <PieceEditor
        key={`${host.scope.projectId}:${host.scope.productId}`}
        piece={piece}
        host={host}
        pcbView={boardView}
        editing
        leaving={hand.leaving}
        onStay={hand.stay}
        onDone={hand.done}
      />
    );
  }

  // The 3D model's picked part, named under the model with its Add to chat (and the board in 3D, without its own
  // documents, the same).
  const pick3d = { selectedId: picked3d, onSelect: (part: AssemblyPart | null) => setPicked3d(part ? part.id : null) };
  const part3d = picked3d ? (assembly.parts.find((p) => p.id === picked3d) ?? null) : null;
  const bar3d = part3d ? (
    <PartBar
      refName={part3d.ref}
      value={part3d.material ? `${part3d.name} · ${part3d.material}` : part3d.name}
      added={!!picked && picked.productId === product.id && picked.id === part3d.id}
      onAdd={() => setPicked(tagOf(part3d, product.id))}
    />
  ) : null;
  // View on PCB / View on schematic: the other drawing, flat.
  const showOther = (to: "schematic" | "pcb") => {
    setBoardView("2d");
    onTab(to === "pcb" ? "pcb" : "wiring");
  };

  if (kind === "3d" || kind === "assembly") {
    // The dev flow has no Assembly tab: the 3D model shows the board inside once the assembly is built.
    const shellOnly = kind === "3d" && product.items.some((i) => i.kind === "assembly" && i.status !== "skipped" && i.status !== "ready");
    const shellNote = !isPrimary ? null : job.modelFailed ? "failed" : !job.modelGlbUrl ? "pending" : null;
    const model = (
      <ModelFill
        key={`${product.id}-${kind}`}
        bare
        fill
        assembly={shellOnly ? enclosureOnly(assembly) : assembly}
        shellNote={shellNote}
        onRetryMesh={() => setBuildModelFailed(job.id, false)}
        pick={pick3d}
        bar={bar3d}
      />
    );
    if (SHOW.tabRows || kind !== "3d") return model;
    // The agent view: the 3D Module on a canvas of its own (module-canvas.tsx): the views and Materials at the top left,
    // Edit manually at the top right, Explode · zoom · full screen at the bottom, the model's facts at the bottom left.
    // Edited by hand: the picture the editor drew when it was saved, in the model's place.
    const hand3d = hand?.viewOf(product.id, "3d") ?? null;
    if (hand3d?.picture) {
      return (
        <ZoomFrame label="the 3D Module" fill start={<EditedByHand view={hand3d} />} end={<EditManually piece="3d" />}>
          <HandPicture fill src={hand3d.picture} alt={`3D Module of ${product.title}, as you edited it`} />
        </ZoomFrame>
      );
    }
    const shown = shellOnly ? enclosureOnly(assembly) : assembly;
    return (
      <ModuleCanvas
        key={`${product.id}-module`}
        assembly={shown}
        productId={product.id}
        picked={part3d}
        bar={bar3d}
        start={<EditedByHand view={hand3d} />}
        end={<EditManually piece="3d" />}
        model={(control) => (
          <ModelFill
            key={`${product.id}-${kind}`}
            bare
            fill
            assembly={shown}
            shellNote={shellNote}
            onRetryMesh={() => setBuildModelFailed(job.id, false)}
            pick={pick3d}
            bar={bar3d}
            control={control}
          />
        )}
      />
    );
  }

  // The agent view: the PCB and the Schematic as the PCB software draws them (owner 2026-12-06: "the real design, not
  // coloured boxes"), read only, filling the canvas. Edit manually alone at the top right; at the bottom one view bar:
  // the PCB's 2D (first) · 3D, the drawing's zoom, full screen (owner 2026-12-06: "zoom at the bottom, Edit manually
  // on its own"). The PCB has the same controls flat and in 3D (owner 2026-12-08): Layers, zoom, a part picked with its
  // bar, the pick hint, the facts with the design check and its panel; a finding shown from 3D shows on the flat board.
  if (!SHOW.tabRows && kind === "pcb") {
    const handPcb = hand?.viewOf(product.id, "pcb") ?? null;
    const checkOpen = !!host && checkFor === product.id;
    const tools = (
      <>
        <Segmented
          size="sm"
          tone="tint"
          label="PCB view"
          value={boardView}
          options={[
            { value: "2d", label: "2D" },
            { value: "3d", label: "3D" },
          ]}
          onChange={setBoardView}
        />
        {host && (
          <>
            <Divider orientation="vertical" className="mx-1" />
            <DrawingZoom />
          </>
        )}
      </>
    );
    return (
      <ZoomFrame
        label="the PCB"
        zoom={false}
        start={
          <div className="flex items-center gap-2">
            {host && <LayersMenu />}
            <EditedByHand view={handPcb} />
          </div>
        }
        end={<EditManually piece="pcb" />}
        tools={tools}
        above={host ? <DrawingPartBar scope="pcb" productId={product.id} parts={assembly.parts} onOther={showOther} /> : undefined}
        foot={
          host ? (
            <>
              <SheetFacts
                scope="pcb"
                productId={product.id}
                of={host.scope}
                check={{ open: checkOpen, onToggle: () => setCheckFor(checkOpen ? null : product.id) }}
              />
              <ShowFindingLater row={showLater} onDone={() => setShowLater(null)} />
            </>
          ) : undefined
        }
        panel={
          checkOpen
            ? {
                title: "Design check",
                onClose: () => setCheckFor(null),
                body: (docked) => (
                  <DesignCheckPanel
                    productId={product.id}
                    onShown={docked ? undefined : () => setCheckFor(null)}
                    show={
                      boardView === "3d"
                        ? (row) => {
                            setShowLater(row);
                            setBoardView("2d");
                          }
                        : undefined
                    }
                  />
                ),
              }
            : null
        }
        side={host ? <PickHint scope="pcb" /> : undefined}
      >
        {host ? (
          <PieceEditor key={`${host.scope.projectId}:${host.scope.productId}`} piece="pcb" host={host} pcbView={boardView} editing={false} />
        ) : boardView === "3d" ? (
          <ModelFill key={`${product.id}-board`} bare fill assembly={boardOnly(assembly)} pick={pick3d} bar={bar3d} />
        ) : (
          <DeliverablePanel kind="pcb" product={product} />
        )}
      </ZoomFrame>
    );
  }
  if (!SHOW.tabRows && kind === "wiring") {
    const handWiring = hand?.viewOf(product.id, "wiring") ?? null;
    return (
      <ZoomFrame
        label="the schematic"
        zoom={false}
        start={
          <div className="flex items-center gap-2">
            {host && <SectionJump />}
            <EditedByHand view={handWiring} />
          </div>
        }
        end={<EditManually piece="wiring" />}
        tools={host ? <DrawingZoom /> : undefined}
        above={host ? <DrawingPartBar scope="schematic" productId={product.id} parts={assembly.parts} onOther={showOther} /> : undefined}
        foot={host ? <SheetFacts scope="schematic" /> : undefined}
        side={host ? <PickHint scope="schematic" /> : undefined}
      >
        {host ? (
          <PieceEditor key={`${host.scope.projectId}:${host.scope.productId}`} piece="wiring" host={host} editing={false} />
        ) : (
          <DeliverablePanel kind="wiring" product={product} />
        )}
      </ZoomFrame>
    );
  }
  if (!SHOW.tabRows && kind === "code") return <FirmwareView productId={product.id} source={product} />;

  // The piece itself, nothing beside it: the dev flow's middle shows only the view (s3).
  return (
    <div className="min-w-0 overflow-x-auto rounded-xl">
      <DeliverablePanel kind={kind} product={product} />
    </div>
  );
}

/** The pieces Edit manually opens, by the build's piece. */
const HAND_PIECE_OF: Partial<Record<BuildItemKind, HandPiece>> = { wiring: "wiring", pcb: "pcb", "3d": "3d", code: "code" };

/** The 3D Module as its editor showed it when a hand edit was saved, in the model's place. */
function HandPicture({ src, alt, fill = false }: { src: string; alt: string; fill?: boolean }) {
  const url = React.useMemo(() => (src.startsWith("data:") ? src : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(src)}`), [src]);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={alt}
      className={fill ? "absolute inset-0 block size-full object-contain" : "mx-auto block h-auto w-full max-w-full rounded-lg object-contain"}
    />
  );
}

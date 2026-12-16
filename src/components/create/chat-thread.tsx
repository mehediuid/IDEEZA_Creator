"use client";

// ChatThread — the chat's canvas. The setup question while it is still a
// question; then one card per product (its current concept) and the one build
// action for all of them; once a build exists, the build leads and the
// concepts it was made from sit beneath it as a record — the picture, the
// prompt and the short spec, with nothing to press (owner, 2026-10-15: the
// concepts came first and the build was made from them, so they are not
// edited under it). A change to a built product is made in its editor. A
// build that failed made nothing, so its concepts are open again.
//
// Spec §4a / §10: regenerations APPEND new turns and never overwrite older
// ones — the rail keeps that history; the canvas shows the current state.
//
// Spec §4c: each concept carries a lineage number ("1.1" is the first refine
// of concept 1) beside the product's name.
//
// The places the rail's jumps land carry the ids in anchors.ts. A wrapper
// that is not a control is focusable from script only (tabIndex -1), and
// every landing place draws the arrival ring the host sets for 1.2 s.

import * as React from "react";
import { Add01Icon, Alert02Icon, Refresh01Icon, Undo02Icon } from "@hugeicons/core-free-icons";
import { buttonVariants } from "@/components/ideeza";
import { cn } from "@/lib/utils";
import { BuyCreditsButton } from "@/components/credits/buy-credits";
import { PlanPitchLine } from "@/components/credits/plan-pitch";
import { Icon } from "@/components/dashboard/icon";
import { TextInput } from "@/components/ideeza/text-input";
import {
  productsOf,
  type BuildJob,
  type ChatSession,
  type ChatTurn,
  type SetupAnswer,
} from "@/lib/create/history";
import { CONCEPT_COST, useCredits } from "@/lib/create/credits";
import { PIECES, aboutTime, cleanPick, pickCost, pickSummary, pickedKinds, type PieceQuality } from "@/lib/create/pieces";
import { CreditBadge } from "@/components/credits/credit-badge";
import type { ConceptPart } from "@/lib/create/concept";
import type { RadioPair } from "@/lib/spec/facts";
import type { ResolvedSpec, SpecEdits } from "@/lib/spec/types";
import {
  buildHolds,
  linksFor,
  peersOf,
  productIdOf,
  productNameOf as sharedProductNameOf,
  projectState,
} from "@/lib/create/project-state";
import {
  ADD_PRODUCT_ID,
  ARRIVAL_RING,
  BUILD_ACTION_ID,
  BUILD_REVIEW_ID,
  CREDITS_NOTICE_ID,
  SETUP_QUESTION_ID,
  productCardId,
  scrollWithin,
} from "./anchors";
import { useMinuteClock } from "./build-status";
import { OUTLINE_BUTTON, OUTLINE_BUTTON_OFF } from "./buttons";
import { ImageTurn } from "./image-turn";
import { SetupTurn, type SetupProject } from "./setup-turn";
import { ReviewOutputs } from "./review-outputs";
import { SpecFacts } from "./spec-panel";
import { relativeLabel } from "./use-clock";

// Label every concept by its lineage, not by its position: a fresh take
// counts up ("1", "2", …) and a refine hangs off the concept it evolves
// ("1.1", "1.2"), which is how the user talks about them — "the second
// try at the first idea". A refine whose parent is gone (older stored
// chats) reads as a fresh one rather than pointing at nothing.
export function conceptLabels(turns: ChatTurn[]): Map<string, string> {
  const out = new Map<string, string>();
  const children = new Map<string, number>();
  let fresh = 0;
  for (const t of turns) {
    if (t.role !== "assistant") continue;
    const parentId = t.kind === "refine" ? t.parentTurnId : undefined;
    const parentLabel = parentId ? out.get(parentId) : undefined;
    if (parentId && parentLabel) {
      const k = (children.get(parentId) ?? 0) + 1;
      children.set(parentId, k);
      out.set(t.id, `${parentLabel}.${k}`);
      continue;
    }
    fresh += 1;
    out.set(t.id, String(fresh));
  }
  return out;
}

/** A wrapper a jump lands on: clear of the canvas's top edge, no outline
 *  when script focuses it (it is not a control), and the arrival ring, drawn
 *  round the card inside it. */
const LANDING = `scroll-mt-8 rounded-2xl outline-none transition-shadow duration-normal ease-decelerate motion-reduce:transition-none ${ARRIVAL_RING}`;
/** The same, for a place with no edge of its own (the question, the add
 *  row): the ring stands off it in the page's colour rather than touching
 *  its words and buttons. */
const LANDING_BARE = `${LANDING} data-[arrived=true]:ring-offset-8 data-[arrived=true]:ring-offset-bg-page`;

export function ChatThread({
  chat,
  regeneratingFrom,
  preparingTurnId,
  projects,
  onAnswerSetup,
  projectName = "",
  onRegenerateAt,
  onBuild,
  onRefineTurn,
  onAddProduct,
  onAddNamedProduct,
  onRemoveProduct,
  onRestoreProduct,
  onToggleInBuild,
  job,
  focusedProduct,
  onFocusProduct,
  specSheetFor,
  specDocked = false,
  onOpenSpec,
  // The What to build panel is hidden (owner, 2026-11-01):
  // piecesFor,
  // onOpenPieces,
  onPieceQuality,
  onFocusSpec,
  onSpecChange,
  rereading,
  onRereadConcept,
}: {
  projects: SetupProject[];
  onAnswerSetup: (turnId: string, answer: SetupAnswer) => void;
  chat: ChatSession;
  /** The project's name — typed at the question, or the existing project
   *  picked there. The rail and the review card use the same one. */
  projectName?: string;
  // Turns whose Regenerate is still rendering its fresh take — the
  // orchestrator owns the child→source link, the card only reads it.
  regeneratingFrom?: ReadonlySet<string>;
  /** The turn whose build is waiting on the model calls that have to answer
   *  before the gate can open. */
  preparingTurnId?: string | null;
  onRegenerateAt: (sourcePrompt: string, sourceTurnId: string) => void;
  /** Build what is on the canvas, starting from the primary's concept. */
  onBuild: (turnId: string) => void;
  onRefineTurn: (turnId: string) => void;
  /** Take up a product the maker passed over at the question. */
  onAddProduct: (companionId: string) => void;
  /** A product nobody offered, named by the maker — drawn as its own
   *  concept (one credit) and added to the project. */
  onAddNamedProduct: (name: string) => void;
  /** Out of the project; its concepts stay, so Restore is free. */
  onRemoveProduct: (companionId: string) => void;
  onRestoreProduct: (companionId: string) => void;
  /** In or out of the next build, for a product that stays in the project. */
  onToggleInBuild: (companionId: string) => void;
  /** The build this chat started, once it has one. The canvas leads with the
   *  build's own surface then — the deliverables arriving one by one —
   *  rather than sending the maker to a page of its own. */
  job?: BuildJob | null;
  /** Which product the chat is looking at, shared with the rail and the
   *  composer so all three name the same thing. */
  focusedProduct?: string;
  onFocusProduct?: (productId: string) => void;
  /** The product the spec sheet is showing — the selected one, while the
   *  sheet is open. The sheet itself sits beside the canvas (concept-chat). */
  specSheetFor?: string | null;
  /** The sheet opens docked beside the canvas rather than over it. */
  specDocked?: boolean;
  /** Selects this product and opens its spec sheet — the card's Edit spec. */
  onOpenSpec?: (productId: string) => void;
  // Hidden with the What to build panel (owner, 2026-11-01):
  // /** The product the What to build panel is open on (pieces-sheet.tsx). */
  // piecesFor?: string | null;
  // /** Opens a product's What to build panel — the card's, and the Build
  //  *  line's, Edit. */
  // onOpenPieces?: (productId: string) => void;
  /** Sets a product's Quality — the card's Quality menu, in Edit's place. */
  onPieceQuality?: (productId: string, quality: PieceQuality) => void;
  /** Opens a product's spec sheet with the keyboard in its size — the Build
   *  line's way to a size that can't be built. */
  onFocusSpec?: (productId: string) => void;
  onSpecChange?: (productId: string, edits: SpecEdits) => void;
  /** Turns whose concept is being read again right now. */
  rereading?: ReadonlySet<string>;
  /** Read a turn's concept again — offered on a card showing the stand-in. */
  onRereadConcept?: (turnId: string) => void;
}) {
  // One label per concept, so a card, its breadcrumb and the editor all
  // name the same thing.
  const labels = React.useMemo(() => conceptLabels(chat.turns), [chat.turns]);

  // Scroll to the newest turn when one ARRIVES, so a new drawing is in view.
  // Not on opening the chat: that scrolled to the foot of the canvas and cut
  // off the tops of the first cards, on a page the maker had just come back
  // to read from the top.
  const endRef = React.useRef<HTMLDivElement>(null);
  const seenTurns = React.useRef(chat.turns.length);
  React.useEffect(() => {
    if (chat.turns.length <= seenTurns.current) {
      seenTurns.current = chat.turns.length;
      return;
    }
    seenTurns.current = chat.turns.length;
    // The canvas alone scrolls — scrollIntoView moved the page's shell too.
    if (endRef.current) scrollWithin(endRef.current, "end", "smooth");
  }, [chat.turns.length]);

  // The canvas shows the CURRENT state of the build, not its history: one
  // card per product, each the latest concept for it. Every refine used to
  // stack another card here, so a two-product build with a few refines
  // became a column nobody could see the shape of. The history is not
  // lost — the rail beside this records every render as it happened.
  //
  // This is the one project model the rail reads too (project-state.ts) —
  // so the canvas and the rail can't work out two different answers to
  // "what changed since the build" or "what doesn't fit" from the same chat.
  const state = React.useMemo(() => projectState(chat, job), [chat, job]);
  // The products that work together, read once for every card's radio fact.
  const peers = React.useMemo(() => peersOf(state), [state]);
  const {
    setup,
    answer,
    products,
    leftOut,
    selected,
    concepts,
    parts,
    specs,
    locked,
    specBlock,
    inBuild,
    conceptChanged,
    specChanged,
    changedSinceBuild,
    available,
    removed,
    allReady,
    failedChoice,
    picks,
    seconds,
    emptyPick,
  } = state;

  // Every card is titled with the product it is a drawing of — the name the
  // question gave it, which is the name the rail and the composer use too.
  const productNameOf = (t: Extract<ChatTurn, { role: "assistant" }>) =>
    sharedProductNameOf(setup, t);

  const buildable = products.find(
    (t) => t.status === "ready" && !t.companionOf,
  );
  const offerBuild = !!buildable && (!job || changedSinceBuild);

  // Once the build holds its concepts, the canvas shows what it was made
  // from — the build's own products, each with the drawing it booked, its
  // prompt and the spec it was booked with — and nothing that changes them.
  const held = buildHolds(job);
  const builtFrom: BuiltConcept[] = held
    ? productsOf(job).map((p) => {
        // The card's turn while its latest concept is the one booked; else
        // the turn that drew the booked image (a chat refined after its
        // build, from before the concepts were held).
        const turn =
          products.find((t) => locked.get(t.id)?.id === p.id) ??
          [...chat.turns]
            .reverse()
            .find(
              (t): t is Extract<ChatTurn, { role: "assistant" }> =>
                t.role === "assistant" && !!p.conceptImageUrl && t.imageUrl === p.conceptImageUrl,
            );
        const own = !!turn && locked.has(turn.id);
        return {
          productId: p.id,
          name: (turn && productNameOf(turn)) || p.name || p.title,
          conceptLabel: turn ? labels.get(turn.id) : undefined,
          ts: turn?.ts,
          imageUrl: p.conceptImageUrl || turn?.imageUrl,
          prompt: turn?.prompt || p.conceptPrompt || "",
          spec: own ? (specs.get(turn.id) ?? null) : (p.spec ?? null),
          parts: own ? (parts.get(turn.id) ?? p.parts) : p.parts,
          pairs: linksFor(peers, p.id).filter((l) => l.about === "radio"),
          summary: p.summary,
        };
      })
    : [];

  // The credit gate is explained ONCE, beside the one build action — every
  // reason it is off is the same reason. The rendered balance, not
  // canAfford(): the provider refreshes that ref in its own effect, which
  // runs after ours, so it reads a render behind here.
  const { hydrated: creditsHydrated, balance } = useCredits();
  const cost = state.cost;
  const shortForRender = creditsHydrated && balance < CONCEPT_COST;

  // Top-aligned: a stand-in line or a size that doesn't fit makes one card
  // a line taller, and stretched rows gave its neighbour a void under its
  // buttons. The spec itself opens in a sheet, so no card grows for it. A
  // column is 320 px, or the whole canvas where the canvas is narrower —
  // which is only a phone's now: wherever the page has no room for the rail
  // and a column beside it, it shows its tabs (concept-chat.tsx
  // useRoomToSplit). There a fixed 320 px column scrolled sideways.
  const conceptGrid = (
    <div className="grid w-full grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] items-start gap-10">
      {products.map((turn) => (
        <ImageTurn
          key={turn.id}
          turn={turn}
          conceptLabel={labels.get(turn.id) ?? "1"}
          parentConceptLabel={
            turn.kind === "refine" && turn.parentTurnId
              ? labels.get(turn.parentTurnId)
              : undefined
          }
          productName={productNameOf(turn)}
          // With one card there is nothing to tell it from.
          focused={products.length > 1 && productIdOf(turn) === focusedProduct}
          inBuild={!!job && inBuild(turn)}
          regenerating={regeneratingFrom?.has(turn.id) ?? false}
          onRegenerate={() => onRegenerateAt(turn.prompt, turn.id)}
          onRefine={() => onRefineTurn(turn.id)}
          // A project of one has nothing to choose between, and a chat from
          // before the setup question has no answer to record the choice in.
          buildChoice={
            answer && products.length > 1
              ? turn.companionOf
                ? {
                    included: !leftOut.has(turn.companionOf),
                    onToggle: () => onToggleInBuild(turn.companionOf!),
                  }
                : { included: true, locked: true }
              : undefined
          }
          spec={
            turn.status === "ready"
              ? {
                  productId: productIdOf(turn),
                  spec: specs.get(turn.id) ?? null,
                  // As edited on the sheet — the parts the build will use.
                  parts: parts.get(turn.id) ?? [],
                  pairs: linksFor(peers, productIdOf(turn)).filter((l) => l.about === "radio"),
                  fallback: !!concepts.get(turn.id)?.fallback,
                  rereading: rereading?.has(turn.id) ?? false,
                  onReread:
                    concepts.get(turn.id)?.fallback && onRereadConcept
                      ? () => onRereadConcept(turn.id)
                      : undefined,
                  open: specSheetFor === productIdOf(turn),
                  docked: specDocked,
                  onOpen: () => onOpenSpec?.(productIdOf(turn)),
                  // A built product's spec is what was built: View spec.
                  editable: !!answer && !!onSpecChange && !locked.has(turn.id),
                }
              : undefined
          }
          pieces={
            turn.status === "ready" && answer && onPieceQuality
              ? {
                  productId: productIdOf(turn),
                  productName: productNameOf(turn) ?? `Concept ${labels.get(turn.id) ?? "1"}`,
                  pick: picks.get(productIdOf(turn)) ?? cleanPick(undefined, chat.quality),
                  onQuality: (q) => onPieceQuality(productIdOf(turn), q),
                  // open: piecesFor === productIdOf(turn),
                  // docked: specDocked,
                  // onEdit: () => onOpenPieces(productIdOf(turn)),
                }
              : undefined
          }
          onRemove={
            answer && turn.companionOf
              ? () => {
                  if (focusedProduct === turn.companionOf) onFocusProduct?.("primary");
                  onRemoveProduct(turn.companionOf!);
                }
              : undefined
          }
        />
      ))}
    </div>
  );

  return (
    <div aria-label="Concepts" className="flex flex-col items-start gap-12">
      {/* The questions, while they are still questions. Once they are
          answered the rail carries the decision, and a read-back of it at the
          top of the canvas says the same thing twice in the same eyeful. */}
      {setup?.role === "setup" && setup.status !== "answered" && (
        // The Tour Guide's first chat tip waits for the questions themselves, not the loading card.
        <div
          id={SETUP_QUESTION_ID}
          data-tour={setup.status === "asking" ? "chat-question" : undefined}
          tabIndex={-1}
          className={`w-full max-w-[640px] ${LANDING_BARE}`}
        >
          <SetupTurn
            prompt={setup.prompt}
            status={setup.status}
            companions={setup.companions}
            productName={setup.productName}
            productSummary={setup.productSummary}
            answer={setup.answer}
            projects={projects}
            onAnswer={(a) => onAnswerSetup(setup.id, a)}
          />
        </div>
      )}

      {/* Once a build exists it leads the canvas: its products as tabs, each
          deliverable as a tab under them, filling in as they land. */}
      {job && (
        <div id={BUILD_REVIEW_ID} tabIndex={-1} className={`w-full ${LANDING}`}>
          <ReviewOutputs
            job={job}
            productId={focusedProduct}
            onProductChange={onFocusProduct}
            projectName={projectName}
          />
        </div>
      )}

      {/* One product is one 640 px card, so its section is that wide too —
          the build action used to sit at the far edge of a 1000 px canvas,
          a long way from the card it builds. Several products take the width. */}
      {held && builtFrom.length > 0 && (
        <section aria-labelledby="built-from-title" className="flex w-full flex-col items-start gap-10">
          <header className="flex flex-col gap-1">
            <h2 id="built-from-title" className="text-lg font-semibold text-text-primary">
              Concepts
            </h2>
            <p className="text-sm text-text-tertiary">
              This build was made from {builtFrom.length === 1 ? "this concept" : "these concepts"}. They&apos;re
              fixed now — a change to the product is made in its editor.
            </p>
          </header>
          <BuiltFrom items={builtFrom} />
        </section>
      )}

      {!held && products.length > 0 && (
        <div
          className={[
            "flex w-full flex-col items-start gap-12",
            products.length === 1 ? "max-w-[640px]" : "",
          ].join(" ")}
        >
          {job ? (
            <header className="flex flex-col gap-1">
              <h2 className="text-lg font-semibold text-text-primary">
                Concepts
              </h2>
              <p className="text-sm text-text-tertiary">
                {conceptChanged
                  ? "Changed since this build — build again to carry the change into the deliverables."
                  : specChanged
                    ? "Spec changed since this build — building again makes a new version."
                    : "The build didn't go through, so these concepts are open again."}
              </p>
            </header>
          ) : (
            projectName && (
              <header className="flex flex-col gap-1">
                {/* The rail's header already carries the project's name as
                    its h2; here it heads the concepts, as "Concepts" does
                    once a build exists — so the outline isn't the same name
                    twice. */}
                <h2 className="text-lg font-semibold text-text-primary">
                  <span className="sr-only">Concepts — </span>
                  {projectName}
                </h2>
                <p className="text-sm text-text-tertiary">
                  {products.length} product{products.length === 1 ? "" : "s"} in
                  this project
                </p>
              </header>
            )
          )}

          {conceptGrid}

          {/* Figma-less, the maker's own ask: what is missing is added here,
              beside what it joins — a name typed and drawn, a product the
              classifier offered and was passed over, or one taken out and
              wanted back. The composer still reads "add a charger" too;
              this is the place to do it without phrasing a sentence. */}
          {answer && (
            <AddProductSection
              existing={products.map((t) => productNameOf(t) ?? "")}
              available={available}
              removed={removed}
              shortForRender={shortForRender}
              onAddOffered={onAddProduct}
              onRestore={onRestoreProduct}
              onAddNamed={onAddNamedProduct}
            />
          )}

          {offerBuild && buildable && (
            <BuildAction
              products={selected.length}
              total={products.length}
              cost={cost}
              again={!!job}
              allReady={allReady}
              failedName={failedChoice ? productNameOf(failedChoice) ?? "One product" : undefined}
              preparing={preparingTurnId === buildable.id}
              specBlock={specBlock ? productNameOf(specBlock) ?? "One product" : undefined}
              emptyName={emptyPick ? productNameOf(emptyPick) ?? "One product" : undefined}
              seconds={seconds}
              lines={
                answer
                  ? selected.map((t) => {
                      const pick = picks.get(productIdOf(t)) ?? cleanPick(undefined);
                      const kinds = pickedKinds(pick).filter((k) => k !== "parts");
                      return {
                        productId: productIdOf(t),
                        name: productNameOf(t) ?? `Concept ${labels.get(t.id) ?? "1"}`,
                        summary: pickSummary(pick),
                        detail: kinds.length ? kinds.map((k) => PIECES[k].name).join(" · ") : "nothing picked",
                        credits: pickCost(pick),
                        // Edit → the What to build panel, hidden (owner, 2026-11-01):
                        // onEdit: onOpenPieces ? () => onOpenPieces(productIdOf(t)) : undefined,
                      };
                    })
                  : []
              }
              onBuild={() =>
                specBlock ? onFocusSpec?.(productIdOf(specBlock)) : onBuild(buildable.id)
              }
            />
          )}
        </div>
      )}
      <div ref={endRef} />
    </div>
  );
}

/** One built product's concept, as the build booked it. */
export type BuiltConcept = {
  productId: string;
  name: string;
  conceptLabel?: string;
  ts?: number;
  imageUrl?: string;
  prompt: string;
  /** The spec it was booked with — null for a build from before products
   *  had one, which says its parts line instead. */
  spec: ResolvedSpec | null;
  parts: ConceptPart[];
  pairs: RadioPair[];
  summary?: string;
};

/** What the build was made from: one quiet row per product — the picture,
 *  the product, the prompt it was drawn from and the short spec it was built
 *  with. A record, not a workspace: no tick, no remove, no Refine, no
 *  Regenerate, no spec button — the build above is the thing to look at, and
 *  the rail's row opens the full spec. */
export function BuiltFrom({ items, showPrompt = true }: { items: BuiltConcept[]; showPrompt?: boolean }) {
  return (
    <ul
      role="list"
      className="grid w-full grid-cols-[repeat(auto-fill,minmax(min(440px,100%),1fr))] items-start gap-8"
    >
      {items.map((c) => (
        <li key={c.productId} className="min-w-0">
          <BuiltConceptCard concept={c} showPrompt={showPrompt} />
        </li>
      ))}
    </ul>
  );
}

/** Side by side where the card has room for both — the picture at a fixed
 *  200 px and the words beside it — and stacked where it doesn't. The card
 *  is the container, so a docked sheet's narrow column stacks it too. The
 *  variants are written out whole: Tailwind only finds a class it can read. */
/** `showPrompt` off where the idea is already said beside the card (the AI workspace's conversation). */
function BuiltConceptCard({ concept: c, showPrompt }: { concept: BuiltConcept; showPrompt: boolean }) {
  const [imgOk, setImgOk] = React.useState(true);
  // Re-read on the minute clock, so "just now" does not stay "just now".
  const now = useMinuteClock();
  const meta = [c.conceptLabel ? `Concept ${c.conceptLabel}` : null, c.ts ? relativeLabel(c.ts, now) : null]
    .filter(Boolean)
    .join(" · ");
  const name = c.conceptLabel ? `${c.name}, concept ${c.conceptLabel}` : c.name;
  return (
    // The rail's jumps to a product's card land here once it is built.
    <article
      id={productCardId(c.productId)}
      tabIndex={-1}
      aria-label={name}
      className={`[container-type:inline-size] rounded-2xl border border-solid border-border bg-bg-surface p-6 ${LANDING}`}
    >
      <div className="flex flex-col gap-6 [@container(min-width:420px)]:flex-row [@container(min-width:420px)]:gap-8">
        {c.imageUrl && imgOk ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={c.imageUrl}
            alt={`${name}: ${c.prompt}`}
            loading="lazy"
            onError={() => setImgOk(false)}
            className="aspect-[16/10] w-full shrink-0 rounded-xl bg-bg-subtle object-cover [@container(min-width:420px)]:w-[200px]"
          />
        ) : (
          <div
            className="flex aspect-[16/10] w-full shrink-0 items-center justify-center rounded-xl bg-bg-surface-raised px-6 text-center text-sm text-text-tertiary [@container(min-width:420px)]:w-[200px]"
          >
            {c.imageUrl ? "Couldn't load this image." : "No image"}
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-5 py-1">
          <div className="flex min-w-0 flex-col gap-1">
            <h3 className="truncate text-md font-semibold text-text-primary">{c.name}</h3>
            {meta && <p className="truncate text-sm text-text-tertiary">{meta}</p>}
          </div>
          {showPrompt && c.prompt && (
            <p title={c.prompt} className="line-clamp-2 text-sm text-text-tertiary">
              <span className="font-semibold text-text-secondary">Prompt: </span>
              {c.prompt}
            </p>
          )}
          {c.spec ? (
            <div className="flex min-w-0 flex-col gap-2">
              <h4 className="text-sm text-text-tertiary">What was built</h4>
              <SpecFacts spec={c.spec} parts={c.parts} pairs={c.pairs} />
            </div>
          ) : c.summary ? (
            <div className="flex min-w-0 flex-col gap-2">
              <h4 className="text-sm text-text-tertiary">What was built</h4>
              <p className="line-clamp-2 text-sm text-text-primary">{c.summary}</p>
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}

/** The one decision the canvas offers: build what is on it. Held back until
 *  every product has a concept, because a build books a job per product and
 *  a product with nothing drawn has nothing to build from. */
function BuildAction({
  products,
  total,
  cost,
  again,
  allReady,
  failedName,
  preparing,
  specBlock,
  emptyName,
  seconds,
  lines,
  onBuild,
}: {
  /** The products this build takes. */
  products: number;
  /** Every product in the project, ticked or not. */
  total: number;
  cost: number;
  /** A build exists and a concept has changed since — this books the next. */
  again: boolean;
  allReady: boolean;
  /** A chosen product whose concept failed — it holds the build until it is
   *  drawn again, left out or removed. */
  failedName?: string;
  preparing: boolean;
  /** A chosen product whose size its parts can't fit. The button stays live
   *  and opens that product's spec sheet at Length instead of the gate. */
  specBlock?: string;
  /** A chosen product with nothing picked in What to build — it holds the
   *  build until a piece is picked or it is left out. */
  emptyName?: string;
  /** About how long the build takes, in seconds. */
  seconds: number;
  /** Each chosen product: what it gets and costs, with Edit to its What to
   *  build panel (owner, 2026-10-22). */
  lines: {
    productId: string;
    name: string;
    summary: string;
    detail: string;
    credits: number;
    onEdit?: () => void;
  }[];
  onBuild: () => void;
}) {
  const { hydrated, balance } = useCredits();
  const short = hydrated && balance < cost;
  // Short of credits with everything drawn (owner, 2026-11-08 — no warning box hung
  // under the bar): Buy credits becomes the bar's one filled button, beside Build
  // off, and one line in the bar says what's missing and offers the next plan up.
  const shortRow = short && allReady && !preparing;
  // Preparing is busy, not disabled: a disabled button drops focus to <body>,
  // so the gate that opens next had nowhere to hand focus back to.
  const blocked = short || !allReady || !!emptyName;
  const reason = short
    ? `Not enough credits — this build costs ${cost}, you have ${balance}`
    : failedName
      ? `${failedName}'s concept didn't come through — try it again, or leave it out of this build`
      : !allReady
        ? "One of the concepts is still drawing"
        : specBlock
          ? `${specBlock} doesn't fit the size you set — fix it, or build it as Draft`
          : emptyName
            ? `${emptyName} has nothing picked to build — pick a piece in What to build, or leave it out`
            : undefined;
  const label = again
    ? "Build again"
    : products === 1
      ? "Build this product"
      : `Build ${products} products`;
  return (
    <div className="flex w-full flex-wrap items-center gap-6 border-t border-solid border-border pt-10">
      {/* What each product gets, before the one button that builds them all. */}
      {lines.length > 0 && (
        <ul role="list" aria-label="What each product gets" className="flex w-full flex-col gap-4">
          {lines.map((l) => (
            <li key={l.productId} className="flex flex-wrap items-baseline gap-x-6 gap-y-1 text-sm">
              <span className="min-w-[160px] font-semibold text-text-primary">{l.name}</span>
              <span className="min-w-0 flex-1 text-text-secondary">
                {l.summary} — {l.detail}
              </span>
              <CreditBadge credits={l.credits} className="self-center" />
              {l.onEdit && (
                <button
                  type="button"
                  onClick={l.onEdit}
                  aria-label={`Edit what to build for ${l.name}`}
                  className="inline-flex min-h-[24px] items-center rounded-sm px-1 font-semibold text-text-brand outline-none hover:underline focus-visible:ring-2 focus-visible:ring-border-focus"
                >
                  Edit
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="text-sm text-text-secondary">
        {allReady
          ? `${products < total ? `${products} of ${total}` : products} product${
              (products < total ? total : products) === 1 ? "" : "s"
            } · ${aboutTime(seconds)}`
          : failedName
            ? "A chosen concept didn't come through"
            : "Waiting for every concept to land"}
      </p>
      {/* The bar's actions stay together; on a phone they stack full width, the filled one first. */}
      <div className="ml-auto flex items-center gap-6 max-md:w-full max-md:flex-col-reverse max-md:items-stretch max-md:[&>*]:ml-0 max-md:[&>*]:justify-center">
      {/* Busy looks like the gate's own busy: the brand fill, dimmed, turning
          — not a grey that reads as disabled while the work is under way. */}
      <button
        id={BUILD_ACTION_ID}
        data-tour="chat-build"
        type="button"
        data-testid="build-action"
        onClick={preparing ? undefined : onBuild}
        disabled={blocked}
        aria-disabled={blocked || preparing}
        aria-busy={preparing}
        title={reason}
        className={[
          "scroll-mt-8",
          preparing
            ? "ml-auto inline-flex h-[40px] cursor-wait items-center gap-4 rounded-lg bg-bg-brand px-8 text-md font-semibold text-text-on-brand opacity-[var(--opacity-overlay)]"
            : blocked
              ? "ml-auto inline-flex h-[40px] cursor-not-allowed items-center gap-4 rounded-lg bg-bg-subtle px-8 text-md font-semibold text-text-disabled"
              : `ml-auto inline-flex h-[40px] items-center gap-4 rounded-lg bg-bg-brand px-8 text-md font-semibold text-text-on-brand outline-none transition-[color,background-color,box-shadow] duration-fast motion-reduce:transition-none hover:bg-bg-brand-hover focus-visible:ring-2 focus-visible:ring-border-focus ${ARRIVAL_RING}`,
        ].join(" ")}
      >
        {preparing && (
          <span aria-hidden className="inline-flex motion-safe:animate-spin">
            <Icon icon={Refresh01Icon} size={16} />
          </span>
        )}
        {preparing ? "Preparing the build…" : specBlock ? `Fix ${specBlock}'s size` : label}
        {/* The build's price, on the button that pays it. */}
        {!preparing && !specBlock && allReady && <CreditBadge credits={cost} onBrand={!blocked} />}
      </button>
      {shortRow && (
        // The rail's "Buy credits to build" lands here (CREDITS_NOTICE_ID).
        <BuyCreditsButton
          id={CREDITS_NOTICE_ID}
          need={cost}
          className={cn(buttonVariants({ hierarchy: "primary", size: "lg" }), "scroll-mt-8", ARRIVAL_RING)}
        >
          Buy credits
        </BuyCreditsButton>
      )}
      </div>
      {shortRow ? (
        <div role="status" className="flex w-full flex-wrap items-center justify-between gap-x-8 gap-y-3">
          <p className="flex items-center gap-4 text-md leading-md text-text-primary">
            <span aria-hidden className="inline-flex shrink-0 text-[color:var(--color-icon-warning)]">
              <Icon icon={Alert02Icon} size={16} />
            </span>
            This build costs {cost} credits. You have {balance}, so {cost - balance} more.
          </p>
          <PlanPitchLine />
        </div>
      ) : (
        // The reason a disabled button is off, where the keyboard and a touch
        // screen can reach it — a title on a disabled button reaches neither.
        reason &&
        !preparing && <p className="w-full text-right text-sm text-text-tertiary">{reason}</p>
      )}
    </div>
  );
}

/** Grows or restores the project, right under the products it adds to —
 *  one quiet row, in the cards' own button family, so the build below stays
 *  the only filled button on the canvas. "Add a product" opens a name field
 *  in place; the classifier's passed-over offers and the products taken out
 *  sit beside it as chips. A typed name already here says so; one that was
 *  offered, or removed, takes that product instead of drawing a twin. */
function AddProductSection({
  existing,
  available,
  removed,
  shortForRender,
  onAddOffered,
  onRestore,
  onAddNamed,
}: {
  existing: string[];
  available: { id: string; name: string; why: string }[];
  removed: { id: string; name: string; why: string }[];
  shortForRender: boolean;
  onAddOffered: (id: string) => void;
  onRestore: (id: string) => void;
  onAddNamed: (name: string) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [note, setNote] = React.useState("");
  const inputRef = React.useRef<HTMLInputElement>(null);
  const openerRef = React.useRef<HTMLButtonElement>(null);
  const wasOpen = React.useRef(false);
  React.useEffect(() => {
    if (open) inputRef.current?.focus();
    else if (wasOpen.current) openerRef.current?.focus();
    wasOpen.current = open;
  }, [open]);

  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const trimmed = name.trim().replace(/\s+/g, " ").slice(0, 48);
  const offered = trimmed ? available.find((a) => same(a.name, trimmed)) : undefined;
  const wasRemoved = trimmed ? removed.find((r) => same(r.name, trimmed)) : undefined;
  const costs = !wasRemoved;
  const noCredits = `Not enough credits — a concept render costs ${CONCEPT_COST}`;

  const close = () => {
    setOpen(false);
    setName("");
    setNote("");
  };
  const submit = () => {
    if (!trimmed) return;
    const twin = existing.find((n) => same(n, trimmed));
    if (twin) {
      setNote(`${twin} is already in this project.`);
      return;
    }
    if (wasRemoved) onRestore(wasRemoved.id);
    else if (shortForRender) return;
    else if (offered) onAddOffered(offered.id);
    else onAddNamed(trimmed);
    close();
  };

  const chip =
    "inline-flex h-[32px] items-center gap-3 rounded-lg border border-solid border-border bg-bg-surface px-5 text-sm font-medium text-text-secondary outline-none transition-colors duration-fast hover:border-border-strong hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus disabled:cursor-not-allowed disabled:bg-bg-subtle disabled:text-text-disabled disabled:hover:border-border";

  const suggested = available.length > 0 && (
    <div className="flex flex-wrap items-center gap-4">
      <span className="text-sm text-text-tertiary">Suggested · {CONCEPT_COST} credits each</span>
      {available.map((a) => (
        <button
          key={a.id}
          type="button"
          data-testid="available-product"
          onClick={() => onAddOffered(a.id)}
          disabled={shortForRender}
          aria-label={`Add ${a.name} — ${CONCEPT_COST} credits. ${a.why}`}
          title={shortForRender ? noCredits : a.why}
          className={chip}
        >
          <Icon icon={Add01Icon} size={14} />
          {a.name}
        </button>
      ))}
    </div>
  );

  return (
    <section
      id={ADD_PRODUCT_ID}
      tabIndex={-1}
      aria-label="Add a product"
      className={`flex w-full flex-col gap-6 ${LANDING_BARE}`}
    >
      {open ? (
        <form
          className="flex w-full max-w-[640px] flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <div className="flex items-center gap-4">
            <div className="min-w-0 flex-1">
              <label htmlFor="add-product-name" className="sr-only">
                Product name
              </label>
              <TextInput
                id="add-product-name"
                ref={inputRef}
                value={name}
                onValueChange={(v) => {
                  setName(v);
                  setNote("");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.preventDefault();
                    close();
                  }
                }}
                placeholder="Name a product — e.g. Charging dock"
                maxLength={48}
                aria-describedby="add-product-note"
              />
            </div>
            <button
              type="submit"
              disabled={!trimmed || (costs && shortForRender)}
              title={costs && shortForRender ? noCredits : undefined}
              className={!trimmed || (costs && shortForRender) ? OUTLINE_BUTTON_OFF : OUTLINE_BUTTON}
            >
              {wasRemoved ? (
                <>
                  <Icon icon={Undo02Icon} size={14} />
                  Restore · free
                </>
              ) : (
                <>
                  <Icon icon={Add01Icon} size={14} />
                  Add · {CONCEPT_COST} credits
                </>
              )}
            </button>
            <button
              type="button"
              onClick={close}
              className="inline-flex h-[36px] items-center rounded-lg px-5 text-sm font-medium text-text-tertiary outline-none transition-colors duration-fast hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus"
            >
              Cancel
            </button>
          </div>
          <p id="add-product-note" role="status" className="px-1 text-sm text-text-tertiary">
            {note ||
              (wasRemoved
                ? `${wasRemoved.name} was removed — its concept is kept, so putting it back is free.`
                : costs && shortForRender
                  ? `${noCredits}.`
                  : "Drawn as its own concept, then it joins the next build.")}
          </p>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-x-10 gap-y-5">
          <button
            ref={openerRef}
            type="button"
            onClick={() => setOpen(true)}
            className={OUTLINE_BUTTON}
          >
            <Icon icon={Add01Icon} size={16} />
            Add a product
          </button>
          {suggested}
        </div>
      )}
      {open && suggested}

      {removed.length > 0 && (
        <div className="flex flex-wrap items-center gap-4">
          <span className="text-sm text-text-tertiary">Removed · restore free</span>
          {removed.map((r) => (
            <button
              key={r.id}
              type="button"
              data-testid="removed-product"
              onClick={() => onRestore(r.id)}
              aria-label={`Restore ${r.name} — free, its concept is kept`}
              title="Put it back — its concept is kept, nothing is drawn or charged"
              className={chip}
            >
              <Icon icon={Undo02Icon} size={14} />
              {r.name}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

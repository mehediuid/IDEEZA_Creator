"use client";

// What a concept card says it will build (docs/superpowers/specs/2026-09-25-
// product-spec-sheet-design.md): a section titled "Spec" with Edit spec
// beside the title (owner, 2026-10-22), and under it up to four facts chosen
// by what this product is (lib/spec/facts.ts) — size first. Two lines on
// most cards, three when a companion's name is long: a fact never breaks
// inside, and one wider than the card ends in an ellipsis, so no fact takes
// more than a line. Edit spec opens the spec sheet (spec-sheet.tsx), the free
// way to change a product; the sheet sits over the page or docks beside it,
// so no card changes height. A size the parts can't fit says so here, on the
// size itself, before anything is paid. Once the product is built the button
// reads View spec: its sheet shows what was built. What the build makes of
// the product is the next section on the card (pieces-card.tsx).

import * as React from "react";
import { PencilEdit02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import type { ConceptPart } from "@/lib/create/concept";
import { cardFacts } from "@/lib/spec/format";
import type { RadioPair } from "@/lib/spec/facts";
import type { ResolvedSpec } from "@/lib/spec/types";
import { CreditBadge } from "@/components/credits/credit-badge";
import { OUTLINE_BUTTON_SM, OUTLINE_BUTTON_SM_OFF } from "./buttons";

/** The sheet's Length field — where the Build line and the rail's size jump
 *  put the keyboard when a size can't be built. */
export const specSizeInputId = (productId: string) => `spec-${productId}-size`;

/** The card's button that opens the sheet, and where closing it lands. */
export const specButtonId = (productId: string) => `spec-${productId}-open`;

/** There is one sheet on the page, whichever card it was opened from. */
export const SPEC_SHEET_ID = "spec-sheet";

/** Read again takes away the button that was pressed, which left the keyboard
 *  on the page's body. Focus goes to the card's spec button instead, once the
 *  new state has rendered. */
const focusSoon = (id: string) =>
  requestAnimationFrame(() => document.getElementById(id)?.focus());

export type SpecCard = {
  productId: string;
  /** Null while the concept's parts are still being read. */
  spec: ResolvedSpec | null;
  parts: ConceptPart[];
  /** The products it talks to over its radio, and whether they still share
   *  one — said in the radio's place, as its rail row says it. */
  pairs?: RadioPair[];
  /** The sheet is open on this product. */
  open: boolean;
  /** The sheet opens as a column beside the canvas, not a dialog — Edit spec
   *  has no popup to announce then. */
  docked?: boolean;
  onOpen: () => void;
  /** False on a chat from before the setup question — it has nowhere to keep
   *  an edit — and on a built product, whose spec is what was built and
   *  changes in the editor: the sheet shows the spec and cannot change it,
   *  so the button reads View spec, and the card's cost line drops "Edit spec
   *  is free". */
  editable: boolean;
  /** The model didn't answer this concept, so the parts are the generic
   *  stand-in — the spec is worked out from them, and the card says so. */
  fallback?: boolean;
  /** A reading of this concept is out now. */
  rereading?: boolean;
  /** Reads this concept again now, instead of waiting for the next visit. */
  onReread?: () => void;
};

export function SpecPanel({ card }: { card: SpecCard }) {
  const { spec, productId } = card;
  const buttonId = specButtonId(productId);
  // Not a named region: four cards made four landmarks named "… spec", one
  // of them the docked sheet's own name. Its heading says what it holds.
  return (
    <section className="flex flex-col gap-2">
      {/* Generic parts shown as this product's would be a claim nobody
          checked — the facts under this line are the stand-in's. Flowing
          text, not a flex row: the sentence wraps on a card, and as a flex
          item it pushed Read again onto a line of its own. Not a live
          region: it mounts with its words, so every stand-in card spoke on
          page load. A Read again that lands is said by the page's one
          announcer instead. */}
      {card.fallback && spec && (
        <p className="pb-2 text-sm text-text-tertiary">
          {card.rereading ? (
            <span className="motion-safe:animate-pulse">Reading again…</span>
          ) : (
            <>
              Stand-in parts — the model didn&apos;t answer, so these are generic.{" "}
              {card.onReread && (
                <button
                  type="button"
                  onClick={() => {
                    card.onReread?.();
                    // The button goes while the reading is out; the spec
                    // button stays through it and whatever comes back.
                    focusSoon(buttonId);
                  }}
                  className="inline-flex min-h-[24px] items-center rounded-sm px-2 align-baseline font-semibold text-text-secondary underline-offset-2 outline-none hover:text-text-primary hover:underline focus-visible:ring-2 focus-visible:ring-border-focus"
                >
                  Read again
                </button>
              )}
            </>
          )}
        </p>
      )}

      {/* The section's title, with the way into the spec sheet beside it
          (owner, 2026-10-22: "Spec", Edit spec on its right). */}
      <div className="flex items-center gap-4">
        <h4 className="min-w-0 flex-1 text-sm font-semibold text-text-secondary">Spec</h4>
        <EditSpecButton card={card} />
      </div>

      {spec ? (
        <SpecFacts spec={spec} parts={card.parts} pairs={card.pairs} />
      ) : (
        <>
          {/* One line the height of a line of facts, so the card doesn't
              jump when the reading lands. */}
          <div aria-hidden className="flex h-[20px] items-center motion-safe:animate-pulse">
            <div className="h-[12px] w-[72%] rounded-sm bg-bg-subtle" />
          </div>
          <p role="status" className="sr-only">
            Working out size and battery…
          </p>
        </>
      )}
    </section>
  );
}

/** The card's three actions share one row, and need 321 px with their icons.
 *  Where the card is narrower — a docked sheet leaves a 320–340 px column —
 *  the icons go and the words stay on one line, rather than Regenerate
 *  wrapping alone under the other two. The row is the container. */
export const CARD_ACTION_ROW = "[container-type:inline-size]";
export const CARD_ACTION_ICON = "[@container(max-width:323px)]:hidden";

/** The card's first action: the sheet, where parts, size and power change
 *  for free. Outline, like Refine and Regenerate beside it — Build stays the
 *  only filled button. While the parts are still being read it holds its
 *  place, off, so the row doesn't shift when the reading lands; the sheet
 *  has nothing to show until then. */
export function EditSpecButton({ card }: { card: SpecCard }) {
  const ready = !!card.spec;
  return (
    <button
      id={specButtonId(card.productId)}
      type="button"
      disabled={!ready}
      // Docked, the sheet is a column of the page, not a popup.
      aria-haspopup={card.docked ? undefined : "dialog"}
      aria-expanded={card.open}
      aria-controls={card.open ? SPEC_SHEET_ID : undefined}
      title={ready ? undefined : "Working out size and battery…"}
      onClick={card.onOpen}
      className={ready ? OUTLINE_BUTTON_SM : OUTLINE_BUTTON_SM_OFF}
    >
      <Icon icon={PencilEdit02Icon} size={14} />
      {card.editable ? "Edit spec" : "View spec"}
      {/* Changing the spec costs nothing — said on the button, beside the
          Refine and Regenerate that cost a credit. */}
      {card.editable && <CreditBadge credits={0} />}
    </button>
  );
}

/** The card's facts on their own — also the built concepts' short spec
 *  (chat-thread.tsx BuiltFrom), which shows them with nothing to press. */
export function SpecFacts({
  spec,
  parts,
  pairs,
}: {
  spec: ResolvedSpec;
  parts: ConceptPart[];
  pairs?: RadioPair[];
}) {
  const facts = cardFacts(spec, parts, pairs);
  // Word and value, run together as text — no borders and no icons: boxes
  // in a card read as things to press, and four of them made every card a
  // panel. Each pair carries its separator in front and the list is pulled
  // left under a clipping box, so whichever pair starts a line — the first,
  // or one that wrapped — shows no dangling "·". A pair never breaks inside,
  // and one wider than the card (a long companion's *Pairs with …*) takes a
  // line of its own and ends in an ellipsis rather than being clipped.
  return (
    <div className="min-w-0 overflow-hidden">
      {/* A list, not a <dl>: "USB powered" and "No electronics" are facts
          with no term to hang them on. */}
      <ul role="list" className="-ml-7 flex flex-wrap text-sm leading-md tabular-nums">
        {facts.map((f) => (
          <li key={f.key} className="relative max-w-full truncate pl-7">
            <span aria-hidden className="absolute left-0 w-[14px] text-center text-text-tertiary">
              ·
            </span>
            {f.label && <span className="text-text-tertiary">{f.label} </span>}
            <span
              className={
                f.tone === "error"
                  ? "font-medium text-text-error"
                  : f.tone === "warn"
                    ? "font-medium text-text-warning"
                    : "text-text-primary"
              }
            >
              {f.value}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

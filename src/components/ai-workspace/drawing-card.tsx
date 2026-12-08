"use client";

// A product's picture in the AI workspace's canvas before its build: while it is drawn, once it didn't come out, and
// once it has landed — one frame for all three (owner 2026-12-08, on the card with a small dot slot beside the name:
// "the text all over it doesn't look good; in Google Flow the card always keeps its size and the animation runs
// inside it, the words lightly on it or under it; this doesn't go with the whole design").
//
// The frame IS the card: the picture's own shape (16:10, as every concept picture), a hairline round it, the reading
// canvas's dot field moving across the whole of it while it draws (reading-field.tsx: rings leave the middle, a few
// dots light on their own, the dots answer the pointer; frames side by side keep their own time). When the picture
// comes it fades in inside the same frame — nothing moves or grows. Under the frame one quiet caption: the name, what
// is going on in a few words, and on the right only what changes (the seconds while it draws, Try again when it
// didn't come out). No spinner: the frame moving says it works. A picture that didn't come out keeps the field at
// rest — nothing is going on — with what happened and what it did to the credits in its middle (nothing is taken: a
// product's credits go when its build starts), and Try again with no price tag.
//
// The old chat page keeps its own cards (create/image-turn.tsx, create/chat-thread.tsx BuiltFrom).

import * as React from "react";
import { Alert02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button } from "@/components/ideeza";
import { ARRIVAL_RING, productCardId, productRetryId } from "@/components/create/anchors";
import { useMinuteClock } from "@/components/create/build-status";
import { elapsedLabel, relativeLabel, useSecondClock } from "@/components/create/use-clock";
import type { ConceptFailReason } from "@/lib/create/history";
import { RENDER_SLOW_MS } from "@/lib/create/render-wait";
import { cn } from "@/lib/utils";
import { DotField } from "./reading-field";

/** What happened, in a line: what it means for the maker, never the provider's words. */
export const DRAW_FAIL: Record<ConceptFailReason, string> = {
  busy: "The free image service was too busy to finish. No credits were used.",
  unreachable: "Couldn't reach the image service. No credits were used.",
  filtered: "Its filter blocked this by mistake. Trying again usually works.",
  storage: "It was drawn but couldn't be kept. No credits were used.",
  "provider-credit": "The image service's account is out of credit. No credits were used.",
  "pool-off": "Pictures are off in Settings › AI & your data.",
  "parent-lost": "The picture it changes is no longer kept.",
  credits: "Your credits ran out before it started. No credits were used.",
  cap: "It would go over your monthly limit. No credits were used.",
};

export const DRAW_FAIL_ANY = "The request didn't reach the image service. No credits were used.";

/** What it is doing: under a minute is usual; past it the free service is busy, and it keeps going. The seconds
 *  sit apart, on the caption's right. */
export function drawingWordsOf(since: number, now: number): string {
  return now - since < RENDER_SLOW_MS ? "Drawing the picture" : "The image service is busy, still drawing";
}

/** Seconds between frames' rings, so a grid of them keeps different time. */
const PHASE_STEP = 0.7;

/** The frame round the picture: the card itself, in the picture's own shape. */
const FRAME =
  "relative isolate flex aspect-[16/10] w-full items-center justify-center overflow-hidden rounded-2xl border border-solid border-border-subtle bg-bg-surface";

export type ConceptFrameState =
  | { kind: "drawing"; since: number }
  | { kind: "failed"; reason?: ConceptFailReason }
  | { kind: "ready"; imageUrl?: string; prompt?: string; label?: string; ts?: number };

export function ConceptFrame({
  productId,
  name,
  state,
  index = 0,
  onRetry,
}: {
  productId: string;
  name: string;
  state: ConceptFrameState;
  /** The frame's place in the grid, for its own time. */
  index?: number;
  onRetry: () => void;
}) {
  const middle = React.useRef<HTMLDivElement>(null);
  const drawing = state.kind === "drawing";
  const failed = state.kind === "failed";
  const now = useSecondClock(drawing);
  const minute = useMinuteClock();
  // Kept per picture, so a picture drawn again fades in again.
  const [shownUrl, setShownUrl] = React.useState<string | null>(null);
  const [brokenUrl, setBrokenUrl] = React.useState<string | null>(null);
  const url = state.kind === "ready" ? (state.imageUrl ?? null) : null;
  const shown = !!url && shownUrl === url;
  const broken = !!url && brokenUrl === url;

  const words =
    state.kind === "drawing"
      ? drawingWordsOf(state.since, now)
      : state.kind === "failed"
        ? "Couldn't draw the picture"
        : [state.label ? `Concept ${state.label}` : null, state.ts ? relativeLabel(state.ts, minute) : null].filter(Boolean).join(" · ");

  return (
    <article
      id={productCardId(productId)}
      tabIndex={-1}
      aria-label={failed ? `${name}: the picture didn't come out` : drawing ? `Drawing ${name}` : name}
      aria-busy={drawing || undefined}
      className={`flex min-w-0 scroll-mt-8 flex-col gap-3 rounded-2xl outline-none data-[arrived=true]:ring-offset-8 data-[arrived=true]:ring-offset-bg-page ${ARRIVAL_RING}`}
    >
      <div className={FRAME}>
        {state.kind === "ready" ? (
          url && !broken ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={url}
              // A picture already in the browser's cache may be there before React listens for it.
              ref={(el) => {
                if (el?.complete && el.naturalWidth > 0 && shownUrl !== url) setShownUrl(url);
              }}
              src={url}
              alt={`${name}: ${state.prompt ?? "concept picture"}`}
              onLoad={() => setShownUrl(url)}
              onError={() => setBrokenUrl(url)}
              className={cn(
                "absolute inset-0 size-full object-cover transition-opacity duration-slow ease-decelerate motion-reduce:transition-none",
                shown ? "opacity-100" : "opacity-0",
              )}
            />
          ) : (
            <p className="px-6 text-center text-sm leading-sm text-text-tertiary">
              {url ? "Couldn't load this picture." : "No picture"}
            </p>
          )
        ) : (
          <>
            {/* Where the picture will be: the field, across the whole frame. */}
            <DotField around={middle} phase={index * PHASE_STEP} rest={failed} />
            <div ref={middle} className="relative flex max-w-[280px] flex-col items-center gap-2 px-6 text-center">
              {state.kind === "failed" && (
                <>
                  <span className="text-[color:var(--color-icon-error)]">
                    <Icon icon={Alert02Icon} size={20} />
                  </span>
                  <p className="text-sm leading-sm text-text-tertiary">{state.reason ? DRAW_FAIL[state.reason] : DRAW_FAIL_ANY}</p>
                </>
              )}
            </div>
          </>
        )}
      </div>

      {/* The caption: the name and what is going on; on the right only what changes. */}
      <div className="flex min-h-[var(--spacing-16)] min-w-0 items-center gap-4 px-1">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h3 className="truncate text-sm font-semibold leading-sm text-text-primary">{name}</h3>
          {words && <p className={cn("truncate text-xs leading-xs", failed ? "text-text-error" : "text-text-tertiary")}>{words}</p>}
        </div>
        {state.kind === "drawing" && (
          // Not a live region: the clock moves every second. The conversation says when the picture lands.
          <span className="shrink-0 text-xs leading-xs tabular-nums text-text-tertiary">{elapsedLabel(state.since, now)}</span>
        )}
        {failed && (
          // No price tag on it (owner 2026-12-08: "who told you to put Free on Try again?"): what happened to the
          // credits is said in words, in the picture's place.
          <Button id={productRetryId(productId)} size="sm" hierarchy="secondary" className="shrink-0" onClick={onRetry}>
            Try again
          </Button>
        )}
      </div>
    </article>
  );
}

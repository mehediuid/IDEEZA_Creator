"use client";

// The AI workspace's canvas (owner 2026-12-03): the dev flow's product side,
// drawn with the AI chat page's own cards. Before a build: the question of what
// to draw (the setup card, priced per whole product) and each product's
// concept card while it draws. From the build on: the product view (All
// products, or one product's tab row) and, without the right rail,
// its blocks under it: Ready to explore, Downloads, Issues to review in plain
// words (#17) and the versions the changes made (#16).

import * as React from "react";
import { CoinsDollarIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { StateCard, buttonVariants } from "@/components/ideeza";
import { BuyCreditsButton } from "@/components/credits/buy-credits";
import { SetupTurn } from "@/components/create/setup-turn";
import { conceptLabels } from "@/components/create/chat-thread";
import type { ChatTurn } from "@/lib/create/history";
import type { TabKey } from "@/lib/ai-run/store";
import { ProductView } from "./product-view";
import { ReadingField } from "./reading-field";
import { ConceptFrame } from "./drawing-card";
import { BriefView } from "./brief";
import { SHOW } from "./view";
import { ProductBlocks } from "./side-rail";
import type { Run } from "./use-run";
import type { ReviewAt } from "./types";

type AssistantTurn = Extract<ChatTurn, { role: "assistant" }>;

export const REVIEW_ANCHOR = "ai-review";

function latestTurn(turns: AssistantTurn[], productId: string): AssistantTurn | null {
  const want = productId === "primary" ? undefined : productId;
  for (let i = turns.length - 1; i >= 0; i -= 1) if ((turns[i].companionOf ?? undefined) === want) return turns[i];
  return null;
}

export function WorkspaceCanvas({
  r,
  productId,
  onProduct,
  tab,
  onTab,
  onReview,
  side,
}: {
  r: Run;
  /** "all" or a product id. */
  productId: string;
  onProduct: (id: string) => void;
  tab: TabKey;
  onTab: (tab: TabKey) => void;
  /** "Needs review" pressed: its issue's card above the composer. */
  onReview: (at?: ReviewAt) => void;
  /** The right rail is showing the issues and versions (room for three columns). */
  side: boolean;
}) {
  const chat = r.chat;
  const turns = React.useMemo(() => chat?.turns.filter((t): t is AssistantTurn => t.role === "assistant") ?? [], [chat]);
  const labels = React.useMemo(() => (chat ? conceptLabels(chat.turns) : new Map<string, string>()), [chat]);
  if (!chat) return null;
  const setup = r.setup;
  const prompt = r.idea?.text ?? chat.title;

  // ── before the build ───────────────────────────────────────────
  // IDEEZA AI plans it with you (owner 2026-12-08): the dot field, its words following each step, then the plan.
  if (!r.job && r.ask) return <BriefView r={r} />;
  if (!r.job) {
    // While the idea is read: the canvas says so, and what comes next, in its middle (review 2026-12-06: a small
    // line in an empty canvas for half a minute).
    if (!setup || setup.status === "loading" || (setup.status === "asking" && setup.companions.length === 0)) {
      // Too few credits to start it: said here, with the way out (review 2026-12-06: it waited on "Reading your
      // idea" for ever, saying nothing). It starts by itself once the credits are there.
      if (r.short && setup?.status === "asking") {
        const name = setup.productName?.trim() || chat.title;
        return (
          <div className="flex min-h-[100cqh] w-full items-center justify-center p-[var(--layout-gutter)]">
            <StateCard
              tone="empty"
              icon={<Icon icon={CoinsDollarIcon} size={24} />}
              title="This needs more credits"
              body={`Drawing and building ${name} needs ${r.perProduct} credits. You have ${r.balance}. It starts as soon as you have them.`}
              action={
                <BuyCreditsButton need={Math.max(1, r.perProduct - r.balance)} className={buttonVariants({ size: "md" })}>
                  Buy credits
                </BuyCreditsButton>
              }
            />
          </div>
        );
      }
      // Drawn across the whole canvas (owner 2026-12-08: the card in an empty canvas looked weird): a field of
      // dots with rings leaving the middle, and the idea itself being read in its centre (reading-field.tsx).
      return <ReadingField idea={prompt} />;
    }
    // The question of what to draw, when the idea has more than one product.
    if (setup.status === "asking" && setup.companions.length > 0) {
      return (
        <div className="p-8">
          <SetupTurn
            prompt={prompt}
            status={setup?.status ?? "loading"}
            companions={setup?.companions ?? []}
            productName={setup?.productName}
            productSummary={setup?.productSummary}
            answer={setup?.answer}
            projects={[]}
            perProduct={r.perProduct}
            startLabel="Start"
            balance={r.creditsReady ? r.balance : undefined}
            onCost={r.setStartCost}
            onAnswer={(a) => {
              r.start(a.picked);
            }}
          />
        </div>
      );
    }
    const ids = r.products.map((p) => p.id);
    const cards = ids.map((id) => {
      const p = r.products.find((x) => x.id === id);
      const t = latestTurn(turns, id);
      if (!t) return null;
      // One frame per product, in the picture's shape (drawing-card.tsx): the dot field while it draws or once it
      // didn't come out, the picture itself once it lands — the frame never changes size (owner 2026-12-08, as Google
      // Flow keeps its cards). A picture that didn't come out draws again for nothing: the first drawing is in the
      // price. The idea is already said in the conversation beside it: no "Prompt:" here.
      return (
        <ConceptFrame
          key={id}
          productId={id}
          name={p?.name ?? chat.title}
          state={
            t.status === "ready"
              ? { kind: "ready", imageUrl: t.imageUrl, prompt: t.prompt, label: labels.get(t.id), ts: t.ts }
              : t.status === "failed"
                ? { kind: "failed", reason: t.failReason }
                : { kind: "drawing", since: t.ts }
          }
          index={ids.indexOf(id)}
          onRetry={() => r.redraw(id)}
        />
      );
    });
    // One product's drawing sits in the canvas's middle, as the work in view (review 2026-12-06: a small card in a
    // corner of an empty canvas); several share the width.
    return (
      <div
        className={
          ids.length > 1
            ? "grid w-full grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] items-start gap-8 p-8"
            : "flex min-h-[100cqh] w-full flex-col items-center justify-center p-8 [&>*]:w-full [&>*]:max-w-[720px]"
        }
      >
        {cards}
      </div>
    );
  }

  // ── the build ──────────────────────────────────────────────────
  const job = r.job;
  const product = productId === "all" && r.products.length > 1 ? null : (r.products.find((p) => p.id === productId) ?? r.products[0]);
  // A product's pieces whose checks noted something, one entry per open issue (a piece with two is listed twice):
  // its tab marks it.
  const reviewOf = (id: string) =>
    r.openIssues
      .filter((i) => i.productId === id)
      .map((i) => i.piece)
      .filter((k): k is NonNullable<typeof k> => !!k);
  const title = r.flow.saveInfo?.mode.kind === "saved" ? r.flow.saveInfo.mode.project.name : (r.chat?.title ?? "Your idea");

  return (
    <div className="flex w-full flex-col items-start">
      {/* The product fills the column edge to edge (with several, "All products" over it); All products keeps
          the page's gutter round its cards (product-view.tsx). */}
      <div id={REVIEW_ANCHOR} tabIndex={-1} className={product ? "w-full outline-none" : "w-full scroll-mt-8 outline-none"}>
        <ProductView
          job={job}
          products={r.products}
          productId={productId}
          onProduct={onProduct}
          tab={tab}
          onTab={onTab}
          title={title}
          reviewOf={reviewOf}
        />
      </div>

      {/* With room for three columns these are the right rail (side-rail.tsx); otherwise they sit here.
          All products has none, as the dev flow's (s2). */}
      {SHOW.sideRail && !side && product && (
        <div className="flex w-full flex-col items-start gap-8 p-8">
          <ProductBlocks r={r} product={product} onTab={onTab} onReview={onReview} variant="page" many={r.products.length > 1} />
        </div>
      )}
    </div>
  );
}

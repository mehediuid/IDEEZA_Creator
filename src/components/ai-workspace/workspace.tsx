"use client";

// The AI workspace (owner 2026-12-03): where every new idea is drawn, built
// and changed — the dev team's new flow (its S2/S3 screen: a header across the
// top, then Conversation · Product · a right column) with the client list's 26
// fixes, in the panel's own design.
//
//   ┌ Header: [tile] name ▾ / product ▾ · built in · Steps and costs   (n need you) Download · Save │
//   ├ IDEEZA AI (360) ──┬ Product: tab row · the piece ────────────┬ Right rail (280)            ┤
//   │ your idea, cards, │ (All products: the name over the cards)  │ Ready to explore            │
//   │ change cards      │                                          │ Downloads                   │
//   │ open question ▸   │                                          │ Issues to review · Versions │
//   │ Ask for a change  │                                          │ (Steps and costs when open) │
//   │ quality ▾ ≡ Send  │                                          │                             │
//   └───────────────────┴──────────────────────────────────────────┴─────────────────────────────┘
//
// From 768 the right rail is always a column beside the product (owner 2026-12-05:
// on a smaller screen it fell under the product); like the conversation it hides
// to a slim strip and comes back, so the product takes the room or gives it.
// Steps and costs opens in it. Below 768 the header stays on top, the two are
// Chat · Product tabs, the rail's blocks sit under the product and Steps and
// costs is a drawer (#26).

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AiMagicIcon, SidebarLeft01Icon, SidebarRight01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, IconButton, Spinner, StateCard, buttonVariants } from "@/components/ideeza";
import { CanvasFooterSlot } from "@/components/create/canvas-footer";
import type { TabKey } from "@/lib/ai-run/store";
import { REVIEW_ANCHOR, WorkspaceCanvas } from "./canvas";
import { PartPickProvider, type PickedPart } from "./part-pick";
import { NEED_ANCHOR, WorkspaceRail } from "./conversation";
import { ChatResizeHandle, useChatWidth } from "./chat-resize";
import { issueNeedKey, needsInView, needsOf, needsWordsOf, type Need } from "./needs";
import { WorkspaceHeader } from "./header";
import { StepsDrawer } from "./steps-drawer";
import { WorkspaceSide } from "./side-rail";
import { useRun } from "./use-run";
import type { ReviewAt } from "./types";

type Pane = "work" | "chat";

function useMedia(query: string): boolean {
  const [on, setOn] = React.useState(false);
  React.useEffect(() => {
    const mq = window.matchMedia(query);
    const set = () => setOn(mq.matches);
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, [query]);
  return on;
}

/** From the DS's 768 breakpoint (md) the workspace is columns; under it, Chat · Product tabs. */
const useColumns = () => useMedia("(min-width: 768px)");
/** From the DS's 1280 breakpoint the right rail opens beside the product by itself; under it the product would be
 *  the narrowest column (320 px at 1024), so the rail starts hidden to its strip (review 2026-12-06). */
const useRoomy = () => useMedia("(min-width: 1280px)");

export function AiWorkspace({ chatId }: { chatId: string }) {
  const r = useRun(chatId);
  const router = useRouter();
  // null until the maker picks: several products open on All products (#8), one on itself.
  const [picked, setPicked] = React.useState<string | null>(null);
  const [pane, setPane] = React.useState<Pane>("work");
  const [steps, setSteps] = React.useState(false);
  const [chatShown, setChatShown] = React.useState(true);
  // The conversation is as wide as the maker drags it (owner 2026-12-06), else the panel's rail width.
  const chatRef = React.useRef<HTMLElement>(null);
  const { width: chatWidth, setWidth: setChatWidth } = useChatWidth();
  // The item of the one list of what needs you (needs.ts) the maker went to; its card takes the place above the composer.
  const [needFocus, setNeedFocus] = React.useState<string | null>(null);
  const wide = useColumns();
  // The right rail, open or hidden to a strip (owner 2026-12-05), as the conversation is: open by itself only where
  // the product keeps the most room; the maker's own choice wins.
  const roomy = useRoomy();
  const [railChoice, setRailShown] = React.useState<boolean | null>(null);
  const railShown = railChoice ?? roomy;
  const many = r.products.length > 1;
  const productId = picked ?? (many ? "all" : (r.products[0]?.id ?? "primary"));
  // A part picked in the 3D model: a tag in the chat box until it is sent or taken off (owner 2026-12-06).
  // It belongs to its product: another product in view doesn't carry it.
  const [pickedPart, setPickedPart] = React.useState<PickedPart | null>(null);
  const partHere = pickedPart && pickedPart.productId === productId ? pickedPart : null;
  const partPick = React.useMemo(() => ({ picked: partHere, setPicked: setPickedPart }), [partHere]);
  // Another product (or All products) opens at its top, never at the last one's scroll place.
  const columnRef = React.useRef<HTMLElement>(null);
  React.useEffect(() => {
    columnRef.current?.scrollTo({ top: 0 });
  }, [productId]);

  // The tab in view. Before the 3D model exists the concept is what there is to
  // see; once it exists the build opens on it (#18), unless the maker chose a tab.
  // Once a product was built it keeps the 3D model in view while a change redoes it (review 2026-12-06: the tab
  // jumped to the picture and back).
  const built = (r.run?.versions ?? []).length > 0;
  const has3d = !!r.job && (built || r.products.some((p) => p.booked?.items.some((i) => i.kind === "3d" && i.status === "ready")));
  // An address from History or a link can name the tab (?tab=pcb). The page
  // shows a spinner until the browser's records are read, so the server never
  // draws a tab.
  const [chosenTab, setChosenTab] = React.useState<TabKey | null>(() =>
    typeof window === "undefined" ? null : ((new URLSearchParams(window.location.search).get("tab") as TabKey | null) ?? null),
  );
  const tab: TabKey = chosenTab ?? (has3d ? "3d" : "concept");

  const showProduct = React.useCallback(
    (id: string, t: TabKey) => {
      setPicked(id);
      setChosenTab(t);
      setPane("work");
      router.replace(`/ai/${chatId}?tab=${t}`, { scroll: false });
      window.requestAnimationFrame(() => document.getElementById(REVIEW_ANCHOR)?.scrollIntoView({ behavior: "smooth", block: "start" }));
    },
    [chatId, router],
  );

  // What needs you (needs.ts): questions first, then issues; inside a product only that product's (owner 2026-12-05).
  const openIssues = r.openIssues;
  const needs = React.useMemo(() => needsOf(r.open, openIssues), [r.open, openIssues]);
  const mine = React.useMemo(() => needsInView(needs, productId), [needs, productId]);

  /** Go to one item: its product open (with several), its card above the composer, the conversation shown
   *  (on a phone, the Chat tab). */
  const goTo = React.useCallback(
    (need: Pick<Need, "key" | "productId">) => {
      setNeedFocus(need.key);
      if (many && need.productId !== productId) setPicked(need.productId);
      setPane("chat");
      setChatShown(true);
      window.requestAnimationFrame(() => {
        const el = document.getElementById(NEED_ANCHOR);
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
        el?.focus({ preventScroll: true });
      });
    },
    [many, productId],
  );

  // "Needs review" / Review / "n issues to review": that issue in the list.
  const review = React.useCallback(
    (at?: ReviewAt) => {
      // With no product named, the one in view (the header's "n issues to review" on a product page).
      const scope = at?.productId ?? (productId !== "all" ? productId : undefined);
      const row =
        (at?.key ? openIssues.find((i) => i.key === at.key) : undefined) ??
        openIssues.find((i) => (!scope || i.productId === scope) && (!at?.piece || i.piece === at.piece)) ??
        openIssues[0];
      if (row) goTo({ key: issueNeedKey(row.key), productId: row.productId });
    },
    [openIssues, productId, goTo],
  );

  /** The maker picks a product (a card, All products, the header's menu): the card above the composer
   *  starts on that product's first item. */
  const pickProduct = (id: string) => {
    setPicked(id);
    setNeedFocus(null);
  };

  if (!r.hydrated) {
    return (
      <div role="status" className="flex h-full items-center justify-center gap-6 text-md text-text-secondary">
        <Spinner size={20} /> Opening your idea
      </div>
    );
  }
  if (!r.chat) {
    return (
      <div className="flex h-full items-center justify-center p-[var(--layout-page-inset)]">
        <StateCard
          tone="empty"
          icon={<Icon icon={AiMagicIcon} size={24} />}
          title="This idea isn't here"
          body="It may have been made in another browser or account. Start a new one from Home."
          action={
            <Link href="/" className={buttonVariants({ size: "md" })}>
              Go to Home
            </Link>
          }
        />
      </div>
    );
  }

  // The right rail is a column of its own from 768 once there is a build and a product is in view (All products
  // has no right rail, as the dev flow's s2): open (280) or hidden to a 64 px strip; the product takes the rest.
  const side = wide && !!r.job && !(many && productId === "all");
  const left = chatShown ? "var(--chat-w)" : "64px";
  const cols = !side
    ? chatShown
      ? "md:grid-cols-[var(--chat-w)_minmax(0,1fr)]"
      : "md:grid-cols-[64px_minmax(0,1fr)]"
    : left === "64px"
      ? railShown
        ? "md:grid-cols-[64px_minmax(0,1fr)_var(--layout-card-min)]"
        : "md:grid-cols-[64px_minmax(0,1fr)_64px]"
      : railShown
        ? "md:grid-cols-[var(--chat-w)_minmax(0,1fr)_var(--layout-card-min)]"
        : "md:grid-cols-[var(--chat-w)_minmax(0,1fr)_64px]";
  // The right column's width, as `cols` sets it: the conversation's dragged width leaves the product at least as much.
  const rightCol = !side ? "0px" : railShown ? "var(--layout-card-min)" : "64px";
  const openSteps = () => {
    setSteps(true);
    if (side) setRailShown(true);
  };

  return (
    <PartPickProvider value={partPick}>
      <div
        className={`grid h-full grid-cols-1 grid-rows-[auto_auto_minmax(0,1fr)] md:grid-rows-[auto_minmax(0,1fr)] ${cols}`}
        // A width dragged on a wider screen never takes more than the product has: at most half of what the two share
        // once the right rail (or its strip) has its own.
        style={
          {
            "--chat-w": chatWidth ? `min(${chatWidth}px, calc((100% - ${rightCol}) / 2))` : "var(--layout-rail)",
          } as React.CSSProperties
        }
      >
        {/* The header runs across every column, as the dev flow's. */}
        <div className="min-w-0 md:col-span-full md:row-start-1">
          <WorkspaceHeader
            r={r}
            productId={productId}
            onProduct={(id) => {
              pickProduct(id);
              setPane("work");
            }}
            onSteps={openSteps}
          />
        </div>

        <div
          role="tablist"
          aria-label="Workspace panes"
          className="flex shrink-0 gap-2 border-b border-solid border-border bg-bg-surface px-6 py-4 md:hidden"
        >
          {(
            [
              ["chat", "Chat"],
              ["work", "Product"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={pane === id}
              onClick={() => setPane(id)}
              className={[
                "inline-flex h-[36px] flex-1 items-center justify-center gap-3 rounded-lg text-md font-semibold outline-none transition-colors duration-fast focus-visible:ring-2 focus-visible:ring-border-focus",
                pane === id ? "bg-bg-subtle text-text-primary" : "text-text-secondary hover:bg-bg-subtle",
              ].join(" ")}
            >
              {label}
              {/* The one list waits in the Chat pane, above the composer. */}
              {id === "chat" && <NeedsBadge needs={mine} />}
            </button>
          ))}
        </div>

        <aside
          ref={chatRef}
          aria-label="IDEEZA AI"
          className={[
            // relative: the resize handle sits on its right edge.
            "relative min-h-0 flex-col border-solid border-border bg-bg-surface md:col-start-1 md:row-start-2 md:border-r",
            pane === "chat" ? "flex" : "hidden md:flex",
          ].join(" ")}
        >
          {chatShown && <ChatResizeHandle column={chatRef} width={chatWidth} onWidth={setChatWidth} />}
          {chatShown ? (
            <WorkspaceRail
              r={r}
              needs={mine}
              needFocus={needFocus}
              onNeed={setNeedFocus}
              productId={productId}
              onOpen={showProduct}
              onHide={() => setChatShown(false)}
              onSteps={openSteps}
              onReview={review}
              onGoTo={(key, id) => goTo({ key, productId: id })}
            />
          ) : (
            // Hidden: a slim strip that brings it back, with the open questions' count (768 and up).
            <div className="hidden flex-col items-center gap-4 py-4 md:flex">
              <IconButton
                size="sm"
                aria-label="Show the conversation"
                icon={<Icon icon={SidebarRight01Icon} />}
                onClick={() => setChatShown(true)}
              />
              <NeedsBadge needs={mine} />
            </div>
          )}
        </aside>

        <section
          ref={columnRef}
          aria-label="Product"
          className={[
            // relative: a screen-reader-only line inside stays in this scroll box, never stretching the page.
            // A size container: one product's view takes this column's height (100cqh) and fills it.
            "ds-scroll relative min-h-0 flex-col overflow-y-auto bg-bg-page [container-type:size] md:col-start-2 md:row-start-2",
            pane === "work" ? "flex" : "hidden md:flex",
          ].join(" ")}
        >
          <CanvasFooterSlot>
            {/* The canvas sets its own gutter: one product's view fills the column edge to edge. */}
            <div className="w-full">
              <WorkspaceCanvas
                r={r}
                productId={productId}
                onProduct={pickProduct}
                tab={tab}
                onTab={(t) => {
                  setChosenTab(t);
                  router.replace(`/ai/${chatId}?tab=${t}`, { scroll: false });
                }}
                onReview={review}
                side={side}
              />
            </div>
          </CanvasFooterSlot>
        </section>

        {side && (
          <aside
            aria-label="Review"
            className="relative hidden min-h-0 flex-col border-l border-solid border-border bg-bg-surface md:col-start-3 md:row-start-2 md:flex"
          >
            {railShown ? (
              <>
                {/* Its own 48 px head, in line with the conversation's and the product's tab row: the button that
                  hides it, at its inner edge, mirroring the conversation's. */}
                <div className="flex h-[48px] shrink-0 items-center border-b border-solid border-border px-4">
                  <IconButton
                    size="sm"
                    aria-label="Hide the side panel"
                    icon={<Icon icon={SidebarRight01Icon} />}
                    onClick={() => setRailShown(false)}
                  />
                </div>
                <WorkspaceSide
                  r={r}
                  productId={productId}
                  steps={steps}
                  onCloseSteps={() => setSteps(false)}
                  onTab={(t) => {
                    setChosenTab(t);
                    router.replace(`/ai/${chatId}?tab=${t}`, { scroll: false });
                  }}
                  onReview={review}
                />
              </>
            ) : (
              // Hidden: a slim strip that brings it back; the product has the room.
              <div className="flex flex-col items-center py-4">
                <IconButton
                  size="sm"
                  aria-label="Show the side panel"
                  icon={<Icon icon={SidebarLeft01Icon} />}
                  onClick={() => setRailShown(true)}
                />
              </div>
            )}
          </aside>
        )}

        {/* Without the right rail (under 768, All products) Steps and costs is a drawer; with it, it opens in the rail. */}
        {!side && <StepsDrawer r={r} open={steps} onClose={() => setSteps(false)} />}
      </div>
    </PartPickProvider>
  );
}

/** How many of the product in view's needs wait in the Chat pane: brand while a question is open (it holds things up), else warning. */
function NeedsBadge({ needs }: { needs: Need[] }) {
  if (!needs.length) return null;
  return (
    <Badge tone={needs.some((n) => n.kind === "question") ? "brand" : "warning"}>
      {needs.length}
      <span className="sr-only"> {needsWordsOf(needs.length).replace(/^\d+ /, "")}</span>
    </Badge>
  );
}

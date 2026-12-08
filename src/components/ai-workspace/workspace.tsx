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
import { PartPickProvider, type PickedPart, type PickedPiece } from "./part-pick";
import { BoardCheckProvider, type BoardCheckLink } from "./part-bar";
import { boardCheckOf } from "@/lib/ai-run/board-check";
import { builtBoardProblems } from "@/lib/ai-run/built-board-check";
import { NEED_ANCHOR, WorkspaceRail } from "./conversation";
import { ChatResizeHandle, useChatWidth } from "./chat-resize";
import { issueNeedKey, needsInView, needsOf, needsWordsOf, type Need } from "./needs";
import { WorkspaceHeader } from "./header";
import { StepsDrawer } from "./steps-drawer";
import { SlidersDrawer } from "./sliders-drawer";
import { issueAnchorOf } from "./agent-chat";
import { AGENT, SHOW } from "./view";
import type { IssueRow } from "@/lib/ai-run/status";
import { WorkspaceSide } from "./side-rail";
import { useRun } from "./use-run";
import type { ReviewAt } from "./types";
import { HandEditProvider, handViewOf, useHandViews, type HandEditApi } from "./hand-edit";
import { HAND_NAME, handEditLine, runProjectId, type HandPiece } from "@/lib/ai-run/hand-edit";
import { saveHandView } from "@/lib/ai-run/hand-views";
import { editorDocKey, rowOfBuildProduct } from "@/lib/manual/editor-scope";
import { buildsOf, productRowsOf, productsOfProject } from "@/lib/manual/project-read";
import { usePcbActions } from "@/lib/pcb/store";
import type { FileEntry } from "@/lib/code/files";
import { productsOf, useCreateHistory } from "@/lib/create/history";
import { adoptRun, type PieceHost } from "./piece-editor";
import { holdNav } from "@/components/dashboard/nav-hold";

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
  // On a phone IDEEZA AI's questions before the drawing open the Chat tab, where the card is (they are what waits), and
  // so does the plan once it is ready: its ticks and Start are on that card too (owner 2026-12-08).
  const asking = !r.job && !!r.ask && (r.ask.pending.length > 0 || r.ask.done);
  const [wasAsking, setWasAsking] = React.useState(asking);
  if (asking !== wasAsking) {
    setWasAsking(asking);
    if (asking) setPane("chat");
  }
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
  // While a piece is edited by hand its editor has the room: the conversation and the right rail fold to their strips
  // and come back as they were on Save or Cancel (either strip still opens its column).
  const [folded, setFolded] = React.useState({ chat: false, rail: false });
  const chatOpen = chatShown && !folded.chat;
  const railOpen = railShown && !folded.rail;
  const showChat = React.useCallback(() => {
    setFolded((f) => ({ ...f, chat: false }));
    setChatShown(true);
  }, []);
  const showRail = React.useCallback(() => {
    setFolded((f) => ({ ...f, rail: false }));
    setRailShown(true);
  }, []);
  const many = r.products.length > 1;
  // The agent view opens on the first product; All products is the first entry of the product ▾ (D7).
  const productId = picked ?? (many && SHOW.openOnAllProducts ? "all" : (r.products[0]?.id ?? "primary"));
  // A part picked in the 3D model: a tag in the chat box until it is sent or taken off (owner 2026-12-06).
  // It belongs to its product: another product in view doesn't carry it.
  const [pickedPart, setPickedPart] = React.useState<PickedPart | null>(null);
  const partHere = pickedPart && pickedPart.productId === productId ? pickedPart : null;
  // A piece picked from "/" or a tab's warning (D5): its tag in the chat box, for the product in view.
  const [pickedPiece, setPickedPiece] = React.useState<PickedPiece | null>(null);
  const pieceHere = pickedPiece && pickedPiece.productId === productId ? pickedPiece : null;
  const partPick = React.useMemo(
    () => ({ picked: partHere, setPicked: setPickedPart, piece: pieceHere, setPiece: setPickedPiece }),
    [partHere, pieceHere],
  );
  // The PCB's design check and the run: what it found goes in, what the run keeps of it (when, what is ignored) comes out.
  const showIssueRef = React.useRef<((row: IssueRow) => void) | null>(null);
  const boardCheck = React.useMemo<BoardCheckLink>(
    () => ({
      report: r.boardChecked,
      checkOf: (id) => boardCheckOf(r.run, id),
      issuesOf: (id, piece) => r.issues.filter((i) => i.productId === id && i.piece === piece),
      // Defined further down; called only once the page is up.
      showIssue: (row) => showIssueRef.current?.(row),
    }),
    [r.boardChecked, r.run, r.issues],
  );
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

  // Edit manually (owner 2026-12-06: "no popup — this canvas changes and the part opens inside it"): the piece's canvas
  // turns into its editor right there (piece-editor.tsx), on the product in view; Save keeps the edit and the
  // conversation says so, Cancel puts it back. Choosing another tab or product while editing is the same as Cancel.
  const [editing, setEditing] = React.useState<{ piece: HandPiece; productId: string } | null>(null);
  const [leaveTo, setLeaveTo] = React.useState<(() => void) | null>(null);
  // While editing the canvas is that one piece's: the app's sidebar waits until Cancel or Save (owner 2026-12-06: "a
  // misclick would take them somewhere else").
  const isEditing = editing !== null;
  React.useEffect(() => (isEditing ? holdNav() : undefined), [isEditing]);
  const [handViews, reloadHandViews] = useHandViews(r.chat?.id);
  const saved = r.flow.saveInfo?.mode.kind === "saved" ? r.flow.saveInfo.mode.project : null;
  const jobId = r.job?.id;
  const rowOf = React.useCallback(
    (id: string) => (saved ? ((jobId ? rowOfBuildProduct(saved, jobId, id) : null) ?? (many ? null : (productRowsOf(saved)[0]?.id ?? null))) : null),
    [saved, jobId, many],
  );
  const versions = r.run?.versions;
  const onScreen = r.run?.current;
  const { builds } = useCreateHistory();
  // Where each product's documents are: its saved project's row, or — before Save — the run itself, filled with the
  // version on screen. The Schematic and PCB tabs draw from them; Edit manually edits them.
  const hosts = React.useMemo(() => {
    const out: Record<string, PieceHost> = {};
    const job = r.job;
    if (!job || !chatId) return out;
    const refs = saved ? buildsOf(saved, builds) : [];
    const projectProducts = saved ? productsOfProject(saved, refs) : [];
    for (const bp of productsOf(job)) {
      const name = (bp.id === "primary" ? job.title : bp.name || bp.title).trim();
      const rowId = rowOf(bp.id);
      if (saved && rowId) {
        const rows = productRowsOf(saved);
        out[bp.id] = {
          scope: { projectId: saved.id, productId: rowId },
          headRowId: rows[0]?.id ?? rowId,
          productName: rows.find((x) => x.id === rowId)?.name.trim() || name,
          built: projectProducts.find((x) => x.id === rowId)?.built ?? { ref: { version: 1, job }, product: bp },
          run: false,
          adopt: { chatId, productId: bp.id },
        };
      } else {
        out[bp.id] = {
          scope: { projectId: runProjectId(chatId), productId: bp.id },
          headRowId: bp.id,
          productName: name,
          built: { ref: { version: onScreen?.[bp.id] ?? 1, job }, product: bp },
          run: true,
        };
      }
    }
    return out;
  }, [r.job, chatId, saved, builds, rowOf, onScreen]);

  // The board's design check runs as soon as the build has drawn it (owner 2026-12-09, "Yes, fix them": "Design rule
  // checks have not run" made a finished build read as broken, and said so five times, until the PCB was opened). The
  // PCB tab's own check, on the board the build seeded (built-board-check.ts): the conversation says how it went, and
  // a real problem is the PCB's issue as before. Not on a board edited by hand (its tab checks that one), nor on a saved
  // project's board once its editor has written it (it may differ from what the build drew); once per version.
  const autoChecked = React.useRef(new Set<string>());
  const boardChecked = r.boardChecked;
  React.useEffect(() => {
    const run = r.run;
    if (r.stage !== "done" || !run) return;
    const newest = (id: string) => Math.max(0, ...(versions ?? []).filter((v) => v.productId === id).map((v) => v.at));
    const due = Object.entries(hosts).filter(([id, host]) => {
      if (autoChecked.current.has(`${id}:${run.current[id] ?? 1}`)) return false;
      if (!(versions ?? []).some((v) => v.productId === id) || boardCheckOf(run, id)) return false;
      if (handViewOf(handViews, id, "pcb", newest(id))) return false;
      if (!host.run) {
        try {
          if (window.localStorage.getItem(editorDocKey("pcb", host.scope)) !== null) return false;
        } catch {
          return false;
        }
      }
      return true;
    });
    if (!due.length) return;
    // A moment after the page settles: routing a board takes a little while, and the first paint comes first.
    const t = window.setTimeout(() => {
      for (const [id, host] of due) {
        autoChecked.current.add(`${id}:${run.current[id] ?? 1}`);
        const job = host.built?.ref.job;
        if (!job || !host.built) continue;
        let problems: string[] | null = null;
        try {
          problems = builtBoardProblems(job, host.built.product, host.built.ref.version);
        } catch {
          problems = null;
        }
        if (problems) boardChecked(id, problems);
      }
    }, 800);
    return () => window.clearTimeout(t);
  }, [r.stage, r.run, hosts, versions, handViews, boardChecked]);

  // Saved: what the run held for each product (looked at, or edited by hand) goes to its project's row.
  const pcb = usePcbActions();
  React.useEffect(() => {
    if (!saved) return;
    let docs: Storage;
    try {
      docs = window.localStorage;
    } catch {
      return;
    }
    for (const host of Object.values(hosts)) adoptRun(host, pcb.releaseScope, docs);
  }, [saved, hosts, pcb]);

  const { handEdited } = r;
  const done = React.useCallback(
    (ended: "saved" | "cancelled", picture: string | null) => {
      const e = editing;
      setEditing(null);
      setFolded({ chat: false, rail: false });
      if (e && ended === "saved" && chatId) {
        const at = Date.now();
        saveHandView(window.localStorage, chatId, e.productId, e.piece, { at, picture });
        const productName = r.products.find((p) => p.id === e.productId)?.name ?? null;
        handEdited(handEditLine(many ? productName : null, e.piece), e.productId, `hand:${at}`);
        reloadHandViews();
      }
      if (leaveTo) {
        leaveTo();
        setLeaveTo(null);
      }
    },
    [editing, chatId, r.products, handEdited, many, reloadHandViews, leaveTo],
  );
  const handEdit = React.useMemo<HandEditApi>(
    () => ({
      edit: (piece) => {
        if (productId === "all") return;
        setEditing({ piece, productId });
        setFolded({ chat: true, rail: true });
        setChosenTab(piece);
      },
      editing,
      leaving: !!leaveTo,
      stay: () => setLeaveTo(null),
      done,
      hostOf: (id) => hosts[id] ?? null,
      // A phone's width holds no editor (its panels cover the drawing): editing by hand is for a computer, as on the
      // phone app (owner 2026-11-22: building by hand needs a computer).
      waits: !wide
        ? "Editing by hand needs a computer. Open this page on a wider screen."
        : r.stage !== "done"
          ? "Wait until IDEEZA AI finishes what it is making."
          : null,
      waitsLabel: !wide ? "Edit on a computer" : null,
      viewOf: (id, piece) => {
        const newest = Math.max(0, ...(versions ?? []).filter((v) => v.productId === id).map((v) => v.at));
        return handViewOf(handViews, id, piece, newest);
      },
      codeOf: (id) => {
        const host = hosts[id];
        if (!host) return null;
        try {
          const raw = window.localStorage.getItem(editorDocKey("code.files", host.scope));
          const files = raw ? (JSON.parse(raw) as FileEntry[]) : null;
          return Array.isArray(files) && files.length ? files : null;
        } catch {
          return null;
        }
      },
    }),
    [productId, editing, leaveTo, done, hosts, r.stage, versions, handViews, wide],
  );
  /** Another tab or product while editing: asked like Cancel first, then done. */
  const unlessEditing = React.useCallback(
    (go: () => void) => {
      if (editing) setLeaveTo(() => go);
      else go();
    },
    [editing],
  );

  const showProduct = React.useCallback(
    (id: string, t: TabKey) =>
      unlessEditing(() => {
        setPicked(id);
        setChosenTab(t);
        setPane("work");
        router.replace(`/ai/${chatId}?tab=${t}`, { scroll: false });
        window.requestAnimationFrame(() => document.getElementById(REVIEW_ANCHOR)?.scrollIntoView({ behavior: "smooth", block: "start" }));
      }),
    [chatId, router, unlessEditing],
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
      showChat();
      window.requestAnimationFrame(() => {
        const el = document.getElementById(NEED_ANCHOR);
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
        el?.focus({ preventScroll: true });
      });
    },
    [many, productId, showChat],
  );

  /** A check to look at (a tab's warning, the sliders' Review, Needs review): its piece's tag in the chat box, and its
   *  card above the composer — or, with the agent transcript (H11), its explanation in the conversation — the
   *  conversation shown (on a phone, the Chat tab). */
  const showIssue = React.useCallback(
    (row: Pick<IssueRow, "key" | "productId" | "piece">) => {
      const piece: TabKey | null = row.piece === "pcb" ? "pcb" : row.piece === "assembly" ? "3d" : null;
      if (piece) setPickedPiece({ productId: row.productId, piece });
      // The conversation in its own design: the issue's card above the composer, as Needs review does.
      if (!SHOW.agentChat) {
        goTo({ key: issueNeedKey(row.key), productId: row.productId });
        return;
      }
      if (many && row.productId !== productId) setPicked(row.productId);
      setPane("chat");
      showChat();
      window.requestAnimationFrame(() =>
        window.requestAnimationFrame(() => {
          const el = document.getElementById(issueAnchorOf(row.key));
          el?.scrollIntoView({ behavior: "smooth", block: "center" });
          el?.focus({ preventScroll: true });
        }),
      );
    },
    [many, productId, goTo, showChat],
  );
  React.useEffect(() => {
    showIssueRef.current = showIssue;
  }, [showIssue]);

  // "Needs review" / Review / "n issues to review": that issue in the list.
  const review = React.useCallback(
    (at?: ReviewAt) => {
      // With no product named, the one in view (the header's "n issues to review" on a product page).
      const scope = at?.productId ?? (productId !== "all" ? productId : undefined);
      const row =
        (at?.key ? openIssues.find((i) => i.key === at.key) : undefined) ??
        openIssues.find((i) => (!scope || i.productId === scope) && (!at?.piece || i.piece === at.piece)) ??
        openIssues[0];
      if (!row) return;
      if (AGENT) showIssue(row);
      else goTo({ key: issueNeedKey(row.key), productId: row.productId });
    },
    [openIssues, productId, goTo, showIssue],
  );

  /** The maker picks a product (a card, All products, the header's menu): the card above the composer
   *  starts on that product's first item. */
  const pickProduct = (id: string) => {
    setPicked(id);
    setNeedFocus(null);
  };

  if (!r.hydrated) {
    return (
      <div role="status" className="flex h-full items-center justify-center gap-4 text-sm text-text-secondary">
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
  const side = SHOW.sideRail && wide && !!r.job && !(many && productId === "all");
  const left = chatOpen ? "var(--chat-w)" : "64px";
  const cols = !side
    ? chatOpen
      ? "md:grid-cols-[var(--chat-w)_minmax(0,1fr)]"
      : "md:grid-cols-[64px_minmax(0,1fr)]"
    : left === "64px"
      ? railOpen
        ? "md:grid-cols-[64px_minmax(0,1fr)_var(--layout-card-min)]"
        : "md:grid-cols-[64px_minmax(0,1fr)_64px]"
      : railOpen
        ? "md:grid-cols-[var(--chat-w)_minmax(0,1fr)_var(--layout-card-min)]"
        : "md:grid-cols-[var(--chat-w)_minmax(0,1fr)_64px]";
  // The right column's width, as `cols` sets it: the conversation's dragged width leaves the product at least as much.
  const rightCol = !side ? "0px" : railOpen ? "var(--layout-card-min)" : "64px";
  const openSteps = () => {
    setSteps(true);
    if (side) showRail();
  };

  return (
    <HandEditProvider value={handEdit}>
      <BoardCheckProvider value={boardCheck}>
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
          {/* The header runs across every column, as the dev flow's. A size container: the header lays itself out by
            its own width (one line from 880 px). */}
          <div className="min-w-0 [container-type:inline-size] md:col-span-full md:row-start-1">
            <WorkspaceHeader
              r={r}
              productId={productId}
              onProduct={(id) =>
                unlessEditing(() => {
                  pickProduct(id);
                  setPane("work");
                })
              }
              onSteps={openSteps}
              tab={tab}
              onTab={(t) => {
                // The piece being edited is already in view; another one leaves the editor (asked like Cancel).
                if (editing && t === editing.piece) return;
                unlessEditing(() => {
                  setChosenTab(t);
                  setPane("work");
                  router.replace(`/ai/${chatId}?tab=${t}`, { scroll: false });
                });
              }}
              onIssue={(row) => showIssue(row)}
            />
          </div>

          <div
            role="tablist"
            aria-label="Workspace panes"
            className="flex shrink-0 gap-2 border-b border-solid border-border bg-bg-surface px-6 py-2 md:hidden"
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
                  "inline-flex h-[32px] flex-1 items-center justify-center gap-2 rounded-lg text-sm font-semibold outline-none transition-colors duration-fast focus-visible:ring-2 focus-visible:ring-border-focus",
                  pane === id ? "bg-bg-subtle text-text-primary" : "text-text-secondary hover:bg-bg-subtle",
                ].join(" ")}
              >
                {label}
                {/* The one list waits in the Chat pane, above the composer. */}
                {id === "chat" && <NeedsBadge needs={mine} asks={r.ask?.pending.length} />}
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
            {chatOpen && <ChatResizeHandle column={chatRef} width={chatWidth} onWidth={setChatWidth} />}
            {chatOpen ? (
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
                onProduct={pickProduct}
                inView={wide && productId !== "all" ? { productId, tab } : null}
                // While a piece is edited by hand the chat can't act on anything (owner 2026-12-06): read only.
                held={editing ? `The chat waits until you Save or Cancel the ${HAND_NAME[editing.piece]} edit.` : undefined}
              />
            ) : (
              // Hidden: a slim strip that brings it back, with the open questions' count (768 and up).
              <div className="hidden flex-col items-center gap-2 py-2 md:flex">
                <IconButton
                  size="sm"
                  aria-label="Show the conversation"
                  icon={<Icon icon={SidebarRight01Icon} />}
                  onClick={showChat}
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
              // While a piece is edited by hand the editor fills it and scrolls nothing itself.
              editing ? "relative min-h-0 flex-col overflow-hidden" : "ds-scroll relative min-h-0 flex-col overflow-y-auto",
              "bg-bg-page [container-type:size] md:col-start-2 md:row-start-2",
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
              {railOpen ? (
                <>
                  {/* Its own 40 px head, in line with the conversation's and the product's tab row: the button that
                    hides it, at its inner edge, mirroring the conversation's. */}
                  <div className="flex h-[40px] shrink-0 items-center border-b border-solid border-border px-2">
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
                <div className="flex flex-col items-center py-2">
                  <IconButton
                    size="sm"
                    aria-label="Show the side panel"
                    icon={<Icon icon={SidebarLeft01Icon} />}
                    onClick={showRail}
                  />
                </div>
              )}
            </aside>
          )}

          {/* Without the right rail (under 768, All products) Steps and costs is a drawer; with it, it opens in the rail. */}
          {AGENT ? (
            // The agent view's sliders (D1): Issues, Versions and Steps and costs in one drawer.
            <SlidersDrawer
              r={r}
              productId={productId}
              open={steps}
              onClose={() => setSteps(false)}
              onIssue={(key) => {
                const row = r.issues.find((i) => i.key === key);
                if (row) showIssue(row);
              }}
            />
          ) : (
            !side && <StepsDrawer r={r} open={steps} onClose={() => setSteps(false)} />
          )}
        </div>
      </PartPickProvider>
      </BoardCheckProvider>
    </HandEditProvider>
  );
}

/** How many of the product in view's needs wait in the Chat pane: brand while a question is open (it holds things up), else warning. */
function NeedsBadge({ needs, asks = 0 }: { needs: Need[]; asks?: number }) {
  // IDEEZA AI's questions before the drawing wait in the Chat pane too.
  if (!needs.length && asks > 0)
    return (
      <Badge tone="brand">
        {asks}
        <span className="sr-only"> {asks === 1 ? "question waits" : "questions wait"}</span>
      </Badge>
    );
  if (!needs.length) return null;
  return (
    <Badge tone={needs.some((n) => n.kind === "question") ? "brand" : "warning"}>
      {needs.length}
      <span className="sr-only"> {needsWordsOf(needs.length).replace(/^\d+ /, "")}</span>
    </Badge>
  );
}

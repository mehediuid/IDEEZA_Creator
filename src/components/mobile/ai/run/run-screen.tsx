"use client";

// The phone's IDEEZA AI run (phone AI flow v2.1; round 3 judge spec): ask, Start, put the phone away. One screen per
// run, in the shape of the moment: reading → one question a screen → the plan with Start · n → the run: one conversation
// in time order, the work where it started (the picture drawing in its frame, the five pieces under it), the newest right
// above the chat box, where the screen opens (owner 2026-12-09: "the preview at the top — what kind of UX is that?"); at
// the foot the strip when something waits and the AI tab's chat box in every state (its send turns into Stop). Decisions, Versions, Steps
// and costs, Save and the piece viewer are the kit's sheets (M09 / M12). The RunKeeper owns the run, so leaving the
// screen never stops it.

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import {
  ArrowDown01Icon,
  Delete02Icon,
  Download04Icon,
  Flag02Icon,
  LaptopIcon,
  Link01Icon,
  ListViewIcon,
  MoreHorizontalIcon,
  SparklesIcon,
  WorkHistoryIcon,
} from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, buttonVariants } from "@/components/ideeza";
import { Skeleton } from "@/components/ideeza/skeleton";
import { useStatusOf } from "@/components/projects/saved-dialog";
import type { PickedPart } from "@/components/ai-workspace/part-pick";
import type { Run } from "@/components/ai-workspace/use-run";
import { useProjectBrief } from "@/lib/brief/project-brief";
import { publishOptionsOf } from "@/lib/manual/earn-route";
import { useManualProjects, type ManualProject } from "@/lib/manual/projects";
import { runNameOf } from "@/lib/ai-run/status";
import { jobCost } from "@/lib/create/history";
import { versionsOf, type TabKey } from "@/lib/ai-run/store";
import { PIECE_NAME } from "@/lib/ai-run/status";
import { QUALITY_INFO } from "@/lib/create/quality";
import { cn } from "@/lib/utils";
import { SCROLL_ATTR, Screen } from "../../screen";
import { TopBar } from "../../top-bar";
import { T } from "../../type";
import { ActionSheet, Sheet } from "../../kit/sheet";
import { useNotifyPrePrompt } from "../../kit/permission-sheet";
import { useBackState } from "../../nav-trail";
import { BuyCreditsSheet } from "../buy-credits-sheet";
import { useSettings } from "@/lib/settings/use-settings";
import { useCreatePlan } from "@/lib/create/plan";
import { nextCreditsAt } from "@/lib/create/plans";
import { DeleteChatSheet } from "../delete-chat-sheet";
import { NetworkCard } from "../network";
import { SaveSheet } from "../save-sheet";
import { PromptBox } from "../prompt-box";
import { HIT } from "./buttons";
import { DownloadsSheet } from "./downloads-sheet";
import { useRunOf } from "./keeper";
import { EditOnComputerSheet, PieceViewer, partWordsOf, type ViewerPiece } from "./viewer";
import { PlanStep, QuestionStep, ReadingStep } from "./setup-steps";
import { ActionStrip, changeItemOf, creditItemOf, needItemOf, type StripItem } from "./run-view";
import { CHANGE_CARD_ID, Conversation, LATEST_WORK_ID, PartChip, activeChangeOf, latestWorkKeyOf } from "./conversation";
import { DecisionSheet, StepsSheet, VersionsSheet } from "./sheets";
import { LIMITS_HREF, creditsWords, listWords, overallProgress, runningChange, topStatusOf, waitingOf } from "./words";

export function RunSkeleton() {
  return (
    <Screen top={<TopBar back="/m/ai" title="" />}>
      <div role="status" aria-label="Loading" className="flex flex-col gap-6 p-8">
        <Skeleton className="h-[200px] w-full rounded-xl" />
        <Skeleton size="lg" className="w-full rounded-xl" />
      </div>
    </Screen>
  );
}

export function RunScreen({ chatId }: { chatId: string }) {
  const r = useRunOf(chatId);
  if (!r || !r.hydrated || !r.chat) return <RunSkeleton />;
  return <RunBody r={r} chatId={chatId} />;
}

type SheetState =
  | { kind: "need"; start: string | null }
  /** A priced change: the conversation scrolls to its card (no sheet of its own any more). */
  | { kind: "change"; start: { changeId?: string } }
  | { kind: "versions" }
  | { kind: "steps" }
  | { kind: "network" }
  | { kind: "save" }
  | { kind: "downloads" }
  | { kind: "buy"; need: number }
  | { kind: "more" }
  | { kind: "computer" }
  | { kind: "delete" }
  | { kind: "viewer"; piece: ViewerPiece };

function RunBody({ r, chatId }: { r: Run; chatId: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const notify = useNotifyPrePrompt();
  const { projects } = useManualProjects();
  const [sheet, setSheetRaw] = useBackState<SheetState | null>(`ai-run-${chatId}`, null);
  const setSheet = React.useCallback((s: SheetState | null) => setSheetRaw(s), [setSheetRaw]);
  const close = React.useCallback(() => setSheetRaw(null), [setSheetRaw]);
  // The product in view: the person's pick, unless a change started after it (the view follows the change).
  const [pick, setPick] = React.useState<{ id: string; at: number } | null>(null);
  const setFocus = React.useCallback((id: string) => setPick({ id, at: Date.now() }), []);
  const live = runningChange(r);
  const focusRaw = live && (!pick || live.at > pick.at) ? live.productId : (pick?.id ?? null);
  const focus = r.products.find((p) => p.id === focusRaw)?.id ?? r.products[0]?.id ?? "primary";
  const product = r.products.find((p) => p.id === focus) ?? r.products[0] ?? null;
  const [now, setNow] = React.useState(() => Date.now());
  // The hero's "drawing · n s" ticks whenever a picture is on its way (the first drawing or a new look later).
  const drawingNow = r.products.some((p) => p.conceptStatus === "pending");
  React.useEffect(() => {
    if (!drawingNow) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [drawingNow]);

  const openChange = React.useCallback(
    (id: string) => {
      const c = r.run?.changes.find((x) => x.id === id);
      if (c) setFocus(c.productId);
      setSheet({ kind: "change", start: { changeId: id } });
    },
    [r.run, setSheet, setFocus],
  );

  const savedProject = r.job?.projectId ? (projects.find((p) => p.id === r.job!.projectId) ?? null) : null;
  const name = runNameOf({ chatTitle: r.chat?.title, job: r.job, savedName: savedProject?.name });
  const w = waitingOf(r);
  const status = topStatusOf(r, w, !!savedProject);
  const openNeed = React.useCallback((key: string | null) => setSheet({ kind: "need", start: key }), [setSheet]);
  // What Buy credits should cover, in all: a build paused for credits needs its whole cost; else a change's.
  const buyNeed = r.job?.blocked === "credits" ? jobCost(r.job) : Math.max(1, r.shortBy ?? 0);
  const onStatus =
    status.act === "needs" ? () => openNeed(null) :
    status.act === "change" && w.priced[0] ? () => openChange(w.priced[0].id) :
    status.act === "credits" ? () => setSheet({ kind: "buy", need: buyNeed }) :
    status.act === "limit" ? () => router.push(LIMITS_HREF) :
    undefined;
  const more = () => setSheet({ kind: "more" });

  // A notice's deep link (`?need=q:<id>` / `issue:<key>` / `change:<id>` / `credits`): its sheet, once.
  const asked = params.get("need");
  const handled = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!asked || handled.current === asked) return;
    handled.current = asked;
    const [kind, ...rest] = asked.split(":");
    const id = rest.join(":");
    // The address asks for a sheet once (a notice's tap); the effect opens it, then takes the ask out of the address.
    /* eslint-disable react-hooks/set-state-in-effect */
    if (kind === "credits") setSheet({ kind: "buy", need: buyNeed });
    else if (kind === "limit") router.push(LIMITS_HREF);
    else if (kind === "change" && id) openChange(id);
    else if (kind === "q" || kind === "issue") openNeed(id ? `${kind === "q" ? "q" : "i"}:${id}` : null);
    /* eslint-enable react-hooks/set-state-in-effect */
    const next = new URLSearchParams(window.location.search);
    next.delete("need");
    router.replace(`${window.location.pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  }, [asked, buyNeed, router, setSheet, openNeed, openChange]);

  // ── before anything is drawn ──
  const thinking = !!r.ask?.thinking;
  if (r.stage === "reading" || thinking) return <Frame r={r} sheet={sheet} close={close} setSheet={setSheet} focus={focus} chatId={chatId}><ReadingStep r={r} name={name} onMore={more} /></Frame>;
  if (r.stage === "choosing") {
    const asking = !!r.ask && r.ask.at !== "plan" && !r.ask.done && (r.ask.pending.length > 0 || r.ask.asked.some((q) => q.id === r.ask!.at));
    return (
      <Frame r={r} sheet={sheet} close={close} setSheet={setSheet} focus={focus} chatId={chatId}>
        {asking ? (
          <QuestionStep r={r} name={name} onMore={more} />
        ) : (
          <PlanStep
            r={r}
            name={name}
            onMore={more}
            onBuy={(need) => setSheet({ kind: "buy", need })}
            onStart={(picked) => {
              const started = r.ask ? r.startAsk() : r.start(picked ?? []);
              if (!started) return;
              // No toast (owner 2026-12-09: "the toast is so bad"): the run screen says it once, in its own words.
              notify.offer();
            }}
          />
        )}
        {notify.sheet}
      </Frame>
    );
  }

  // ── the run: one scroll — the product (picture, tiles), then the conversation; at the foot the strip when
  // something waits and the chat box in every state (round 3, judge spec S5–S13) ──
  if (!product) return <RunSkeleton />;
  return (
    <RunMain
      r={r}
      chatId={chatId}
      name={name}
      status={status}
      onStatus={onStatus}
      focus={focus}
      product={product}
      setFocus={setFocus}
      sheet={sheet}
      setSheet={setSheet}
      close={close}
      now={now}
      buyNeed={buyNeed}
      openNeed={openNeed}
      savedProjectId={savedProject?.id ?? null}
      notifySheet={notify.sheet}
    />
  );
}

type Attached = { part: PickedPart } | { piece: ViewerPiece };

const draftKey = (chatId: string) => `ideeza:m:run-draft:${chatId}`;

function RunMain({
  r,
  chatId,
  name,
  status,
  onStatus,
  focus,
  product,
  setFocus,
  sheet,
  setSheet,
  close,
  now,
  buyNeed,
  openNeed,
  savedProjectId,
  notifySheet,
}: {
  r: Run;
  chatId: string;
  name: string;
  status: ReturnType<typeof topStatusOf>;
  onStatus?: () => void;
  focus: string;
  product: Run["products"][number];
  setFocus: (id: string) => void;
  sheet: SheetState | null;
  setSheet: (s: SheetState | null) => void;
  close: () => void;
  now: number;
  buyNeed: number;
  openNeed: (key: string | null) => void;
  savedProjectId: string | null;
  notifySheet: React.ReactNode;
}) {
  const router = useRouter();
  const { lowAt } = useSettings().credits;
  const { hydrated: planHydrated, sub } = useCreatePlan();
  const w = waitingOf(r);
  const several = r.products.length > 1;
  const active = activeChangeOf(r);
  const boxId = React.useId();
  // The screen's scroll area holds the conversation (the chat box sits in the footer, outside it).
  const logRef = React.useRef<HTMLDivElement>(null);
  const scrollOf = React.useCallback(() => (logRef.current?.closest(`[${SCROLL_ATTR}]`) as HTMLElement | null) ?? null, []);

  // The chat box's words, kept per chat while you come and go (UI only).
  const [draft, setDraftRaw] = React.useState("");
  React.useEffect(() => {
    /* eslint-disable-next-line react-hooks/set-state-in-effect -- read once, from this tab's store */
    setDraftRaw(window.sessionStorage.getItem(draftKey(chatId)) ?? "");
  }, [chatId]);
  const setDraft = React.useCallback(
    (v: string) => {
      setDraftRaw(v);
      try {
        if (v) window.sessionStorage.setItem(draftKey(chatId), v);
        else window.sessionStorage.removeItem(draftKey(chatId));
      } catch {
        /* a full or blocked store keeps the words on screen only */
      }
    },
    [chatId],
  );
  const [note, setNote] = React.useState<string | null>(null);
  const [attached, setAttached] = React.useState<Attached | null>(null);

  // Like every chat: it opens on the newest, and while you are there what comes next keeps it in view. Scrolled up to
  // read, nothing moves under you; "Latest" shows once something new arrived below.
  const [cardSeen, setCardSeen] = React.useState(false);
  const [atEnd, setAtEnd] = React.useState(true);
  const [unseen, setUnseen] = React.useState(false);
  const [workGone, setWorkGone] = React.useState(false);
  const endRef = React.useRef(true);
  React.useLayoutEffect(() => {
    const root = scrollOf();
    if (root) root.scrollTop = root.scrollHeight;
  }, [scrollOf]);
  React.useEffect(() => {
    const root = scrollOf();
    const log = logRef.current;
    if (!root || !log) return;
    const onScroll = () => {
      const end = root.scrollHeight - root.scrollTop - root.clientHeight < 48;
      endRef.current = end;
      setAtEnd(end);
      if (end) setUnseen(false);
    };
    onScroll();
    root.addEventListener("scroll", onScroll, { passive: true });
    let h = log.scrollHeight;
    const ro = new ResizeObserver(() => {
      const grew = log.scrollHeight > h + 1;
      h = log.scrollHeight;
      if (!grew) return;
      if (endRef.current) root.scrollTop = root.scrollHeight;
      else setUnseen(true);
    });
    ro.observe(log);
    // The foot growing (the strip, the keyboard) shrinks the view: stay on the newest if you were on it.
    const rootRo = new ResizeObserver(() => {
      if (endRef.current) root.scrollTop = root.scrollHeight;
    });
    rootRo.observe(root);
    return () => {
      rootRo.disconnect();
      root.removeEventListener("scroll", onScroll);
      ro.disconnect();
    };
  }, [scrollOf]);
  // The top bar's thumbnail stands in for the newest work card once it is scrolled out of view.
  const workKey = latestWorkKeyOf(r);
  React.useEffect(() => {
    const root = scrollOf();
    const work = document.getElementById(LATEST_WORK_ID);
    if (!root || !work) return;
    const io = new IntersectionObserver(([e]) => setWorkGone(!e.isIntersecting), { root, threshold: 0 });
    io.observe(work);
    return () => io.disconnect();
  }, [scrollOf, workKey]);
  React.useEffect(() => {
    const root = scrollOf();
    const card = document.getElementById(CHANGE_CARD_ID);
    if (!root || !card) {
      /* eslint-disable-next-line react-hooks/set-state-in-effect -- no card: nothing to watch */
      setCardSeen(false);
      return;
    }
    const io = new IntersectionObserver(([e]) => setCardSeen(e.isIntersecting), { root, threshold: 0.3 });
    io.observe(card);
    return () => io.disconnect();
  }, [scrollOf, active?.id, active?.status]);

  const toEnd = React.useCallback(() => {
    const root = scrollOf();
    if (root) root.scrollTo({ top: root.scrollHeight, behavior: "smooth" });
    setUnseen(false);
  }, [scrollOf]);
  const toCard = React.useCallback(() => document.getElementById(CHANGE_CARD_ID)?.scrollIntoView({ block: "center", behavior: "smooth" }), []);
  // A notice's `?need=change:<id>` and a status tap land on the card in the conversation.
  React.useEffect(() => {
    if (sheet?.kind !== "change") return;
    close();
    window.setTimeout(toCard, 60);
  }, [sheet, close, toCard]);

  const openPiece = (piece: ViewerPiece) => setSheet({ kind: "viewer", piece });
  const failedKinds = (product.booked?.items ?? []).filter((i) => i.status === "failed" && i.kind !== "assembly").map((i) => i.kind);

  // ── the strip (S12): what waits, one item a view ──
  const strip: StripItem[] = [];
  // A picture that didn't come out is said once, on the picture with its own Try again (not again down here).
  if (r.job?.blocked === "credits") {
    strip.push({ key: "credits", tone: "warning", headline: `Paused. This needs ${creditsWords(buyNeed)}.`, line: `You have ${r.balance}.`, action: "Buy credits", go: () => setSheet({ kind: "buy", need: buyNeed }) });
  } else if (r.job?.blocked === "cap") {
    strip.push({ key: "cap", tone: "warning", headline: "Paused: monthly limit reached.", action: "See limits", go: () => router.push(LIMITS_HREF) });
  } else {
    for (const n of w.needs) strip.push(needItemOf(n, several, () => openNeed(n.key)));
    if (w.priced[0] && !cardSeen) strip.push(changeItemOf(w.priced[0], toCard));
    if (!strip.length && r.paused) strip.push({ key: "stopped", tone: "neutral", headline: "Continue the build?", line: "Pieces already made stay.", action: "Continue", go: () => r.resume("Continue") });
    if (!strip.length && failedKinds.length)
      strip.push({
        key: "failed",
        tone: "error",
        headline: `The ${listWords(failedKinds.map((k) => PIECE_NAME[k]))} didn't finish.`,
        line: "Trying it again uses no more credits.",
        action: "Try again",
        go: () => r.talk("try again", { productId: product.id }),
      });
    // Credits, said above the chat box as the web says them (owner 2026-12-09: "when my credits run out, a warning
    // above my chat box; I buy them there"): a change it can't pay for, none left, or at your "Running low at" number.
    const credit = creditItemOf(r, lowAt, planHydrated ? nextCreditsAt(sub, now) : null, (need) => setSheet({ kind: "buy", need }));
    if (credit) strip.push(credit);
  }

  // ── the box (S11) ──
  const answering = (!!r.ask && !r.ask.done) || w.needs.some((n) => n.kind === "question");
  const thinking = active?.status === "thinking" ? active : null;
  const onStop = thinking ? () => r.stopChange(thinking.id) : r.working && !r.paused ? () => r.stop() : undefined;
  const stopLabel = thinking ? "Stop working out this change" : "Stop the build";
  const attachedLabel = attached
    ? "part" in attached
      ? partWordsOf(attached.part).label
      : attached.piece === "concept"
        ? "Concept"
        : PIECE_NAME[attached.piece]
    : null;
  const placeholder = attached
    ? `Ask about ${"part" in attached ? partWordsOf(attached.part).short : attached.piece === "concept" ? "the Concept" : `the ${PIECE_NAME[attached.piece]}`}…`
    : answering
      ? "Type your answer…"
      : "Ask for a change…";
  const send = (words: string): boolean => {
    setNote(null);
    const pieceKey: TabKey | null = attached && "piece" in attached ? (attached.piece as TabKey) : attached ? "3d" : null;
    const res = r.ask && !r.ask.done
      ? r.answerTyped(words)
      : r.talk(words, { productId: focus, piece: pieceKey, part: attached && "part" in attached ? attached.part : null });
    if (res === "later") {
      setNote(
        r.paused
          ? "The build is stopped. Say continue to carry on; changes open once it finishes. Your words are kept."
          : "Changes open once this build finishes. Your words are kept.",
      );
      return false;
    }
    if (!res) {
      setNote("Say what to change, or answer what waits for you.");
      return false;
    }
    setAttached(null);
    window.setTimeout(toEnd, 80);
    return true;
  };

  // The one brand fill on the screen, always: Save → Publish → Open project (the step forward). Everything else on the
  // page is a small quiet button (run-view `HIT`).
  const end = savedProjectId ? (
    <PublishAction projectId={savedProjectId} />
  ) : r.stage === "done" ? (
    <Button size="md" hierarchy="primary" onClick={() => setSheet({ kind: "save" })}>
      Save
    </Button>
  ) : undefined;

  const thumb =
    workGone && product.imageUrl ? (
      <button
        type="button"
        onClick={() => document.getElementById(LATEST_WORK_ID)?.scrollIntoView({ block: "start", behavior: "smooth" })}
        aria-label="Back to the picture"
        className="relative mr-3 size-[32px] shrink-0 overflow-hidden rounded-md bg-bg-subtle outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
      >
        <Image src={product.imageUrl} alt="" fill sizes="32px" className="object-cover" unoptimized />
      </button>
    ) : undefined;

  const onAsk = (what: Attached) => {
    close();
    setAttached(what);
    window.setTimeout(() => {
      toEnd();
      document.getElementById(boxId)?.focus();
    }, 120);
  };

  return (
    <Frame r={r} sheet={sheet} close={close} setSheet={setSheet} focus={focus} chatId={chatId} onFocus={setFocus} openPiece={openPiece} onAsk={onAsk}>
      <Screen
        top={
          <div className="flex flex-col">
            <TopBar
              back="/m/ai"
              align="start"
              title={name}
              sub={status.text}
              onSub={onStatus}
              // A question is brand everywhere, an issue warning everywhere (audit M16).
              subTone={status.act === "needs" && w.needs.some((n) => n.kind !== "question") ? "warning" : "default"}
              lead={thumb}
              end={end}
              actions={[{ icon: MoreHorizontalIcon, label: "More", onClick: () => setSheet({ kind: "more" }) }]}
            />
            {(r.working || r.stage === "drawing" || !!runningChange(r)) && !r.paused && (
              <div aria-hidden className="px-8">
                <TopProgress r={r} />
              </div>
            )}
          </div>
        }
        footer={
          <div className="relative flex flex-col gap-3 pb-5 pt-3">
            {unseen && !atEnd && (
              <div className="pointer-events-none absolute inset-x-0 -top-[40px] flex justify-center">
                <Button
                  hierarchy="secondary"
                  size="sm"
                  className={cn(HIT, "pointer-events-auto")}
                  iconLeading={<Icon icon={ArrowDown01Icon} size={14} />}
                  onClick={toEnd}
                >
                  New below
                </Button>
              </div>
            )}
            {strip.length > 0 && (
              <div className="px-8">
                <ActionStrip key={strip.map((s) => s.key).join("|")} items={strip} />
              </div>
            )}
            <PromptBox
              inputId={boxId}
              value={draft}
              onChange={(v) => {
                setDraft(v);
                if (note) setNote(null);
              }}
              onSubmit={send}
              sendKind="send"
              enhanceMode="change"
              enhanceOnText
              canSend
              placeholder={placeholder}
              onStop={onStop}
              stopLabel={stopLabel}
              chips={attachedLabel ? <PartChip label={attachedLabel} onRemove={() => setAttached(null)} /> : undefined}
              extra={r.stage === "done" && !answering ? <QualityPick r={r} /> : undefined}
              quiet
            />
            {note && (
              <p role="status" className={cn(T.meta, "px-8")}>
                {note}
              </p>
            )}
          </div>
        }
      >
        <div ref={logRef} className="flex min-h-full flex-col justify-end px-8 pb-8 pt-4">
          <Conversation
            r={r}
            focus={focus}
            onFocus={setFocus}
            now={now}
            onPiece={openPiece}
            onBuy={(need) => setSheet({ kind: "buy", need })}
            onVersions={() => setSheet({ kind: "versions" })}
            onIdea={setDraft}
          />
        </div>
      </Screen>
      {notifySheet}
    </Frame>
  );
}

/** The quality a change is made at, as on the web's chat box: a quiet word beside the mic, its M12 menu. A change
 *  already priced keeps its price (the engine prices it when it is worked out). */
function QualityPick({ r }: { r: Run }) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Quality: ${QUALITY_INFO[r.changeQuality].label}. Change it`}
        className={cn(T.meta, "-my-3 inline-flex min-h-[44px] items-center gap-1 rounded-md px-2 outline-none focus-visible:ring-2 focus-visible:ring-border-focus")}
      >
        {QUALITY_INFO[r.changeQuality].label}
        <Icon icon={ArrowDown01Icon} size={12} />
      </button>
      <ActionSheet
        open={open}
        onClose={() => setOpen(false)}
        title="Quality of the next change"
        items={(["low", "medium", "high"] as const).map((q) => ({
          label: `${QUALITY_INFO[q].label}${q === r.changeQuality ? " · picked" : ""}`,
          icon: SparklesIcon,
          onSelect: () => {
            r.setChangeQuality(q);
            setOpen(false);
          },
        }))}
      />
    </>
  );
}

/** The 2 pt line under the top bar while the run works: the build's own progress, or the change's. */
function TopProgress({ r }: { r: Run }) {
  const value = overallProgress(r);
  return (
    <div className="h-[2px] w-full overflow-hidden rounded-full bg-[color:var(--color-border-subtle)]">
      <div className="h-full bg-bg-brand transition-[width] duration-normal" style={{ width: `${Math.max(4, value)}%` }} />
    </div>
  );
}

/** Save is done: the project page's Publish (its own sheet), or Open project once it is out. */
function PublishAction({ projectId }: { projectId: string }) {
  const { projects } = useManualProjects();
  const project = projects.find((p) => p.id === projectId) ?? null;
  return project ? <PublishFor project={project} /> : null;
}

/** The step forward once saved: the screen's one brand fill. */
function PublishFor({ project }: { project: ManualProject }) {
  const status = useStatusOf(project);
  const brief = useProjectBrief(project.id);
  const options = publishOptionsOf(status, brief?.state.mintedAt != null);
  const href = `/m/projects/${encodeURIComponent(project.id)}`;
  return options ? (
    <Link href={`${href}?sheet=publish`} className={buttonVariants({ size: "md", hierarchy: "primary" })}>
      Publish
    </Link>
  ) : (
    <Link href={href} className={buttonVariants({ size: "md", hierarchy: "primary" })}>
      Open project
    </Link>
  );
}

/** The sheets every step of a run shares (⋯, Buy credits, Delete) and those of the run itself. */
function Frame({
  r,
  chatId,
  sheet,
  setSheet,
  close,
  focus,
  onFocus,
  openPiece,
  onAsk,
  children,
}: {
  r: Run;
  chatId: string;
  sheet: SheetState | null;
  setSheet: (s: SheetState | null) => void;
  close: () => void;
  focus: string;
  onFocus?: (id: string) => void;
  openPiece?: (piece: ViewerPiece) => void;
  /** The viewer's Ask about …: the run screen puts the part or piece in its chat box. */
  onAsk?: (what: { part: PickedPart } | { piece: ViewerPiece }) => void;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { projects } = useManualProjects();
  // The menu names the run as the top bar does (audit L2: two sources, two spellings).
  const runName = runNameOf({ chatTitle: r.chat?.title, job: r.job, savedName: projects.find((p) => p.id === r.job?.projectId)?.name });
  const built = r.stage === "done" || r.stage === "building";
  const several = r.products.length > 1;
  // The conversation is on the run screen itself now (round 3, P10), so ⋯ has no IDEEZA AI row; Versions and Steps
  // and costs live here (the page shows no spend). Only what is about this run (owner 2026-12-09: "why History, New
  // idea, Buy credits here?"): History and a new idea are the AI tab's, credits are asked for above the chat box when
  // they run low or out.
  const hasVersions = versionsOf(r.run, focus).length > 1;
  const items = [
    ...(hasVersions ? [{ label: "Versions", icon: WorkHistoryIcon, onSelect: () => setSheet({ kind: "versions" }) }] : []),
    ...(built && r.job ? [{ label: "Download files", icon: Download04Icon, onSelect: () => setSheet({ kind: "downloads" }) }] : []),
    ...(r.job ? [{ label: "Steps and costs", icon: ListViewIcon, onSelect: () => setSheet({ kind: "steps" }) }] : []),
    ...(several && r.flow.network.show ? [{ label: "Network", icon: Link01Icon, onSelect: () => setSheet({ kind: "network" }) }] : []),
    ...(r.job ? [{ label: "Edit on a computer", icon: LaptopIcon, onSelect: () => setSheet({ kind: "computer" }) }] : []),
    {
      label: "Report a problem",
      icon: Flag02Icon,
      onSelect: () => router.push(`/m/help/report?from=${encodeURIComponent(`/m/ai/chat/${chatId}`)}&details=${encodeURIComponent(`IDEEZA AI run: ${r.chat?.title ?? chatId}`)}`),
    },
    { label: "Delete this chat", icon: Delete02Icon, destructive: true, onSelect: () => setSheet({ kind: "delete" }) },
  ];
  const productId = focus;
  return (
    <>
      {children}
      <ActionSheet open={sheet?.kind === "more"} onClose={close} title={runName} items={items} />
      <BuyCreditsSheet open={sheet?.kind === "buy"} onClose={close} need={sheet?.kind === "buy" && sheet.need > 0 ? sheet.need : undefined} />
      <DeleteChatSheet chat={sheet?.kind === "delete" ? (r.chat ?? null) : null} onClose={close} onDeleted={() => router.replace("/m/ai")} />
      <EditOnComputerSheet open={sheet?.kind === "computer"} onClose={close} chatId={chatId} />
      {r.job && <StepsSheet r={r} open={sheet?.kind === "steps"} onClose={close} />}
      {r.job && <DownloadsSheet r={r} productId={productId} open={sheet?.kind === "downloads"} onClose={close} />}
      <Sheet open={sheet?.kind === "network"} onClose={close} title="Network" description="How the products talk to each other.">
        <NetworkCard flow={r.flow} />
      </Sheet>
      {r.job && r.flow.saveInfo && <SaveSheet open={sheet?.kind === "save"} job={r.job} info={r.flow.saveInfo} onClose={close} />}
      {r.run && (
        <DecisionSheet
          r={r}
          open={sheet?.kind === "need"}
          start={sheet?.kind === "need" ? sheet.start : null}
          onClose={close}
          onFocus={onFocus ?? noop}
          onOpenPiece={(pid, piece) => {
            onFocus?.(pid);
            setSheet({ kind: "viewer", piece: piece as ViewerPiece });
          }}
          onBuy={(need) => setSheet({ kind: "buy", need })}
        />
      )}
      {r.run && <VersionsSheet r={r} open={sheet?.kind === "versions"} productId={productId} onClose={close} />}
      {openPiece && r.job && (
        <PieceViewer
          r={r}
          productId={productId}
          piece={sheet?.kind === "viewer" ? sheet.piece : "concept"}
          open={sheet?.kind === "viewer"}
          onClose={close}
          onPiece={(piece) => setSheet({ kind: "viewer", piece })}
          onAsk={onAsk ?? noop}
          onIssue={(key) => setSheet({ kind: "need", start: `i:${key}` })}
          onProduct={onFocus}
        />
      )}
    </>
  );
}

const noop = () => {};

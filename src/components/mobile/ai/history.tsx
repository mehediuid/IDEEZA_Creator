"use client";

// History on a phone (master page "Text → Model": Prompt History 10702:174047
// and its details), on the web's History (history-list.ts): two tabs —
// Prompts (each chat, its newest drawing, its project and how many builds)
// and Builds (each build's state and progress, its project, the newest first,
// filtered by In progress / Ready / Needs attention) — and a search. A row
// opens the chat; a build row opens its pieces, a waiting or paused one says
// where it stands, and a failed one has Try
// again (the whole build, or only the pieces that failed) and its steps,
// each failed one with its own Retry. ⋯ on a prompt deletes it, with the
// web's rule for the builds that go with it.
//
// Each tab is one grouped list of clean rows (thumb, title with its time, one
// line of the prompt or the pieces); a failed build carries one disclosure row
// (Steps · k of n ready) with Try again at its end.
//
// An IDEEZA AI run (D1: every new idea on the phone) is listed as the web's History lists one
// (history-page.tsx): its one name (runNameOf), its build's picture, how many products, its one
// status in the engine's words (runStatusOf: "Waiting for your answers", "Ready to start",
// "1 question", "Ready · 1 issue"), "Not saved" once built and not saved, Needs attention when
// something waits for the maker; its rows open the run screen (/m/ai/chat/<id>) as it stands now,
// never the old build screen. Older chats keep their rows as they were.
//
// The tab, the filter and the search are client state kept in the address
// by replaceState: a tap never waits for the server and works offline, and a
// reload keeps them. The Figma draws this switch segmented (visual-10).

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AiMagicIcon, ArrowDown01Icon, ArrowUp01Icon, Delete02Icon, MoreHorizontalIcon, Refresh01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge } from "@/components/ideeza/badge";
import { Button } from "@/components/ideeza/button";
import { SearchInput } from "@/components/ideeza/search-input";
import { Tag } from "@/components/ideeza/tag";
import {
  HISTORY_FILTERS,
  buildEntries,
  filterCounts,
  narrowBuilds,
  narrowPrompts,
  promptEntries,
  type BuildEntry,
  type HistoryFilter,
  type HistoryTab,
  type PromptEntry,
} from "@/lib/create/history-list";
import { queuedAhead, rollupBuild, statusOf, useCreateHistory, type BuildItemKind, type BuildJob, type ChatSession } from "@/lib/create/history";
import { useAiRuns } from "@/lib/ai-run/store";
import { PIECE_NAME, PIECE_ORDER, runNameOf, runStatusOf, runUnsaved, type HeadlineTone } from "@/lib/ai-run/status";
import { useManualProjects } from "@/lib/manual/projects";
import { useDates } from "@/lib/settings/use-dates";
import { cn } from "@/lib/utils";
import { Screen } from "../screen";
import { TopBar } from "../top-bar";
import { T } from "../type";
import { LIST_CARD, LIST_DIVIDERS, LIST_ROW } from "../kit/list";
import { ActionSheet } from "../kit/sheet";
import { EmptyState } from "../kit/state";
import { ListBones } from "../kit/states";
import { useTabParam } from "../kit/tabs";
import { DeleteChatSheet } from "./delete-chat-sheet";

const TAB_VALUES: readonly HistoryTab[] = ["prompts", "builds"];
const FILTER_VALUES = HISTORY_FILTERS.map((f) => f.id) as readonly HistoryFilter[];
/** A run's status as a badge: what waits for the maker in the brand ink, a check's note in the warning's, a failure in
 *  the error's (the web's dot colours, STATUS_DOT). */
const HEADLINE_TONE: Record<HeadlineTone, "brand" | "success" | "error" | "warning" | "neutral"> = {
  needs: "brand",
  error: "error",
  busy: "neutral",
  review: "warning",
  ok: "success",
};

/** Rows shown at a time; Show more adds as many again (the web pages its History). */
const PAGE = 12;

const STATUS: Record<BuildEntry["status"], { word: string; tone: "brand" | "success" | "error" | "warning" | "neutral" }> = {
  waiting: { word: "Waiting", tone: "neutral" },
  building: { word: "Building", tone: "brand" },
  ready: { word: "Ready", tone: "success" },
  failed: { word: "Failed", tone: "error" },
  paused: { word: "Paused", tone: "warning" },
};

function firstPrompt(chat: ChatSession): string {
  const t = chat.turns.find((x) => x.role === "user");
  return t?.role === "user" ? t.text : chat.title;
}

function newestImage(chat: ChatSession): string | undefined {
  for (let i = chat.turns.length - 1; i >= 0; i--) {
    const t = chat.turns[i];
    if (t.role === "assistant" && t.status === "ready" && t.imageUrl) return t.imageUrl;
  }
  return undefined;
}

/** The search, kept in the address (`?q=`) by replaceState, so a reload keeps it. */
function useQueryParam(): [string, (q: string) => void] {
  const params = useSearchParams();
  const [query, setQuery] = React.useState(() => params.get("q") ?? "");
  const set = React.useCallback((q: string) => {
    setQuery(q);
    const sp = new URLSearchParams(window.location.search);
    if (q) sp.set("q", q);
    else sp.delete("q");
    const s = sp.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${s ? `?${s}` : ""}`);
  }, []);
  return [query, set];
}

export function AiHistory() {
  const [tab, setTab] = useTabParam<HistoryTab>("tab", TAB_VALUES, "prompts");
  const [filter, setFilter] = useTabParam<HistoryFilter>("filter", FILTER_VALUES, "all");
  const [query, setQuery] = useQueryParam();
  const [shown, setShown] = React.useState(PAGE);
  const [menuFor, setMenuFor] = React.useState<ChatSession | null>(null);
  const [deleting, setDeleting] = React.useState<ChatSession | null>(null);
  const { hydrated, chats, builds, attentionBuilds, retryBuild, retryBuildItem } = useCreateHistory();
  const { projects } = useManualProjects();
  // Chats that are IDEEZA AI runs: read for their words only (the engine is the run screen's).
  const runs = useAiRuns();
  const dates = useDates();
  const [now] = React.useState(() => Date.now());

  const { prompts, buildRows } = React.useMemo(() => {
    const projectName = new Map(projects.map((p) => [p.id, p.name]));
    const attention = new Set(attentionBuilds.map((a) => a.job.id));
    const inputs = builds.map((b) => {
      const rollup = rollupBuild(b);
      // A run's build says the run's own status: what waits for the maker, not "ready and unsaved" (the web's rule).
      const run = runs[b.chatId];
      const headline = run ? runStatusOf(run, b, chats.find((c) => c.id === b.chatId)) : null;
      return {
        id: b.id,
        chatId: b.chatId,
        title: b.projectChoiceName?.trim() || b.title,
        prompt: b.conceptPrompt,
        imageUrl: b.conceptImageUrl,
        createdAt: b.createdAt,
        updatedAt: b.updatedAt,
        startedAt: b.startedAt,
        endedAt: b.endedAt,
        queued: b.status === "queued",
        blocked: !!b.blocked,
        rollup: rollup.status,
        progress: rollup.progress,
        projectId: b.projectId,
        projectName: b.projectId ? projectName.get(b.projectId) : undefined,
        attention: run ? !!headline && ["needs", "review", "error"].includes(headline.tone) : attention.has(b.id),
        headline: run ? (headline ?? undefined) : undefined,
        unsaved: run ? runUnsaved(b) : undefined,
        ahead: queuedAhead(b, builds),
        products: [{ id: "primary", name: b.title, items: b.items }, ...(b.companions ?? []).map((c) => ({ id: c.id, name: c.name, items: c.items }))],
      };
    });
    const newestJob = (chatId: string) => builds.filter((b) => b.chatId === chatId).sort((a, b) => b.updatedAt - a.updatedAt)[0] ?? null;
    return {
      prompts: promptEntries(
        chats.map((c) => ({ id: c.id, title: c.title, prompt: firstPrompt(c), imageUrl: newestImage(c), updatedAt: c.updatedAt })),
        inputs,
      ).map((e): PromptEntry => {
        const run = runs[e.chatId];
        if (!run) return e;
        // The run's one name, its build's picture and its one status, as its run screen says them.
        const job = newestJob(e.chatId);
        const savedName = job?.projectId ? projectName.get(job.projectId) : undefined;
        return {
          ...e,
          name: runNameOf({ chatTitle: e.name, job, savedName }),
          imageUrl: job?.conceptImageUrl || e.imageUrl,
          status: runStatusOf(run, job, chats.find((c) => c.id === e.chatId)) ?? undefined,
          unsaved: runUnsaved(job),
          products: job ? 1 + (job.companions?.length ?? 0) : undefined,
        };
      }),
      buildRows: buildEntries(inputs, new Set(chats.map((c) => c.id))),
    };
  }, [chats, builds, projects, attentionBuilds, runs]);

  const buildById = React.useMemo(() => new Map(builds.map((b) => [b.id, b])), [builds]);
  // The same retry the build's own card offers: a build a system error stopped starts over;
  // otherwise only the pieces that failed run again (the web's History).
  const retry = (job: BuildJob) => {
    if (statusOf(job) === "failed") return retryBuild(job.id);
    for (const it of job.items) if (it.status === "failed") retryBuildItem(job.id, it.kind);
    for (const c of job.companions ?? []) for (const it of c.items) if (it.status === "failed") retryBuildItem(job.id, it.kind, c.id);
  };
  const retryStep = (row: BuildEntry, productId: string, kind: string) => {
    const job = buildById.get(row.id);
    if (!job) return;
    if (statusOf(job) === "failed") retryBuild(job.id);
    else retryBuildItem(job.id, kind as BuildItemKind, productId);
  };

  const counts = filterCounts(buildRows);
  const shownPrompts = narrowPrompts(prompts, query);
  const shownBuilds = narrowBuilds(buildRows, filter, query);
  const list = tab === "prompts" ? shownPrompts : shownBuilds;
  // A run needs attention while something in it waits for the maker; an older chat's build as before.
  const attentionCount =
    attentionBuilds.filter((a) => !a.job.attentionDismissedAt && !runs[a.job.chatId]).length + buildRows.filter((r) => runs[r.chatId] && r.attention).length;
  const setSearch = (q: string) => {
    setQuery(q);
    setShown(PAGE);
  };

  return (
    <Screen top={<TopBar back="/m/ai" title="History" />}>
      <div className="flex flex-col gap-6 px-8 pb-8 pt-2">
        <div role="tablist" aria-label="History" className="grid grid-cols-2 rounded-xl bg-bg-subtle p-1">
          {TAB_VALUES.map((t) => {
            const on = t === tab;
            const n = t === "prompts" ? prompts.length : buildRows.length;
            return (
              <button
                key={t}
                type="button"
                role="tab"
                id={`history-tab-${t}`}
                aria-controls="history-panel"
                aria-selected={on}
                tabIndex={on ? 0 : -1}
                onClick={() => {
                  setTab(t);
                  setFilter("all");
                  setShown(PAGE);
                }}
                className={cn(
                  T.rowTitle,
                  "relative inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-border-focus",
                  on ? "bg-bg-surface text-text-primary shadow-1" : "text-text-secondary",
                )}
              >
                {t === "prompts" ? "Prompts" : "Builds"} <span className="tabular-nums">{n}</span>
                {/* The web's attention dot on Builds: a build waits for the maker. */}
                {t === "builds" && attentionCount > 0 && (
                  <>
                    <span aria-hidden className="size-[8px] rounded-full bg-bg-error" />
                    <span className="sr-only">, {attentionCount} need attention</span>
                  </>
                )}
              </button>
            );
          })}
        </div>
        <SearchInput size="xl" value={query} onValueChange={setSearch} placeholder={tab === "prompts" ? "Search prompts" : "Search builds"} aria-label="Search" />
        {tab === "builds" && (
          <div className="-mx-8 flex gap-3 overflow-x-auto px-8 [scrollbar-width:none]">
            {HISTORY_FILTERS.map((f) => (
              <Tag
                key={f.id}
                selected={f.id === filter}
                onClick={() => {
                  setFilter(f.id);
                  setShown(PAGE);
                }}
              >
                {f.label} {counts[f.id]}
              </Tag>
            ))}
          </div>
        )}

        <div id="history-panel" role="tabpanel" aria-labelledby={`history-tab-${tab}`} className="flex flex-col gap-3">
          {!hydrated ? (
            <ListBones rows={5} />
          ) : list.length === 0 ? (
            <EmptyState
              icon={AiMagicIcon}
              title={query ? `No ${tab} match “${query}”` : tab === "builds" && filter !== "all" ? "No builds here" : tab === "prompts" ? "No prompts yet" : "No builds yet"}
              body={
                query
                  ? "Try other words."
                  : tab === "builds" && filter !== "all"
                    ? "None of your builds is in this state."
                    : tab === "prompts"
                      ? "Every idea you describe on the AI tab is kept here."
                      : "Builds appear here once a concept is built."
              }
              action={
                query
                  ? { label: "Clear search", onClick: () => setSearch("") }
                  : tab === "builds" && filter !== "all"
                    ? { label: "Show all", onClick: () => setFilter("all") }
                    : { label: "Describe an idea", href: "/m/ai" }
              }
            />
          ) : tab === "prompts" ? (
            // One grouped list of clean rows (ChatGPT's history), not a card per row.
            <ul aria-label="Prompts" className={cn(LIST_CARD, LIST_DIVIDERS)}>
              {shownPrompts.slice(0, shown).map((p) => {
                const chat = chats.find((c) => c.id === p.chatId) ?? null;
                return (
                  <li key={p.chatId} className="flex items-center">
                    <Link href={`/m/ai/chat/${encodeURIComponent(p.chatId)}`} className={cn(LIST_ROW, "min-w-0 flex-1 items-start gap-5 pr-2")}>
                      <Thumb url={p.imageUrl} />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="flex items-baseline justify-between gap-3">
                          <span className={cn(T.rowTitle, "truncate")}>{p.name}</span>
                          <span className={cn(T.meta, "shrink-0 text-text-tertiary")}>{dates.stamp(p.ts, now)}</span>
                        </span>
                        <span className={cn(T.meta, "truncate")}>
                          {!p.projectName && p.unsaved ? "Not saved · " : ""}
                          {p.prompt}
                        </span>
                        {p.status ? (
                          <span className="flex min-w-0 items-center gap-3 pt-1">
                            <Badge tone={HEADLINE_TONE[p.status.tone]} className="shrink-0 whitespace-nowrap">
                              {p.status.text}
                            </Badge>
                            <span className={cn(T.meta, "min-w-0 truncate text-text-tertiary")}>
                              {p.projectName ? `In ${p.projectName}` : ""}
                              {p.projectName && p.products && p.products > 1 ? " · " : ""}
                              {p.products && p.products > 1 ? `${p.products} products` : ""}
                            </span>
                          </span>
                        ) : (
                          <span className={cn(T.meta, "truncate text-text-tertiary")}>
                            {p.projectName ? `In ${p.projectName} · ` : ""}
                            {p.builds ? `${p.builds} ${p.builds === 1 ? "build" : "builds"}` : "No build yet"}
                          </span>
                        )}
                      </span>
                    </Link>
                    {chat && (
                      <button
                        type="button"
                        aria-label={`More for ${p.name}`}
                        onClick={() => setMenuFor(chat)}
                        className="mr-3 inline-flex size-[44px] shrink-0 items-center justify-center rounded-full text-[color:var(--color-icon-default)] outline-none transition-colors duration-fast hover:bg-bg-subtle active:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-border-focus"
                      >
                        <Icon icon={MoreHorizontalIcon} size={18} />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <ul aria-label="Builds" className={cn(LIST_CARD, LIST_DIVIDERS)}>
              {shownBuilds.slice(0, shown).map((b) => {
                const job = buildById.get(b.id);
                return <BuildRow key={b.id} row={b} run={!!runs[b.chatId]} now={now} onRetry={job ? () => retry(job) : undefined} onRetryStep={(productId, kind) => retryStep(b, productId, kind)} />;
              })}
            </ul>
          )}
          {hydrated && list.length > shown && (
            <Button hierarchy="ghost" size="xl" className="w-full" onClick={() => setShown((n) => n + PAGE)}>
              Show more
            </Button>
          )}
        </div>
      </div>
      <ActionSheet
        open={!!menuFor}
        onClose={() => setMenuFor(null)}
        title={menuFor?.title}
        items={[{ label: "Delete chat", icon: Delete02Icon, destructive: true, onSelect: () => setDeleting(menuFor) }]}
      />
      <DeleteChatSheet chat={deleting} onClose={() => setDeleting(null)} />
    </Screen>
  );
}

/** Where a waiting or paused build stands, in the web's words (history-builds useFacts, CRE-14); the
 *  row's badge already says Paused, so its line says only where to look. */
function waitFact(b: BuildEntry): string | null {
  if (b.status === "waiting") return b.ahead ? `${b.ahead} build${b.ahead === 1 ? "" : "s"} ahead in line` : "Next in line";
  if (b.status === "paused") return "open the build to see why";
  return null;
}

/** A build: tap opens its pieces; a waiting or paused one says where it stands; a failed one has Try again
 *  and its steps, each failed step with Retry. */
function BuildRow({
  row: b,
  run,
  now,
  onRetry,
  onRetryStep,
}: {
  row: BuildEntry;
  /** Its chat is an IDEEZA AI run. */
  run: boolean;
  now: number;
  onRetry?: () => void;
  onRetryStep: (productId: string, kind: string) => void;
}) {
  const dates = useDates();
  const [open, setOpen] = React.useState(false);
  const s = STATUS[b.status];
  const failed = b.status === "failed" && !b.older;
  const done = b.products.reduce((n, g) => n + g.done, 0);
  const all = b.products.reduce((n, g) => n + g.steps.length, 0);
  // A run's newest build opens its run screen, as it stands now; an older build of a run, or a chat's, its pieces.
  const href = run && !b.older ? `/m/ai/chat/${encodeURIComponent(b.chatId)}` : `/m/ai/build/${b.id}`;
  // A run's ready build says what still waits (its run screen's words); "Ready" only when nothing does.
  const badge =
    b.status === "ready" && b.headline && b.headline.tone !== "ok"
      ? { word: b.headline.text, tone: HEADLINE_TONE[b.headline.tone] }
      : { word: b.status === "building" && b.progress !== undefined ? `${s.word} · ${b.progress}%` : s.word, tone: s.tone };
  return (
    <li>
      <Link href={href} className={cn(LIST_ROW, "items-start gap-5")}>
        <Thumb url={b.imageUrl} />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex items-start justify-between gap-3">
            <span className={cn(T.rowTitle, "truncate")}>{b.name}</span>
            <Badge tone={badge.tone} className="shrink-0">
              {badge.word}
            </Badge>
          </span>
          <span className={cn(T.meta, "truncate")}>
            {b.products.length} {b.products.length === 1 ? "product" : "products"} · {done} of {all} pieces
            {b.projectName && b.projectName !== b.name ? ` · ${b.projectName}` : b.unsaved ? " · Not saved" : ""}
          </span>
          <span className={cn(T.meta, "text-text-tertiary")}>
            {dates.stamp(b.createdAt, now)}
            {b.older ? " · an older build of its chat" : ""}
            {waitFact(b) ? ` · ${waitFact(b)}` : ""}
          </span>
        </span>
      </Link>
      {/* A failed build: one disclosure row (Steps, how many are ready) with its one action at
          the end, not two buttons hung in the row (lens 5 / 6). */}
      {failed && (
        <div className="border-t-[length:var(--border-width-1)] border-solid border-border">
          <div className="flex items-center gap-3 pr-8">
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
              className={cn(LIST_ROW, "min-w-0 flex-1 gap-3 pr-2")}
            >
              <span className={T.rowTitle}>Steps</span>
              <span className={cn(T.meta, "truncate")}>
                {done} of {all} ready
              </span>
              <span className="ml-auto shrink-0 text-[color:var(--color-icon-default)]">
                <Icon icon={open ? ArrowUp01Icon : ArrowDown01Icon} size={18} />
              </span>
            </button>
            {onRetry && (
              <Button hierarchy="secondary" size="lg" iconLeading={<Icon icon={Refresh01Icon} size={16} />} onClick={onRetry}>
                Try again
              </Button>
            )}
          </div>
          {open && (
            <ul className={cn("mx-8 mb-4 rounded-lg bg-bg-subtle px-6", LIST_DIVIDERS)}>
              {b.products.flatMap((g) =>
                // The pieces in the web's one order, by their web names (D27).
                [...g.steps].sort((x, y) => PIECE_ORDER.indexOf(x.kind as BuildItemKind) - PIECE_ORDER.indexOf(y.kind as BuildItemKind)).map((st) => (
                  <li key={`${g.id}-${st.kind}`} className="flex min-h-[48px] items-center gap-4 py-2">
                    <span className={cn(T.rowTitle, "min-w-0 flex-1 truncate")}>
                      {b.products.length > 1 ? `${g.name} · ` : ""}
                      {PIECE_NAME[st.kind as BuildItemKind] ?? st.kind}
                    </span>
                    {st.status === "failed" ? (
                      <Button hierarchy="secondary" size="lg" onClick={() => onRetryStep(g.id, st.kind)}>
                        Retry
                      </Button>
                    ) : (
                      <span className={cn(T.meta, st.status === "ready" ? "text-text-success" : "text-text-tertiary")}>
                        {st.status === "ready" ? "Ready" : st.status === "building" ? `${Math.round(st.progress)}%` : "Waiting"}
                      </span>
                    )}
                  </li>
                )),
              )}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}

function Thumb({ url }: { url?: string }) {
  return (
    <span className="relative inline-flex size-[48px] shrink-0 items-center justify-center overflow-hidden rounded-lg bg-bg-brand-subtle text-[color:var(--color-icon-brand)]">
      {url ? <Image src={url} alt="" fill sizes="48px" className="object-cover" unoptimized /> : <Icon icon={AiMagicIcon} size={20} />}
    </span>
  );
}

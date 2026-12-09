"use client";

// The run keeper (phone AI flow, phase 1): mounted once at the phone's root, it owns the engine (`useRun`) of every
// run that still has work to do and of the run on screen, so a run goes on while the person is on another screen,
// and each run has exactly one owner (two owners would book two builds). Screens read a run with `useRunOf(chatId)`
// and never call `useRun` themselves. It also runs the PCB design check once a build has drawn the board (CL-095,
// the web page's own check) and, once a run is saved, moves what the run held for each product to its project row.

import * as React from "react";
import { useRun, type Run } from "@/components/ai-workspace/use-run";
import { boardCheckOf } from "@/lib/ai-run/board-check";
import { builtBoardProblems } from "@/lib/ai-run/built-board-check";
import { adoptRunDocs } from "@/lib/ai-run/hand-edit";
import { handViewOf, readHandViews } from "@/lib/ai-run/hand-views";
import { keptRunIds } from "@/lib/ai-run/keeper";
import { useAiRuns } from "@/lib/ai-run/store";
import { productsOf, useCreateHistory } from "@/lib/create/history";
import { rowOfBuildProduct } from "@/lib/manual/editor-scope";

type Published = Map<string, Run>;

type Keeper = {
  /** A screen showing this run: keep it while the screen is up. Returns the release. */
  hold: (chatId: string) => () => void;
  subscribe: (fn: () => void) => () => void;
  get: (chatId: string) => Run | null;
};

const KeeperContext = React.createContext<Keeper | null>(null);

/** The run on this screen, from the keeper; null until its engine is up. Holding it keeps the run going. */
export function useRunOf(chatId: string | null): Run | null {
  const keeper = React.useContext(KeeperContext);
  React.useEffect(() => (keeper && chatId ? keeper.hold(chatId) : undefined), [keeper, chatId]);
  return React.useSyncExternalStore(
    keeper?.subscribe ?? noSubscribe,
    () => (keeper && chatId ? keeper.get(chatId) : null),
    () => null,
  );
}
const noSubscribe = () => () => {};

export function RunKeeper({ children }: { children: React.ReactNode }) {
  const runs = useAiRuns();
  const { chats, builds } = useCreateHistory();
  const [held, setHeld] = React.useState<string[]>([]);
  const published = React.useRef<Published>(new Map());
  const listeners = React.useRef(new Set<() => void>());

  const keeper = React.useMemo<Keeper>(
    () => ({
      hold: (chatId) => {
        setHeld((h) => [...h, chatId]);
        return () =>
          setHeld((h) => {
            const i = h.indexOf(chatId);
            return i < 0 ? h : [...h.slice(0, i), ...h.slice(i + 1)];
          });
      },
      subscribe: (fn) => {
        listeners.current.add(fn);
        return () => listeners.current.delete(fn);
      },
      get: (chatId) => published.current.get(chatId) ?? null,
    }),
    [],
  );

  const onScreen = React.useMemo(() => [...new Set(held)], [held]);
  // Recounted whenever a run, a chat or a build changes; a finished build settles for two minutes, so look again then.
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);
  // `now` lags the real clock by at most 30 s: a build that just ended reads as still settling, so it stays kept.
  const kept = React.useMemo(() => keptRunIds(runs, chats, builds, onScreen, now), [runs, chats, builds, onScreen, now]);

  const publish = React.useCallback((chatId: string, run: Run | null) => {
    if (run) published.current.set(chatId, run);
    else published.current.delete(chatId);
    for (const fn of listeners.current) fn();
  }, []);

  return (
    <KeeperContext.Provider value={keeper}>
      {kept.map((id) => (
        <RunHost key={id} chatId={id} publish={publish} />
      ))}
      {children}
    </KeeperContext.Provider>
  );
}

/** One run's engine, its design check and its hand-over on Save. Renders nothing. */
function RunHost({ chatId, publish }: { chatId: string; publish: (chatId: string, run: Run | null) => void }) {
  const r = useRun(chatId, { autoStart: false });
  React.useEffect(() => {
    publish(chatId, r);
  });
  React.useEffect(() => () => publish(chatId, null), [chatId, publish]);
  useAutoBoardCheck(r);
  useAdoptOnSave(r);
  return null;
}

/** The PCB's design check, a moment after a build has drawn the board, once per version (CL-095): not on a board
 *  edited by hand on the web (its tab checks that one). The engine says how it went in the conversation. */
function useAutoBoardCheck(r: Run) {
  const done = React.useRef(new Set<string>());
  const { stage, run, job, boardChecked } = r;
  const chatId = r.chat?.id;
  React.useEffect(() => {
    if (stage !== "done" || !run || !job || !chatId) return;
    let views: ReturnType<typeof readHandViews> = {};
    try {
      views = readHandViews(window.localStorage, chatId);
    } catch {
      views = {};
    }
    const newest = (id: string) => Math.max(0, ...run.versions.filter((v) => v.productId === id).map((v) => v.at));
    const due = productsOf(job).filter((bp) => {
      const v = run.current[bp.id] ?? 1;
      if (done.current.has(`${bp.id}:${v}`)) return false;
      if (!run.versions.some((x) => x.productId === bp.id) || boardCheckOf(run, bp.id)) return false;
      return !handViewOf(views, bp.id, "pcb", newest(bp.id));
    });
    if (!due.length) return;
    const t = window.setTimeout(() => {
      for (const bp of due) {
        const v = run.current[bp.id] ?? 1;
        done.current.add(`${bp.id}:${v}`);
        let problems: string[] | null = null;
        try {
          problems = builtBoardProblems(job, bp, v);
        } catch {
          problems = null;
        }
        if (problems) boardChecked(bp.id, problems);
      }
    }, 800);
    return () => window.clearTimeout(t);
  }, [stage, run, job, chatId, boardChecked]);
}

/** Saved: what the run held for each product (a piece edited by hand on the web) goes to its project's row, as the web
 *  page does. No editor is open on the phone, so nothing is waiting to be written first. */
function useAdoptOnSave(r: Run) {
  const saved = r.flow.saveInfo?.mode.kind === "saved" ? r.flow.saveInfo.mode.project : null;
  const job = r.job;
  const chatId = r.chat?.id;
  React.useEffect(() => {
    if (!saved || !job || !chatId) return;
    let docs: Storage;
    try {
      docs = window.localStorage;
    } catch {
      return;
    }
    const views = readHandViews(docs, chatId);
    for (const bp of productsOf(job)) {
      const rowId = rowOfBuildProduct(saved, job.id, bp.id);
      if (!rowId) continue;
      adoptRunDocs(chatId, bp.id, { projectId: saved.id, rowId }, docs, Object.keys(views[bp.id] ?? {}).length > 0);
    }
  }, [saved, job, chatId]);
}

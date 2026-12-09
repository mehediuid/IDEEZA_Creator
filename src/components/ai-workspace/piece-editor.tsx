"use client";

// A piece in the project's own editor, inside the AI workspace's canvas (owner 2026-12-06: "PCB and Schematic must
// show the real design, not coloured boxes"; "Edit manually: this canvas changes and, inside it, the part opens —
// the Schematic for the Schematic, the PCB for the PCB — no popup").
//
// View (the Schematic and PCB tabs): the PCB software's drawing as it draws it — the schematic's symbols and wires,
// the board's footprints, tracks and copper, or the board in 3D — read only: a drag moves the drawing, Ctrl/⌘ + wheel
// and the view bar zoom it, nothing can be selected or changed.
// Edit (Edit manually, every piece): the same canvas becomes the editor with its tools, on that part only (the other
// parts are shut, hand-edit-lock.tsx + lib/pcb/mode-lock.ts); its top bar names what is being edited and ends with
// Cancel · Save. Save keeps the edit (the drawing shows it at once; the 3D Module keeps a picture of its viewer).
// Cancel puts every document of the product back as it was when the editor opened (asking first if anything changed).
//
// The documents are the product's: its saved project's row, or IDEEZA AI's run before it is saved (lib/ai-run/hand-
// edit.ts). They are filled from the build on the first look (the editor's own seed), and filled again when IDEEZA AI
// shows another version of the product.

import * as React from "react";
// The editors' own styles (their scroll bars, hover states, the ring that marks a part or a finding on the drawing):
// loaded with the project's editor pages, and here, where the same editors draw inside IDEEZA AI's canvas.
import "@/app/pcb/pcb-editor.css";
import dynamic from "next/dynamic";
import { createPortal } from "react-dom";
import { MinusSignIcon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, ConfirmDialog, IconButton, Spinner } from "@/components/ideeza";
import { EditorPlaceProvider, type EditorPlace } from "@/components/manual/editor-place";
import { HandLockProvider, type HandLock } from "@/components/manual/hand-edit-lock";
import { HAND_EDITOR, HAND_NAME, adoptRunDocs, restoreRow, rowChanged, runProjectId, settledBefore, snapshotRow, type HandPiece } from "@/lib/ai-run/hand-edit";
import { readHandViews } from "@/lib/ai-run/hand-views";
import { HAND_BAR_ID } from "./hand-edit";
import { ensureSeeded, readSeed, relayoutDue, type SeedBuilt } from "@/lib/manual/build-load-io";
import { editorKeysOf } from "@/lib/manual/editor-scope";
import type { EditorScope } from "@/lib/manual/p2-types";
import type { ManualFlowState } from "@/lib/manual/projects";
import { saveNow } from "@/lib/manual/save-status";
import { setModeLock } from "@/lib/pcb/mode-lock";
import { usePcbActions, usePcbDocScope, usePcbState } from "@/lib/pcb/store";
import type { Mode } from "@/lib/pcb/types";

/** Where a product's documents are and what fills them. */
export type PieceHost = {
  scope: EditorScope;
  /** The project's first row (the only one that may adopt a legacy document); the product itself for a run. */
  headRowId: string;
  productName: string;
  /** The build the documents are filled from. */
  built: SeedBuilt | null;
  /** IDEEZA AI's run before it is saved: its documents follow the version on screen. */
  run: boolean;
  /** A saved run's product: what the run held for it before Save comes to the row first (adoptRunDocs). */
  adopt?: { chatId: string; productId: string };
};

/** Save of the run: the run's documents of the product go to its row (the PCB software's pending write lands first). */
export function adoptRun(host: PieceHost, releasePcb: (scope: EditorScope) => boolean, docs: Storage): void {
  if (!host.adopt) return;
  const { chatId, productId } = host.adopt;
  releasePcb({ projectId: runProjectId(chatId), productId });
  const handMade = Object.keys(readHandViews(docs, chatId)[productId] ?? {}).length > 0;
  adoptRunDocs(chatId, productId, { projectId: host.scope.projectId, rowId: host.scope.productId }, docs, handMade);
}

function Opening({ what }: { what: string }) {
  return (
    <p role="status" className="absolute inset-0 flex items-center justify-center gap-4 text-sm text-text-secondary">
      <Spinner size={20} /> {what}
    </p>
  );
}

const PcbApp = dynamic(() => import("@/components/pcb/pcb-app").then((m) => m.PcbApp), {
  ssr: false,
  loading: () => <Opening what="Opening the drawing" />,
});
const ThreeApp = dynamic(() => import("@/components/3d/three-app").then((m) => m.ThreeApp), {
  ssr: false,
  loading: () => <Opening what="Opening the 3D Module" />,
});
const CodeApp = dynamic(() => import("@/components/code/code-app").then((m) => m.CodeApp), {
  ssr: false,
  loading: () => <Opening what="Opening the code" />,
});

const usesPcb = (piece: HandPiece) => piece === "wiring" || piece === "pcb";
const sameScope = (a: EditorScope | null, b: EditorScope) => !!a && a.projectId === b.projectId && a.productId === b.productId;

/** The 3D Module as its editor shows it, as a picture (WebP, at most 1280 px wide): the selection let go first (its
 *  Escape), so the move arrows aren't in it, then taken in a frame right after the editor draws it (its canvas keeps
 *  no copy between frames); null when nothing came out. */
function capture3d(): Promise<string | null> {
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  const frame = () => new Promise<void>((done) => window.requestAnimationFrame(() => done()));
  return new Promise((resolve) => {
    void frame()
      .then(frame)
      .then(() => {
        try {
          const canvas = document.querySelector<HTMLCanvasElement>(".pcb-app canvas");
          if (!canvas || !canvas.width || !canvas.height) return resolve(null);
          const scale = Math.min(1, 1280 / canvas.width);
          const out = document.createElement("canvas");
          out.width = Math.round(canvas.width * scale);
          out.height = Math.round(canvas.height * scale);
          const ctx = out.getContext("2d");
          if (!ctx) return resolve(null);
          ctx.drawImage(canvas, 0, 0, out.width, out.height);
          // A cleared frame comes out see-through: nothing to show.
          const px = ctx.getImageData(0, 0, out.width, out.height).data;
          let seen = false;
          for (let i = 3; i < px.length; i += 4 * 97) {
            if (px[i] > 0) {
              seen = true;
              break;
            }
          }
          resolve(seen ? out.toDataURL("image/webp", 0.85) : null);
        } catch {
          resolve(null);
        }
      });
  });
}

/** The product's documents ready for the editor: filled from the build on the first look; for a run, filled again
 *  when the version on screen isn't the one they came from. The PCB software also takes the product's board. */
function useSeeded(piece: HandPiece, host: PieceHost): boolean {
  const pcb = usePcbActions();
  const held = usePcbDocScope();
  const pcbHolds = sameScope(held, host.scope);
  const [seededFor, setSeededFor] = React.useState<string | null>(null);
  const key = `${host.scope.projectId}:${host.scope.productId}:${host.built?.ref.version ?? 0}`;
  React.useEffect(() => {
    let storage: Storage;
    try {
      storage = window.localStorage;
    } catch {
      return;
    }
    adoptRun(host, pcb.releaseScope, storage);
    const record = readSeed(host.scope, storage);
    const stale = host.run && !!record && !!host.built && record.from.version !== host.built.ref.version;
    // The board in memory is an older version's: the store lets go of it first (this runs again once it has).
    if (stale && usesPcb(piece) && pcbHolds) {
      pcb.releaseScope(host.scope);
      return;
    }
    // A board the build drew in an older layout and nobody changed is drawn again (ensureSeeded): the store lets go
    // of the old one first, so it doesn't write it back over the new one.
    if (!stale && record && usesPcb(piece) && pcbHolds && relayoutDue(host.scope, host.built, record, storage)) {
      pcb.releaseScope(host.scope);
      return;
    }
    if (stale) {
      for (const k of editorKeysOf(host.scope.projectId, [host.scope.productId])) {
        try {
          storage.removeItem(k);
        } catch {
          /* a blocked store keeps the older version */
        }
      }
    }
    ensureSeeded(host.scope, host.built, Date.now(), storage, host.headRowId);
    if (usesPcb(piece) && !pcbHolds) pcb.setDocScope(host.scope, host.headRowId);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the documents are in the browser's store, filled once per product and version
    setSeededFor(key);
  }, [key, piece, host, pcb, pcbHolds]);
  return seededFor === key && (!usesPcb(piece) || pcbHolds);
}

/** The PCB software on the right part: the Schematic, the PCB flat (2D) or the board in 3D; the drawing fitted to the
 *  canvas each time the part or the view changes. While editing, only that part opens. */
function usePcbPart(piece: HandPiece, pcbView: "2d" | "3d", ready: boolean, editing: boolean) {
  const pcb = usePcbActions();
  const mode = usePcbState().mode;
  const want: Mode = piece === "wiring" ? "schematic" : pcbView === "3d" ? "3d" : "pcb";
  // Editing the PCB opens on the flat board (where its parts and tracks are moved), whichever view was on; inside the
  // editor its own 2D · 3D then switch freely.
  const wasEditing = React.useRef(false);
  React.useEffect(() => {
    if (!ready || !usesPcb(piece)) return;
    const starting = editing && !wasEditing.current;
    wasEditing.current = editing;
    const target: Mode = starting && piece === "pcb" ? "pcb" : want;
    setModeLock(null);
    const free = editing && !starting && piece === "pcb" && (mode === "pcb" || mode === "3d");
    if (mode !== target && !free) pcb.setMode(target, { ask: false });
    if (editing) setModeLock(HAND_EDITOR[piece].mode ?? null);
  }, [ready, piece, want, mode, editing, pcb]);
  React.useEffect(() => () => setModeLock(null), []);
  // In a view the drawing fits itself (canvas-area.tsx), once the editor has loaded and its canvas has a size.

  // The product column is narrower than the editor's own page: while editing, the editor opens with its navigator (the
  // sheet list; the 3D Module's project panel, which reads the same flag inside IDEEZA AI) folded so the drawing has the
  // room; the editor's own chevron opens it again. Put back as it was after.
  const leftOn = usePcbState().viewTog["Left-Side panel"] !== false;
  const foldedLeft = React.useRef(false);
  const foldLeft = React.useEffectEvent(() => {
    if (!leftOn && !foldedLeft.current) return;
    pcb.setView("Left-Side panel", false);
    foldedLeft.current = true;
  });
  const unfoldLeft = React.useEffectEvent(() => {
    if (foldedLeft.current) pcb.setView("Left-Side panel", true);
    foldedLeft.current = false;
  });
  React.useEffect(() => {
    if (!editing || piece === "code") return;
    foldLeft();
    return () => unfoldLeft();
  }, [editing, piece]);
}

export function PieceEditor({
  piece,
  host,
  pcbView = "2d",
  editing,
  leaving = false,
  onStay,
  onDone,
}: {
  piece: HandPiece;
  host: PieceHost;
  /** The PCB's view in the workspace (2D first). */
  pcbView?: "2d" | "3d";
  editing: boolean;
  /** Another tab or product was chosen while editing: like Cancel, it asks first when something changed. */
  leaving?: boolean;
  /** Keep editing was chosen instead of leaving. */
  onStay?: () => void;
  /** Save or Cancel pressed: `saved` with the 3D Module's picture; `cancelled` with the documents already put back. */
  onDone?: (ended: "saved" | "cancelled", picture: string | null) => void;
}) {
  const pcb = usePcbActions();
  const ready = useSeeded(piece, host);
  usePcbPart(piece, pcbView, ready, editing);
  const name = HAND_NAME[piece];
  const step = HAND_EDITOR[piece].step as keyof ManualFlowState;

  // The documents as the editor opened them: what Save and Cancel compare with and Cancel puts back.
  const [before, setBefore] = React.useState<Record<string, string | null> | null>(null);
  React.useEffect(() => {
    if (!ready || !editing || before) return;
    // A board seeded from the build holds only what the build made; the PCB software writes it in full (its settings,
    // layers, sheet) the first time it saves. It writes it now, so the copy is the full board and opening is no change.
    if (usesPcb(piece)) pcb.flushDoc();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the copy is taken once the documents are ready
    setBefore(snapshotRow(host.scope.projectId, host.scope.productId, window.localStorage));
  }, [ready, editing, before, host.scope, piece, pcb]);
  const row = { projectId: host.scope.projectId, rowId: host.scope.productId };
  // What the editor wrote by itself as it opened (the 3D Module's settings panel) is folded in at the maker's first
  // touch, so Cancel with nothing done goes straight back and Save keeps no empty edit.
  const settled = React.useRef<Record<string, string | null> | null>(null);
  const settle = () => {
    if (!before) return null;
    if (!settled.current) {
      try {
        settled.current = settledBefore(before, snapshotRow(row.projectId, row.rowId, window.localStorage));
      } catch {
        settled.current = before;
      }
    }
    return settled.current;
  };
  const changed = () => {
    if (!before) return false;
    try {
      return rowChanged({ ...row, before: settle() ?? before }, window.localStorage);
    } catch {
      return true;
    }
  };
  const [asking, setAsking] = React.useState(false);
  const flush = () => {
    saveNow();
    if (usesPcb(piece)) pcb.flushDoc();
  };
  const putBack = () => {
    if (!before) return;
    // The PCB software lets go of the board first (its pending write lands now), so what is put back is what it
    // reads next; an editor that writes on its way out is put back again a moment later.
    if (usesPcb(piece)) pcb.releaseScope(host.scope);
    const docs = window.localStorage;
    restoreRow({ before }, docs);
    window.setTimeout(() => restoreRow({ before }, docs), 600);
    window.setTimeout(() => restoreRow({ before }, docs), 1500);
  };
  const save = async () => {
    flush();
    if (!changed()) {
      onDone?.("cancelled", null);
      return;
    }
    const picture = piece === "3d" ? await capture3d().catch(() => null) : null;
    onDone?.("saved", picture);
  };
  const cancel = () => {
    flush();
    if (changed()) setAsking(true);
    else onDone?.("cancelled", null);
  };
  // Leaving for another tab or product: the same as Cancel.
  const leave = React.useEffectEvent(cancel);
  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the workspace asked to leave; the editor answers it
    if (leaving && editing) leave();
  }, [leaving, editing]);

  // What is edited · Cancel · Save go to the workspace header's end (HAND_BAR_ID), where Download · Save were, so the
  // editor's own bar keeps its width for its menus; without that slot (another layout) the editor's bar holds them.
  const [bar, setBar] = React.useState<HTMLElement | null>(null);
  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the header's slot is there once both are on screen
    setBar(editing ? document.getElementById(HAND_BAR_ID) : null);
  }, [editing]);
  const inHeader = !!bar;
  const editingWhat = `Editing the ${name} by hand`;
  // In the workspace's top bar: the piece tabs' 28 px, as its own Save (owner 2026-12-08); in the editor's bar, sm.
  const buttons = (size: "sm" | "bar") => {
    const s = size === "bar" ? "h-[28px] rounded-[var(--radius-md)] px-3" : undefined;
    return (
      <>
        <Button size="sm" className={s} hierarchy="secondary" onClick={cancel}>
          Cancel
        </Button>
        <Button size="sm" className={s} hierarchy="primary" aria-label={`Save the ${name} and go back to IDEEZA AI`} onClick={() => void save()}>
          Save
        </Button>
      </>
    );
  };
  const place = React.useMemo<EditorPlace>(
    () => ({
      step,
      scope: { scope: host.scope, headRowId: host.headRowId, productName: host.productName },
      view: !editing,
      // The product's name is in the workspace's header right above.
      ...(inHeader
        ? {}
        : {
            title: <p className="min-w-0 truncate text-sm font-semibold text-text-primary">{editingWhat}</p>,
            actions: buttons("sm"),
          }),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- save and cancel read the latest documents when pressed
    [step, host.scope, host.headRowId, host.productName, editing, name, before, inHeader],
  );
  const lock = React.useMemo<HandLock>(() => ({ step, mode: HAND_EDITOR[piece].mode, name }), [step, piece, name]);

  const App = usesPcb(piece) ? PcbApp : piece === "3d" ? ThreeApp : CodeApp;
  return (
    <div
      className="relative min-h-0 min-w-0 flex-1"
      // A view only looks: a double click never starts editing a label.
      onDoubleClickCapture={editing ? undefined : (e) => e.stopPropagation()}
      // The maker's first touch: what the editor wrote by itself until now isn't theirs.
      onPointerDownCapture={editing ? () => void settle() : undefined}
      onKeyDownCapture={editing ? () => void settle() : undefined}
    >
      {!ready || (editing && !before) ? (
        <Opening what={editing ? `Opening the ${name}` : "Opening the drawing"} />
      ) : (
        <EditorPlaceProvider value={place}>
          <HandLockProvider value={editing ? lock : null}>
            <App key={`${host.scope.projectId}:${host.scope.productId}`} />
          </HandLockProvider>
        </EditorPlaceProvider>
      )}
      {editing &&
        bar &&
        createPortal(
          <>
            <p className="min-w-0 truncate text-sm leading-sm text-text-secondary">{editingWhat}</p>
            {buttons("bar")}
          </>,
          bar,
        )}
      <ConfirmDialog
        open={asking}
        title={`Discard your changes to the ${name}?`}
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        onConfirm={() => {
          setAsking(false);
          putBack();
          onDone?.("cancelled", null);
        }}
        onCancel={() => {
          setAsking(false);
          onStay?.();
        }}
      >
        {`The ${name} goes back to how it was when you opened it. IDEEZA AI's version stays as it is.`}
      </ConfirmDialog>
    </div>
  );
}

/** The drawing's zoom, for the canvas's view bar: − %, +; the percentage fits the drawing to the canvas. The PCB in 3D
 *  has the same three (owner 2026-12-08: "PCB 2D and 3D get the same controls"): the camera steps nearer or back, and
 *  the percentage, how near it stands against the fitted view, brings the whole board back into view. */
export function DrawingZoom() {
  const pcb = usePcbActions();
  const state = usePcbState();
  const in3d = state.mode === "3d";
  const zoom = in3d ? state.pcb3d.zoom : state.zoom;
  const pct = `${Math.round(zoom * 100)}%`;
  return (
    <>
      <IconButton
        size="sm"
        hierarchy="ghost"
        aria-label="Zoom out"
        icon={<Icon icon={MinusSignIcon} />}
        onClick={() => (in3d ? pcb.pcb3dZoomBy(1 / 1.25) : pcb.zoomOut())}
      />
      <Button
        type="button"
        size="sm"
        hierarchy="ghost"
        aria-label={`Zoom ${pct}. Fit the ${in3d ? "board" : "drawing"}`}
        className="min-w-[48px] tabular-nums"
        onClick={() => (in3d ? pcb.pcb3dFit() : pcb.zoomFit("drawing", 160))}
      >
        {pct}
      </Button>
      <IconButton
        size="sm"
        hierarchy="ghost"
        aria-label="Zoom in"
        icon={<Icon icon={PlusSignIcon} />}
        onClick={() => (in3d ? pcb.pcb3dZoomBy(1.25) : pcb.zoomIn())}
      />
    </>
  );
}

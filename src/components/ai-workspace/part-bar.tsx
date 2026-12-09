"use client";

// What a picked part offers, under the drawing (owner 2026-12-08, on the dev team's schematic canvas: "a part
// selected opens a bar at the bottom — we keep only what we need: Add to chat, since picking it needs no tag in the
// chat, I add it if I want; View on board"). One bar in the view bar's style, over it: the part's reference and value,
// Add to chat, and on the Schematic View on PCB (on the PCB View on schematic) — the same part on the other drawing,
// picked there and ringed once where it sits. Nothing picked: one quiet line at the bottom right says a click picks a
// part (owner 2026-12-08: over the zoom it sat in a weird place — "it could be left or right"). Esc, or a click on
// nothing, lets it go.
//
// The Schematic also has, at the top left, Jump to section (owner: "it is needed"): the sheet's titled blocks, each
// fitted to the canvas; and, at the bottom left, its facts in quiet words (owner: "parts and nets matter less to the
// maker, but the info matters"): how many parts and nets, and what the electrical check finds — a finding opens on the
// part it is about.
//
// The PCB (owner 2026-12-08, on the dev team's PCB canvas: Manufacture, Open KiCad and the tool column out; "plan the
// rest as before" → "Build as recommended") has, at the top left, Layers: the PCB software's own layers, each shown or
// hidden in this view only (the board and its saved layers never change); and at the bottom left its parts, its size,
// and the PCB software's own design check (DRC) with a manufacturing check — passed or how many problems; it opens
// the design check panel at the canvas's right (design-check-panel.tsx; owner 2026-12-08, on the dev team's DRC
// panel: "this is for the DRC check; it's needed"). The check's result goes into the run (`BoardCheckProvider`), where
// it answers the Board's "has not run" issue. A finding picked from that panel (Select it on the board) is picked on the
// canvas as a click picks: the net's copper selected, the place framed, and the same bar named "Net DIN" with Add to
// chat (the finding's tag) and View on schematic (the net's wires, labels and pins) — on the schematic, View on PCB.

import * as React from "react";
import { Alert02Icon, ArrowDown01Icon, BubbleChatAddIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, Divider, Menu, buttonVariants } from "@/components/ideeza";
import { KIND_ICON } from "@/components/create/build-status";
import type { AssemblyPart } from "@/lib/three/assembly";
import {
  boardSizeWordsOf,
  checkWordsOf,
  designWordsOf,
  partAt,
  partWordsOf,
  pickedPart,
  sectionsOf,
  sheetFactsOf,
  twinOf,
  type DrawingScope,
} from "@/lib/pcb/part-of";
import { BOARD_AT, designCheckListOf, type BoardCheck as DesignCheckList, type CheckRow } from "@/lib/pcb/design-check";
import { PX_PER_MM } from "@/lib/pcb/drc";
import { usePcbActions, usePcbDocScope, usePcbState } from "@/lib/pcb/store";
import { computeNets } from "@/lib/pcb/nets";
import { layerShown, type FindingAbout } from "@/lib/pcb/types";
import type { BoardCheck as RunBoardCheck } from "@/lib/ai-run/store";
import type { IssueRow } from "@/lib/ai-run/status";
import type { EditorScope } from "@/lib/manual/p2-types";
import { cn } from "@/lib/utils";
import { tagOfDrawing, usePartPick, type PickedPart } from "./part-pick";

/** The drawing in view is this one: the Schematic, or the PCB flat or in 3D (owner 2026-12-08: "PCB 2D and 3D get the
 *  same controls" — the part bar, the pick hint, Layers and the design check read the board in either view). */
export const inView = (mode: string, scope: DrawingScope) => mode === scope || (scope === "pcb" && mode === "3d");

/** The bar's frame: the view bar's own (zoom-frame.tsx). */
const BAR = "flex max-w-full flex-wrap items-center justify-center gap-1 rounded-lg border border-solid border-border bg-bg-surface p-1";

/** A part's bar: its reference and value, Add to chat, and the same part on the other drawing. */
export function PartBar({
  refName,
  value,
  added,
  onAdd,
  other,
}: {
  refName: string;
  value: string;
  /** It is the part in the chat box now. */
  added: boolean;
  onAdd: () => void;
  /** View on PCB / View on schematic, when the part has its twin there. */
  other?: { label: string; icon: React.ComponentProps<typeof Icon>["icon"]; onClick: () => void } | null;
}) {
  return (
    <div role="toolbar" aria-label={`${refName}, picked`} className={BAR}>
      <p className="min-w-0 truncate px-3 text-sm leading-sm">
        <span className="font-semibold text-text-primary">{refName}</span>
        {/* On a phone-wide canvas the reference alone, so the bar stays one line. */}
        {value && <span className="text-text-secondary [@container(max-width:480px)]:sr-only"> {value}</span>}
      </p>
      <Divider orientation="vertical" className="mx-1 h-[20px]" />
      <Button
        type="button"
        size="sm"
        hierarchy="ghost"
        disabled={added}
        iconLeading={<Icon icon={added ? Tick02Icon : BubbleChatAddIcon} size={16} />}
        onClick={onAdd}
      >
        {added ? "In the chat" : "Add to chat"}
      </Button>
      {other && (
        <Button type="button" size="sm" hierarchy="ghost" iconLeading={<Icon icon={other.icon} size={16} />} onClick={other.onClick}>
          {other.label}
        </Button>
      )}
    </div>
  );
}

/** Esc lets the picked part go, unless the key is someone else's (a field, an open menu or dialog). It comes first and
 *  is the key's only use: a design check panel open beside the board closes on the next Esc, not this one. */
export function useLetGoOnEscape(on: boolean, letGo: () => void) {
  const go = React.useEffectEvent(letGo);
  React.useEffect(() => {
    if (!on) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable || t.closest("[role=dialog],[role=menu]"))) return;
      e.preventDefault();
      go();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [on]);
}

/** The Schematic's or the PCB's bar: the part picked on the drawing in view; nothing while none is (PickHint says how). */
export function DrawingPartBar({
  scope,
  productId,
  parts,
  onOther,
}: {
  scope: DrawingScope;
  productId: string;
  /** The product's 3D model parts: a part added to the chat is the model's part with the same reference. */
  parts: AssemblyPart[];
  /** Show the other drawing (the workspace's PCB or Schematic tab). */
  onOther: (to: DrawingScope) => void;
}) {
  const state = usePcbState();
  const actions = usePcbActions();
  const { picked, setPicked } = usePartPick();
  const part = inView(state.mode, scope) ? pickedPart(state.objects, state.selectedIds, scope) : null;
  // A design-check finding picked from its panel (Select it on the board): named here as a picked part is (owner
  // 2026-12-08: "selected from there, it is selected in the canvas — everything the same as the normal behaviour").
  // A part's finding picks the part, whose own bar shows.
  const finding = part ? null : heldFindingOf(state, scope);
  const net = finding?.net;
  const { objects, schematicSheets, activeSheetId } = state;
  const netThere = React.useMemo(
    () => (scope === "pcb" && net ? schematicNetOf(objects, schematicSheets[0]?.id, activeSheetId, net) : null),
    [scope, net, objects, schematicSheets, activeSheetId],
  );
  useLetGoOnEscape(!!part || !!finding, () => {
    if (finding && state.highlightedNet) actions.highlightNet(null);
    actions.selectPlaced(null);
  });
  // A finding let go (Esc, a click on nothing or on a part), on either drawing, takes its lit net with it.
  const markHeld = !!state.findingMark && state.findingMark.ids === state.selectedIds;
  const wasHeld = React.useRef(false);
  const goDark = React.useEffectEvent(() => {
    if (state.highlightedNet) actions.highlightNet(null);
  });
  React.useEffect(() => {
    if (wasHeld.current && !markHeld) goDark();
    wasHeld.current = markHeld;
  }, [markHeld]);

  if (finding) {
    // Its tag says what it found and where, as the panel's Add to chat did; the other drawing shows the same net.
    const tag: PickedPart = {
      productId,
      id: `drc:${finding.key}`,
      name: finding.title,
      ref: finding.place ?? "Design check",
      system: "board",
      from: scope,
      finding: true,
    };
    const added = !!picked && picked.productId === productId && picked.id === tag.id;
    const other =
      scope === "schematic"
        ? {
            label: "View on PCB",
            icon: KIND_ICON.pcb,
            onClick: () => {
              showFinding(rowOf(finding), objects, actions);
              onOther("pcb");
            },
          }
        : netThere
          ? {
              label: "View on schematic",
              icon: KIND_ICON.wiring,
              onClick: () => {
                // The net's wires, labels and pins picked there before the drawing switches: it arrives fitted round
                // them.
                actions.selectFinding(netThere.ids, netThere.box, false, finding);
                actions.zoomFit("view", 160);
                onOther("schematic");
              },
            }
          : null;
    return <PartBar refName={tag.ref} value={finding.title} added={added} onAdd={() => setPicked(tag)} other={other} />;
  }
  if (!part) return null;

  const { ref, value } = partWordsOf(state.objects, part);
  const source = part.scope === "pcb" ? (twinOf(state.objects, part) ?? part) : part;
  const category = typeof source.props?.category === "string" ? source.props.category : undefined;
  const tag: PickedPart = tagOfDrawing({ id: part.id, ref, value, category }, parts, productId, scope);
  const added = !!picked && picked.productId === productId && picked.ref === ref;
  const twin = twinOf(state.objects, part);
  const to: DrawingScope = scope === "schematic" ? "pcb" : "schematic";
  return (
    <PartBar
      refName={ref}
      value={value}
      added={added}
      onAdd={() => setPicked(tag)}
      other={
        twin
          ? {
              label: to === "pcb" ? "View on PCB" : "View on schematic",
              icon: KIND_ICON[to === "pcb" ? "pcb" : "wiring"],
              onClick: () => {
                // Picked and ringed there before the drawing switches: it arrives fitted, with the part lit.
                actions.showPart(twin.id);
                onOther(to);
              },
            }
          : null
      }
    />
  );
}

/** While nothing is picked on the drawing in view, at the bottom right in the facts' quiet words: how to pick a part.
 *  A canvas too narrow for a line beside the view bar leaves it out, as it leaves out the counts. */
export function PickHint({ scope }: { scope: DrawingScope }) {
  const state = usePcbState();
  if (!inView(state.mode, scope) || pickedPart(state.objects, state.selectedIds, scope) || heldFindingOf(state, scope)) return null;
  return <p className="truncate text-sm leading-sm text-text-tertiary">Click a part to pick it</p>;
}

/** Jump to section: the schematic's titled blocks, each fitted to the canvas; the whole sheet first. */
export function SectionJump() {
  const state = usePcbState();
  const actions = usePcbActions();
  const sections = React.useMemo(
    () => (state.mode === "schematic" ? sectionsOf(state.objects) : []),
    [state.mode, state.objects],
  );
  if (sections.length < 2) return null;
  return (
    <Menu
      label="Sections of the schematic"
      items={[
        { id: "sheet", label: "Whole sheet", onSelect: () => actions.zoomFit("drawing", 160) },
        ...sections.map((s) => ({ id: s.title, label: s.title, onSelect: () => actions.zoomToBox(s.box, 96) })),
      ]}
      trigger={(t) => (
        <button type="button" {...t} className={cn(buttonVariants({ hierarchy: "secondary", size: "sm" }), "bg-bg-surface")}>
          Jump to section
          <Icon icon={ArrowDown01Icon} size={14} />
        </button>
      )}
    />
  );
}

/** The PCB's layers the view can show or hide, in the PCB software's own names. */
const VIEW_LAYERS = ["top", "bottom", "topSilk", "bottomSilk", "outline"];

/** Layers, at the top left of the PCB: each of the board's main layers on or off, in this view only — flat or in 3D, the
 *  same layers stay hidden (in 3D the Board Outline is the board itself). Leaving the PCB (another tab, Edit manually)
 *  shows every layer again. */
export function LayersMenu() {
  const state = usePcbState();
  const actions = usePcbActions();
  const { setViewLayerHidden } = actions;
  React.useEffect(() => () => setViewLayerHidden(null), [setViewLayerHidden]);
  if (!inView(state.mode, "pcb")) return null;
  const layers = VIEW_LAYERS.flatMap((id) => state.pcbLayers.filter((l) => l.id === id && l.visible));
  const hidden = layers.filter((l) => !layerShown(state, l)).length;
  return (
    <Menu
      label="Layers of the PCB"
      items={layers.map((l) => {
        const shown = layerShown(state, l);
        return { id: l.id, label: l.name, checked: shown, onSelect: () => actions.setViewLayerHidden(l.id, shown) };
      })}
      trigger={(t) => (
        <button type="button" {...t} className={cn(buttonVariants({ hierarchy: "secondary", size: "sm" }), "bg-bg-surface")}>
          {hidden ? `Layers · ${hidden} hidden` : "Layers"}
          <Icon icon={ArrowDown01Icon} size={14} />
        </button>
      )}
    />
  );
}

/** Where a board's design check goes once it has run, and what the run keeps of it: the run keeps it for the product's
 *  version on screen. Also the run's other checks of a piece (the 3D Module's assembly check: fit and power) and the
 *  way to one in the conversation, as a tab's warning opens it. */
export type BoardCheckLink = {
  report: (productId: string, problems: string[], again?: boolean) => void;
  checkOf: (productId: string) => RunBoardCheck | null;
  issuesOf?: (productId: string, piece: "pcb" | "assembly") => IssueRow[];
  showIssue?: (row: IssueRow) => void;
};
const BoardCheckContext = React.createContext<BoardCheckLink | null>(null);
export const BoardCheckProvider = BoardCheckContext.Provider;
export const useBoardCheckLink = () => React.useContext(BoardCheckContext);

/** The board in view's design check — the PCB software's whole DRC (the same as its Run DRC) and the manufacturing
 *  check. `again` (the panel's Run again) works it out anew. Every finding counts (owner 2026-12-08: the panel's Add to
 *  chat and Ignore aren't needed). */
export function useBoardCheck(again = 0): DesignCheckList {
  const state = usePcbState();
  const { objects, pcbBoard, pcbDrcConfig, pcbDiffPairs, pcbNetClasses, pcbEqualLength, pcbPadPairs } = state;
  return React.useMemo(
    () => designCheckListOf({ objects, pcbBoard, pcbDrcConfig, pcbDiffPairs, pcbNetClasses, pcbEqualLength, pcbPadPairs }),
    // `again` is the Run again press: the same board worked out anew.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [objects, pcbBoard, pcbDrcConfig, pcbDiffPairs, pcbNetClasses, pcbEqualLength, pcbPadPairs, again],
  );
}

/** The drawing's facts in quiet words, at the bottom left: on the Schematic parts · nets and its electrical check, on
 *  the PCB parts · size and its design check, which opens the design check panel. The counts fold away on a narrow
 *  canvas; the check stays. */
export function SheetFacts({
  scope,
  productId,
  of,
  check,
}: {
  scope: DrawingScope;
  productId?: string;
  of?: EditorScope;
  /** The PCB's design check panel: open or not, and the line that opens or closes it. */
  check?: { open: boolean; onToggle: () => void };
}) {
  return scope === "pcb" ? <BoardFacts productId={productId} of={of} check={check} /> : <SchematicFacts />;
}

/** Shows a design-check finding on the board, picked on the canvas as a click would pick it (owner 2026-12-08: "the
 *  select icon there doesn't select it on the canvas"): the part it names, picked and ringed; a net in pieces, all of its
 *  copper picked and lit, and the place the pieces part framed with a picked part's dashed line and ringed once; else
 *  the copper it names, picked, framed and ringed where it is. The view fits round it (the canvas's own fit follows the
 *  picked finding, so it holds when the drawing opens or resizes), never nearer than 28 mm across. Esc, or a click on
 *  nothing, lets it go. */
export function showFinding(
  row: FindingRow,
  objects: ReturnType<typeof usePcbState>["objects"],
  actions: ReturnType<typeof usePcbActions>,
) {
  const about = aboutOf(row);
  const pcb = objects.filter((o) => o.scope === "pcb");
  type Box = { minX: number; minY: number; maxX: number; maxY: number };
  // The frame's room round what it frames (3 mm).
  const frame = 30;
  const around = (x: number, y: number, r: number): Box => ({ minX: x - r, minY: y - r, maxX: x + r, maxY: y + r });
  const grow = (b: Box): Box => ({ minX: b.minX - frame, minY: b.minY - frame, maxX: b.maxX + frame, maxY: b.maxY + frame });
  const boxOf = (of: typeof pcb): Box => {
    const xs = of.flatMap((o) => [o.x, o.endX ?? o.x]);
    const ys = of.flatMap((o) => [o.y, o.endY ?? o.y]);
    return { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) };
  };
  if (row.partId) {
    const part = pcb.find((o) => o.id === row.partId);
    actions.showPart(row.partId);
    if (!part) return;
    // The part draws its own picked outline: no frame of the finding's own.
    actions.selectFinding([part.id], around(part.x, part.y, frame), false, about);
    return actions.zoomFit("view", 160);
  }
  const spot = row.at ? { x: BOARD_AT + row.at.x * PX_PER_MM, y: BOARD_AT + row.at.y * PX_PER_MM } : null;
  const named = (row.issue?.ids ?? []).flatMap((id) => pcb.filter((o) => o.id === id));
  const copper = row.net ? pcb.filter((o) => o.net === row.net) : [];
  const picked = copper.length ? copper : named;
  // The place it is about: where a net's pieces part (between their two loose ends), else round the spot, else round
  // the copper it names.
  const ends = (o: (typeof pcb)[number]) => [
    { x: o.x, y: o.y },
    { x: o.endX ?? o.x, y: o.endY ?? o.y },
  ];
  const gap =
    named.length === 2
      ? ends(named[0])
          .flatMap((p) => ends(named[1]).map((q) => ({ p, q, d: Math.hypot(p.x - q.x, p.y - q.y) })))
          .sort((x, y) => x.d - y.d)[0]
      : null;
  const box = gap
    ? grow({
        minX: Math.min(gap.p.x, gap.q.x),
        minY: Math.min(gap.p.y, gap.q.y),
        maxX: Math.max(gap.p.x, gap.q.x),
        maxY: Math.max(gap.p.y, gap.q.y),
      })
    : spot
      ? around(spot.x, spot.y, frame)
      : named.length
        ? grow(boxOf(named))
        : null;
  if (row.net && copper.length) actions.highlightNet(row.net);
  if (spot) actions.probeAt(spot.x, spot.y);
  if (picked.length && box) {
    actions.selectFinding(picked.map((o) => o.id), box, true, about);
    return actions.zoomFit("view", 160);
  }
  // Nothing on the board to pick: the spot alone, ringed and fitted.
  if (box) return actions.zoomToBox(around((box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2, 140), 160);
}

/** What showFinding needs of a finding: the panel's row, or what a picked finding keeps of it. */
type FindingRow = Pick<CheckRow, "key" | "title" | "place" | "partId" | "net" | "at"> & { issue?: { ids?: string[] } };

const aboutOf = (row: FindingRow): FindingAbout => ({
  key: row.key,
  title: row.title,
  ...(row.place ? { place: row.place } : null),
  ...(row.net ? { net: row.net } : null),
  ...(row.partId ? { partId: row.partId } : null),
  ...(row.at ? { at: row.at } : null),
  ...(row.issue?.ids?.length ? { ids: row.issue.ids } : null),
});

const rowOf = (about: FindingAbout): FindingRow => ({ ...about, ...(about.ids ? { issue: { ids: about.ids } } : null) });

/** The design-check finding picked on the drawing in view, while that pick holds: what it is about. */
export function heldFindingOf(state: ReturnType<typeof usePcbState>, scope: DrawingScope): FindingAbout | null {
  const mark = state.findingMark;
  if (!mark?.about || mark.ids !== state.selectedIds || !inView(state.mode, scope)) return null;
  const first = state.objects.find((o) => o.id === mark.ids[0]);
  return first && (first.scope === "pcb" ? "pcb" : "schematic") === scope ? mark.about : null;
}

/** A net on the schematic sheet in view: its wires, labels and pins, and the box round them (a picked part's room). */
function schematicNetOf(
  objects: ReturnType<typeof usePcbState>["objects"],
  firstSheet: string | undefined,
  sheet: string,
  net: string,
): { ids: string[]; box: { minX: number; minY: number; maxX: number; maxY: number } } | null {
  const on = objects.filter((o) => (!o.scope || o.scope === "schematic") && (o.sheetId ?? firstSheet) === sheet);
  const ids = computeNets(on).membersOf(net);
  const of = on.filter((o) => ids.includes(o.id));
  if (!of.length) return null;
  const xs = of.flatMap((o) => [o.x, o.endX ?? o.x]);
  const ys = of.flatMap((o) => [o.y, o.endY ?? o.y]);
  const r = 30;
  return {
    ids,
    box: { minX: Math.min(...xs) - r, minY: Math.min(...ys) - r, maxX: Math.max(...xs) + r, maxY: Math.max(...ys) + r },
  };
}

/** A finding asked for from the PCB in 3D: shown once the board is flat again. Picked, it is where the flat drawing's
 *  own fit goes as it opens (zoomFit "view"), so nothing waits for the drawing. */
export function ShowFindingLater({ row, onDone }: { row: CheckRow | null; onDone: () => void }) {
  const state = usePcbState();
  const actions = usePcbActions();
  const flat = !!row && state.mode === "pcb";
  const objects = state.objects;
  const done = React.useEffectEvent(onDone);
  React.useEffect(() => {
    if (!flat || !row) return;
    showFinding(row, objects, actions);
    done();
    // The objects and actions at that moment; a new row (or the board going flat) starts it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flat, row]);
  return null;
}

/** A finding can be shown on the board: it names a part or a net, or marks a spot. */
export const findingShows = (row: CheckRow) => !!(row.partId || row.net || row.at);

function BoardFacts({ productId, of, check }: { productId?: string; of?: EditorScope; check?: { open: boolean; onToggle: () => void } }) {
  const state = usePcbState();
  const actions = usePcbActions();
  const held = usePcbDocScope();
  const link = useBoardCheckLink();
  const report = link?.report;
  const parts = React.useMemo(() => sheetFactsOf(state.objects, "pcb").parts, [state.objects]);
  const result = useBoardCheck();
  const problems = result.problems;
  // The store holds this product's board (not the one shown a moment ago) and it has parts.
  const ours = !of || (!!held && held.projectId === of.projectId && held.productId === of.productId);
  const ready = inView(state.mode, "pcb") && parts > 0 && ours;
  const said = problems.map((r) => r.title).join("\n");
  // Said once per board this view loaded: a run record changed elsewhere (another tab, an answer) gives `report` a new
  // identity but is no reason to say it again — two tabs holding different boards would otherwise answer each other.
  // The same result as before only moves when it was checked (the panel's "Checked just now"); nothing is said.
  const sent = React.useRef<{ objects: unknown; productId: string } | null>(null);
  const objects = state.objects;
  React.useEffect(() => {
    if (!ready || !report || !productId) return;
    if (sent.current?.objects === objects && sent.current.productId === productId) return;
    const t = window.setTimeout(() => {
      sent.current = { objects, productId };
      report(productId, said ? said.split("\n") : [], true);
    }, 600);
    return () => window.clearTimeout(t);
  }, [ready, report, productId, said, objects]);
  // What a finding picked and lit lets go on Esc, as a picked part does (its own bar lets a single part go).
  const findingHeld =
    !!state.highlightedNet || (state.selectedIds.length > 0 && !pickedPart(state.objects, state.selectedIds, "pcb"));
  useLetGoOnEscape(ready && findingHeld, () => {
    actions.highlightNet(null);
    if (!pickedPart(state.objects, state.selectedIds, "pcb")) actions.selectPlaced(null);
  });
  // (A finding let go by a click takes its lit net with it: the bar over the view bar sees to that, on either drawing.)
  if (!ready) return null;
  const errors = problems.some((r) => r.state === "error");
  // The PCB's view bar is wider than the Schematic's (2D · 3D), so its facts give way sooner, at 12 px (2026-12-09): the
  // parts under a 1080 px canvas, the size while the facts share a tight line with the bar (768–959 px); the check
  // always stays.
  return (
    <div className="flex min-w-0 items-center gap-2 text-sm leading-sm text-text-tertiary">
      <p className="truncate [@container(max-width:1079px)]:hidden">
        {parts} {parts === 1 ? "part" : "parts"}
      </p>
      <span aria-hidden className="[@container(max-width:1079px)]:hidden">
        ·
      </span>
      <p className="shrink-0 whitespace-nowrap [@container(min-width:768px)_and_(max-width:959px)]:hidden">
        {boardSizeWordsOf(state.pcbBoard)}
      </p>
      <span aria-hidden className="[@container(min-width:768px)_and_(max-width:959px)]:hidden">
        ·
      </span>
      {/* The check opens its panel at the canvas's right: every rule it ran, passed or with what it found. */}
      <button
        type="button"
        aria-expanded={check?.open ?? false}
        disabled={!check}
        onClick={check?.onToggle}
        className={cn(
          buttonVariants({ hierarchy: "ghost", size: "sm" }),
          "-my-2 min-w-0 text-sm",
          check?.open && "bg-bg-subtle text-text-primary",
        )}
      >
        <Icon
          icon={problems.length ? Alert02Icon : Tick02Icon}
          size={14}
          className={cn(
            "shrink-0",
            !problems.length
              ? "text-[var(--color-icon-success)]"
              : errors
                ? "text-[var(--color-icon-error)]"
                : "text-[var(--color-icon-warning)]",
          )}
        />
        <span className="truncate">Design check: {designWordsOf(problems).toLowerCase()}</span>
      </button>
    </div>
  );
}

function SchematicFacts() {
  const scope = "schematic";
  const state = usePcbState();
  const actions = usePcbActions();
  const facts = React.useMemo(() => sheetFactsOf(state.objects, scope), [state.objects]);
  if (state.mode !== scope || facts.parts === 0) return null;
  const check = facts.check;
  return (
    <div className="flex min-w-0 items-center gap-2 text-sm leading-sm text-text-tertiary">
      <p className="truncate [@container(max-width:799px)]:hidden">
        {facts.parts} {facts.parts === 1 ? "part" : "parts"} · {facts.nets} {facts.nets === 1 ? "net" : "nets"}
      </p>
      {check && (
        <>
          <span aria-hidden className="[@container(max-width:799px)]:hidden">
            ·
          </span>
          {check.length === 0 ? (
            <p className="flex items-center gap-1 whitespace-nowrap">
              <Icon icon={Tick02Icon} size={14} className="text-[var(--color-icon-secondary)]" />
              Electrical check: no problems
            </p>
          ) : (
            <Menu
              label="What the electrical check found"
              items={check.map((issue, i) => {
                const at = issue.ids?.map((id) => partAt(state.objects, id, "schematic")).find(Boolean) ?? null;
                const id = at?.id ?? issue.ids?.find((x) => state.objects.some((o) => o.id === x));
                return {
                  id: `erc-${i}`,
                  label: issue.detail,
                  hint: issue.title,
                  disabled: !id,
                  onSelect: () => id && actions.showPart(id),
                };
              })}
              trigger={(t) => (
                <button
                  type="button"
                  {...t}
                  className={cn(buttonVariants({ hierarchy: "ghost", size: "sm" }), "-my-2 whitespace-nowrap text-sm")}
                >
                  <Icon
                    icon={Alert02Icon}
                    size={14}
                    className={
                      check.some((i) => i.severity === "error" || i.severity === "fatal")
                        ? "text-[var(--color-icon-error)]"
                        : "text-[var(--color-icon-warning)]"
                    }
                  />
                  Electrical check: {checkWordsOf(check)}
                </button>
              )}
            />
          )}
        </>
      )}
    </div>
  );
}

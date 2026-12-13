"use client";

// The 3D print page's canvas, the middle of the dev team's slicer (owner, 2026-12-10: "the next page is this").
// Its bar as theirs: Model · Toolpaths, Lay flat, Plan, Travel, Colour, and the camera's sides (Iso · Top · Front, and
// Side). What changed in their UX:
//   - Lay flat is a Model action, so it shows on the Model view only; it lays the picked part (or, none picked, every
//     part) on its biggest flat face.
//   - Plan steps through the nozzle's moves round the layer in view (a slider over the view bar); Travel shows the
//     moves between lines; both are Toolpaths views, so they show there only, pressed while on.
//   - The key under the view names each line type with the time it takes, and a click hides or shows that type.
// The rest is the AI workspace's canvas frame (ZoomFrame): zoom − % + and full screen at the bottom, the plate's facts
// at the bottom left, the layer slider standing at the right in Toolpaths. A part on the plate is picked with a click
// and moved with a drag; arrow keys move it 1 mm (10 with Shift), R turns it, Esc lets it go.

import * as React from "react";
import dynamic from "next/dynamic";
import {
  Alert02Icon,
  ArrowDown01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  LayoutGridIcon,
  MinusSignIcon,
  PlusSignIcon,
  ThreeDPrinterIcon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import {
  Button,
  buttonVariants,
  IconButton,
  Menu,
  Segmented,
  Slider,
  Spinner,
  StateCard,
} from "@/components/ideeza";
import { ZoomFrame } from "@/components/ai-workspace/zoom-frame";
import { tuneOf } from "@/lib/print/profiles";
import {
  durationWords,
  type PathKind,
  type Placed,
  type PlateResult,
} from "@/lib/print/slice";
import { cn } from "@/lib/utils";
import { layFlatOf } from "./object-panel";
import {
  KIND_LABEL,
  KIND_SWATCH,
  movesOf,
  RAMP_SWATCH,
  rampOf,
  type CameraCommand,
  type ColourBy,
  type LineLook,
  type PlateMode,
  type Shown,
  type ViewPreset,
} from "./plate-canvas";
import type { PrintState } from "./use-print";

const PlateCanvas = dynamic(() => import("./plate-canvas"), { ssr: false });

const BAR =
  "flex items-center gap-1 rounded-lg border border-solid border-border bg-bg-surface p-1";

const VIEWS: { value: ViewPreset; label: string }[] = [
  { value: "iso", label: "Iso" },
  { value: "top", label: "Top" },
  { value: "front", label: "Front" },
  { value: "side", label: "Side" },
];

const COLOURS: { value: ColourBy; label: string }[] = [
  { value: "feature", label: "Line type" },
  { value: "speed", label: "Speed" },
  { value: "width", label: "Line width" },
];

/** A view that is on or off (Plan, Travel): the DS secondary button, on the brand tint while it is on. */
function Pressed({
  on,
  onClick,
  children,
  label,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
  label: string;
}) {
  return (
    <Button
      type="button"
      size="sm"
      hierarchy="secondary"
      aria-pressed={on}
      title={label}
      onClick={onClick}
      className={cn(
        "bg-bg-surface",
        on && "border-transparent bg-bg-brand-subtle text-text-brand",
      )}
    >
      {children}
    </Button>
  );
}

export function kindsOn(
  plate: { layers: { paths: { kind: PathKind }[] }[] } | null,
): PathKind[] {
  const s = new Set<PathKind>();
  plate?.layers.forEach((l) => l.paths.forEach((p) => s.add(p.kind)));
  return (Object.keys(KIND_LABEL) as PathKind[]).filter((k) => s.has(k));
}

export function SlicerCanvas({
  state,
  picked,
  setPicked,
  overhangs,
}: {
  state: PrintState;
  picked: string | null;
  setPicked: (k: string | null) => void;
  /** The left panel's "Show overhang colours on model". */
  overhangs: boolean;
}) {
  const { result, printer, settings, setSettings, parts } = state;
  const [mode, setMode] = React.useState<PlateMode>("plate");
  const [view, setView] = React.useState<ViewPreset>("iso");
  const [plateIx, setPlateIx] = React.useState(0);
  const [layer, setLayer] = React.useState<number | null>(null);
  const [plan, setPlan] = React.useState(false);
  const [moves, setMoves] = React.useState<number | null>(null);
  const [camera, setCamera] = React.useState<{
    n: number;
    c: CameraCommand | null;
  }>({ n: 0, c: null });
  const [zoom, setZoom] = React.useState(100);
  const [colour, setColour] = React.useState<ColourBy>("feature");
  // Travel moves start hidden (a slicer's preview shows the lines first).
  const [hidden, setHidden] = React.useState<ReadonlySet<Shown>>(
    () => new Set<Shown>(["travel"]),
  );
  const command = (c: CameraCommand) => setCamera((x) => ({ n: x.n + 1, c }));
  const tune = React.useMemo(
    () => tuneOf(settings, printer),
    [settings, printer],
  );
  const look = React.useMemo<LineLook>(
    () => ({ colour, hidden, tune }),
    [colour, hidden, tune],
  );
  const plates = result?.plates ?? [];
  const ix = Math.min(plateIx, Math.max(0, plates.length - 1));
  const plate = plates[ix] ?? null;
  const layers = plate?.layers.length ?? 0;
  const shown = layer === null ? layers - 1 : Math.min(layer, layers - 1);
  const totalMoves =
    plate && shown >= 0 ? movesOf(plate.layers[shown], hidden) : 0;
  const pickedPart =
    mode === "plate"
      ? (plate?.placed.find((p) => p.key === picked) ?? null)
      : null;
  const moved = plates.some((p) => p.placed.some((x) => x.moved));

  const place = (
    p: Placed,
    patch: Partial<{ x: number; y: number; rot: number }>,
  ) => {
    const next = { x: p.x, y: p.y, rot: p.rot, ...patch };
    setSettings({
      ...settings,
      moves: {
        ...settings.moves,
        [p.key]: {
          x: Math.round(next.x * 10) / 10,
          y: Math.round(next.y * 10) / 10,
          rot: next.rot,
        },
      },
    });
  };
  const toggle = (k: Shown) => {
    const next = new Set(hidden);
    if (next.has(k)) next.delete(k);
    else next.add(k);
    setHidden(next);
    setMoves(null);
  };
  const layFlat = () => {
    const ids = pickedPart
      ? [pickedPart.partId]
      : parts.printed.map((p) => p.id);
    const objects = { ...settings.objects };
    for (const id of ids) {
      const o = layFlatOf(state, id);
      if (!o) continue;
      if (o.rx === 0 && o.ry === 0 && o.scale.every((n) => n === 100))
        delete objects[id];
      else objects[id] = o;
    }
    setSettings({ ...settings, objects });
  };

  // A picked part: the arrow keys move it a millimetre (10 with Shift), R turns it, Esc lets it go — unless the key
  // is a field's, a slider's, a menu's or a dialog's.
  const onKey = React.useEffectEvent((e: KeyboardEvent) => {
    if (!pickedPart || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey)
      return;
    const t = e.target as HTMLElement | null;
    if (
      t &&
      (t.tagName === "INPUT" ||
        t.tagName === "TEXTAREA" ||
        t.isContentEditable ||
        t.closest("[role=dialog],[role=menu],[role=listbox]"))
    )
      return;
    const step = e.shiftKey ? 10 : 1;
    const by: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
    };
    if (by[e.key]) {
      e.preventDefault();
      place(pickedPart, {
        x: pickedPart.x + by[e.key][0],
        y: pickedPart.y + by[e.key][1],
      });
    } else if (e.key === "r" || e.key === "R") {
      e.preventDefault();
      place(pickedPart, { rot: (pickedPart.rot + 90) % 360 });
    } else if (e.key === "Escape") {
      e.preventDefault();
      setPicked(null);
    }
  });
  React.useEffect(() => {
    const on = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);

  const flip = (p: number) => {
    setPlateIx(p);
    setLayer(null);
    setMoves(null);
    setPicked(null);
  };

  return (
    <section aria-label="Plate" className="flex h-full min-h-0 flex-col">
      <div className="relative flex min-h-0 flex-1">
        <ZoomFrame
          label="the plate"
          zoom={false}
          fill
          start={
            <div className="flex flex-wrap items-center gap-2">
              <Segmented
                size="sm"
                tone="tint"
                label="View"
                value={mode}
                onChange={(m) => {
                  setMode(m);
                  setPicked(null);
                  setMoves(null);
                }}
                options={[
                  { value: "plate", label: "Model" },
                  { value: "layers", label: "Toolpaths" },
                ]}
              />
              {printer && plate && mode === "plate" && (
                <Button
                  type="button"
                  size="sm"
                  hierarchy="secondary"
                  className="bg-bg-surface"
                  title={
                    pickedPart
                      ? `Lay the ${pickedPart.name.toLowerCase()} on its biggest flat face`
                      : "Lay every part on its biggest flat face"
                  }
                  onClick={layFlat}
                >
                  Lay flat
                </Button>
              )}
              {printer && plate && mode === "layers" && (
                <>
                  <Pressed
                    on={plan}
                    label="Step through the nozzle's moves round the layer in view"
                    onClick={() => {
                      setPlan(!plan);
                      setMoves(null);
                    }}
                  >
                    Plan
                  </Pressed>
                  <Pressed
                    on={!hidden.has("travel")}
                    label="Show where the nozzle moves without printing"
                    onClick={() => toggle("travel")}
                  >
                    Travel
                  </Pressed>
                  <Menu
                    label="Colour the lines by"
                    items={COLOURS.map((c) => ({
                      id: c.value,
                      label: c.label,
                      selected: colour === c.value,
                      onSelect: () => setColour(c.value),
                    }))}
                    trigger={(t) => (
                      <button
                        type="button"
                        {...t}
                        className={cn(
                          buttonVariants({
                            hierarchy: "secondary",
                            size: "sm",
                          }),
                          "bg-bg-surface",
                        )}
                      >
                        Colour: {COLOURS.find((c) => c.value === colour)!.label}
                        <Icon icon={ArrowDown01Icon} size={14} />
                      </button>
                    )}
                  />
                </>
              )}
            </div>
          }
          end={
            <div className="flex flex-wrap items-center justify-end gap-2">
              {moved && mode === "plate" && (
                <Button
                  type="button"
                  size="sm"
                  hierarchy="secondary"
                  iconLeading={<Icon icon={LayoutGridIcon} size={16} />}
                  className="bg-bg-surface"
                  onClick={() => {
                    setPicked(null);
                    setSettings({ ...settings, moves: {} });
                  }}
                >
                  Arrange
                </Button>
              )}
              {plates.length > 1 && (
                <div className={BAR}>
                  <IconButton
                    size="sm"
                    hierarchy="ghost"
                    aria-label="Previous plate"
                    icon={<Icon icon={ArrowLeft01Icon} />}
                    disabled={ix === 0}
                    onClick={() => flip(ix - 1)}
                  />
                  <span className="px-2 text-sm leading-sm tabular-nums text-text-primary">
                    Plate {ix + 1} of {plates.length}
                  </span>
                  <IconButton
                    size="sm"
                    hierarchy="ghost"
                    aria-label="Next plate"
                    icon={<Icon icon={ArrowRight01Icon} />}
                    disabled={ix === plates.length - 1}
                    onClick={() => flip(ix + 1)}
                  />
                </div>
              )}
              {printer && (
                <Segmented
                  size="sm"
                  tone="tint"
                  label="Camera"
                  value={view}
                  options={VIEWS}
                  onChange={(v) => {
                    setView(v);
                    command(v);
                  }}
                />
              )}
            </div>
          }
          tools={
            <>
              <IconButton
                size="sm"
                hierarchy="ghost"
                aria-label="Zoom out"
                icon={<Icon icon={MinusSignIcon} />}
                onClick={() => command("zoom-out")}
              />
              <Button
                type="button"
                size="sm"
                hierarchy="ghost"
                aria-label={`Zoom ${zoom}%. Show the whole plate`}
                className="min-w-[48px] tabular-nums"
                onClick={() => {
                  setView("iso");
                  command("fit");
                }}
              >
                {zoom}%
              </Button>
              <IconButton
                size="sm"
                hierarchy="ghost"
                aria-label="Zoom in"
                icon={<Icon icon={PlusSignIcon} />}
                onClick={() => command("zoom-in")}
              />
            </>
          }
          above={
            mode === "layers" && plan && plate && totalMoves > 0 ? (
              <MovesBar
                value={
                  moves === null ? totalMoves : Math.min(moves, totalMoves)
                }
                max={totalMoves}
                onChange={(v) => setMoves(v >= totalMoves ? null : v)}
              />
            ) : undefined
          }
          foot={
            <PlateFacts state={state} mode={mode} plateIx={ix} layer={shown} />
          }
          side={
            printer && plate && mode === "plate" ? (
              <p className="m-0 truncate text-sm leading-sm text-text-tertiary">
                Drag a part to move it
              </p>
            ) : undefined
          }
        >
          {printer ? (
            <div className="relative min-h-0 flex-1">
              <PlateCanvas
                plate={plate}
                printer={printer}
                mode={mode}
                layer={Math.max(0, shown)}
                picked={picked}
                onPick={setPicked}
                onMove={(key, x, y) => {
                  const p = plate?.placed.find((q) => q.key === key);
                  if (p) place(p, { x, y });
                }}
                command={camera}
                onZoom={setZoom}
                overhangs={overhangs ? tune.supportAngle : null}
                look={look}
                moves={plan ? moves : null}
              />
              {mode === "layers" && layers > 0 && (
                <LayerSlider
                  value={shown + 1}
                  max={layers}
                  onChange={(v) => {
                    setLayer(v - 1);
                    setMoves(null);
                  }}
                />
              )}
            </div>
          ) : (
            <div className="flex flex-1 items-center justify-center p-8">
              <StateCard
                tone="empty"
                icon={<Icon icon={ThreeDPrinterIcon} size={24} />}
                title="Pick your printer"
                body="The plate, the time and the print follow the printer you print on."
              />
            </div>
          )}
          {parts.failed && (
            <div className="absolute inset-0 flex items-center justify-center p-8">
              <StateCard
                tone="error"
                icon={<Icon icon={Alert02Icon} size={24} />}
                title="The 3D model couldn't be read"
                body="Try again in a moment."
              />
            </div>
          )}
        </ZoomFrame>
      </div>
      {printer && plate && mode === "layers" && (
        <div className="shrink-0 border-t border-solid border-border bg-bg-surface px-6 py-4">
          <Legend
            plate={plate}
            colour={colour}
            hidden={hidden}
            look={look}
            onToggle={toggle}
          />
        </div>
      )}
    </section>
  );
}

/** Over the view bar with Plan on: the nozzle's moves round the layer in view, stepped through. */
function MovesBar({
  value,
  max,
  onChange,
}: {
  value: number;
  max: number;
  onChange: (v: number) => void;
}) {
  const id = React.useId();
  return (
    <div className={cn(BAR, "max-w-full gap-3 px-3")}>
      <span
        id={id}
        className="whitespace-nowrap text-sm leading-sm text-text-secondary"
      >
        Moves
      </span>
      <Slider
        value={value}
        min={0}
        max={max}
        onValueChange={onChange}
        aria-labelledby={id}
        className="w-[200px] [@container(max-width:560px)]:w-[120px]"
      />
      <span className="min-w-[80px] whitespace-nowrap text-right text-sm leading-sm tabular-nums text-text-primary">
        {value} of {max}
      </span>
    </div>
  );
}

/** What the colours of the lines are: each type with the time it takes (a click hides or shows it), or the speed or
 *  width range. */
function Legend({
  plate,
  colour,
  hidden,
  look,
  onToggle,
}: {
  plate: PlateResult;
  colour: ColourBy;
  hidden: ReadonlySet<Shown>;
  look: LineLook;
  onToggle: (k: Shown) => void;
}) {
  if (colour !== "feature") {
    const r = rampOf(plate, colour, look.tune);
    const unit = colour === "speed" ? "mm/s" : "mm";
    const f = (n: number) =>
      colour === "speed" ? Math.round(n) : n.toFixed(2);
    return (
      <p className="m-0 flex items-center gap-2 text-sm leading-sm tabular-nums text-text-secondary">
        {f(r.min)}
        <span aria-hidden className="flex">
          {RAMP_SWATCH.map((sw) => (
            <span key={sw} className={cn("h-2 w-4", sw)} />
          ))}
        </span>
        {f(r.max)} {unit}
      </p>
    );
  }
  return (
    <ul
      role="list"
      aria-label="Line types: a click hides or shows one"
      className="m-0 flex list-none flex-wrap gap-x-2 gap-y-1 p-0"
    >
      {kindsOn(plate).map((k) => {
        const on = !hidden.has(k);
        return (
          <li key={k}>
            <button
              type="button"
              aria-pressed={on}
              onClick={() => onToggle(k)}
              className={cn(
                "inline-flex items-center gap-2 rounded-md px-2 py-1 text-sm leading-sm text-text-secondary outline-none hover:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-border-focus",
                !on && "opacity-[var(--opacity-disabled)]",
              )}
            >
              <span
                aria-hidden
                className={cn("size-2 rounded-full", KIND_SWATCH[k])}
              />
              {KIND_LABEL[k]}
              {plate.byKind[k] ? (
                <span className="tabular-nums text-text-tertiary">
                  {durationWords(plate.byKind[k]!)}
                </span>
              ) : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** The layer slider standing at the view's right, as a slicer's does: the top layer up, the first down. */
function LayerSlider({
  value,
  max,
  onChange,
}: {
  value: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="absolute right-4 top-1/2 z-sticky flex -translate-y-1/2 flex-col items-center gap-3 rounded-lg border border-solid border-border bg-bg-surface px-1 py-3">
      <span className="text-sm leading-sm tabular-nums text-text-secondary">
        {max}
      </span>
      <div className="relative h-[200px] w-6">
        {/* The DS slider turned upright: dragging up goes up the print, the arrow keys still step it. */}
        <div className="absolute left-1/2 top-1/2 flex w-[200px] -translate-x-1/2 -translate-y-1/2 -rotate-90">
          <Slider
            value={value}
            min={1}
            max={max}
            onValueChange={onChange}
            aria-label="Layer"
          />
        </div>
      </div>
      <span className="text-sm leading-sm tabular-nums text-text-secondary">
        1
      </span>
    </div>
  );
}

/** The plate's facts in quiet words, at the bottom left: what is on it and whether it prints, or the layer in view. */
function PlateFacts({
  state,
  mode,
  plateIx,
  layer,
}: {
  state: PrintState;
  mode: PlateMode;
  plateIx: number;
  layer: number;
}) {
  const { result, printer, slicing, parts } = state;
  if (!printer) return null;
  const plate = result?.plates[plateIx] ?? null;
  const quiet =
    "flex min-w-0 items-center gap-2 text-sm leading-sm text-text-tertiary";
  if (mode === "layers" && plate && plate.layers.length) {
    const l = plate.layers[Math.max(0, layer)];
    return (
      <p className={cn("m-0", quiet)}>
        <span className="tabular-nums text-text-primary">
          Layer {layer + 1} of {plate.layers.length}
        </span>
        <span aria-hidden>·</span>
        <span className="tabular-nums">{l.z.toFixed(2)} mm</span>
      </p>
    );
  }
  const count = plate?.placed.length ?? 0;
  const [l, w, h] = parts.size;
  const status = slicing ? (
    <span className="flex items-center gap-1 whitespace-nowrap">
      <Spinner size={16} /> Slicing…
    </span>
  ) : result?.tooBig.length ? (
    <Flag tone="warning">Too big for this printer</Flag>
  ) : result?.clash === "off" ? (
    <Flag tone="error">A part is off the plate</Flag>
  ) : result?.clash === "overlap" ? (
    <Flag tone="error">Two parts overlap</Flag>
  ) : result ? (
    <span className="flex items-center gap-1 whitespace-nowrap">
      <Icon
        icon={Tick02Icon}
        size={14}
        className="text-[var(--color-icon-success)]"
      />
      {result.plates.length === 1
        ? "Fits on 1 plate"
        : `Fits on ${result.plates.length} plates`}
    </span>
  ) : null;
  return (
    <div className={quiet}>
      {count > 0 && (
        <>
          <span className="whitespace-nowrap [@container(max-width:479px)]:hidden">
            {count} {count === 1 ? "part" : "parts"}
          </span>
          <span aria-hidden className="[@container(max-width:479px)]:hidden">
            ·
          </span>
        </>
      )}
      <span className="whitespace-nowrap">
        {l} × {w} × {h} mm
      </span>
      {status && (
        <>
          <span aria-hidden>·</span>
          {status}
        </>
      )}
    </div>
  );
}

function Flag({
  tone,
  children,
}: {
  tone: "warning" | "error";
  children: React.ReactNode;
}) {
  return (
    <span className="flex items-center gap-1 whitespace-nowrap text-text-secondary">
      <Icon
        icon={Alert02Icon}
        size={14}
        className={
          tone === "error"
            ? "text-[var(--color-icon-error)]"
            : "text-[var(--color-icon-warning)]"
        }
      />
      {children}
    </span>
  );
}

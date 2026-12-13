"use client";

// The OBJECT section of the 3D print page's left panel (owner, 2026-12-10, with the dev team's slicer): the part
// picked, on the plate or in the part list, with every field theirs has — Size, Scale, Rot° and Pos on X, Y and Z, a
// −90° and a +90° turn under each axis, Reset orientation, Keep proportions, Auto orient, Center on plate, Reset.
// What changed in their UX: the fields belong to the part named over them (theirs stood empty with no model), Pos Z
// says why it can't change (every part stands on the plate), and the axis names are words in the page's grey.
// Size and scale go along the part's own sides; its place and its turn about Z are the copy's, the rest every copy's.

import * as React from "react";
import {
  RotateLeft01Icon,
  RotateRight01Icon,
} from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, Checkbox, IconButton, TextInput } from "@/components/ideeza";
import { meshSize } from "@/lib/print/parts";
import {
  deg,
  OBJECT_DEFAULT,
  tuneOf,
  type ObjectTune,
} from "@/lib/print/profiles";
import {
  autoOrient,
  layFlat,
  objectMesh,
  type Placed,
} from "@/lib/print/slice";
import { cn } from "@/lib/utils";
import { NumField } from "./settings-panel";
import type { PrintState } from "./use-print";

const LABEL = "text-sm font-medium leading-sm text-text-secondary";
const HELP = "text-sm leading-sm text-text-secondary";
const AXES = ["X", "Y", "Z"] as const;
const r1 = (n: number) => Math.round(n * 10) / 10;

export function ObjectFields({
  state,
  placed,
  copies,
}: {
  state: PrintState;
  placed: Placed;
  copies: number;
}) {
  const { settings, setSettings, printer, parts } = state;
  const o: ObjectTune = settings.objects[placed.partId] ?? OBJECT_DEFAULT;
  const [keep, setKeep] = React.useState(true);
  const base =
    parts.meshes?.find((m) => m.part.id === placed.partId)?.mesh ?? null;
  const k = settings.scale / 100;
  // The part's real size along its own sides, before any change.
  const real = React.useMemo<[number, number, number]>(
    () => (base ? meshSize(objectMesh(base, k)) : placed.size),
    [base, k, placed.size],
  );
  const size = real.map((n, i) => r1((n * o.scale[i]) / 100)) as [
    number,
    number,
    number,
  ];

  // A part back at its own size and turn keeps no entry, so Reset and the count of changes stay true.
  const setObject = (next: ObjectTune) => {
    const objects = { ...settings.objects, [placed.partId]: next };
    if (next.rx === 0 && next.ry === 0 && next.scale.every((n) => n === 100))
      delete objects[placed.partId];
    setSettings({ ...settings, objects });
  };
  const move = (patch: Partial<{ x: number; y: number; rot: number }>) =>
    setSettings({
      ...settings,
      moves: {
        ...settings.moves,
        [placed.key]: { x: placed.x, y: placed.y, rot: placed.rot, ...patch },
      },
    });
  const setScale = (i: number, pct: number) => {
    const p = Math.max(1, Math.min(1000, pct));
    const scale: [number, number, number] = keep
      ? (o.scale.map((sc) => r1((sc * p) / o.scale[i])) as [
          number,
          number,
          number,
        ])
      : (o.scale.map((sc, j) => (j === i ? r1(p) : sc)) as [
          number,
          number,
          number,
        ]);
    setObject({ ...o, scale });
  };
  const setTurn = (i: number, d: number) => {
    if (i === 2) move({ rot: deg(d) });
    else setObject({ ...o, [i === 0 ? "rx" : "ry"]: deg(d) });
  };
  const turnOf = [o.rx, o.ry, placed.rot];
  const turned = o.rx !== 0 || o.ry !== 0 || placed.rot !== 0;
  const changedPart = !!settings.objects[placed.partId] || placed.moved;
  const orient = (pick: (m: Float32Array) => { rx: number; ry: number }) => {
    if (!base) return;
    setObject({ ...o, ...pick(objectMesh(base, 1, { ...o, rx: 0, ry: 0 })) });
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-[48px_repeat(3,minmax(0,1fr))] items-center gap-x-2 gap-y-3">
        <span />
        {AXES.map((a) => (
          <span key={a} className={cn(LABEL, "text-center")}>
            {a}
          </span>
        ))}
        <span className={LABEL}>
          Size <span className="font-regular text-text-tertiary">mm</span>
        </span>
        {AXES.map((a, i) => (
          <NumField
            key={a}
            value={size[i]}
            min={1}
            max={2000}
            step={0.1}

            label={`Size along ${a}, mm`}
            onCommit={(v) => setScale(i, (v / real[i]) * 100)}
          />
        ))}
        <span className={LABEL}>
          Scale <span className="font-regular text-text-tertiary">%</span>
        </span>
        {AXES.map((a, i) => (
          <NumField
            key={a}
            value={o.scale[i]}
            min={1}
            max={1000}
            step={0.1}
            label={`Scale along ${a}, %`}
            onCommit={(v) => setScale(i, v)}
          />
        ))}
        <span className={LABEL}>
          Rot <span className="font-regular text-text-tertiary">°</span>
        </span>
        {AXES.map((a, i) => (
          <NumField
            key={a}
            value={turnOf[i]}
            min={-3600}
            max={3600}
            step={1}
            label={`Turn about ${a}, degrees`}
            onCommit={(v) => setTurn(i, v)}
          />
        ))}
        <span className={LABEL}>Turn</span>
        {AXES.map((a, i) => (
          <span key={a} className="flex justify-center gap-1">
            <IconButton
              size="sm"
              hierarchy="secondary"
              aria-label={`Turn −90° about ${a}`}
              title={`−90° about ${a}`}
              icon={<Icon icon={RotateLeft01Icon} />}
              onClick={() => setTurn(i, turnOf[i] - 90)}
            />
            <IconButton
              size="sm"
              hierarchy="secondary"
              aria-label={`Turn +90° about ${a}`}
              title={`+90° about ${a}`}
              icon={<Icon icon={RotateRight01Icon} />}
              onClick={() => setTurn(i, turnOf[i] + 90)}
            />
          </span>
        ))}
        <span className={LABEL}>
          Pos <span className="font-regular text-text-tertiary">mm</span>
        </span>
        <NumField
          value={r1(placed.x)}
          min={-1000}
          max={2000}
          step={0.1}
          label="Place along X, mm"
          onCommit={(v) => move({ x: v })}
        />
        <NumField
          value={r1(placed.y)}
          min={-1000}
          max={2000}
          step={0.1}
          label="Place along Y, mm"
          onCommit={(v) => move({ y: v })}
        />
        <span title="Every part stands on the plate">
          <TextInput
            size="sm"
            value="0"
            disabled
            aria-label="Place along Z: every part stands on the plate"
            className="tabular-nums"
          />
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          hierarchy="secondary"
          disabled={!turned}
          onClick={() => {
            setObject({ ...o, rx: 0, ry: 0 });
            if (placed.rot !== 0) move({ rot: 0 });
          }}
        >
          Reset orientation
        </Button>
        <label className="flex cursor-pointer items-center gap-2 px-2">
          <Checkbox checked={keep} decorative />
          <input
            type="checkbox"
            checked={keep}
            onChange={() => setKeep(!keep)}
            className="sr-only"
          />
          <span className="text-sm leading-sm text-text-primary">
            Keep proportions
          </span>
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          hierarchy="secondary"
          disabled={!base}
          onClick={() =>
            orient((m) => autoOrient(m, tuneOf(settings, printer).supportAngle))
          }
        >
          Auto orient
        </Button>
        <Button
          type="button"
          size="sm"
          hierarchy="secondary"
          disabled={!printer}
          onClick={() =>
            printer &&
            move({ x: r1(printer.plate[0] / 2), y: r1(printer.plate[1] / 2) })
          }
        >
          Center on plate
        </Button>
        <Button
          type="button"
          size="sm"
          hierarchy="secondary"
          disabled={!changedPart}
          onClick={() => {
            const objects = { ...settings.objects };
            delete objects[placed.partId];
            const moves = { ...settings.moves };
            delete moves[placed.key];
            setSettings({ ...settings, objects, moves });
          }}
        >
          Reset
        </Button>
      </div>
      <p className={cn("m-0", HELP)}>
        Auto orient turns it the way up that needs the least support.
        {copies > 1
          ? ` Pos and its turn about Z are copy ${placed.copy}'s; the rest is every copy's.`
          : ""}
      </p>
    </div>
  );
}

/** Lay flat from the canvas bar: the part's biggest flat face down. */
export function layFlatOf(
  state: PrintState,
  partId: string,
): ObjectTune | null {
  const base =
    state.parts.meshes?.find((m) => m.part.id === partId)?.mesh ?? null;
  if (!base) return null;
  const o = state.settings.objects[partId] ?? OBJECT_DEFAULT;
  return { ...o, ...layFlat(objectMesh(base, 1, { ...o, rx: 0, ry: 0 })) };
}

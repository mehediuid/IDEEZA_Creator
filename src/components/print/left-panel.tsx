"use client";

// The 3D print page's left panel, the dev team's slicer's (owner, 2026-12-10: "the next page is this"): Filament 1 ·
// Edit, OBJECT, PRINT MODE with "Show overhang colours on model" and its key, RESULT with the printer's line and the
// tiles Print time · Filament · Cost · Layers. Kept from it, with what changed in their UX:
//   - Printer leads it: theirs named the printer only in Result; ours picks it, says its plate and nozzle, and
//     connects it (Print sends the job there, nothing is downloaded).
//   - OBJECT names the part it edits (a part list, the copy when there are several, how many go on the plate);
//     theirs stood as empty fields with "No model loaded".
//   - PRINT MODE: Auto · Fast · Mixed · 5-axis, with Mixed and 5-axis held and why (they need a 5-axis printer), in
//     one line of words, not theirs' "Fast · Manual choice · recommended for the ARC-5: Fast · Details".
//   - RESULT fills as soon as anything changes (no Slice step); the printer's job (sending, printing, done) sits on it.
//   - NOT PRINTED: the board and parts a filament printer can't make, and Send to manufacturing for them.

import * as React from "react";
import { ThreeDPrinterIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import {
  Button,
  buttonVariants,
  Checkbox,
  Drawer,
  NumberInput,
  ProgressBar,
  Segmented,
  SelectMenu,
  Spinner,
} from "@/components/ideeza";
import { RAIL_LINK } from "@/components/projects/details/rail-versions";
import {
  materialOf,
  QUALITY,
  tuneOf,
  type PrintMode,
} from "@/lib/print/profiles";
import { durationWords, totalsOf } from "@/lib/print/slice";
import { usePrinterLink } from "@/lib/print/printer-link";
import { cn } from "@/lib/utils";
import { ObjectFields } from "./object-panel";
import type { PrintPlace, PrintPress } from "./print-place";
import { PRINTER_OPTIONS, supportWords } from "./print-words";
import { FilamentFields, SECTION } from "./settings-panel";
import type { PrintState } from "./use-print";

const VALUE = "text-md font-medium leading-md text-text-primary";
const LABEL = "text-sm font-medium leading-sm text-text-secondary";
const HELP = "text-sm leading-sm text-text-secondary";

function Section({
  title,
  children,
  last,
}: {
  title: string;
  children: React.ReactNode;
  last?: boolean;
}) {
  const id = React.useId();
  return (
    <section
      aria-labelledby={id}
      className={cn(
        "flex flex-col gap-4 px-8 py-6",
        !last && "border-b border-solid border-border",
      )}
    >
      <h2 id={id} className={SECTION}>
        {title}
      </h2>
      {children}
    </section>
  );
}

export function LeftPanel({
  state,
  press,
  place,
  picked,
  setPicked,
  overhangs,
  setOverhangs,
  onConnect,
}: {
  state: PrintState;
  press: PrintPress;
  place: PrintPlace;
  picked: string | null;
  setPicked: (k: string | null) => void;
  overhangs: boolean;
  setOverhangs: (on: boolean) => void;
  onConnect: () => void;
}) {
  return (
    <div className="flex flex-col">
      <PrinterSection state={state} place={place} onConnect={onConnect} />
      <FilamentSection state={state} />
      <ObjectSection state={state} picked={picked} setPicked={setPicked} />
      <ModeSection
        state={state}
        overhangs={overhangs}
        setOverhangs={setOverhangs}
      />
      <ResultSection
        state={state}
        press={press}
        last={!state.parts.notPrinted.length}
      />
      {state.parts.notPrinted.length > 0 && (
        <NotPrinted state={state} place={place} />
      )}
    </div>
  );
}

function PrinterSection({
  state,
  place,
  onConnect,
}: {
  state: PrintState;
  place: PrintPlace;
  onConnect: () => void;
}) {
  const { printer } = state;
  const [link, setLink] = usePrinterLink();
  const connected = !!printer && link?.printerId === printer.id;
  const other = state.choice.id === "other";
  const setOther = (i: 0 | 1 | 2 | 3, v: string) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return;
    const o = state.choice.other;
    const plate: [number, number, number] = [...o.plate];
    if (i !== 3) plate[i] = Math.max(50, Math.min(1000, Math.round(n)));
    state.setChoice({
      ...state.choice,
      other: {
        plate,
        nozzle: i === 3 ? Math.max(0.2, Math.min(1.2, n)) : o.nozzle,
      },
    });
  };
  return (
    <Section title="Printer">
      <SelectMenu
        value={state.choice.id}
        onChange={(v) => state.setChoice({ ...state.choice, id: v })}
        options={PRINTER_OPTIONS}
        placeholder="Pick your printer"
        ariaLabel="Printer"
      />
      {other && (
        <div className="grid grid-cols-2 gap-4">
          {(["Width", "Depth", "Height"] as const).map((label, i) => (
            <label key={label} className="flex flex-col gap-2">
              <span className={LABEL}>{label}, mm</span>
              <NumberInput
                size="sm"
                value={String(state.choice.other.plate[i])}
                onChange={(v) => setOther(i as 0 | 1 | 2, v)}
                min={50}
                max={1000}
                step={10}
                ariaLabel={`Plate ${label.toLowerCase()}`}
                stepsWhat={`plate ${label.toLowerCase()}`}
              />
            </label>
          ))}
          <label className="flex flex-col gap-2">
            <span className={LABEL}>Nozzle, mm</span>
            <NumberInput
              size="sm"
              value={String(state.choice.other.nozzle)}
              onChange={(v) => setOther(3, v)}
              min={0.2}
              max={1.2}
              step={0.2}
              ariaLabel="Nozzle"
              stepsWhat="nozzle"
            />
          </label>
        </div>
      )}
      {printer && (
        <div className="flex flex-col gap-2">
          <p className={cn("m-0 tabular-nums", HELP)}>
            Plate {printer.plate[0]} × {printer.plate[1]} × {printer.plate[2]}{" "}
            mm · nozzle {printer.nozzle} mm
          </p>
          <p className={cn("m-0", HELP)}>
            {connected ? (
              <>
                <span className="text-text-primary">Connected</span>{" "}
                <span aria-hidden className="text-text-tertiary">
                  ·
                </span>{" "}
                <button
                  type="button"
                  className={cn(RAIL_LINK, "text-sm leading-sm")}
                  onClick={() => setLink(null)}
                >
                  Disconnect
                </button>
              </>
            ) : (
              <>
                Not connected{" "}
                <span aria-hidden className="text-text-tertiary">
                  ·
                </span>{" "}
                <button
                  type="button"
                  className={cn(RAIL_LINK, "text-sm leading-sm")}
                  onClick={onConnect}
                >
                  Connect
                </button>
              </>
            )}
          </p>
          {place.units && (
            <p className={cn("m-0", HELP)}>
              Your copy: {place.units.left}{" "}
              {place.units.left === 1 ? "unit" : "units"} left · 1 a print
            </p>
          )}
        </div>
      )}
    </Section>
  );
}

function FilamentSection({ state }: { state: PrintState }) {
  const [open, setOpen] = React.useState(false);
  const mat = materialOf(state.settings.material);
  const t = tuneOf(state.settings, state.printer);
  return (
    <Section title="Filament">
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="inline-flex size-[24px] shrink-0 items-center justify-center rounded-md bg-bg-subtle text-sm font-medium leading-sm text-text-secondary">
            1
          </span>
          <div className="flex min-w-0 flex-col">
            <span className={VALUE}>{mat.id}</span>
            <span className={cn("truncate tabular-nums", HELP)}>
              Nozzle {t.nozzleTemp} °C · bed {t.bedTemp} °C
            </span>
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          hierarchy="secondary"
          onClick={() => setOpen(true)}
        >
          Edit
        </Button>
      </div>
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title="Filament 1"
        description={mat.note}
        width={400}
      >
        <FilamentFields state={state} material={state.parts.material} />
      </Drawer>
    </Section>
  );
}

function ObjectSection({
  state,
  picked,
  setPicked,
}: {
  state: PrintState;
  picked: string | null;
  setPicked: (k: string | null) => void;
}) {
  const { settings, setSettings, result, parts } = state;
  const [chosen, setChosen] = React.useState<string | null>(null);
  const all = result?.plates.flatMap((p) => p.placed) ?? [];
  const pickedPart = all.find((x) => x.key === picked) ?? null;
  const partId = pickedPart?.partId ?? chosen ?? parts.printed[0]?.id ?? null;
  const part = parts.printed.find((p) => p.id === partId) ?? null;
  const copiesOf = all.filter((x) => x.partId === partId);
  const current = pickedPart ?? copiesOf[0] ?? null;
  const count = partId ? (settings.copies[partId] ?? 1) : 0;
  if (!part) {
    return (
      <Section title="Object">
        <p className={cn("m-0", HELP)}>This product has no case to print.</p>
      </Section>
    );
  }
  return (
    <Section title="Object">
      <SelectMenu
        value={part.id}
        onChange={(id) => {
          setChosen(id);
          setPicked(all.find((x) => x.partId === id)?.key ?? null);
        }}
        options={parts.printed.map((p) => ({
          value: p.id,
          label: p.name,
          sub:
            (settings.copies[p.id] ?? 1) === 0
              ? "Left off the plate"
              : `${p.size.map((n) => Math.round(n)).join(" × ")} mm`,
        }))}
        placeholder="Pick a part"
        ariaLabel="Part"
      />
      <div className="flex items-center justify-between gap-4">
        <span className={LABEL}>Copies</span>
        <NumberInput
          size="sm"
          value={String(count)}
          onChange={(v) => {
            const n = Math.max(0, Math.min(10, Math.round(Number(v) || 0)));
            setSettings({
              ...settings,
              copies: { ...settings.copies, [part.id]: n },
            });
          }}
          min={0}
          max={10}
          ariaLabel={`How many of the ${part.name}`}
          stepsWhat={part.name}
          className="w-[112px]"
        />
      </div>
      {copiesOf.length > 1 && (
        <SelectMenu
          value={current?.key ?? copiesOf[0].key}
          onChange={(k) => setPicked(k)}
          options={copiesOf.map((c) => ({
            value: c.key,
            label: `Copy ${c.copy} of ${copiesOf.length}`,
          }))}
          placeholder="Copy"
          ariaLabel="Copy"
        />
      )}
      {current ? (
        <ObjectFields state={state} placed={current} copies={count} />
      ) : (
        <p className={cn("m-0", HELP)}>
          Left off the plate. Set Copies to 1 to print it.
        </p>
      )}
    </Section>
  );
}

const MODES: { value: PrintMode; label: string }[] = [
  { value: "auto", label: "Auto" },
  { value: "fast", label: "Fast" },
  { value: "mixed", label: "Mixed" },
  { value: "five", label: "5-axis" },
];

function ModeSection({
  state,
  overhangs,
  setOverhangs,
}: {
  state: PrintState;
  overhangs: boolean;
  setOverhangs: (on: boolean) => void;
}) {
  const { settings, setSettings, printer } = state;
  const name = printer?.name ?? "This printer";
  const angle = tuneOf(settings, printer).supportAngle;
  return (
    <Section title="Print mode">
      <Segmented
        label="Print mode"
        size="sm"
        tone="tint"
        value={settings.mode}
        onChange={(m) => setSettings({ ...settings, mode: m })}
        options={MODES.map((m) => ({
          ...m,
          disabled: m.value === "mixed" || m.value === "five",
        }))}
      />
      <p className={cn("m-0", HELP)}>
        {settings.mode === "auto" ? `Auto picks Fast for ${name}` : "Fast"}:
        flat layer on flat layer, as every 3-axis printer prints. Mixed and
        5-axis tilt the part as it prints and need a 5-axis printer.
      </p>
      <label className="flex cursor-pointer items-center gap-3">
        <Checkbox checked={overhangs} decorative />
        <input
          type="checkbox"
          checked={overhangs}
          onChange={() => setOverhangs(!overhangs)}
          className="sr-only"
        />
        <span className="text-sm leading-sm text-text-primary">
          Show overhang colours on model
        </span>
      </label>
      <ul
        role="list"
        aria-label="What the overhang colours are"
        className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0"
      >
        {[
          ["bg-[var(--color-icon-secondary)]", "Fine"],
          ["bg-[var(--color-icon-warning)]", "Borderline"],
          ["bg-[var(--color-icon-error)]", `Overhang, past ${angle}°`],
        ].map(([sw, w]) => (
          <li
            key={w}
            className={cn(
              "inline-flex items-center gap-2",
              HELP,
              !overhangs && "opacity-[var(--opacity-disabled)]",
            )}
          >
            <span aria-hidden className={cn("size-2 rounded-full", sw)} />
            {w}
          </li>
        ))}
      </ul>
      <p className={cn("m-0", HELP)}>Supports: {supportWords(state)}</p>
    </Section>
  );
}

function Tile({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-lg bg-bg-subtle px-6 py-4">
      <dt className={LABEL}>{label}</dt>
      <dd className={cn("m-0 truncate tabular-nums", VALUE)}>{children}</dd>
    </div>
  );
}

function ResultSection({
  state,
  press,
  last,
}: {
  state: PrintState;
  press: PrintPress;
  last: boolean;
}) {
  const { result, printer, settings, setSettings, slicing } = state;
  const totals = result && !result.tooBig.length ? totalsOf(result) : null;
  const t = tuneOf(settings, printer);
  // Auto and Fast both print flat layers on a 3-axis printer: the line names the mode it prints in.
  const mode = "Fast";
  const tooBig = result?.tooBig[0] ?? null;
  const q = QUALITY.find((x) => x.id === settings.quality)!;
  return (
    <Section title="Result" last={last}>
      <JobBlock press={press} />
      <p className={cn("m-0 flex items-center gap-2", HELP)}>
        {slicing && <Spinner size={16} />}
        {printer
          ? `${printer.name} · ${mode} · ${settings.material} · ${t.layerHeight}`
          : "Pick your printer"}
        <span className="text-text-tertiary">· {q.label}</span>
      </p>
      <dl className="m-0 grid grid-cols-2 gap-2">
        <Tile label="Print time">
          {totals ? durationWords(totals.seconds) : "—"}
        </Tile>
        <Tile label="Filament">
          {totals ? `${Math.round(totals.grams)} g` : "—"}
        </Tile>
        <Tile label="Cost">{totals ? `$${totals.cost.toFixed(2)}` : "—"}</Tile>
        <Tile label="Layers">{totals ? totals.layers : "—"}</Tile>
      </dl>
      {totals && (
        <p className={cn("m-0 tabular-nums", HELP)}>
          {totals.meters.toFixed(1)} m of filament
          {result && result.plates.length > 1
            ? ` · ${result.plates.length} plates`
            : ""}
        </p>
      )}
      {tooBig && printer && (
        <p className={cn("m-0", HELP)}>
          The {tooBig.name.replace(/^Enclosure /, "").toLowerCase()} is{" "}
          {tooBig.size.map(Math.round).join(" × ")} mm; the plate takes{" "}
          {printer.plate.join(" × ")} mm.{" "}
          {result?.fitScale && (
            <button
              type="button"
              className={cn(RAIL_LINK, "text-sm leading-sm")}
              onClick={() =>
                setSettings({ ...settings, scale: result.fitScale! })
              }
            >
              Scale to fit ({result.fitScale} %)
            </button>
          )}
        </p>
      )}
      {settings.scale !== 100 && !tooBig && (
        <p className={cn("m-0", HELP)}>
          Printed at {settings.scale} % of the real product.{" "}
          <button
            type="button"
            className={cn(RAIL_LINK, "text-sm leading-sm")}
            onClick={() => setSettings({ ...settings, scale: 100 })}
          >
            Back to 100 %
          </button>
        </p>
      )}
    </Section>
  );
}

/** What the printer is doing with this product: sending, printing (the layer and when it's done), done, stopped. */
function JobBlock({ press }: { press: PrintPress }) {
  const clock = (t: number) =>
    new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (press.sending !== null) {
    return (
      <div
        aria-live="polite"
        className="flex flex-col gap-3 rounded-lg border border-solid border-border p-6"
      >
        <p className={cn("m-0 flex items-center gap-2", VALUE)}>
          <Spinner size={16} /> Sending it to your printer
        </p>
        <ProgressBar
          value={press.sending}
          label="Sending to the printer"
          size="sm"
        />
      </div>
    );
  }
  const j = press.job;
  if (!j) return null;
  const pct = Math.round(j.progress * 100);
  return (
    <div
      aria-live="polite"
      className="flex flex-col gap-3 rounded-lg border border-solid border-border p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <p
          className={cn(
            "m-0 flex min-w-0 items-center gap-2 tabular-nums",
            VALUE,
          )}
        >
          <Icon
            icon={ThreeDPrinterIcon}
            size={16}
            className="shrink-0 text-[var(--color-icon-secondary)]"
          />
          <span className="truncate">
            {j.status === "printing"
              ? `Printing · ${pct} %`
              : j.status === "done"
                ? "Printed"
                : "Stopped"}
          </span>
        </p>
        <Button
          type="button"
          hierarchy="secondary"
          size="sm"
          aria-haspopup="dialog"
          onClick={press.watch}
        >
          Show
        </Button>
      </div>
      {j.status === "printing" && (
        <ProgressBar value={pct} label="Print progress" size="sm" />
      )}
      <p className={cn("m-0 tabular-nums", HELP)}>
        {j.status === "printing"
          ? `${j.job.printerName} · ${j.plates > 1 ? `plate ${j.plateIx + 1} of ${j.plates} · ` : ""}layer ${j.layer} of ${j.layers} · done about ${clock(j.endsAt)}`
          : j.status === "done"
            ? `On ${j.job.printerName}, finished at ${clock(j.endsAt)}. Take it off the plate once it has cooled.`
            : `On ${j.job.printerName}, at layer ${j.layer} of ${j.layers}. Print starts it again from the first layer.`}
      </p>
    </div>
  );
}

function NotPrinted({
  state,
  place,
}: {
  state: PrintState;
  place: PrintPlace;
}) {
  const { parts } = state;
  const mfg = place.manufacture ?? null;
  return (
    <Section title="Not printed" last>
      <p className={cn("m-0", HELP)}>
        {parts.notPrinted
          .slice(0, 4)
          .map((p) => p.name)
          .join(", ")}
        {parts.notPrinted.length > 4
          ? ` and ${parts.notPrinted.length - 4} more`
          : ""}
        . A filament printer can&apos;t make a circuit board or chips.
      </p>
      {mfg ? (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            aria-disabled={mfg.block ? true : undefined}
            onClick={() => !mfg.block && mfg.run()}
            className={cn(
              buttonVariants({ hierarchy: "secondary", size: "sm" }),
              "self-start",
              mfg.block && "opacity-[var(--opacity-disabled)]",
            )}
          >
            Send to manufacturing
          </button>
          {(mfg.block ?? mfg.refused) && (
            <p className={cn("m-0", HELP)}>{mfg.block ?? mfg.refused}</p>
          )}
        </div>
      ) : (
        <p className={cn("m-0", HELP)}>
          Your copy&apos;s Send to manufacturing makes them.
        </p>
      )}
    </Section>
  );
}

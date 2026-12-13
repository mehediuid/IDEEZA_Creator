"use client";

// The Printing window (owner, 2026-12-10, on the 3D print page: "after Print, what actually happens? Nothing shows
// it's printing — a window in front of me with the model being printed, whether I can close it, all the
// information"). It opens by itself when Print sends the job and when 3D print is opened while the product prints
// (owner: "open it by itself"), and again from the bar's "Printing · n %", Result's Show and the product's
// "Printing · n %". It shows:
//   - the plate as the printer builds it: every layer printed so far, the nozzle working along the layer it is on;
//   - how far it is, the time left and when it will be done, the plate, layer and kind of line it is printing,
//     the filament, the nozzle and bed temperatures, when it started and on which printer;
//   - that the window may be closed (the printer prints on its own) and where to come back to;
//   - Stop print, which asks first (what is on the plate can't go on from where it stopped).

import * as React from "react";
import dynamic from "next/dynamic";
import { InformationCircleIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import {
  Badge,
  Button,
  ConfirmDialog,
  ModalFrame,
  ProgressBar,
  Spinner,
  type BadgeTone,
} from "@/components/ideeza";
import { tuneOf } from "@/lib/print/profiles";
import {
  durationWords,
  totalsOf,
  type Layer,
  type PathKind,
} from "@/lib/print/slice";
import { cn } from "@/lib/utils";
import {
  KIND_LABEL,
  movesOf,
  type CameraCommand,
  type LineLook,
  type Shown,
} from "./plate-canvas";
import { printNowOf } from "@/lib/print/print-now";
import type { PrintPress } from "./print-place";
import type { PrintState } from "./use-print";

const PlateCanvas = dynamic(() => import("./plate-canvas"), { ssr: false });

const VALUE = "text-md font-medium leading-md text-text-primary";
const LABEL = "text-sm font-medium leading-sm text-text-secondary";
const HELP = "text-sm leading-sm text-text-secondary";

/** The window draws the lines a printer lays, not the travel between them. */
const HIDDEN: ReadonlySet<Shown> = new Set<Shown>(["travel"]);
const NO_COMMAND: { n: number; c: CameraCommand | null } = { n: 0, c: null };
const noop = () => undefined;

const clock = (t: number) =>
  new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

/** The kind of line at a point through a layer's moves (0–1), as the view counts them. */
function kindAt(layer: Layer, hidden: ReadonlySet<Shown>, f: number): PathKind {
  const total = movesOf(layer, hidden);
  let left = Math.floor(f * total);
  let last: PathKind = layer.paths[0]?.kind ?? "outer";
  for (const p of layer.paths) {
    if (hidden.has(p.kind)) continue;
    const n = p.segs
      ? Math.floor(p.pts.length / 4)
      : p.pts.length / 2 - 1 + (p.closed ? 1 : 0);
    last = p.kind;
    if (left < n) return p.kind;
    left -= n;
  }
  return last;
}

/** A clock that ticks while the print runs, a few times a second so the nozzle moves along its layer. */
function useNow(on: boolean): number {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    if (!on) return;
    const t = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(t);
  }, [on]);
  return now;
}

function Fact({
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

export function PrintingWindow({
  name,
  state,
  press,
}: {
  name: string;
  state: PrintState;
  press: PrintPress;
}) {
  const [asking, setAsking] = React.useState(false);
  const { printer, result, settings } = state;
  const sending = press.sending !== null;
  const job = sending ? null : press.job;
  const status = sending ? "sending" : (job?.status ?? null);
  const open = press.watching && status !== null;
  const now = useNow(open && (status === "printing" || status === "sending"));
  // The page's own print view ticks each second; this clock a few times a second. The later of the two, so the window
  // never shows the print further back than the page does.
  const t = job
    ? status === "done"
      ? job.endsAt
      : Math.max(now, job.job.startedAt + job.progress * job.job.seconds * 1000)
    : now;
  const at = job ? printNowOf(job.job, t) : null;
  const tune = React.useMemo(
    () => tuneOf(settings, printer),
    [settings, printer],
  );
  const look = React.useMemo<LineLook>(
    () => ({ colour: "feature", hidden: HIDDEN, tune }),
    [tune],
  );
  const totals = result ? totalsOf(result) : null;
  if (!open || !status) return null;

  const printerName = job?.job.printerName ?? printer?.name ?? "your printer";
  const plateIx = at?.plateIx ?? 0;
  const plate = result?.plates[plateIx] ?? null;
  // The print keeps what was sent; the page's plate is what is set now. When they no longer match, the view still
  // draws the page's plate and says so.
  const changed = !!plate && !!at && plate.layers.length !== at.layers;
  const ix = plate
    ? Math.max(
        0,
        Math.min(
          plate.layers.length - 1,
          status === "done" ? plate.layers.length - 1 : (at?.layer ?? 1) - 1,
        ),
      )
    : 0;
  const layer = plate?.layers[ix] ?? null;
  const moves =
    status === "printing" || status === "stopped"
      ? layer
        ? Math.round((at?.inLayer ?? 0) * movesOf(layer, HIDDEN))
        : 0
      : null;
  const pct =
    status === "sending"
      ? (press.sending ?? 0)
      : Math.round((at?.progress ?? 0) * 100);
  const grams = job?.job.grams ?? totals?.grams ?? 0;
  const usedG = Math.round(grams * (at?.progress ?? 0));
  const first = plateIx === 0 && (at?.layer ?? 1) === 1;
  const nozzle = first ? tune.nozzleTempFirst : tune.nozzleTemp;
  const bed = first ? tune.bedTempFirst : tune.bedTemp;
  const where =
    at && at.plates > 1 ? `plate ${at.plateIx + 1} of ${at.plates}, ` : "";

  const title =
    status === "sending"
      ? `Sending ${name} to ${printerName}`
      : status === "printing"
        ? `Printing ${name}`
        : status === "done"
          ? `${name} is printed`
          : `Print of ${name} stopped`;
  const description = job
    ? `On ${printerName} · started ${clock(job.job.startedAt)}`
    : `On ${printerName}`;
  const badge: { tone: BadgeTone; words: string } =
    status === "sending"
      ? { tone: "neutral", words: "Sending" }
      : status === "printing"
        ? { tone: "brand", words: "Printing" }
        : status === "done"
          ? { tone: "success", words: "Printed" }
          : { tone: "warning", words: "Stopped" };
  const nowLine =
    status === "sending"
      ? `Sending the print to ${printerName}. It starts heating as soon as it has it.`
      : status === "printing" && at && layer
        ? `Now: ${KIND_LABEL[kindAt(layer, HIDDEN, at.inLayer)].toLowerCase()} on ${where}layer ${at.layer} of ${at.layers}`
        : status === "done" && job
          ? `Finished at ${clock(job.endsAt)}, ${durationWords(job.job.seconds)} after it started.`
          : at && job?.job.stoppedAt
            ? `Stopped at ${clock(job.job.stoppedAt)} on ${where}layer ${at.layer} of ${at.layers}.`
            : "";
  const note =
    status === "sending" || status === "printing"
      ? `You can close this window or leave this page: ${printerName} prints on its own. Open 3D print again to see it or stop it.`
      : status === "done"
        ? "Let the plate cool for a few minutes, then take the parts off."
        : `What is on the plate stays as it was at layer ${at?.layer ?? 1}. Take it off before you print again: Print starts from the first layer.`;
  const cooling = status === "done" || status === "stopped";

  return (
    <>
      <ModalFrame
        open
        onClose={press.unwatch}
        covered={asking}
        size="lg"
        sheet
        title={title}
        description={description}
        footer={
          <div className="flex w-full flex-wrap items-center gap-6">
            {status === "printing" && (
              <Button
                type="button"
                hierarchy="secondary"
                size="md"
                onClick={() => setAsking(true)}
              >
                Stop print
              </Button>
            )}
            <Button
              type="button"
              hierarchy="primary"
              size="md"
              className="ml-auto"
              onClick={press.unwatch}
            >
              {status === "done" ? "Done" : "Close"}
            </Button>
          </div>
        }
      >
        <div className="[container-type:inline-size]">
          <div className="grid gap-8 [@container(min-width:720px)]:grid-cols-[minmax(0,1fr)_320px]">
            <div className="relative h-[240px] min-w-0 [@container(min-width:480px)]:h-[320px] overflow-hidden rounded-xl border border-solid border-border bg-bg-page [@container(min-width:720px)]:h-[440px]">
              {printer && plate ? (
                <PlateCanvas
                  plate={plate}
                  printer={printer}
                  mode={status === "sending" ? "plate" : "layers"}
                  layer={ix}
                  picked={null}
                  onPick={noop}
                  onMove={noop}
                  command={NO_COMMAND}
                  onZoom={noop}
                  overhangs={null}
                  look={look}
                  moves={moves}
                  focus
                />
              ) : (
                <div className="flex h-full items-center justify-center">
                  <Spinner size={24} />
                </div>
              )}
              {at && at.plates > 1 && (
                <p className="absolute left-6 top-6 m-0 rounded-md bg-bg-surface px-4 py-2 text-sm leading-sm text-text-secondary">
                  Plate {at.plateIx + 1} of {at.plates}
                </p>
              )}
            </div>
            <div className="flex min-w-0 flex-col gap-6">
              <div className="flex items-center justify-between gap-4">
                <p className="m-0 text-4xl font-semibold leading-4xl tabular-nums text-text-primary">
                  {pct} %
                </p>
                <Badge tone={badge.tone}>{badge.words}</Badge>
              </div>
              <ProgressBar
                value={pct}
                label={
                  status === "sending"
                    ? "Sending to the printer"
                    : "Print progress"
                }
              />
              {nowLine && (
                <p className={cn("m-0 tabular-nums", HELP)}>{nowLine}</p>
              )}
              <dl className="m-0 grid grid-cols-2 gap-2">
                {status === "printing" && job ? (
                  <>
                    <Fact label="Time left">
                      {durationWords(Math.max(60, (job.endsAt - t) / 1000))}
                    </Fact>
                    <Fact label="Done about">{clock(job.endsAt)}</Fact>
                  </>
                ) : status === "sending" ? (
                  <>
                    <Fact label="Print time">
                      {totals ? durationWords(totals.seconds) : "—"}
                    </Fact>
                    <Fact label="Done about">
                      {totals ? clock(now + totals.seconds * 1000) : "—"}
                    </Fact>
                  </>
                ) : job ? (
                  <>
                    <Fact label="Printed for">
                      {durationWords(
                        ((job.job.stoppedAt ?? job.endsAt) -
                          job.job.startedAt) /
                          1000,
                      )}
                    </Fact>
                    <Fact label={status === "done" ? "Finished" : "Stopped"}>
                      {clock(job.job.stoppedAt ?? job.endsAt)}
                    </Fact>
                  </>
                ) : null}
                <Fact label="Layer">
                  {status === "sending"
                    ? `0 of ${totals?.layers ?? "—"}`
                    : at
                      ? status === "done"
                        ? `${at.layers} of ${at.layers}`
                        : `${at.layer} of ${at.layers}`
                      : "—"}
                </Fact>
                <Fact label="Filament">
                  {status === "sending" || status === "done"
                    ? `${Math.round(grams)} g ${settings.material}`
                    : `${usedG} of ${Math.round(grams)} g`}
                </Fact>
                <Fact label="Nozzle">
                  {cooling ? "Cooling" : `${nozzle} °C`}
                </Fact>
                <Fact label="Bed">{cooling ? "Cooling" : `${bed} °C`}</Fact>
              </dl>
              <p className={cn("m-0 flex gap-3", HELP)}>
                <Icon
                  icon={InformationCircleIcon}
                  size={16}
                  className="mt-[var(--spacing-1)] shrink-0 text-[var(--color-icon-secondary)]"
                />
                <span>
                  {note}
                  {changed &&
                    " You changed the plate after this print started, so the view shows it as it is set now."}
                </span>
              </p>
            </div>
          </div>
        </div>
      </ModalFrame>
      <ConfirmDialog
        open={asking}
        title="Stop the print?"
        confirmLabel="Stop print"
        cancelLabel="Keep printing"
        onConfirm={() => {
          press.stop();
          setAsking(false);
        }}
        onCancel={() => setAsking(false)}
      >
        {`${printerName} stops at layer ${at?.layer ?? 1} of ${at?.layers ?? 1}. What is on the plate can't go on from there: Print starts again from the first layer.`}
      </ConfirmDialog>
    </>
  );
}

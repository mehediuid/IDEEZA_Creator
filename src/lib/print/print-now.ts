// Where a print on your printer stands at a moment (owner, 2026-12-10: the Printing window shows the model as it
// is built, the layer it is on and how far): the share done, and the plate, layer and point in the layer the nozzle
// is at. Pure, so the window, the page and the tests count it the same way.

import type { PrintJob } from "./printer-link";

export type PrintNow = {
  /** 0–1. */
  progress: number;
  /** The layer the nozzle is on, from 1, on the plate it is printing. */
  layer: number;
  /** That plate's layers. */
  layers: number;
  /** The plate it is printing, from 0, and how many plates the print has. */
  plateIx: number;
  plates: number;
  /** How far through its layer the nozzle is, 0–1. */
  inLayer: number;
};

/** Where a print stands at a moment: the share done, and the plate, layer and point in the layer the nozzle is at.
 *  Plates print one after another, each layer of a plate taking the same share of that plate's time. */
export function printNowOf(job: PrintJob, now: number): PrintNow {
  const endsAt = job.startedAt + job.seconds * 1000;
  const at = Math.min(job.stoppedAt ?? now, endsAt);
  const progress = Math.max(
    0,
    Math.min(1, (at - job.startedAt) / Math.max(1, job.seconds * 1000)),
  );
  const plates =
    job.plates && job.plates.length
      ? job.plates
      : [{ seconds: job.seconds, layers: job.layers }];
  const all = plates.reduce((a, p) => a + p.seconds, 0) || 1;
  let t = progress * all;
  let plateIx = 0;
  while (plateIx < plates.length - 1 && t > plates[plateIx].seconds) {
    t -= plates[plateIx].seconds;
    plateIx++;
  }
  const plate = plates[plateIx];
  const layers = Math.max(1, plate.layers);
  const f = Math.max(0, Math.min(1, t / Math.max(1, plate.seconds))) * layers;
  const layer = Math.max(1, Math.min(layers, Math.ceil(f)));
  return {
    progress,
    layer,
    layers,
    plateIx,
    plates: plates.length,
    inLayer: progress >= 1 ? 1 : Math.max(0, Math.min(1, f - (layer - 1))),
  };
}

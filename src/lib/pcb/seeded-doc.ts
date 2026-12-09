// The PCB document a build seeds for a product's version (build-load.ts seedPlanOf: the sheet and the routed board),
// kept per build while the build object lives. Seeding routes the board, which takes a phone a noticeable moment;
// the phone's piece viewer draws the board again for every layer turned on or off and draws the sheet from the same
// document, so it is worked out once.
//
// Pure, relative imports only (node:test).

import type { BuildJob, BuildProduct } from "../create/history";
import { seedPlanOf } from "../manual/build-load";

const seeded = new WeakMap<BuildJob, Map<string, unknown>>();

/** The seeded PCB document (`docs.pcb`) for this product and version, or undefined when the build seeds none. */
export function seededPcbDocOf(job: BuildJob, product: BuildProduct, version: number): unknown {
  let byKey = seeded.get(job);
  if (!byKey) {
    byKey = new Map();
    seeded.set(job, byKey);
  }
  const key = `${product.id}\u0000${version}`;
  if (!byKey.has(key)) byKey.set(key, seedPlanOf(job, product, version).docs.pcb);
  return byKey.get(key);
}

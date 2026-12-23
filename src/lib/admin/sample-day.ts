// The day the Super Admin panel's sample lists count back from (Users › Orders, Projects & Products and
// Reports; Service Provider › Service Providers, Documents, Capabilities and Dispute List): one day for
// all of them, so their newest rows are equally new. It is fixed: a sample's dates never move as the days
// pass, only how it stands does (a hold runs out, an answer falls overdue).
//
// Relative imports only (node:test loads this).

import type { DayKey } from "../blog/date-range";

export const SAMPLE_ANCHOR: DayKey = "2026-12-22";

/** The two sample projects Users › Projects & Products restricts: one inside its week on the sample day,
 *  one removed after it. No sample order or dispute is about them. */
export const SAMPLE_RESTRICTED = { inItsWeek: "p2", removed: "p8" } as const;

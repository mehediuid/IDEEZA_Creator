// How long a concept picture may wait for the free image service, shared by the server that polls the generator and
// the pages that poll the server.
//
// Owner 2026-12-08: "concept generation keeps failing". The free volunteer pool's queue moves from seconds to minutes
// as the world's load changes (measured that day: four renders at once landed in 39–68 s, and an hour earlier the same
// four were still waiting at two minutes). The old two-minute budget gave each of those up while the pool went on and
// drew it — every one of the owner's four was finished there afterwards — and Try again put the new render at the
// back of the queue, so a busy hour failed again and again. A render now waits as long as the pool still says it can
// do it, up to this budget; one given up is cancelled there, so no volunteer draws a picture nobody will collect.

/** The longest a render waits before it is given up, in ms. */
export const RENDER_BUDGET_MS = 10 * 60_000;

/** The pages poll a little longer than that, so the server gives up first and says why. */
export const RENDER_POLL_CEILING_MS = RENDER_BUDGET_MS + 60_000;

/** Past this a drawing card says the free image service is busy and keeps going by itself. */
export const RENDER_SLOW_MS = 60_000;

/** A page's poll that the network drops (the page reloading, the server restarting, a phone between masts) waits for
 *  the next round instead of failing the picture: the render goes on on the server. Found in QA 2026-12-15, one dropped
 *  poll turned a picture still being drawn into "didn't come out". Only this many drops in a row count as
 *  unreachable. */
export const RENDER_POLL_NET_TRIES = 5;

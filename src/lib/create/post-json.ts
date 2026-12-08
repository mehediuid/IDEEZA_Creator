// A JSON POST that rides out a dropped connection (owner 2026-12-08: "after the prompt a network error comes"). The
// app's reading of an idea goes to its own routes; when the server is restarting or the connection drops mid-answer,
// the request fails at the network, not with an answer. Then it is tried again a few seconds later instead of falling
// back at once (the fallback loses the product's name and what goes with it). A server's own answer — an error code,
// a body that isn't JSON — is final and not tried again.

/** Waits between tries, in ms: two more tries, about six seconds in all. */
export const RETRY_WAITS = [1500, 4500] as const;

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

/** POSTs `body` as JSON to `path` and returns the JSON answer, or null when there is none to use. */
export async function postJson(
  path: string,
  body: unknown,
  opts: { waits?: readonly number[]; fetcher?: Fetch; sleep?: (ms: number) => Promise<void> } = {},
): Promise<Record<string, unknown> | null> {
  const waits = opts.waits ?? RETRY_WAITS;
  const fetcher: Fetch = opts.fetcher ?? ((input, init) => fetch(input, init));
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((done) => setTimeout(done, ms)));
  for (let tried = 0; ; tried += 1) {
    try {
      const res = await fetcher(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) return null;
      const json: unknown = await res.json();
      return json && typeof json === "object" && !Array.isArray(json) ? (json as Record<string, unknown>) : null;
    } catch (err) {
      // Only a failure at the network (fetch, or the body cut off while it was read) is a TypeError; anything else is
      // the answer itself (bad JSON) and final.
      if (!(err instanceof TypeError) || tried >= waits.length) return null;
      await sleep(waits[tried]);
    }
  }
}

// A journey step's button can land on a project's page with the dialog it needs already open:
// `?journey=share` opens Share to Innovations, `?journey=add-product` opens Add a product. The page
// reads it once and takes it out of the address, so Back and a reload don't open it again.

export const JOURNEY_PARAM = "journey";
export type JourneyOpen = "share" | "add-product";

export function journeyOpenHref(projectId: string, open: JourneyOpen): string {
  return `/projects/${encodeURIComponent(projectId)}?${JOURNEY_PARAM}=${open}`;
}

/** Reads `?journey=` once (in an effect) and removes it from the address. */
export function takeJourneyOpen(want: JourneyOpen): boolean {
  if (typeof window === "undefined") return false;
  const url = new URL(window.location.href);
  if (url.searchParams.get(JOURNEY_PARAM) !== want) return false;
  url.searchParams.delete(JOURNEY_PARAM);
  window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  return true;
}

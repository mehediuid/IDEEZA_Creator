"use client";

import * as React from "react";

/** Whether a media query matches; false on the server and until the page has mounted. */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = React.useState(false);
  React.useEffect(() => {
    const q = window.matchMedia(query);
    const on = () => setMatches(q.matches);
    on();
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, [query]);
  return matches;
}

/** The landing's wide layout (the DS 1280 breakpoint), where sections pin and play as you scroll. */
export const WIDE = "(min-width: 1280px)";
/** From a tablet (the DS 768 breakpoint). */
export const TABLET = "(min-width: 768px)";
export const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

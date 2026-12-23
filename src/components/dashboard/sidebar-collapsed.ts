"use client";

import * as React from "react";
import { SIDEBAR_COLLAPSED_KEY } from "./sidebar-state";

// The sidebar's collapsed choice, shared by the Creator panel's sidebar (sidebar.tsx) and the Super Admin
// panel's (components/admin/admin-sidebar.tsx), so a sidebar folded in one stays folded in the other.
//
// The collapsed choice is read from <html data-sidebar>, which the root
// layout's script sets from localStorage before the first paint
// (sidebar-state.ts). So a mount reads the right width at once; it used to be
// read in an effect, and every mount painted one frame at 280 and then jumped
// to 64. The server renders expanded: hydration starts there and catches up
// straight after, while globals.css keeps that first draw at the rail's width.
const collapsedListeners = new Set<() => void>();
function subscribeCollapsed(onChange: () => void) {
  collapsedListeners.add(onChange);
  return () => {
    collapsedListeners.delete(onChange);
  };
}
const readCollapsed = () => document.documentElement.dataset.sidebar === "collapsed";
const serverCollapsed = () => false;

export function useSidebarCollapsed(): [boolean, () => void] {
  const collapsed = React.useSyncExternalStore(subscribeCollapsed, readCollapsed, serverCollapsed);

  const toggle = React.useCallback(() => {
    const next = !readCollapsed();
    if (next) document.documentElement.dataset.sidebar = "collapsed";
    else delete document.documentElement.dataset.sidebar;
    try {
      window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? "1" : "0");
    } catch {}
    collapsedListeners.forEach((onChange) => onChange());
  }, []);

  return [collapsed, toggle];
}

// Between 768 and 1280 px a 280 px sidebar leaves the Super Admin's tables too little room, so its sidebar
// starts folded there; opening it is a choice for this visit only and never changes the one kept above.
const NARROW = "(min-width: 768px) and (max-width: 1279.98px)";
const subscribeNarrow = (onChange: () => void) => {
  const mq = window.matchMedia(NARROW);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
};

/** The kept choice from 1280 px; folded until opened on a narrower screen. */
export function useAdaptiveSidebar(): { collapsed: boolean; toggle: () => void; narrow: boolean } {
  const [kept, toggleKept] = useSidebarCollapsed();
  const narrow = React.useSyncExternalStore(subscribeNarrow, () => window.matchMedia(NARROW).matches, () => false);
  const [open, setOpen] = React.useState(false);
  const toggleOpen = React.useCallback(() => setOpen((o) => !o), []);
  return narrow ? { collapsed: !open, toggle: toggleOpen, narrow } : { collapsed: kept, toggle: toggleKept, narrow };
}

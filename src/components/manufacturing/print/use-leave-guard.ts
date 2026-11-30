"use client";

// Leaving a spec form with changes not saved asks first (plan F6, X5): a link anywhere in the app
// (the breadcrumb, the sidebar), the browser's or the phone's Back, and closing or reloading the
// tab. The same shape as the Blog editor's guard (blog/editor/editor-shell.tsx): where the browser
// has the Navigation API, Back is cancelled before anything moves; elsewhere a same-address entry
// is put on top, so Back lands on this page and it asks. Save change navigates with the router,
// which this guard never stops.

import * as React from "react";
import { useRouter } from "next/navigation";

type Leave = { to: string } | { back: true };
type NavigateEventLike = Event & { navigationType: string; cancelable: boolean };
type NavigationLike = EventTarget;

/** An in-app address a click would open, or null (another site, a new tab, the same page). */
function internalTarget(href: string, here: string): string | null {
  try {
    const to = new URL(href, here);
    const now = new URL(here);
    if (to.origin !== now.origin) return null;
    if (to.pathname === now.pathname && to.search === now.search) return null;
    return `${to.pathname}${to.search}${to.hash}`;
  } catch {
    return null;
  }
}

export function useLeaveGuard(dirty: boolean): { asking: boolean; stay: () => void; leave: () => void } {
  const router = useRouter();
  const [pending, setPending] = React.useState<Leave | null>(null);
  const allow = React.useRef(false);

  React.useEffect(() => {
    if (!dirty) return;
    allow.current = false;
    const onUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    const onClick = (e: MouseEvent) => {
      if (allow.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const to = internalTarget(a.href, window.location.href);
      if (!to) return;
      e.preventDefault();
      e.stopPropagation();
      setPending({ to });
    };
    const nav = (window as unknown as { navigation?: NavigationLike }).navigation;
    const onNavigate = (e: Event) => {
      const n = e as NavigateEventLike;
      if (allow.current || n.navigationType !== "traverse" || !n.cancelable) return;
      n.preventDefault();
      setPending({ back: true });
    };
    const here = window.location.href;
    let marker = false;
    if (!nav) {
      window.history.pushState({ ...(window.history.state ?? {}), specGuard: true }, "", here);
      marker = true;
    }
    const onPop = () => {
      if (allow.current || nav || window.location.href !== here || window.history.state?.specGuard) return;
      window.history.pushState({ ...(window.history.state ?? {}), specGuard: true }, "", here);
      setPending({ back: true });
    };
    nav?.addEventListener("navigate", onNavigate);
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPop);
      nav?.removeEventListener("navigate", onNavigate);
      // Saved or undone after all: the extra entry goes, so Back is one step again.
      if (marker && !allow.current && window.history.state?.specGuard) window.history.back();
    };
  }, [dirty]);

  const stay = React.useCallback(() => setPending(null), []);
  const leave = React.useCallback(() => {
    const p = pending;
    setPending(null);
    if (!p) return;
    allow.current = true;
    if ("to" in p) router.push(p.to);
    else window.history.go((window as unknown as { navigation?: unknown }).navigation ? -1 : -2);
  }, [pending, router]);

  return { asking: pending !== null, stay, leave };
}

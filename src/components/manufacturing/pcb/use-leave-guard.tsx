"use client";

// X5: leaving PCB Details with changes not saved asks first. While `dirty`, a link anywhere in the
// app (the breadcrumb, the sidebar), the browser's Back and closing the tab are held; the dialog
// offers Keep editing or Leave without saving. The blog editor's guard, on the same rules: where
// the browser has the Navigation API, Back is cancelled before anything moves; elsewhere a
// same-address entry is put on top so Back lands here and asks. `go` moves on purpose (after
// Save change, Next) without asking.

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button, ModalFrame } from "@/components/ideeza";
import { leaveTarget } from "@/lib/manufacturing/pcb-form";

type Leave = { to: string } | { back: true };
type NavigateEventLike = Event & { navigationType: string; cancelable: boolean };
type NavigationLike = {
  addEventListener: (type: "navigate", fn: (e: NavigateEventLike) => void) => void;
  removeEventListener: (type: "navigate", fn: (e: NavigateEventLike) => void) => void;
};

const MARK = "mfgGuard";

export function useLeaveGuard(dirty: boolean): { go: (to: string) => void; dialog: React.ReactNode } {
  const router = useRouter();
  const allow = React.useRef(false);
  const [leave, setLeave] = React.useState<Leave | null>(null);
  const keepRef = React.useRef<HTMLButtonElement>(null);
  const bodyId = React.useId();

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
      const to = leaveTarget(a.href, window.location.href);
      if (!to) return;
      e.preventDefault();
      e.stopPropagation();
      setLeave({ to });
    };
    const nav = (window as unknown as { navigation?: NavigationLike }).navigation;
    const onNavigate = (e: NavigateEventLike) => {
      if (allow.current || e.navigationType !== "traverse" || !e.cancelable) return;
      e.preventDefault();
      setLeave({ back: true });
    };
    const here = window.location.href;
    let marker = false;
    if (!nav) {
      window.history.pushState({ ...(window.history.state ?? {}), [MARK]: true }, "", here);
      marker = true;
    }
    const onPop = () => {
      if (allow.current || nav || window.location.href !== here || window.history.state?.[MARK]) return;
      window.history.pushState({ ...(window.history.state ?? {}), [MARK]: true }, "", here);
      setLeave({ back: true });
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
      if (marker && !allow.current && window.history.state?.[MARK]) window.history.back();
    };
  }, [dirty]);

  const go = React.useCallback(
    (to: string) => {
      allow.current = true;
      router.push(to);
    },
    [router],
  );

  const tap = "max-md:min-h-[var(--touch-min)]";
  const dialog = (
    <ModalFrame
      open={leave !== null}
      onClose={() => setLeave(null)}
      title="Leave without saving?"
      size="xs"
      role="alertdialog"
      describedBy={bodyId}
      initialFocus={keepRef}
      footer={
        <div className="ml-auto flex flex-wrap items-center justify-end gap-6">
          <Button ref={keepRef} type="button" hierarchy="secondary" size="md" className={tap} onClick={() => setLeave(null)}>
            Keep editing
          </Button>
          <Button
            type="button"
            hierarchy="danger"
            size="md"
            className={tap}
            onClick={() => {
              const to = leave;
              setLeave(null);
              allow.current = true;
              if (!to) return;
              if ("back" in to) window.history.go(window.history.state?.[MARK] ? -2 : -1);
              else router.push(to.to);
            }}
          >
            Leave without saving
          </Button>
        </div>
      }
    >
      <p id={bodyId} className="m-0 text-md leading-md text-text-secondary">
        Your changes to this board aren&apos;t saved. Press Save change to keep them.
      </p>
    </ModalFrame>
  );

  return { go, dialog };
}

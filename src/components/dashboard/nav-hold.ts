"use client";

// The app's own navigation can wait while a page holds the person in one task (owner 2026-12-06: while a piece is
// edited by hand in IDEEZA AI's canvas, a stray click in the sidebar would leave the edit; the edit ends with Cancel or
// Save). The page holds it for as long as the task lasts; the sidebar and the phone bar read it and can't be used.

import * as React from "react";

let holds = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((onChange) => onChange());

/** Hold the navigation until the returned release is called (an effect's cleanup). */
export function holdNav(): () => void {
  holds += 1;
  emit();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holds -= 1;
    emit();
  };
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

/** True while some page holds the navigation. */
export function useNavHeld(): boolean {
  return React.useSyncExternalStore(
    subscribe,
    () => holds > 0,
    () => false,
  );
}

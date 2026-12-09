"use client";

// Edit manually from IDEEZA AI (owner 2026-12-06): the editor opens on one part only — the Schematic or the PCB in
// the PCB software, the 3D Module, the Code. The editor stays as it is; what belongs to the other parts (the rail's
// other steps, the "Continue to …" pills, the Schematic | PCB tab of the other part) is shut with the reason, until
// the bar's Save or Cancel takes the maker back. Set by hand-edit-frame.tsx; null everywhere else.

import * as React from "react";
import type { ManualFlowState } from "@/lib/manual/projects";
import { modeAllowed, modeLockReason, type ModeLock } from "@/lib/pcb/mode-lock";

export type HandLock = {
  /** The editor step that is open. */
  step: keyof ManualFlowState;
  /** In the PCB software: the part that is open. */
  mode?: ModeLock;
  /** The piece's name: "Schematic", "PCB", "3D Module", "Firmware". */
  name: string;
};

const HandLockContext = React.createContext<HandLock | null>(null);
export const HandLockProvider = HandLockContext.Provider;
export const useHandLock = () => React.useContext(HandLockContext);

/** Why another step is shut, or null when it can open. */
export function stepLockReason(lock: HandLock | null, step: keyof ManualFlowState): string | null {
  if (!lock || step === lock.step) return null;
  return `Only the ${lock.name} is open. Save or Cancel at the top first.`;
}

/** Why a PCB mode tab is shut, or null. */
export function modeTabLockReason(lock: HandLock | null, mode: string): string | null {
  if (!lock?.mode || modeAllowed(mode, lock.mode)) return null;
  return modeLockReason(lock.mode);
}

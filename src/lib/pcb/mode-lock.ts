// Edit manually from IDEEZA AI (owner 2026-12-06: "Schematic edit opens the schematic part, PCB edit only the PCB
// part"): while the PCB software is opened on one of its two parts, the other part stays shut. The editor's bar
// (hand-edit-frame.tsx) sets it while it is open; the store's setMode asks it, so every way into the other part —
// the Schematic | PCB tabs, the project tree, a menu — is refused with the reason, not only the tabs.

export type ModeLock = "schematic" | "pcb";

let lock: ModeLock | null = null;

export function setModeLock(next: ModeLock | null): void {
  lock = next;
}

/** Whether the PCB software may switch to `mode` now: a Schematic edit keeps the sheet, a PCB edit keeps the board
 *  (2D and 3D). */
export function modeAllowed(mode: string, l: ModeLock | null = lock): boolean {
  if (!l) return true;
  return l === "schematic" ? mode === "schematic" : mode !== "schematic";
}

/** Why the other part is shut. */
export function modeLockReason(l: ModeLock | null = lock): string | null {
  if (!l) return null;
  return l === "schematic"
    ? "Only the Schematic is open. Save or Cancel at the top first."
    : "Only the PCB is open. Save or Cancel at the top first.";
}

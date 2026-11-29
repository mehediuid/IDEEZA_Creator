// How well a manufacturer fits your parts (D03, D04, D05, X7). Worked out from the draft's specs
// and the sample manufacturer's facts, never drawn by hand:
// - Can't build this: it can't make a part you included — more layers than it makes, no board
//   fabrication at all, or no 3D printing at all.
// - Partial fit: it can make every part but not everything asked — a surface finish, assembly,
//   a 3D technology, or a service you ticked (parts sourcing, stencil, testing).
// - Meets Board Spec: everything.
// Each Partial or Can't line says what fails, so the badge can be acted on (X7).
// Pure, relative imports only.

import { finishWord, techWord } from "./catalog";
import type { Manufacturer } from "./manufacturers";
import type { DraftPart, PartKind, ServiceId } from "./types";

export type FitLevel = "meets" | "partial" | "cant";
export type Fit = { level: FitLevel; fails: string[] };

export const FIT_LABEL: Record<FitLevel, string> = { meets: "Meets Board Spec", partial: "Partial fit", cant: "Can't build this" };
/** Badge tones: green, amber, red. */
export const FIT_TONE: Record<FitLevel, "success" | "warning" | "error"> = { meets: "success", partial: "warning", cant: "error" };

const SERVICE_FAIL: Partial<Record<ServiceId, string>> = {
  sourcing: "No parts sourcing",
  assembly: "No PCB assembly",
  stencil: "No stencils",
  testing: "No testing",
  printing: "No 3D printing",
  fabrication: "Doesn't make boards",
};

/** The parts a request would send: the ticked groups only. */
export const includedParts = (parts: readonly DraftPart[], include: Readonly<Record<PartKind, boolean>>): DraftPart[] =>
  parts.filter((p) => include[p.kind]);

export function fitOf(
  m: Manufacturer,
  parts: readonly DraftPart[],
  include: Readonly<Record<PartKind, boolean>>,
  services?: Readonly<Record<ServiceId, boolean>>,
): Fit {
  const cant: string[] = [];
  const partial: string[] = [];
  const add = (list: string[], line: string) => {
    if (!list.includes(line)) list.push(line);
  };
  const used = includedParts(parts, include);
  const boards = used.filter((p) => p.kind === "pcb" && p.pcb);
  const prints = used.filter((p) => p.kind === "3d" && p.print);

  if (boards.length) {
    if (!m.services.includes("fabrication")) add(cant, "Doesn't make boards");
    const most = Math.max(...boards.map((p) => p.pcb!.layers));
    if (most > m.maxLayers) add(cant, `Needs ${most} layers, makes up to ${m.maxLayers}`);
    for (const p of boards) {
      const finish = p.pcb!.surfaceFinish;
      if (!m.finishes.includes(finish)) add(partial, `No ${finishWord(finish)} finish`);
    }
    if (boards.some((p) => p.pcb!.assembly) && !m.services.includes("assembly")) add(partial, "No PCB assembly");
    if (boards.some((p) => p.pcb!.stencil) && !m.services.includes("stencil")) add(partial, "No stencils");
  }
  if (prints.length) {
    if (!m.services.includes("printing") || !m.techs.length) add(cant, "Doesn't 3D print");
    else
      for (const p of prints) {
        const tech = p.print!.technology;
        if (!m.techs.includes(tech)) add(partial, `No ${techWord(tech)} printing`);
      }
  }
  if (services) {
    for (const [id, line] of Object.entries(SERVICE_FAIL) as [ServiceId, string][]) {
      if (!services[id] || m.services.includes(id)) continue;
      // Missing fabrication or printing for a part you included is a Can't, said above.
      if ((id === "fabrication" && boards.length) || (id === "printing" && prints.length)) continue;
      add(partial, line);
    }
  }
  if (cant.length) return { level: "cant", fails: cant };
  if (partial.length) return { level: "partial", fails: partial };
  return { level: "meets", fails: [] };
}

/** The capability chips (D05): "≤ 12 layers", "4 mil trace", "50 Ω", "IPC Class 3", the finish
 *  your boards ask. `ok` = it matches your boards (the UI draws ✓). */
export function chipsOf(m: Manufacturer, parts: readonly DraftPart[]): { label: string; ok: boolean }[] {
  const boards = parts.filter((p) => p.kind === "pcb" && p.pcb);
  const most = boards.length ? Math.max(...boards.map((p) => p.pcb!.layers)) : 0;
  const finishes = [...new Set(boards.map((p) => p.pcb!.surfaceFinish))];
  return [
    { label: `≤ ${m.maxLayers} layers`, ok: most <= m.maxLayers },
    { label: `${m.minTraceMil} mil trace`, ok: true },
    { label: "50 Ω", ok: m.impedance },
    { label: `IPC Class ${m.ipcClass}`, ok: true },
    ...finishes.map((f) => ({ label: finishWord(f), ok: m.finishes.includes(f) })),
  ];
}

/** The Services chips on a card, in the catalog's words. */
export const SERVICE_CHIP: Record<ServiceId, string> = {
  fabrication: "Fabrication",
  sourcing: "Parts sourcing",
  assembly: "Assembly",
  printing: "3D / Enclosure",
  stencil: "Stencil",
  testing: "Testing",
};

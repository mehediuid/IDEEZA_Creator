// How well a manufacturer fits your parts (D03, D04, D05, X7). Worked out from the draft's specs
// and the sample manufacturer's facts, never drawn by hand:
// - Can't build this: it can't make a part you included — more layers than it makes, no board
//   fabrication at all, or no 3D printing at all.
// - Partial fit: it can make every part but not everything asked — a surface finish, assembly,
//   a 3D technology, or a service you ticked (parts sourcing, stencil, testing).
// - Meets Board Spec: everything.
// Each Partial or Can't line says what fails, so the badge can be acted on (X7).
// UX study round 2:
// - U13: a minimum order counts. When every volume asked is under the manufacturer's MOQ the fit
//   is Partial with "Minimum order 25: you asked for 20"; it then quotes at its minimum.
// - U14: a Partial fit quotes what it can. A service it doesn't offer is left out of its quote
//   (What's Included says Not Included); a board or part limit it can't make (a finish, a 3D
//   technology) still declines, and `declines` names it so the card can say so before you send.
// - U39: the chips follow the same rule: only what the fit checks (layers, finish) is marked as
//   matching or not; the rest are plain facts (`ok: null`).
// Pure, relative imports only.

import { finishWord, techWord } from "./catalog";
import type { Manufacturer } from "./manufacturers";
import type { DraftPart, PartKind, ServiceId } from "./types";

export type FitLevel = "meets" | "partial" | "cant";
export type Fit = {
  level: FitLevel;
  fails: string[];
  /** U14: the fails a Partial fit declines over (a board or part limit); empty or left out when
   *  it would quote without what it lacks. */
  declines?: string[];
  /** U13: its minimum order, when every volume asked is under it (it quotes at this). */
  minimum?: number;
};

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
  /** The quantities asked (the draft's, or the request's volumes): checked against the MOQ (U13). */
  volumes?: readonly number[],
): Fit {
  const cant: string[] = [];
  const partial: string[] = [];
  const declines: string[] = [];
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
      if (!m.finishes.includes(finish)) {
        add(partial, `No ${finishWord(finish)} finish`);
        add(declines, `No ${finishWord(finish)} finish`);
      }
    }
    if (boards.some((p) => p.pcb!.assembly) && !m.services.includes("assembly")) add(partial, "No PCB assembly");
    if (boards.some((p) => p.pcb!.stencil) && !m.services.includes("stencil")) add(partial, "No stencils");
  }
  if (prints.length) {
    if (!m.services.includes("printing") || !m.techs.length) add(cant, "Doesn't 3D print");
    else
      for (const p of prints) {
        const tech = p.print!.technology;
        if (!m.techs.includes(tech)) {
          add(partial, `No ${techWord(tech)} printing`);
          add(declines, `No ${techWord(tech)} printing`);
        }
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
  const asked = (volumes ?? []).filter((v) => v > 0);
  const minimum = asked.length && asked.every((v) => v < m.moq) ? m.moq : undefined;
  if (minimum !== undefined) add(partial, minimumLine(minimum, asked));
  if (cant.length) return { level: "cant", fails: cant };
  if (partial.length) return { level: "partial", fails: partial, declines, ...(minimum !== undefined ? { minimum } : null) };
  return { level: "meets", fails: [] };
}

/** "Minimum order 25: you asked for 20" (U13); several volumes name the largest. */
export function minimumLine(moq: number, volumes: readonly number[]): string {
  return `Minimum order ${moq.toLocaleString("en-US")}: you asked for ${Math.max(...volumes).toLocaleString("en-US")}`;
}

/** What a sample manufacturer does with a request (U14): it declines only what it can't make. */
export const answerOf = (fit: Fit): "quote" | "decline" => (fit.level === "cant" || (fit.declines?.length ?? 0) > 0 ? "decline" : "quote");

/** The reasons it declines over: a Can't's fails, a Partial's board or part limits. */
export const declineReasonsOf = (fit: Fit): string[] => (fit.level === "cant" ? fit.fails : (fit.declines ?? []));

/** The volume a manufacturer quotes for one you asked (U13): never under its minimum. */
export const quotedVolumeOf = (m: Pick<Manufacturer, "moq">, volume: number): number => Math.max(volume, m.moq);

/** The capability chips (D05): "≤ 12 layers", "4 mil trace", "50 Ω", "IPC Class 3", the finish
 *  your boards ask. `ok` = it matches your boards (the UI draws ✓), false = it doesn't; null = a
 *  plain fact the fit rule doesn't check against your boards (U39: no ✓, no "doesn't match"). */
export function chipsOf(m: Manufacturer, parts: readonly DraftPart[]): { label: string; ok: boolean | null }[] {
  const boards = parts.filter((p) => p.kind === "pcb" && p.pcb);
  const most = boards.length ? Math.max(...boards.map((p) => p.pcb!.layers)) : 0;
  const finishes = [...new Set(boards.map((p) => p.pcb!.surfaceFinish))];
  return [
    { label: `≤ ${m.maxLayers} layers`, ok: most <= m.maxLayers },
    { label: `${m.minTraceMil} mil trace`, ok: null },
    { label: "50 Ω", ok: null },
    { label: `IPC Class ${m.ipcClass}`, ok: null },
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

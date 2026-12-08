"use client";

// A part added to the chat, shared by the product column and the chat box (owner 2026-12-06: "explode it, grab any
// single part, and when I ask for a change it goes with the chat as a tag"; 2026-12-08: "picking it needs no tag in
// the chat — if I want, I add it"). Picking a part on the 3D Module, the Schematic or the PCB names it in a bar under
// the drawing (part-bar.tsx); its Add to chat sets it here, the chat box shows it as a tag and sends it with the next
// message; one part at a time, and only for the product in view.

import * as React from "react";
import type { AssemblyPart } from "@/lib/three/assembly";
import type { PickedPartTag, TabKey } from "@/lib/ai-run/store";

export type PickedPart = PickedPartTag & { productId: string };

/** The agent view (D5): a piece picked from "/" or a tab's warning, as a tag in the chat box. */
export type PickedPiece = { productId: string; piece: TabKey };

type PartPick = {
  picked: PickedPart | null;
  setPicked: (part: PickedPart | null) => void;
  piece?: PickedPiece | null;
  setPiece?: (piece: PickedPiece | null) => void;
};

const PartPickContext = React.createContext<PartPick>({ picked: null, setPicked: () => undefined, piece: null, setPiece: () => undefined });

export function PartPickProvider({ value, children }: { value: PartPick; children: React.ReactNode }) {
  return <PartPickContext.Provider value={value}>{children}</PartPickContext.Provider>;
}

export function usePartPick(): PartPick {
  return React.useContext(PartPickContext);
}

const mm = (n: number) => Math.round(n).toLocaleString("en-GB");

/** The tag a model part makes: its name, reference, system, size and material. */
export function tagOf(part: AssemblyPart, productId: string, from?: PickedPartTag["from"]): PickedPart {
  return {
    productId,
    id: part.id,
    name: part.name,
    ref: part.ref,
    system: part.system,
    size: `${mm(part.body.l)} × ${mm(part.body.w)} × ${mm(part.body.h)} mm`,
    ...(part.material ? { material: part.material } : null),
    ...(from ? { from } : null),
  };
}

/** The tag a part picked on the schematic or the PCB makes: the 3D model's part with the same reference (so a change
 *  to it is worked out the same way), else the drawing's own words — its value, its reference, what kind of part. */
export function tagOfDrawing(
  part: { id: string; ref: string; value: string; category?: string },
  parts: AssemblyPart[],
  productId: string,
  from: "schematic" | "pcb",
): PickedPart {
  const twin = parts.find((p) => p.ref === part.ref);
  if (twin) return tagOf(twin, productId, from);
  const c = part.category ?? "";
  const system: PickedPartTag["system"] = /power|battery|charg|regulat/i.test(c) ? "power" : /passive/i.test(c) ? "passives" : "board";
  return { productId, id: part.id, name: part.value || part.ref, ref: part.ref, system, from };
}

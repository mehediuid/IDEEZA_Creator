"use client";

// A part picked in the 3D model, shared by the product column and the chat box (owner 2026-12-06:
// "explode it, grab any single part, and when I ask for a change it goes with the chat as a tag").
// The model sets it, the chat box shows it as a tag and sends it with the next message; one part at a
// time, and only for the product in view.

import * as React from "react";
import type { AssemblyPart } from "@/lib/three/assembly";
import type { PickedPartTag } from "@/lib/ai-run/store";

export type PickedPart = PickedPartTag & { productId: string };

type PartPick = {
  picked: PickedPart | null;
  setPicked: (part: PickedPart | null) => void;
};

const PartPickContext = React.createContext<PartPick>({ picked: null, setPicked: () => undefined });

export function PartPickProvider({ value, children }: { value: PartPick; children: React.ReactNode }) {
  return <PartPickContext.Provider value={value}>{children}</PartPickContext.Provider>;
}

export function usePartPick(): PartPick {
  return React.useContext(PartPickContext);
}

const mm = (n: number) => Math.round(n).toLocaleString("en-GB");

/** The tag a model part makes: its name, reference, system, size and material. */
export function tagOf(part: AssemblyPart, productId: string): PickedPart {
  return {
    productId,
    id: part.id,
    name: part.name,
    ref: part.ref,
    system: part.system,
    size: `${mm(part.body.l)} × ${mm(part.body.w)} × ${mm(part.body.h)} mm`,
    ...(part.material ? { material: part.material } : null),
  };
}

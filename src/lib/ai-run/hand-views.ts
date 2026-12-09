// What a hand edit left for the AI workspace to show (owner 2026-12-06: "Save updates the same piece where it was
// built"). Saved by the editor's bar (hand-edit-frame.tsx) per run, product and piece: when it was saved, and the
// picture the editor drew of it (the schematic as drawn and the PCB as exported, as SVG; the 3D Module as its viewer
// showed it, as an image). The Firmware needs no picture: the workspace reads the product's code document itself.
//
// Pure apart from the injected storage. Relative imports only (node:test).

import type { HandPiece } from "./hand-edit";

/** `picture`: the editor's SVG markup (Schematic, PCB) or a data: URL (the 3D Module); null = the time only. */
export type HandView = { at: number; picture: string | null };
export type HandViews = Record<string, Partial<Record<HandPiece, HandView>>>;

export const handViewsKey = (chatId: string): string => `ideeza:ai:hand-views:${chatId}`;

type Read = Pick<Storage, "getItem">;
type ReadWrite = Pick<Storage, "getItem" | "setItem">;

export function readHandViews(s: Read, chatId: string): HandViews {
  try {
    const raw = s.getItem(handViewsKey(chatId));
    const v = raw ? (JSON.parse(raw) as unknown) : null;
    return v && typeof v === "object" ? (v as HandViews) : {};
  } catch {
    return {};
  }
}

/** Keeps the view; a picture too large for the browser's store is dropped and the time kept, so the piece is still
 *  marked as edited by hand. */
export function saveHandView(s: ReadWrite, chatId: string, productId: string, piece: HandPiece, view: HandView): void {
  const all = readHandViews(s, chatId);
  const write = (v: HandView) => {
    const next: HandViews = { ...all, [productId]: { ...all[productId], [piece]: v } };
    s.setItem(handViewsKey(chatId), JSON.stringify(next));
  };
  try {
    write(view);
  } catch {
    try {
      write({ at: view.at, picture: null });
    } catch {
      /* a blocked store: the conversation still says it was edited by hand */
    }
  }
}

/** The hand edit still on screen: one made after the product's newest version (a change IDEEZA AI made later is
 *  the piece now). */
export function handViewOf(views: HandViews, productId: string, piece: HandPiece, newestVersionAt = 0): HandView | null {
  const v = views[productId]?.[piece];
  return v && v.at > newestVersionAt ? v : null;
}

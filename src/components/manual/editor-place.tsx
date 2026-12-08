"use client";

// Where an editor sits when it isn't its own page (owner 2026-12-06): inside the AI workspace's canvas. There the
// project's editor (the PCB software, the 3D Module, Code) fills the canvas instead of the window, and:
//   - `view`: only its drawing — the real schematic or board as the editor draws it, no bars, rails or panels, and
//     nothing can be changed (the workspace's Schematic and PCB tabs);
//   - otherwise its tools, with the editor's own top bar naming what is being edited and holding Cancel · Save in
//     place of the account's buttons (Edit manually).
// The product's documents come from here too: its saved project's row, or IDEEZA AI's run before it is saved.
// On its own page (/project/…) there is no place and every editor behaves as it always has.

import * as React from "react";
import type { FlowStep } from "@/components/product-flow/product-flow-provider";
import type { EditorScope } from "@/lib/manual/p2-types";

export type EditorPlace = {
  /** The step the editor is for: its menu in the top bar. */
  step: FlowStep;
  /** The product the editor reads and writes. */
  scope: { scope: EditorScope; headRowId: string; productName: string };
  /** Only the drawing, read only. */
  view: boolean;
  /** The top bar's start, in place of the logo and the product chip: what is being edited. */
  title?: React.ReactNode;
  /** The top bar's end, in place of the account's buttons: Cancel · Save. */
  actions?: React.ReactNode;
};

const EditorPlaceContext = React.createContext<EditorPlace | null>(null);
export const EditorPlaceProvider = EditorPlaceContext.Provider;
export const useEditorPlace = () => React.useContext(EditorPlaceContext);

/** The editors' left icon rail (PCB Design · Code · 3D Module · Assembly · Product Preview) is this wide on their own
 *  page. Inside IDEEZA AI's canvas there is none (owner 2026-12-06: Edit manually opens one piece, its work is done
 *  there and saved, so the way to the other steps isn't needed), and the editor starts at the canvas edge. */
export const EDITOR_RAIL = 74;
export const useEditorRail = () => (React.useContext(EditorPlaceContext) ? 0 : EDITOR_RAIL);

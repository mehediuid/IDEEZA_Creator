"use client";

// Edit manually in the AI workspace (owner 2026-12-06): IDEEZA AI builds the product and the conversation finishes
// it; when the maker wants to work on a piece by hand, a small "Edit manually" at the top right of the piece's canvas
// (Schematic, PCB, 3D Module, Firmware — never on the tabs, where a pencil beside the tick read as "edit what?") turns
// that canvas into the project's editor on that piece only (piece-editor.tsx): no dialog, no other page. The
// workspace keeps which piece is being edited and where each product's documents are (its saved project's row, or the
// run before it is saved); this file carries the button and what a saved hand edit left behind.

import * as React from "react";
import { PencilEdit02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, IconButton } from "@/components/ideeza";
import type { FileEntry } from "@/lib/code/files";
import { HAND_NAME, type HandPiece } from "@/lib/ai-run/hand-edit";
import { handViewOf, readHandViews, handViewsKey, type HandView, type HandViews } from "@/lib/ai-run/hand-views";
import type { PieceHost } from "./piece-editor";

export type HandEditApi = {
  /** Open the piece of the product in view in its editor, in the canvas. */
  edit: (piece: HandPiece) => void;
  /** The piece being edited now, on which product; null while none is. */
  editing: { piece: HandPiece; productId: string } | null;
  /** Another tab or product was chosen while editing: the editor asks like Cancel. */
  leaving: boolean;
  /** Keep editing chosen instead of leaving. */
  stay: () => void;
  /** Save or Cancel pressed in the editor. */
  done: (ended: "saved" | "cancelled", picture: string | null) => void;
  /** Where a product's documents are and what fills them. */
  hostOf: (productId: string) => PieceHost | null;
  /** Why Edit manually waits, or null when it can open. */
  waits: string | null;
  /** The button's own words while it waits, when the reason fits on it ("Edit on a computer" on a phone, where the
   *  editors don't fit and a disabled button's tooltip never shows). */
  waitsLabel?: string | null;
  /** The hand edit still on screen for a product's piece. */
  viewOf: (productId: string, piece: HandPiece) => HandView | null;
  /** The product's code as the editor keeps it, once the editor has it. */
  codeOf: (productId: string) => FileEntry[] | null;
};

const HandEditContext = React.createContext<HandEditApi | null>(null);
export const HandEditProvider = HandEditContext.Provider;
export const useHandEdit = () => React.useContext(HandEditContext);

/** The run's saved hand edits, read in the browser and kept current while the page is open. */
export function useHandViews(chatId: string | undefined): [HandViews, () => void] {
  const [views, setViews] = React.useState<HandViews>({});
  const reload = React.useCallback(() => {
    if (!chatId) return;
    try {
      setViews(readHandViews(window.localStorage, chatId));
    } catch {
      setViews({});
    }
  }, [chatId]);
  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the browser's store is read once the page is in the browser
    reload();
    const onStorage = (e: StorageEvent) => {
      if (chatId && e.key === handViewsKey(chatId)) reload();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [chatId, reload]);
  return [views, reload];
}

export { handViewOf };

/** Where the editor's "Editing the PCB by hand" · Cancel · Save go while a piece is edited: the workspace header's end,
 *  in place of Download · Save (piece-editor.tsx portals them there), so the editor's own bar keeps its whole width
 *  for its menus and Save never runs off a narrower screen. */
export const HAND_BAR_ID = "ai-hand-edit-bar";

/** The small button inside a piece's canvas: its words from a canvas wide enough, else the pencil with its label. */
export function EditManually({ piece }: { piece: HandPiece }) {
  const api = useHandEdit();
  if (!api) return null;
  const label = `Edit the ${HAND_NAME[piece]} manually`;
  const title = api.waits ?? `Opens the ${HAND_NAME[piece]} in its editor, right here. Save keeps your changes.`;
  return (
    <>
      <IconButton
        size="sm"
        hierarchy="secondary"
        className="[@container(min-width:360px)]:hidden"
        aria-label={api.waits ? `${label}: ${api.waits}` : label}
        title={title}
        disabled={!!api.waits}
        icon={<Icon icon={PencilEdit02Icon} />}
        onClick={() => api.edit(piece)}
      />
      <Button
        type="button"
        size="sm"
        hierarchy="secondary"
        className="hidden [@container(min-width:360px)]:inline-flex"
        aria-label={api.waits ? `${label}: ${api.waits}` : label}
        title={title}
        disabled={!!api.waits}
        iconLeading={<Icon icon={PencilEdit02Icon} size={14} />}
        onClick={() => api.edit(piece)}
      >
        {(api.waits && api.waitsLabel) || "Edit manually"}
      </Button>
    </>
  );
}

/** The quiet mark on a piece the maker changed by hand. */
export function EditedByHand({ view }: { view: HandView | null }) {
  if (!view) return null;
  return (
    <span title="You changed this by hand in the editor. Edit manually opens it again." className="inline-flex">
      <Badge tone="neutral">Edited by hand</Badge>
    </span>
  );
}

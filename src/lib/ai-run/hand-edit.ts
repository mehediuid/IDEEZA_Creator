// Edit manually (owner 2026-12-06): the AI workspace builds a product and the conversation finishes it; when the
// maker wants to work on a piece by hand, Edit manually turns the piece's canvas into the project's own editor on that
// piece only (the PCB software on its Schematic or PCB, the 3D Module, Code) — right there, no dialog, no other page —
// whose top bar says what is being edited and ends with Cancel · Save. Save keeps the edit and the canvas shows it;
// Cancel puts every document of the product back as it was when the editor opened.
//
// Where the documents live: the saved project's row, or — before the run is saved — the run itself (`runProjectId`),
// so a piece can be looked at and edited without choosing a project first; Save moves them to the project's row
// (`adoptRunDocs`). A copy of every editor key of the product is taken when the editor opens (`snapshotRow`: the
// documents, their `:prev` backups and the seed record) for Cancel.
//
// Pure apart from the injected storage. Relative imports only (node:test).

import { editorKeysOf } from "../manual/editor-scope";
import type { EditorStep } from "../manual/p2-types";

/** The pieces Edit manually opens: Schematic and PCB in the PCB software, the 3D Module, the Firmware in Code. */
export type HandPiece = "wiring" | "pcb" | "3d" | "code";

/** The editor a piece opens in and, for the PCB software, the view it opens on. */
export const HAND_EDITOR: Record<HandPiece, { step: EditorStep; mode?: "schematic" | "pcb" }> = {
  wiring: { step: "pcb", mode: "schematic" },
  pcb: { step: "pcb", mode: "pcb" },
  "3d": { step: "three" },
  code: { step: "code" },
};

/** The piece's name on the bar and in the conversation, as the workspace's tabs name it. */
export const HAND_NAME: Record<HandPiece, string> = {
  wiring: "Schematic",
  pcb: "PCB",
  "3d": "3D Module",
  code: "Firmware",
};

/** Every editor key of a product as it was when the editor opened; null = not there. */
export type RowBefore = { projectId: string; rowId: string; before: Record<string, string | null> };

/** IDEEZA AI's run before it is saved: the project its products' documents live under. */
export const runProjectId = (chatId: string): string => `airun_${chatId}`;

type Read = Pick<Storage, "getItem">;
type ReadWrite = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function get(s: Read, key: string): string | null {
  try {
    return s.getItem(key);
  } catch {
    return null;
  }
}

/** The editor keys of one row, as they are now. */
export function snapshotRow(projectId: string, rowId: string, docs: Read): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  for (const key of editorKeysOf(projectId, [rowId])) out[key] = get(docs, key);
  return out;
}

/** Whether the row's documents differ from the copy taken when the editor opened. */
export function rowChanged(session: RowBefore, docs: Read): boolean {
  const now = snapshotRow(session.projectId, session.rowId, docs);
  return Object.keys({ ...now, ...session.before }).some((k) => (now[k] ?? null) !== (session.before[k] ?? null));
}

/** What an editor writes by itself as it opens is not an edit (the 3D Module writes its settings panel the first time
 *  it opens): a key missing when the editor opened takes what it holds when the maker first touches the editor, and
 *  Save / Cancel compare with that. Cancel still puts back the copy taken at the open (`restoreRow`). */
export function settledBefore(
  before: Record<string, string | null>,
  now: Record<string, string | null>,
): Record<string, string | null> {
  const out = { ...before };
  for (const [key, value] of Object.entries(now)) if ((before[key] ?? null) === null && value !== null) out[key] = value;
  return out;
}

/** Cancel: every key of the row back as it was (a key that wasn't there is removed again). */
export function restoreRow(session: Pick<RowBefore, "before">, docs: ReadWrite): boolean {
  let ok = true;
  for (const [key, value] of Object.entries(session.before)) {
    try {
      if (value === null) docs.removeItem(key);
      else docs.setItem(key, value);
    } catch {
      ok = false;
    }
  }
  return ok;
}

/** Save of the run: the run's documents of a product go to the saved project's row. Moved (replacing what the row
 *  had) when the row has none yet or the maker edited the product by hand in the run; otherwise the row keeps its own
 *  and the run's copy is dropped. "none" when the run held nothing for it. */
export function adoptRunDocs(
  chatId: string,
  productId: string,
  to: { projectId: string; rowId: string },
  docs: ReadWrite,
  handMade: boolean,
): "moved" | "dropped" | "none" {
  const from = editorKeysOf(runProjectId(chatId), [productId]);
  const into = editorKeysOf(to.projectId, [to.rowId]);
  const values = from.map((k) => get(docs, k));
  if (values.every((v) => v === null)) return "none";
  const rowHas = into.some((k) => get(docs, k) !== null);
  const move = !rowHas || handMade;
  from.forEach((key, i) => {
    const value = values[i];
    if (value === null) return;
    try {
      if (move) docs.setItem(into[i], value);
      docs.removeItem(key);
    } catch {
      /* a full store: the run keeps it, the next open moves it again */
    }
  });
  return move ? "moved" : "dropped";
}

/** The line the conversation keeps once a hand edit is saved: "PCB: edited by hand." (with several products, the
 *  product first, as the conversation's other lines: pass its name). */
export function handEditLine(productName: string | null, piece: HandPiece): string {
  return `${productName ? `${productName} · ` : ""}${HAND_NAME[piece]}: edited by hand.`;
}

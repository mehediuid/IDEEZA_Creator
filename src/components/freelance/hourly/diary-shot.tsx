// A work diary "screenshot" (C23, D5 Prototype only): no tracker app exists, so a cell never shows
// a photo of anyone's screen. It draws a small abstract window in the design system's neutrals
// instead — a title bar, then one of six layouts picked by the cell's `shot` index (code, a board,
// a document, a parts table, a terminal, a chat) — so the six cells of an hour don't all look the
// same, and nothing pretends to be a real capture.

import { cn } from "@/lib/utils";

const LINE = "h-[2px] rounded-full bg-border";
const BLOCK = "rounded-sm bg-border";

/** Widths of the text lines each layout draws. */
const LINES: readonly (readonly string[])[] = [
  ["w-3/4", "w-1/2", "w-5/6", "w-2/3", "w-1/3", "w-3/4"],
  [],
  ["w-full", "w-5/6", "w-full", "w-2/3", "w-full", "w-1/2"],
  [],
  ["w-1/2", "w-2/3", "w-1/3", "w-3/4", "w-1/2"],
  ["w-2/3", "w-1/2", "w-3/4"],
];

function Lines({ widths }: { widths: readonly string[] }) {
  return (
    <div className="flex flex-1 flex-col gap-2">
      {widths.map((w, i) => (
        <span key={i} className={cn(LINE, w)} />
      ))}
    </div>
  );
}

function Body({ shot }: { shot: number }) {
  switch (shot % 6) {
    case 0: // code: a file tree and lines
      return (
        <>
          <span className="w-1/5 shrink-0 rounded-sm bg-border-subtle" />
          <Lines widths={LINES[0]} />
        </>
      );
    case 1: // a board: parts on a grid
      return (
        <div className="grid flex-1 grid-cols-4 grid-rows-3 gap-2 rounded-sm bg-border-subtle p-2">
          <span className={cn(BLOCK, "col-span-2")} />
          <span className={BLOCK} />
          <span className={cn(BLOCK, "row-span-2")} />
          <span className={BLOCK} />
          <span className={cn(BLOCK, "col-span-2 row-span-2")} />
          <span className={BLOCK} />
        </div>
      );
    case 2: // a document
      return (
        <div className="flex flex-1 justify-center">
          <div className="flex w-3/4 flex-col gap-2 rounded-sm bg-bg-surface p-2">
            <span className={cn(LINE, "w-1/3 bg-border-strong")} />
            <Lines widths={LINES[2]} />
          </div>
        </div>
      );
    case 3: // a parts table
      return (
        <div className="flex flex-1 flex-col gap-1">
          {[0, 1, 2, 3, 4].map((r) => (
            <div key={r} className={cn("grid grid-cols-3 gap-2 rounded-sm px-1 py-1", r === 0 ? "bg-border" : "bg-bg-surface")}>
              <span className={cn(LINE, "w-3/4")} />
              <span className={cn(LINE, "w-1/2")} />
              <span className={cn(LINE, "w-2/3")} />
            </div>
          ))}
        </div>
      );
    case 4: // a terminal
      return (
        <div className="flex flex-1 flex-col gap-2 rounded-sm bg-border-strong p-2">
          {LINES[4].map((w, i) => (
            <span key={i} className={cn("h-[2px] rounded-full bg-bg-subtle", w)} />
          ))}
        </div>
      );
    default: // a conversation beside a list
      return (
        <>
          <div className="flex w-1/3 shrink-0 flex-col gap-2">
            {[0, 1, 2].map((r) => (
              <span key={r} className="h-[10px] rounded-sm bg-border-subtle" />
            ))}
          </div>
          <div className="flex flex-1 flex-col justify-end gap-2">
            {LINES[5].map((w, i) => (
              <span key={i} className={cn("h-[8px] rounded-sm bg-border-strong", w, i % 2 && "self-end")} />
            ))}
          </div>
        </>
      );
  }
}

/** The picture at the top of a tracked 10-minute cell. Decoration: the cell's time and activity
 *  say what it is. */
export function DiaryShot({ shot, className }: { shot: number; className?: string }) {
  return (
    <div aria-hidden className={cn("flex aspect-[16/10] flex-col overflow-hidden bg-bg-subtle", className)}>
      <div className="flex shrink-0 items-center gap-1 bg-border-subtle px-3 py-2">
        <span className="size-[4px] rounded-full bg-border-strong" />
        <span className="size-[4px] rounded-full bg-border-strong" />
        <span className="size-[4px] rounded-full bg-border-strong" />
      </div>
      <div className="flex min-h-0 flex-1 gap-3 p-3">
        <Body shot={shot} />
      </div>
    </div>
  );
}

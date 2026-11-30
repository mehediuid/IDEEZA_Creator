"use client";

// Show Files (A06, X1): the files a manufacturer receives with a quote request — board files,
// the parts list, component placement, 3D models, firmware — one row each with its size, in the
// order the draft holds them, and the count and total under the list. The DS ModalFrame (a bottom
// sheet below 768 px); ✕ is the only way out, as nothing here is a decision.

import * as React from "react";
import { CircuitBoardIcon, CubeIcon, Csv01Icon, SourceCodeIcon, Task01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { ModalFrame } from "@/components/ideeza";
import { sizeText } from "@/lib/manufacturing/money";
import type { FileRef } from "@/lib/manufacturing/types";

const KIND: Record<FileRef["kind"], { label: string; icon: typeof CubeIcon }> = {
  board: { label: "Board files", icon: CircuitBoardIcon },
  bom: { label: "Parts list", icon: Task01Icon },
  placement: { label: "Component placement", icon: Csv01Icon },
  model: { label: "3D model", icon: CubeIcon },
  firmware: { label: "Firmware", icon: SourceCodeIcon },
};

/** "Show Files (6)" — the link's words, shared by every row that opens this dialog. */
export const showFilesLabel = (files: readonly FileRef[]): string => `Show Files (${files.length})`;

export function ShowFilesDialog({ open, onClose, name, files }: { open: boolean; onClose: () => void; name: string; files: readonly FileRef[] }) {
  const total = files.reduce((s, f) => s + f.size, 0);
  return (
    <ModalFrame open={open} onClose={onClose} sheet size="sm" title={`Files for ${name}`} description="What the manufacturer receives with your quote request.">
      {files.length === 0 ? (
        <p className="m-0 text-md leading-md text-text-secondary">No files yet: the build made nothing a manufacturer needs.</p>
      ) : (
        <div className="flex flex-col gap-[12px]">
          <ul role="list" className="m-0 flex list-none flex-col rounded-xl border border-solid border-border p-0">
            {files.map((f, i) => (
              <li key={`${f.name}-${i}`} className="flex items-center gap-[12px] border-x-0 border-b-0 border-t border-solid border-border px-[16px] py-[12px] first:border-t-0">
                <span aria-hidden className="inline-flex size-[36px] shrink-0 items-center justify-center rounded-lg bg-bg-subtle text-text-secondary">
                  <Icon icon={KIND[f.kind].icon} size={18} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-md font-medium leading-md text-text-primary [overflow-wrap:anywhere]">{f.name}</span>
                  <span className="text-sm leading-sm text-text-secondary">{KIND[f.kind].label}</span>
                </span>
                <span className="shrink-0 text-sm leading-sm tabular-nums text-text-secondary">{sizeText(f.size)}</span>
              </li>
            ))}
          </ul>
          <p className="m-0 text-sm leading-sm text-text-secondary">
            {files.length} {files.length === 1 ? "file" : "files"} · {sizeText(total)} in all
          </p>
        </div>
      )}
    </ModalFrame>
  );
}

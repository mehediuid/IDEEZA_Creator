"use client";

// The Firmware in the full-screen viewer (Screen 8), read only: the project the build wrote (lib/code/firmware-project.ts:
// src/main.cpp, a module per part, include/config.h, platformio.ini, README.md), its folders and files as rows the way
// a code editor's explorer lists them (lib/code/file-tree.ts), and a file opened on a screen of its own inside the
// viewer: the code as it is, line by line, scrolling sideways rather than wrapping a word in two. No code editor loads
// on the phone; changing the code is on a computer.

import * as React from "react";
import { ArrowLeft01Icon, ArrowRight01Icon, File01Icon, Folder01Icon, FolderOpenIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { IconButton } from "@/components/ideeza/icon-button";
import type { FileEntry } from "@/lib/code/files";
import { fileTreeOf, foldersOf, visibleRowsOf } from "@/lib/code/file-tree";
import { cn } from "@/lib/utils";
import { PRESSED } from "../../kit/press";
import { T } from "../../type";

/** Every folder open at first: a project of a dozen files reads best whole. */
const allFolders = (files: FileEntry[]) => new Set(files.flatMap((f) => foldersOf(f.name)));

export function FirmwareFiles({ files, onOpen }: { files: FileEntry[]; onOpen: (path: string) => void }) {
  const tree = React.useMemo(() => fileTreeOf(files.map((f) => f.name)), [files]);
  const [open, setOpen] = React.useState<Set<string>>(() => allFolders(files));
  const rows = visibleRowsOf(tree, open);
  const toggle = (path: string) =>
    setOpen((cur) => {
      const next = new Set(cur);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  return (
    <ul aria-label="Firmware files" className="flex flex-col py-2">
      {rows.map(({ node, depth }) => {
        const folder = node.kind === "folder";
        const isOpen = folder && open.has(node.path);
        return (
          <li key={node.path}>
            <button
              type="button"
              onClick={() => (folder ? toggle(node.path) : onOpen(node.path))}
              {...(folder ? { "aria-expanded": isOpen } : null)}
              className={cn(
                "flex min-h-[48px] w-full items-center gap-5 pr-8 text-left outline-none transition-colors duration-fast hover:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus",
                PRESSED,
              )}
              // Each level of folders steps in by the DS's spacing, from the page's gutter.
              style={{ paddingLeft: `calc(var(--spacing-8) + ${depth} * var(--spacing-8))` }}
            >
              <span className="inline-flex shrink-0 text-[color:var(--color-icon-secondary)]">
                <Icon icon={folder ? (isOpen ? FolderOpenIcon : Folder01Icon) : File01Icon} size={20} />
              </span>
              <span className={cn(T.body, "min-w-0 flex-1 truncate text-text-primary")}>{node.name}</span>
              {!folder && (
                <span className="inline-flex shrink-0 text-[color:var(--color-icon-secondary)]">
                  <Icon icon={ArrowRight01Icon} size={16} />
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** One file, read only: its path as folders › name, then the code with line numbers. */
export function CodeScreen({ file, onBack }: { file: FileEntry; onBack: () => void }) {
  const lines = React.useMemo(() => file.content.replace(/\n$/, "").split("\n"), [file.content]);
  const parts = file.name.split("/");
  const back = React.useRef<HTMLButtonElement>(null);
  // The screen opened from a row: the keyboard lands on its way back.
  React.useEffect(() => back.current?.focus(), []);
  return (
    <section aria-label={`${file.name}, read only`} className="flex size-full min-h-0 flex-col">
      <div className="flex h-[48px] shrink-0 items-center gap-2 border-b-[length:var(--border-width-1)] border-solid border-border-subtle pr-8">
        <IconButton ref={back} hierarchy="ghost" size="xl" aria-label="Back to the files" icon={<Icon icon={ArrowLeft01Icon} size={22} />} onClick={onBack} />
        <p className={cn(T.meta, "min-w-0 flex-1 truncate font-mono")}>
          {parts.slice(0, -1).map((p) => (
            <span key={p}>
              {p}
              <span aria-hidden className="text-text-tertiary">
                {" › "}
              </span>
            </span>
          ))}
          <span className="text-text-primary">{parts[parts.length - 1]}</span>
        </p>
      </div>
      <div className="min-h-0 flex-1 overflow-auto overscroll-contain">
        <pre className={cn(T.meta, "inline-block min-w-full py-6 pr-8 font-mono text-text-primary")}>
          <code>
            {lines.map((line, i) => (
              <span key={i} className="flex whitespace-pre">
                <span aria-hidden className="sticky left-0 w-[48px] shrink-0 select-none bg-bg-page pr-5 text-right tabular-nums text-text-tertiary">
                  {i + 1}
                </span>
                <span>{line === "" ? " " : line}</span>
              </span>
            ))}
          </code>
        </pre>
      </div>
    </section>
  );
}

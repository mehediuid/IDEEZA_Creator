"use client";

// The Firmware in the AI workspace (owner 2026-12-06: "show the code as the code view shows it, and fix the
// colours"): the same editor the project's Code uses (Monaco), read only, in the app's own theme — the page's
// colour behind the code, VS Code's light or dark colours for the words. Laid out as a code editor lays a project out
// (owner 2026-12-08: "keep the firmware as it really should be — the files as they are arranged, what firmware was
// made, how many files, as the real editor shows them, view only; not just one file"): the explorer at the left with
// the product's name and its folders and files (a folder opens and closes), the open file's path over the code with
// Edit manually at its end, and a status line under it all saying what the firmware is — its board, its framework,
// PlatformIO — and how many files it has. On a narrow canvas the explorer folds into a menu of the files. Once the
// maker edited the code by hand, it shows the files as the editor keeps them.

import * as React from "react";
import dynamic from "next/dynamic";
import { ArrowDown01Icon, ArrowRight01Icon, File01Icon, Folder01Icon, FolderOpenIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Menu, Spinner, buttonVariants } from "@/components/ideeza";
import { useTheme } from "@/components/theme-provider";
import type { ArtifactSource } from "@/lib/create/build-artifacts";
import { firmwareFor } from "@/lib/create/build-artifacts";
import { firmwareFilesOf, langForFile, type FileEntry } from "@/lib/code/files";
import { baseNameOf, fileTreeOf, foldersOf, visibleRowsOf, type TreeNode } from "@/lib/code/file-tree";
import { projectFactsOf } from "@/lib/code/firmware-project";
import { codeRelayoutDue, ensureSeeded, readSeed } from "@/lib/manual/build-load-io";
import { cn } from "@/lib/utils";
import { EditManually, EditedByHand, useHandEdit } from "./hand-edit";

const Monaco = dynamic(() => import("@monaco-editor/react").then((m) => m.default), {
  ssr: false,
  loading: () => (
    <p role="status" className="flex flex-1 items-center justify-center gap-4 text-sm text-text-secondary">
      <Spinner size={20} /> Opening the code
    </p>
  ),
});

type MonacoApi = { editor: { defineTheme: (name: string, theme: unknown) => void; setTheme: (name: string) => void } };

/** A DS colour as Monaco wants it (#rrggbb, or #rrggbbaa for a see-through one): the browser resolves the token, a
 *  canvas writes it out. Null when the token isn't there: Monaco then keeps its own colour for it. */
function hexOf(token: string): string | null {
  try {
    const value = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
    const ctx = value ? document.createElement("canvas").getContext("2d") : null;
    if (!ctx) return null;
    ctx.fillStyle = value;
    const out = String(ctx.fillStyle);
    if (/^#[0-9a-f]{6}$/i.test(out)) return out;
    const m = /^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/.exec(out);
    if (!m) return null;
    const two = (n: number) => Math.round(n).toString(16).padStart(2, "0");
    return `#${two(+m[1])}${two(+m[2])}${two(+m[3])}${two(+m[4] * 255)}`;
  } catch {
    return null;
  }
}

/** A DS size in px for Monaco's numbers (the Body text the app uses on screen: 14 on 20 at a desktop). */
function pxOf(token: string): number | undefined {
  try {
    const n = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(token));
    return Number.isFinite(n) && n > 0 ? n : undefined;
  } catch {
    return undefined;
  }
}

/** The app's two themes for Monaco: VS Code's word colours on the DS page, its lines and selection from the DS. */
function defineThemes(monaco: MonacoApi) {
  const page = hexOf("--color-bg-page");
  const subtle = hexOf("--color-bg-subtle");
  const colors: Record<string, string | null> = {
    "editor.background": page,
    "editorGutter.background": page,
    "editor.foreground": hexOf("--color-text-primary"),
    "editorLineNumber.foreground": hexOf("--color-text-tertiary"),
    "editorLineNumber.activeForeground": hexOf("--color-text-secondary"),
    "editor.lineHighlightBackground": subtle,
    "editor.lineHighlightBorder": subtle,
    "editor.selectionBackground": hexOf("--color-bg-brand-subtle"),
    "scrollbarSlider.background": hexOf("--color-border-strong"),
  };
  const set = Object.fromEntries(Object.entries(colors).filter((e): e is [string, string] => !!e[1]));
  // The tokens are read for the theme on screen; the other one is defined again when the app switches.
  for (const dark of [true, false]) {
    monaco.editor.defineTheme(dark ? "ideeza-dark" : "ideeza-light", { base: dark ? "vs-dark" : "vs", inherit: true, rules: [], colors: set });
  }
}

export function FirmwareView({ productId, source }: { productId: string; source: ArtifactSource }) {
  const api = useHandEdit();
  const { resolvedTheme } = useTheme();
  const edited = api?.viewOf(productId, "code") ?? null;
  const host = api?.hostOf(productId) ?? null;
  // Firmware the build wrote as one sketch before it was a project, untouched since: written again as the project
  // (build-load-io.ts codeRelayoutDue), then read again.
  const [rewritten, setRewritten] = React.useState(0);
  React.useEffect(() => {
    if (!host) return;
    try {
      const storage = window.localStorage;
      const record = readSeed(host.scope, storage);
      if (!record || !codeRelayoutDue(host.scope, host.built, record, storage)) return;
      ensureSeeded(host.scope, host.built, Date.now(), storage, host.headRowId);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the files are in the browser's store, written once
      setRewritten((n) => n + 1);
    } catch {
      /* a blocked store keeps the files it has */
    }
  }, [host]);
  // The code as the editor keeps it, once it has it (opened or edited by hand); else what the build made.
  const fromEditor = api?.codeOf(productId) ?? null;
  const fromEditorKey = fromEditor ? JSON.stringify(fromEditor.map((f) => [f.name, f.content.length])) + rewritten : "";
  const files = React.useMemo<FileEntry[]>(() => {
    if (fromEditor?.length) return fromEditor;
    const made = firmwareFilesOf(source);
    if (made) return made;
    const fw = firmwareFor(source);
    return [{ name: fw.filename, language: langForFile(fw.filename), content: fw.lines.join("\n") + "\n" }];
    // fromEditor is read from the store on every render: its names and sizes say when it changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromEditorKey, source]);
  const [openPath, setOpenPath] = React.useState<string | null>(null);
  const file = files.find((f) => f.name === openPath) ?? files[0];
  const facts = React.useMemo(() => projectFactsOf(files), [files]);
  // The files in the explorer's order (folders first, by name), for the menu a narrow canvas shows instead.
  const ordered = React.useMemo(() => {
    const tree = fileTreeOf(files.map((f) => f.name));
    const all = new Set(files.flatMap((f) => foldersOf(f.name)));
    return visibleRowsOf(tree, all).flatMap(({ node }) => (node.kind === "file" ? [node.path] : []));
  }, [files]);
  const monacoRef = React.useRef<MonacoApi | null>(null);
  // The DS Body size, read once the page is in the browser (Monaco mounts only there).
  const [text] = React.useState(() =>
    typeof window === "undefined" ? {} : { fontSize: pxOf("--font-size-md"), lineHeight: pxOf("--line-height-md") },
  );
  const theme = resolvedTheme === "dark" ? "ideeza-dark" : "ideeza-light";

  // The app's theme switched: the page colour changed, so the theme is drawn again from the tokens on screen.
  React.useEffect(() => {
    const monaco = monacoRef.current;
    if (!monaco) return;
    const id = window.requestAnimationFrame(() => {
      defineThemes(monaco);
      monaco.editor.setTheme(theme);
    });
    return () => window.cancelAnimationFrame(id);
  }, [theme]);

  const status = [facts.board, facts.framework, files.some((f) => f.name === "platformio.ini") ? "PlatformIO" : null].filter(Boolean);
  const path = file?.name ?? "";

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-bg-page [container-type:inline-size]">
      <div className="flex min-h-0 flex-1">
        {/* The explorer: the product's name, then its folders and files. */}
        <Explorer
          title={source.title}
          files={files}
          openPath={path}
          onOpen={setOpenPath}
          className="[@container(max-width:639px)]:hidden"
        />
        <div className="flex min-w-0 flex-1 flex-col">
          {/* The open file's path, with Edit manually at the end. */}
          <div className="flex min-h-[40px] shrink-0 items-center gap-4 border-b border-solid border-border pl-6 pr-4">
            <p className="min-w-0 flex-1 truncate font-mono text-sm text-text-secondary [@container(max-width:639px)]:hidden" title={path}>
              {foldersOf(path).map((f) => (
                <React.Fragment key={f}>
                  {baseNameOf(f)}
                  <span aria-hidden className="px-2 text-text-tertiary">
                    ›
                  </span>
                </React.Fragment>
              ))}
              <span className="text-text-primary">{baseNameOf(path)}</span>
            </p>
            {/* Narrow: the files as a menu, by their paths. */}
            <div className="min-w-0 flex-1 [@container(min-width:640px)]:hidden">
              <Menu
                label="Firmware files"
                items={ordered.map((name) => ({ id: name, label: name, selected: name === path, onSelect: () => setOpenPath(name) }))}
                trigger={(t) => (
                  <button
                    type="button"
                    {...t}
                    aria-label={`Firmware files: ${path} open`}
                    className={cn(buttonVariants({ hierarchy: "secondary", size: "sm" }), "max-w-full bg-bg-surface font-mono")}
                  >
                    <span className="truncate">{path}</span>
                    <Icon icon={ArrowDown01Icon} size={14} />
                  </button>
                )}
              />
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <EditedByHand view={edited} />
              <EditManually piece="code" />
            </div>
          </div>
          <div className="relative min-h-[320px] flex-1">
            <Monaco
              key={file?.name}
              height="100%"
              language={file?.language ?? "cpp"}
              value={file?.content ?? ""}
              theme={theme}
              loading={
                <span role="status" className="flex items-center gap-4 text-sm text-text-secondary">
                  <Spinner size={20} /> Opening the code
                </span>
              }
              beforeMount={(monaco: unknown) => {
                monacoRef.current = monaco as MonacoApi;
                defineThemes(monaco as MonacoApi);
              }}
              options={{
                readOnly: true,
                domReadOnly: true,
                minimap: { enabled: false },
                ...text,
                scrollBeyondLastLine: false,
                wordWrap: "on",
                automaticLayout: true,
                padding: { top: 16, bottom: 16 },
                renderLineHighlight: "none",
                contextmenu: false,
                overviewRulerLanes: 0,
                scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8 },
                ariaLabel: file ? `${file.name}, read only` : "Firmware, read only",
              }}
            />
          </div>
        </div>
      </div>
      {/* What the firmware is, and how many files it has. */}
      <div className="flex h-[28px] shrink-0 items-center gap-4 border-t border-solid border-border px-6 text-xs leading-xs text-text-tertiary">
        <p className="min-w-0 flex-1 truncate">{status.join(" · ")}</p>
        <p className="shrink-0">
          {facts.files} {facts.files === 1 ? "file" : "files"} · Read only
        </p>
      </div>
    </div>
  );
}

/** The project's files as a code editor's explorer shows them: folders first, each opening and closing, files in name
 *  order; the open file lit. A tree from the keyboard: ↑ ↓ move, → opens a folder, ← closes it, Enter opens a file. */
function Explorer({
  title,
  files,
  openPath,
  onOpen,
  className,
}: {
  title: string;
  files: FileEntry[];
  openPath: string;
  onOpen: (path: string) => void;
  className?: string;
}) {
  const tree = React.useMemo(() => fileTreeOf(files.map((f) => f.name)), [files]);
  // Every folder open to start with, as a small project is read whole.
  const [shut, setShut] = React.useState<ReadonlySet<string>>(() => new Set());
  const open = React.useMemo(() => {
    const all = new Set<string>();
    const walk = (list: TreeNode[]) => list.forEach((n) => n.kind === "folder" && (all.add(n.path), walk(n.children)));
    walk(tree);
    for (const p of shut) all.delete(p);
    return all;
  }, [tree, shut]);
  const rows = visibleRowsOf(tree, open);
  const refs = React.useRef<Array<HTMLButtonElement | null>>([]);
  const toggle = (path: string, to?: boolean) =>
    setShut((s) => {
      const next = new Set(s);
      const isOpen = !s.has(path);
      if (to ?? !isOpen) next.delete(path);
      else next.add(path);
      return next;
    });
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const node = rows[i].node;
    const go = (j: number) => refs.current[Math.max(0, Math.min(rows.length - 1, j))]?.focus();
    if (e.key === "ArrowDown") go(i + 1);
    else if (e.key === "ArrowUp") go(i - 1);
    else if (e.key === "ArrowRight" && node.kind === "folder") toggle(node.path, true);
    else if (e.key === "ArrowLeft" && node.kind === "folder") toggle(node.path, false);
    else return;
    e.preventDefault();
  };
  const focusAt = Math.max(0, rows.findIndex((r) => r.node.path === openPath));
  return (
    <nav aria-label="Firmware files" className={cn("flex w-[240px] shrink-0 flex-col border-r border-solid border-border", className)}>
      <p className="flex h-[40px] shrink-0 items-center truncate border-b border-solid border-border px-6 text-xs font-semibold uppercase leading-xs tracking-caps text-text-secondary">
        {title}
      </p>
      <ul role="tree" aria-label={`Files of ${title}`} className="ds-scroll min-h-0 flex-1 overflow-y-auto py-2">
        {rows.map(({ node, depth }, i) => {
          const folder = node.kind === "folder";
          const isOpen = folder && open.has(node.path);
          const lit = !folder && node.path === openPath;
          return (
            <li key={node.path} role="none">
              <button
                ref={(el) => {
                  refs.current[i] = el;
                }}
                type="button"
                role="treeitem"
                aria-level={depth + 1}
                aria-expanded={folder ? isOpen : undefined}
                aria-selected={folder ? undefined : lit}
                tabIndex={i === focusAt ? 0 : -1}
                title={node.path}
                onClick={() => (folder ? toggle(node.path) : onOpen(node.path))}
                onKeyDown={(e) => onKey(e, i)}
                style={{ paddingLeft: `calc(var(--spacing-4) + ${depth} * var(--spacing-7))` }}
                className={cn(
                  "flex h-[28px] w-full min-w-0 items-center gap-2 pr-4 text-left text-sm outline-none transition-colors duration-fast focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus",
                  lit ? "bg-bg-subtle text-text-primary" : "text-text-secondary hover:bg-bg-subtle hover:text-text-primary",
                )}
              >
                {folder ? (
                  <>
                    <Icon icon={isOpen ? ArrowDown01Icon : ArrowRight01Icon} size={14} className="shrink-0 text-text-tertiary" />
                    <Icon icon={isOpen ? FolderOpenIcon : Folder01Icon} size={16} className="shrink-0 text-[var(--color-icon-secondary)]" />
                  </>
                ) : (
                  <>
                    {/* The chevron's room, so a file's icon sits under its folder's. */}
                    <Icon icon={ArrowRight01Icon} size={14} className="invisible shrink-0" />
                    <Icon icon={File01Icon} size={16} className="shrink-0 text-[var(--color-icon-secondary)]" />
                  </>
                )}
                <span className={cn("truncate", !folder && "font-mono")}>{node.name}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

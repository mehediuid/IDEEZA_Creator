"use client";

// IDEEZA Code — Code Development mode (Figma 41579:737403 / 737606).
// Real Monaco editor + multi-file state + per-file language detection +
// working File/Edit/View menus + an interactive terminal stub. Files survive
// reloads via localStorage, per product (`ideeza:code:files:<projectId>:<productId>`,
// P2-EDITOR-3). The pre-P2 global `ideeza:code:files` is never read here —
// it's the maker's to bring into a product (P2-EDITOR-5). The IDE chrome (Diamond icon, menus, README title,
// Choose Language) wraps around the editor.

import * as React from "react";
import dynamic from "next/dynamic";
import { AiChatPanel, AI_BOT_ICON, hasAiHandoff } from "./ai-chat";
import { C } from "@/lib/pcb/colors";
import { DEFAULT_FILES, langForFile, type FileEntry } from "@/lib/code/files";
import { baseNameOf, fileTreeOf, visibleRowsOf } from "@/lib/code/file-tree";
import { useEditorScope } from "@/components/manual/use-step-nav";
import { useEditorPlace } from "@/components/manual/editor-place";
import { editorDocKey } from "@/lib/manual/editor-scope";
import { readSettings } from "@/lib/settings/prefs";
import { useSettings } from "@/lib/settings/use-settings";
import { saveNow, writeReported } from "@/lib/manual/save-status";
import { downloadBlob } from "@/lib/pcb/exporters";

// Monaco needs the browser — dynamic-import with ssr disabled.
const MonacoEditor = dynamic(() => import("@monaco-editor/react").then((m) => m.default), {
  ssr: false,
  loading: () => (
    <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", color: C.body }}>
      Loading editor…
    </div>
  ),
});

// FileEntry, DEFAULT_FILES and langForFile live in lib/code/files.ts, with
// the build's firmware as a file (BUILDLOAD P2-BUILDLOAD-4).

// A row with a `note` has nothing behind it yet: it is greyed and the note says why.
const RUN_NOTE = "Running code isn't built yet.";
const MENU_DEFS: Record<string, { label: string; shortcut?: string; action: string; note?: string }[]> = {
  File: [
    { label: "New File", shortcut: "⌘N", action: "newFile" },
    { label: "Open…", shortcut: "⌘O", action: "open" },
    { label: "Save", shortcut: "⌘S", action: "save" },
    { label: "Save All", shortcut: "⌥⌘S", action: "saveAll" },
    { label: "Close Tab", shortcut: "⌘W", action: "closeTab" },
    { label: "Export…", action: "export" },
  ],
  Edit: [
    { label: "Undo", shortcut: "⌘Z", action: "undo" },
    { label: "Redo", shortcut: "⇧⌘Z", action: "redo" },
    { label: "Cut", shortcut: "⌘X", action: "cut" },
    { label: "Copy", shortcut: "⌘C", action: "copy" },
    { label: "Paste", shortcut: "⌘V", action: "paste" },
    { label: "Find", shortcut: "⌘F", action: "find" },
    { label: "Replace", shortcut: "⌥⌘F", action: "replace" },
    { label: "Select All", shortcut: "⌘A", action: "selectAll" },
  ],
  Selection: [
    { label: "Select All", shortcut: "⌘A", action: "selectAll" },
    { label: "Expand Selection", shortcut: "⌃⇧⌘→", action: "expandSelection" },
    { label: "Shrink Selection", shortcut: "⌃⇧⌘←", action: "shrinkSelection" },
    { label: "Copy Line Up", shortcut: "⌥⇧↑", action: "copyLineUp" },
    { label: "Move Line Down", shortcut: "⌥↓", action: "moveLineDown" },
    { label: "Add Cursor Above", shortcut: "⌥⌘↑", action: "cursorAbove" },
  ],
  View: [
    { label: "Toggle Terminal", shortcut: "⌃`", action: "toggleTerminal" },
    { label: "Toggle Sidebar", shortcut: "⌘B", action: "toggleSidebar" },
    { label: "Zoom In", shortcut: "⌘+", action: "zoomIn" },
    { label: "Zoom Out", shortcut: "⌘-", action: "zoomOut" },
    { label: "Reset Zoom", shortcut: "⌘0", action: "resetZoom" },
  ],
  Go: [
    { label: "Go to File…", shortcut: "⌘P", action: "goToFile", note: "Go to File isn't built yet." },
    { label: "Go to Symbol", shortcut: "⇧⌘O", action: "goToSymbol" },
    { label: "Go to Line", shortcut: "⌃G", action: "goToLine" },
    { label: "Next Tab", shortcut: "⌃⇥", action: "nextTab" },
    { label: "Previous Tab", shortcut: "⌃⇧⇥", action: "prevTab" },
  ],
  Run: [
    { label: "Run File", shortcut: "F5", action: "runFile", note: RUN_NOTE },
    { label: "Run Selection", action: "runSelection", note: RUN_NOTE },
    { label: "Stop", shortcut: "⇧F5", action: "stop", note: RUN_NOTE },
    { label: "Debug", action: "debug", note: "Debugging isn't built yet." },
  ],
  Terminal: [
    { label: "New Terminal", shortcut: "⌃⇧`", action: "newTerminal" },
    { label: "Clear", action: "clearTerminal" },
    { label: "Kill Terminal", action: "killTerminal" },
  ],
  Help: [
    { label: "Welcome", action: "welcome", note: "Welcome page isn't built yet." },
    { label: "Documentation", action: "docs", note: "Documentation isn't built yet." },
    { label: "Keyboard Shortcuts", shortcut: "⌘K ⌘S", action: "shortcuts", note: "Keyboard shortcuts list isn't built yet." },
    { label: "About IDEEZA Code", action: "about", note: "About page isn't built yet." },
  ],
};

const LANGS = [
  { id: "html", label: "HTML" },
  { id: "java", label: "Java" },
  { id: "javascript", label: "JavaScript" },
  { id: "python", label: "Python" },
  { id: "raspberry", label: "Raspberry Pi" },
];

function MenuButton({
  label,
  open,
  onToggle,
  onAction,
}: {
  label: string;
  open: boolean;
  onToggle: () => void;
  onAction: (a: string) => void;
}) {
  const items = MENU_DEFS[label];
  return (
    <div style={{ position: "relative" }}>
      <button
        onClick={onToggle}
        className="ix-menu"
        style={{
          padding: "var(--spacing-1) var(--spacing-3)",
          background: open ? "var(--color-bg-brand-subtle)" : "transparent",
          color: open ? C.primary : C.body,
          border: "none",
          borderRadius: "var(--radius-sm)",
          fontSize: "var(--font-size-sm)",
          cursor: "pointer",
          fontWeight: 500,
        }}
      >
        {label}
      </button>
      {open && (
        <div
          style={{
            position: "absolute",
            top: "100%",
            left: 0,
            marginTop: "var(--spacing-2)",
            minWidth: 240,
            background: "var(--color-bg-surface)",
            border: "var(--border-width-1) solid var(--color-border-default)",
            borderRadius: "var(--radius-md)",
            boxShadow: "var(--elevation-3)",
            zIndex: "var(--z-dropdown)",
            padding: "var(--spacing-2) 0",
          }}
        >
          {items.map((it) => (
            <div
              key={it.label}
              aria-disabled={it.note ? true : undefined}
              title={it.note}
              onClick={it.note ? undefined : () => onAction(it.action)}
              className={it.note ? undefined : "ix-menu"}
              style={{
                display: "flex",
                justifyContent: "space-between",
                padding: "var(--spacing-2) var(--spacing-4)",
                fontSize: "var(--font-size-sm)",
                cursor: it.note ? "default" : "pointer",
                color: it.note ? "var(--color-text-tertiary)" : C.text,
                opacity: it.note ? "var(--opacity-disabled)" : 1,
              }}
            >
              <span>{it.label}</span>
              {it.shortcut && <span style={{ color: "var(--color-text-tertiary)", fontSize: "var(--font-size-xs)" }}>{it.shortcut}</span>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ChooseLanguage({ onPick, value, langOpen, onToggle }: { onPick: (id: string) => void; value: string; langOpen: boolean; onToggle: () => void }) {
  return (
    <div style={{ position: "relative" }}>
      <button
        onClick={onToggle}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "var(--spacing-3)",
          padding: "var(--spacing-2) var(--spacing-5)",
          background: "var(--color-bg-surface)",
          border: "var(--border-width-1) solid var(--color-border-default)",
          borderRadius: "var(--radius-md)",
          fontSize: "var(--font-size-sm)",
          color: C.text,
          cursor: "pointer",
        }}
      >
        {LANGS.find((l) => l.id === value)?.label || "Choose Language"}
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      {langOpen && (
        <div
          style={{
            position: "absolute",
            top: "100%",
            right: 0,
            marginTop: "var(--spacing-2)",
            minWidth: 180,
            background: "var(--color-bg-surface)",
            border: "var(--border-width-1) solid var(--color-border-default)",
            borderRadius: "var(--radius-md)",
            boxShadow: "var(--elevation-3)",
            zIndex: "var(--z-dropdown)",
            padding: "var(--spacing-2) 0",
          }}
        >
          {LANGS.map((l) => {
            const sel = l.id === value;
            return (
              <div
                key={l.id}
                onClick={() => onPick(l.id)}
                style={{
                  padding: "var(--spacing-2) var(--spacing-5)",
                  fontSize: "var(--font-size-sm)",
                  color: sel ? C.primary : C.text,
                  background: sel ? "var(--color-bg-brand-subtle)" : "transparent",
                  cursor: "pointer",
                }}
              >
                {l.label}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function loadFiles(key: string | null): FileEntry[] {
  if (typeof window === "undefined" || !key) return DEFAULT_FILES;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as FileEntry[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}
  return DEFAULT_FILES;
}

/** Writes the files and tells the top bar's save status whether the browser kept them. */
function persistFiles(key: string | null, files: FileEntry[]) {
  if (typeof window === "undefined" || !key) return;
  writeReported("code.files", key, JSON.stringify(files));
}

type TerminalLine = { kind: "out" | "in"; text: string };

export function DevEditor({ topOffset = 152, leftOffset = 74 }: { topOffset?: number; leftOffset?: number }) {
  // The app is keyed by product, so the key is fixed for this mount.
  const editor = useEditorScope();
  // Inside IDEEZA AI's canvas the files are the product's: the explorer names it, and the window's centred title
  // (which the narrower canvas pushes onto the menus) gives way to the workspace's bar ("Editing the Firmware…").
  const place = useEditorPlace();
  const projectName = place?.scope.productName ?? "Discord Bot";
  const storageKey = editor ? editorDocKey("code.files", editor.scope) : null;
  const [files, setFiles] = React.useState<FileEntry[]>(() => loadFiles(storageKey));
  const [activeName, setActiveName] = React.useState<string>(() => loadFiles(storageKey)[0]?.name || "bot.py");
  const [openTabs, setOpenTabs] = React.useState<string[]>(() => {
    const f = loadFiles(storageKey);
    return f.slice(0, 2).map((x) => x.name);
  });
  const [openMenu, setOpenMenu] = React.useState<string | null>(null);
  const [langOpen, setLangOpen] = React.useState(false);
  const [showTerminal, setShowTerminal] = React.useState(true);
  const [showSidebar, setShowSidebar] = React.useState(true);
  const [showAi, setShowAi] = React.useState(false);
  // Settings › AI & your data › AI help in the editors: off hides the AI tab and panel.
  const assist = useSettings().ai.editorAssist;

  // A cross-tab AI handoff for the Code module opens the AI side panel;
  // the chat consumes and auto-sends the carried message.
  React.useEffect(() => {
    if (!hasAiHandoff("code") || !readSettings().ai.editorAssist) return;
    const t = setTimeout(() => setShowAi(true), 0);
    return () => clearTimeout(t);
  }, []);
  const [terminal, setTerminal] = React.useState<TerminalLine[]>([
    { kind: "out", text: "Microsoft Windows [Version 10.0.19044.2728]" },
    { kind: "out", text: "(c) Microsoft Corporation. All rights reserved." },
    { kind: "out", text: "" },
  ]);
  const [termInput, setTermInput] = React.useState("");
  const editorRef = React.useRef<unknown>(null);

  const activeFile = files.find((f) => f.name === activeName);

  React.useEffect(() => { persistFiles(storageKey, files); }, [storageKey, files]);

  const openFile = (name: string) => {
    setActiveName(name);
    setOpenTabs((tabs) => (tabs.includes(name) ? tabs : [...tabs, name]));
  };

  const closeTab = (name: string) => {
    setOpenTabs((tabs) => {
      const next = tabs.filter((t) => t !== name);
      if (activeName === name && next.length > 0) setActiveName(next[next.length - 1]);
      return next;
    });
  };

  const updateContent = (val: string | undefined) => {
    if (val === undefined || !activeFile) return;
    setFiles((fs) => fs.map((f) => (f.name === activeFile.name ? { ...f, content: val } : f)));
  };

  // The explorer's folders: every one open to start with; a folder the maker shut stays shut.
  const fileTree = React.useMemo(() => fileTreeOf(files.map((f) => f.name)), [files]);
  const [shutFolders, setShutFolders] = React.useState<ReadonlySet<string>>(() => new Set());
  const openFolders = React.useMemo(() => {
    const all = new Set<string>();
    for (const f of files) {
      const parts = f.name.split("/").slice(0, -1);
      parts.forEach((_, i) => all.add(parts.slice(0, i + 1).join("/")));
    }
    for (const p of shutFolders) all.delete(p);
    return all;
  }, [files, shutFolders]);
  const toggleFolder = (path: string) =>
    setShutFolders((s) => {
      const next = new Set(s);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });

  const newFile = () => {
    const base = window.prompt("New file name (e.g. main.py)") || "";
    const name = base.trim();
    if (!name || files.some((f) => f.name === name)) return;
    const entry: FileEntry = { name, language: langForFile(name), content: "" };
    setFiles((fs) => [...fs, entry]);
    openFile(name);
  };

  // File ▸ Open… reads a text file from the computer into a new file here.
  const openFromDisk = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.onchange = () => {
      const f = input.files?.[0];
      if (!f) return;
      void f.text().then((content) => {
        if (files.some((x) => x.name === f.name)) {
          setTerminal((t) => [...t, { kind: "out", text: `${f.name} is already a file in this product.` }, { kind: "out", text: "" }]);
          return;
        }
        setFiles((fs) => [...fs, { name: f.name, language: langForFile(f.name), content }]);
        openFile(f.name);
      });
    };
    input.click();
  };

  const runMenu = (action: string) => {
    setOpenMenu(null);
    type EditorWithActions = { focus(): void; trigger(s: string, id: string, p?: unknown): void };
    const ed = editorRef.current as EditorWithActions | null;
    // `trigger` runs an editor action or a command (undo, redo, the clipboard and
    // select-all are commands, which `getAction` never finds), on the focused editor.
    const trigger = (id: string) => {
      if (!ed) return;
      ed.focus();
      ed.trigger("menu", id, null);
    };
    switch (action) {
      case "newFile": newFile(); return;
      case "open": openFromDisk(); return;
      case "save":
      case "saveAll": {
        // The file saves as it is typed; Save writes the whole product now, as Ctrl+S does.
        const ok = saveNow();
        const what = action === "save" ? activeName : `${files.length} files`;
        setTerminal((t) => [...t, { kind: "out", text: ok ? `Saved ${what}.` : `Couldn't save ${what}: this browser's storage is full or blocked.` }, { kind: "out", text: "" }]);
        return;
      }
      case "closeTab": if (activeFile) closeTab(activeFile.name); return;
      case "export": if (activeFile) downloadBlob(activeFile.name, activeFile.content, "text/plain;charset=utf-8"); return;
      case "undo": trigger("undo"); return;
      case "redo": trigger("redo"); return;
      case "cut": trigger("editor.action.clipboardCutAction"); return;
      case "copy": trigger("editor.action.clipboardCopyAction"); return;
      case "paste": trigger("editor.action.clipboardPasteAction"); return;
      case "find": trigger("actions.find"); return;
      case "replace": trigger("editor.action.startFindReplaceAction"); return;
      case "selectAll": trigger("editor.action.selectAll"); return;
      case "expandSelection": trigger("editor.action.smartSelect.expand"); return;
      case "shrinkSelection": trigger("editor.action.smartSelect.shrink"); return;
      case "copyLineUp": trigger("editor.action.copyLinesUpAction"); return;
      case "moveLineDown": trigger("editor.action.moveLinesDownAction"); return;
      case "cursorAbove": trigger("editor.action.insertCursorAbove"); return;
      case "toggleTerminal": setShowTerminal((v) => !v); return;
      case "toggleSidebar": setShowSidebar((v) => !v); return;
      case "zoomIn": trigger("editor.action.fontZoomIn"); return;
      case "zoomOut": trigger("editor.action.fontZoomOut"); return;
      case "resetZoom": trigger("editor.action.fontZoomReset"); return;
      case "goToSymbol": trigger("editor.action.quickOutline"); return;
      case "goToLine": trigger("editor.action.gotoLine"); return;
      case "nextTab": { const i = openTabs.indexOf(activeName); if (i >= 0 && i < openTabs.length - 1) setActiveName(openTabs[i + 1]); return; }
      case "prevTab": { const i = openTabs.indexOf(activeName); if (i > 0) setActiveName(openTabs[i - 1]); return; }
      case "newTerminal": setShowTerminal(true); setTerminal((t) => [...t, { kind: "out", text: "[new terminal session]" }, { kind: "out", text: "" }]); return;
      case "clearTerminal": setTerminal([]); return;
      case "killTerminal": setShowTerminal(false); return;
      default: return;
    }
  };

  const submitTerm = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = termInput.trim();
    setTermInput("");
    setTerminal((t) => [...t, { kind: "in", text: `C:\\Users\\dev> ${cmd}` }]);
    if (!cmd) { setTerminal((t) => [...t, { kind: "out", text: "" }]); return; }
    if (cmd === "clear" || cmd === "cls") { setTerminal([]); return; }
    if (cmd === "ls" || cmd === "dir") { setTerminal((t) => [...t, ...files.map((f) => ({ kind: "out" as const, text: f.name })), { kind: "out", text: "" }]); return; }
    if (cmd.startsWith("cat ") || cmd.startsWith("type ")) {
      const name = cmd.split(/\s+/)[1];
      const f = files.find((x) => x.name === name);
      setTerminal((t) => [...t, { kind: "out", text: f ? f.content : `${name}: No such file` }, { kind: "out", text: "" }]);
      return;
    }
    if (cmd === "help") {
      setTerminal((t) => [...t, { kind: "out", text: "Built-ins: ls, dir, cat <file>, clear, help" }, { kind: "out", text: "" }]);
      return;
    }
    if (cmd === "run" || cmd.startsWith("run ")) {
      setTerminal((t) => [...t, { kind: "out", text: RUN_NOTE }, { kind: "out", text: "" }]);
      return;
    }
    setTerminal((t) => [...t, { kind: "out", text: `'${cmd.split(" ")[0]}' is not recognized as a command.` }, { kind: "out", text: "" }]);
  };

  return (
    <div
      onClick={() => { setOpenMenu(null); setLangOpen(false); }}
      style={{
        position: "absolute",
        top: topOffset,
        bottom: 36,
        left: leftOffset,
        right: 0,
        background: "var(--color-bg-page)",
        padding: "var(--spacing-4) var(--spacing-5)",
      }}
    >
      <div
        style={{
          height: "100%",
          background: "var(--color-bg-surface)",
          border: "var(--border-width-1) solid var(--color-border-subtle)",
          borderRadius: "var(--radius-lg)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          boxShadow: "var(--elevation-1)",
        }}
      >
        {/* IDE top bar */}
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "var(--spacing-3)",
            padding: "var(--spacing-3) var(--spacing-5)",
            borderBottom: "var(--border-width-1) solid var(--color-border-subtle)",
            background: "var(--color-bg-surface)",
            position: "relative",
          }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill={C.primary}>
            <path d="M6 2h12l4 6-10 14L2 8z" style={{ opacity: "var(--opacity-overlay)" }} />
          </svg>
          {Object.keys(MENU_DEFS).map((m) => (
            <MenuButton
              key={m}
              label={m}
              open={openMenu === m}
              onToggle={() => setOpenMenu(openMenu === m ? null : m)}
              onAction={runMenu}
            />
          ))}
          {!place && <div
            style={{
              position: "absolute",
              left: "50%",
              transform: "translateX(-50%)",
              fontSize: "var(--font-size-sm)",
              color: C.text,
              fontWeight: 500,
              whiteSpace: "nowrap",
            }}
          >
            {activeFile?.name || "—"} — IDEEZA Code
          </div>}
          <div style={{ marginLeft: "auto" }}>
            <ChooseLanguage
              value={activeFile?.language || "plaintext"}
              langOpen={langOpen}
              onToggle={() => setLangOpen((v) => !v)}
              onPick={(lang) => {
                if (activeFile) setFiles((fs) => fs.map((f) => f.name === activeFile.name ? { ...f, language: lang === "raspberry" ? "python" : lang } : f));
                setLangOpen(false);
              }}
            />
          </div>
        </div>

        {/* IDE body */}
        <div style={{ flex: 1, display: "flex", minHeight: 0 }}>
          {/* activity bar */}
          <div
            style={{
              width: 40,
              borderRight: "var(--border-width-1) solid var(--color-border-subtle)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              paddingTop: "var(--spacing-3)",
              gap: "var(--spacing-4)",
              background: "var(--color-bg-page)",
            }}
          >
            <button
              onClick={() => setShowSidebar((v) => !v)}
              title={showSidebar ? "Hide sidebar" : "Show sidebar"}
              style={{ background: "transparent", border: "none", padding: "var(--spacing-2)", cursor: "pointer", color: showSidebar ? C.primary : "var(--color-text-tertiary)" }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              </svg>
            </button>
            <button
              onClick={() => runMenu("find")}
              title="Find in files"
              style={{ background: "transparent", border: "none", padding: "var(--spacing-2)", cursor: "pointer", color: "var(--color-text-tertiary)" }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-3.5-3.5" />
              </svg>
            </button>
            <button
              disabled
              title={RUN_NOTE}
              aria-label={`Run File: ${RUN_NOTE}`}
              style={{ background: "transparent", border: "none", padding: "var(--spacing-2)", cursor: "not-allowed", color: "var(--color-icon-success)", opacity: "var(--opacity-disabled)" }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><polygon points="5,3 21,12 5,21" /></svg>
            </button>
            {assist && (
              <button
                onClick={() => setShowAi((v) => !v)}
                title="AI assistant"
                aria-label="AI assistant"
                style={{ background: "transparent", border: "none", padding: "var(--spacing-2)", cursor: "pointer", color: showAi ? C.primary : "var(--color-text-tertiary)" }}
              >
                {AI_BOT_ICON}
              </button>
            )}
            <div style={{ flex: 1 }} />
            <button
              onClick={() => setShowTerminal((v) => !v)}
              title="Toggle terminal"
              style={{ background: "transparent", border: "none", padding: "var(--spacing-2)", cursor: "pointer", color: showTerminal ? C.primary : "var(--color-text-tertiary)", marginBottom: "var(--spacing-6)" }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <path d="M7 9l3 3-3 3 M13 15h4" />
              </svg>
            </button>
          </div>

          {/* file tree */}
          {showSidebar && (
            <div
              style={{
                width: 220,
                borderRight: "var(--border-width-1) solid var(--color-border-subtle)",
                padding: "var(--spacing-3)",
                display: "flex",
                flexDirection: "column",
                gap: "var(--spacing-2)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 var(--spacing-2)" }}>
                <span style={{ fontSize: "var(--font-size-sm)", fontWeight: 700, color: C.text }}>{projectName}</span>
                <button
                  onClick={(e) => { e.stopPropagation(); newFile(); }}
                  style={{ background: "transparent", border: "none", fontSize: "var(--font-size-lg)", color: C.body, cursor: "pointer", padding: 0 }}
                  title="New file"
                >
                  +
                </button>
              </div>
              {/* Files named with their paths (a firmware project: src/, include/) sit in their folders, as a code
                  editor's explorer shows them; a folder opens and closes. */}
              {visibleRowsOf(fileTree, openFolders).map(({ node, depth }) =>
                node.kind === "folder" ? (
                  <div
                    key={node.path}
                    role="button"
                    tabIndex={0}
                    aria-expanded={openFolders.has(node.path)}
                    onClick={() => toggleFolder(node.path)}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleFolder(node.path); } }}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "var(--spacing-2)",
                      padding: "var(--spacing-2) var(--spacing-3)",
                      paddingLeft: `calc(var(--spacing-3) + ${depth} * var(--spacing-6))`,
                      fontSize: "var(--font-size-sm)",
                      color: C.text,
                      borderRadius: "var(--radius-sm)",
                      cursor: "pointer",
                    }}
                  >
                    <span aria-hidden style={{ color: C.body, width: "var(--spacing-5)" }}>{openFolders.has(node.path) ? "▾" : "▸"}</span>
                    {node.name}
                  </div>
                ) : (
                  <div
                    key={node.path}
                    onClick={() => openFile(node.path)}
                    title={node.path}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "var(--spacing-2)",
                      padding: "var(--spacing-2) var(--spacing-3)",
                      paddingLeft: depth ? `calc(var(--spacing-3) + ${depth} * var(--spacing-6) + var(--spacing-5) + var(--spacing-2))` : undefined,
                      fontSize: "var(--font-size-sm)",
                      background: activeName === node.path ? C.primary : "transparent",
                      color: activeName === node.path ? "var(--color-text-on-brand)" : C.text,
                      borderRadius: "var(--radius-sm)",
                      cursor: "pointer",
                    }}
                  >
                    {node.name}
                  </div>
                ),
              )}
            </div>
          )}

          {/* AI assistant side panel — activity-bar tab, VSCode-style */}
          {assist && showAi && (
            <div
              style={{
                width: 280,
                flex: "0 0 280px",
                borderRight: "var(--border-width-1) solid var(--color-border-subtle)",
                display: "flex",
                flexDirection: "column",
                minHeight: 0,
                background: "var(--color-bg-surface)",
              }}
            >
              <AiChatPanel
                context="code"
                runActions={(list) => {
                  const done: string[] = [];
                  for (const raw of list) {
                    const a = raw as { op?: string; code?: string };
                    if (a.op === "insertCode" && typeof a.code === "string" && a.code.trim()) {
                      const code = a.code;
                      setFiles((fs) => fs.map((f) => (f.name === activeName ? { ...f, content: f.content + "\n" + code } : f)));
                      done.push(`inserted code into ${activeName}`);
                    }
                  }
                  return done;
                }}
              />
            </div>
          )}

          {/* editor pane */}
          <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
            {/* tabs */}
            <div style={{ display: "flex", borderBottom: "var(--border-width-1) solid var(--color-border-subtle)", padding: "var(--spacing-2) var(--spacing-3) 0", gap: "var(--spacing-2)", flexWrap: "wrap" }}>
              {openTabs.map((name) => {
                const active = activeName === name;
                return (
                  <div
                    key={name}
                    title={name}
                    onClick={() => setActiveName(name)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "var(--spacing-3)",
                      padding: "var(--spacing-2) var(--spacing-3) var(--spacing-2) var(--spacing-4)",
                      borderRadius: "var(--radius-md) var(--radius-md) 0 0",
                      background: active ? "var(--color-bg-brand-subtle)" : "transparent",
                      color: active ? C.primary : C.body,
                      fontSize: "var(--font-size-sm)",
                      cursor: "pointer",
                      fontWeight: 600,
                    }}
                  >
                    {baseNameOf(name)}
                    <span
                      onClick={(e) => { e.stopPropagation(); closeTab(name); }}
                      style={{ color: "var(--color-text-tertiary)", fontSize: "var(--font-size-md)" }}
                    >×</span>
                  </div>
                );
              })}
            </div>

            {/* editor */}
            <div style={{ flex: 1, minHeight: 0 }}>
              {activeFile ? (
                <MonacoEditor
                  height="100%"
                  language={activeFile.language}
                  value={activeFile.content}
                  onChange={updateContent}
                  onMount={(ed: unknown) => { editorRef.current = ed; }}
                  theme="vs"
                  options={{ minimap: { enabled: false }, fontSize: 14, scrollBeyondLastLine: false, wordWrap: "on", automaticLayout: true }}
                />
              ) : (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", color: C.body }}>
                  No file open. Use File ▸ New File or click + in the sidebar.
                </div>
              )}
            </div>

            {/* terminal */}
            {showTerminal && (
              <div style={{ borderTop: "var(--border-width-1) solid var(--color-border-subtle)", background: "var(--color-bg-surface)", maxHeight: 180, display: "flex", flexDirection: "column" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "var(--spacing-5)", padding: "var(--spacing-2) var(--spacing-5)", borderBottom: "var(--border-width-1) solid var(--color-border-subtle)" }}>
                  <span style={{ fontSize: "var(--font-size-sm)", fontWeight: 600, color: C.text, borderBottom: `2px solid ${C.primary}`, paddingBottom: "var(--spacing-2)" }}>Terminal</span>
                  <span aria-disabled title="Output panel isn't built yet." style={{ fontSize: "var(--font-size-sm)", color: C.body, cursor: "default" }}>Output</span>
                  <span style={{ marginLeft: "auto", color: "var(--color-text-tertiary)", cursor: "pointer" }} onClick={() => setShowTerminal(false)}>×</span>
                </div>
                <div style={{ flex: 1, overflowY: "auto", padding: "var(--spacing-3) var(--spacing-5)", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: "var(--font-size-xs)", color: C.body, lineHeight: "var(--line-height-xs)" }}>
                  {terminal.map((l, i) => (
                    <div key={i} style={{ color: l.kind === "in" ? C.text : C.body, whiteSpace: "pre-wrap" }}>{l.text}</div>
                  ))}
                  <form onSubmit={submitTerm} style={{ display: "flex", alignItems: "center", gap: "var(--spacing-3)", marginTop: "var(--spacing-2)" }}>
                    <span style={{ color: C.text }}>C:\Users\dev&gt;</span>
                    <input
                      value={termInput}
                      onChange={(e) => setTermInput(e.target.value)}
                      style={{ flex: 1, border: "none", outline: "none", background: "transparent", fontFamily: "inherit", fontSize: "inherit", color: C.text }}
                      autoFocus
                    />
                  </form>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

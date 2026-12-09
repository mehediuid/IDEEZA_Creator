"use client";

// CodeMenu — Code module menu bar, inline. Same MENUS + dispatchCodeAction
// from code-menu-strip.tsx so every existing Edit / Settings / Help item
// continues to fire the same window event that BlocklyImpl listens for.
// Pulled out of the original absolute-positioned strip so the TopBar can host
// it on /code (the in-page strip is gone — no duplicate menu rows).

import * as React from "react";
import { C } from "@/lib/pcb/colors";
import { useEditorPlace } from "@/components/manual/editor-place";
import { dispatchCodeAction, type CodeAction } from "./code-menu-strip";
import { openReportProblem } from "@/lib/support/open-report";
import { openTourGuide, openTutorialTab, startTourChapter } from "@/lib/tour/open";

type MenuItem = {
  label: string;
  action?: CodeAction;
  /** Runs instead of dispatching an editor action: Report a problem, which
   *  belongs to the app rather than to this editor. */
  run?: () => void;
  shortcut?: string;
  divider?: boolean;
  /** Nothing behind it yet: the row is greyed and `note` says why. */
  note?: string;
};

const MENUS: Record<string, MenuItem[]> = {
  Edit: [
    { label: "Undo", action: "edit:undo", shortcut: "⌘Z" },
    { label: "Redo", action: "edit:redo", shortcut: "⇧⌘Z" },
    { label: "", divider: true },
    { label: "Cut", action: "edit:cut", shortcut: "⌘X" },
    { label: "Copy", action: "edit:copy", shortcut: "⌘C" },
    { label: "Paste", action: "edit:paste", shortcut: "⌘V" },
    { label: "Duplicate", action: "edit:duplicate", shortcut: "⌘D" },
    { label: "Delete", action: "edit:delete", shortcut: "⌫" },
    { label: "", divider: true },
    { label: "Find", shortcut: "⌘F", note: "Find isn't built yet." },
    { label: "Select All", action: "edit:selectAll", shortcut: "⌘A" },
  ],
  Settings: [
    { label: "Toggle Grid", action: "settings:toggleGrid" },
    { label: "Toggle Trashcan", note: "Trashcan isn't built yet." },
    { label: "", divider: true },
    { label: "Export Workspace…", action: "settings:exportXml" },
    { label: "Import Workspace…", action: "settings:importXml" },
    { label: "", divider: true },
    { label: "Clear Workspace", action: "settings:clearWorkspace" },
  ],
  Help: [
    { label: "Documentation", note: "Documentation isn't built yet." },
    { label: "Keyboard Shortcuts", shortcut: "⌘K ⌘S", note: "Keyboard shortcuts list isn't built yet." },
    { label: "Tutorials", run: () => openTutorialTab("/tutorials/code-tech/firmware-code") },
    { label: "Tour of this editor", run: () => startTourChapter("editors") },
    { label: "Tour Guide…", run: () => openTourGuide(null) },
    { label: "", divider: true },
    { label: "Report a problem…", run: openReportProblem },
    { label: "About IDEEZA Code", note: "About page isn't built yet." },
  ],
};

export function CodeMenu() {
  const [open, setOpen] = React.useState<string | null>(null);
  const ref = React.useRef<HTMLDivElement>(null);
  const place = useEditorPlace();

  React.useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div
      ref={ref}
      role="menubar"
      style={{
        display: "flex",
        alignItems: "center",
        gap: "var(--spacing-7)",
        // Inside IDEEZA AI's canvas the editor's name sits in the workspace header: the menus start at the edge.
        marginLeft: place && !place.title ? 0 : "var(--spacing-12)",
      }}
    >
      {Object.keys(MENUS).map((label) => (
        <MenuLabel
          key={label}
          label={label}
          items={MENUS[label]}
          open={open === label}
          onToggle={() => setOpen(open === label ? null : label)}
          onSelect={() => setOpen(null)}
        />
      ))}
    </div>
  );
}

function MenuLabel({
  label,
  items,
  open,
  onToggle,
  onSelect,
}: {
  label: string;
  items: MenuItem[];
  open: boolean;
  onToggle: () => void;
  onSelect: () => void;
}) {
  return (
    <div style={{ position: "relative" }}>
      <button
        role="menuitem"
        aria-haspopup="menu"
        aria-expanded={open}
        className="ix-menu"
        onClick={onToggle}
        onMouseEnter={(e) => {
          if (open) return;
          (e.currentTarget as HTMLButtonElement).style.background =
            "var(--color-bg-surface-raised)";
        }}
        onMouseLeave={(e) => {
          if (open) return;
          (e.currentTarget as HTMLButtonElement).style.background =
            "transparent";
        }}
        style={{
          fontSize: "var(--font-size-md)",
          fontWeight: 500,
          color: open ? C.primary : C.text,
          cursor: "pointer",
          padding: "8px 12px",
          borderRadius: "var(--radius-md)",
          background: open ? "var(--color-bg-brand-subtle)" : "transparent",
          border: "none",
          fontFamily: "inherit",
          transition: "background var(--motion-duration-interaction) var(--motion-easing-standard), color var(--motion-duration-interaction) var(--motion-easing-standard)",
        }}
      >
        {label}
      </button>
      {open && (
        <div
          role="menu"
          style={{
            position: "absolute",
            top: "calc(100% + 4px)",
            left: 0,
            minWidth: 240,
            background: "var(--color-bg-surface)",
            border: "var(--border-width-1) solid var(--color-border-default)",
            borderRadius: "var(--radius-md)",
            boxShadow: "var(--elevation-3)",
            zIndex: "var(--z-dropdown)",
            padding: "var(--spacing-2) 0",
          }}
        >
          {items.map((it, i) =>
            it.divider ? (
              <div
                key={`d-${i}`}
                style={{
                  height: 1,
                  background: "var(--color-border-subtle)",
                  margin: "var(--spacing-2) var(--spacing-3)",
                }}
              />
            ) : (
              <div
                key={it.label}
                role="menuitem"
                aria-disabled={it.note ? true : undefined}
                title={it.note}
                className={it.note ? undefined : "ix-menu"}
                onClick={() => {
                  if (it.note) return;
                  if (it.run) it.run();
                  else if (it.action) dispatchCodeAction(it.action);
                  onSelect();
                }}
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
                {it.shortcut && (
                  <span
                    style={{
                      color: "var(--color-text-tertiary)",
                      fontSize: "var(--font-size-xs)",
                    }}
                  >
                    {it.shortcut}
                  </span>
                )}
              </div>
            ),
          )}
        </div>
      )}
    </div>
  );
}

"use client";

// IDEEZA PCB Software — full-viewport shell.
// The editor sections are all anchored (top/bottom/left/right), so instead of
// scaling a fixed artboard we let the root fill the whole viewport: fixed-size
// chrome (bars, side panels) with a fluid canvas in the middle — like a real
// desktop app. Theme follows the global ThemeProvider via the resolved theme.

import * as React from "react";
import { useTheme } from "@/components/theme-provider";
import { useEditorPlace } from "@/components/manual/editor-place";

export function EditorShell({ children }: { children: React.ReactNode }) {
  const { resolvedTheme } = useTheme();
  // Inside the AI workspace's canvas (editor-place.tsx) it fills that canvas, not the window.
  const place = useEditorPlace();
  return (
    // suppressHydrationWarning: the server can't know the client's
    // prefers-color-scheme so it always emits data-theme="light"; the
    // client resolves the real value (light/dark) during the first render
    // and then the global ThemeProvider effect mirrors it onto <html>.
    // The attribute is intentionally different between server and client,
    // matching the Next.js docs guidance for theme switchers.
    <div
      suppressHydrationWarning
      className="pcb-app"
      data-theme={resolvedTheme}
      style={{
        position: place ? "absolute" : "fixed",
        inset: 0,
        background: "var(--color-bg-page)",
        color: "var(--color-text-primary)",
        overflow: "hidden",
        userSelect: "none",
        fontFamily: "var(--font-family-body)",
      }}
    >
      {children}
    </div>
  );
}

/** Renders a verbatim HTML slice (static chrome) via dangerouslySetInnerHTML. */
export function Raw({ html }: { html: string }) {
  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}

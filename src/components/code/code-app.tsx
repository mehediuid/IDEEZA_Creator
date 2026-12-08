"use client";

// IDEEZA Code section — entry shell + state machine. Lands on "Choose One to
// continue"; tap one of the pills to switch into Blockly or Code Development.
// Mode-aware chrome (the menu/tool strip only appears in Blockly mode), shared
// rail, and a switch confirmation modal when the user wants to flip between
// modes after having made progress.

import * as React from "react";
import { useStepNav } from "@/components/manual/use-step-nav";
import { useHandLock } from "@/components/manual/hand-edit-lock";
import { useEditorPlace, useEditorRail } from "@/components/manual/editor-place";
import { EditorShell } from "@/components/pcb/editor-shell";
import { TopBar } from "@/components/pcb/top-bar";
import { CodeRail } from "@/components/code/code-rail";
import { CodeMenuStrip } from "@/components/code/code-menu-strip";
import { BlocklyEditor } from "@/components/code/blockly-editor";
import { DevEditor } from "@/components/code/dev-editor";
import { SwitchModal } from "@/components/code/switch-modal";
import { C } from "@/lib/pcb/colors";

type CodeMode = "blockly" | "develop";

function Pill({
  children,
  selected,
  onClick,
  trailing,
  leading,
  tone = "neutral",
}: {
  children: React.ReactNode;
  selected?: boolean;
  onClick?: () => void;
  trailing?: React.ReactNode;
  leading?: React.ReactNode;
  tone?: "neutral" | "brand";
}) {
  const isBrand = tone === "brand" || selected;
  return (
    <div
      className="ix-btn"
      onClick={onClick}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "var(--spacing-3)",
        padding: "var(--spacing-3) var(--spacing-8)",
        background: selected ? "var(--color-bg-brand-subtle)" : "var(--color-bg-surface)",
        border: `var(--border-width-1-5) solid ${isBrand ? "var(--color-border-brand)" : "var(--color-border-default)"}`,
        borderRadius: "var(--radius-3xl)",
        cursor: "pointer",
        boxShadow: selected ? "var(--elevation-2)" : "var(--elevation-1)",
        color: isBrand ? C.primary : C.body,
        fontWeight: 600,
        fontSize: "var(--font-size-md)",
      }}
    >
      {leading}
      <span>{children}</span>
      {trailing}
    </div>
  );
}

function Caret({ dir }: { dir: "left" | "right" }) {
  const d = dir === "right" ? "M9 6l6 6-6 6" : "M15 6l-6 6 6 6";
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

export function CodeApp() {
  const { go: goStep, lockedOf } = useStepNav();
  // Opened from IDEEZA AI's Edit manually on the Firmware: straight into the code itself, not the picker.
  const handLock = useHandLock();
  // Inside IDEEZA AI's canvas the window is narrower: the mode switch would sit on the code window's title, so it
  // goes to the pills' row at the bottom, in place of "Back to picker" (both pick the other way of writing code).
  const inPlace = useEditorPlace() !== null;
  const [mode, setMode] = React.useState<CodeMode | null>(() => (handLock?.step === "code" ? "develop" : null));
  const [pendingMode, setPendingMode] = React.useState<CodeMode | null>(null);

  // Layout offsets driven by mode (breadcrumb strip removed — chrome is just
  // the 62px TopBar, plus the 36px tool-icons row in blockly mode):
  //   - landing / develop: chrome ends at 62
  //   - blockly: chrome ends at 98
  const railTop = mode === "blockly" ? 98 : 62;
  const contentTop = railTop;
  // No project panel in the Code module — content starts right after the rail (none inside IDEEZA AI's canvas).
  const contentLeft = useEditorRail();

  const requestMode = (next: CodeMode) => {
    if (mode === null) {
      setMode(next);
      return;
    }
    if (mode === next) return;
    setPendingMode(next);
  };

  const confirmSwitch = () => {
    if (pendingMode) setMode(pendingMode);
    setPendingMode(null);
  };
  const cancelSwitch = () => setPendingMode(null);

  return (
    <EditorShell>
      <TopBar />

      {mode === "blockly" && <CodeMenuStrip />}

      {mode !== null && !inPlace && <ModeSwitcher mode={mode} onPick={requestMode} topOffset={railTop + 6} />}

      <CodeRail topOffset={railTop} />

      {mode === null && (
        <LandingCanvas
          contentTop={contentTop}
          contentLeft={contentLeft}
          onPick={(m) => setMode(m)}
        />
      )}
      {mode === "blockly" && <BlocklyEditor topOffset={contentTop} leftOffset={contentLeft} />}
      {mode === "develop" && <DevEditor topOffset={contentTop} leftOffset={contentLeft} />}

      {/* Back / Continue pills — bottom-right. Labels are destination-explicit
          ("Back to PCB" / "Continue to 3D") so the user can read the whole
          flow off the buttons. While inside a sub-editor (blockly/dev), the
          Back pill returns to the landing picker instead of jumping to PCB. */}
      <div
        style={{
          position: "absolute",
          right: 24,
          bottom: 56,
          display: "flex",
          gap: "var(--spacing-3)",
          zIndex: "calc(var(--z-sticky) + 3)",
        }}
      >
        {/* While Edit manually holds the Code, only the switch to the other way of writing code: Save or Cancel at the
            top is the way on. */}
        {inPlace && mode !== null ? (
          <ModeSwitcher mode={mode} onPick={requestMode} at="bottom" />
        ) : (mode !== null || !lockedOf("pcb")) && (
          <Pill
            tone="brand"
            leading={<Caret dir="left" />}
            onClick={() => (mode === null ? goStep("pcb") : setMode(null))}
          >
            {mode === null ? "Back to PCB" : "Back to picker"}
          </Pill>
        )}
        {!lockedOf("three") && (
          <Pill tone="brand" trailing={<Caret dir="right" />} onClick={() => goStep("three")}>
            Continue to 3D
          </Pill>
        )}
      </div>

      {/* Bottom-bar style placeholder so EditorShell looks balanced */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: 36,
          background: "var(--color-bg-surface)",
          borderTop: "var(--border-width-1) solid var(--color-border-subtle)",
          zIndex: "var(--z-sticky)",
        }}
      />

      {pendingMode && (
        <SwitchModal
          target={pendingMode}
          onSwitch={confirmSwitch}
          onCancel={cancelSwitch}
        />
      )}
    </EditorShell>
  );
}

function ModeSwitcher({
  mode,
  onPick,
  topOffset = 68,
  at = "top",
}: {
  mode: CodeMode;
  onPick: (m: CodeMode) => void;
  topOffset?: number;
  /** "bottom": in the pills' row at the bottom (IDEEZA AI's canvas); its menu opens upward. */
  at?: "top" | "bottom";
}) {
  const [open, setOpen] = React.useState(false);
  const label = mode === "blockly" ? "Blockly Development" : "Code Development";
  const other: CodeMode = mode === "blockly" ? "develop" : "blockly";
  const otherLabel = other === "blockly" ? "Blockly Development" : "Code Development";

  React.useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, [open]);

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      style={
        at === "bottom"
          ? { position: "relative", alignSelf: "center" }
          : { position: "absolute", top: topOffset, right: 280, zIndex: "calc(var(--z-sticky) + 4)" }
      }
    >
      <button
        onClick={() => setOpen((v) => !v)}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "var(--spacing-3)",
          padding: "var(--spacing-2) var(--spacing-4)",
          background: "var(--color-bg-brand-subtle)",
          border: "var(--border-width-1) solid var(--color-border-brand)",
          borderRadius: "var(--radius-3xl)",
          fontSize: "var(--font-size-xs)",
          fontWeight: 600,
          color: C.primary,
          cursor: "pointer",
        }}
      >
        Mode: {label}
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      {open && (
        <div
          style={{
            position: "absolute",
            ...(at === "bottom"
              ? { bottom: "100%", marginBottom: "var(--spacing-2)" }
              : { top: "100%", marginTop: "var(--spacing-2)" }),
            right: 0,
            minWidth: 200,
            background: "var(--color-bg-surface)",
            border: "var(--border-width-1) solid var(--color-border-default)",
            borderRadius: "var(--radius-md)",
            boxShadow: "var(--elevation-3)",
            padding: "var(--spacing-2) 0",
          }}
        >
          <div
            onClick={() => { setOpen(false); onPick(other); }}
            className="ix-menu"
            style={{
              padding: "var(--spacing-2) var(--spacing-4)",
              fontSize: "var(--font-size-sm)",
              cursor: "pointer",
              color: C.text,
            }}
          >
            Switch to {otherLabel}
          </div>
        </div>
      )}
    </div>
  );
}

function LandingCanvas({ contentTop, contentLeft, onPick }: { contentTop: number; contentLeft: number; onPick: (m: CodeMode) => void }) {
  const [hover, setHover] = React.useState<CodeMode | null>(null);
  return (
    <div
      style={{
        position: "absolute",
        top: contentTop,
        bottom: 36,
        left: contentLeft,
        right: 0,
        background: "var(--color-bg-page)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: "var(--spacing-5)",
      }}
    >
      <div style={{ fontSize: "var(--font-size-lg)", color: C.text, fontWeight: 500 }}>
        Choose One to continue
      </div>
      <div style={{ display: "flex", gap: "var(--spacing-4)" }}>
        <Pill selected={hover === "blockly"} onClick={() => onPick("blockly")}>
          <span onMouseEnter={() => setHover("blockly")} onMouseLeave={() => setHover(null)}>Blockly development</span>
        </Pill>
        <Pill selected={hover === "develop"} onClick={() => onPick("develop")}>
          <span onMouseEnter={() => setHover("develop")} onMouseLeave={() => setHover(null)}>Code Development</span>
        </Pill>
      </div>
    </div>
  );
}

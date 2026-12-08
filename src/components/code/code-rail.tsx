"use client";

// Code page left icon rail — same five items as the PCB rail (PCB Design /
// Code / 3D Module / Product Preview), but standalone (no PcbProvider).
// Clicking "PCB Design" navigates to /pcb; clicking "Code" is a no-op.

import { DsIcon } from "@/lib/pcb/icons";
import { buildRail } from "@/lib/pcb/data";
import { useStepNav, RAIL_KEY_TO_STEP } from "@/components/manual/use-step-nav";
import { useEditorPlace } from "@/components/manual/editor-place";

export function CodeRail({ topOffset = 152 }: { topOffset?: number } = {}) {
  const items = buildRail(null, "code");
  const { go: goStep, activeProject, lockedOf } = useStepNav();
  // Inside IDEEZA AI's canvas (Edit manually) the editor is for one piece: no rail to the other steps.
  const inPlace = useEditorPlace() !== null;
  if (inPlace) return null;

  return (
    <div
      data-tour="editor-rail"
      style={{
        position: "absolute",
        top: topOffset,
        bottom: 36,
        left: 0,
        width: 74,
        background: "var(--color-bg-surface)",
        borderRight: "var(--border-width-1) solid var(--color-border-subtle)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        paddingTop: "var(--spacing-8)",
        zIndex: "calc(var(--z-sticky) + 2)",
      }}
    >
      {items.map((r) => {
        const step = RAIL_KEY_TO_STEP[r.key];
        const go = () => {
          if (step && r.key !== "code" && activeProject) goStep(step);
        };
        // Opened from IDEEZA AI's Edit manually: the other steps are shut, with the reason.
        const shut = step && r.key !== "code" ? lockedOf(step) : null;
        // Keyboard- and screen-reader-reachable, like the PCB and 3D rails.
        return (
        <div
          key={r.key}
          role="link"
          tabIndex={0}
          aria-current={r.key === "code" ? "step" : undefined}
          aria-disabled={shut ? true : undefined}
          title={shut ?? undefined}
          className="ix-nav"
          data-tour={`rail-${r.key}`}
          onClick={go}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); go(); } }}
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "var(--spacing-2)",
            padding: "var(--spacing-4) var(--spacing-0)",
            width: "100%",
            cursor: shut ? "not-allowed" : r.cursor,
            opacity: shut ? "var(--opacity-disabled)" : r.opacity,
          }}
        >
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: "var(--radius-xl)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: r.bg,
              color: r.fg,
            }}
          >
            <DsIcon name={r.icon} size={20} />
          </div>
          <span
            style={{
              fontSize: "var(--font-size-2xs)",
              fontWeight: 600,
              textAlign: "center",
              lineHeight: "var(--line-height-2xs)",
              color: r.fg,
              maxWidth: 64,
            }}
          >
            {r.label}
          </span>
        </div>
        );
      })}
    </div>
  );
}

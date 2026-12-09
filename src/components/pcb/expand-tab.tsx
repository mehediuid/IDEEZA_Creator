"use client";

import { useEditorRail } from "@/components/manual/editor-place";

// Shared by the PCB software and the 3D Module (IDEEZA AI's Edit manually folds the 3D Module's project panel too).

// ExpandTab — small chevron tab that sticks out from the canvas edge when a
// side panel is collapsed. Clicking it toggles the same view flag the panel's
// own collapse chevron and the View menu both drive, so panel state stays a
// single source of truth.
export function ExpandTab({
  side,
  onClick,
}: {
  side: "left" | "right";
  onClick: () => void;
}) {
  const isLeft = side === "left";
  const rail = useEditorRail();
  return (
    <button
      onClick={onClick}
      aria-label={`Expand ${side} panel`}
      title={`Expand ${side} panel`}
      style={{
        position: "absolute",
        top: "50%",
        transform: "translateY(-50%)",
        // Sit flush against the canvas edge the panel used to occupy.
        ...(isLeft ? { left: rail } : { right: 0 }),
        width: 18,
        height: 56,
        background: "var(--color-bg-surface)",
        border: "var(--border-width-1) solid var(--color-border-subtle)",
        ...(isLeft
          ? { borderLeft: "none", borderRadius: "0 8px 8px 0" }
          : { borderRight: "none", borderRadius: "8px 0 0 8px" }),
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: "var(--color-text-secondary)",
        zIndex: 17,
        boxShadow: "0 2px 8px -2px rgba(0,0,0,.15)",
        padding: 0,
        transition: "background .14s, color .14s",
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLButtonElement).style.background =
          "var(--color-bg-surface-raised)";
        (e.currentTarget as HTMLButtonElement).style.color =
          "var(--color-violet-600)";
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLButtonElement).style.background =
          "var(--color-bg-surface)";
        (e.currentTarget as HTMLButtonElement).style.color =
          "var(--color-text-secondary)";
      }}
    >
      <svg
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {isLeft ? <path d="M9 6l6 6-6 6" /> : <path d="M15 6l-6 6 6 6" />}
      </svg>
    </button>
  );
}

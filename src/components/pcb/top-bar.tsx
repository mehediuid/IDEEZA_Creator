"use client";

// IDEEZA Creator Panel — top bar.
// Logo · App menu (Edit/View/Place/.../Help on flow pages, falls back to
// Earn IDZ + Connect Wallet pills on non-flow pages like home) · right
// cluster (premium parts / notifications bell / profile dropdown / collapse).
//
// Profile dropdown hosts the Earn IDZ + Connect Wallet actions when the
// menu bar takes the middle slot, so the user never loses access to them.

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowDown01Icon,
  SidebarLeft01Icon,
  Wallet01Icon,
} from "@hugeicons/core-free-icons";
import {
  stepFromPath,
  type FlowStep,
} from "@/components/product-flow/product-flow-provider";
import { MenuBar } from "@/components/pcb/menu-bar";
import { useEditorPlace } from "@/components/manual/editor-place";
import { CodeMenu } from "@/components/code/code-menu";
import { ThreeMenu } from "@/components/3d/three-menu";
import { EditorHelpMenu } from "@/components/support/editor-help-menu";
import { ProfileDropdown } from "@/components/app-chrome/profile-dropdown";
import { useManualProjects } from "@/lib/manual/projects";
import { useMe } from "@/lib/people/profile-store";
import { IdeezaLogo } from "@/components/brand/ideeza-logo";
import { Tooltip } from "@/components/ideeza/tooltip";
import { cn } from "@/lib/utils";
import { ProductNameField } from "@/components/manual/product-name-field";
import { ProductSwitcher } from "@/components/manual/product-switcher";
import { EditorSaveStatus } from "@/components/manual/editor-save-status";
import { EditorBannerOutlet } from "@/components/manual/bring-in-banner";
import { NoticeBell } from "@/components/notifications/notice-bell";

const VIOLET = "var(--color-violet-600)";

// `reason`: nothing behind the button yet. It stays in its place, greyed by its
// cursor, and says why (it had no handler at all).
function ToolBtn({ children, size = 34, reason }: { children: React.ReactNode; size?: number; reason: string }) {
  return (
    <button
      type="button"
      aria-disabled
      aria-label={reason}
      title={reason}
      style={{
        width: size,
        height: size,
        borderRadius: "var(--radius-lg)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: "default",
        background: "transparent",
        border: "none",
        position: "relative",
        color: "var(--color-text-secondary)",
      }}
    >
      {children}
    </button>
  );
}

// Pick the menu bar to embed in the TopBar middle slot. Each module gets its
// own module-specific menu (with the exact items/actions it had before — PCB
// dispatches to actions.openModal, Code/3D dispatch a window event their app
// listens for). Assembly, Wiring and Preview have no menu of their own, so
// they get Help alone (Tutorials, Report a problem): every editor has one Help.
function pickMenu(step: FlowStep | null): React.ReactNode | null {
  switch (step) {
    case "pcb":
      return <MenuBar />;
    case "code":
      return <CodeMenu />;
    case "three":
      return <ThreeMenu />;
    case "assembly":
    case "wiring":
    case "preview":
      return <EditorHelpMenu />;
    default:
      return null;
  }
}

// The toolbar row each module keeps under this bar: PCB's tools, 3D's shape
// toolbar, Code's Blockly strip. The banner slot sits below it.
const MODULE_ROW_H: Partial<Record<FlowStep, number>> = { pcb: 46, three: 38, code: 36, assembly: 44, preview: 44 };

export function TopBar() {
  const me = useMe();
  const pathname = usePathname();
  // Inside the AI workspace's canvas (Edit manually): the step is the place's, the bar names what is being edited
  // and ends with Cancel · Save, in place of the logo, the product chip and the account's buttons.
  const place = useEditorPlace();
  const currentStep = place?.step ?? stepFromPath(pathname);
  const onFlowPage = currentStep !== null;
  const menu = pickMenu(currentStep);
  const { activeProject } = useManualProjects();

  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        height: 62,
        background: "var(--color-bg-surface)",
        borderBottom: "var(--border-width-1) solid var(--color-border-subtle)",
        display: "flex",
        alignItems: "center",
        padding: "0 var(--spacing-8)",
        zIndex: 30,
      }}
    >
      {place ? (
        <div style={{ display: "flex", alignItems: "center", minWidth: 0, flexShrink: 1 }}>{place.title}</div>
      ) : (
      <>
      {/* logo + caret — the editor's way Home (it looked clickable and did nothing) */}
      <Link href="/" aria-label="Home" className="ix-pill" style={{ display: "flex", alignItems: "center", gap: "var(--spacing-3)", cursor: "pointer", paddingRight: "var(--spacing-5)", textDecoration: "none" }}>
        <IdeezaLogo height={26} />
        <HugeiconsIcon icon={ArrowDown01Icon} size={14} color={VIOLET} strokeWidth={2.5} />
      </Link>

      {/* The product the editor holds, with its project under it — the ONLY
          place the product / project name chip lives (removed from the left
          panel + breadcrumb everywhere else). The Brief is the project's, so
          there it names the project alone: no product rename, no switcher
          (P2-EDITOR-6). */}
      {onFlowPage && activeProject && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "var(--spacing-3)",
            minWidth: 0,
            marginLeft: "var(--spacing-6)",
            paddingLeft: "var(--spacing-6)",
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--color-text-tertiary)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          </svg>
          {currentStep === "brief" ? (
            <span
              title={activeProject.name}
              style={{
                fontSize: "var(--font-size-md)",
                fontWeight: 600,
                color: "var(--color-text-primary)",
                maxWidth: 240,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {activeProject.name}
            </span>
          ) : (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                minWidth: 0,
                lineHeight: 1.12,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 2, minWidth: 0 }}>
                <ProductNameField
                  fontSize="var(--font-size-md)"
                  fontWeight={600}
                  maxWidth={220}
                />
                <ProductSwitcher />
              </div>
              {/* The project's name is the editor's way to its page (owner D7, 2026-10-19). */}
              <Link
                href={`/projects/${encodeURIComponent(activeProject.id)}`}
                title={`Open ${activeProject.name}`}
                style={{
                  fontSize: "var(--font-size-2xs)",
                  fontWeight: 500,
                  color: "var(--color-text-tertiary)",
                  maxWidth: 220,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  textDecoration: "none",
                }}
              >
                {activeProject.name}
              </Link>
            </div>
          )}
          {/* Draft (or the project's status) and whether the work is saved — the one save
              readout for every editor (owner D3, 2026-10-19). */}
          {currentStep !== "brief" && <EditorSaveStatus project={activeProject} />}
        </div>
      )}
      </>
      )}

      {/* Middle slot. On flow routes the app menu lives here (Earn IDZ +
          Connect Wallet relocate into the profile dropdown). On home / other
          routes the original token + wallet pills stay so non-flow chrome is
          unchanged. */}
      {onFlowPage ? (
        // Module-specific menu — or empty middle for /preview / /brief.
        menu ?? <div style={{ marginLeft: "var(--spacing-12)" }} />
      ) : (
        <div style={{ display: "flex", alignItems: "center", gap: "var(--spacing-6)", marginLeft: "var(--spacing-12)" }}>
          <div className="ix-pill" style={{ display: "flex", alignItems: "center", gap: "var(--spacing-4)", padding: "9px 18px", border: "1.5px solid var(--color-border-subtle)", borderRadius: 30, cursor: "pointer", background: "var(--color-bg-surface)" }}>
            <span style={{ width: 22, height: 22, borderRadius: "50%", background: "radial-gradient(circle at 35% 30%, #b06be0, #7c2db9)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--color-text-on-brand)", fontSize: "var(--font-size-xs)", fontWeight: 800 }}>i</span>
            <span style={{ fontWeight: 700, fontSize: "var(--font-size-md)", color: VIOLET }}>Earn IDZ Tokens</span>
          </div>
          <div className="ix-pill" style={{ display: "flex", alignItems: "center", gap: "var(--spacing-4)", padding: "9px 18px", border: "1.5px solid var(--color-border-default)", borderRadius: 30, cursor: "pointer", background: "var(--color-bg-surface)" }}>
            <HugeiconsIcon icon={Wallet01Icon} size={17} color="var(--color-text-primary)" strokeWidth={1.8} />
            <span style={{ fontWeight: 600, fontSize: "var(--font-size-md)", color: "var(--color-text-primary)" }}>Connect Wallet</span>
          </div>
        </div>
      )}

      {/* right cluster — leftmost item is the global Premium Parts price
          chip (visible on every flow page; lives only in TopBar now, the
          per-module strips were removed). Followed by the help / cart /
          notifications / profile / collapse icons. */}
      {place ? (
        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: "var(--spacing-4)", flexShrink: 0 }}>{place.actions}</div>
      ) : (
      <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: "var(--spacing-8)" }}>
        {onFlowPage && <PremiumPartsChip />}
        {/* The Help "?" lives in the editor's own menu row (⚙ Settings · ? Help),
            where it opens a real menu. This cluster carried a second one that
            answered to nothing — one Help, one home (UIUX-42). The shopping
            cart went the same way (UIUX-43): it answered to nothing, and there
            is no store page for it to open yet — the sidebar's own "Explore
            marketplace" link has no route behind it either. It comes back the
            day that page exists, rather than sitting here as decoration. */}
        {/* The account's bell: the same notices and panel as the sidebar's
            (components/notifications), where a painted "3" used to sit. */}
        <NoticeBell look="editor" />

        {/* Profile pill — clickable on flow pages to open the relocated
            Earn IDZ / Connect Wallet menu plus account actions. On non-flow
            pages the pill is unchanged (those pills are visible elsewhere). */}
        {onFlowPage ? (
          <ProfileDropdown
            trigger={
              <div className="ix-pill" style={{ display: "flex", alignItems: "center", gap: "var(--spacing-4)", padding: "3px 6px 3px 3px" }}>
                <div style={{ width: 34, height: 34, borderRadius: "50%", background: "linear-gradient(135deg,#b06be0,#7c2db9)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--color-text-on-brand)", fontSize: "var(--font-size-sm)", fontWeight: 700, flex: "0 0 auto", whiteSpace: "nowrap" }}>{me.initials}</div>
                <span style={{ fontWeight: 600, fontSize: "var(--font-size-md)", color: "var(--color-text-primary)" }}>{me.name}</span>
              </div>
            }
          />
        ) : (
          <div className="ix-pill" style={{ display: "flex", alignItems: "center", gap: "var(--spacing-4)", cursor: "pointer", padding: "3px 6px 3px 3px" }}>
            <div style={{ width: 34, height: 34, borderRadius: "50%", background: "linear-gradient(135deg,#b06be0,#7c2db9)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--color-text-on-brand)", fontSize: "var(--font-size-sm)", fontWeight: 700, flex: "0 0 auto", whiteSpace: "nowrap" }}>{me.initials}</div>
            <span style={{ fontWeight: 600, fontSize: "var(--font-size-md)", color: "var(--color-text-primary)" }}>{me.name}</span>
          </div>
        )}

        <ToolBtn size={30} reason="Sidebar toggle isn't built yet.">
          <HugeiconsIcon icon={SidebarLeft01Icon} size={16} color="var(--color-text-tertiary)" strokeWidth={2} />
        </ToolBtn>
      </div>
      )}

      {/* The editor's banner slot (P2-EDITOR-5, BUILDLOAD's notices), in this
          bar's layer: over the panels and canvas, under the editor's modals.
          It clears the module's own toolbar row, so no control is covered. */}
      <EditorBannerOutlet top={62 + (currentStep ? MODULE_ROW_H[currentStep] ?? 0 : 0) + 8} />
    </div>
  );
}

// PremiumPartsChip — running tally of premium parts in the current product.
// Lives in the TopBar so it's the same chip on every flow route. Value is
// hardcoded to $0.00 for now; swap to a real selector when the parts catalog
// + cart store land. Labeled for screen readers and uses tabular-nums so the
// digits don't shift the layout when the value updates. What it means (the
// Figma's Pro 7/8 tour step) is its DS A19 tooltip, on hover or focus.
const PRICE_HINT = "The total for premium parts in this product. Every library part is free today, so it reads $0.00.";
function PremiumPartsChip() {
  const [hint, setHint] = React.useState(false);
  const hintId = React.useId();
  return (
    <span
      role="status"
      tabIndex={0}
      aria-label="Price for premium parts: $0.00"
      aria-describedby={hintId}
      data-tour="pcb-price"
      onMouseEnter={() => setHint(true)}
      onMouseLeave={() => setHint(false)}
      onFocus={() => setHint(true)}
      onBlur={() => setHint(false)}
      className="relative outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        padding: "6px 12px",
        background: "var(--color-bg-surface-raised, var(--color-bg-page))",
        border:
          "var(--border-width-1) solid var(--color-border-subtle)",
        borderRadius: 999,
        fontSize: "var(--font-size-sm)",
        color: "var(--color-text-secondary)",
        fontWeight: 500,
        whiteSpace: "nowrap",
        fontVariantNumeric: "tabular-nums",
      }}
    >
      <svg
        width="13"
        height="13"
        viewBox="0 0 24 24"
        fill="none"
        stroke="var(--color-violet-600)"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M6 3h12l4 6-10 12L2 9z" />
        <path d="M12 22L8 9l4-6 4 6-4 13z" />
        <path d="M2 9h20" />
      </svg>
      Premium parts:{" "}
      <span style={{ color: VIOLET, fontWeight: 700 }}>$0.00</span>
      <Tooltip
        id={hintId}
        label={PRICE_HINT}
        wrap
        className={cn("absolute left-1/2 top-full z-popover mt-[6px] -translate-x-1/2 flex-col-reverse [&_svg]:rotate-180", !hint && "invisible")}
      />
    </span>
  );
}


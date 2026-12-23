"use client";

// The composer (Figma b06–b18, a19–a22 "Draft Message"): opened by Compose, it first shows the template
// gallery (b06: a dashed "+ New" and a dashed tile per template, its name under it); a pick opens the
// writing window with it. The window docks at the page's bottom right (640 px, b07), grows to a large
// centred window over a scrim (Expand, 1056 px, b08; also when a template is applied, b17) or folds to its
// title bar (Minimise, b09), and on a phone fills the screen. Its title is "New Message", or "Draft Message"
// for a draft being finished (a22). Closing it with something written keeps a Draft (the page says so, with
// Undo); closing it empty just closes. Escape folds it.

import * as React from "react";
import { createPortal } from "react-dom";
import { Add01Icon, ArrowDownRight01Icon, ArrowShrink02Icon, ArrowUpLeft01Icon, Cancel01Icon, FullScreenIcon } from "@hugeicons/core-free-icons";
import { Icon, type IconValue } from "@/components/dashboard/icon";
import { Button, IconButton, ModalFrame } from "@/components/ideeza";
import type { ComposeForm, Directory, Group, Template } from "@/lib/admin/email";
import { cn } from "@/lib/utils";
import { TAP_SQUARE } from "./email-parts";
import { MailForm } from "./mail-form";

export type ComposerMode = "docked" | "expanded" | "minimized";
export type ComposerState = { draftId: string | null; form: ComposeForm; mode: ComposerMode };

function BarButton({ icon, label, onClick }: { icon: IconValue; label: string; onClick: () => void }) {
  return (
    <IconButton
      type="button"
      hierarchy="ghost"
      size="md"
      aria-label={label}
      onClick={onClick}
      icon={<Icon icon={icon} size={20} />}
      className={cn("text-text-secondary hover:text-text-primary", TAP_SQUARE)}
    />
  );
}

export function Composer({
  state,
  onChange,
  onClose,
  dir,
  groups,
  templates,
  onSend,
  onSaveTemplate,
  onCreateGroup,
}: {
  state: ComposerState;
  onChange: (s: ComposerState) => void;
  onClose: () => void;
  dir: Directory;
  groups: readonly Group[];
  templates: readonly Template[];
  onSend: () => void;
  onSaveTemplate: (name: string) => void;
  onCreateGroup: () => void;
}) {
  const titleId = React.useId();
  const { mode } = state;
  const title = state.draftId ? "Draft Message" : "New Message";
  const setMode = (m: ComposerMode) => onChange({ ...state, mode: m });
  if (typeof document === "undefined") return null;

  const bar = (
    <div className={cn("flex items-center gap-2 bg-bg-subtle py-2 pl-8 pr-4", mode !== "minimized" && "border-0 border-b border-solid border-border-subtle")}>
      <h2 id={titleId} className="m-0 min-w-0 flex-1 truncate text-lg font-medium leading-lg text-text-primary">
        {title}
      </h2>
      <BarButton
        icon={mode === "minimized" ? ArrowUpLeft01Icon : ArrowDownRight01Icon}
        label={mode === "minimized" ? "Open the message" : "Minimise"}
        onClick={() => setMode(mode === "minimized" ? "docked" : "minimized")}
      />
      <span className="max-md:hidden">
        <BarButton
          icon={mode === "expanded" ? ArrowShrink02Icon : FullScreenIcon}
          label={mode === "expanded" ? "Exit full screen" : "Full screen"}
          onClick={() => setMode(mode === "expanded" ? "docked" : "expanded")}
        />
      </span>
      <BarButton icon={Cancel01Icon} label="Close" onClick={onClose} />
    </div>
  );

  return createPortal(
    <>
      {mode === "expanded" && (
        <div aria-hidden onClick={() => setMode("docked")} className="fixed inset-0 z-sheet bg-bg-overlay opacity-[var(--opacity-overlay)] max-md:hidden" />
      )}
      <section
        role="dialog"
        aria-modal={mode === "expanded" ? true : undefined}
        aria-labelledby={titleId}
        onKeyDown={(e) => {
          if (e.key === "Escape" && !e.defaultPrevented) {
            e.preventDefault();
            setMode(mode === "expanded" ? "docked" : "minimized");
          }
        }}
        className={cn(
          "fixed z-sheet flex flex-col overflow-hidden border border-solid border-border bg-bg-surface shadow-modal",
          mode === "minimized"
            ? "bottom-0 right-0 w-full md:bottom-6 md:right-8 md:w-[640px] md:rounded-xl"
            : mode === "expanded"
              ? "inset-0 md:inset-x-[max(32px,calc((100vw-960px)/2))] md:inset-y-8 md:rounded-xl"
              : "inset-0 md:inset-auto md:bottom-6 md:right-8 md:max-h-[calc(100dvh-48px)] md:w-[640px] md:rounded-xl",
        )}
      >
        {bar}
        {mode !== "minimized" && (
          <div className="relative min-h-0 flex-1 overflow-y-auto p-8">
            <MailForm
              variant="compose"
              form={state.form}
              // A template applied opens the window large, to read it whole (b17).
              onChange={(form) => onChange({ ...state, form, mode: form.template && form.template !== state.form.template ? "expanded" : mode })}
              dir={dir}
              groups={groups}
              templates={templates}
              onSend={onSend}
              onSaveTemplate={onSaveTemplate}
              onCreateGroup={onCreateGroup}
              bodySize={mode === "expanded" ? "lg" : "md"}
            />
          </div>
        )}
      </section>
    </>,
    document.body,
  );
}

/** Compose's first step: a blank mail or a template (Figma b06: a dashed "+ New" tile, then a dashed tile
 *  per template with its name under it). */
export function TemplateGallery({ templates, onPick, onClose }: { templates: readonly Template[]; onPick: (t: Template | null) => void; onClose: () => void }) {
  const tile = "h-[200px] w-full flex-col gap-4 border-dashed";
  return (
    <ModalFrame open onClose={onClose} title="New Message" size="lg" sheet>
      <ul className="m-0 grid list-none grid-cols-2 gap-6 p-0 md:grid-cols-4">
        <li>
          <Button type="button" hierarchy="outline-brand" size="md" onClick={() => onPick(null)} className={cn(tile, "text-text-primary hover:text-text-primary")}>
            <Icon icon={Add01Icon} size={24} />
            New
          </Button>
        </li>
        {templates.map((t) => (
          <li key={t.id} className="flex min-w-0 flex-col gap-2">
            <Button type="button" hierarchy="secondary" size="md" aria-label={t.name} onClick={() => onPick(t)} className={tile} />
            <span aria-hidden className="truncate text-center text-md font-medium leading-md text-text-primary">
              {t.name}
            </span>
          </li>
        ))}
      </ul>
    </ModalFrame>
  );
}

"use client";

// What the Tutorial pages share: their addresses, the Thumbnail Image, the featured mark (the Figma's gem
// with its "Featured Tutorial" tooltip, frame 04), the row menu (frame 07: View · Edit · Make Featured ·
// Delete) and the one place the actions run — Make Featured (with the Featured Alert, frame 15) and Delete
// (frame 14, its words fixed) — each said in a toast with Undo.

import * as React from "react";
import { Alert02Icon, Delete02Icon, DiamondIcon, MoreVerticalIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { ConfirmDialog, IconButton, Menu, type MenuItem } from "@/components/ideeza";
import { useHoverTip } from "@/components/blog/list/hover-tip";
import { BlogImage, CoverImage } from "@/components/blog/cover-image";
import { usePostToast } from "@/components/innovations/toast";
import {
  ACTION_WORD,
  doneWords,
  featuredIdOf,
  tutorialActionsOf,
  withFeatured,
  withoutTutorial,
  type Thumbnail,
  type TutorialAction,
  type TutorialRow,
} from "@/lib/admin/tutorials";
import { adminHref } from "../nav";
import { useTutorialsRecord } from "./use-tutorials";

export { HeldButton, HelpTip, TAP } from "../stories/story-parts";

export const TUTORIALS_TITLE = "Manage Tutorial";
export const TUTORIALS_HREF = adminHref("tutorial");
export const NEW_TUTORIAL_HREF = `${TUTORIALS_HREF}/new`;
export const tutorialHref = (id: string) => `${TUTORIALS_HREF}/${encodeURIComponent(id)}`;
export const editTutorialHref = (id: string) => `${tutorialHref(id)}/edit`;

/** The Thumbnail Image cell: a small rounded picture (the Figma's 60 × 30). */
export function Thumb({ thumbnail }: { thumbnail: Thumbnail }) {
  const box = "block h-16 w-32 shrink-0 overflow-hidden rounded-md border border-solid border-border-subtle bg-bg-subtle object-cover";
  if (thumbnail.kind === "cover")
    return <CoverImage cover={thumbnail.cover} decorative className="aspect-auto h-16 w-32 shrink-0 rounded-md border border-solid border-border-subtle" />;
  if (thumbnail.kind === "file") return <BlogImage fileKey={thumbnail.fileKey} alt="" thumb className={box} />;
  // eslint-disable-next-line @next/next/no-img-element -- a picture from the site (a category's cover)
  return <img src={thumbnail.src} alt="" loading="lazy" decoding="async" className={box} />;
}

/** The Figma's gem after the featured tutorial's title, "Featured Tutorial" in the DS Tooltip. */
export function FeaturedMark() {
  const { setAnchor, show, hide, node } = useHoverTip("Featured Tutorial", "center");
  return (
    <span ref={setAnchor} className="relative z-sticky inline-flex shrink-0 text-text-brand" onPointerEnter={show} onPointerLeave={() => hide()}>
      <Icon icon={DiamondIcon} size={20} />
      <span className="sr-only">, Featured Tutorial</span>
      {node}
    </span>
  );
}

export function TutorialMenu({ row, onAction }: { row: TutorialRow; onAction: (a: TutorialAction) => void }) {
  const items: MenuItem[] = tutorialActionsOf(row).map(({ action, held }) => ({
    id: action,
    label: ACTION_WORD[action],
    disabled: !!held,
    hint: held ?? undefined,
    onSelect: () => onAction(action),
  }));
  return (
    <Menu
      label={`Manage “${row.title}”`}
      items={items}
      align="end"
      trigger={(props) => (
        <IconButton
          {...props}
          type="button"
          hierarchy="ghost"
          size="sm"
          aria-label={`More for “${row.title}”`}
          icon={<Icon icon={MoreVerticalIcon} size={16} />}
        />
      )}
    />
  );
}

const FULL = "This browser couldn't save that. Free some space and try again.";

/** Make Featured and Delete with their questions; `onDeleted` runs after a delete (the View goes back to the list). */
export function useTutorialActions(onDeleted?: () => void) {
  const { store, update, restore } = useTutorialsRecord();
  const toast = usePostToast();
  const [asking, setAsking] = React.useState<{ kind: "feature" | "delete"; row: TutorialRow } | null>(null);

  const run = React.useCallback(
    (action: "feature" | "delete", row: TutorialRow) => {
      if (!store) return;
      const before = store;
      const ok = update((s) => (action === "feature" ? withFeatured(s, row.id) : withoutTutorial(s, row.id)));
      if (!ok) return toast(FULL);
      toast(doneWords(action, row.title), () => restore(before));
      if (action === "delete") onDeleted?.();
    },
    [store, update, restore, toast, onDeleted],
  );

  /** A row's menu choice; View and Edit are the caller's (they move to another page). */
  const act = React.useCallback(
    (action: TutorialAction, row: TutorialRow) => {
      if (action === "delete") return setAsking({ kind: "delete", row });
      if (action === "feature" && store) {
        // The Featured Alert reminds that another tutorial loses its place: only when there is one.
        const other = featuredIdOf(store);
        if (other && other !== row.id) setAsking({ kind: "feature", row });
        else run("feature", row);
      }
    },
    [run, store],
  );

  const confirm = (kind: "feature" | "delete") => () => {
    const row = asking?.row;
    setAsking(null);
    if (row) run(kind, row);
  };

  const dialogs = (
    <>
      <ConfirmDialog
        open={asking?.kind === "feature"}
        tone="primary"
        title="Featured Alert"
        confirmLabel="Yes, Proceed"
        icon={Alert02Icon}
        onCancel={() => setAsking(null)}
        onConfirm={confirm("feature")}
      >
        Reminder: If you feature this tutorial, your previously featured tutorial will be unfeatured. Are you sure you want to proceed?
      </ConfirmDialog>
      <ConfirmDialog
        open={asking?.kind === "delete"}
        title="Delete Tutorial?"
        confirmLabel="Yes, Delete"
        icon={Delete02Icon}
        onCancel={() => setAsking(null)}
        onConfirm={confirm("delete")}
      >
        Are you sure you want to delete this tutorial from your tutorial list? If you delete it now, it will be permanently deleted from your tutorial list.
      </ConfirmDialog>
    </>
  );

  return { act, dialogs };
}

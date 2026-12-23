"use client";

// What the Success Story pages share: their addresses, the status badge (the Figma's Featured chip with its
// gem), the projects the stories are about, the row menu by status (Figma frames 4–5), and the one place
// the actions run — Pause / Approve, Featured Story (with the Featured Alert, frame 6) and Delete (frame
// 18, its words fixed) — each said in a toast with Undo.

import * as React from "react";
import { Alert02Icon, Delete02Icon, DiamondIcon, HelpCircleIcon, MoreVerticalIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, ConfirmDialog, IconButton, Menu, type BadgeTone, type ButtonProps, type MenuItem } from "@/components/ideeza";
import { useHoverTip } from "@/components/blog/list/hover-tip";
import { usePostToast } from "@/components/innovations/toast";
import { projectsOf, type AdminProject } from "@/lib/admin/projects";
import {
  ACTION_WORD,
  STATUS_WORD,
  doneWords,
  featuredIdOf,
  storyActionsOf,
  withFeatured,
  withPaused,
  withoutStory,
  type Story,
  type StoryAction,
  type StoryStatus,
} from "@/lib/admin/success-stories";
import { useToday } from "../dashboard/period";
import { adminHref } from "../nav";
import { useAdminProjects } from "../projects/use-admin-projects";
import { cn } from "@/lib/utils";
import { useStories } from "./use-stories";

export const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
/** A held button looks held but stays focusable, so its reason is read. */
export const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";

export const STORIES_TITLE = "Manage Stories";
export const STORIES_CRUMB = "Success Story";
export const STORIES_HREF = adminHref("success-story");
export const NEW_STORY_HREF = `${STORIES_HREF}/new`;
export const storyHref = (id: string) => `${STORIES_HREF}/${encodeURIComponent(id)}`;
export const editStoryHref = (id: string) => `${storyHref(id)}/edit`;
export const adminProjectHref = (projectId: string, productId: string | null) =>
  `${adminHref("users/projects")}/${encodeURIComponent(projectId)}${productId ? `/products/${encodeURIComponent(productId)}` : ""}`;

const TONE: Record<StoryStatus, BadgeTone> = { published: "success", paused: "warning", featured: "brand" };

export function StoryStatusBadge({ status }: { status: StoryStatus }) {
  return (
    <Badge tone={TONE[status]} icon={status === "featured" ? <Icon icon={DiamondIcon} size={12} /> : undefined}>
      {STATUS_WORD[status]}
    </Badge>
  );
}

/** Every project on Users › Projects & Products as it stands today (null while this browser is read). */
export function useProjectRows(): AdminProject[] | null {
  const { store } = useAdminProjects();
  const today = useToday();
  return React.useMemo(() => (store && today ? projectsOf(store, today) : null), [store, today]);
}

// ── The row menu ─────────────────────────────────────────────────────────────

export function StoryMenu({ story, onAction }: { story: Story; onAction: (a: StoryAction) => void }) {
  const items: MenuItem[] = storyActionsOf(story.status, story.closed).map(({ action, held }) => ({
    id: action,
    label: ACTION_WORD[action],
    danger: action === "delete",
    disabled: !!held,
    hint: held ?? undefined,
    onSelect: () => onAction(action),
  }));
  return (
    <Menu
      label={`Manage “${story.title}”`}
      items={items}
      align="end"
      trigger={(props) => (
        <IconButton {...props} type="button" hierarchy="ghost" size="sm" aria-label={`More for “${story.title}”`} icon={<Icon icon={MoreVerticalIcon} size={16} />} />
      )}
    />
  );
}

// ── The actions ──────────────────────────────────────────────────────────────

const FULL = "This browser couldn't save that. Free some space and try again.";

/** Pause, Approve, Featured Story and Delete with their questions; `onDeleted` runs after a delete (the
 *  story's own page goes back to the list). */
export function useStoryActions(onDeleted?: () => void) {
  const { store, update, restore } = useStories();
  const toast = usePostToast();
  const [asking, setAsking] = React.useState<{ kind: "feature" | "delete"; story: Story } | null>(null);

  const run = React.useCallback(
    (action: "pause" | "approve" | "feature" | "delete", story: Story) => {
      if (!store) return;
      const before = store;
      const wasFeatured = featuredIdOf(store) === story.id;
      const ok = update((s) =>
        action === "pause"
          ? withPaused(s, story.id, true)
          : action === "approve"
            ? withPaused(s, story.id, false)
            : action === "feature"
              ? withFeatured(s, story.id)
              : withoutStory(s, story.id),
      );
      if (!ok) return toast(FULL);
      toast(doneWords(action, wasFeatured), () => restore(before));
      if (action === "delete") onDeleted?.();
    },
    [store, update, restore, toast, onDeleted],
  );

  /** A row's menu choice; View and Edit are the caller's (they move to another page). */
  const act = React.useCallback(
    (action: StoryAction, story: Story) => {
      if (action === "pause" || action === "approve") return run(action, story);
      if (action === "delete") return setAsking({ kind: "delete", story });
      if (action === "feature" && store) {
        // The Featured Alert reminds that another story loses its place: only when there is one.
        const other = featuredIdOf(store);
        if (other && other !== story.id) setAsking({ kind: "feature", story });
        else run("feature", story);
      }
    },
    [run, store],
  );

  const dialogs = (
    <>
      <ConfirmDialog
        open={asking?.kind === "feature"}
        tone="primary"
        title="Featured Alert"
        confirmLabel="Yes, Proceed"
        icon={Alert02Icon}
        onCancel={() => setAsking(null)}
        onConfirm={() => {
          const s = asking?.story;
          setAsking(null);
          if (s) run("feature", s);
        }}
      >
        Reminder: If you feature this story, your previously featured story will be unfeatured. Are you sure you want to proceed?
      </ConfirmDialog>
      <ConfirmDialog
        open={asking?.kind === "delete"}
        title="Delete Success Story"
        confirmLabel="Yes, Delete"
        icon={Delete02Icon}
        onCancel={() => setAsking(null)}
        onConfirm={() => {
          const s = asking?.story;
          setAsking(null);
          if (s) run("delete", s);
        }}
      >
        Are you sure you want to delete this success story from your success story feed? If you delete it now, it will be permanently deleted from your feed.
      </ConfirmDialog>
    </>
  );

  return { act, dialogs };
}

// ── A button that waits, and the "?" ────────────────────────────────────────

/** A DS Button that can't act yet: greyed but focusable, with why in the DS Tooltip (hover or focus) and
 *  for screen readers. A press still runs `onClick` (the editors use it to show what is missing). */
export function HeldButton({ held, className, children, ...props }: ButtonProps & { held: string | null }) {
  const { setAnchor, show, hide, node } = useHoverTip(held ?? "", "center", { wrap: true });
  const reasonId = React.useId();
  return (
    <span
      ref={held ? setAnchor : undefined}
      className="inline-flex max-md:flex-1"
      onPointerEnter={held ? show : undefined}
      onPointerLeave={held ? () => hide() : undefined}
    >
      <Button
        {...props}
        aria-disabled={held ? true : undefined}
        aria-describedby={held ? reasonId : undefined}
        onFocus={held ? show : undefined}
        onBlur={held ? () => hide(true) : undefined}
        className={cn(TAP, HELD, "max-md:flex-1", className)}
      >
        {children}
      </Button>
      {held && (
        <span id={reasonId} className="sr-only">
          {held}
        </span>
      )}
      {held && node}
    </span>
  );
}

/** The Figma's round "?" after a line: a DS ghost Icon Button whose words are the DS Tooltip. */
export function HelpTip({ label, text }: { label: string; text: string }) {
  const { setAnchor, show, hide, node } = useHoverTip(text, "center", { wrap: true });
  const tipId = React.useId();
  return (
    <span ref={setAnchor} className="inline-flex" onPointerEnter={show} onPointerLeave={() => hide()}>
      <IconButton
        type="button"
        hierarchy="ghost"
        size="sm"
        aria-label={label}
        aria-describedby={tipId}
        icon={<Icon icon={HelpCircleIcon} size={16} />}
        onFocus={show}
        onBlur={() => hide(true)}
        onClick={show}
      />
      <span id={tipId} className="sr-only">
        {text}
      </span>
      {node}
    </span>
  );
}

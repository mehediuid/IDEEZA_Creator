"use client";

// What the Blog pages share: their addresses, the status badge, the two marks after a title
// (Authorized for Use, posted on Medium), the row and page ⋮ menu (greyed rows say why), and every
// question the Figma draws — Delete Blog?, Featured Alert, Confirm Before Publishing, Published
// Successfully!, Publishing Failed, the Rejected Reason dialog and Change Thumbnail — with the action
// that runs them and says itself in a toast with Undo. Every control is a DS part (Menu with an
// IconButton, ConfirmDialog, ModalFrame with the panel's foot, IntentBadge, CheckRow, Field,
// SelectMenu, Textarea, Banner).

import * as React from "react";
import { useRouter } from "next/navigation";
import { Alert02Icon, CheckmarkCircle02Icon, CheckmarkSquare02Icon, Delete02Icon, DiamondIcon, MediumIcon, MoreVerticalIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Banner, Button, ConfirmDialog, IconButton, IntentBadge, Menu, ModalFrame, SelectMenu, Textarea, type BadgeTone, type MenuItem } from "@/components/ideeza";
import { CheckRow } from "@/components/messages/choice";
import { Field } from "@/components/projects/details/contributors/parts";
import { usePostToast } from "@/components/innovations/toast";
import { useHoverTip } from "@/components/blog/list/hover-tip";
import { CoverPicker } from "@/components/blog/send/cover-picker";
import { imagesOf } from "@/lib/blog/doc";
import { readHref } from "@/lib/blog/slug";
import type { BlogCover, ReviewReason } from "@/lib/blog/types";
import {
  ACTION_WORD,
  DESCRIBE_MAX,
  REJECT_OPTIONS,
  STATUS_WORD,
  mediumProblem,
  menuOf,
  pageMenuOf,
  rejectProblem,
  rejectReasonsOf,
  teamRecordById,
  type AdminBlog,
  type BlogAction,
  type BlogStatus,
} from "@/lib/admin/blog";
import { cn } from "@/lib/utils";
import { adminHref } from "../nav";
import type { AdminBlogApi } from "./use-admin-blog";

export const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
/** A held button looks held but stays focusable, so its reason is read. */
export const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";

export const BLOG_TITLE = "Blog";
export const BLOG_HREF = adminHref("blog");
export const NEW_BLOG_HREF = `${BLOG_HREF}/new`;
export const blogHref = (id: string) => `${BLOG_HREF}/${encodeURIComponent(id)}`;
export const editBlogHref = (id: string) => `${blogHref(id)}/edit`;

const BROWSER_FULL = "This browser couldn't save that. Free some space and try again.";

// ── Status and marks ─────────────────────────────────────────────────────────

const TONE: Record<BlogStatus, BadgeTone> = {
  featured: "brand",
  approved: "success",
  pending: "warning",
  resubmitted: "info",
  rejected: "error",
  draft: "neutral",
  removed: "neutral",
};

export function StatusBadge({ status }: { status: BlogStatus }) {
  return (
    <Badge tone={TONE[status]} className="gap-2 whitespace-nowrap">
      {STATUS_WORD[status]}
      {status === "featured" && <Icon icon={DiamondIcon} size={16} />}
    </Badge>
  );
}

/** A small mark after a title, its words in the DS tooltip on hover, focus and tap. */
function Mark({ label, icon, className }: { label: string; icon: typeof MediumIcon; className: string }) {
  const { setAnchor, show, hide, node } = useHoverTip(label);
  return (
    <>
      <span
        ref={setAnchor}
        role="img"
        tabIndex={0}
        aria-label={label}
        onPointerEnter={show}
        onPointerLeave={() => hide()}
        onFocus={show}
        onBlur={() => hide(true)}
        onClick={show}
        className={cn("relative inline-flex shrink-0 cursor-default items-center justify-center rounded-md p-1 outline-none focus-visible:ring-2 focus-visible:ring-border-focus", className)}
      >
        <Icon icon={icon} size={20} />
      </span>
      {node}
    </>
  );
}

/** The green check (the writer gave IDEEZA access) and the Medium mark (posted there). */
export function TitleMarks({ b }: { b: AdminBlog }) {
  return (
    <>
      {b.reuse && !b.medium && <Mark label="Authorized for Use" icon={CheckmarkSquare02Icon} className="text-text-success" />}
      {b.medium && <Mark label="Posted on Medium" icon={MediumIcon} className="text-text-primary" />}
    </>
  );
}

// ── Menus ────────────────────────────────────────────────────────────────────

export function ActionMenu({
  b,
  api,
  now,
  onAction,
  page = false,
}: {
  b: AdminBlog;
  api: AdminBlogApi;
  now: number;
  onAction: (a: BlogAction) => void;
  /** The blog page's ⋮ (what its header buttons don't do). */
  page?: boolean;
}) {
  if (!api.store) return null;
  const rows = page ? pageMenuOf(b, api.store, now) : menuOf(b, api.store, now);
  if (!rows.length) return null;
  const items: MenuItem[] = rows.map((m) => ({
    id: m.action,
    label: ACTION_WORD[m.action],
    danger: m.action === "delete",
    disabled: !!m.held,
    hint: m.held ?? undefined,
    onSelect: () => onAction(m.action),
  }));
  return (
    <Menu
      label={`Manage “${b.title}”`}
      items={items}
      align="end"
      trigger={(props) => (
        <IconButton
          {...props}
          type="button"
          hierarchy="ghost"
          size="sm"
          aria-label={`More for “${b.title}”`}
          icon={<Icon icon={MoreVerticalIcon} size={16} />}
          className="max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
        />
      )}
    />
  );
}

// ── The actions, with their questions ────────────────────────────────────────

type Asking =
  | { kind: "delete"; b: AdminBlog }
  | { kind: "feature"; b: AdminBlog }
  | { kind: "medium"; b: AdminBlog }
  | { kind: "posted"; b: AdminBlog }
  | { kind: "failed"; b: AdminBlog; why: string }
  | { kind: "reject"; b: AdminBlog }
  | { kind: "thumbnail"; b: AdminBlog };

/** Every action of a row or a page: `run(b, action)` either acts at once or asks first. */
export function useBlogActions(api: AdminBlogApi, opts: { afterDelete?: (b: AdminBlog) => void } = {}) {
  const router = useRouter();
  const toast = usePostToast();
  const [asking, setAsking] = React.useState<Asking | null>(null);
  const close = () => setAsking(null);

  const say = (text: string, undo: (() => void) | null) => {
    if (!undo) return toast(BROWSER_FULL);
    toast(text, undo);
  };

  const run = (b: AdminBlog, a: BlogAction) => {
    switch (a) {
      case "quick-view":
        return router.push(blogHref(b.id));
      case "website":
        if (b.readSlug) window.open(readHref(b.readSlug), "_blank", "noopener");
        return;
      case "edit":
        return router.push(editBlogHref(b.id));
      case "approve":
        return say(`“${b.title}” approved. It's live on the IDEEZA Blog.`, api.decide(b, "approve", []));
      case "unfeature":
        return say(`“${b.title}” is no longer featured.`, api.feature(null));
      case "feature":
        return setAsking({ kind: "feature", b });
      case "medium":
        return setAsking({ kind: "medium", b });
      case "delete":
        return setAsking({ kind: "delete", b });
      case "reject":
        return setAsking({ kind: "reject", b });
      case "thumbnail":
        return setAsking({ kind: "thumbnail", b });
    }
  };

  const publish = (b: AdminBlog) => {
    const why = mediumProblem(b);
    if (why) return setAsking({ kind: "failed", b, why });
    const undo = api.postToMedium(b);
    if (!undo) return toast(BROWSER_FULL);
    setAsking({ kind: "posted", b });
  };

  const node = (
    <>
      <ConfirmDialog
        open={asking?.kind === "delete"}
        title="Delete Blog?"
        confirmLabel="Yes, Delete"
        icon={Delete02Icon}
        onCancel={close}
        onConfirm={() => {
          if (asking?.kind !== "delete") return;
          const b = asking.b;
          close();
          const undo = api.remove(b.id);
          if (!undo) return toast(BROWSER_FULL);
          // From the blog's own page: the list says it on arrival, with Undo.
          if (opts.afterDelete) return opts.afterDelete(b);
          toast(`“${b.title}” deleted.`, undo);
        }}
      >
        Are you sure you want to delete this blog from your blog list? If you delete it now, it will be permanently deleted from your blog list.
      </ConfirmDialog>

      <FeaturedAlert
        b={asking?.kind === "feature" ? asking.b : null}
        onCancel={close}
        onProceed={(b) => {
          close();
          say(`“${b.title}” is now the featured blog.`, api.feature(b.id));
        }}
      />

      <MediumConfirm b={asking?.kind === "medium" ? asking.b : null} onCancel={close} onProceed={publish} />

      <ResultDialog
        open={asking?.kind === "posted"}
        tone="success"
        title="Published Successfully!"
        onClose={close}
        secondary={{ label: "Back to List", onClick: () => (close(), router.push(BLOG_HREF)) }}
        primary={{
          label: "View Blog",
          onClick: () => {
            const b = asking?.kind === "posted" ? asking.b : null;
            close();
            if (b) router.push(blogHref(b.id));
          },
        }}
      >
        This blog has been successfully published on Medium. You can now view it live on our Medium page.
      </ResultDialog>

      <ResultDialog
        open={asking?.kind === "failed"}
        tone="error"
        title="Publishing Failed"
        onClose={close}
        secondary={{ label: "Back to Blog", onClick: () => {
          const b = asking?.kind === "failed" ? asking.b : null;
          close();
          if (b) router.push(blogHref(b.id));
        } }}
        primary={{
          label: "Try Again",
          danger: true,
          onClick: () => {
            if (asking?.kind === "failed") publish(asking.b);
          },
        }}
      >
        Something went wrong while publishing this blog to Medium. Please try again later or contact an admin if the issue continues.
      </ResultDialog>

      {asking?.kind === "reject" && (
        <RejectDialog
          onCancel={close}
          onSubmit={(reasons) => {
            const b = asking.b;
            const undo = api.decide(b, "reject", reasons);
            if (!undo) return false;
            close();
            toast(`“${b.title}” rejected. The writer reads the reason.`, undo);
            return true;
          }}
        />
      )}

      {asking?.kind === "thumbnail" && <ThumbnailDialog b={asking.b} api={api} onClose={close} />}
    </>
  );

  return { run, node };
}

/** The panel's dialog foot: the way out, then the action, on the right; a held action's reason under them. */
function Foot({ children, held, heldId, loud }: { children: React.ReactNode; held?: string | null; heldId?: string; loud?: boolean }) {
  return (
    <div className="flex w-full flex-col items-end gap-3">
      <div className="ml-auto flex flex-wrap items-center justify-end gap-6">{children}</div>
      {held && (
        <span id={heldId} role={loud ? "alert" : undefined} className={cn("text-sm leading-sm", loud ? "text-text-error" : "text-text-secondary")}>
          {held}
        </span>
      )}
    </div>
  );
}

/** The Figma's Featured Alert: the warning in a tinted box, Cancel · Yes, Proceed. */
function FeaturedAlert({ b, onCancel, onProceed }: { b: AdminBlog | null; onCancel: () => void; onProceed: (b: AdminBlog) => void }) {
  const ids = React.useId();
  return (
    <ModalFrame
      open={!!b}
      onClose={onCancel}
      title="Featured Alert"
      describedBy={`${ids}-warn`}
      size="xs"
      sheet
      icon={<IntentBadge tone="primary" icon={Alert02Icon} />}
      bodyContinuesHeader
      footer={
        <Foot>
          <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onCancel}>
            Cancel
          </Button>
          <Button type="button" hierarchy="primary" size="md" className={TAP} onClick={() => b && onProceed(b)}>
            Yes, Proceed
          </Button>
        </Foot>
      }
    >
      <div id={`${ids}-warn`}>
        <Banner tone="info">
          Warning: If you feature this blog, your previously featured blog will be unfeatured, and it can&apos;t be changed for 24 hours. Are you sure you want to proceed?
        </Banner>
      </div>
    </ModalFrame>
  );
}

/** Confirm Before Publishing: Yes, Proceed waits for the declaration. */
function MediumConfirm({ b, onCancel, onProceed }: { b: AdminBlog | null; onCancel: () => void; onProceed: (b: AdminBlog) => void }) {
  const [ticked, setTicked] = React.useState(false);
  const [tried, setTried] = React.useState(false);
  const ids = React.useId();
  const [seen, setSeen] = React.useState<string | null>(null);
  if ((b?.id ?? null) !== seen) {
    setSeen(b?.id ?? null);
    setTicked(false);
    setTried(false);
  }
  const held = ticked ? null : "Tick the declaration first.";
  return (
    <ModalFrame
      open={!!b}
      onClose={onCancel}
      title="Confirm Before Publishing"
      size="xs"
      sheet
      footer={
        <Foot held={held} heldId={`${ids}-held`} loud={tried}>
          <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onCancel}>
            Cancel
          </Button>
          <Button
            type="button"
            hierarchy="primary"
            size="md"
            className={cn(TAP, HELD)}
            aria-disabled={!!held || undefined}
            aria-describedby={held ? `${ids}-held` : undefined}
            onClick={() => {
              if (held) return setTried(true);
              if (b) onProceed(b);
            }}
          >
            Yes, Proceed
          </Button>
        </Foot>
      }
    >
      <CheckRow checked={ticked} onChange={setTicked} label="I declare that I have verified and approved this blog for external publishing on Medium." />
    </ModalFrame>
  );
}

function ResultDialog({
  open,
  tone,
  title,
  children,
  onClose,
  secondary,
  primary,
}: {
  open: boolean;
  tone: "success" | "error";
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  secondary: { label: string; onClick: () => void };
  primary: { label: string; onClick: () => void; danger?: boolean };
}) {
  const ids = React.useId();
  return (
    <ModalFrame
      open={open}
      onClose={onClose}
      title={title}
      describedBy={`${ids}-body`}
      size="xs"
      sheet
      icon={tone === "success" ? <IntentBadge tone="primary" icon={CheckmarkCircle02Icon} /> : <IntentBadge tone="danger" icon={Alert02Icon} />}
      bodyContinuesHeader
      footer={
        <Foot>
          <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={secondary.onClick}>
            {secondary.label}
          </Button>
          <Button type="button" hierarchy={primary.danger ? "danger" : "primary"} size="md" className={TAP} onClick={primary.onClick}>
            {primary.label}
          </Button>
        </Foot>
      }
    >
      <p id={`${ids}-body`} className="m-0 text-md leading-md text-text-secondary">
        {children}
      </p>
    </ModalFrame>
  );
}

/** The Figma's Rejected Reason: Select Reason, Describe Reason, No · Submit. Submit is held, with why,
 *  until a reason is picked (and described, for Other). */
function RejectDialog({ onCancel, onSubmit }: { onCancel: () => void; onSubmit: (reasons: ReviewReason[]) => boolean }) {
  const [pick, setPick] = React.useState<string | null>(null);
  const [describe, setDescribe] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const ids = React.useId();
  const problem = rejectProblem(pick, describe);
  const pickProblem = tried && !pick ? "Select a reason." : null;
  const describeProblem = tried && pick && problem ? problem : null;
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    const reasons = rejectReasonsOf(pick, describe);
    if (!reasons) {
      document.getElementById(pick ? `${ids}-describe` : `${ids}-pick`)?.focus();
      return;
    }
    setFailed(!onSubmit(reasons));
  };
  return (
    <ModalFrame
      open
      onClose={onCancel}
      title="Rejected Reason"
      size="sm"
      sheet
      footer={
        <Foot held={tried ? null : problem} heldId={`${ids}-held`}>
          <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onCancel}>
            No
          </Button>
          <Button
            type="submit"
            form={`${ids}-form`}
            hierarchy="primary"
            size="md"
            className={cn(TAP, HELD)}
            aria-disabled={!!problem || undefined}
            aria-describedby={problem && !tried ? `${ids}-held` : undefined}
          >
            Submit
          </Button>
        </Foot>
      }
    >
      <form id={`${ids}-form`} onSubmit={submit} noValidate className="flex flex-col gap-10">
        <Field label="Select Reason" htmlFor={`${ids}-pick`}>
          <SelectMenu<string>
            id={`${ids}-pick`}
            ariaLabel="Select Reason"
            placeholder="Select Reason"
            value={pick}
            options={REJECT_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
            error={pickProblem ?? undefined}
            onChange={(v) => setPick(v)}
          />
        </Field>
        <Field label="Describe Reason" htmlFor={`${ids}-describe`} error={describeProblem} errorId={`${ids}-error`}>
          <Textarea
            id={`${ids}-describe`}
            value={describe}
            onValueChange={setDescribe}
            rows={5}
            maxLength={DESCRIBE_MAX}
            invalid={!!describeProblem}
            aria-describedby={describeProblem ? `${ids}-error` : undefined}
          />
        </Field>
        {failed && <Banner tone="error">{BROWSER_FULL}</Banner>}
      </form>
    </ModalFrame>
  );
}

/** Change Thumbnail (a team blog): the blog's own images or an upload, then Update. */
function ThumbnailDialog({ b, api, onClose }: { b: AdminBlog; api: AdminBlogApi; onClose: () => void }) {
  const toast = usePostToast();
  const ids = React.useId();
  const rec = api.store ? teamRecordById(api.store, b.id) : null;
  const [cover, setCover] = React.useState<BlogCover | null>(rec?.cover ?? null);
  const images = React.useMemo(() => (rec ? imagesOf(rec.doc) : []), [rec]);
  const held = cover ? null : "Choose or upload a thumbnail.";
  if (!rec) return null;
  return (
    <ModalFrame
      open
      onClose={onClose}
      title="Change Thumbnail"
      size="md"
      sheet
      footer={
        <Foot held={held} heldId={`${ids}-held`}>
            <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="button"
              hierarchy="primary"
              size="md"
              className={cn(TAP, HELD)}
              aria-disabled={!!held || undefined}
              aria-describedby={held ? `${ids}-held` : undefined}
              onClick={() => {
                if (held || !cover) return;
                const undo = api.save({ ...rec, cover, updatedAt: Date.now() });
                onClose();
                if (!undo) return toast(BROWSER_FULL);
                toast("Thumbnail changed.", undo);
              }}
            >
              Update
            </Button>
        </Foot>
      }
    >
      <CoverPicker articleId={b.id} value={cover} onChange={setCover} images={images} idPrefix={ids} showLegend={false} />
    </ModalFrame>
  );
}

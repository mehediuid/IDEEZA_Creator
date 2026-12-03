"use client";

// ProjectCard — the grid unit. The image IS the card: a clean full-bleed
// thumbnail, with the title + quick actions revealed on hover/focus (and always
// present on touch). Everything else (description, tags, comments, follow)
// lives in the project detail view.
//
// Accessibility notes:
//   • The thumbnail's click target is a stretched <Link> (a SIBLING of the
//     quick-action <button>s, never their parent — nesting buttons in an
//     anchor is invalid and would trap them). The buttons sit above the link
//     (higher z) so they're separately clickable + focusable.
//   • The overlay is revealed on group-hover, group-focus-within AND on any
//     no-hover (touch) device — never hover-only.
//   • Reduced motion disables the fade.

import * as React from "react";
import Link from "next/link";
import { PersonName } from "@/components/profile/person-name";
import { useRouter } from "next/navigation";
import {
  FavouriteIcon,
  ViewIcon,
  Comment01Icon,
  Bookmark02Icon,
  BookmarkCheck02Icon,
} from "@hugeicons/core-free-icons";
import { Icon, type IconValue } from "@/components/dashboard/icon";
import { MintedBadge } from "./minted-badge";
import { formatCount, type Project } from "@/lib/feed";
import { useCommentCount } from "@/lib/innovations/comments-store";
import { countsOf, useReactions } from "@/lib/innovations/reactions";
import { sampleSeedOf } from "@/lib/innovations/sample-posts";
import { postIdOfSample } from "@/lib/innovations/slug";

export function ProjectCard({ project }: { project: Project }) {
  const router = useRouter();
  const detailHref = `/innovations/${project.slug}`;

  const [imgOk, setImgOk] = React.useState(true);
  // The same reactions and comment count the post reads (plan P1), so card and post agree.
  const postId = postIdOfSample(project.id);
  const { reactions, toggle } = useReactions();
  const { appreciated, appreciations, saved, views } = countsOf(reactions, postId, project);
  const comments = useCommentCount(postId, sampleSeedOf(postId));

  const toggleAppreciate = () => toggle("appreciated", postId);
  const toggleSave = () => toggle("saved", postId);

  const openComments = () => router.push(`${detailHref}?focus=comments`);

  return (
    <article data-tour="feed-card" className="flex flex-col gap-5">
      <div className="group/thumb relative aspect-[4/3] overflow-hidden rounded-xl bg-bg-surface-raised">
        {/* thumbnail image or fallback gradient */}
        {project.image && imgOk ? (
          <img
            src={project.image}
            alt={project.title}
            loading="lazy"
            decoding="async"
            onError={() => setImgOk(false)}
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-slower ease-decelerate group-hover/thumb:scale-105 motion-reduce:transition-none"
          />
        ) : (
          <div
            className="absolute inset-0"
            style={{ background: project.gradient }}
            aria-hidden
          />
        )}

        {project.minted && (
          <div className="pointer-events-none absolute left-5 top-5 z-sticky">
            <MintedBadge />
          </div>
        )}

        {/* stretched link → project detail */}
        <Link
          href={detailHref}
          aria-label={`Open project ${project.title} by ${project.creator.name}`}
          className="absolute inset-0 z-base rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus"
        />

        {/* hover / focus / touch overlay */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-sticky flex items-center gap-6 bg-gradient-to-t from-[color:color-mix(in_srgb,var(--color-bg-overlay)_calc(var(--opacity-overlay)*100%),transparent)] via-[color:color-mix(in_srgb,var(--color-bg-overlay)_calc(var(--opacity-disabled)*100%),transparent)] to-transparent px-6 pb-6 pt-16 opacity-0 transition-opacity duration-fast ease-standard group-hover/thumb:opacity-100 group-focus-within/thumb:opacity-100 [@media(hover:none)]:opacity-100 motion-reduce:transition-none">
          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-text-on-brand">
            {project.title}
          </span>
          <div className="pointer-events-auto flex items-center gap-3">
            <QuickAction
              icon={Comment01Icon}
              label={`Comment on ${project.title}`}
              onClick={openComments}
            />
            <QuickAction
              icon={saved ? BookmarkCheck02Icon : Bookmark02Icon}
              label={saved ? `Remove ${project.title} from saved` : `Save ${project.title}`}
              active={saved}
              onClick={toggleSave}
            />
            <QuickAction
              icon={FavouriteIcon}
              label={
                appreciated
                  ? `Remove appreciation from ${project.title}`
                  : `Appreciate ${project.title}`
              }
              active={appreciated}
              onClick={toggleAppreciate}
            />
          </div>
        </div>
      </div>

      {/* meta row — always visible, outside the link */}
      <div className="flex items-center justify-between gap-5">
        <div className="flex min-w-0 items-center gap-4">
          <span
            aria-hidden
            className="inline-flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full text-2xs font-bold text-text-on-brand"
            style={{ background: project.creator.color }}
          >
            {project.creator.initials}
          </span>
          <PersonName id={project.creator.id} from="innovations" tone="secondary" className="truncate text-sm font-medium">
            {project.creator.name}
          </PersonName>
          {project.creator.pro && (
            <span className="shrink-0 rounded-sm border border-border px-2 py-1 text-2xs font-bold uppercase leading-2xs tracking-wide text-text-tertiary">
              Pro
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-6 text-2xs font-medium tabular-nums">
          <span
            className={`inline-flex items-center gap-2 ${appreciated ? "text-text-brand" : "text-text-tertiary"}`}
            title={`${appreciations} appreciations`}
          >
            <Icon icon={FavouriteIcon} size={12} strokeWidth={appreciated ? 2 : 1.6} />
            {formatCount(appreciations)}
          </span>
          <span
            className="inline-flex items-center gap-2 text-text-tertiary"
            title={`${views} views`}
          >
            <Icon icon={ViewIcon} size={12} strokeWidth={1.6} />
            {formatCount(views)}
          </span>
          {comments ? (
            <span
              className="inline-flex items-center gap-2 text-text-tertiary"
              title={`${comments} ${comments === 1 ? "comment" : "comments"}`}
            >
              <Icon icon={Comment01Icon} size={12} strokeWidth={1.6} />
              {formatCount(comments)}
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function QuickAction({
  icon,
  label,
  active,
  onClick,
}: {
  icon: IconValue;
  label: string;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      className={`inline-flex h-[28px] w-[28px] items-center justify-center rounded-full outline-none transition-colors duration-fast focus-visible:ring-2 focus-visible:ring-[color:var(--color-icon-on-brand)] motion-reduce:transition-none ${active ? "bg-bg-brand text-[var(--color-icon-on-brand)]" : "bg-[color-mix(in_srgb,var(--color-bg-overlay)_calc(var(--opacity-muted)*100%),transparent)] text-[var(--color-icon-on-brand)] hover:bg-[color-mix(in_srgb,var(--color-bg-overlay)_calc(var(--opacity-overlay)*100%),transparent)]"}`}
    >
      <Icon icon={icon} size={14} strokeWidth={active ? 2 : 1.7} />
    </button>
  );
}

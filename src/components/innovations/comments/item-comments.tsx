"use client";

// Comments on a project's and a product's own pages (gap 6, owner
// 2026-12-13): the Innovations post's DS M100 Comments (post-comments.tsx),
// as its own "Comments" section at the end of the main column, the way the
// post page places it. One thread per project, one per product
// (lib/innovations/threads.ts): a project's thread is its post's, so the post,
// the project page and its Explore marketplace page show the same comments; a
// product's is its own, the same on its page wherever it opens.
//
// - The maker hides and deletes on their own project or product, as on their
//   post (`owner`); everyone else comments, replies, appreciates a comment and
//   reports one, as on the post.
// - A project only its maker can see (a Draft, or kept Private, and not
//   shared on Innovations) has no comments: there is nobody to talk to.
// - Every page section gets the post page's toast for "Comment posted",
//   "Comment deleted · Undo" and "Link copied".

import * as React from "react";
import { ME } from "@/lib/innovations/people";
import { mineSlugOf, postHref, postProductHref } from "@/lib/innovations/slug";
import { productThreadId, projectThreadId, threadOpenFor } from "@/lib/innovations/threads";
import type { InnovationPost, PostPerson } from "@/lib/innovations/types";
import { ME_ID } from "@/lib/innovations/types";
import type { CommentSeed } from "@/lib/innovations/comments-store";
import type { Viewer } from "@/lib/manual/permissions";
import type { ManualProject } from "@/lib/manual/projects";
import type { ProjectView } from "@/lib/manual/project-read";
import { cn } from "@/lib/utils";
import { PostToastProvider } from "../toast";
import { PostComments } from "./post-comments";

const NO_SEED: CommentSeed = () => [];

/** The section's frame: set apart from the tabs above by a hairline, as a section of its own. A page
 *  whose main column isn't a spaced column (the project shell, a sample's page) adds `AFTER_TABS`. */
/** `relative`: the composer's screen-reader-only label, note and file input are absolutely placed; without a
 *  positioned box here they escape the page's scroll box and make the whole window scroll. */
const SECTION = "relative min-w-0 border-t border-solid border-border pt-12 [&_#comments]:scroll-mt-10";
export const AFTER_TABS = "mt-16";

export function ItemComments({
  threadId,
  creator,
  owner,
  seed = NO_SEED,
  linkPath,
  about,
  className,
}: {
  threadId: string;
  creator: PostPerson;
  /** The maker on their own project or product: Hide and Delete on others' comments. */
  owner: boolean;
  seed?: CommentSeed;
  /** Where "Copy link" points before `#comment-<id>`. */
  linkPath: string;
  about: "project" | "product";
  className?: string;
}) {
  const subject = React.useMemo(() => ({ id: threadId, creator }), [threadId, creator]);
  return (
    <PostToastProvider>
      <div data-thread={threadId} className={cn(SECTION, className)}>
        <PostComments key={threadId} post={subject} owner={owner} seed={seed} focusComposer={false} linkPath={linkPath} about={about} />
      </div>
    </PostToastProvider>
  );
}

/** Where a visitor can open the project: its Explore marketplace page, its post, else its own page. */
function projectLinkOf(project: ManualProject, viewer: Viewer): string {
  if (viewer.kind === "demo-buyer") return `/marketplace/${project.id}`;
  if (typeof project.showcasedAt === "number") return postHref(mineSlugOf(project));
  return `/projects/${project.id}`;
}

/** The project page's and its Explore marketplace page's Comments: the project's thread, the post's. */
export function ProjectComments({ project, view, viewer }: { project: ManualProject; view: ProjectView; viewer: Viewer }) {
  if (!threadOpenFor(view.summary.status, typeof project.showcasedAt === "number")) return null;
  return (
    <ItemComments
      threadId={projectThreadId(project.id)}
      creator={ME}
      owner={viewer.kind === "local-owner"}
      linkPath={projectLinkOf(project, viewer)}
      about="project"
      className={AFTER_TABS}
    />
  );
}

/** A product page's Comments, in each of its contexts: the product's own thread. On the maker's
 *  own post ("post") the maker is the owner, as on the post. */
export function ProductComments({
  project,
  view,
  viewer,
  productId,
  context,
}: {
  project: ManualProject;
  view: ProjectView;
  viewer: Viewer;
  productId: string;
  context: "project" | "market" | "post";
}) {
  if (!threadOpenFor(view.summary.status, typeof project.showcasedAt === "number")) return null;
  const linkPath =
    context === "market"
      ? `/marketplace/${project.id}/products/${productId}`
      : context === "post"
        ? postProductHref(mineSlugOf(project), productId)
        : `/projects/${project.id}/products/${productId}`;
  return (
    <ItemComments
      threadId={productThreadId(projectThreadId(project.id), productId)}
      creator={ME}
      owner={context === "post" || viewer.kind === "local-owner"}
      linkPath={linkPath}
      about="product"
    />
  );
}

/** A sample's product, on its post or its Explore marketplace page: the product's own thread. */
export function SampleProductComments({ post, productId, linkPath }: { post: InnovationPost; productId: string; linkPath: string }) {
  return (
    <ItemComments
      threadId={productThreadId(post.id, productId)}
      creator={post.creator}
      owner={post.creator.id === ME_ID}
      linkPath={linkPath}
      about="product"
    />
  );
}

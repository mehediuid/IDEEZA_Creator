"use client";

// A blog as the IDEEZA team reads it (Figma Super Admin V2 › Blog › Blog Preview b11 and Blog Details
// b12–b20), drawn the way News & Update draws an update (news/news-reader.tsx), which is the creator
// blog's own reader: one card, a top row over a rule (breadcrumb and the page's buttons), then the text
// column — the writer with "n min read • day" (and the page's ⋮ after it), the title (the page's only
// H1), the cover, the body (the blog's own ArticleBody) — and from a 1024 px card the Figma's right
// column: the status, Category, On this page (following the scroll) and the topics, split by rules.
// In one column the status and category sit over the title and On this page folds under the cover.
// Featured (b14) puts the writer row above the title, as drawn.

import * as React from "react";
import { Avatar, Badge, Tag } from "@/components/ideeza";
import { NARROW_WITH_RAIL } from "@/components/ideeza/page";
import { CoverImage } from "@/components/blog/cover-image";
import { ArticleBody } from "@/components/blog/article/article-body";
import { ContentsDisclosure, ContentsList, useScrollSpy } from "@/components/blog/article/on-this-page";
import { headingsOf, isEmptyDoc, readingMinutes } from "@/lib/blog/doc";
import type { BlogCover, BlogDoc } from "@/lib/blog/types";
import { categoryWord, type BlogPerson, type BlogStatus } from "@/lib/admin/blog";
import { cn } from "@/lib/utils";
import { StatusBadge } from "./blog-parts";

export const BLOG_CARD =
  "flex min-w-0 flex-col rounded-2xl border border-solid border-border-subtle bg-bg-surface px-8 py-8 [@container(min-width:640px)]:px-12 [@container(min-width:640px)]:py-10";
/** The card's top row (breadcrumb, then the page's buttons); the Details page draws a rule under it. */
export const BLOG_TOP_ROW = "flex min-h-[40px] flex-wrap items-center justify-between gap-x-8 gap-y-4";
export const TOP_RULE = "border-0 border-b border-solid border-border-subtle pb-8";
const COLUMNS = cn(NARROW_WITH_RAIL, "max-w-[var(--layout-content-narrow)] [@container(min-width:1024px)]:max-w-none");
const WIDE_ONLY = "hidden [@container(min-width:1024px)]:flex";
const NARROW_ONLY = "[@container(min-width:1024px)]:hidden";
const RAIL = "flex min-w-0 flex-col [&>*+*]:mt-10 [&>*+*]:border-0 [&>*+*]:border-t [&>*+*]:border-solid [&>*+*]:border-border-subtle [&>*+*]:pt-10";
const RAIL_LABEL = "m-0 text-md font-semibold leading-md text-text-primary";

export type BlogReading = {
  title: string;
  categoryId: string | null;
  writer: BlogPerson;
  /** "28-Aug-2025", or null in the editor's preview (not published yet). */
  day: string | null;
  doc: BlogDoc;
  cover: BlogCover | null;
  /** A sample's picture (its project's), when it has no cover of its own. */
  picture: string | null;
  topics: readonly string[];
  status: BlogStatus | null;
};

export function BlogReader({
  post,
  header,
  menu,
  before,
}: {
  post: BlogReading;
  header: React.ReactNode;
  /** The page's ⋮, after the read time (b13–b20). */
  menu?: React.ReactNode;
  /** Over the card: the Reject Reason panel (b15, b16). */
  before?: React.ReactNode;
}) {
  const headings = React.useMemo(() => headingsOf(post.doc), [post.doc]);
  const anchors = React.useMemo(() => headings.map((h) => h.anchor), [headings]);
  const endRef = React.useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useScrollSpy(anchors, endRef);
  const titleId = React.useId();
  const railId = React.useId();
  const empty = isEmptyDoc(post.doc);
  const minutes = empty ? null : readingMinutes(post.doc);
  const contents = headings.length >= 2;
  const category = categoryWord(post.categoryId);
  const meta = [minutes !== null ? `${minutes} min read` : null, post.day].filter(Boolean).join(" • ");

  const writerRow = (
    <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
      <span className="inline-flex min-w-0 items-center gap-4">
        <Avatar initials={post.writer.initials} color={post.writer.color} size="xs" />
        <span className="min-w-0 truncate text-md font-semibold leading-md text-text-secondary">{post.writer.name}</span>
        <span className="sr-only">, {post.writer.kind}</span>
      </span>
      <span className="flex items-center gap-4">
        {meta && (
          <span className="flex items-center gap-3 text-sm leading-sm text-text-secondary">
            <span aria-hidden className="size-8 shrink-0 rounded-full bg-bg-brand-subtle" />
            {meta}
          </span>
        )}
        {menu}
      </span>
    </div>
  );
  const featured = post.status === "featured";

  return (
    <div className="flex flex-col gap-8">
      {before}
      <div className={BLOG_CARD}>
        <div className={cn(BLOG_TOP_ROW, TOP_RULE)}>{header}</div>
        <div className={cn(COLUMNS, "pt-12")}>
          <article aria-labelledby={titleId} className="flex w-full min-w-0 flex-col gap-12">
            <header className="flex flex-col gap-8">
              {/* One column: the right column's status and category come first. */}
              {(post.status || category) && (
                <div className={cn(NARROW_ONLY, "flex flex-wrap items-center gap-4")}>
                  {post.status && <StatusBadge status={post.status} />}
                  {category && <Badge tone="brand">{category}</Badge>}
                </div>
              )}
              {featured && writerRow}
              <h1 id={titleId} className="m-0 break-words text-4xl font-semibold leading-4xl tracking-near text-text-primary max-md:leading-3xl">
                {post.title.trim() || "Untitled blog"}
              </h1>
              {!featured && writerRow}
            </header>
            {post.cover ? (
              <CoverImage cover={post.cover} className="rounded-2xl border border-solid border-border-subtle" />
            ) : post.picture ? (
              <div className="relative aspect-[3/2] w-full overflow-hidden rounded-2xl border border-solid border-border-subtle bg-bg-subtle">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={post.picture} alt="" className="size-full object-cover" />
              </div>
            ) : null}
            {contents && (
              <div className={NARROW_ONLY}>
                <ContentsDisclosure headings={headings} current={current} onGo={setCurrent} />
              </div>
            )}
            <div className="mt-4">{empty ? <p className="m-0 text-lg leading-lg text-text-secondary">Nothing written yet.</p> : <ArticleBody doc={post.doc} />}</div>
          </article>

          <div className="top-12 min-w-0 [@container(min-width:1024px)]:sticky">
            <aside aria-labelledby={railId} className="min-w-0">
              <h2 id={railId} className="sr-only">
                About this blog
              </h2>
              <div className={RAIL}>
                {post.status && (
                  <div className={cn(WIDE_ONLY, "flex-col items-start")}>
                    <StatusBadge status={post.status} />
                  </div>
                )}
                {category && (
                  <section className={cn(WIDE_ONLY, "flex-col items-start gap-4")}>
                    <h3 className={RAIL_LABEL}>Category</h3>
                    <Badge tone="brand">{category}</Badge>
                  </section>
                )}
                {contents && (
                  <div className={cn(WIDE_ONLY, "flex-col")}>
                    <ContentsList headings={headings} current={current} onGo={setCurrent} />
                  </div>
                )}
                {post.topics.length > 0 && (
                  <section aria-label="Topics" className="flex flex-wrap items-center gap-3">
                    {post.topics.map((t) => (
                      <Tag key={t} size="md">
                        {t}
                      </Tag>
                    ))}
                  </section>
                )}
              </div>
            </aside>
          </div>
        </div>
        <div ref={endRef} aria-hidden className="h-px" />
      </div>
    </div>
  );
}

"use client";

// An update as investors read it (Figma Super Admin V2 › News & Update › Blog Preview and Blog Details),
// drawn the way the creator blog's reader draws a blog (article-reader.tsx): one card on the page, a top
// row over a rule (the breadcrumb and the page's own buttons), then the category chip with the date on
// the right (the Figma's "Date Posted"), the writer with "● n min read", the title (the page's only H1),
// the page's notice, the cover when there is one, and the body — the blog's own ArticleBody — in the
// narrow column; beside it from a 1024 px page container a sticky rail with "On this page" (the blog's
// ContentsList, following the scroll), the topics and the tag link. In one column "On this page" folds
// under the cover and the rail follows the update. The Figma's like / comment pill is left out: these
// updates have no likes or comments. Both the post's page and the editor's preview draw it.

import * as React from "react";
import { Link01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { AvatarLabelGroup, Badge, Tag, linkVariants } from "@/components/ideeza";
import { NARROW_WITH_RAIL } from "@/components/ideeza/page";
import { CoverImage } from "@/components/blog/cover-image";
import { ArticleBody } from "@/components/blog/article/article-body";
import { ContentsDisclosure, ContentsList, useScrollSpy } from "@/components/blog/article/on-this-page";
import { useStickyTop } from "@/components/innovations/post-bits";
import { headingsOf, isEmptyDoc, readingMinutes } from "@/lib/blog/doc";
import { CATEGORY_WORD, OWNER_WORD, linkWords, type NewsCategory, type Owner } from "@/lib/admin/investor-news";
import type { BlogCover, BlogDoc } from "@/lib/blog/types";
import { cn } from "@/lib/utils";

/** The blog reader's white card on the grey page. */
export const NEWS_CARD =
  "flex min-w-0 flex-col rounded-2xl border border-solid border-border-subtle bg-bg-surface px-8 py-8 [@container(min-width:640px)]:px-12 [@container(min-width:640px)]:py-10";
/** The card's top row: the breadcrumb and the page's buttons, over a rule. */
export const NEWS_TOP_ROW = "flex min-h-[40px] flex-wrap items-center justify-between gap-x-8 gap-y-4 border-0 border-b border-solid border-border-subtle pb-8";
const COLUMNS = cn(NARROW_WITH_RAIL, "max-w-[var(--layout-content-narrow)] [@container(min-width:1024px)]:max-w-none");
const WIDE_ONLY = "hidden [@container(min-width:1024px)]:flex";
const NARROW_ONLY = "[@container(min-width:1024px)]:hidden";
const RAIL = "flex min-w-0 flex-col [&>*+*]:mt-10 [&>*+*]:border-0 [&>*+*]:border-t [&>*+*]:border-solid [&>*+*]:border-border-subtle [&>*+*]:pt-10";
const RAIL_LABEL = "text-md font-semibold leading-md text-text-primary";

export type NewsReading = {
  title: string;
  category: NewsCategory | null;
  writer: Owner;
  /** "Posted 17 Dec 2026 · Updated 18 Dec 2026", or the preview's "Not published yet". */
  dateLine: string;
  doc: BlogDoc;
  cover: BlogCover | null;
  topics: readonly string[];
  /** An ideeza.com address in its https form. */
  tagLink: string | null;
};

export function NewsReader({ post, header, notice }: { post: NewsReading; header: React.ReactNode; notice?: React.ReactNode }) {
  const headings = React.useMemo(() => headingsOf(post.doc), [post.doc]);
  const anchors = React.useMemo(() => headings.map((h) => h.anchor), [headings]);
  const endRef = React.useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useScrollSpy(anchors, endRef);
  const { ref: railRef, top: railTop } = useStickyTop(24);
  const titleId = React.useId();
  const railId = React.useId();
  const empty = isEmptyDoc(post.doc);
  const minutes = empty ? null : readingMinutes(post.doc);
  const contents = headings.length >= 2;

  return (
    <div className={NEWS_CARD}>
      <div className={NEWS_TOP_ROW}>{header}</div>
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 pt-10">
        {post.category ? (
          <Badge tone="brand" className="gap-2 px-4 py-2 text-sm leading-xs">
            {CATEGORY_WORD[post.category]}
          </Badge>
        ) : (
          <span className="text-sm leading-sm text-text-secondary">No category yet</span>
        )}
        <p className="m-0 text-md leading-md text-text-secondary">{post.dateLine}</p>
      </div>
      <div className={cn(COLUMNS, "pt-12")}>
        <article aria-labelledby={titleId} className="flex w-full min-w-0 flex-col gap-12">
          <header className="flex flex-col gap-8">
            <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
              <AvatarLabelGroup initials={post.writer === "super" ? "SA" : "AD"} name={OWNER_WORD[post.writer]} supporting="IDEEZA" size="sm" />
              {minutes !== null && (
                <p className="m-0 flex items-center gap-3 text-sm leading-sm text-text-secondary">
                  {/* The Figma's dot before the read time. */}
                  <span aria-hidden className="size-[8px] shrink-0 rounded-full bg-bg-brand" />
                  {minutes} min read
                </p>
              )}
            </div>
            <h1 id={titleId} className="m-0 text-4xl font-semibold leading-4xl tracking-near text-text-primary [overflow-wrap:anywhere] max-md:leading-3xl">
              {post.title.trim() || "Untitled update"}
            </h1>
          </header>
          {notice}
          {post.cover && <CoverImage cover={post.cover} className="rounded-2xl border border-solid border-border-subtle" />}
          {contents && (
            <div className={NARROW_ONLY}>
              <ContentsDisclosure headings={headings} current={current} onGo={setCurrent} />
            </div>
          )}
          <div className="mt-4">{empty ? <p className="m-0 text-lg leading-lg text-text-secondary">Nothing written yet.</p> : <ArticleBody doc={post.doc} />}</div>
        </article>

        {/* The offset is measured (useStickyTop), so it is data on the element. */}
        <div ref={railRef} style={{ top: railTop }} className="min-w-0 [@container(min-width:1024px)]:sticky">
          <aside aria-labelledby={railId} className="min-w-0">
            <h2 id={railId} className="sr-only">
              About this update
            </h2>
            <div className={RAIL}>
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
              {post.tagLink && (
                <section className="flex flex-col gap-4">
                  <h3 className={RAIL_LABEL}>Tag link</h3>
                  <a
                    href={post.tagLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(linkVariants({ color: "brand", size: "md" }), "inline-flex w-fit items-center gap-2 [overflow-wrap:anywhere] [@media(pointer:coarse)]:min-h-[var(--touch-min)]")}
                  >
                    <Icon icon={Link01Icon} size={16} />
                    {linkWords(post.tagLink)}
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                </section>
              )}
            </div>
          </aside>
        </div>
      </div>
      {/* The foot of the page: in view, the reader can scroll no further. */}
      <div ref={endRef} aria-hidden className="h-px" />
    </div>
  );
}

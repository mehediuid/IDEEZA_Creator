"use client";

// A story as readers see it (Figma Super Admin V2 › Success Story, frames 14 "Preview to Publish" and 15
// "Story details and View"), drawn the way the creator blog's reader and Investor › News & Update draw a
// written page: one card on the page, its top row (the breadcrumb and Close Preview / Close View), then
// the topics with "Date Posted" on the right (the Figma's places), the creator the story is about with
// "● n min read", the title (the page's only H1), the thumbnail, and the body — the blog's own ArticleBody —
// in the narrow column; beside it from a 1024 px page a sticky rail with "On this page" and the topics.
// The Figma's "Nick Rough" is the creator the story is about (IDEEZA when it is about none); the creator
// panel's top bar of those frames is the Super Admin panel's own.

import * as React from "react";
import { AvatarLabelGroup, Badge, Tag } from "@/components/ideeza";
import { NARROW_WITH_RAIL } from "@/components/ideeza/page";
import { CoverImage } from "@/components/blog/cover-image";
import { ArticleBody } from "@/components/blog/article/article-body";
import { ContentsDisclosure, ContentsList, useScrollSpy } from "@/components/blog/article/on-this-page";
import { useStickyTop } from "@/components/innovations/post-bits";
import { headingsOf, isEmptyDoc, readingMinutes } from "@/lib/blog/doc";
import type { AdminPerson } from "@/lib/admin/projects";
import type { BlogCover, BlogDoc } from "@/lib/blog/types";
import { cn } from "@/lib/utils";
import { NEWS_CARD } from "../news/news-reader";

export const STORY_CARD = NEWS_CARD;
/** The card's top row: the breadcrumb and the page's own buttons (the Figma draws no rule under it). */
export const STORY_TOP_ROW = "flex min-h-20 flex-wrap items-center justify-between gap-x-8 gap-y-4";
const COLUMNS = cn(NARROW_WITH_RAIL, "max-w-[var(--layout-content-narrow)] [@container(min-width:1024px)]:max-w-none");
const WIDE_ONLY = "hidden [@container(min-width:1024px)]:flex";
const NARROW_ONLY = "[@container(min-width:1024px)]:hidden";
const RAIL = "flex min-w-0 flex-col gap-12";

export type StoryReading = {
  title: string;
  /** The creator the story is about. */
  person: AdminPerson | null;
  /** "Date posted: 24-Apr-2024", or the preview's "Not published yet". */
  dateLine: string;
  doc: BlogDoc;
  cover: BlogCover | null;
  picture: string | null;
  topics: readonly string[];
};

export function StoryReader({ story, header }: { story: StoryReading; header: React.ReactNode }) {
  const headings = React.useMemo(() => headingsOf(story.doc), [story.doc]);
  const anchors = React.useMemo(() => headings.map((h) => h.anchor), [headings]);
  const endRef = React.useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useScrollSpy(anchors, endRef);
  const { ref: railRef, top: railTop } = useStickyTop(24);
  const titleId = React.useId();
  const railId = React.useId();
  const empty = isEmptyDoc(story.doc);
  const minutes = empty ? null : readingMinutes(story.doc);
  const contents = headings.length >= 2;
  const person = story.person;

  return (
    <div className={STORY_CARD}>
      <div className={STORY_TOP_ROW}>{header}</div>
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 pt-10">
        <div className="flex min-w-0 flex-wrap items-center gap-4">
          {story.topics.map((t) => (
            <Badge key={t} tone="brand">
              {t}
            </Badge>
          ))}
        </div>
        <p className="m-0 text-md leading-md text-text-primary">{story.dateLine}</p>
      </div>
      <div className={cn(COLUMNS, "pt-12")}>
        <article aria-labelledby={titleId} className="flex w-full min-w-0 flex-col gap-12">
          <header className="flex flex-col gap-8">
            <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
              {person ? (
                <AvatarLabelGroup initials={person.initials} color={person.color} name={person.name} size="sm" />
              ) : (
                <AvatarLabelGroup initials="ID" name="IDEEZA" size="sm" />
              )}
              {minutes !== null && (
                <p className="m-0 flex items-center gap-3 text-sm leading-sm text-text-secondary">
                  <span aria-hidden className="size-4 shrink-0 rounded-full bg-bg-inverse" />
                  {minutes} min read
                </p>
              )}
            </div>
            <h1 id={titleId} className="m-0 text-4xl font-semibold leading-4xl tracking-near text-text-primary [overflow-wrap:anywhere] max-md:leading-3xl">
              {story.title.trim() || "Untitled story"}
            </h1>
          </header>
          {story.cover ? (
            <CoverImage cover={story.cover} />
          ) : story.picture ? (
            // eslint-disable-next-line @next/next/no-img-element -- a sample's own picture from the site, at its own size
            <img src={story.picture} alt="" className="aspect-[3/2] w-full bg-bg-subtle object-cover" />
          ) : null}
          {contents && (
            <div className={NARROW_ONLY}>
              <ContentsDisclosure headings={headings} current={current} onGo={setCurrent} />
            </div>
          )}
          <div className="mt-4">
            {empty ? <p className="m-0 text-lg leading-lg text-text-secondary">Nothing written yet.</p> : <ArticleBody doc={story.doc} />}
          </div>
        </article>

        {/* The offset is measured (useStickyTop), so it is data on the element. */}
        <div ref={railRef} style={{ top: railTop }} className="min-w-0 [@container(min-width:1024px)]:sticky">
          <aside aria-labelledby={railId} className="min-w-0">
            <h2 id={railId} className="sr-only">
              About this story
            </h2>
            <div className={RAIL}>
              {contents && (
                <div className={cn(WIDE_ONLY, "flex-col")}>
                  <ContentsList headings={headings} current={current} onGo={setCurrent} />
                </div>
              )}
              {story.topics.length > 0 && (
                <section aria-label="Topics" className="flex flex-wrap items-center gap-3">
                  {story.topics.map((t) => (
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
  );
}

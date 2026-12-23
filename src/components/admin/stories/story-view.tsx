"use client";

// One story (Figma Super Admin V2 › Success Story, frame 15 "Story details and View"), read as readers
// read it (story-reader.tsx). The top row: the Figma's breadcrumb "Success Story › Story Details › Story
// Preview" and "Close View" (back to Manage Stories). Arriving after Publish Now / Update Now, the page
// says so in a toast.

import * as React from "react";
import { useRouter } from "next/navigation";
import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, Page, Skeleton } from "@/components/ideeza";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { PostToastProvider } from "@/components/innovations/toast";
import { datePostedOf, storiesOf, storyOf, subjectOf } from "@/lib/admin/success-stories";
import { useArrivalToast } from "../news/news-parts";
import { NotFound } from "./story-editor";
import { STORIES_CRUMB, STORIES_HREF, TAP, storyHref, useProjectRows } from "./story-parts";
import { STORY_CARD, STORY_TOP_ROW, StoryReader } from "./story-reader";
import { useStories } from "./use-stories";

const ARRIVAL = { published: "Story published.", updated: "Story updated." };

export function StoryViewPage({ storyId }: { storyId: string }) {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <View storyId={storyId} />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

function View({ storyId }: { storyId: string }) {
  const { store } = useStories();
  const projects = useProjectRows();
  const router = useRouter();
  useArrivalToast(ARRIVAL);
  if (!store || !projects) return <Loading />;
  const story = storyOf(storiesOf(store, projects), storyId);
  if (!story) return <NotFound crumb="Story Details" />;
  const about = subjectOf(projects, story.subject);
  return (
    <StoryReader
      story={{
        ...story,
        person: about?.project.creator ?? null,
        dateLine: datePostedOf(story),
      }}
      header={
        <>
          <Breadcrumb trail={[{ label: STORIES_CRUMB, href: STORIES_HREF }, { label: "Story Details", href: storyHref(story.id) }, { label: "Story Preview" }]} />
          <Button
            type="button"
            hierarchy="ghost"
            size="md"
            className={TAP}
            iconTrailing={<Icon icon={Cancel01Icon} size={16} />}
            onClick={() => router.push(STORIES_HREF)}
          >
            Close View
          </Button>
        </>
      }
    />
  );
}

function Loading() {
  return (
    <div className={STORY_CARD} aria-busy="true" aria-label="Loading the story">
      <div className={STORY_TOP_ROW}>
        <Skeleton shape="text" size="md" />
      </div>
      <div className="flex flex-col gap-8 pt-12">
        <Skeleton shape="text" size="lg" className="w-2/3" />
        <Skeleton shape="text" size="lg" className="w-full" />
        <Skeleton shape="text" size="lg" className="w-11/12" />
      </div>
    </div>
  );
}

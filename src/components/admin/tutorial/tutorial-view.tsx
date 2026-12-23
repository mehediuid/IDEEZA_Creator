"use client";

// One tutorial (Figma Super Admin V2 › Tutorial, frame 19 "View"): the creators' own tutorial page drawn
// inside the panel — the categories' menu on the left, the article with its videos, Page Content on the
// right — under the Figma's breadcrumb "Manage Tutorial › <category> › View › <tutorial>". Its links stay in
// the panel (another tutorial opens its own View) and its videos play without counting toward a creator's
// reward. Arriving after Publish Now / Update Now, the page says so in a toast with Undo.

import * as React from "react";
import { useRouter } from "next/navigation";
import { Page, Skeleton } from "@/components/ideeza";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { PostToastProvider } from "@/components/innovations/toast";
import { TopicView } from "@/components/tutorials/topic-page";
import { TutorialLinksContext } from "@/components/tutorials/links";
import { findPage } from "@/lib/tutorials/catalog";
import { placedOf } from "@/lib/admin/tutorials";
import { useArrivalToast } from "../news/news-parts";
import { STORY_CARD, STORY_TOP_ROW } from "../stories/story-reader";
import { NotFound, takeBeforePublish } from "./tutorial-editor";
import { TUTORIALS_HREF, TUTORIALS_TITLE, tutorialHref } from "./tutorial-parts";
import { useTutorials } from "./use-tutorials";

const ARRIVAL = { published: "Tutorial published.", updated: "Tutorial updated." };

export function TutorialViewPage({ tutorialId }: { tutorialId: string }) {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <View tutorialId={tutorialId} />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

function View({ tutorialId }: { tutorialId: string }) {
  const { store, categories, restore } = useTutorials();
  const router = useRouter();
  useArrivalToast(ARRIVAL, (done) => {
    const before = takeBeforePublish(tutorialId);
    if (!before) return undefined;
    return () => {
      restore(before);
      // Undoing a new tutorial takes it away: back to the list.
      if (done === "published") router.push(TUTORIALS_HREF);
    };
  });
  const placed = React.useMemo(() => (store && categories ? placedOf(categories, store) : null), [store, categories]);
  const links = React.useMemo(() => {
    const hrefs = new Map((placed ?? []).map((p) => [`${p.category.slug}/${p.page.slug}`, tutorialHref(p.id)]));
    return { preview: true, hrefOf: (c: string, p: string) => hrefs.get(`${c}/${p}`) ?? TUTORIALS_HREF };
  }, [placed]);
  if (!store || !categories || !placed) return <Loading />;
  const here = placed.find((p) => p.id === tutorialId);
  const match = here ? findPage(categories, here.category.slug, here.page.slug) : null;
  if (!here || !match) return <NotFound crumb="View" />;
  return (
    <TutorialLinksContext.Provider value={links}>
      <TopicView
        categories={categories}
        match={match}
        progress={undefined}
        lead={
          <Breadcrumb
            trail={[{ label: TUTORIALS_TITLE, href: TUTORIALS_HREF }, { label: here.category.title }, { label: "View" }, { label: here.page.title }]}
          />
        }
      />
    </TutorialLinksContext.Provider>
  );
}

function Loading() {
  return (
    <div className={STORY_CARD} aria-busy="true" aria-label="Loading the tutorial">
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

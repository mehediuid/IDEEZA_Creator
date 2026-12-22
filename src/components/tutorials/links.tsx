"use client";

// Where a tutorial page's links go, and whether it is being looked at rather than read: the creators'
// pages link to /tutorials/…, and Super Admin › Tutorial draws the same page (View and Preview) with its
// links kept inside the panel and its videos playing without counting toward a reward.

import * as React from "react";
import { pageHref } from "@/lib/tutorials/catalog";

export type TutorialLinks = {
  hrefOf: (categorySlug: string, pageSlug: string) => string;
  /** Looked at by the IDEEZA team: nothing is recorded as watched or read. */
  preview: boolean;
};

export const TutorialLinksContext = React.createContext<TutorialLinks>({ hrefOf: pageHref, preview: false });

export const useTutorialLinks = () => React.useContext(TutorialLinksContext);

// The public website's pages, the ones a signed-out visitor can open
// (lib/account/auth.ts `isOpenPath`): what the sitemap lists. The prototype's
// sample hackathons are left out: their pages only open with ?prototype=1. Pure.

import { EVENTS } from "../../components/landing/events/data";
import { HACKATHONS } from "../hackathons/campaigns";

export function publicPaths(): string[] {
  return [
    "/landing",
    "/pricing",
    "/events",
    ...EVENTS.map((e) => `/events/${e.slug}`),
    "/hackathons",
    "/hackathons/all",
    ...HACKATHONS.filter((h) => !h.sample).map((h) => `/hackathons/${h.slug}`),
  ];
}

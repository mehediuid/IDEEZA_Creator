// What the journey reads, as plain data: the host (components/journey/use-journey.ts) turns the
// stores into this, so the rules stay testable without them.

import type { JourneyFacts, JourneyPick } from "./steps";

/** One of the user's own projects, as the journey sees it. */
export type JourneyProject = {
  id: string;
  name: string;
  /** Products with a finished build (every piece ready). */
  built: number;
  /** Shared on Innovations. */
  shared: boolean;
  /** Listed, paused, sold or given, or a copy on sale (Keep private is not public). */
  public: boolean;
  /** A business plan written for it (at least one version). */
  businessPlan?: boolean;
  /** A network joining two or more of its products. */
  network?: boolean;
  /** Pictures of the user's own on its Media tab. */
  pictures?: boolean;
  /** Someone reported it, or one of its products (owner 2026-12-16: a reported project counts for
   *  neither sharing nor listing). */
  reported?: boolean;
};

/** What the journey reads that isn't a project. */
export type JourneyAccount = {
  /** The profile has a photo and a few lines about you. */
  profile: boolean;
  /** Comments the user wrote on other creators' projects or products. */
  comments: number;
  /** Quote requests the user sent to manufacturers (never the planted sample work). */
  quotes: number;
};

const NO_ACCOUNT: JourneyAccount = { profile: false, comments: 0, quotes: 0 };

export function journeyFactsOf(projects: readonly JourneyProject[], account: JourneyAccount = NO_ACCOUNT): JourneyFacts {
  // The lead project is the one with the most built products; on a tie, the first (newest) one.
  let lead: JourneyProject | null = null;
  for (const p of projects) if (p.built > 0 && (!lead || p.built > lead.built)) lead = p;
  const leadFirst = [lead, ...projects.filter((p) => p !== lead)].filter((p): p is JourneyProject => !!p);
  // The projects that could still move a step, the lead first. Any of them counts (owner 2026-12-15:
  // a step never names one project); the button goes to My projects while there is one.
  const pick = (want: (p: JourneyProject) => boolean): JourneyPick[] => leadFirst.filter(want).map((p) => ({ id: p.id, name: p.name, built: p.built }));
  return {
    builtInOneProject: lead?.built ?? 0,
    lead: lead ? { id: lead.id, name: lead.name } : null,
    sharedProjects: projects.filter((p) => p.shared && !p.reported).length,
    publicProjects: projects.filter((p) => p.public && !p.reported).length,
    profile: account.profile ? 1 : 0,
    businessPlans: projects.filter((p) => p.businessPlan).length,
    comments: account.comments,
    networks: projects.filter((p) => p.network).length,
    quotes: account.quotes,
    pictures: projects.filter((p) => p.pictures).length,
    picks: {
      build: pick((p) => p.built > 0),
      share: pick((p) => p.built > 0 && !p.shared),
      public: pick((p) => p.built > 0 && !p.public),
      businessPlan: pick((p) => !p.businessPlan),
      network: pick((p) => p.built >= 2 && !p.network),
      // A quote starts from a built project's ⋯ › Send to manufacturing (QA 2026-12-15: the button went to
      // Manufacturing, where only the planted sample drafts are, and a quote asked there never counts).
      quote: pick((p) => p.built > 0),
      pictures: pick((p) => !p.pictures),
    },
    reported: projects.filter((p) => p.reported && (p.shared || p.public)).map((p) => p.name),
  };
}

// What the journey reads, as plain data: the host (components/journey/use-journey.ts) turns the
// stores into this, so the rules stay testable without them.

import type { JourneyFacts } from "./steps";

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
  const ref = (p: JourneyProject | undefined) => (p ? { id: p.id, name: p.name } : null);
  const leadFirst = [lead, ...projects].filter((p): p is JourneyProject => !!p);
  // The project a share or listing step's button opens: the lead first, then the newest built one.
  const firstBuilt = (want: (p: JourneyProject) => boolean) => ref(leadFirst.find((p) => p.built > 0 && want(p)));
  return {
    builtInOneProject: lead?.built ?? 0,
    lead: ref(lead ?? undefined),
    sharedProjects: projects.filter((p) => p.shared).length,
    publicProjects: projects.filter((p) => p.public).length,
    toShare: firstBuilt((p) => !p.shared),
    toList: firstBuilt((p) => !p.public),
    profile: account.profile ? 1 : 0,
    businessPlans: projects.filter((p) => p.businessPlan).length,
    comments: account.comments,
    networks: projects.filter((p) => p.network).length,
    quotes: account.quotes,
    pictures: projects.filter((p) => p.pictures).length,
    toPlan: ref(leadFirst.find((p) => !p.businessPlan)),
  };
}

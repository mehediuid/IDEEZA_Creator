"use client";

// /projects/<id>/earn/mint — the mint flow's page (Build and Earn P1-2). It
// holds the flow until every store it reads is in (projects, marketplace),
// then:
// - no project → the project page's own not-found state;
// - a project minted without a Brief (from its page) → says so and links to
//   Earn › Sell, never an editable Choose on a minted, perhaps locked,
//   project (R2-8, `useBriefOpens`);
// - otherwise the flow: a draft's next step, or a minted Brief's read-only
//   success step.
// The old addresses (/project/<slug>/brief, /build/<id>/brief) redirect here.
//
// A Draft going out uses one of the plan's projects (owner 2026-12-03). The Publish dialog checks
// that first; this page checks it again for every other way in (Earn, a link): with every project
// in use, the plan's card stands in for the flow, and the draft stays as it is.

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { NoteRemoveIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { StateCard, buttonVariants } from "@/components/ideeza";
import { NARROW_COLUMN, Page } from "@/components/ideeza/page";
import { ProjectNotFound } from "@/components/projects/details/page-states";
import { ProjectLimitCard, useProjectRoom } from "@/components/projects/project-limit";
import { useStatusOf } from "@/components/projects/saved-dialog";
import { useRouter, useSearchParams } from "next/navigation";
import type { ManualProject } from "@/lib/manual/projects";
import { MINT_SHARE_PARAM, earnHref } from "@/lib/manual/earn-route";
import { useManualProjects } from "@/lib/manual/projects";
import { useMarket } from "@/lib/market/market-store";
import { cn } from "@/lib/utils";
import { useBriefOpens } from "./use-brief-opens";

// The flow reads localStorage on mount, so it is a client-only tree.
const BriefApp = dynamic(() => import("./brief-app").then((m) => m.BriefApp), {
  ssr: false,
  loading: () => <MintSkeleton />,
});

export function MintPage({ id }: { id: string }) {
  const { hydrated, projects } = useManualProjects();
  const market = useMarket();
  const ready = hydrated && market.hydrated;
  const project = ready ? (projects.find((p) => p.id === id) ?? null) : null;
  const opens = useBriefOpens(project);

  React.useEffect(() => {
    if (project) document.title = `Mint · ${project.name} · IDEEZA`;
  }, [project]);

  if (!ready) return <MintSkeleton />;
  if (!project) return <ProjectNotFound id={id} />;
  if (opens === undefined) return <MintSkeleton />;
  if (!opens) return <NoBrief name={project.name} href={earnHref(project.id, "sell")} />;
  return <MintGate project={project} />;
}

/** The flow, unless this Draft would go out past the plan's projects. */
function MintGate({ project }: { project: ManualProject }) {
  const status = useStatusOf(project);
  const room = useProjectRoom();
  const router = useRouter();
  // Opened to share (`earnShareMintHref`): the limit card says what the user came to do.
  const sharing = useSearchParams().get(MINT_SHARE_PARAM) === "1";
  if (!room.ready) return <MintSkeleton />;
  if (status === "draft" && room.full) {
    return (
      <Page>
        <div className={cn(NARROW_COLUMN, "flex flex-col gap-8")}>
          <h1 className="m-0 text-xl font-semibold leading-xl text-text-primary">{sharing ? `Share ${project.name} on Innovations` : `Publish ${project.name}`}</h1>
          <ProjectLimitCard
            projectName={project.name}
            onKeepDraft={() => router.push(`/projects/${encodeURIComponent(project.id)}`)}
          />
        </div>
      </Page>
    );
  }
  return <BriefApp key={project.id} projectId={project.id} />;
}

/** The flow's own shape while it loads — the step line and the card, in the
 *  page frame's narrow column. */
function MintSkeleton() {
  return (
    <Page>
      <div
        role="status"
        aria-label="Loading the mint flow"
        className={cn(NARROW_COLUMN, "flex flex-col gap-6 motion-safe:animate-pulse")}
      >
        <span className="sr-only">Loading the mint flow</span>
        <div className="h-[14px] w-full rounded-sm bg-bg-subtle" />
        <div className="h-[420px] w-full rounded-2xl bg-bg-subtle" />
      </div>
    </Page>
  );
}

function NoBrief({ name, href }: { name: string; href: string }) {
  const titleRef = React.useRef<HTMLHeadingElement | null>(null);
  React.useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div className="flex justify-center px-8 py-24 md:py-40">
      <StateCard
        tone="empty"
        titleAs="h1"
        titleRef={titleRef}
        icon={<Icon icon={NoteRemoveIcon} size={32} />}
        title={`${name} is already minted`}
        body="It was minted from its page, so there's no mint flow to open. Its proof and its sale are in Earn › Sell."
        action={
          <Link
            href={href}
            className={cn(
              buttonVariants({ hierarchy: "secondary", size: "lg" }),
              "no-underline hover:text-[color:var(--color-button-secondary-text)] [@media(pointer:coarse)]:min-h-[var(--touch-min)] max-md:min-h-[var(--touch-min)]",
            )}
          >
            Open Sell
          </Link>
        }
      />
    </div>
  );
}

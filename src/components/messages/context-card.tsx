"use client";

// What a conversation is about (spec §6). Under the header, one slim row that
// is itself the link (small cover, "name · what it is", a chevron), as the
// phone's subject bar; when it can't be opened, the reason in place of the
// chevron. A shared project card in the timeline draws the tile — the cover (or
// an initials tile), the subject's name, a line, and Open when the reader may
// open it. The maker opens their project's page; anyone else opens its
// marketplace page while it has a live Main listing or live copies; a post
// opens on Innovations. Otherwise the tile says why there is no Open.

import * as React from "react";
import Link from "next/link";
import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { buttonVariants } from "@/components/ideeza";
import { projectLockOf } from "@/lib/commerce/edit-gate";
import { useCreateHistory } from "@/lib/create/history";
import { PROJECTS } from "@/lib/feed";
import { buildsOf, coverOf } from "@/lib/manual/project-read";
import { useManualProjects } from "@/lib/manual/projects";
import { liveTracksOf } from "@/lib/market/editions";
import { useProjectsEditions } from "@/lib/market/editions-store";
import { useMarket } from "@/lib/market/market-store";
import { contextLineOf, initialsOfName } from "@/lib/messages/people";
import { subjectNameOf } from "@/lib/messages/rules";
import { ME, type ContextRef, type Subject } from "@/lib/messages/types";
import { cn } from "@/lib/utils";
import { useMessagesView } from "./messages-context";
import { jobHref } from "@/lib/freelance/routes";
import { useStoredKey } from "@/lib/key-store";
import { quotesHref } from "@/lib/manufacturing/routes";
import { MANUFACTURING_KEY, decodeManufacturing } from "@/lib/manufacturing/store";

type Access = { name: string; cover: string | null; gradient: string | null; href: string | null; note: string | null };

function useSubjectAccess(subject: Subject): Access {
  const { me } = useMessagesView();
  const { projects } = useManualProjects();
  const { builds } = useCreateHistory();
  const { data: market } = useMarket();
  const projectId = subject.kind === "project" ? subject.projectId : null;
  const ids = React.useMemo(() => (projectId ? [projectId] : []), [projectId]);
  const { record: tracks } = useProjectsEditions(ids);
  // A manufacturer's conversation names the draft as Manufacturing holds it (read, never planted here).
  const mfgRaw = useStoredKey(subject.kind === "rfq" ? MANUFACTURING_KEY : null).raw;
  const draft = React.useMemo(
    () => (subject.kind === "rfq" ? (decodeManufacturing(mfgRaw)?.drafts.find((d) => d.id === subject.draftId) ?? null) : null),
    [subject, mfgRaw],
  );
  return React.useMemo<Access>(() => {
    if (subject.kind === "rfq") {
      if (!draft) return { name: subject.title, cover: null, gradient: null, href: null, note: "No longer in Manufacturing" };
      return { name: draft.projectName, cover: draft.image, gradient: null, href: me === ME ? quotesHref(draft.id) : null, note: null };
    }
    if (subject.kind === "job") {
      return { name: subject.title, cover: null, gradient: null, href: me === ME ? jobHref(subject.jobId) : null, note: null };
    }
    if (subject.kind === "post") {
      const post = PROJECTS.find((p) => p.slug === subject.slug);
      return {
        name: subject.title,
        cover: post?.image ?? null,
        gradient: post?.gradient ?? null,
        href: post ? `/innovations/${post.slug}` : null,
        note: post ? null : "Post removed",
      };
    }
    const project = projects.find((p) => p.id === subject.projectId);
    if (!project) return { name: subjectNameOf(subject), cover: null, gradient: null, href: null, note: "Project deleted" };
    const name = project.name.trim() || "Untitled project";
    const cover = coverOf(project, buildsOf(project, builds));
    if (me === ME) return { name, cover, gradient: null, href: `/projects/${project.id}`, note: null };
    const locked = projectLockOf(project, market.sales) !== null;
    const live =
      market.listings.some((l) => l.projectId === project.id && l.status === "live") ||
      liveTracksOf(tracks, market.sales, locked).length > 0;
    return live
      ? { name, cover, gradient: null, href: `/marketplace/${project.id}`, note: null }
      : { name, cover, gradient: null, href: null, note: "Only the creator can open this project." };
  }, [subject, draft, projects, builds, me, market.listings, market.sales, tracks]);
}

function Cover({ access, small = false, tiny = false }: { access: Access; small?: boolean; tiny?: boolean }) {
  const box = cn("shrink-0 overflow-hidden", tiny ? "size-[24px] rounded-sm" : small ? "size-[32px] rounded-md" : "size-[40px] rounded-md");
  const [failed, setFailed] = React.useState<string | null>(null);
  if (access.cover && failed !== access.cover) {
    const src = access.cover;
    // A build's concept image or a post's photo: a data URL or a remote image the app already shows.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" onError={() => setFailed(src)} className={cn(box, "bg-bg-subtle object-cover")} />;
  }
  return (
    <span
      aria-hidden
      style={access.gradient ? { background: access.gradient } : undefined}
      className={cn(
        box,
        "inline-flex items-center justify-center bg-bg-subtle font-semibold text-text-secondary",
        tiny ? "text-2xs leading-2xs" : small ? "text-sm leading-sm" : "text-md leading-md",
        access.gradient && "text-text-on-brand",
      )}
    >
      {initialsOfName(access.name)}
    </span>
  );
}

/** The tile itself: cover, name, line, and Open or the reason there's none. */
export function SubjectTile({ subject, line }: { subject: Subject; line?: string | null }) {
  const access = useSubjectAccess(subject);
  return (
    <div className="flex min-w-0 items-center gap-6">
      <Cover access={access} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="truncate text-md font-semibold leading-md text-text-primary">{access.name}</p>
        {line && <p className="truncate text-sm leading-sm text-text-tertiary">{line}</p>}
        {access.note && <p className="text-sm leading-sm text-text-tertiary">{access.note}</p>}
      </div>
      {access.href && (
        <Link
          href={access.href}
          aria-label={`Open ${access.name}`}
          className={cn(buttonVariants({ hierarchy: "secondary", size: "md" }), "shrink-0 max-md:min-h-[var(--touch-min)]")}
        >
          Open
        </Link>
      )}
    </div>
  );
}

/** The sale and team role a context line names. */
export function useContextInfo(teamMemberId: string | null, subject: Subject) {
  const { data: market } = useMarket();
  const { people } = useMessagesView();
  return React.useCallback(
    (ctx: ContextRef) => {
      const sale = ctx.kind === "purchase" ? (market.sales.find((s) => s.id === ctx.saleId) ?? null) : null;
      const team =
        subject.kind === "project" ? people.sources.teams.find((t) => t.projectId === subject.projectId) : undefined;
      const teamRole = teamMemberId ? (team?.members.find((m) => m.id === teamMemberId)?.role ?? null) : null;
      return { sale, teamRole };
    },
    [market.sales, people.sources.teams, subject, teamMemberId],
  );
}

/** The band under the conversation header, for the conversation's latest context. */
/** What the conversation is about, in one line: the subject's name and what it is. */
function useSubjectLine(subject: Subject, context: ContextRef | null, teamMemberId: string | null) {
  const infoOf = useContextInfo(teamMemberId, subject);
  const access = useSubjectAccess(subject);
  // A manufacturer's conversation always says what it is about, and that the manufacturer is a sample.
  const rfq = subject.kind === "rfq" && subject.title.startsWith("RFQ-") ? `${subject.title.split(" · ")[0]} · ` : "";
  // A listing: the header already says they asked about it, so the subject names what it is.
  const line =
    subject.kind === "rfq"
      ? `${rfq}Sample manufacturer`
      : context?.kind === "listing"
        ? "Marketplace listing"
        : context
          ? contextLineOf(context, infoOf(context))
          : null;
  return { access, line };
}

type SubjectProps = {
  subject: Subject;
  context: ContextRef | null;
  /** The participant whose team role a team context names. */
  teamMemberId: string | null;
};

/** Under the header while the page is narrower than 1024 px: one slim row that is the link. */
export function ContextCard({ subject, context, teamMemberId }: SubjectProps) {
  const { access, line } = useSubjectLine(subject, context, teamMemberId);
  const body = (
    <>
      <Cover access={access} small />
      <p className="min-w-0 flex-1 truncate">
        <span className="text-md font-semibold leading-md text-text-primary">{access.name}</span>
        {line && <span className="text-sm leading-sm text-text-tertiary"> · {line}</span>}
      </p>
      {access.href ? (
        <Icon icon={ArrowRight01Icon} size={20} className="shrink-0 text-[color:var(--color-icon-secondary)]" />
      ) : (
        access.note && <span className="shrink-0 text-sm leading-sm text-text-tertiary">{access.note}</span>
      )}
    </>
  );
  const row = "flex min-h-[48px] items-center gap-6 px-6 py-4 md:px-12";
  return (
    <section
      aria-label="About this conversation"
      className="shrink-0 border-b border-solid border-border-subtle bg-bg-page [@container(min-width:1024px)]:hidden"
    >
      {access.href ? (
        <Link
          href={access.href}
          aria-label={line ? `Open ${access.name}, ${line}` : `Open ${access.name}`}
          className={cn(
            row,
            "outline-none transition-colors duration-fast hover:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus",
          )}
        >
          {body}
        </Link>
      ) : (
        <div className={row}>{body}</div>
      )}
    </section>
  );
}

/** In the header's end from a 1024 px page: the same subject as a small secondary button with its
 *  cover, so the conversation keeps one bar above the messages instead of two. */
export function SubjectChip({ subject, context, teamMemberId }: SubjectProps) {
  const { access, line } = useSubjectLine(subject, context, teamMemberId);
  const inner = (
    <>
      <Cover access={access} tiny />
      <span className="min-w-0 truncate">
        <span className="text-sm font-semibold leading-sm text-text-primary">{access.name}</span>
        {line && <span className="text-sm leading-sm text-text-tertiary"> · {line}</span>}
      </span>
      {access.href ? (
        <Icon icon={ArrowRight01Icon} size={16} className="shrink-0 text-[color:var(--color-icon-secondary)]" />
      ) : (
        access.note && <span className="shrink-0 text-sm leading-sm text-text-tertiary">· {access.note}</span>
      )}
    </>
  );
  const chip =
    "hidden min-h-[40px] min-w-0 max-w-[min(380px,45%)] items-center gap-4 rounded-lg border border-solid border-border py-2 pl-2 pr-4 [@container(min-width:1024px)]:inline-flex";
  return access.href ? (
    <Link
      href={access.href}
      aria-label={line ? `Open ${access.name}, ${line}` : `Open ${access.name}`}
      className={cn(chip, "outline-none transition-colors duration-fast hover:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-border-focus")}
    >
      {inner}
    </Link>
  ) : (
    <span className={chip}>{inner}</span>
  );
}

/** A project shared in a message. */
export function ProjectCard({ projectId, name }: { projectId: string; name: string }) {
  const subject = React.useMemo<Subject>(() => ({ kind: "project", projectId, name }), [projectId, name]);
  return (
    <div className="w-[min(340px,100%)] rounded-xl border border-solid border-border bg-bg-surface p-4">
      <SubjectTile subject={subject} line="Project" />
    </div>
  );
}

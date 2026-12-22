"use client";

// One team (Figma Super Admin V2 › Members Manage › Teams › Team details 1504:33298, its member hover
// 6724:11680, Delete Team? 1509:15853, Assigned Projects 1512:49925), in the panel's own parts:
// - the breadcrumb Teams › Team details, "Team Details", Edit Team (the page's one brand button: the same
//   drawer as Create, "Save");
// - the info card: the team's name | Created on : <day>, and Delete Team (asks "Delete Team?"; once
//   deleted the page says so, with Undo);
// - the Figma's two tabs (DS PillTabs) beside the search: Team Members — a card per person (avatar, name,
//   work e-mail, View Details → their Profile Details), the manager first with the Figma's manager mark and
//   its "Team Manager" tooltip, an employee's × on hover ("Remove from team", Undo in the toast); Assigned
//   Projects — the team's projects (Project Name · Category · Time Worked · Start Date · Deadline · Status ·
//   ⋮ View Details), a row opens Project Details (its breadcrumb starts at this team).
// Search: "Search by member name" / "Search by project name". Empty tabs and no-match lines say so.
// Departures: one tab name ("Assigned Projects"; the older frame said "Assign Projects"); the manager's mark
// is the Figma's newer person-with-gear icon (the older frame's stars dropped); days as "8-Sep-2099".

import * as React from "react";
import Link from "next/link";
import { Cancel01Icon, UserGroupIcon, UserSettings01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Page, PageHeader, PillTabs, SearchInput, Skeleton, StateCard, Tooltip } from "@/components/ideeza";
import { DataTable, Pager, type Column } from "@/components/freelance/kit";
import { PostToastProvider } from "@/components/innovations/toast";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { RowMenu, usePagedBy } from "../../chain/chain-parts";
import {
  PersonAvatar,
  ProjectStatusBadge,
  TAP,
  TEAMS_HREF,
  countWords,
  dayOr,
  profileHref,
  projectHref,
  workedWords,
} from "../tasks/work-parts";
import { useWork, type Person, type ProjectView, type TeamView, type WorkView } from "../tasks/work-view";
import { useTeamActions } from "./team-actions";

type Tab = "members" | "projects";
const PER_PAGE = 13;

export function TeamPage({ teamId }: { teamId: string }) {
  return (
    <PostToastProvider>
      <Page>
        <TeamBody teamId={teamId} />
      </Page>
    </PostToastProvider>
  );
}

const trail = <Breadcrumb trail={[{ label: "Teams", href: TEAMS_HREF }, { label: "Team details" }]} />;

function TeamBody({ teamId }: { teamId: string }) {
  const api = useWork();
  const [gone, setGone] = React.useState<string | null>(null);
  const actions = useTeamActions(api, { onDeleted: (t) => setGone(t.name) });
  const [tab, setTab] = React.useState<Tab>("members");
  const [q, setQ] = React.useState("");
  const { view } = api;

  if (!view) return <Loading />;
  const team = view.teamById.get(teamId) ?? null;
  if (!team)
    return (
      <>
        <PageHeader breadcrumb={trail} title="Team Details" />
        <div className="flex justify-center py-24">
          <StateCard
            tone="empty"
            icon={<Icon icon={UserGroupIcon} size={32} />}
            title={gone ? `${gone} is deleted` : "This team isn’t here"}
            body={gone ? "Its people stay at IDEEZA without a team. Undo in the message below brings it back." : "It may have been deleted. Every team is in Teams."}
            action={
              <Link href={TEAMS_HREF} className="text-md font-semibold leading-md text-text-link hover:text-text-link-hover">
                Back to Teams
              </Link>
            }
          />
        </div>
        {actions.dialogs}
      </>
    );

  return (
    <>
      <PageHeader
        breadcrumb={trail}
        title="Team Details"
        actions={
          <Button type="button" hierarchy="primary" size="md" className={TAP} onClick={() => actions.edit(team)}>
            Edit Team
          </Button>
        }
      />
      <div className="flex flex-col gap-8">
        <section aria-label="Team" className="flex flex-wrap items-center justify-between gap-6 rounded-xl border border-solid border-border bg-bg-surface px-8 py-6">
          <div className="flex min-w-0 flex-wrap items-center gap-x-6 gap-y-2">
            <h2 className="m-0 truncate text-lg font-semibold leading-lg text-text-primary">{team.name}</h2>
            <span aria-hidden className="hidden h-[24px] w-px bg-border md:block" />
            <span className="text-md leading-md text-text-secondary">
              Created on : <span className="font-medium text-text-primary">{dayOr(team.createdOn)}</span>
            </span>
          </div>
          <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => actions.askDelete(team)}>
            Delete Team
          </Button>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-6 [container-type:inline-size]">
          <SearchInput
            value={q}
            onValueChange={setQ}
            onClear={() => setQ("")}
            placeholder={tab === "members" ? "Search by member name" : "Search by project name"}
            aria-label={tab === "members" ? "Search by member name" : "Search by project name"}
            containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
          />
          <PillTabs<Tab>
            label="Team"
            value={tab}
            onChange={(v) => {
              setTab(v);
              setQ("");
            }}
            items={[
              { value: "members", label: "Team Members", count: team.members.length + (team.manager ? 1 : 0) },
              { value: "projects", label: "Assigned Projects", count: team.projects.length },
            ]}
          />
        </div>

        {tab === "members" ? (
          <Members view={view} team={team} q={q} onClear={() => setQ("")} onRemove={(p) => actions.removeMember(team, p)} />
        ) : (
          <Projects view={view} team={team} q={q} onClear={() => setQ("")} />
        )}
      </div>
      {actions.dialogs}
    </>
  );
}

// ── Team Members ─────────────────────────────────────────────────────────────

function Members({ view, team, q, onClear, onRemove }: { view: WorkView; team: TeamView; q: string; onClear: () => void; onRemove: (id: string) => void }) {
  const t = q.trim().toLowerCase();
  const everyone = [...(team.manager ? [team.manager] : []), ...team.members].map(view.personOf);
  const shown = everyone.filter((p) => !t || p.name.toLowerCase().includes(t));
  const { page, setPage, pageCount, pageRows } = usePagedBy(shown, 24, t);
  if (!everyone.length) return <Empty title="No one is on this team yet" body="Edit Team to add a manager and employees." />;
  if (!shown.length) return <NoMatch words={`No one on ${team.name} is named “${q.trim()}”.`} onClear={onClear} />;
  return (
    <>
      <ul role="list" aria-label={`${team.name}: ${countWords(everyone.length, "person", "people")}`} className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(176px,1fr))] gap-6 p-0">
        {pageRows.map((p) => (
          <MemberCard key={p.id} person={p} manager={p.id === team.manager} team={team.name} onRemove={() => onRemove(p.id)} />
        ))}
      </ul>
      <Pager page={page} pageCount={pageCount} onChange={setPage} />
    </>
  );
}

function MemberCard({ person, manager, team, onRemove }: { person: Person; manager: boolean; team: string; onRemove: () => void }) {
  const [tip, setTip] = React.useState<"manager" | "remove" | null>(null);
  return (
    <li className="group relative flex flex-col items-center gap-2 rounded-xl border border-solid border-border bg-bg-surface px-6 py-8 text-center transition-colors duration-fast hover:bg-bg-subtle motion-reduce:transition-none">
      {manager && (
        <span className="absolute left-4 top-4">
          <button
            type="button"
            aria-label={`${person.name} is the Team Manager`}
            onMouseEnter={() => setTip("manager")}
            onMouseLeave={() => setTip(null)}
            onFocus={() => setTip("manager")}
            onBlur={() => setTip(null)}
            className="inline-flex size-[28px] items-center justify-center rounded-full text-text-warning outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
          >
            <Icon icon={UserSettings01Icon} size={18} />
          </button>
          {tip === "manager" && (
            <span className="pointer-events-none absolute bottom-full left-0 z-popover mb-1">
              <Tooltip label="Team Manager" />
            </span>
          )}
        </span>
      )}
      {!manager && (
        <span className="absolute right-4 top-4">
          <button
            type="button"
            aria-label={`Remove ${person.name} from ${team}`}
            onClick={onRemove}
            onMouseEnter={() => setTip("remove")}
            onMouseLeave={() => setTip(null)}
            onFocus={() => setTip("remove")}
            onBlur={() => setTip(null)}
            className="inline-flex size-[28px] items-center justify-center rounded-full text-text-secondary outline-none hover:bg-bg-surface hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus md:opacity-0 md:focus-visible:opacity-100 md:group-hover:opacity-100 max-md:size-[var(--touch-min)]"
          >
            <Icon icon={Cancel01Icon} size={14} />
          </button>
          {tip === "remove" && (
            <span className="pointer-events-none absolute bottom-full right-0 z-popover mb-1">
              <Tooltip label="Remove from team" />
            </span>
          )}
        </span>
      )}
      <PersonAvatar person={person} size="md" />
      <span className="mt-2 w-full truncate text-md font-medium leading-md text-text-primary">{person.name}</span>
      <span className="w-full truncate text-sm leading-sm text-text-secondary">{person.email}</span>
      <Link
        href={profileHref(person.id)}
        className="mt-2 rounded-sm text-sm font-medium leading-sm text-text-link outline-none hover:text-text-link-hover focus-visible:ring-2 focus-visible:ring-border-focus"
        aria-label={`View details of ${person.name}`}
      >
        View Details
      </Link>
    </li>
  );
}

// ── Assigned Projects ────────────────────────────────────────────────────────

function Projects({ view, team, q, onClear }: { view: WorkView; team: TeamView; q: string; onClear: () => void }) {
  const t = q.trim().toLowerCase();
  const all = team.projects.map((id) => view.projectById.get(id)).filter((p): p is ProjectView => !!p);
  const shown = all.filter((p) => !t || p.name.toLowerCase().includes(t) || p.id.toLowerCase().includes(t));
  const { page, setPage, pageCount, pageRows } = usePagedBy(shown, PER_PAGE, t);
  const columns: Column<ProjectView>[] = [
    { key: "name", label: "Project Name", cell: (p) => <span className="font-medium">{p.name}</span>, className: "min-w-[200px]" },
    { key: "category", label: "Category", cell: (p) => p.category },
    { key: "worked", label: "Time Worked", cell: (p) => <span className="whitespace-nowrap tabular-nums">{workedWords(p.worked, p.status !== "open")}</span> },
    { key: "start", label: "Start Date", cell: (p) => <span className="whitespace-nowrap tabular-nums">{dayOr(p.start)}</span> },
    { key: "due", label: "Deadline", cell: (p) => <span className="whitespace-nowrap tabular-nums">{dayOr(p.due)}</span> },
    { key: "status", label: "Status", cell: (p) => <ProjectStatusBadge s={p.status} archived={p.archived} /> },
  ];
  if (!all.length) return <Empty title="No projects assigned yet" body="Edit Team to assign a project, or make one in Projects." />;
  if (!shown.length) return <NoMatch words={`No project of ${team.name} matches “${q.trim()}”.`} onClear={onClear} />;
  return (
    <>
      <DataTable<ProjectView>
        caption={`${team.name}: assigned projects`}
        columns={columns}
        rows={pageRows}
        rowKey={(p) => p.id}
        hrefOf={(p) => projectHref(p.id, team.id)}
        rowLabel={(p) => `${p.name}, ${p.id}, project details`}
        menuOf={(p) => <RowMenu label={`Actions for ${p.name}`} items={[{ id: "view", label: "View Details", href: projectHref(p.id, team.id) }]} />}
      />
      <Pager page={page} pageCount={pageCount} onChange={setPage} />
    </>
  );
}

// ── States ───────────────────────────────────────────────────────────────────

function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex justify-center rounded-xl border border-solid border-border-subtle py-16">
      <StateCard tone="empty" icon={<Icon icon={UserGroupIcon} size={32} />} title={title} body={body} />
    </div>
  );
}

function NoMatch({ words, onClear }: { words: string; onClear: () => void }) {
  return (
    <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
      <p className="m-0 text-md leading-md text-text-primary">{words}</p>
      <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClear}>
        Clear filters
      </Button>
    </div>
  );
}

function Loading() {
  return (
    <>
      <PageHeader breadcrumb={trail} title="Team Details" meta={<Badge tone="neutral">Sample teams</Badge>} />
      <div aria-busy="true" aria-label="Loading the team" className="flex flex-col gap-8">
        <Skeleton className="h-[64px] w-full rounded-xl" />
        <div className="grid grid-cols-[repeat(auto-fill,minmax(176px,1fr))] gap-6">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-[160px] w-full rounded-xl" />
          ))}
        </div>
      </div>
    </>
  );
}

"use client";

// Members Manage › Teams (Figma Super Admin V2 › Members Manage › Teams 1512:51179: the list 1485:58617, its
// hover 1503:23834 and row menu 1503:24854, the blank list 1491:61562), in the panel's own parts:
// - "Teams", the line under it (how many teams, and their people), Create New Team (the page's one brand
//   button; it opens the drawer, team-form.tsx);
// - search "Search by team name";
// - the table (freelance DataTable): Team Name · Manager (avatar and name) · Employee (how many, the
//   manager not counted) · Project (how many it has had) · Created On (the panel's day form) · ⋮ View
//   Details · Edit · Delete (asks first: "Delete Team?"); a row opens the team;
// - 13 a page (the Figma drew four teams and no pager); DS Skeleton rows while it's worked out; a
//   no-match line with Clear filters; the Figma's blank state (its words made a sentence) when there is
//   no team at all.
// Sample teams: a team per Super Technician (PCB, Code, 3D Module) and one per department with a head
// (lib/admin/staff.ts); what the admin makes or changes is kept in this browser (Prototype only).
// Shared decisions: days as "8-Sep-2099"; people as DS Avatars with initials; every change in a toast with
// Undo.

import * as React from "react";
import { Add01Icon, UserGroupIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Page, PageHeader, SearchInput, Skeleton, StateCard } from "@/components/ideeza";
import { DataTable, Pager, type Column } from "@/components/freelance/kit";
import { PostToastProvider } from "@/components/innovations/toast";
import { RowMenu, usePagedBy } from "../../chain/chain-parts";
import { PersonName, TAP, UnassignedMark, countWords, dayOr, teamHref } from "../tasks/work-parts";
import { useWork, type TeamView, type WorkView } from "../tasks/work-view";
import { useTeamActions } from "./team-actions";

const TITLE = "Teams";
const PER_PAGE = 13;

export function TeamsPage() {
  return (
    <PostToastProvider>
      <Page>
        <Teams />
      </Page>
    </PostToastProvider>
  );
}

function columnsOf(view: WorkView): Column<TeamView>[] {
  return [
    { key: "name", label: "Team Name", cell: (t) => <span className="font-medium">{t.name}</span>, className: "min-w-[180px]" },
    { key: "manager", label: "Manager", cell: (t) => (t.manager ? <PersonName person={view.personOf(t.manager)} /> : <UnassignedMark />), className: "min-w-[200px]" },
    { key: "employee", label: "Employee", numeric: true, cell: (t) => t.members.length.toLocaleString("en-US") },
    { key: "project", label: "Project", numeric: true, cell: (t) => t.projects.length.toLocaleString("en-US") },
    { key: "created", label: "Created On", cell: (t) => <span className="whitespace-nowrap tabular-nums">{dayOr(t.createdOn)}</span> },
  ];
}

function Teams() {
  const api = useWork();
  const { view } = api;
  const actions = useTeamActions(api);
  const [q, setQ] = React.useState("");
  const t = q.trim().toLowerCase();
  const listed = React.useMemo(
    () => (view ? view.teams.filter((x) => !t || x.name.toLowerCase().includes(t) || (x.manager && view.personOf(x.manager).name.toLowerCase().includes(t))) : []),
    [view, t],
  );
  const { page, setPage, pageCount, pageRows } = usePagedBy(listed, PER_PAGE, t);
  const columns = React.useMemo(() => (view ? columnsOf(view) : []), [view]);

  if (!view) return <Loading />;

  const people = view.teams.reduce((a, x) => a + x.members.length + (x.manager ? 1 : 0), 0);
  const none = view.teams.length === 0;
  return (
    <>
      <PageHeader
        title={TITLE}
        description={none ? undefined : `${countWords(view.teams.length, "team")} · ${countWords(people, "person", "people")} in them`}
        meta={<Badge tone="neutral">Sample teams</Badge>}
        actions={
          none ? undefined : (
            <Button type="button" hierarchy="primary" size="md" className={TAP} iconLeading={<Icon icon={Add01Icon} size={16} />} onClick={actions.create}>
              Create New Team
            </Button>
          )
        }
      />
      {none ? (
        <div className="flex justify-center rounded-xl border border-solid border-border-subtle py-24">
          <StateCard
            tone="empty"
            icon={<Icon icon={UserGroupIcon} size={32} />}
            title="No teams found"
            body="Create a new team to put a manager and their employees together."
            action={
              <Button type="button" hierarchy="secondary" size="md" className={TAP} iconLeading={<Icon icon={Add01Icon} size={16} />} onClick={actions.create}>
                Create New Team
              </Button>
            }
          />
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          <div className="border-b border-solid border-border-subtle pb-8 [container-type:inline-size]">
            <SearchInput
              value={q}
              onValueChange={setQ}
              onClear={() => setQ("")}
              placeholder="Search by team name"
              aria-label="Search by team name or manager"
              containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
            />
          </div>
          {listed.length ? (
            <>
              <DataTable<TeamView>
                caption="Teams"
                columns={columns}
                rows={pageRows}
                rowKey={(x) => x.id}
                hrefOf={(x) => teamHref(x.id)}
                rowLabel={(x) => `${x.name}, ${countWords(x.members.length, "employee")}, team details`}
                menuOf={(x) => (
                  <RowMenu
                    label={`Actions for ${x.name}`}
                    items={[
                      { id: "view", label: "View Details", href: teamHref(x.id) },
                      { id: "edit", label: "Edit", onSelect: () => actions.edit(x) },
                      { id: "delete", label: "Delete", danger: true, onSelect: () => actions.askDelete(x) },
                    ]}
                  />
                )}
              />
              <Pager page={page} pageCount={pageCount} onChange={setPage} />
            </>
          ) : (
            <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
              <p className="m-0 text-md leading-md text-text-primary">No team or manager matches “{q.trim()}”.</p>
              <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setQ("")}>
                Clear filters
              </Button>
            </div>
          )}
        </div>
      )}
      {actions.dialogs}
    </>
  );
}

function Loading() {
  return (
    <>
      <PageHeader title={TITLE} meta={<Badge tone="neutral">Sample teams</Badge>} />
      <div aria-busy="true" aria-label="Loading teams" className="flex flex-col gap-8">
        <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
        <div className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-[20px] w-full rounded-md" />
          ))}
        </div>
      </div>
    </>
  );
}

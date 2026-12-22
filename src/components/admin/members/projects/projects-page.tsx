"use client";

// Members Manage › Projects (Figma Super Admin V2 › Members Manage › Projects 1570:32671: the list
// 1570:35038 and its row menu, the blank page 1570:32672), in the panel's own parts:
// - "Projects", the line under it (how many, how many in progress), Create Project (the page's one brand
//   button: the drawer with its tasks, project-form.tsx);
// - search "Search by project name or ID"; the filters Priority (Low · Medium · High: a project's is its
//   tasks' highest, the samples' their own) and Status (Open · In Progress · Completed, and Archived);
// - the table (freelance DataTable): Project Name (and its ID) · Category · Time Worked (the tracked time on
//   its tasks) · Start Date · Deadline · Status · ⋮ View Details · Edit Project · Archive (Unarchive once
//   archived); a row opens Project Details;
// - 13 a page, the newest first; DS Skeleton rows while it's worked out; a no-match line with Clear
//   filters; the Figma's blank state (its words made a sentence) when there is no project at all.
// The samples are each team's projects (lib/admin/staff-work.ts); what the admin makes is kept in this
// browser (Prototype only). Departures: one status word ("In Progress"); status colours the list's
// (Open brand, In Progress warning, Completed success; archived neutral) on every page; an archived project
// stays in the list, marked, so it can be unarchived; days as "8-Sep-2099".

import * as React from "react";
import { Add01Icon, Folder01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Page, PageHeader, SearchInput, Skeleton, StateCard } from "@/components/ideeza";
import { DataTable, Pager, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { PostToastProvider } from "@/components/innovations/toast";
import { PRIORITIES, PRIORITY_WORD, PROJECT_STATUSES, PROJECT_STATUS_WORD, type Priority, type ProjectStatus } from "@/lib/admin/staff-work";
import { RowMenu, usePagedBy } from "../../chain/chain-parts";
import { ProjectStatusBadge, TAP, countWords, dayOr, projectHref, workedWords } from "../tasks/work-parts";
import { useWork, type ProjectView } from "../tasks/work-view";
import { useProjectActions } from "./project-actions";

const TITLE = "Projects";
const PER_PAGE = 13;
const ARCHIVED = "Archived";

type Filters = { q: string; priority: Priority | null; status: ProjectStatus | "archived" | null };
const NO_FILTERS: Filters = { q: "", priority: null, status: null };
const PRIORITY_OF = new Map(PRIORITIES.map((p) => [PRIORITY_WORD[p], p] as const));
const STATUS_OF = new Map<string, ProjectStatus | "archived">([...PROJECT_STATUSES.map((s) => [PROJECT_STATUS_WORD[s], s] as const), [ARCHIVED, "archived"]]);

export function filterProjects(list: readonly ProjectView[], f: Filters): ProjectView[] {
  const q = f.q.trim().toLowerCase();
  return list.filter(
    (p) =>
      (!q || p.name.toLowerCase().includes(q) || p.id.toLowerCase().includes(q)) &&
      (!f.priority || p.priority === f.priority) &&
      (!f.status || (f.status === "archived" ? p.archived : !p.archived && p.status === f.status)),
  );
}

export const PROJECT_COLUMNS: Column<ProjectView>[] = [
  {
    key: "name",
    label: "Project Name",
    cell: (p) => (
      <span className="flex flex-col">
        <span className="font-medium">{p.name}</span>
        <span className="text-sm leading-sm text-text-secondary">{p.id}</span>
      </span>
    ),
    className: "min-w-[220px]",
  },
  { key: "category", label: "Category", cell: (p) => p.category },
  { key: "worked", label: "Time Worked", cell: (p) => <span className="whitespace-nowrap tabular-nums">{workedWords(p.worked, p.worked > 0)}</span> },
  { key: "start", label: "Start Date", cell: (p) => <span className="whitespace-nowrap tabular-nums">{dayOr(p.start)}</span> },
  { key: "due", label: "Deadline", cell: (p) => <span className="whitespace-nowrap tabular-nums">{dayOr(p.due)}</span> },
  { key: "status", label: "Status", cell: (p) => <ProjectStatusBadge s={p.status} archived={p.archived} /> },
];

export function ProjectsPage() {
  return (
    <PostToastProvider>
      <Page>
        <Projects />
      </Page>
    </PostToastProvider>
  );
}

function Projects() {
  const api = useWork();
  const { view } = api;
  const actions = useProjectActions(api);
  const [f, setF] = React.useState<Filters>(NO_FILTERS);
  const listed = React.useMemo(() => (view ? filterProjects(view.projects, f) : []), [view, f]);
  const { page, setPage, pageCount, pageRows } = usePagedBy(listed, PER_PAGE, `${f.q}|${f.priority}|${f.status}`);

  if (!view) return <Loading />;
  const none = view.projects.length === 0;
  const running = view.projects.filter((p) => p.status === "progress" && !p.archived).length;

  return (
    <>
      <PageHeader
        title={TITLE}
        description={none ? undefined : `${countWords(view.projects.length, "project")} · ${running.toLocaleString("en-US")} in progress`}
        meta={<Badge tone="neutral">Sample projects</Badge>}
        actions={
          none ? undefined : (
            <Button type="button" hierarchy="primary" size="md" className={TAP} iconLeading={<Icon icon={Add01Icon} size={16} />} onClick={actions.create}>
              Create Project
            </Button>
          )
        }
      />
      {none ? (
        <div className="flex justify-center rounded-xl border border-solid border-border-subtle py-24">
          <StateCard
            tone="empty"
            icon={<Icon icon={Folder01Icon} size={32} />}
            title="No projects found"
            body="Create a new project to plan a team's work in tasks."
            action={
              <Button type="button" hierarchy="secondary" size="md" className={TAP} iconLeading={<Icon icon={Add01Icon} size={16} />} onClick={actions.create}>
                Create New Project
              </Button>
            }
          />
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          <div className="flex flex-wrap items-center justify-between gap-6 border-b border-solid border-border-subtle pb-8 [container-type:inline-size]">
            <SearchInput
              value={f.q}
              onValueChange={(q) => setF({ ...f, q })}
              onClear={() => setF({ ...f, q: "" })}
              placeholder="Search by project name or ID"
              aria-label="Search by project name or ID"
              containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
            />
            <div className="flex flex-wrap items-center gap-4">
              <FilterMenu
                name="Priority"
                mode="one"
                anyLabel="All"
                options={PRIORITIES.map((p) => PRIORITY_WORD[p])}
                value={f.priority ? PRIORITY_WORD[f.priority] : null}
                onChange={(v) => setF({ ...f, priority: (v && PRIORITY_OF.get(v)) || null })}
                pickedLabel={(v) => `Priority · ${v}`}
              />
              <FilterMenu
                name="Status"
                mode="one"
                anyLabel="All"
                options={[...PROJECT_STATUSES.map((s) => PROJECT_STATUS_WORD[s]), ARCHIVED]}
                value={f.status ? (f.status === "archived" ? ARCHIVED : PROJECT_STATUS_WORD[f.status]) : null}
                onChange={(v) => setF({ ...f, status: (v && STATUS_OF.get(v)) || null })}
                pickedLabel={(v) => `Status · ${v}`}
              />
            </div>
          </div>
          {listed.length ? (
            <>
              <DataTable<ProjectView>
                caption="Projects"
                columns={PROJECT_COLUMNS}
                rows={pageRows}
                rowKey={(p) => p.id}
                hrefOf={(p) => projectHref(p.id)}
                rowLabel={(p) => `${p.name}, ${p.id}, project details`}
                menuOf={(p) => (
                  <RowMenu
                    label={`Actions for ${p.name}`}
                    items={[
                      { id: "view", label: "View Details", href: projectHref(p.id) },
                      { id: "edit", label: "Edit Project", onSelect: () => actions.edit(p) },
                      { id: "archive", label: p.archived ? "Unarchive" : "Archive", onSelect: () => actions.archive(p) },
                    ]}
                  />
                )}
              />
              <Pager page={page} pageCount={pageCount} onChange={setPage} />
            </>
          ) : (
            <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
              <p className="m-0 text-md leading-md text-text-primary">{f.q.trim() ? `No project matches “${f.q.trim()}” with these filters.` : "No project matches these filters."}</p>
              <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setF(NO_FILTERS)}>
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
      <PageHeader title={TITLE} meta={<Badge tone="neutral">Sample projects</Badge>} />
      <div aria-busy="true" aria-label="Loading projects" className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-full max-w-[240px] rounded-lg" />
        </div>
        <div className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
          {Array.from({ length: 13 }, (_, i) => (
            <Skeleton key={i} className="h-[20px] w-full rounded-md" />
          ))}
        </div>
      </div>
    </>
  );
}

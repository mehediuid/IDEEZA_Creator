"use client";

// Users › Projects & Products (Figma Super Admin V2 › Project & product, 5152:947826), every frame in the
// panel's own parts, laid out as Orders and User Management are: the page header (no main action: the
// admin doesn't make projects), search and the Figma's three filters (Project Type · Activity · Date
// Range, the blog list's own date range calendar), one table (freelance DataTable with the ⋮ menu on each
// row), 10 a page; while this browser is read, the Figma's loading rows (DS Skeleton); no project at all,
// the DS state card (the Figma's blank screen); nothing matching, the Job Posts line.
//
// The Project column shows the picture, the name and the Figma's mint mark after it (its words on hover).
// A row opens the project's page (/admin/users/projects/<id>); its ⋮ menu has View details and Restrict
// (Lift restriction on a restricted one). Prototype only: lib/admin/projects.ts.

import * as React from "react";
import { projectsCreatedOf } from "@/lib/admin/dashboard-data";
import { sampleWords } from "@/lib/admin/words";
import { useRouter } from "next/navigation";
import { Folder01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Page, PageHeader, SearchInput, SelectMenu, Skeleton, StateCard } from "@/components/ideeza";
import { DataTable, Pager, usePaged, type Column } from "@/components/freelance/kit";
import { PartThumb } from "@/components/manufacturing/kit";
import { PostToastProvider } from "@/components/innovations/toast";
import { DateRangeFilter } from "@/components/blog/list/date-range-filter";
import { rangeLabel } from "@/lib/blog/date-range";
import {
  ACTIVITIES,
  NO_PROJECT_FILTERS,
  PROJECT_TYPES,
  STATUS_WORD,
  TYPE_WORD,
  createdWords,
  filterProjects,
  isFiltered,
  projectsOf,
  type AdminProject,
  type ProjectFilters,
  type ProjectType,
} from "@/lib/admin/projects";
import { useToday } from "../dashboard/period";
import { adminHref } from "../nav";
import { MintMark, ProjectMenu, StatusCell, useRestrictActions, type RestrictTarget } from "./project-parts";
import { useAdminProjects } from "./use-admin-projects";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";

export const PROJECTS_TITLE = "Projects & Products";
export const PROJECTS_HREF = adminHref("users/projects");
export const projectHref = (id: string) => `${PROJECTS_HREF}/${encodeURIComponent(id)}`;
export const productHref = (projectId: string, productId: string) => `${projectHref(projectId)}/products/${encodeURIComponent(productId)}`;

/** What the restrict and lift dialogs need of a project. */
export const projectTarget = (p: AdminProject): RestrictTarget => ({
  key: p.id,
  kind: "project",
  name: p.title,
  creator: p.creator.name,
  status: p.status,
  until: p.restriction?.until ?? null,
});

export function ProjectsPage() {
  return (
    <PostToastProvider>
      <Page>
        <Projects />
      </Page>
    </PostToastProvider>
  );
}

// ── The table ────────────────────────────────────────────────────────────────

function ProjectCell({ p }: { p: AdminProject }) {
  return (
    <span className="flex w-[216px] items-center gap-5 [@container(min-width:720px)_and_(max-width:1119.98px)]:w-[160px]">
      <PartThumb src={p.image} size={40} />
      <span className="flex min-w-0 items-center">
        {/* Two lines before it cuts: a project's name is how the admin finds it. */}
        <span className="line-clamp-2 text-md font-medium leading-md text-text-primary">
          {p.title}
          <span className="ml-2 inline-flex align-middle">
            <MintMark mint={p.mint} />
          </span>
        </span>
      </span>
    </span>
  );
}

/** The name, as the Figma's column (their picture is on the project's page); the demo account says so. */
function CreatorCell({ p }: { p: AdminProject }) {
  return (
    <span className="flex min-w-0 max-w-[160px] flex-col gap-1 [@container(min-width:720px)_and_(max-width:1119.98px)]:max-w-[112px]">
      <span className="truncate">{p.creator.name}</span>
      {p.creator.note && <span className="truncate text-sm leading-sm text-text-secondary">{p.creator.note}</span>}
    </span>
  );
}

/** Eight columns, as the Figma: a little less room either side of each, so they fit beside the sidebar
 *  on a 1387 px screen. */
const CELL = "px-4 [@container(min-width:1120px)]:px-6";

const COLUMNS: readonly Column<AdminProject>[] = [
  { key: "project", label: "Project name", className: CELL, cell: (p) => <ProjectCell p={p} /> },
  { key: "creator", label: "Created by", className: CELL, cell: (p) => <CreatorCell p={p} /> },
  { key: "type", label: "Project type", className: CELL, cell: (p) => TYPE_WORD[p.type] },
  { key: "activity", label: "Activity", className: CELL, cell: (p) => p.activity.label },
  { key: "products", label: "Products", className: CELL, numeric: true, cell: (p) => <span className="tabular-nums">{p.products.length}</span> },
  { key: "market", label: "Marketplace", className: CELL, cell: (p) => (p.marketplace ? "Yes" : "No") },
  { key: "created", label: "Created on", className: CELL, cell: (p) => <span className="whitespace-nowrap">{createdWords(p)}</span> },
  { key: "status", label: "Status", className: CELL, cell: (p) => <StatusCell status={p.status} until={p.restriction?.until ?? null} /> },
];

// ── The page ─────────────────────────────────────────────────────────────────

/** The badge says how many of the platform's projects the samples are. */
const headerOf = (words = "Sample projects") => <PageHeader title={PROJECTS_TITLE} meta={<Badge tone="neutral">{words}</Badge>} />;

function Projects() {
  const today = useToday();
  const router = useRouter();
  const { store, setRestriction, restore, keep } = useAdminProjects();
  const [filters, setFilters] = React.useState<ProjectFilters>(NO_PROJECT_FILTERS);

  const rows = React.useMemo(() => (today && store ? projectsOf(store, today) : []), [today, store]);
  const shown = React.useMemo(() => filterProjects(rows, filters), [rows, filters]);
  const { page, setPage, pageCount, pageRows } = usePaged(
    shown,
    `${filters.q}|${filters.type}|${filters.activity}|${filters.range?.from ?? ""}|${filters.range?.to ?? ""}`,
  );
  const { act, dialogs } = useRestrictActions({ today, setRestriction, restore, keep, onDetails: (id) => router.push(projectHref(id)) });

  if (!today || !store) return <Loading />;
  const sample = sampleWords(rows.length, "projects", projectsCreatedOf(today));

  if (rows.length === 0) {
    return (
      <>
        {headerOf(sample)}
        <div className="flex justify-center py-32">
          <StateCard
            tone="empty"
            icon={<Icon icon={Folder01Icon} size={32} />}
            title="No projects yet"
            body="Projects show here once a creator makes one."
          />
        </div>
      </>
    );
  }

  return (
    <>
      {headerOf(sample)}
      <div className="flex flex-col gap-8">
        <Toolbar filters={filters} onFilters={setFilters} />
        {shown.length > 0 ? (
          <>
            <DataTable<AdminProject>
              caption={PROJECTS_TITLE}
              columns={COLUMNS}
              rows={pageRows}
              rowKey={(p) => p.id}
              hrefOf={(p) => projectHref(p.id)}
              rowLabel={(p) => `${p.title}, made by ${p.creator.name}, ${STATUS_WORD[p.status]}, open the project`}
              menuOf={(p) => <ProjectMenu name={p.title} status={p.status} onAction={(a) => act(projectTarget(p), a)} />}
            />
            <Pager page={page} pageCount={pageCount} onChange={setPage} />
          </>
        ) : (
          <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
            <p className="m-0 text-md leading-md text-text-primary">{noMatchWords(filters)}</p>
            {isFiltered(filters) && (
              <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setFilters(NO_PROJECT_FILTERS)}>
                Show all projects
              </Button>
            )}
          </div>
        )}
      </div>
      {dialogs}
    </>
  );
}

function noMatchWords(f: ProjectFilters): string {
  const q = f.q.trim();
  const activity = ACTIVITIES.find((a) => a.id === f.activity)?.label;
  const parts = [
    f.type !== "all" ? `that are ${TYPE_WORD[f.type]}` : null,
    activity ? `with the activity ${activity}` : null,
    f.range ? `made ${rangeLabel(f.range)}` : null,
  ].filter(Boolean);
  if (q) return `No projects match “${q}”${parts.length ? ` ${parts.join(", ")}` : ""}.`;
  return `No projects ${parts.join(", ")}.`;
}

// ── Search and the filters ───────────────────────────────────────────────────

const TYPE_FILTER = [{ value: "all", label: "All types" }, ...PROJECT_TYPES.map((t) => ({ value: t, label: TYPE_WORD[t] }))] as { value: ProjectType | "all"; label: string }[];
const ACTIVITY_FILTER = [{ value: "all", label: "All activities" }, ...ACTIVITIES.map((a) => ({ value: a.id, label: a.label }))];

function Toolbar({ filters, onFilters }: { filters: ProjectFilters; onFilters: (f: ProjectFilters) => void }) {
  const set = <K extends keyof ProjectFilters>(k: K, v: ProjectFilters[K]) => onFilters({ ...filters, [k]: v });
  return (
    // Search on the left, the Figma's three filters on the right; narrower, the filters take their own row.
    <div className="flex flex-wrap items-center justify-between gap-6">
      <SearchInput
        value={filters.q}
        onValueChange={(q) => set("q", q)}
        onClear={() => set("q", "")}
        placeholder="Search by project or creator"
        aria-label="Search by project, product or creator"
        containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
      />
      <div className="grid w-full grid-cols-2 gap-4 [&>*:nth-child(3)]:col-span-2 [@container(min-width:560px)]:grid-cols-3 [@container(min-width:560px)]:[&>*:nth-child(3)]:col-span-1 [@container(min-width:1080px)]:flex [@container(min-width:1080px)]:w-auto">
        <SelectMenu<ProjectType | "all"> value={filters.type} onChange={(v) => set("type", v)} options={TYPE_FILTER} placeholder="Project type" ariaLabel="Project type" className="[@container(min-width:1080px)]:w-[160px]" />
        <SelectMenu<string> value={filters.activity} onChange={(v) => set("activity", v)} options={ACTIVITY_FILTER} placeholder="Activity" ariaLabel="Activity" className="[@container(min-width:1080px)]:w-[208px]" />
        <DateRangeFilter value={filters.range} onChange={(r) => set("range", r)} className="w-full [@container(min-width:1080px)]:w-auto" />
      </div>
    </div>
  );
}

// ── Loading (the panel's loading rows) ───────────────────────────────────────

function Loading() {
  return (
    <>
      {headerOf()}
      <div aria-busy="true" aria-label="Loading projects" className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-full max-w-[560px] rounded-lg" />
        </div>
        <div className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
          {Array.from({ length: 10 }, (_, i) => (
            <Skeleton key={i} className="h-[20px] w-full rounded-md" />
          ))}
        </div>
      </div>
    </>
  );
}

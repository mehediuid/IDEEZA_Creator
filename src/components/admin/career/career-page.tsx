"use client";

// Career (Figma Super Admin V2 › "Career", 2054:72355: the list 2054:72356, blank 2054:75100, the filters
// 2054:76136 … 2054:76307, the ⋮ menus 2054:72530 / 2054:72701, Add New Job 2054:72872 … 2054:75353, Edit
// 2054:74517, Job Details 2054:74721, Delete 2054:74928): IDEEZA's own job posts, drawn as the Figma with
// the panel's own parts.
// - Header: "Career" and the panel's "Sample job posts" badge.
// - Toolbar, one row: search "Search by job title" at the left; "Job Position" ▾ (the titles posted),
//   "Type" ▾, "Skills" ▾ (the skill levels, several at once), "Deadline" (the blog's date range) and "Add
//   New Job" (the page's one brand fill) at the right; a hairline under it. The filters' options are the
//   form's words (one set: the Figma's filter said "Full time" / "Contractual" where the form says
//   "Full-Time" / "Freelance").
// - Table (freelance DataTable): Job Title · Job Type · Work Model · Skill Level · Salary Range · Salary Type ·
//   Deadline · ⋮ the Figma's menu: View Details · Edit · Deactivate · Delete; an inactive post's row reads
//   faded and its menu is View Details · Edit · Activate · Delete with Edit and Delete greyed with why. A row
//   opens Job Details (?job=<id>); Add New Job ?job=new; Edit ?job=<id>&edit=1.
// - Job Details (DS ModalFrame, a sheet on a phone): the Figma's frame — the post's name and department in
//   the middle, then Job Type · Compensation · Skill Level at the left and Job Posted · Last Date of
//   Application with the Job Description at the right.
// - Deactivate / Activate say themselves in a toast with Undo; Delete asks first (DS ConfirmDialog, the
//   Figma's words with "Are Your sure" fixed), then a toast with Undo; Add and Update the same.
// - States: DS Skeleton rows while this browser is read; nothing at all = DS StateCard with the Figma's
//   empty words filled in and a secondary Add New Job; nothing matching = the line with Clear filters.

import * as React from "react";
import { Briefcase01Icon, Delete02Icon, MoreVerticalIcon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, ConfirmDialog, Divider, IconButton, Menu, ModalFrame, Page, PageHeader, SearchInput, Skeleton, StateCard, type MenuItem } from "@/components/ideeza";
import { DataTable, Pager, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { DateRangeFilter } from "@/components/blog/list/date-range-filter";
import { ArticleBody } from "@/components/blog/article/article-body";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import { useToday } from "@/components/admin/members/use-members";
import { NoMatch, Rows, TAP, usePagedBy } from "@/components/admin/nft/nft-parts";
import {
  COMP_TYPE_WORD,
  EMPTY_CAREER,
  EMPTY_JOB_FORM,
  JOB_ACTION_WORD,
  JOB_TYPES,
  JOB_TYPE_WORD,
  NO_JOB_FILTERS,
  SKILL_LEVELS,
  SKILL_LEVEL_WORD,
  WORK_MODEL_WORD,
  addJobOf,
  editJobOf,
  filterJobs,
  jobActionsOf,
  jobDayWords,
  jobFormOf,
  jobsOf,
  nextJobIdOf,
  titlesOf,
  withActive,
  withoutJob,
  type CareerStore,
  type Job,
  type JobFilters,
  type JobForm,
  type JobType,
  type SkillLevel,
} from "@/lib/admin/career";
import { cn } from "@/lib/utils";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { JobFormDrawer } from "./job-form";
import { useCareerStore } from "./use-career";

const TITLE = "Career";
const META = <Badge tone="neutral">Sample job posts</Badge>;
/** The Figma's rows a page. */
const PAGE_SIZE = 14;
const FULL = "This browser's storage is full, so that wasn't saved.";
/** A deactivated post's cells read faded, as the Figma's inactive row. */
const FADED = "opacity-[var(--opacity-disabled)]";

export function CareerPage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <Career />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

function AddButton({ onClick, hierarchy = "primary" }: { onClick: () => void; hierarchy?: "primary" | "secondary" }) {
  return (
    <Button type="button" hierarchy={hierarchy} size="md" className={TAP} iconLeading={<Icon icon={PlusSignIcon} size={16} />} onClick={onClick}>
      Add New Job
    </Button>
  );
}

/** ?job=<id> (details), ?job=<id>&edit=1 (the form), ?job=new. Back closes what opened. */
function useJobInAddress() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const id = params.get("job");
  const editing = params.get("edit") === "1";
  const go = (next: { job?: string; edit?: boolean } | null, replace = false) => {
    const p = new URLSearchParams(params.toString());
    p.delete("job");
    p.delete("edit");
    if (next?.job) p.set("job", next.job);
    if (next?.edit) p.set("edit", "1");
    const q = p.toString();
    const href = q ? `${pathname}?${q}` : pathname;
    if (replace) router.replace(href, { scroll: false });
    else router.push(href, { scroll: false });
  };
  const hrefWith = (job: string) => {
    const p = new URLSearchParams(params.toString());
    p.set("job", job);
    p.delete("edit");
    return `${pathname}?${p.toString()}`;
  };
  return { id, editing, go, hrefWith };
}

function Career() {
  const toast = usePostToast();
  const today = useToday();
  const { store, update, restore } = useCareerStore();
  const address = useJobInAddress();
  const [filters, setFilters] = React.useState<JobFilters>(NO_JOB_FILTERS);
  const [asking, setAsking] = React.useState<Job | null>(null);

  const list = React.useMemo(() => (store && today ? jobsOf(store, today) : null), [store, today]);
  const shown = React.useMemo(() => (list ? filterJobs(list, filters) : []), [list, filters]);
  const resetKey = `${filters.q}|${filters.title}|${filters.jobType}|${filters.levels.join(",")}|${filters.deadline?.from ?? ""}-${filters.deadline?.to ?? ""}`;
  const { page, setPage, pageCount, pageRows } = usePagedBy(shown, resetKey, PAGE_SIZE);

  if (!store || !list || !today) return <Loading />;

  const adding = address.id === "new";
  const open = address.id && !adding ? (list.find((j) => j.id === address.id) ?? null) : null;

  /** Changes the record, says so with Undo (the record put back as it was). */
  const change = (next: (x: CareerStore) => CareerStore, words: string) => {
    const before = store ?? EMPTY_CAREER;
    if (!update(next)) {
      toast(FULL);
      return false;
    }
    toast(words, () => restore(before));
    return true;
  };

  const setActive = (j: Job, active: boolean) =>
    change((x) => withActive(x, j.id, active), active ? `${j.title} is active again.` : `${j.title} is inactive. People can't apply until you activate it.`);

  const faded = (j: Job, node: React.ReactNode) => <span className={cn("block", !j.active && FADED)}>{node}</span>;

  const columns: readonly Column<Job>[] = [
    { key: "title", label: "Job Title", cell: (j) => faded(j, <span className="block min-w-[160px]">{j.title}</span>) },
    { key: "type", label: "Job Type", cell: (j) => faded(j, <span className="whitespace-nowrap">{JOB_TYPE_WORD[j.jobType]}</span>) },
    { key: "model", label: "Work Model", cell: (j) => faded(j, <span className="whitespace-nowrap">{WORK_MODEL_WORD[j.workModel]}</span>) },
    { key: "level", label: "Skill Level", cell: (j) => faded(j, SKILL_LEVEL_WORD[j.level]) },
    { key: "range", label: "Salary Range", cell: (j) => faded(j, <span className="whitespace-nowrap tabular-nums">{j.range}</span>) },
    { key: "comp", label: "Salary Type", cell: (j) => faded(j, <span className="whitespace-nowrap">{COMP_TYPE_WORD[j.compType]}</span>) },
    { key: "deadline", label: "Deadline", cell: (j) => faded(j, <span className="whitespace-nowrap tabular-nums">{jobDayWords(j.deadline)}</span>) },
  ];

  const menuOf = (j: Job) => {
    const items: MenuItem[] = jobActionsOf(j).map(({ action, held }) => ({
      id: action,
      label: JOB_ACTION_WORD[action],
      danger: action === "delete",
      disabled: !!held,
      hint: held ?? undefined,
      onSelect: () => {
        if (action === "view") address.go({ job: j.id });
        else if (action === "edit") address.go({ job: j.id, edit: true });
        else if (action === "deactivate") setActive(j, false);
        else if (action === "activate") setActive(j, true);
        else setAsking(j);
      },
    }));
    return <RowMenu label={`Manage ${j.title}, ${j.department}`} items={items} />;
  };

  const save = (form: JobForm): boolean => {
    if (adding) {
      const r = addJobOf(store, form, today);
      if (!r) return false;
      const ok = change(() => r.store, `${r.job.title} posted.`);
      if (ok) {
        setFilters(NO_JOB_FILTERS);
        address.go(null, true);
      }
      return ok;
    }
    if (!open) return false;
    const r = editJobOf(store, open, form, today);
    if (!r) return false;
    const ok = change(() => r.store, `${r.job.title} updated.`);
    if (ok) address.go({ job: open.id }, true);
    return ok;
  };

  return (
    <>
      <PageHeader title={TITLE} meta={META} />
      {list.length === 0 ? (
        <div className="flex justify-center py-32">
          <StateCard
            tone="empty"
            icon={<Icon icon={Briefcase01Icon} size={32} />}
            title="No job posts found"
            body="Please create a new job post."
            action={<AddButton hierarchy="secondary" onClick={() => address.go({ job: "new" })} />}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          <Toolbar filters={filters} onFilters={setFilters} titles={titlesOf(list)} add={<AddButton onClick={() => address.go({ job: "new" })} />} />
          {shown.length > 0 ? (
            <>
              <DataTable<Job>
                caption="IDEEZA's job posts"
                columns={columns}
                rows={pageRows}
                rowKey={(j) => j.id}
                hrefOf={(j) => address.hrefWith(j.id)}
                linkScroll={false}
                rowLabel={(j) => `${j.title}, ${j.department}${j.active ? "" : ", inactive"}, open its details`}
                menuOf={menuOf}
              />
              <Pager page={page} pageCount={pageCount} onChange={setPage} />
            </>
          ) : (
            <NoMatch words={noMatchWords(filters)} onClear={() => setFilters(NO_JOB_FILTERS)} />
          )}
        </div>
      )}

      {open && !address.editing && (
        <JobDetails job={open} onClose={() => address.go(null)} />
      )}
      {(adding || (open && address.editing)) && (
        <JobFormDrawer
          key={address.id ?? "none"}
          original={adding ? null : open}
          initial={adding || !open ? EMPTY_JOB_FORM : jobFormOf(open)}
          articleId={`career-${adding ? nextJobIdOf(store) : open?.id}`}
          today={today}
          onSave={save}
          onClose={() => (adding ? address.go(null) : address.go({ job: open?.id }, true))}
        />
      )}
      <ConfirmDialog
        open={!!asking}
        title="Delete Job Post"
        confirmLabel="Yes, Delete"
        icon={Delete02Icon}
        onCancel={() => setAsking(null)}
        onConfirm={() => {
          const j = asking;
          setAsking(null);
          if (j) change((x) => withoutJob(x, j.id), `${j.title} deleted.`);
        }}
      >
        Are you sure you want to delete this job post from your career list? If you delete this now, it will be permanently deleted from your career list.
      </ConfirmDialog>
    </>
  );
}

function noMatchWords(f: JobFilters): string {
  const q = f.q.trim();
  if (q && f.title === "all" && f.jobType === "all" && !f.levels.length && !f.deadline) return `No job posts match “${q}”.`;
  return "No job posts match these filters.";
}

// ── Job Details ──────────────────────────────────────────────────────────────

function JobDetails({ job, onClose }: { job: Job; onClose: () => void }) {
  const facts: [string, string][] = [
    ["Job Type", JOB_TYPE_WORD[job.jobType]],
    ["Compensation", job.range],
    ["Skill Level", SKILL_LEVEL_WORD[job.level]],
  ];
  return (
    <ModalFrame open onClose={onClose} title="Job Details" size="lg" sheet>
      <div className="flex flex-col gap-8">
        <div className="flex flex-col items-center gap-1 text-center">
          <p className="m-0 text-lg font-semibold leading-lg text-text-primary">{job.title}</p>
          <p className="m-0 text-md leading-md text-text-secondary">{job.department}</p>
        </div>
        <Divider />
        <div className="grid gap-10 md:grid-cols-[minmax(0,1fr)_minmax(0,3fr)]">
          <dl className="m-0 flex flex-col gap-6">
            {facts.map(([k, v]) => (
              <div key={k} className="flex flex-col gap-1">
                <dt className="text-md font-medium leading-md text-text-primary">{k}</dt>
                <dd className="m-0 text-md leading-md text-text-secondary">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="flex min-w-0 flex-col gap-8">
            <dl className="m-0 flex flex-col gap-3">
              <div className="flex flex-wrap gap-2">
                <dt className="text-md font-medium leading-md text-text-primary">Job Posted :</dt>
                <dd className="m-0 text-md leading-md text-text-secondary">{jobDayWords(job.postedOn)}</dd>
              </div>
              <div className="flex flex-wrap gap-2">
                <dt className="text-md font-medium leading-md text-text-primary">Last Date of Application :</dt>
                <dd className="m-0 text-md leading-md text-text-secondary">{jobDayWords(job.deadline)}</dd>
              </div>
            </dl>
            <Divider />
            <ArticleBody doc={job.description} headingOffset={2} />
          </div>
        </div>
      </div>
    </ModalFrame>
  );
}

// ── Search and the four filters ──────────────────────────────────────────────

const TYPE_OF = new Map(JOB_TYPES.map((t) => [JOB_TYPE_WORD[t], t] as const));
const LEVEL_OF = new Map(SKILL_LEVELS.map((l) => [SKILL_LEVEL_WORD[l], l] as const));

function Toolbar({ filters, onFilters, titles, add }: { filters: JobFilters; onFilters: (f: JobFilters) => void; titles: string[]; add: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-6 [container-type:inline-size]">
        <SearchInput
          value={filters.q}
          onValueChange={(q) => onFilters({ ...filters, q })}
          onClear={() => onFilters({ ...filters, q: "" })}
          placeholder="Search by job title"
          aria-label="Search the job posts by title"
          containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[256px]"
        />
        <div className="flex flex-wrap items-center gap-4">
          <FilterMenu
            name="Job Position"
            mode="one"
            anyLabel="All"
            options={titles}
            value={filters.title === "all" ? null : filters.title}
            onChange={(v) => onFilters({ ...filters, title: v ?? "all" })}
            pickedLabel={(v) => `Job Position · ${v}`}
          />
          <FilterMenu
            name="Type"
            mode="one"
            anyLabel="All"
            options={JOB_TYPES.map((t) => JOB_TYPE_WORD[t])}
            value={filters.jobType === "all" ? null : JOB_TYPE_WORD[filters.jobType]}
            onChange={(v) => onFilters({ ...filters, jobType: ((v ? TYPE_OF.get(v) : undefined) ?? "all") as JobType | "all" })}
            pickedLabel={(v) => `Type · ${v}`}
          />
          <FilterMenu
            name="Skills"
            mode="many"
            options={SKILL_LEVELS.map((l) => SKILL_LEVEL_WORD[l])}
            value={filters.levels.map((l) => SKILL_LEVEL_WORD[l])}
            onChange={(v) => onFilters({ ...filters, levels: (v as string[]).map((w) => LEVEL_OF.get(w)).filter((l): l is SkillLevel => !!l) })}
          />
          <DateRangeFilter label="Deadline" value={filters.deadline} onChange={(deadline) => onFilters({ ...filters, deadline })} />
          {add}
        </div>
      </div>
      <Divider />
    </div>
  );
}

/** The row's ⋮: the DS Menu on a DS IconButton, above the row's link. */
function RowMenu({ label, items }: { label: string; items: MenuItem[] }) {
  return (
    <Menu
      label={label}
      align="end"
      items={items}
      trigger={(props) => (
        <IconButton {...props} hierarchy="ghost" size="sm" aria-label={label} className="relative z-sticky" icon={<Icon icon={MoreVerticalIcon} size={20} />} />
      )}
    />
  );
}

function Loading() {
  return (
    <>
      <PageHeader title={TITLE} meta={META} />
      <div aria-busy="true" className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[36px] w-full max-w-[256px] rounded-lg" />
          <Skeleton className="h-[40px] w-full max-w-[640px] rounded-lg" />
        </div>
        <Rows label="Loading the job posts" />
      </div>
    </>
  );
}

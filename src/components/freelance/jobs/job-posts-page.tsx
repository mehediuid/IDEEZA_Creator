"use client";

// Freelance › Job Posts (plan A03, A22–A25 and E19, one table per D9):
// - No job yet: the empty state (S01) with + Post Your First Job.
// - Otherwise "My Jobs" with + Post a Job (S09), the counted boxes Active Jobs · Offers pending ·
//   Total jobs, Search jobs… and Status, and one table: Job · Budget · Type · Proposals · Direct
//   offer · Status · Posted, the offer's end date under its status; 10 a page.
// - A Draft row opens Post a Job on Review (X8); any other row, and a Proposals count, the job page.
// - Back from Save as Draft (`?saved=draft`): the toast says so once.

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight02Icon, PackageOpenIcon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, buttonVariants, PageHeader, StateCard } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { FreelanceFrame } from "@/components/freelance/freelance-frame";
import { DataTable, DateText, JobStateChip, ListToolbar, Pager, StatCards, usePaged, type Column } from "@/components/freelance/kit";
import { categoryLabel, PAY_WORD } from "@/lib/freelance/catalog";
import { filterJobRows, JOB_FILTERS, jobRows, offerEndedWord, type JobFilter, type JobRow } from "@/lib/freelance/job-posts";
import { budgetText, dateText } from "@/lib/freelance/money";
import { editJobHref, FREELANCE_HREF, jobHref, NEW_JOB_HREF } from "@/lib/freelance/routes";
import { JOB_STATE_LABEL, jobStats } from "@/lib/freelance/rules";
import { useFreelance } from "@/lib/freelance/store";
import { TAP } from "./fields";

export function JobPostsPage() {
  return (
    <FreelanceFrame active="jobs">
      <JobPosts />
      <React.Suspense fallback={null}>
        <SavedToast />
      </React.Suspense>
    </FreelanceFrame>
  );
}

const rowHref = (r: JobRow): string => (r.job.status === "draft" ? editJobHref(r.job.id, true) : jobHref(r.job.id));

const DASH = <span className="text-text-secondary">—</span>;

const COLUMNS: readonly Column<JobRow>[] = [
  {
    key: "job",
    label: "Job",
    cell: (r) => (
      <span className="flex min-w-0 max-w-[340px] flex-col">
        <span className="line-clamp-1 [overflow-wrap:anywhere]">{r.job.title}</span>
        <span className="line-clamp-1 text-sm font-regular leading-sm text-text-secondary">{r.job.category ? categoryLabel(r.job.category) : "No category"}</span>
      </span>
    ),
  },
  { key: "budget", label: "Budget", cell: (r) => <span className="whitespace-nowrap tabular-nums">{budgetText(r.job)}</span> },
  { key: "type", label: "Type", cell: (r) => PAY_WORD[r.job.payType] },
  {
    key: "proposals",
    label: "Proposals",
    // A draft isn't posted, so it has no proposals to open.
    cell: (r) =>
      r.job.status === "draft" ? (
        DASH
      ) : (
        <Link
          href={`${jobHref(r.job.id)}#proposals`}
          aria-label={`${r.proposals} ${r.proposals === 1 ? "proposal" : "proposals"} on ${r.job.title}`}
          className="relative z-[1] inline-flex min-h-[32px] items-center gap-[8px] rounded-sm text-text-primary outline-none transition-colors duration-fast hover:text-text-brand focus-visible:ring-2 focus-visible:ring-border-focus [@media(pointer:coarse)]:min-h-[var(--touch-min)]"
        >
          <span className="tabular-nums">{r.proposals}</span>
          <Icon icon={ArrowRight02Icon} size={18} />
        </Link>
      ),
  },
  {
    key: "offer",
    label: "Direct offer",
    cell: (r) => {
      if (!r.freelancer) return DASH;
      const ended = offerEndedWord(r.offer);
      return (
        <span className="inline-flex flex-col">
          <span className="whitespace-nowrap">{r.freelancer.name}</span>
          {ended && <span className="text-sm leading-sm text-text-secondary">{ended}</span>}
        </span>
      );
    },
  },
  {
    key: "status",
    label: "Status",
    cell: (r) => (
      <span className="inline-flex flex-col items-end gap-[4px] [@container(min-width:720px)]:items-start">
        <JobStateChip state={r.state} label={JOB_STATE_LABEL[r.state]} />
        {r.state === "offerPending" && r.offer && <span className="whitespace-nowrap text-sm leading-sm text-text-secondary">Expires {dateText(r.offer.expiresAt)}</span>}
      </span>
    ),
  },
  { key: "posted", label: "Posted", cell: (r) => (r.job.postedAt ? <span className="whitespace-nowrap"><DateText at={r.job.postedAt} /></span> : DASH) },
];

function PostJobLink({ label, size = "lg" }: { label: string; size?: "md" | "lg" }) {
  return (
    <Link href={NEW_JOB_HREF} className={buttonVariants({ hierarchy: "primary", size, className: TAP })}>
      <Icon icon={PlusSignIcon} size={size === "lg" ? 18 : 16} />
      {label}
    </Link>
  );
}

function JobPosts() {
  const { data, now } = useFreelance();
  const [query, setQuery] = React.useState("");
  const [filter, setFilter] = React.useState<JobFilter>("all");
  const rows = React.useMemo(() => jobRows(data, now), [data, now]);
  const shown = React.useMemo(() => filterJobRows(rows, query, filter), [rows, query, filter]);
  const { page, setPage, pageCount, pageRows } = usePaged(shown, `${query}|${filter}`);

  if (!data.jobs.length) {
    // A03 (S01): the page is only the empty state; its h1 is for assistive tech.
    return (
      <>
        <h1 className="sr-only">My Jobs</h1>
        <div className="flex justify-center py-[64px]">
          <StateCard
            tone="empty"
            icon={<Icon icon={PackageOpenIcon} size={36} />}
            title="No jobs posted yet"
            body="Post your first job to start receiving proposals from skilled freelancers. It's free to post — you only pay when you're ready to hire."
            action={<PostJobLink label="Post Your First Job" />}
          />
        </div>
      </>
    );
  }

  const stats = jobStats(data.jobs);
  const filtered = query.trim() || filter !== "all";

  return (
    <>
      <PageHeader title="My Jobs" actions={<PostJobLink label="Post a Job" />} />
      <div className="flex flex-col gap-[24px]">
        <StatCards
          items={[
            { label: "Active Jobs", value: stats.active },
            { label: "Offers pending", value: stats.offersPending },
            { label: "Total jobs", value: stats.total },
          ]}
        />
        <div className="flex flex-col gap-[16px]">
          <ListToolbar<JobFilter>
            query={query}
            onQuery={setQuery}
            placeholder="Search jobs…"
            status={filter}
            onStatus={setFilter}
            statuses={JOB_FILTERS.map((f) => ({ value: f.value, label: f.label }))}
          />
          {shown.length > 0 ? (
            <>
              <DataTable<JobRow>
                caption="My jobs"
                columns={COLUMNS}
                rows={pageRows}
                rowKey={(r) => r.job.id}
                hrefOf={rowHref}
                rowLabel={(r) => `${r.job.title}, ${JOB_STATE_LABEL[r.state]}${r.job.status === "draft" ? ", opens Review & Post" : ""}`}
              />
              <Pager page={page} pageCount={pageCount} onChange={setPage} />
            </>
          ) : (
            <div role="status" className="flex flex-col items-start gap-[8px] rounded-xl border border-solid border-border-subtle px-[16px] py-[20px]">
              <p className="m-0 text-md leading-md text-text-primary">
                {query.trim() ? `No jobs match “${query.trim()}”${filter !== "all" ? ` with the status ${JOB_STATE_LABEL[filter]}` : ""}.` : `No jobs with the status ${filter === "all" ? "" : JOB_STATE_LABEL[filter]}.`}
              </p>
              {filtered && (
                <Button
                  type="button"
                  hierarchy="secondary"
                  size="md"
                  className={TAP}
                  onClick={() => {
                    setQuery("");
                    setFilter("all");
                  }}
                >
                  Show all jobs
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

/** Back from Save as Draft: one toast, then the address loses `?saved=`. */
function SavedToast() {
  const params = useSearchParams();
  const router = useRouter();
  const toast = usePostToast();
  const saved = params.get("saved");
  React.useEffect(() => {
    if (saved !== "draft") return;
    toast("Draft saved");
    router.replace(FREELANCE_HREF, { scroll: false });
  }, [saved, toast, router]);
  return null;
}

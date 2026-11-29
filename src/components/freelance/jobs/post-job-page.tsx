"use client";

// Post a Job (plan A04–A21, S02–S08), also Edit Job (A26) and a Draft reopened (X8):
// - /freelance/jobs/new — a new job, step 1.
// - /freelance/jobs/<id>/edit — an open job: Edit Job, filled in, its last button "Save changes"
//   (editJob), back to the job page. A draft: Post a Job filled in, opened on Review with
//   `?step=review`; Save as Draft keeps it a draft and Post Job Now posts it (postJob with its id).
//   A closed job or an id that isn't there shows a state card with the way back.
// The main button names the next step and stays greyed with the step's reason until it can go
// (A10). Post Job Now opens "Job Successfully Posted" (A21): Continue to Hire → the job page,
// × → Job Posts. Every write goes through changeFreelance + rules.

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Briefcase01Icon, FileNotFoundIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Banner, Button, buttonVariants, ModalFrame, NARROW_COLUMN, PageHeader, StateCard } from "@/components/ideeza";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { FreelanceFrame } from "@/components/freelance/freelance-frame";
import { Panel } from "@/components/freelance/kit";
import { jobFormOf, type JobForm } from "@/lib/freelance/job-posts";
import { FREELANCE_HREF, jobHref } from "@/lib/freelance/routes";
import { EMPTY_JOB_INPUT, JOB_STEPS, JOB_STEP_LABEL, editJob, inputOf, postJob, saveDraft, stepProblem, type JobInput, type JobStep } from "@/lib/freelance/rules";
import { changeFreelance, useFreelance } from "@/lib/freelance/store";
import type { Job } from "@/lib/freelance/types";
import { cn } from "@/lib/utils";
import { TAP } from "./fields";
import { BudgetStep, DetailsStep, SkillsStep } from "./job-steps";
import { ReviewStep } from "./review-step";
import { Stepper } from "./stepper";

const LINE = "Fill in the details to attract the right freelancers for your project.";

export function PostJobPage({ jobId }: { jobId?: string }) {
  return (
    <FreelanceFrame active="jobs">
      {/* `?step=` is read with useSearchParams, which needs a Suspense boundary. */}
      <React.Suspense fallback={null}>
        <PostJob jobId={jobId} />
      </React.Suspense>
    </FreelanceFrame>
  );
}

type Mode = "new" | "draft" | "edit";

function PostJob({ jobId }: { jobId?: string }) {
  const { data } = useFreelance();
  const params = useSearchParams();
  const job = jobId ? data.jobs.find((j) => j.id === jobId) : undefined;
  if (jobId && !job) return <MissingJob />;
  if (job?.status === "closed") return <ClosedJob job={job} />;
  const asked = params.get("step");
  const start = (JOB_STEPS as readonly string[]).includes(asked ?? "") ? (asked as JobStep) : "details";
  return <JobFormView key={jobId ?? "new"} job={job ?? null} mode={!job ? "new" : job.status === "draft" ? "draft" : "edit"} start={start} />;
}

function JobFormView({ job, mode: givenMode, start }: { job: Job | null; mode: Mode; start: JobStep }) {
  const router = useRouter();
  const { now } = useFreelance();
  // Fixed on arrival: posting a draft makes it an open job, and the page must stay Post a Job
  // (with its success modal), not turn into Edit Job underneath.
  const [mode] = React.useState<Mode>(givenMode);
  const [form, setForm] = React.useState<JobForm>(() => jobFormOf(job ? inputOf(job) : EMPTY_JOB_INPUT));
  const [step, setStep] = React.useState<JobStep>(start);
  const [error, setError] = React.useState<string | null>(null);
  const [posted, setPosted] = React.useState<string | null>(null);
  const headRef = React.useRef<HTMLSpanElement | null>(null);
  const continueRef = React.useRef<HTMLAnchorElement | null>(null);
  const reasonId = React.useId();

  const edit = React.useCallback((fn: (f: JobForm) => JobForm) => {
    setForm(fn);
    setError(null);
  }, []);

  /** The input as it is saved. */
  const saved = (): JobInput => form.input;

  const go = (to: JobStep) => {
    setStep(to);
    setError(null);
    // The new step's heading takes focus, so a keyboard or screen-reader user lands on it.
    requestAnimationFrame(() => headRef.current?.focus());
  };

  const index = JOB_STEPS.indexOf(step);
  const problem = stepProblem(form.input, step);
  const payTypeLocked = job?.orderId ? "This job has an order, so its pay type stays." : null;

  const post = () => {
    let id: string | undefined;
    const r = changeFreelance((d) => {
      const res = postJob(d, saved(), Date.now(), mode === "draft" ? job?.id : undefined);
      id = res.jobId;
      return res;
    });
    if (!r.ok || !id) {
      setError(r.ok ? "The job couldn't be posted." : r.reason);
      return;
    }
    setPosted(id);
  };

  const saveAsDraft = () => {
    const r = changeFreelance((d) => saveDraft(d, saved(), Date.now(), mode === "draft" ? job?.id : undefined));
    if (!r.ok) {
      setError(r.reason);
      return;
    }
    router.push(`${FREELANCE_HREF}?saved=draft`);
  };

  const saveChanges = () => {
    if (!job) return;
    const r = changeFreelance((d) => editJob(d, job.id, saved(), Date.now()));
    if (!r.ok) {
      setError(r.reason);
      return;
    }
    router.push(jobHref(job.id));
  };

  const next = JOB_STEPS[index + 1];
  const mainLabel = step === "review" ? (mode === "edit" ? "Save changes" : "Post Job Now") : `Next: ${JOB_STEP_LABEL[next]}`;
  const onMain = () => {
    if (problem) return;
    if (step !== "review") go(next);
    else if (mode === "edit") saveChanges();
    else post();
  };

  const back =
    index > 0 ? (
      <Button type="button" hierarchy="tonal" size="lg" className={TAP} onClick={() => go(JOB_STEPS[index - 1])}>
        Back
      </Button>
    ) : null;

  const main = (
    <Button type="button" hierarchy="primary" size="lg" disabled={!!problem} aria-describedby={problem ? reasonId : undefined} className={TAP} onClick={onMain}>
      {mainLabel}
    </Button>
  );

  const reason = problem ? (
    <p id={reasonId} className="m-0 text-sm leading-sm text-text-secondary [@container(min-width:480px)]:text-right">
      {problem}
    </p>
  ) : null;

  const failure = error ? (
    <Banner tone="error" title={step === "review" && mode !== "edit" ? "Nothing was posted" : "Nothing was saved"}>
      {error}
    </Banner>
  ) : null;

  return (
    <>
      <PageHeader
        title={mode === "edit" ? "Edit Job" : "Post a Job"}
        description={LINE}
        breadcrumb={
          mode === "edit" && job ? (
            <Breadcrumb
              trail={[
                { label: "My Jobs", href: FREELANCE_HREF },
                { label: job.title, href: jobHref(job.id) },
                { label: "Edit Job" },
              ]}
            />
          ) : undefined
        }
      />
      <div className={cn(NARROW_COLUMN, "flex flex-col gap-[24px]")}>
        <Stepper current={step} filled={(s) => !stepProblem(form.input, s)} onGo={go} />

        {step !== "review" ? (
          <Panel
            title={
              <span ref={headRef} tabIndex={-1} className="outline-none">
                {JOB_STEP_LABEL[step]}
              </span>
            }
          >
            <div className="flex flex-col gap-[20px]">
              {step === "details" && <DetailsStep form={form} edit={edit} />}
              {step === "budget" && <BudgetStep form={form} edit={edit} now={now} payTypeLocked={payTypeLocked} />}
              {step === "skills" && <SkillsStep form={form} edit={edit} />}
            </div>
            {failure}
            <div className="flex flex-col gap-[8px] pt-[4px]">
              <div className={cn("flex flex-wrap items-center gap-[12px]", back ? "justify-between" : "justify-end")}>
                {back}
                {main}
              </div>
              {reason}
            </div>
          </Panel>
        ) : (
          <>
            <h2 className="sr-only">
              <span ref={headRef} tabIndex={-1} className="outline-none">
                {JOB_STEP_LABEL.review}
              </span>
            </h2>
            <ReviewStep input={form.input} onEdit={go} />
            {failure}
            <div className="flex flex-col gap-[8px]">
              <div className="flex flex-col-reverse gap-[12px] [@container(min-width:480px)]:flex-row [@container(min-width:480px)]:items-center [@container(min-width:480px)]:justify-between">
                {back}
                <div className="flex flex-col-reverse gap-[12px] [@container(min-width:480px)]:flex-row">
                  {mode !== "edit" && (
                    <Button type="button" hierarchy="secondary" size="lg" className={TAP} disabled={!form.input.title.trim()} onClick={saveAsDraft}>
                      Save as Draft
                    </Button>
                  )}
                  {main}
                </div>
              </div>
              {reason}
            </div>
          </>
        )}
      </div>

      <ModalFrame
        open={!!posted}
        onClose={() => router.push(FREELANCE_HREF)}
        size="xs"
        title="Job Successfully Posted"
        icon={
          <span aria-hidden className="inline-flex size-[var(--touch-min)] items-center justify-center rounded-full bg-bg-success-subtle text-[color:var(--color-icon-success)]">
            <Icon icon={Tick02Icon} size={24} strokeWidth={2} />
          </span>
        }
        bodyContinuesHeader
        describedBy={`${reasonId}-posted`}
        initialFocus={continueRef}
      >
        <div className="flex flex-col gap-[24px]">
          <p id={`${reasonId}-posted`} className="m-0 text-md leading-md text-text-secondary">
            Suggested freelancers are ready for review. Select the best fit for your job.
          </p>
          {posted && (
            <Link ref={continueRef} href={jobHref(posted)} className={buttonVariants({ hierarchy: "primary", size: "lg", className: cn("w-full", TAP) })}>
              Continue to Hire
            </Link>
          )}
        </div>
      </ModalFrame>
    </>
  );
}

function MissingJob() {
  return (
    <div className="flex justify-center py-[48px]">
      <StateCard
        tone="error"
        titleAs="h1"
        icon={<Icon icon={FileNotFoundIcon} size={36} />}
        title="This job isn't here"
        body="It may have been deleted, or the link is wrong."
        action={
          <Link href={FREELANCE_HREF} className={buttonVariants({ hierarchy: "primary", size: "lg", className: TAP })}>
            Back to Job Posts
          </Link>
        }
      />
    </div>
  );
}

function ClosedJob({ job }: { job: Job }) {
  return (
    <div className="flex justify-center py-[48px]">
      <StateCard
        tone="empty"
        titleAs="h1"
        icon={<Icon icon={Briefcase01Icon} size={36} />}
        title="A closed job can't be edited"
        body={`“${job.title}” takes no new proposals or offers. Its proposals stay readable on the job page.`}
        action={
          <Link href={jobHref(job.id)} className={buttonVariants({ hierarchy: "primary", size: "lg", className: TAP })}>
            Open the job
          </Link>
        }
      />
    </div>
  );
}

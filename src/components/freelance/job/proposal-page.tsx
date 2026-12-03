"use client";

// One proposal in full (plan B08–B13): breadcrumb My Jobs › Job Details › their first name,
// "Proposal from <first name>" with its status chip, Message · Hire Now; the Proposal Overview in
// the job's pay type — Fixed Price, Milestone (with the Proposed Milestones table) or Hourly Rate,
// with Delivery or Est. Duration, Revisions and when it came; the whole Cover Letter; Attachments;
// and the Freelancer card. Hire Now is greyed while hiring is shut on the job, or once the
// proposal is declined or hired, and a banner says why.

import * as React from "react";
import { Banner, Button, PageHeader, WITH_RAIL } from "@/components/ideeza";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { FreelanceFrame } from "@/components/freelance/freelance-frame";
import { AttachmentGrid, FreelancerCard, Panel, ProposalChip } from "@/components/freelance/kit";
import { agoText, dateText, priceText, usd } from "@/lib/freelance/money";
import { firstNameOf, freelancerOf } from "@/lib/freelance/people";
import { FREELANCE_HREF, freelancerMessageHref, freelancerProfileHref, hireHref, jobHref, orderHref } from "@/lib/freelance/routes";
import { hireBlockedReason, proposalsOf } from "@/lib/freelance/rules";
import { useFreelance } from "@/lib/freelance/store";
import type { Job, MilestonePlan, Proposal } from "@/lib/freelance/types";
import { LinkButton, NotFoundCard, TAP } from "./parts";

export function ProposalPage({ jobId, proposalId }: { jobId: string; proposalId: string }) {
  return (
    <FreelanceFrame active="jobs">
      <ProposalBody jobId={jobId} proposalId={proposalId} />
    </FreelanceFrame>
  );
}

function ProposalBody({ jobId, proposalId }: { jobId: string; proposalId: string }) {
  const { hydrated, data, now } = useFreelance();
  // This hook's own first read lands a beat after the frame's; until then nothing is "missing".
  if (!hydrated) return null;
  const job = data.jobs.find((j) => j.id === jobId);
  // A proposal shows once it has arrived (proposalsOf), and only under its own job.
  const p = job ? proposalsOf(data, job.id, now).find((x) => x.id === proposalId) : undefined;
  if (!job) return <NotFoundCard title="We couldn't find this job" body="It may have been deleted, or the link is wrong." />;
  if (!p)
    return <NotFoundCard title="We couldn't find this proposal" body="It isn't one of this job's proposals, or the link is wrong." backHref={jobHref(job.id)} backLabel="Back to Job Details" />;

  const f = freelancerOf(p.freelancerId);
  const first = firstNameOf(f);
  const blocked = p.status === "declined" ? `You declined ${first}'s proposal. Undo the decline on the job page to hire them.` : hireBlockedReason(job);
  const reasonId = `proposal-blocked-${p.id}`;

  return (
    <>
      <PageHeader
        breadcrumb={<Breadcrumb trail={[{ label: "My Jobs", href: FREELANCE_HREF }, { label: "Job Details", href: jobHref(job.id) }, { label: first }]} />}
        title={`Proposal from ${first}`}
        meta={<ProposalChip status={p.status} />}
        actions={
          <>
            <LinkButton href={freelancerMessageHref(f.id, job.id)} hierarchy="tonal" size="lg">
              Message
            </LinkButton>
            {blocked ? (
              <Button type="button" hierarchy="primary" size="lg" disabled title={blocked} aria-describedby={reasonId} className={TAP}>
                Hire Now
              </Button>
            ) : (
              <LinkButton href={hireHref(job.id, p.id)} hierarchy="primary" size="lg">
                Hire Now
              </LinkButton>
            )}
          </>
        }
      />
      {blocked && (
        <Banner tone={p.status === "hired" || job.orderId ? "good" : "attention"} className="mb-12" action={job.orderId ? <LinkButton href={orderHref(job.orderId)}>Go to Order</LinkButton> : <LinkButton href={jobHref(job.id)}>Back to Job Details</LinkButton>}>
          <span id={reasonId}>{blocked}</span>
        </Banner>
      )}
      <div className={WITH_RAIL}>
        <div className="flex min-w-0 flex-col gap-8">
          <Overview job={job} p={p} now={now} />
          {job.payType === "milestone" && p.milestones.length > 0 && <Milestones milestones={p.milestones} />}
          <Panel title="Cover Letter">
            <p className="m-0 max-w-[62ch] whitespace-pre-line text-md leading-md text-text-secondary">{p.coverLetter}</p>
          </Panel>
          {p.attachments.length > 0 && (
            <Panel title="Attachments">
              <AttachmentGrid files={p.attachments} />
            </Panel>
          )}
        </div>
        <FreelancerCard f={f} profileHref={freelancerProfileHref(job.id, f.id)} />
      </div>
    </>
  );
}

/** B09–B11: the proposal's terms in the job's pay type, with when it came. */
function Overview({ job, p, now }: { job: Job; p: Proposal; now: number }) {
  const revisions = `${p.revisions} ${p.revisions === 1 ? "revision" : "revisions"} included`;
  const facts: [string, string, boolean][] =
    job.payType === "hourly"
      ? [
          ["Hourly Rate", priceText("hourly", p.price), true],
          ["Est. Duration", p.delivery, false],
          ["Revisions", revisions, false],
        ]
      : [
          [job.payType === "milestone" ? "Milestone" : "Fixed Price", priceText(job.payType, p.price), true],
          ["Delivery", p.delivery, false],
          ["Revisions", revisions, false],
        ];
  return (
    <Panel title="Proposal Overview" actions={<span className="text-sm leading-sm text-text-tertiary">{agoText(p.at, now)}</span>}>
      <dl className="m-0 grid grid-cols-1 gap-8 [@container(min-width:560px)]:grid-cols-3">
        {facts.map(([k, v, money]) => (
          <div key={k} className="flex flex-col gap-1">
            <dt className="text-sm leading-sm text-text-secondary">{k}</dt>
            <dd className={money ? "m-0 text-md font-semibold leading-md text-text-brand" : "m-0 text-md leading-md text-text-primary"}>{v}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

/** B10: the proposed milestones, a row each. Four short columns fit a table inside the panel at
 *  every width but a phone's, where each milestone stacks as label / value lines (X11). The rows
 *  sit in the panel itself, as the Figma draws them, so there is no box inside the box. */
function Milestones({ milestones }: { milestones: MilestonePlan[] }) {
  const head = "px-4 py-4 text-sm font-semibold leading-sm text-text-secondary";
  const cell = "px-4 py-5 text-md leading-md text-text-primary";
  return (
    <Panel title="Proposed Milestones">
      <div className="[container-type:inline-size]">
        <table className="hidden w-full border-collapse text-left [@container(min-width:480px)]:table">
          <caption className="sr-only">Proposed Milestones</caption>
          <thead>
            <tr>
              <th scope="col" className={head}>Number</th>
              <th scope="col" className={head}>Deliverable</th>
              <th scope="col" className={`${head} text-right`}>Amount</th>
              <th scope="col" className={head}>Target Date</th>
            </tr>
          </thead>
          <tbody>
            {milestones.map((m, i) => (
              <tr key={m.id} className="border-t border-solid border-border-subtle">
                <th scope="row" className={`${cell} font-regular`}>{i + 1}</th>
                <td className={cell}>{m.title}</td>
                <td className={`${cell} text-right tabular-nums`}>{usd(m.amount)}</td>
                <td className={cell}>{m.due ? dateText(m.due) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <ol aria-label="Proposed Milestones" className="m-0 flex list-none flex-col p-0 [@container(min-width:480px)]:hidden">
          {milestones.map((m, i) => (
            <li key={m.id} className="flex flex-col gap-2 border-t border-solid border-border-subtle py-6 first:border-t-0 first:pt-0">
              <span className="text-md font-semibold leading-md text-text-primary">
                {i + 1}. {m.title}
              </span>
              <span className="flex justify-between gap-6 text-md leading-md text-text-secondary">
                <span>{m.due ? dateText(m.due) : "—"}</span>
                <span className="tabular-nums text-text-primary">{usd(m.amount)}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </Panel>
  );
}

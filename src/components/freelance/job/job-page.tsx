"use client";

// One job (plan B01–B07, B26, E07–E14): breadcrumb My Jobs › Job Details, the title with Browse
// Freelancer and ⋮ (Edit Job · Withdraw Offer while one waits · Close Job, asked first, X1), the
// Job Description cut to 3 lines, the direct offer's state (pending, declined, expired, accepted)
// with its banner and card, and the proposals with their Status filter: Decline (Undo in the
// toast, X7), Shortlist (pressed again it takes the proposal off), Hire (the payment page). The rail holds Job Overview with one proposal
// count everywhere (F6), Required Skills and Attachments.
// Hiring is open only while the job is Open (D6): while an offer waits or was accepted, after a
// hire, on a closed job or a draft, Browse Freelancer and every proposal button are greyed (F26)
// and a banner says why — after a hire it links the order.

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MoreVerticalIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Banner, Button, ConfirmDialog, IconButton, Menu, PageHeader, SelectMenu, Tag, WITH_RAIL, type MenuItem } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { FreelanceFrame } from "@/components/freelance/freelance-frame";
import { AttachmentGrid, Facts, FreelancerAvatar, JobStateChip, OfferChip, Panel, ProposalChip, Rating, SeeMore } from "@/components/freelance/kit";
import { PAY_LABEL, durationLabel } from "@/lib/freelance/catalog";
import {
  PROPOSAL_FILTERS,
  filterProposals,
  fundLabel,
  offerBanner,
  offerLine,
  offerWhen,
  proposalCount,
  type ProposalFilter,
} from "@/lib/freelance/job-view";
import { agoText, budgetText, priceText } from "@/lib/freelance/money";
import { FREELANCERS, freelancerOf } from "@/lib/freelance/people";
import { FREELANCE_HREF, browseHref, editJobHref, freelancerMessageHref, hireHref, offerPayHref, orderHref, proposalHref } from "@/lib/freelance/routes";
import {
  JOB_STATE_LABEL,
  cancelAcceptedOffer,
  closeJob,
  currentOffer,
  declineProposal,
  hireBlockedReason,
  hireStateFor,
  jobStateOf,
  proposalsOf,
  resendOffer,
  shortlistProposal,
  unshortlistProposal,
  undoDecline,
  withdrawOffer,
  type Change,
} from "@/lib/freelance/rules";
import { changeFreelance, useFreelance } from "@/lib/freelance/store";
import type { FreelanceData, Job, Offer, Proposal } from "@/lib/freelance/types";
import { cn } from "@/lib/utils";
import { KeepConfirm, LinkButton, NotFoundCard, TAP, TermRows } from "./parts";
import { FreelancerPreview, useFreelancerPreview } from "@/components/freelance/profile/preview";
import { profileOf } from "@/lib/freelance/profiles";

export function JobPage({ jobId }: { jobId: string }) {
  return (
    <FreelanceFrame active="jobs">
      <JobBody jobId={jobId} />
    </FreelanceFrame>
  );
}

type Dialog = "close" | "withdraw" | "cancel" | null;

function JobBody({ jobId }: { jobId: string }) {
  const { hydrated, data, now } = useFreelance();
  const router = useRouter();
  // An applicant's short profile (as on Browse): `?freelancer=<id>`, so Back or Esc closes it.
  const preview = useFreelancerPreview();
  const toast = usePostToast();
  const [dialog, setDialog] = React.useState<Dialog>(null);
  const [filter, setFilter] = React.useState<ProposalFilter>("all");
  // This hook's own first read lands a beat after the frame's; until then nothing is "missing".
  if (!hydrated) return null;
  const job = data.jobs.find((j) => j.id === jobId);
  if (!job) return <NotFoundCard title="We couldn't find this job" body="It may have been deleted, or the link is wrong." />;

  const blocked = hireBlockedReason(job);
  const reasonId = `job-blocked-${job.id}`;
  const arrived = proposalsOf(data, job.id, now);
  const count = proposalCount(arrived);
  // A closed job or one with an order shows no offer card: its banner says where things stand.
  const offer = job.status === "open" && !job.orderId ? currentOffer(job) : null;
  const offerPerson = offer ? freelancerOf(offer.freelancerId) : null;

  /** Runs a change; a refusal is said in the toast (a dialog still closes: the offer may have
   *  moved on while it was open, and the page now shows where it stands). */
  const run = (fn: (d: FreelanceData) => Change, done?: string, undo?: () => void): boolean => {
    const r = changeFreelance(fn);
    if (!r.ok) {
      toast(r.reason);
      return false;
    }
    if (done) toast(done, undo);
    return true;
  };

  const menu: MenuItem[] = [
    {
      id: "edit",
      label: "Edit Job",
      disabled: job.status === "closed",
      hint: job.status === "closed" ? "A closed job can't be edited." : undefined,
      onSelect: () => router.push(editJobHref(job.id, job.status === "draft")),
    },
    ...(offer?.status === "pending" ? [{ id: "withdraw", label: "Withdraw Offer", onSelect: () => setDialog("withdraw") }] : []),
    {
      id: "close",
      label: "Close Job",
      disabled: job.status !== "open",
      hint: job.status === "closed" ? "This job is already closed." : job.status === "draft" ? "A draft isn't posted, so there's nothing to close." : undefined,
      onSelect: () => setDialog("close"),
    },
  ];

  const stateBanner = jobBanner(job, data);

  return (
    <>
      <PageHeader
        breadcrumb={<Breadcrumb trail={[{ label: "My Jobs", href: FREELANCE_HREF }, { label: "Job Details" }]} />}
        title={job.title}
        actions={
          <>
            {blocked ? (
              <Button type="button" hierarchy="tonal" size="lg" disabled title={blocked} aria-describedby={reasonId} className={TAP}>
                Browse Freelancer
              </Button>
            ) : (
              <LinkButton href={browseHref(job.id)} hierarchy="tonal" size="lg">
                Browse Freelancer
              </LinkButton>
            )}
            <Menu
              label="Job actions"
              align="end"
              items={menu}
              trigger={(props) => (
                <IconButton {...props} type="button" hierarchy="ghost" size="lg" aria-label="Job actions" icon={<Icon icon={MoreVerticalIcon} size={20} />} className="[@media(pointer:coarse)]:size-[var(--touch-min)]" />
              )}
            />
          </>
        }
      />
      {blocked && (
        <span id={reasonId} className="sr-only">
          {blocked}
        </span>
      )}

      <div className={WITH_RAIL}>
        <div className="flex min-w-0 flex-col gap-12">
          <section aria-labelledby="job-description" className="flex flex-col gap-4">
            <h2 id="job-description" className="m-0 text-lg font-semibold leading-lg text-text-primary">
              Job Description
            </h2>
            <SeeMore text={job.description} lines={3} />
          </section>

          {stateBanner}

          {offer && offerPerson && (
            <OfferSection
              job={job}
              offer={offer}
              count={count}
              onWithdraw={() => setDialog("withdraw")}
              onCancel={() => setDialog("cancel")}
              onResend={() => run((d) => resendOffer(d, job.id, Date.now()), `Offer sent to ${offerPerson.name}`)}
            />
          )}

          <ProposalsSection
            job={job}
            arrived={arrived}
            count={count}
            now={now}
            filter={filter}
            onFilter={setFilter}
            blocked={blocked}
            reasonId={reasonId}
            onDecline={(p) => {
              const name = freelancerOf(p.freelancerId).name;
              if (run((d) => declineProposal(d, p.id), `${name}'s proposal declined`, () => run((d) => undoDecline(d, p.id)))) {
                document.getElementById("job-proposals")?.focus({ preventScroll: true });
              }
            }}
            onShortlist={(p) => run((d) => shortlistProposal(d, p.id))}
            onUnshortlist={(p) => {
              const name = freelancerOf(p.freelancerId).name;
              run((d) => unshortlistProposal(d, p.id), `${name} is off the shortlist`, () => run((d) => shortlistProposal(d, p.id)));
            }}
            onUndo={(p) => run((d) => undoDecline(d, p.id), `${freelancerOf(p.freelancerId).name}'s proposal is back`)}
            onPreview={(p) => preview.open(p.freelancerId)}
          />
        </div>

        <JobOverview job={job} count={count} now={now} />
      </div>

      {(() => {
        const pf = preview.previewId ? FREELANCERS.find((x) => x.id === preview.previewId) : undefined;
        const pp = pf ? profileOf(pf.id) : null;
        if (!pf || !pp) return null;
        return (
          <FreelancerPreview
            f={pf}
            p={pp}
            job={job}
            {...hireStateFor(data, job, pf.id, now)}
            now={now}
            onClose={preview.close}
            // Only someone without a proposal here is offered Send Offer, which lives on Browse.
            onHire={() => router.push(`${browseHref(job.id)}?freelancer=${encodeURIComponent(pf.id)}`)}
          />
        );
      })()}

      <ConfirmDialog
        open={dialog === "close"}
        title="Close this job?"
        confirmLabel="Close Job"
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          run((d) => closeJob(d, job.id, Date.now()), "Job closed");
          setDialog(null);
        }}
      >
        No new proposals or offers can come in. The proposals you have stay here to read.
        {offerPerson && (offer?.status === "pending" || offer?.status === "accepted") ? ` Your offer to ${offerPerson.name} is withdrawn with it.` : ""}
      </ConfirmDialog>

      {offerPerson && (
        <>
          <KeepConfirm
            open={dialog === "withdraw"}
            title="Withdraw this offer?"
            keepLabel="Keep Offer"
            confirmLabel="Yes, Withdraw Offer"
            onKeep={() => setDialog(null)}
            onConfirm={() => {
              run((d) => withdrawOffer(d, job.id, Date.now()), "Offer withdrawn");
              setDialog(null);
            }}
          >
            {offerPerson.name} will be notified that the offer is no longer available. Nothing has been charged, so there is nothing to refund. You can send a new offer to anyone straight after.
          </KeepConfirm>
          <KeepConfirm
            open={dialog === "cancel"}
            title="Cancel this offer?"
            keepLabel="Keep Offer"
            confirmLabel="Yes, Cancel Offer"
            onKeep={() => setDialog(null)}
            onConfirm={() => {
              run((d) => cancelAcceptedOffer(d, job.id, Date.now()), "Offer cancelled");
              setDialog(null);
            }}
          >
            {offerPerson.name} accepted, but nothing has been charged, so there is nothing to refund. The job opens again, so you can hire someone else.
          </KeepConfirm>
        </>
      )}
    </>
  );
}

/** Why hiring is shut when no offer card says it: a hire (with its order), a closed job, a draft. */
function jobBanner(job: Job, data: FreelanceData): React.ReactNode {
  if (job.status === "draft") {
    return (
      <Banner tone="attention" action={<LinkButton href={editJobHref(job.id, true)}>Finish posting</LinkButton>}>
        This job is a draft, so it isn&apos;t posted yet. Finish it to start receiving proposals.
      </Banner>
    );
  }
  if (job.orderId) {
    const order = data.orders.find((o) => o.id === job.orderId);
    const name = order ? freelancerOf(order.freelancerId).name : "A freelancer";
    return (
      <Banner tone="good" action={<LinkButton href={orderHref(job.orderId)}>Go to Order</LinkButton>}>
        {name} is hired for this job. Its order is in Orders.
      </Banner>
    );
  }
  if (job.status === "closed") {
    return <Banner tone="info">This job is closed. Its proposals stay here to read; no new proposals or offers come in.</Banner>;
  }
  return null;
}

// ─────────────────────────── the direct offer (E07–E14) ───────────────────────────

function OfferSection({
  job,
  offer,
  count,
  onWithdraw,
  onCancel,
  onResend,
}: {
  job: Job;
  offer: Offer;
  count: number;
  onWithdraw: () => void;
  onCancel: () => void;
  onResend: () => void;
}) {
  const f = freelancerOf(offer.freelancerId);
  const banner = offerBanner(offer, f.name, count);
  const message = (
    <LinkButton href={freelancerMessageHref(f.id, job.id)} hierarchy="tonal">
      Message
    </LinkButton>
  );
  let actions: React.ReactNode = null;
  if (offer.status === "pending") {
    actions = (
      <>
        {message}
        <Button type="button" hierarchy="tonal" size="md" className={TAP} onClick={onWithdraw}>
          Withdraw Offer
        </Button>
      </>
    );
  } else if (offer.status === "declined") {
    actions = (
      <>
        {message}
        <LinkButton href={browseHref(job.id)} hierarchy="tonal">
          Send Offer to Someone Else
        </LinkButton>
      </>
    );
  } else if (offer.status === "expired") {
    actions = (
      <>
        {message}
        <Button type="button" hierarchy="tonal" size="md" className={TAP} onClick={onResend}>
          Resend Offer
        </Button>
      </>
    );
  } else if (offer.status === "accepted") {
    actions = (
      <>
        <Button type="button" hierarchy="tonal" size="md" className={TAP} onClick={onCancel}>
          Cancel
        </Button>
        {message}
        <LinkButton href={offerPayHref(job.id)} hierarchy="primary">
          {fundLabel(offer.terms)}
        </LinkButton>
      </>
    );
  }

  return (
    <>
      {banner && <Banner tone={banner.tone}>{banner.text}</Banner>}
      <section aria-labelledby="direct-offer" className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <h2 id="direct-offer" className="m-0 text-lg font-semibold leading-lg text-text-primary">
            Direct Offer
          </h2>
          <OfferChip status={offer.status} />
        </div>
        <div className="flex flex-col gap-8 rounded-xl border border-solid border-border bg-bg-surface px-8 py-8 [@container(min-width:720px)]:px-10">
          <TermRows
            rows={[
              [
                "Freelancer",
                <span key="f" className="inline-flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="inline-flex min-w-0 items-center gap-4">
                    <FreelancerAvatar f={f} size="xs" />
                    <span>
                      {f.name} · {f.role}
                    </span>
                  </span>
                  <Rating f={f} compact />
                </span>,
              ],
              ["Offer", offerLine(offer.terms, job.duration)],
              offerWhen(offer),
            ]}
          />
          {actions && <div className="flex flex-wrap justify-end gap-6">{actions}</div>}
        </div>
      </section>
    </>
  );
}

// ─────────────────────────── proposals (B04–B07, B26) ───────────────────────────

function ProposalsSection({
  job,
  arrived,
  count,
  now,
  filter,
  onFilter,
  blocked,
  reasonId,
  onDecline,
  onShortlist,
  onUnshortlist,
  onUndo,
  onPreview,
}: {
  job: Job;
  arrived: Proposal[];
  count: number;
  now: number;
  filter: ProposalFilter;
  onFilter: (f: ProposalFilter) => void;
  blocked: string | null;
  reasonId: string;
  onDecline: (p: Proposal) => void;
  onShortlist: (p: Proposal) => void;
  onUnshortlist: (p: Proposal) => void;
  onUndo: (p: Proposal) => void;
  onPreview: (p: Proposal) => void;
}) {
  const shown = filterProposals(arrived, filter);
  const label = PROPOSAL_FILTERS.find((x) => x.value === filter)?.label ?? "";
  let empty = "";
  if (!arrived.length) {
    empty =
      job.status === "draft"
        ? "Proposals come in once the job is posted."
        : job.status === "closed"
          ? "This job closed before any proposals came in."
          : "Proposals show here as freelancers send them.";
  } else if (!shown.length) {
    empty = filter === "all" ? "Every proposal is declined. Pick Declined to see them." : `No ${label.toLowerCase()} proposals.`;
  }
  return (
    <section id="proposals" aria-labelledby="job-proposals" className="flex scroll-mt-[24px] flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-6">
        <h2 id="job-proposals" tabIndex={-1} className="m-0 text-lg font-semibold leading-lg text-text-primary outline-none">
          Proposals ({count})
        </h2>
        <SelectMenu value={filter} onChange={onFilter} options={[...PROPOSAL_FILTERS]} placeholder="Status" ariaLabel="Status" className="w-[180px]" />
      </div>
      {empty ? (
        <p className="m-0 text-md leading-md text-text-secondary">{empty}</p>
      ) : (
        <ul role="list" aria-label="Proposals" className="m-0 flex flex-col gap-8 p-0">
          {shown.map((p) => (
            <li key={p.id}>
              <ProposalCard p={p} job={job} now={now} blocked={blocked} reasonId={reasonId} onDecline={() => onDecline(p)} onShortlist={() => onShortlist(p)} onUnshortlist={() => onUnshortlist(p)} onUndo={() => onUndo(p)} onPreview={() => onPreview(p)} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ProposalCard({
  p,
  job,
  now,
  blocked,
  reasonId,
  onDecline,
  onShortlist,
  onUnshortlist,
  onUndo,
  onPreview,
}: {
  p: Proposal;
  job: Job;
  now: number;
  blocked: string | null;
  reasonId: string;
  onDecline: () => void;
  onShortlist: () => void;
  onUnshortlist: () => void;
  onUndo: () => void;
  onPreview: () => void;
}) {
  const f = freelancerOf(p.freelancerId);
  const shut = blocked
    ? { disabled: true, title: blocked, "aria-describedby": reasonId }
    : { disabled: false };
  const hire = blocked ? (
    <Button key="hire" id={`hire-${p.id}`} type="button" hierarchy="primary" size="md" className={TAP} {...shut}>
      Hire
    </Button>
  ) : (
    <LinkButton key="hire" id={`hire-${p.id}`} href={hireHref(job.id, p.id)} hierarchy="primary" aria-label={`Hire ${f.name}`}>
      Hire
    </LinkButton>
  );

  let actions: React.ReactNode[] = [];
  if (p.status === "new") {
    actions = [
      <Button key="decline" type="button" hierarchy="secondary" size="md" className={TAP} onClick={onDecline} {...shut}>
        Decline
      </Button>,
      <Button key="shortlist" type="button" hierarchy="tonal" size="md" className={TAP} onClick={onShortlist} {...shut}>
        Shortlist
      </Button>,
      hire,
    ];
  } else if (p.status === "shortlisted") {
    // Owner 2026-11-26: the Figma's greyed "Shortlisted" left Hire as the only way out. It is now
    // the on state of the same toggle (brand stroke + tick, pressing it takes the proposal off the
    // shortlist), and Decline stays, its Undo bringing the proposal back shortlisted.
    actions = [
      <Button key="decline" type="button" hierarchy="secondary" size="md" className={TAP} onClick={onDecline} {...shut}>
        Decline
      </Button>,
      <Button
        key="shortlist"
        type="button"
        hierarchy="outline-brand"
        size="md"
        className={TAP}
        iconLeading={<Icon icon={Tick02Icon} size={16} />}
        aria-label={`Shortlisted. Take ${f.name} off the shortlist`}
        title="Take off the shortlist"
        onClick={onUnshortlist}
        {...shut}
      >
        Shortlisted
      </Button>,
      hire,
    ];
  } else if (p.status === "declined") {
    actions = [
      <Button key="undo" type="button" hierarchy="secondary" size="md" className={TAP} onClick={onUndo}>
        Undo decline
      </Button>,
    ];
  }

  return (
    <article
      aria-label={`Proposal from ${f.name}`}
      className={cn(
        "relative flex flex-col gap-6 rounded-xl border border-solid border-border px-8 py-8 [@container(min-width:720px)]:px-10",
        p.status === "shortlisted" ? "bg-bg-subtle" : "bg-bg-surface",
      )}
    >
      {/* The card opens the proposal (the buttons, the name and the photo sit above this link); the
          name and the photo open the applicant's short profile, as on Browse, with View full profile
          in it (owner 2026-11-26). */}
      <Link
        href={proposalHref(job.id, p.id)}
        aria-label={`See ${f.name}'s proposal`}
        className="absolute inset-0 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
      />
      <div className="flex items-start gap-6">
        <button type="button" tabIndex={-1} aria-hidden onClick={onPreview} className="relative z-sticky shrink-0 cursor-pointer rounded-full">
          <FreelancerAvatar f={f} size="sm" />
        </button>
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-6 gap-y-1">
          <h3 className="m-0 text-md font-semibold leading-md">
            <button
              type="button"
              onClick={onPreview}
              aria-haspopup="dialog"
              className="relative z-sticky cursor-pointer rounded-sm text-left text-text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-border-focus"
            >
              {f.name}
            </button>
          </h3>
          <Rating f={f} />
          <ProposalChip status={p.status} />
        </div>
        <span className="shrink-0 text-lg font-semibold leading-lg tabular-nums text-text-primary">{priceText(job.payType, p.price)}</span>
      </div>
      <div className="[&_button]:relative [&_button]:z-sticky">
        <SeeMore text={p.coverLetter} lines={2} />
      </div>
      <span className="text-sm leading-sm text-text-tertiary">{agoText(p.at, now)}</span>
      {actions.length > 0 && <div className="relative z-sticky flex flex-wrap justify-end gap-6">{actions}</div>}
    </article>
  );
}

// ─────────────────────────── the rail (B03) ───────────────────────────

function JobOverview({ job, count, now }: { job: Job; count: number; now: number }) {
  const state = jobStateOf(job);
  const rows: [React.ReactNode, React.ReactNode][] = [
    ["Status", <JobStateChip key="s" state={state} label={JOB_STATE_LABEL[state]} />],
    ["Payment type", PAY_LABEL[job.payType]],
  ];
  // A draft may have no budget yet: the row is left out rather than showing a dash.
  if (job.payType === "milestone" ? job.milestones.length > 0 : job.max > 0) {
    rows.splice(1, 0, ["Budget", <span key="b" className="text-text-brand">{budgetText(job)}</span>]);
  }
  if (job.duration) rows.push(["Duration", durationLabel(job.duration)]);
  if (job.postedAt) rows.push(["Posted", agoText(job.postedAt, now)]);
  rows.push(["Proposals", count]);
  return (
    <Panel title="Job Overview">
      <Facts rows={rows} />
      {job.skills.length > 0 && (
        <div className="flex flex-col gap-6">
          <h3 className="m-0 text-md font-semibold leading-md text-text-primary">Required Skills</h3>
          <ul role="list" aria-label="Required Skills" className="m-0 flex flex-wrap gap-4 p-0">
            {job.skills.map((s) => (
              <li key={s}>
                <Tag>{s}</Tag>
              </li>
            ))}
          </ul>
        </div>
      )}
      {job.attachments.length > 0 && (
        <div className="flex flex-col gap-6">
          <h3 className="m-0 text-md font-semibold leading-md text-text-primary">Attachments</h3>
          <AttachmentGrid files={job.attachments} />
        </div>
      )}
    </Panel>
  );
}

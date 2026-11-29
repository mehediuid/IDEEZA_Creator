"use client";

// Browse Freelancers for a job (plan B14, B15, E01): search by name or skill; each card shows the
// person's own photo with the online dot, name, rating, role • location, skills, rate and
// earnings, with Message (Messages with that person about this job) and Hire (Send Offer, E02).
// While hiring is shut on the job (an offer out, an order, closed, a draft) Hire is greyed and
// one line above the list says why.
// The name or photo opens a short profile in a drawer (a bottom sheet on a phone) with View full
// profile, Message and Hire at its foot (owner 2026-11-26; the full profile is the Freelancer
// Panel's public profile, plan SvLA8d9dXxoBGBi3gGNPuS). `?freelancer=<id>` holds the drawer, so Back
// or Esc closes it; the search sits in the address too (`?q=`), so Back from the full profile finds
// the same list. Hire in the drawer swaps it for Send Offer. Every sample person is marked.

import * as React from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Banner, Button, PageHeader, SearchInput, Tag } from "@/components/ideeza";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { FreelanceFrame } from "@/components/freelance/freelance-frame";
import { FreelancerAvatar, Rating, SampleFreelancerMark } from "@/components/freelance/kit";
import { perHour } from "@/lib/freelance/money";
import { FREELANCERS, earnedText, matchesFreelancer } from "@/lib/freelance/people";
import { FREELANCE_HREF, freelancerMessageHref, jobHref } from "@/lib/freelance/routes";
import { profileOf } from "@/lib/freelance/profiles";
import { hireBlockedReason, hireStateFor } from "@/lib/freelance/rules";
import { useFreelance } from "@/lib/freelance/store";
import type { Freelancer, Job, Offer } from "@/lib/freelance/types";
import { LinkButton, NotFoundCard, TAP } from "./parts";
import { OfferSentDialog, SendOfferDialog } from "./send-offer";
import { FreelancerPreview, useFreelancerPreview } from "@/components/freelance/profile/preview";

export function BrowseFreelancersPage({ jobId }: { jobId: string }) {
  return (
    <FreelanceFrame active="jobs">
      <BrowseBody jobId={jobId} />
    </FreelanceFrame>
  );
}

function BrowseBody({ jobId }: { jobId: string }) {
  const { hydrated, data, now } = useFreelance();
  const pathname = usePathname();
  const search = useSearchParams();
  // Typed here, kept in the address as it changes (the history entry is replaced, not added).
  const [query, setQueryState] = React.useState(() => search.get("q") ?? "");
  const setQuery = (q: string) => {
    setQueryState(q);
    const sp = new URLSearchParams(window.location.search);
    if (q.trim()) sp.set("q", q);
    else sp.delete("q");
    const qs = sp.toString();
    window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);
  };
  const [offering, setOffering] = React.useState<Freelancer | null>(null);
  const [sent, setSent] = React.useState<{ freelancer: Freelancer; offer: Offer } | null>(null);
  // The short profile lives in the address (`?freelancer=`), so Back closes it.
  const { previewId, open: openPreviewId, close: closePreview } = useFreelancerPreview();
  const openPreview = (f: Freelancer) => openPreviewId(f.id);
  const preview = previewId ? (FREELANCERS.find((f) => f.id === previewId) ?? null) : null;
  const previewProfile = preview ? profileOf(preview.id) : null;
  // This hook's own first read lands a beat after the frame's; until then nothing is "missing".
  if (!hydrated) return null;
  const job = data.jobs.find((j) => j.id === jobId);
  if (!job) return <NotFoundCard title="We couldn't find this job" body="It may have been deleted, or the link is wrong." />;

  const blocked = hireBlockedReason(job);
  const people = FREELANCERS.filter((f) => matchesFreelancer(f, query));
  const reasonId = `browse-blocked-${job.id}`;

  return (
    <>
      <PageHeader
        breadcrumb={<Breadcrumb trail={[{ label: "My Jobs", href: FREELANCE_HREF }, { label: "Job Details", href: jobHref(job.id) }, { label: "Browse Freelancers" }]} />}
        title="Browse Freelancers"
      />
      <div className="flex flex-col gap-8">
        {/* While the Offer sent dialog is up, its own words say what happens next. */}
        {blocked && !sent && (
          <Banner tone="attention" action={<LinkButton href={jobHref(job.id)} hierarchy="secondary">Back to Job Details</LinkButton>}>
            <span id={reasonId}>{blocked}</span>
          </Banner>
        )}
        <SearchInput
          value={query}
          onValueChange={setQuery}
          onClear={() => setQuery("")}
          placeholder="Search by name or skill…"
          aria-label="Search by name or skill"
          containerClassName="w-full max-w-[320px]"
        />
        {people.length ? (
          <ul role="list" aria-label="Freelancers" className="m-0 flex flex-col gap-8 p-0">
            {people.map((f) => (
              <li key={f.id}>
                <FreelancerRow f={f} blocked={blocked} reasonId={reasonId} onHire={() => setOffering(f)} onPreview={() => openPreview(f)} job={job} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 text-md leading-md text-text-secondary">No freelancer matches “{query.trim()}”. Try a name or a skill such as PCB Design.</p>
        )}
      </div>
      {preview && previewProfile && !offering && !sent && (
        <FreelancerPreview
          f={preview}
          p={previewProfile}
          job={job}
          {...hireStateFor(data, job, preview.id, now)}
          now={now}
          onClose={closePreview}
          onHire={() => {
            setOffering(preview);
            closePreview();
          }}
        />
      )}
      {offering && !sent && (
        <SendOfferDialog
          job={job}
          freelancer={offering}
          onClose={() => setOffering(null)}
          onSent={(offer) => {
            setSent({ freelancer: offering, offer });
            setOffering(null);
          }}
        />
      )}
      {sent && <OfferSentDialog job={job} freelancer={sent.freelancer} offer={sent.offer} onClose={() => setSent(null)} />}
    </>
  );
}

function FreelancerRow({
  f,
  job,
  blocked,
  reasonId,
  onHire,
  onPreview,
}: {
  f: Freelancer;
  job: Job;
  blocked: string | null;
  reasonId: string;
  onHire: () => void;
  onPreview: () => void;
}) {
  return (
    <article aria-label={f.name} className="flex flex-col gap-8 rounded-xl border border-solid border-border bg-bg-surface px-8 py-8 [@container(min-width:720px)]:px-12">
      <div className="flex items-start gap-8">
        {/* The photo opens the short profile too; the name is the one stop in the tab order. */}
        <button type="button" tabIndex={-1} aria-hidden onClick={onPreview} className="shrink-0 cursor-pointer rounded-full">
          <FreelancerAvatar f={f} size="md" online={f.online} />
        </button>
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <div className="flex min-w-0 flex-wrap items-center gap-x-6 gap-y-1">
            <h2 className="m-0 text-lg font-semibold leading-lg text-text-primary">
              <button
                type="button"
                onClick={onPreview}
                aria-haspopup="dialog"
                className="cursor-pointer rounded-sm text-left underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-border-focus"
              >
                {f.name}
              </button>
            </h2>
            <Rating f={f} />
            <SampleFreelancerMark />
          </div>
          <p className="m-0 text-md leading-md text-text-secondary">{[f.role, f.location].filter(Boolean).join(" • ")}</p>
          <ul role="list" aria-label={`${f.name}'s skills`} className="m-0 flex flex-wrap gap-4 p-0">
            {f.skills.map((s) => (
              <li key={s}>
                <Tag>{s}</Tag>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex shrink-0 flex-col items-end">
          <span className="text-md font-semibold leading-md text-text-brand">{perHour(f.rate)}</span>
          <span className="text-sm leading-sm text-text-secondary">{earnedText(f.earned)}</span>
        </div>
      </div>
      <div className="flex flex-wrap justify-end gap-6">
        <LinkButton href={freelancerMessageHref(f.id, job.id)} hierarchy="tonal">
          Message
        </LinkButton>
        <Button type="button" hierarchy="primary" size="md" className={TAP} disabled={!!blocked} aria-describedby={blocked ? reasonId : undefined} title={blocked ?? undefined} onClick={onHire}>
          Hire
        </Button>
      </div>
    </article>
  );
}

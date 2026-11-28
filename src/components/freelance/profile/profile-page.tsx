"use client";

// A freelancer's profile as a client sees it (owner 2026-11-26, "sob recommended" on plan
// SvLA8d9dXxoBGBi3gGNPuS): exactly what the Freelancer Panel's own Profile shows in its "View as
// public" mode (IDEEZA Freelancer Panel v-3.html), in the panel's order, drawn with the IDEEZA
// design system and the creator profile's cover band:
// - header: cover, photo with the online dot, name, Top Rated, Available now, headline, place and
//   local time, rating (to the reviews), rate, member since; the panel's own tools (View as public,
//   Edit Profile, Edit cover, Change photo) give way to Message, Hire and Copy profile link;
// - stats strip: Total earned · Jobs completed · Job success · On-time delivery · Repeat clients;
// - main: About, Portfolio, Work history & reviews, Experience, Education & certifications;
// - side: Availability, Verifications, Skills, Languages.
// Never here (the panel's private parts): profile completion, performance health, edit forms,
// contact and payout details. A full page under the job (D3), so Message and Hire are about that
// job; Hire is Send Offer, or the payment page of the proposal they already sent on it. While
// hiring is shut on the job, Hire is greyed with the reason Browse gives.

import * as React from "react";
import {
  Alert02Icon,
  Calendar03Icon,
  CheckmarkCircle02Icon,
  Link01Icon,
  Location01Icon,
  StarIcon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Avatar, Badge, Button, IconButton, Tag, WITH_RAIL } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { CoverBand } from "@/components/profile/identity";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { FreelanceFrame } from "@/components/freelance/freelance-frame";
import { Facts, Panel, SampleFreelancerMark } from "@/components/freelance/kit";
import { LinkButton, NotFoundCard, TAP } from "@/components/freelance/job/parts";
import { OfferSentDialog, SendOfferDialog } from "@/components/freelance/job/send-offer";
import { perHour } from "@/lib/freelance/money";
import { FREELANCERS } from "@/lib/freelance/people";
import { gmtOffsetOf, initialsOf, localTimeOf, placeOf, profileOf } from "@/lib/freelance/profiles";
import { FREELANCE_HREF, browseHref, freelancerMessageHref, freelancerProfileHref, hireHref, jobHref } from "@/lib/freelance/routes";
import { hireStateFor } from "@/lib/freelance/rules";
import { useFreelance } from "@/lib/freelance/store";
import type { Freelancer, FreelancerProfile, Job, Offer } from "@/lib/freelance/types";
import { cn } from "@/lib/utils";
import { ProfilePortfolio } from "./portfolio";
import { ProfileReviews } from "./reviews";
import { ProfileStats } from "./stats";

export function FreelancerProfilePage({ jobId, freelancerId }: { jobId: string; freelancerId: string }) {
  return (
    <FreelanceFrame active="jobs">
      <ProfileBody jobId={jobId} freelancerId={freelancerId} />
    </FreelanceFrame>
  );
}

function ProfileBody({ jobId, freelancerId }: { jobId: string; freelancerId: string }) {
  const { hydrated, data, now } = useFreelance();
  if (!hydrated) return null;
  const job = data.jobs.find((j) => j.id === jobId);
  if (!job) return <NotFoundCard title="We couldn't find this job" body="It may have been deleted, or the link is wrong." />;
  const f = FREELANCERS.find((x) => x.id === freelancerId);
  const p = f ? profileOf(f.id) : null;
  if (!f || !p)
    return <NotFoundCard title="We couldn't find this freelancer" body="The link may be wrong." backHref={browseHref(job.id)} backLabel="Back to Browse Freelancers" />;
  // Hire: the proposal they sent on this job, nothing after a decline, else Send Offer.
  const { proposalId, blocked } = hireStateFor(data, job, f.id, now);
  return <Profile f={f} p={p} job={job} proposalId={proposalId} blocked={blocked} now={now} />;
}

function Profile({
  f,
  p,
  job,
  proposalId,
  blocked,
  now,
}: {
  f: Freelancer;
  p: FreelancerProfile;
  job: Job;
  proposalId: string | null;
  blocked: string | null;
  now: number;
}) {
  const toast = usePostToast();
  const [offering, setOffering] = React.useState(false);
  const [sent, setSent] = React.useState<Offer | null>(null);
  const reasonId = React.useId();
  const local = localTimeOf(p.timeZone, now);

  const copyLink = async () => {
    const url = `${window.location.origin}${freelancerProfileHref(job.id, f.id)}`;
    try {
      await navigator.clipboard.writeText(url);
      toast("Profile link copied");
    } catch {
      toast(`Copy this link: ${url}`);
    }
  };

  const hire =
    proposalId && !blocked ? (
      <LinkButton href={hireHref(job.id, proposalId)} hierarchy="primary" aria-label={`Hire ${f.name} from their proposal`}>
        Hire
      </LinkButton>
    ) : (
      <Button
        type="button"
        hierarchy="primary"
        size="md"
        className={TAP}
        disabled={!!blocked}
        aria-describedby={blocked ? reasonId : undefined}
        title={blocked ?? undefined}
        onClick={() => setOffering(true)}
      >
        Hire
      </Button>
    );


  return (
    <>
      <div className="mb-8">
        <Breadcrumb
          trail={[
            { label: "My Jobs", href: FREELANCE_HREF },
            { label: "Job Details", href: jobHref(job.id) },
            { label: "Browse Freelancers", href: browseHref(job.id) },
            { label: f.name },
          ]}
        />
      </div>

      {/* Header: the cover, then the photo over its lower edge (the creator profile's own layout). */}
      <header className="mb-10 flex flex-col">
        <CoverBand src={null} />
        <div className="flex flex-col gap-8 px-2 [@container(min-width:720px)]:flex-row [@container(min-width:720px)]:items-start [@container(min-width:720px)]:justify-between">
          <div className="flex min-w-0 flex-col gap-6">
            <span className="relative -mt-[48px] inline-flex self-start rounded-full ring-4 ring-bg-page">
              <Avatar size="xl" initials={f.initials} color={f.tone} />
              {f.online && (
                <span aria-hidden className="absolute bottom-[2px] right-[2px] size-[14px] rounded-full border-2 border-solid border-bg-page bg-[var(--color-icon-success)]" />
              )}
              {f.online && <span className="sr-only">Online now</span>}
            </span>
            <div className="flex min-w-0 flex-col gap-2">
              <div className="flex min-w-0 flex-wrap items-center gap-x-6 gap-y-2">
                <h1 className="m-0 min-w-0 text-3xl font-semibold leading-3xl tracking-slight text-text-primary [overflow-wrap:anywhere]">{f.name}</h1>
                {p.topRated && <Badge tone="brand">Top Rated</Badge>}
                {p.available && (
                  <Badge tone="success">
                    <span aria-hidden className="size-[7px] rounded-full bg-[var(--color-icon-success)]" />
                    Available now
                  </Badge>
                )}
                <SampleFreelancerMark />
              </div>
              <p className="m-0 text-lg leading-lg text-text-secondary">{p.headline}</p>
            </div>
            <ul role="list" className="m-0 flex flex-wrap items-center gap-x-8 gap-y-3 p-0 text-md leading-md text-text-secondary">
              <li className="flex items-center gap-3">
                <Icon icon={Location01Icon} size={16} className="shrink-0 text-[color:var(--color-icon-secondary)]" />
                <span>
                  {placeOf(f.location)}
                  {local && <span className="tabular-nums"> · {local} local</span>}
                </span>
              </li>
              <li>
                <a href="#reviews" className="flex items-center gap-3 rounded-sm text-text-secondary no-underline outline-none hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus">
                  <span aria-hidden className="text-[color:var(--color-icon-warning)]">
                    <Icon icon={StarIcon} size={16} />
                  </span>
                  <span className="font-semibold text-text-primary">{f.rating.toFixed(1)}</span>
                  <span>({f.reviews} reviews)</span>
                </a>
              </li>
              <li>
                <span className="font-semibold text-text-primary">{perHour(f.rate).replace("/hr", "")}</span>/hr
              </li>
              <li className="flex items-center gap-3">
                <Icon icon={Calendar03Icon} size={16} className="shrink-0 text-[color:var(--color-icon-secondary)]" />
                <span>Member since {new Date(f.memberSince).toLocaleDateString("en-US", { month: "short", year: "numeric" })}</span>
              </li>
            </ul>
          </div>
          <div className="flex shrink-0 flex-col gap-3 [@container(min-width:720px)]:items-end [@container(min-width:720px)]:pt-6">
            <div className="flex flex-wrap items-center gap-4">
              <IconButton hierarchy="secondary" size="md" aria-label="Copy profile link" title="Copy profile link" icon={<Icon icon={Link01Icon} size={18} />} onClick={copyLink} />
              <LinkButton href={freelancerMessageHref(f.id, job.id)} hierarchy="tonal">
                Message
              </LinkButton>
              {hire}
            </div>
            {blocked && (
              <p id={reasonId} className="m-0 max-w-[36ch] text-sm leading-sm text-text-secondary [@container(min-width:720px)]:text-right">
                {blocked}
              </p>
            )}
          </div>
        </div>
      </header>

      {/* The stats strip, as in the panel's header. */}
      <ProfileStats f={f} p={p} className="mb-12" />

      <div className={WITH_RAIL}>
        <div className="flex min-w-0 flex-col gap-12">
          <Panel title="About">
            <p className="m-0 text-md leading-lg text-text-secondary">{p.about}</p>
            <ul role="list" className="m-0 flex flex-col gap-3 p-0">
              {p.highlights.map((h) => (
                <li key={h} className="flex items-start gap-4 text-md leading-md text-text-primary">
                  <Icon icon={Tick02Icon} size={16} className="mt-[3px] shrink-0 text-[color:var(--color-icon-brand)]" />
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          </Panel>

          <ProfilePortfolio items={p.portfolio} />

          <ProfileReviews f={f} p={p} />

          {p.experience.length > 0 && (
            <Panel title="Experience">
              <ul role="list" className="m-0 flex flex-col gap-8 p-0">
                {p.experience.map((x) => (
                  <li key={`${x.company}-${x.from}`}>
                    <Row
                      initials={initialsOf(x.company)}
                      title={`${x.title} · ${x.company}`}
                      meta={[[x.from, x.to].filter(Boolean).join(" – "), x.location].filter(Boolean).join(" · ")}
                      body={x.description}
                    />
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          {p.education.length > 0 && (
            <Panel title="Education & certifications">
              <ul role="list" className="m-0 flex flex-col gap-8 p-0">
                {p.education.map((e) => (
                  <li key={`${e.org}-${e.title}`}>
                    <Row
                      initials={initialsOf(e.org).slice(0, 3)}
                      title={e.title}
                      meta={[e.org, e.years].filter(Boolean).join(" · ")}
                      badge={e.verified ? <Badge tone="success">Verified</Badge> : undefined}
                    />
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>

        <aside aria-label={`About ${f.name}`} className="flex min-w-0 flex-col gap-12">
          <Panel title="Availability">
            <Facts
              rows={[
                [
                  "Status",
                  <span key="s" className={p.available ? "text-text-success" : "text-text-secondary"}>
                    {p.available ? "Open to new projects" : "Not taking new work"}
                  </span>,
                ],
                ["Capacity", p.capacity],
                ["Response time", p.responseTime],
                ["Local time", local ? `${local} (${gmtOffsetOf(p.timeZone, now)})` : "—"],
              ]}
            />
          </Panel>

          <Panel title="Verifications">
            <ul role="list" className="m-0 flex flex-col gap-4 p-0">
              {(
                [
                  ["Identity (KYC)", p.verified.identity],
                  ["Email", p.verified.email],
                  ["Phone", p.verified.phone],
                  ["Payout method", p.verified.payout],
                ] as const
              ).map(([label, ok]) => (
                <li key={label} className="flex items-center gap-4 text-md leading-md">
                  <Icon
                    icon={ok ? CheckmarkCircle02Icon : Alert02Icon}
                    size={18}
                    className={cn("shrink-0", ok ? "text-[color:var(--color-icon-success)]" : "text-[color:var(--color-icon-warning)]")}
                  />
                  <span className="min-w-0 flex-1 text-text-primary">{label}</span>
                  <span className="text-sm leading-sm text-text-secondary">{ok ? "Verified" : "Not verified"}</span>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="Skills">
            <ul role="list" aria-label={`${f.name}'s skills`} className="m-0 flex flex-wrap gap-4 p-0">
              {f.skills.map((s) => (
                <li key={s}>
                  <Tag>{s}</Tag>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="Languages">
            <Facts rows={p.languages.map((l) => [l.name, l.level] as [string, string])} />
          </Panel>
        </aside>
      </div>

      {offering && !sent && (
        <SendOfferDialog
          job={job}
          freelancer={f}
          onClose={() => setOffering(false)}
          onSent={(offer) => {
            setSent(offer);
            setOffering(false);
          }}
        />
      )}
      {sent && <OfferSentDialog job={job} freelancer={f} offer={sent} onClose={() => setSent(null)} />}
    </>
  );
}

/** An Experience or Education row: the initials mark, the title, the line under it, a note. */
function Row({ initials, title, meta, body, badge }: { initials: string; title: string; meta: string; body?: string; badge?: React.ReactNode }) {
  return (
    <div className="flex items-start gap-6">
      <Avatar initials={initials} size="md" color="var(--color-gray-700)" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-md font-semibold leading-md text-text-primary">{title}</span>
        {meta && <span className="text-sm leading-sm text-text-secondary">{meta}</span>}
        {body && <p className="m-0 mt-2 text-sm leading-sm text-text-secondary">{body}</p>}
      </div>
      {badge && <div className="shrink-0 self-center">{badge}</div>}
    </div>
  );
}

"use client";

// The short profile Browse Freelancers opens (owner 2026-11-26: "a drawer with a short
// description, then a View full profile button"): the top of the full profile — photo with the
// online dot, name, Top Rated, Available now, headline, place and local time, rating, rate — then
// the stats strip, About and Skills, all from the Freelancer Panel's public profile (plan
// SvLA8d9dXxoBGBi3gGNPuS). The foot: View full profile, Message, Hire (the payment page of the
// proposal they sent on this job, else Send Offer; greyed with the reason while hiring is shut).
// A side drawer from 768 px, the DS bottom sheet below it. Browse Freelancers opens it from a card,
// the job page from an applicant's proposal card (owner: "the same for those who applied"), both
// through useFreelancerPreview: `?freelancer=<id>` in the address, so Back or Esc closes it.

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Location01Icon, StarIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Avatar, Badge, Button, Drawer, ModalFrame, Tag } from "@/components/ideeza";
import { SampleFreelancerMark, SeeMore } from "@/components/freelance/kit";
import { LinkButton, TAP } from "@/components/freelance/job/parts";
import { perHour } from "@/lib/freelance/money";
import { localTimeOf, placeOf } from "@/lib/freelance/profiles";
import { freelancerMessageHref, freelancerProfileHref, hireHref } from "@/lib/freelance/routes";
import type { Freelancer, FreelancerProfile, Job } from "@/lib/freelance/types";
import { ProfileStats } from "./stats";

/** The open drawer lives in the address: opening pushes `?freelancer=<id>` (other params kept), so
 *  Back closes it; closing goes back when this page opened it, else drops the param in place. */
export function useFreelancerPreview(): { previewId: string | null; open: (id: string) => void; close: () => void } {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const pushed = React.useRef(false);
  const addressWith = (id: string | null) => {
    const sp = new URLSearchParams(window.location.search);
    if (id) sp.set("freelancer", id);
    else sp.delete("freelancer");
    const qs = sp.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  };
  return {
    previewId: search.get("freelancer"),
    open: (id) => {
      pushed.current = true;
      router.push(addressWith(id), { scroll: false });
    },
    close: () => {
      if (pushed.current) {
        pushed.current = false;
        router.back();
      } else router.replace(addressWith(null), { scroll: false });
    },
  };
}

/** Wide enough for the side drawer (the DS bottom sheet below `md`). */
function useWide(): boolean {
  return React.useSyncExternalStore(
    (onChange) => {
      const m = window.matchMedia("(min-width: 768px)");
      m.addEventListener("change", onChange);
      return () => m.removeEventListener("change", onChange);
    },
    () => window.matchMedia("(min-width: 768px)").matches,
    () => true,
  );
}

export function FreelancerPreview({
  f,
  p,
  job,
  proposalId,
  blocked,
  now,
  onClose,
  onHire,
}: {
  f: Freelancer;
  p: FreelancerProfile;
  job: Job;
  /** Their proposal on this job, while it can still be hired from (rules.hireStateFor). */
  proposalId: string | null;
  /** Why Hire is greyed (rules.hireStateFor). */
  blocked: string | null;
  now: number;
  onClose: () => void;
  /** Send Offer (no proposal of theirs on this job). */
  onHire: () => void;
}) {
  const wide = useWide();
  const reasonId = React.useId();
  const local = localTimeOf(p.timeZone, now);

  const body = (
    <div className="flex flex-col gap-10">
      <div className="flex items-start gap-6">
        <span className="relative inline-flex shrink-0">
          <Avatar size="lg" initials={f.initials} color={f.tone} />
          {f.online && (
            <span aria-hidden className="absolute bottom-0 right-0 size-[12px] rounded-full border-2 border-solid border-bg-surface bg-[var(--color-icon-success)]" />
          )}
          {f.online && <span className="sr-only">Online now</span>}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
            <span className="text-xl font-semibold leading-xl text-text-primary">{f.name}</span>
            {p.topRated && <Badge tone="brand">Top Rated</Badge>}
            {p.available && (
              <Badge tone="success">
                <span aria-hidden className="size-[7px] rounded-full bg-[var(--color-icon-success)]" />
                Available now
              </Badge>
            )}
          </div>
          <p className="m-0 text-md leading-md text-text-secondary">{p.headline}</p>
          <p className="m-0 flex items-start gap-3 text-sm leading-sm text-text-secondary">
            <Icon icon={Location01Icon} size={14} className="mt-[3px] shrink-0 text-[color:var(--color-icon-secondary)]" />
            <span>
              {placeOf(f.location)}
              {local && <span className="tabular-nums"> · {local} local</span>}
            </span>
          </p>
          <p className="m-0 flex flex-wrap items-center gap-x-6 gap-y-1 text-sm leading-sm text-text-secondary">
            <span className="inline-flex items-center gap-2">
              <span aria-hidden className="text-[color:var(--color-icon-warning)] [&_path]:fill-current">
                <Icon icon={StarIcon} size={14} />
              </span>
              <span className="font-semibold text-text-primary">{f.rating.toFixed(1)}</span>
              <span>({f.reviews} reviews)</span>
            </span>
            <span>
              <span className="font-semibold text-text-primary">{perHour(f.rate).replace("/hr", "")}</span>/hr
            </span>
          </p>
          <div className="pt-1">
            <SampleFreelancerMark />
          </div>
        </div>
      </div>

      <ProfileStats f={f} p={p} />

      <section aria-labelledby={`${reasonId}-about`} className="flex flex-col gap-4">
        <h3 id={`${reasonId}-about`} className="m-0 text-lg font-semibold leading-lg text-text-primary">
          About
        </h3>
        <SeeMore text={p.about} lines={3} />
      </section>

      <section aria-labelledby={`${reasonId}-skills`} className="flex flex-col gap-4">
        <h3 id={`${reasonId}-skills`} className="m-0 text-lg font-semibold leading-lg text-text-primary">
          Skills
        </h3>
        <ul role="list" className="m-0 flex flex-wrap gap-4 p-0">
          {f.skills.map((s) => (
            <li key={s}>
              <Tag>{s}</Tag>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );

  const hire =
    proposalId && !blocked ? (
      <LinkButton href={hireHref(job.id, proposalId)} hierarchy="primary" className="w-full md:w-auto" aria-label={`Hire ${f.name} from their proposal`}>
        Hire
      </LinkButton>
    ) : (
      <Button
        type="button"
        hierarchy="primary"
        size="md"
        className={`${TAP} w-full md:w-auto`}
        disabled={!!blocked}
        aria-describedby={blocked ? reasonId : undefined}
        onClick={onHire}
      >
        Hire
      </Button>
    );

  const footer = (
    <div className="flex w-full flex-col gap-4">
      {blocked && (
        <p id={reasonId} className="m-0 text-sm leading-sm text-text-secondary">
          {blocked}
        </p>
      )}
      {/* On a phone: View full profile across the row, Message and Hire side by side under it. In the
          drawer: View full profile at the start, Message and Hire at the end. */}
      <div className="grid grid-cols-2 gap-6 md:flex md:items-center">
        <LinkButton href={freelancerProfileHref(job.id, f.id)} hierarchy="secondary" className="col-span-2 w-full md:mr-auto md:w-auto">
          View full profile
        </LinkButton>
        <LinkButton href={freelancerMessageHref(f.id, job.id)} hierarchy="tonal" className="w-full md:w-auto">
          Message
        </LinkButton>
        {hire}
      </div>
    </div>
  );

  return wide ? (
    <Drawer open onClose={onClose} title="Freelancer" footer={footer} width={520}>
      {body}
    </Drawer>
  ) : (
    <ModalFrame open sheet onClose={onClose} title="Freelancer" footer={footer}>
      {body}
    </ModalFrame>
  );
}

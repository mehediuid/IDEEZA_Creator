"use client";

// Work history & reviews (plan SvLA8d9dXxoBGBi3gGNPuS), as the Freelancer Panel's profile draws it:
// the review count by the heading; the summary (average, stars, review count, each star's share);
// then each review — the client's initials, name and country, the stars, score and month, the
// quote, and the project with what it paid. Four first, as the panel; "Show all n reviews" lists
// every one, ten a page (D2). A project is plain text (D8): there is no way yet to review your own
// order, so none of these is yours.

import * as React from "react";
import { StarIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Avatar, Badge, Button } from "@/components/ideeza";
import { Pager, Panel, usePaged } from "@/components/freelance/kit";
import { usd } from "@/lib/freelance/money";
import { initialsOf, reviewMonth, reviewsOf, starSharesOf } from "@/lib/freelance/profiles";
import type { Freelancer, FreelancerProfile, ProfileReview } from "@/lib/freelance/types";

/** Five stars, `value` of them lit. */
export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  const lit = Math.round(value);
  return (
    <span aria-hidden className="inline-flex items-center gap-[2px]">
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={i <= lit ? "text-[color:var(--color-icon-warning)] [&_path]:fill-current" : "text-[color:var(--color-icon-disabled)]"}>
          <Icon icon={StarIcon} size={size} />
        </span>
      ))}
    </span>
  );
}

/** Clients' initials get one of these, the same for the same name. */
const TONES = ["var(--color-blue-600)", "var(--color-green-600)", "var(--color-violet-600)", "var(--color-orange-600)", "var(--color-red-600)", "var(--color-blue-700)"];
const toneOf = (name: string): string => TONES[[...name].reduce((s, c) => s + c.charCodeAt(0), 0) % TONES.length];

export function ProfileReviews({ f, p }: { f: Freelancer; p: FreelancerProfile }) {
  const all = React.useMemo(() => reviewsOf(f), [f]);
  const [open, setOpen] = React.useState(false);
  const { page, setPage, pageCount, pageRows } = usePaged(all, f.id);
  const shown = open ? pageRows : all.slice(0, 4);
  const shares = starSharesOf(p);
  const listRef = React.useRef<HTMLUListElement | null>(null);

  return (
    <Panel title="Work history & reviews" actions={<Badge tone="neutral">{f.reviews} reviews</Badge>}>
      <div id="reviews" className="flex scroll-mt-[96px] flex-col gap-8 rounded-lg bg-bg-subtle px-8 py-6 [@container(min-width:560px)]:flex-row [@container(min-width:560px)]:items-center [@container(min-width:560px)]:gap-12">
        <div className="flex shrink-0 flex-col gap-2">
          <span className="text-4xl font-semibold leading-4xl tabular-nums text-text-primary">{f.rating.toFixed(1)}</span>
          <Stars value={f.rating} />
          <span className="text-sm leading-sm text-text-secondary">{f.reviews} reviews</span>
        </div>
        <dl aria-label="Share of each star" className="m-0 flex min-w-0 flex-1 flex-col gap-2">
          {shares.map((pct, i) => (
            <div key={i} className="flex items-center gap-6">
              <dt className="w-[28px] shrink-0 text-sm leading-sm tabular-nums text-text-secondary">
                {5 - i}★<span className="sr-only"> stars</span>
              </dt>
              <dd className="m-0 flex min-w-0 flex-1 items-center gap-6">
                <span aria-hidden className="h-[8px] min-w-0 flex-1 overflow-hidden rounded-full bg-bg-surface">
                  <span className="block h-full rounded-full bg-[var(--color-icon-warning)]" style={{ width: `${pct}%` }} />
                </span>
                <span className="w-[36px] shrink-0 text-right text-sm leading-sm tabular-nums text-text-primary">{pct}%</span>
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <ul ref={listRef} role="list" aria-label="Reviews" tabIndex={-1} className="m-0 flex flex-col divide-y divide-border p-0 outline-none">
        {shown.map((rv, i) => (
          <li key={`${rv.at}-${i}`} className="py-8 first:pt-0 last:pb-0">
            <Review rv={rv} />
          </li>
        ))}
      </ul>

      {open ? (
        <Pager
          page={page}
          pageCount={pageCount}
          onChange={(n) => {
            setPage(n);
            listRef.current?.focus({ preventScroll: true });
            listRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
          }}
        />
      ) : (
        all.length > 4 && (
          <Button
            type="button"
            hierarchy="secondary"
            size="md"
            className="w-full"
            onClick={() => {
              setOpen(true);
              setPage(1);
            }}
          >
            Show all {f.reviews} reviews
          </Button>
        )
      )}
    </Panel>
  );
}

function Review({ rv }: { rv: ProfileReview }) {
  return (
    <article aria-label={`Review from ${rv.client}`} className="flex flex-col gap-4">
      <div className="flex items-start gap-6">
        <Avatar initials={initialsOf(rv.client)} color={toneOf(rv.client)} size="sm" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="m-0 text-md font-semibold leading-md text-text-primary">
            {rv.client} <span className="font-regular text-text-secondary">· {rv.country}</span>
          </p>
          <p className="m-0 flex flex-wrap items-center gap-4 text-sm leading-sm text-text-secondary">
            <Stars value={rv.stars} size={14} />
            <span className="sr-only">{rv.stars} out of 5 stars, </span>
            <span className="tabular-nums">
              {rv.stars.toFixed(1)} · {reviewMonth(rv.at)}
            </span>
          </p>
        </div>
      </div>
      <blockquote className="m-0 text-md leading-md text-text-secondary">“{rv.text}”</blockquote>
      <div className="flex items-baseline justify-between gap-6 rounded-lg bg-bg-subtle px-6 py-4">
        <span className="min-w-0 text-md font-medium leading-md text-text-primary">{rv.project}</span>
        <span className="shrink-0 text-md font-semibold leading-md tabular-nums text-text-primary">{usd(rv.amount)}</span>
      </div>
    </article>
  );
}

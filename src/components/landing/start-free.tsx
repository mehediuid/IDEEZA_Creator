"use client";

// "Start Free" (website plan 2026-12-06, part 8 "How much does it cost?"),
// added near the end of the landing page, before Questions and the closing
// call to action. Drawn in the page's pattern: the section header every
// landing section has, What You Can Do's glass cards, the page's secondary
// button. Every number comes from the plan data (lib/create/plans.ts,
// lib/create/pieces.ts), never typed in: Free's credits come once, the paid
// plans add theirs each month, and a whole product costs 5, 8 or 11 credits.
//
// A client module: buttonVariants and CARD_GLASS live in client modules.

import Link from "next/link";
import { Badge } from "@/components/ideeza/badge";
import { buttonVariants } from "@/components/ideeza/button";
import { LANDING_SECONDARY } from "@/components/landing/buttons";
import { LandingSectionHeader } from "@/components/landing/section-header";
import { CARD_GLASS } from "@/components/landing/what-you-can-do";
import { PLANS, creditsWordsOf, planOf } from "@/lib/create/plans";
import { WHOLE_PRODUCT_COSTS } from "@/lib/create/pieces";
import { cn } from "@/lib/utils";

export function StartFree() {
  const free = planOf("free");
  return (
    <section aria-labelledby="start-free-title" className="relative bg-[var(--color-bg-page)]">
      <div className="relative mx-auto flex w-full max-w-[1260px] flex-col gap-24 px-8 py-40 xl:gap-32 xl:px-0 xl:py-48">
        <LandingSectionHeader
          id="start-free-title"
          eyebrow="Pricing"
          title="Start Free"
          lead={`${free.credits} AI credits to start, once. Paid plans add AI credits every month.`}
        />

        <ul className="m-0 grid w-full list-none grid-cols-1 gap-12 p-0 md:grid-cols-2 xl:grid-cols-4">
          {PLANS.map((p) => (
            // On a phone the price sits beside the plan's name (the card a third shorter); from a tablet under it.
            <li key={p.tier} className={cn("relative grid grid-cols-[minmax(0,1fr)_auto] gap-x-8 gap-y-12 rounded-2xl p-12 md:flex md:flex-col", CARD_GLASS)}>
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between gap-4">
                  <h3 className="font-display text-3xl font-semibold leading-3xl tracking-slight text-[color:var(--color-text-primary)]">{p.name}</h3>
                  {p.popular ? <Badge tone="brand">Most popular</Badge> : null}
                </div>
                <p className="font-display text-lg font-regular leading-lg tracking-normal text-[color:var(--color-text-secondary)]">{p.tagline}</p>
              </div>
              <p className="flex flex-col items-end font-display md:flex-row md:items-baseline md:gap-3">
                <span className="text-5xl font-semibold leading-5xl tracking-snug text-[color:var(--color-text-primary)] md:text-6xl md:leading-6xl">${p.monthly}</span>
                {p.monthly > 0 ? (
                  <span className="text-md font-medium leading-md tracking-normal text-[color:var(--color-text-tertiary)] md:text-xl md:leading-xl">a month</span>
                ) : null}
              </p>
              <div aria-hidden className="col-span-2 h-px w-full shrink-0 bg-[var(--color-border-subtle)]" />
              <ul className="col-span-2 m-0 flex list-none flex-col gap-4 p-0 font-display text-lg font-regular leading-lg tracking-normal text-[color:var(--color-text-secondary)]">
                <li>{creditsWordsOf(p)}</li>
                <li>
                  {p.projects} published {p.projects === 1 ? "project" : "projects"}
                </li>
              </ul>
            </li>
          ))}
        </ul>

        <div className="flex flex-col items-center gap-12">
          <p className="max-w-[760px] text-center font-display text-xl font-regular leading-xl tracking-normal text-[color:var(--color-text-secondary)]">
            A whole product uses {WHOLE_PRODUCT_COSTS} AI credits, at Low, Medium or High quality.
          </p>
          <Link href="/pricing" className={cn(buttonVariants({ hierarchy: "secondary", size: "2xl" }), LANDING_SECONDARY)}>
            See All Plans
          </Link>
        </div>
      </div>
    </section>
  );
}

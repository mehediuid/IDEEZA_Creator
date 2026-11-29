"use client";

// Every Freelance page (plan A02): the page frame with the tabs Job Posts · Orders · Payments at
// the top — real links, so each tab has its own address and Back walks them, drawn exactly like
// the Earn tabs (tab-strip.tsx's classes: the subtle fill and a text-primary underline, never
// violet). A page deeper than a tab (a job, an order) keeps its tab current. Below the tabs comes
// the page's own header (breadcrumb, title, actions) and content.
//
// One toast for the whole feature (usePostToast: "Proposal declined · Undo").
// `useFreelance` is read once here; pages read it again through the hook (one key, one store).
// Until the record is read the frame shows a quiet skeleton, so no page flashes empty.

import * as React from "react";
import Link from "next/link";
import { Page, Skeleton } from "@/components/ideeza";
import { PostToastProvider } from "@/components/innovations/toast";
import { TAB, TAB_OFF, TAB_ON } from "@/components/projects/details/tab-strip";
import { FREELANCE_HREF, ORDERS_HREF, PAYMENTS_HREF } from "@/lib/freelance/routes";
import { useFreelance } from "@/lib/freelance/store";
import { cn } from "@/lib/utils";

export type FreelanceTab = "jobs" | "orders" | "payments";

const TABS: readonly { id: FreelanceTab; label: string; href: string }[] = [
  { id: "jobs", label: "Job Posts", href: FREELANCE_HREF },
  { id: "orders", label: "Orders", href: ORDERS_HREF },
  { id: "payments", label: "Payments", href: PAYMENTS_HREF },
];

export function FreelanceNav({ active }: { active: FreelanceTab }) {
  return (
    <nav aria-label="Freelance" className="mb-12 min-w-0 border-b border-solid border-border">
      <ul className="m-0 flex list-none flex-nowrap items-end gap-2 overflow-x-auto overflow-y-hidden p-0">
        {TABS.map((t) => {
          const on = t.id === active;
          return (
            <li key={t.id} className="flex shrink-0">
              <Link href={t.href} aria-current={on ? "page" : undefined} className={cn(TAB, on ? TAB_ON : TAB_OFF)}>
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** The page frame, the tabs, and the page once the record is read. */
export function FreelanceFrame({ active, children }: { active: FreelanceTab; children: React.ReactNode }) {
  const { hydrated } = useFreelance();
  return (
    <PostToastProvider>
      <Page>
        <FreelanceNav active={active} />
        {hydrated ? children : <FreelanceSkeleton />}
      </Page>
    </PostToastProvider>
  );
}

function FreelanceSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="flex flex-col gap-8">
      <Skeleton shape="text" size="lg" className="w-[240px]" />
      <div className="grid grid-cols-1 gap-6 [@container(min-width:720px)]:grid-cols-3">
        <Skeleton className="h-[88px] w-full" />
        <Skeleton className="h-[88px] w-full" />
        <Skeleton className="h-[88px] w-full" />
      </div>
      <Skeleton className="h-[320px] w-full" />
    </div>
  );
}

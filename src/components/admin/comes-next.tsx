"use client";

import Link from "next/link";
import { Settings02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { StateCard, buttonVariants } from "@/components/ideeza";
import { cn } from "@/lib/utils";
import { adminHref } from "./nav";

/** A menu row whose page isn't built yet (owner 2026-12-13: the admin panel goes one page at a time):
 *  the page's name and one quiet DS state card, with the way back to the Dashboard. */
export function ComesNext({ label, group }: { label: string; group?: string }) {
  return (
    <div className="flex min-h-full flex-col gap-8 p-8">
      <h1 className="m-0 text-2xl font-semibold leading-2xl text-text-primary">
        {group ? `${group} · ${label}` : label}
      </h1>
      <div className="flex flex-1 items-center justify-center">
        <StateCard
          tone="empty"
          icon={<Icon icon={Settings02Icon} size={24} />}
          title={`${label} comes next`}
          body="The admin panel is being built one page at a time. The Dashboard is ready to use."
          action={
            <Link href={adminHref("")} className={cn(buttonVariants({ hierarchy: "secondary", size: "md" }))}>
              Open the Dashboard
            </Link>
          }
        />
      </div>
    </div>
  );
}

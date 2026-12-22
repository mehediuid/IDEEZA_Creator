"use client";

// Members Manage › Settings (Figma Super Admin V2 › Members Manage › Settings 1595:74376, "Setting"): the
// title and the Figma's two cards, each the whole card a link with its arrow at the top right:
// "Activity Setting" (Customize settings and activity) and "Tracking Individual Member" (Track Individual
// Member). Drawn with the panel's own card look (bordered surface, the hover fill the panel's rows use).
// The Figma's hidden "Accordion title" leftovers stay out.

import Link from "next/link";
import { ArrowRight01Icon, Settings02Icon, UserSettings01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Page, PageHeader } from "@/components/ideeza";
import { ACTIVITY_HREF, TRACKING_HREF } from "./setting-parts";

const CARDS = [
  { href: ACTIVITY_HREF, icon: Settings02Icon, title: "Activity Setting", line: "Customize settings and activity" },
  { href: TRACKING_HREF, icon: UserSettings01Icon, title: "Tracking Individual Member", line: "Track Individual Member" },
] as const;

export function SettingsHome() {
  return (
    <Page>
      <PageHeader title="Setting" />
      <ul className="m-0 flex list-none flex-col gap-8 p-0">
        {CARDS.map((c) => (
          <li key={c.href}>
            <Link
              href={c.href}
              className="group flex items-start gap-6 rounded-2xl border border-solid border-border-subtle bg-bg-surface px-10 py-10 outline-none transition-colors duration-fast hover:border-border-strong hover:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-border-focus motion-reduce:transition-none"
            >
              <Icon icon={c.icon} size={24} className="mt-1 shrink-0 text-text-secondary" />
              <span className="flex min-w-0 flex-1 flex-col gap-2">
                <span className="text-xl font-semibold leading-xl text-text-primary">{c.title}</span>
                <span className="text-md leading-md text-text-secondary">{c.line}</span>
              </span>
              <Icon
                icon={ArrowRight01Icon}
                size={24}
                className="shrink-0 text-text-secondary transition-transform duration-fast group-hover:translate-x-1 motion-reduce:transition-none"
              />
            </Link>
          </li>
        ))}
      </ul>
    </Page>
  );
}

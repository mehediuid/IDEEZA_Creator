"use client";

// The page for an address that is no page of IDEEZA (src/app/not-found.tsx):
// a typo such as /landing-x, or a page that moved. The gate leaves such an
// address alone (`needsSignIn`), so a visitor sees this instead of Sign up.
// "Go to IDEEZA" opens Home's address: signed out that is the landing page,
// signed in Home. Drawn as the app's other not-found states (DS M48).

import * as React from "react";
import Link from "next/link";
import { HelpCircleIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { StateCard, buttonVariants } from "@/components/ideeza";

export function PageNotFound() {
  const titleRef = React.useRef<HTMLHeadingElement | null>(null);
  // The card is the whole page, so its title is the h1 that focus lands on.
  React.useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div className="flex min-h-dvh items-center justify-center bg-bg-page px-8 py-40">
      <StateCard
        tone="empty"
        titleAs="h1"
        titleRef={titleRef}
        icon={<Icon icon={HelpCircleIcon} size={32} />}
        title="This page doesn't exist"
        body="The address may have a typo, or the page has moved."
        action={
          <Link href="/" className={buttonVariants({ hierarchy: "primary", size: "lg" })}>
            Go to IDEEZA
          </Link>
        }
      />
    </div>
  );
}

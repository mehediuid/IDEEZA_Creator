"use client";

// The parts the job page, Browse Freelancers and the proposal page share, all from the design
// system: a Link drawn as a button, the label / value rows of an offer, the confirm whose way out
// names what you keep (E10's "Keep Offer"), the success dialog's tick, and the not-found card.

import * as React from "react";
import Link from "next/link";
import { CheckmarkCircle02Icon, HelpCircleIcon, InformationCircleIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, IntentBadge, ModalFrame, StateCard, buttonVariants } from "@/components/ideeza";
import { FREELANCE_HREF } from "@/lib/freelance/routes";
import { cn } from "@/lib/utils";

/** 44 px on a touch screen (X11). */
export const TAP = "[@media(pointer:coarse)]:min-h-[var(--touch-min)]";

type LinkHierarchy = "primary" | "secondary" | "tonal";

// The reset colours every a:hover as a link; a Link drawn as a button keeps its own ink.
const HOVER_INK: Record<LinkHierarchy, string> = {
  primary: "hover:text-[color:var(--color-button-primary-text)]",
  secondary: "hover:text-[color:var(--color-button-secondary-text)]",
  tonal: "hover:text-[color:var(--color-button-tonal-text)]",
};

/** A Link drawn as an A01 button. */
export function LinkButton({
  href,
  hierarchy = "secondary",
  size = "md",
  className,
  children,
  id,
  "aria-label": ariaLabel,
}: {
  href: string;
  hierarchy?: LinkHierarchy;
  size?: "md" | "lg";
  className?: string;
  children: React.ReactNode;
  id?: string;
  "aria-label"?: string;
}) {
  return (
    <Link href={href} id={id} aria-label={ariaLabel} className={cn(buttonVariants({ hierarchy, size }), HOVER_INK[hierarchy], TAP, className)}>
      {children}
    </Link>
  );
}

/** Label / value rows with the values lined up in one column (an offer's terms, E02, E08). */
export function TermRows({ rows, className }: { rows: readonly [React.ReactNode, React.ReactNode][]; className?: string }) {
  return (
    <dl className={cn("m-0 grid grid-cols-[max-content_minmax(0,1fr)] items-baseline gap-x-12 gap-y-6", className)}>
      {rows.map(([k, v], i) => (
        <React.Fragment key={i}>
          <dt className="text-md leading-md text-text-secondary">{k}</dt>
          <dd className="m-0 min-w-0 text-md leading-md text-text-primary [overflow-wrap:anywhere]">{v}</dd>
        </React.Fragment>
      ))}
    </dl>
  );
}

/** M11 drawn on ModalFrame, for a decision whose way out keeps something ("Keep Offer") —
 *  ConfirmDialog's way out always reads Cancel. The way out is first and takes the focus. */
export function KeepConfirm({
  open,
  title,
  children,
  keepLabel,
  confirmLabel,
  onKeep,
  onConfirm,
}: {
  open: boolean;
  title: string;
  children: React.ReactNode;
  keepLabel: string;
  confirmLabel: string;
  onKeep: () => void;
  onConfirm: () => void;
}) {
  const keepRef = React.useRef<HTMLButtonElement>(null);
  const bodyId = React.useId();
  return (
    <ModalFrame
      open={open}
      onClose={onKeep}
      title={title}
      describedBy={bodyId}
      size="xs"
      initialFocus={keepRef}
      icon={<IntentBadge tone="primary" icon={InformationCircleIcon} />}
      bodyContinuesHeader
      footer={
        <div className="ml-auto flex flex-wrap items-center justify-end gap-6">
          <Button ref={keepRef} type="button" hierarchy="secondary" size="md" className={TAP} onClick={onKeep}>
            {keepLabel}
          </Button>
          <Button type="button" hierarchy="primary" size="md" className={TAP} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      }
    >
      <div id={bodyId} className="pr-4 text-md leading-md text-text-secondary">
        {children}
      </div>
    </ModalFrame>
  );
}

/** The success dialog's tick, in ModalFrame's 44 px icon row (as Welcome back draws it). */
export function SuccessBadge() {
  return (
    <span aria-hidden className="inline-flex size-[var(--touch-min)] items-center justify-center rounded-full bg-[var(--color-bg-success-subtle)] text-[color:var(--color-icon-success)]">
      <Icon icon={CheckmarkCircle02Icon} size={24} />
    </span>
  );
}

/** A job or proposal that isn't in this account's record: the card is the page, so its title is
 *  the h1 and takes focus on arrival. */
export function NotFoundCard({ title, body, backHref = FREELANCE_HREF, backLabel = "Back to Job Posts" }: { title: string; body: string; backHref?: string; backLabel?: string }) {
  const titleRef = React.useRef<HTMLHeadingElement | null>(null);
  React.useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, [title]);
  return (
    <div className="flex justify-center py-24">
      <StateCard
        tone="empty"
        titleAs="h1"
        titleRef={titleRef}
        icon={<Icon icon={HelpCircleIcon} size={32} />}
        title={title}
        body={body}
        action={
          <LinkButton href={backHref} hierarchy="primary" size="lg">
            {backLabel}
          </LinkButton>
        }
      />
    </div>
  );
}

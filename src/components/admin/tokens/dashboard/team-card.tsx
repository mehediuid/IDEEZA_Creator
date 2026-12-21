"use client";

// Token Analytics › Team and Advisors (Figma 143:44894) and "Team and Advisors Details" (177:11111):
// - the card: "See All" (to Tokens › Team & Advisors) and the newest vestings in the Figma's columns
//   Name · Total Allocated · Released · Next Release ("8-Sep-2025 | 20%": the next part's day and its
//   share of the person's $IDZ); a table from a 480 px card, under it each one is two lines (Investor
//   Analytics' Recent Join Investor). A row opens the details popup (the Figma draws no other way in).
// - the popup: Name, Total Allocated, Released (the table's word; the Figma's popup said "Release"), then
//   every part as "1st Release", "2nd Release"… with where it stands (Done · Not Claimed · the day it is
//   released · Due · Expired, as DS Badges and days), and Edit Vesting · Add, which open Team & Advisors'
//   own Edit Vesting and Add New Vesting (the Figma drew neither here).

import * as React from "react";
import Link from "next/link";
import { Badge, ModalFrame, buttonVariants } from "@/components/ideeza";
import { Facts } from "@/components/freelance/kit";
import { blockStatusOf, ordinal, vestingFiguresOf, type Vesting, type VestBlock } from "@/lib/admin/team-vesting";
import { countWords, dayWords, idzWords } from "@/lib/admin/tokens";
import { cn } from "@/lib/utils";
import { CARD, Head } from "../../dashboard/parts";
import { adminHref } from "../../nav";

export const TEAM_HREF = adminHref("tokens/team-advisors");
export const editVestingHref = (id: string) => `${TEAM_HREF}?edit=${encodeURIComponent(id)}`;
export const ADD_VESTING_HREF = `${TEAM_HREF}?add=1`;
/** The Figma's six rows. */
const TEAM_ROWS = 6;
const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";

const TH = "whitespace-nowrap px-6 pb-4 text-left text-sm font-medium leading-sm text-text-tertiary";
const TD = "border-0 border-t border-solid border-border-subtle px-6 py-5 text-md leading-md text-text-primary";

/** "8-Sep-2025 | 20%", or why there is none. */
function nextWords(v: Vesting, now: number): { day: string; pct: string | null } {
  const fig = vestingFiguresOf(v, now);
  if (fig.next) return { day: dayWords(fig.next.at), pct: `${fig.next.pct}%` };
  return { day: fig.expired.length ? "Nothing waiting" : "All released", pct: null };
}

export function TeamCard({ vestings, now }: { vestings: readonly Vesting[]; now: number }) {
  const id = React.useId();
  const [open, setOpen] = React.useState<Vesting | null>(null);
  const rows = vestings.slice(0, TEAM_ROWS);
  const title = "Team and Advisors";
  return (
    // Its own size container: the table shows from a 480 px card.
    <section aria-labelledby={id} className={cn(CARD, "[container-type:inline-size]")}>
      <div className="flex flex-col gap-1">
        <Head id={id} title={title}>
          <Link href={TEAM_HREF} className={buttonVariants({ hierarchy: "secondary", size: "sm", className: TAP })}>
            See All
          </Link>
        </Head>
        <span className="text-sm leading-sm text-text-tertiary">The newest vestings. Amounts in $IDZ; the next release with its share of the person&apos;s $IDZ.</span>
      </div>
      {rows.length === 0 ? (
        <p className="m-0 text-md leading-md text-text-secondary">No team member or advisor has $IDZ set aside yet. Add a vesting on Team &amp; Advisors.</p>
      ) : (
        <>
          <div className="relative hidden overflow-x-auto [@container(min-width:480px)]:block">
            <table className="w-full border-collapse">
              <caption className="sr-only">{title}: the newest vestings. Choose a name to see every release.</caption>
              <thead>
                <tr>
                  <th scope="col" className={cn(TH, "pl-0")}>
                    Name
                  </th>
                  <th scope="col" className={cn(TH, "text-right")}>
                    Total Allocated
                  </th>
                  <th scope="col" className={cn(TH, "text-right")}>
                    Released
                  </th>
                  <th scope="col" className={cn(TH, "pr-0")}>
                    Next Release
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((v) => {
                  const fig = vestingFiguresOf(v, now);
                  const next = nextWords(v, now);
                  return (
                    <tr key={v.id} className="relative transition-colors duration-fast hover:bg-bg-subtle">
                      <th scope="row" className={cn(TD, "pl-0 text-left font-regular")}>
                        <NameButton v={v} onOpen={() => setOpen(v)} />
                      </th>
                      <td className={cn(TD, "whitespace-nowrap text-right tabular-nums")}>{countWords(fig.total)}</td>
                      <td className={cn(TD, "whitespace-nowrap text-right tabular-nums")}>{countWords(fig.released)}</td>
                      <td className={cn(TD, "whitespace-nowrap pr-0 tabular-nums")}>
                        {next.day}
                        {next.pct && <span className="font-medium"> | {next.pct}</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <ol aria-label={`${title}: the newest vestings`} className="m-0 flex list-none flex-col p-0 [@container(min-width:480px)]:hidden">
            {rows.map((v) => {
              const fig = vestingFiguresOf(v, now);
              const next = nextWords(v, now);
              return (
                <li key={v.id} className="relative flex flex-col gap-2 border-0 border-t border-solid border-border-subtle py-5 first:border-t-0 first:pt-0">
                  <NameButton v={v} onOpen={() => setOpen(v)} />
                  <span className="flex flex-wrap gap-x-4 gap-y-1 text-sm leading-sm tabular-nums text-text-secondary">
                    <span>
                      <span className="font-medium text-text-primary">{idzWords(fig.released)}</span> of {idzWords(fig.total)} released
                    </span>
                    <span>
                      Next: {next.day}
                      {next.pct && <span className="font-medium text-text-primary"> | {next.pct}</span>}
                    </span>
                  </span>
                </li>
              );
            })}
          </ol>
        </>
      )}
      {open && <TeamDetails v={open} now={now} onClose={() => setOpen(null)} />}
    </section>
  );
}

/** The name, as the row's way into its details: stretched over the row. */
function NameButton({ v, onOpen }: { v: Vesting; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-haspopup="dialog"
      aria-label={`${v.member.name}, ${v.member.role}: see every release`}
      className="cursor-pointer whitespace-nowrap rounded-sm border-0 bg-transparent p-0 text-left text-md font-regular leading-md text-text-primary outline-none after:absolute after:inset-0 after:content-[''] focus-visible:ring-2 focus-visible:ring-border-focus"
    >
      {v.member.name}
    </button>
  );
}

/** Where one part stands, in the popup's words. */
function PartState({ b, now }: { b: VestBlock; now: number }) {
  const s = blockStatusOf(b, now);
  if (s === "claimed") return <Badge tone="success">Done</Badge>;
  if (s === "not-claimed") return <Badge tone="brand">Not Claimed</Badge>;
  if (s === "expired") return <Badge tone="neutral">Expired</Badge>;
  if (s === "due")
    return (
      <span className="inline-flex flex-wrap items-center justify-end gap-3">
        <Badge tone="warning">Due</Badge>
        {dayWords(b.releaseAt)}
      </span>
    );
  return <>{dayWords(b.releaseAt)}</>;
}

export function TeamDetails({ v, now, onClose }: { v: Vesting; now: number; onClose: () => void }) {
  const fig = vestingFiguresOf(v, now);
  const parts = [...v.blocks].sort((a, b) => a.releaseAt - b.releaseAt);
  return (
    <ModalFrame
      open
      onClose={onClose}
      title="Team and Advisors Details"
      description={v.member.role}
      size="sm"
      sheet
      footer={
        <div className="flex w-full flex-wrap items-center justify-end gap-6">
          <Link href={editVestingHref(v.id)} className={buttonVariants({ hierarchy: "secondary", size: "md", className: TAP })}>
            Edit Vesting
          </Link>
          <Link href={ADD_VESTING_HREF} className={buttonVariants({ hierarchy: "primary", size: "md", className: TAP })}>
            Add
          </Link>
        </div>
      }
    >
      <Facts
        rows={[
          ["Name", v.member.name],
          ["Total Allocated", idzWords(fig.total)],
          ["Released", idzWords(fig.released)],
          ...parts.map((b, i): [React.ReactNode, React.ReactNode] => [`${ordinal(i + 1)} Release`, <PartState key={b.id} b={b} now={now} />]),
        ]}
      />
    </ModalFrame>
  );
}

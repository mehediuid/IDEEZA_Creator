"use client";

// The contributors table (G05, F31, G18): one table with both the Figma's
// columns — Name (photo), Role, Access (Full · View · Edit · n · —),
// Ownership (an Owner's share, the same as Splits; N/A otherwise), Status —
// and each row's ⋮ menu (G06). Under a 560 px wide list it turns into stacked
// rows (X11): the person and their status on top, the facts under them, the
// menu at the right. Container queries on its own width, so the project
// page's column decides, never the viewport.

import * as React from "react";
import { MoreVerticalIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Menu, type MenuItem } from "@/components/ideeza";
import { ROLE_WORD } from "@/lib/manual/contributors";
import { accessCellOf, holdsShare, ownershipCellOf, statusOf } from "@/lib/manual/contributor-access";
import { vestingLinesOf } from "@/lib/manual/vesting";
import type { Contributor } from "@/lib/manual/p2-types";
import { PersonAvatar, StatusChip } from "./parts";

const HEADS = ["Name", "Role", "Access", "Ownership", "Status"] as const;

/** Under an Owner's share while it vests: when its parts become theirs (vesting.ts). */
function VestingLine({ c, now }: { c: Contributor; now: number }) {
  const lines = holdsShare(c) ? vestingLinesOf(c, now) : [];
  return lines.map((l) => (
    <span key={l} className="block text-sm leading-sm text-text-tertiary">
      {l}
    </span>
  ));
}

function OwnershipCell({ c, now }: { c: Contributor; now: number }) {
  return (
    <>
      {ownershipCellOf(c)}
      <VestingLine c={c} now={now} />
    </>
  );
}

function RowMenu({ c, items }: { c: Contributor; items: MenuItem[] }) {
  return (
    <Menu
      label={`Manage ${c.name}`}
      items={items}
      align="end"
      trigger={(props) => (
        <button
          {...props}
          type="button"
          aria-label={`More for ${c.name}`}
          className="inline-flex size-[32px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary outline-none hover:bg-bg-subtle hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
        >
          <Icon icon={MoreVerticalIcon} size={20} />
        </button>
      )}
    />
  );
}

export function ContributorsTable({
  id,
  caption,
  rows,
  now,
  menuOf,
}: {
  /** The list the sub-tabs control. */
  id: string;
  caption: string;
  rows: readonly Contributor[];
  now: number;
  menuOf: (c: Contributor) => MenuItem[];
}) {
  return (
    <div id={id} className="[container-type:inline-size]">
      <div className="hidden overflow-x-auto rounded-xl border border-solid border-border [@container(min-width:560px)]:block">
        <table className="w-full border-collapse text-left text-md leading-md">
          <caption className="sr-only">{caption}</caption>
          <thead className="bg-bg-subtle">
            <tr>
              {HEADS.map((h) => (
                <th key={h} scope="col" className="px-8 py-6 text-sm font-semibold leading-sm text-text-secondary">
                  {h}
                </th>
              ))}
              <th scope="col" className="w-[48px] px-4">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id} className="border-t border-solid border-border-subtle align-middle">
                <th scope="row" className="px-8 py-5 font-regular">
                  <span className="flex min-w-0 items-center gap-4">
                    <PersonAvatar c={c} />
                    <span className="truncate text-text-primary">{c.name}</span>
                  </span>
                </th>
                <td className="px-8 py-5 text-text-secondary">{ROLE_WORD[c.role]}</td>
                <td className="px-8 py-5 text-text-secondary">{accessCellOf(c, now)}</td>
                <td className="px-8 py-5 tabular-nums text-text-secondary">
                  {ownershipCellOf(c)}
                  <VestingLine c={c} now={now} />
                </td>
                <td className="px-8 py-5">
                  <StatusChip status={statusOf(c, now)} />
                </td>
                <td className="px-4 py-5 text-right">
                  <RowMenu c={c} items={menuOf(c)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul aria-label={caption} className="m-0 flex list-none flex-col gap-6 p-0 [@container(min-width:560px)]:hidden">
        {rows.map((c) => (
          <li key={c.id} className="flex flex-col gap-4 rounded-xl border border-solid border-border bg-bg-surface px-8 py-6">
            <div className="flex items-center gap-4">
              <PersonAvatar c={c} size="sm" />
              <span className="min-w-0 flex-1 truncate text-md font-medium leading-md text-text-primary">{c.name}</span>
              <StatusChip status={statusOf(c, now)} />
              <RowMenu c={c} items={menuOf(c)} />
            </div>
            <dl className="m-0 flex flex-col gap-3">
              {(
                [
                  ["Role", ROLE_WORD[c.role]],
                  ["Access", accessCellOf(c, now)],
                  ["Ownership", <OwnershipCell key="o" c={c} now={now} />],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-6">
                  <dt className="text-sm leading-sm text-text-secondary">{k}</dt>
                  <dd className="m-0 text-right text-md leading-md text-text-primary">{v}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </div>
  );
}

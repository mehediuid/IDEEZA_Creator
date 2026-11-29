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
import { accessCellOf, ownershipCellOf, statusOf } from "@/lib/manual/contributor-access";
import type { Contributor } from "@/lib/manual/p2-types";
import { PersonAvatar, StatusChip } from "./parts";

const HEADS = ["Name", "Role", "Access", "Ownership", "Status"] as const;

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
                <th key={h} scope="col" className="px-[16px] py-[12px] text-sm font-semibold leading-sm text-text-secondary">
                  {h}
                </th>
              ))}
              <th scope="col" className="w-[48px] px-[8px]">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id} className="border-t border-solid border-border-subtle align-middle">
                <th scope="row" className="px-[16px] py-[10px] font-normal">
                  <span className="flex min-w-0 items-center gap-[8px]">
                    <PersonAvatar c={c} />
                    <span className="truncate text-text-primary">{c.name}</span>
                  </span>
                </th>
                <td className="px-[16px] py-[10px] text-text-secondary">{ROLE_WORD[c.role]}</td>
                <td className="px-[16px] py-[10px] text-text-secondary">{accessCellOf(c, now)}</td>
                <td className="px-[16px] py-[10px] tabular-nums text-text-secondary">{ownershipCellOf(c)}</td>
                <td className="px-[16px] py-[10px]">
                  <StatusChip status={statusOf(c, now)} />
                </td>
                <td className="px-[8px] py-[10px] text-right">
                  <RowMenu c={c} items={menuOf(c)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul aria-label={caption} className="m-0 flex list-none flex-col gap-[12px] p-0 [@container(min-width:560px)]:hidden">
        {rows.map((c) => (
          <li key={c.id} className="flex flex-col gap-[8px] rounded-xl border border-solid border-border bg-bg-surface px-[16px] py-[12px]">
            <div className="flex items-center gap-[8px]">
              <PersonAvatar c={c} size="sm" />
              <span className="min-w-0 flex-1 truncate text-md font-medium leading-md text-text-primary">{c.name}</span>
              <StatusChip status={statusOf(c, now)} />
              <RowMenu c={c} items={menuOf(c)} />
            </div>
            <dl className="m-0 flex flex-col gap-[6px]">
              {(
                [
                  ["Role", ROLE_WORD[c.role]],
                  ["Access", accessCellOf(c, now)],
                  ["Ownership", ownershipCellOf(c)],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-[12px]">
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

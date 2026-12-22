"use client";

// A table inside an Analytics card (the Figma's Underperforming Employee, Upcoming Increment and Recent
// Joining), drawn as User Analytics' Top Active User table is: the head in the tertiary ink on hairlines, a
// row per person. The card is its own size container: the table shows from `wide` px of card; narrower,
// each row stacks as its first cell over label · value lines (a phone, a narrow laptop column).

import * as React from "react";
import { cn } from "@/lib/utils";

export type CardColumn<R> = { key: string; label: string; cell: (r: R) => React.ReactNode; numeric?: boolean };

const TH = "px-6 pb-4 text-left text-sm font-medium leading-sm text-text-tertiary whitespace-nowrap";
const TD = "border-0 border-t border-solid border-border-subtle px-6 py-5 text-md leading-md text-text-primary";

export function CardTable<R>({
  caption,
  columns,
  rows,
  rowKey,
  wide = 560,
}: {
  caption: string;
  columns: readonly CardColumn<R>[];
  rows: readonly R[];
  rowKey: (r: R) => string;
  /** The card width the table needs (480, 560 or 800). */
  wide?: 480 | 560 | 800;
}) {
  const [first, ...rest] = columns;
  return (
    <div className="min-w-0 [container-type:inline-size]">
      <div className={cn("relative hidden overflow-x-auto", wide === 800 ? "[@container(min-width:800px)]:block" : wide === 480 ? "[@container(min-width:480px)]:block" : "[@container(min-width:560px)]:block")}>
        <table className="w-full border-collapse">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              {columns.map((c, i) => (
                <th key={c.key} scope="col" className={cn(TH, i === 0 && "pl-0", i === columns.length - 1 && "pr-0", c.numeric && "text-right")}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={rowKey(r)}>
                <th scope="row" className={cn(TD, "pl-0 text-left font-regular")}>
                  {first.cell(r)}
                </th>
                {rest.map((c, i) => (
                  <td key={c.key} className={cn(TD, c.numeric && "text-right tabular-nums", i === rest.length - 1 && "pr-0")}>
                    {c.cell(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul aria-label={caption} className={cn("m-0 flex list-none flex-col p-0", wide === 800 ? "[@container(min-width:800px)]:hidden" : wide === 480 ? "[@container(min-width:480px)]:hidden" : "[@container(min-width:560px)]:hidden")}>
        {rows.map((r) => (
          <li key={rowKey(r)} className="flex flex-col gap-3 border-0 border-t border-solid border-border-subtle py-5 first:border-t-0 first:pt-0">
            {first.cell(r)}
            <dl className="m-0 flex flex-col gap-2">
              {rest.map((c) => (
                <div key={c.key} className="flex items-center justify-between gap-6 text-sm leading-sm">
                  <dt className="shrink-0 text-text-tertiary">{c.label}</dt>
                  <dd className="m-0 flex min-w-0 justify-end text-right text-text-primary tabular-nums">{c.cell(r)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </div>
  );
}

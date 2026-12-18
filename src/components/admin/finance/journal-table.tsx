"use client";

// Journal entries as the Figma draws them (Finance › Journal, 15980:183630, and Finance Analytics ›
// Recent Journal Entry, 16321:12949): a table of Date · Transaction Type · Number · Name · Description ·
// Account · Debit · Credit, each entry's lines one under the other and a Total row under them. The
// panel's DataTable holds one row per thing, so an entry of several lines is drawn here in its look (the
// same frame, head and hairlines). Under a 720 px card each entry is a box of its lines.
//
// The Journal adds what its Figma has: the status under the type (Posted green, Draft grey, Pending
// approval amber, Reversed red), the number as the way into the entry's details, the ⋮ menu, and the
// Display By groups, each under a head row.

import * as React from "react";
import Link from "next/link";
import { Badge, type BadgeTone } from "@/components/ideeza";
import { STATUS_WORD, TYPE_WORD, centsWords, dayWords, entryTotalOf, type Entry, type EntryStatus } from "@/lib/admin/journal";
import { cn } from "@/lib/utils";

const HEADS = ["Date", "Transaction Type", "Number", "Name", "Description", "Account", "Debit", "Credit"] as const;
const TONE: Record<EntryStatus, BadgeTone> = { posted: "success", draft: "neutral", pending: "warning", reversed: "error" };

export type JournalRow = Pick<Entry, "id" | "day" | "type" | "number" | "name" | "lines" | "status">;

export function StatusBadge({ status }: { status: EntryStatus }) {
  return <Badge tone={TONE[status]}>{STATUS_WORD[status]}</Badge>;
}

/** A quiet dash for an empty cell. */
const Dash = () => (
  <>
    <span aria-hidden className="text-text-tertiary">
      –
    </span>
    <span className="sr-only">None</span>
  </>
);

/** A money cell: the amount, or a quiet dash for none. */
function Amount({ cents, total, wrong }: { cents: number; total?: boolean; wrong?: boolean }) {
  if (cents === 0) return <Dash />;
  return <span className={cn("tabular-nums", total && "font-semibold", wrong && "text-text-error")}>{centsWords(cents)}</span>;
}

/** The number, the way into the entry's details; a draft's says it isn't numbered yet. */
function NumberCell({ e, hrefOf }: { e: JournalRow; hrefOf?: (e: JournalRow) => string }) {
  const inner = <span className={cn("whitespace-nowrap tabular-nums", !e.number && "text-text-tertiary")}>{e.number ?? "Not numbered"}</span>;
  if (!hrefOf) return inner;
  return (
    <Link
      href={hrefOf(e)}
      scroll={false}
      aria-label={`${e.number ?? `${TYPE_WORD[e.type]}, ${STATUS_WORD[e.status].toLowerCase()}`}, ${e.name || "no name"}, ${dayWords(e.day)}: open the details`}
      className="rounded-sm text-text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-border-focus"
    >
      {inner}
    </Link>
  );
}

const CELL = "px-8 py-4 align-top";
const countWords = (n: number) => ` · ${n.toLocaleString("en-US")} ${n === 1 ? "entry" : "entries"}`;

export function JournalTable({
  caption,
  entries,
  groups,
  hrefOf,
  menuOf,
  status = false,
}: {
  caption: string;
  entries?: readonly JournalRow[];
  /** Display By: the entries under a head per group (instead of `entries`). */
  groups?: readonly { key: string; label: string; entries: readonly JournalRow[]; count?: number }[];
  /** The entry's details (the Number is its link). */
  hrefOf?: (e: JournalRow) => string;
  /** The ⋮ menu at the end of the entry's first line. */
  menuOf?: (e: JournalRow) => React.ReactNode;
  /** Show the status under the type (the Journal; Analytics lists posted ones). */
  status?: boolean;
}) {
  const sets: readonly { key: string; label: string; entries: readonly JournalRow[]; count?: number }[] = groups ?? [{ key: "all", label: "", entries: entries ?? [] }];
  const grouped = sets.some((g) => g.label);
  const columns = HEADS.length + (menuOf ? 1 : 0);
  return (
    <div className="[container-type:inline-size]">
      <div className="hidden overflow-x-auto rounded-xl border border-solid border-border [@container(min-width:720px)]:block">
        <table className="w-full border-collapse text-left text-md leading-md">
          <caption className="sr-only">{caption}</caption>
          <thead className="bg-bg-subtle">
            <tr>
              {HEADS.map((h) => (
                <th
                  key={h}
                  scope="col"
                  className={cn("whitespace-nowrap px-8 py-6 text-sm font-semibold leading-sm text-text-secondary", (h === "Debit" || h === "Credit") && "text-right")}
                >
                  {h}
                </th>
              ))}
              {menuOf && (
                <th scope="col" className="w-[1%] px-4 py-6">
                  <span className="sr-only">Actions</span>
                </th>
              )}
            </tr>
          </thead>
          {sets.map((set) => (
            <React.Fragment key={set.key}>
              {grouped && (
                <tbody className="border-0 border-t border-solid border-border">
                  <tr>
                    <th scope="colgroup" colSpan={columns} className="px-8 pb-2 pt-8 text-sm font-semibold leading-sm text-text-primary">
                      {set.label}
                      <span className="font-regular text-text-tertiary">{countWords(set.count ?? set.entries.length)}</span>
                    </th>
                  </tr>
                </tbody>
              )}
              {set.entries.map((e) => {
                const total = entryTotalOf(e);
                const lines = e.lines.length ? e.lines : [{ account: "", description: "", counterparty: "", debit: 0, credit: 0 }];
                const wrong = total.debit !== total.credit;
                return (
                  <tbody key={e.id} className="border-0 border-t border-solid border-border-subtle">
                    {lines.map((l, i) => (
                      <tr key={i}>
                        {i === 0 ? (
                          <>
                            <th scope="row" className={cn(CELL, "whitespace-nowrap pt-6 font-regular text-text-primary")}>
                              {dayWords(e.day)}
                            </th>
                            <td className={cn(CELL, "pt-6 text-text-primary")}>
                              <span className="flex flex-col items-start gap-2">
                                <span className="whitespace-nowrap">{TYPE_WORD[e.type]}</span>
                                {status && <StatusBadge status={e.status} />}
                              </span>
                            </td>
                            <td className={cn(CELL, "pt-6")}>
                              <NumberCell e={e} hrefOf={hrefOf} />
                            </td>
                            <td className={cn(CELL, "pt-6 text-text-primary")}>{e.name || <Dash />}</td>
                          </>
                        ) : (
                          <td colSpan={4} className={CELL}>
                            <span className="sr-only">{`${e.number ?? TYPE_WORD[e.type]}, line ${i + 1}`}</span>
                          </td>
                        )}
                        <td className={cn(CELL, i === 0 && "pt-6", "max-w-[260px] text-text-secondary")}>{l.description || <Dash />}</td>
                        <td className={cn(CELL, i === 0 && "pt-6", "text-text-primary")}>{l.account || <Dash />}</td>
                        <td className={cn(CELL, i === 0 && "pt-6", "whitespace-nowrap text-right")}>
                          <Amount cents={l.debit} />
                        </td>
                        <td className={cn(CELL, i === 0 && "pt-6", "whitespace-nowrap text-right")}>
                          <Amount cents={l.credit} />
                        </td>
                        {menuOf && <td className={cn("px-4 align-top", i === 0 ? "pt-4" : "py-4")}>{i === 0 ? menuOf(e) : null}</td>}
                      </tr>
                    ))}
                    <tr className="border-0 border-t border-solid border-border-subtle bg-bg-subtle">
                      <th scope="row" colSpan={6} className="px-8 py-4 font-semibold text-text-primary">
                        Total<span className="sr-only">{` for ${e.number ?? TYPE_WORD[e.type]}`}</span>
                      </th>
                      <td className="whitespace-nowrap px-8 py-4 text-right">
                        <Amount cents={total.debit} total wrong={wrong} />
                      </td>
                      <td className="whitespace-nowrap px-8 py-4 text-right">
                        <Amount cents={total.credit} total wrong={wrong} />
                      </td>
                      {menuOf && <td />}
                    </tr>
                  </tbody>
                );
              })}
            </React.Fragment>
          ))}
        </table>
      </div>
      <div className="flex flex-col gap-8 [@container(min-width:720px)]:hidden">
        {sets.map((set) => (
          <section key={set.key} aria-label={set.label || caption} className="flex flex-col gap-4">
            {grouped && (
              <h3 className="m-0 text-sm font-semibold leading-sm text-text-primary">
                {set.label}
                <span className="font-regular text-text-tertiary">{countWords(set.count ?? set.entries.length)}</span>
              </h3>
            )}
            <ul role="list" aria-label={set.label || caption} className="m-0 flex flex-col gap-6 p-0">
              {set.entries.map((e) => {
                const total = entryTotalOf(e);
                return (
                  <li key={e.id} className="flex flex-col gap-4 rounded-xl border border-solid border-border bg-bg-surface px-8 py-6">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex min-w-0 flex-col gap-1">
                        <span className="text-md font-medium leading-md text-text-primary">{e.name || TYPE_WORD[e.type]}</span>
                        <span className="text-sm leading-sm text-text-tertiary">
                          {dayWords(e.day)} · {TYPE_WORD[e.type]} · <NumberCell e={e} hrefOf={hrefOf} />
                        </span>
                        {status && (
                          <span className="pt-1">
                            <StatusBadge status={e.status} />
                          </span>
                        )}
                      </div>
                      {menuOf?.(e)}
                    </div>
                    {e.lines.length > 0 && (
                      <ul role="list" className="m-0 flex flex-col gap-3 p-0">
                        {e.lines.map((l, i) => (
                          <li key={i} className="flex items-start justify-between gap-6">
                            <span className="flex min-w-0 flex-col">
                              <span className="text-md leading-md text-text-primary">{l.account || "No account yet"}</span>
                              {l.description && <span className="text-sm leading-sm text-text-tertiary">{l.description}</span>}
                            </span>
                            <span className="shrink-0 text-right text-md leading-md text-text-primary">
                              <span className="text-sm leading-sm text-text-secondary">{l.debit ? "Debit " : "Credit "}</span>
                              <span className="tabular-nums">{centsWords(l.debit || l.credit)}</span>
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="flex items-center justify-between gap-6 border-0 border-t border-solid border-border-subtle pt-4 text-md leading-md">
                      <span className="font-semibold text-text-primary">Total</span>
                      <span className="text-right tabular-nums text-text-primary">
                        {total.debit === total.credit ? (
                          <>
                            <span className="font-semibold">{centsWords(total.debit)}</span>
                            <span className="text-sm leading-sm text-text-secondary"> debit and credit</span>
                          </>
                        ) : (
                          <span className="font-semibold text-text-error">{`${centsWords(total.debit)} debit · ${centsWords(total.credit)} credit`}</span>
                        )}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

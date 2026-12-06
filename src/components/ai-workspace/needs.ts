// What waits on the maker (owner 2026-12-05): one list — open questions first, they hold up ordering the board,
// then issues still to review — and, inside a product, only that product's ("everything I do in a product is about
// that product"). The header says how many as plain info ("3 need you" on All products, the product's own count
// inside one); the card above the composer shows the product's items one at a time, "1 of 2" with ‹ ›; the other
// products' needs show as marks on their tabs. All products has no card: open a product to act on it.

import type { IssueRow } from "@/lib/ai-run/status";
import type { RunQuestion } from "@/lib/ai-run/store";

export type Need = { key: string; productId: string } & ({ kind: "question"; q: RunQuestion } | { kind: "issue"; row: IssueRow });

export function needsOf(open: RunQuestion[], issues: IssueRow[]): Need[] {
  return [
    ...open.map((q): Need => ({ key: `q:${q.id}`, productId: q.productId, kind: "question", q })),
    ...issues.map((row): Need => ({ key: `i:${row.key}`, productId: row.productId, kind: "issue", row })),
  ];
}

export const issueNeedKey = (issueKey: string) => `i:${issueKey}`;

/** What the product in view needs from you; nothing on All products (open a product to act on it). */
export function needsInView(needs: Need[], productId: string): Need[] {
  return productId === "all" ? [] : needs.filter((n) => n.productId === productId);
}

/** The card's item: the one the maker went to while it is still open, else the product's first. */
export function currentNeedOf(mine: Need[], focus: string | null): Need | undefined {
  return (focus ? mine.find((n) => n.key === focus) : undefined) ?? mine[0];
}

/** Short copy for what waits, everywhere in the workspace (owner 2026-12-05: "Needs you · 1 question" / "Needs
 *  review · 1 issue" was not good copy, small information is enough): "1 question", "2 issues", with the mark
 *  (hand / warning) beside it. */
export const questionsWords = (n: number) => (n === 1 ? "1 question" : `${n} questions`);
export const issuesWords = (n: number) => (n === 1 ? "1 issue" : `${n} issues`);

/** The header's count and the Chat tab's badge: the dev flow's "1 needs you". */
export function needsWordsOf(n: number): string {
  return n === 1 ? "1 needs you" : `${n} need you`;
}

"use client";

// Tokens › Airdrop: one person's airdrops (Figma "Token-Airdrop | Indeviduals Details" 196:79851), titled
// with their name: the Figma's table Title · Airdrops · Given By · Giver · Status · Date | Time, 7 a page as
// the Figma, newest first. Given By is Manual (sent by hand or for a campaign) or User Active (a request the
// person made when a friend joined); Giver is who gave it: IDEEZA for a request, the admin's role for one
// sent by hand. A request still waiting has the list's Approve in its Status cell, so an older request
// than the newest can be approved too (the Figma's popup has no action).

import * as React from "react";
import { ModalFrame } from "@/components/ideeza";
import { DataTable, Pager, type Column } from "@/components/freelance/kit";
import { GIVEN_WORD, airdropStatusOf, type Airdrop, type RecipientRow } from "@/lib/admin/airdrop";
import { dateTimeWords } from "@/lib/admin/tokens";
import { usePagedBy } from "../../presell/presell-parts";
import { AirdropStatusBadge, ApproveButton, PointsText, pointsWords } from "./airdrop-parts";

/** The Figma's 7 rows a page. */
const PER_PAGE = 7;

export function PersonDialog({
  r,
  now,
  covered,
  onApprove,
  onClose,
}: {
  r: RecipientRow;
  now: number;
  covered: boolean;
  onApprove: (a: Airdrop) => void;
  onClose: () => void;
}) {
  const { page, setPage, pageCount, pageRows } = usePagedBy(r.airdrops, PER_PAGE, r.key);
  const columns: readonly Column<Airdrop>[] = [
    { key: "title", label: "Title", cell: (a) => <span className="block min-w-[160px]">{a.title}</span> },
    { key: "airdrops", label: "Airdrops", cell: (a) => <PointsText points={a.points} /> },
    { key: "given", label: "Given By", cell: (a) => <span className="whitespace-nowrap">{GIVEN_WORD[a.givenBy]}</span> },
    { key: "giver", label: "Giver", cell: (a) => <span className="whitespace-nowrap">{a.giver}</span> },
    {
      key: "status",
      label: "Status",
      cell: (a) => {
        const s = airdropStatusOf(a, now);
        return s === "pending" ? (
          <ApproveButton label={`Approve ${pointsWords(a.points)} for ${r.name}, ${a.title}`} onApprove={() => onApprove(a)} />
        ) : (
          <AirdropStatusBadge status={s} />
        );
      },
    },
    { key: "at", label: "Date | Time", cell: (a) => <span className="whitespace-nowrap tabular-nums">{dateTimeWords(a.at)}</span> },
  ];
  const line = `${r.airdrops.length} ${r.airdrops.length === 1 ? "airdrop" : "airdrops"} · ${pointsWords(r.points)} given · ${r.email || "Outside IDEEZA"}`;
  return (
    <ModalFrame open onClose={onClose} title={r.name} description={line} size="lg" sheet covered={covered}>
      <div className="flex flex-col gap-8">
        <DataTable<Airdrop> caption={`${r.name}'s airdrops`} columns={columns} rows={pageRows} rowKey={(a) => a.id} />
        <Pager page={page} pageCount={pageCount} onChange={setPage} />
      </div>
    </ModalFrame>
  );
}

"use client";

// Marketplace Fee Details: one marketplace sale IDEEZA took its 2.5% fee on, a DS ModalFrame over the
// page (a bottom sheet under 768 px), opened from the Report by a row or its ⋮ View Details (?tx=<id>,
// Back closes it). The Figma has no page or dialog for the marketplace (the Report lists its fee so the
// total is everything IDEEZA earned), so this one is drawn with the other Income Sources details' shared
// look (income-parts.tsx: FactColumns, DetailsFoot):
// - Three columns of facts (one column in a narrow dialog): the buyer, Status, the NFT bought and
//   whether the row is archived · the project, the seller, the sale and IDEEZA's fee · the date, how it
//   was paid, the Transaction ID and the note ("None" when there is none).
// - The foot: the Report's menu items other than View Details (Add Note, Download Invoice, Archive), as
//   quiet buttons, each greyed with its reason when it can't be used.

import { ModalFrame } from "@/components/ideeza";
import { MARKET_FEE_BPS, personOf } from "@/lib/admin/income";
import { dateWords, menuOf, timeWords } from "@/lib/admin/income-actions";
import { AmountText, DetailsFoot, FactColumns, MethodText, NoteWords, PersonLead, PersonWords, TxStatusBadge, type DetailsProps } from "./income-parts";

/** "2.5%". */
export const MARKET_FEE_WORDS = `${MARKET_FEE_BPS / 100}%`;

export function MarketDetails({ x, page, onClose, onAction, covered }: DetailsProps<"marketplace">) {
  const buyer = personOf(x.person);
  const seller = personOf(x.seller);

  return (
    <ModalFrame
      open
      onClose={onClose}
      covered={covered}
      title="Marketplace Fee Details"
      description={`IDEEZA's ${MARKET_FEE_WORDS} fee on a sale on the Marketplace. The rest of the sale went to the seller.`}
      size="lg"
      sheet
      footer={<DetailsFoot items={menuOf(x, page)} onPress={(m) => onAction(m.action)} />}
    >
      <FactColumns
        label="The sale"
        lead={<PersonLead person={buyer} />}
        columns={[
          [
            ["Status", <TxStatusBadge key="s" x={x} />],
            ["NFT", x.nft],
            ["Activity", x.archived ? "Archived" : "Active"],
          ],
          [
            [
              "Project",
              <span key="p" className="break-words">
                {x.project}
              </span>,
            ],
            ["Seller", <PersonWords key="se" name={seller.name} email={seller.email} />],
            ["Sale Amount", <AmountText key="a" x={x} cents={x.amount} />],
            [`IDEEZA Fee (${MARKET_FEE_WORDS})`, <AmountText key="f" x={x} cents={x.fee} />],
          ],
          [
            [
              "Date",
              <span key="d" className="tabular-nums">
                {`${dateWords(x.day)}, ${timeWords(x.at)}`}
              </span>,
            ],
            ["Payment Method", <MethodText key="m" m={x.method} />],
            [
              "Transaction ID",
              <span key="i" className="tabular-nums">
                {x.id}
              </span>,
            ],
            ["Note", <NoteWords key="n" note={x.note} />],
          ],
        ]}
      />
    </ModalFrame>
  );
}

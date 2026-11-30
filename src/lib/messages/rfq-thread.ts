// Send to Manufacture's way into Messages (plan I01–I05): one conversation with each manufacturer
// about a draft, its subject `{ kind: "rfq" }`. Every "Message" / "Message Manufacturer" button
// opens it with `manufacturerMessageHref`; Messages then finds the conversation, or starts it with
// the first message.
//
// The manufacturing cards in that conversation are drawn live from the manufacturing record, never
// copied into the message store; what the store keeps is the conversation itself
// (`syncRfqThreads`, lib/manufacturing/chat.ts, re-exported here). Pure, relative imports.

import { manufacturerPersonId } from "../manufacturing/manufacturers";

export { rfqCardsOf, rfqSubjectOf, rfqTitleOf, syncRfqThreads, type RfqCard } from "../manufacturing/chat";

/** The conversation with a manufacturer about a draft (I01): found, or started by the first message. */
export const manufacturerMessageHref = (manufacturerId: string, draftId: string): string =>
  `/messages/new?to=${encodeURIComponent(manufacturerPersonId(manufacturerId))}&rfq=${encodeURIComponent(draftId)}`;

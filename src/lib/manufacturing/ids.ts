// Ids for the manufacturing record. The ones people read follow the Figma's one form (F38):
// "RFQ-1042", "QT-1042-1", "ORD-102394", "CASE-567648", each the next number after the highest
// in the record. Internal ids are random. Pure, no imports beyond types.

import type { ManufacturingData } from "./types";

const BASE36 = "0123456789abcdefghijklmnopqrstuvwxyz";

/** "<prefix>_" + 8 random base-36 characters. */
export function newId(prefix: string): string {
  let id = `${prefix}_`;
  for (const b of crypto.getRandomValues(new Uint8Array(8))) id += BASE36[b % 36];
  return id;
}

const numberIn = (id: string, re: RegExp): number => {
  const m = re.exec(id);
  return m ? Number(m[1]) : 0;
};

/** The next request number: 1042 upward. */
export function nextRequestId(data: Pick<ManufacturingData, "requests">): string {
  const top = Math.max(1041, ...data.requests.map((r) => numberIn(r.id, /^RFQ-(\d+)$/)));
  return `RFQ-${top + 1}`;
}

/** "QT-1042-2": the request's number and the manufacturer's place in it (1-based). */
export const quoteIdOf = (requestId: string, index: number): string => `QT-${requestId.replace(/^RFQ-/, "")}-${index + 1}`;

/** The next order number: 102394 upward. */
export function nextOrderId(data: Pick<ManufacturingData, "orders">): string {
  const top = Math.max(102393, ...data.orders.map((o) => numberIn(o.id, /^ORD-(\d+)$/)));
  return `ORD-${top + 1}`;
}

/** The next dispute case number. */
export function nextCaseId(data: Pick<ManufacturingData, "orders">): string {
  const top = Math.max(567647, ...data.orders.map((o) => (o.dispute ? numberIn(o.dispute.caseId, /^CASE-(\d+)$/) : 0)));
  return `CASE-${top + 1}`;
}

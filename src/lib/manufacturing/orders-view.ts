// What an order's screens read (plan G04–G15, H01–H06): the scope as accepted, each item's spec
// line, what each item cost inside the accepted quote, the PCB and 3D Details as accepted (F33:
// each value under its own label; a field the record doesn't hold isn't shown), the line that
// says where a cancel, refund or dispute stands, and the Dispute Center's people and files.
// Pure, relative imports only.

import { AUTO_RELEASE_DAYS, PRODUCTION_STEPS, STENCIL_SIZES, buildTimeLabel, finishWord, productDescText, serviceOf, techWord } from "./catalog";
import { arrivesByOf, shipDateOf, shortDate } from "./checkout";
import { DAY_MS, addDays, dateText, pcs, usd } from "./money";
import { requestEstimateCents, weightKgOf } from "./price";
import type { DisputeMessage, DraftPart, FileRef, Order, OrderStatus, PartKind, ServiceId } from "./types";
import { disputeRowWordsOf, disputeStateWordsOf } from "./dispute";
import { manufacturerOf } from "./manufacturers";

/** "70 × 50 mm", "75 × 55 × 30 mm" (whole millimetres stay whole). */
const mm = (...n: number[]): string => `${n.map((x) => String(Math.round(x * 100) / 100)).join(" × ")} mm`;

/** An item's one line (G06, G07): a board's layers · size · finish, a 3D part's technology ·
 *  material · finish · size. */
export function partSpecLine(p: DraftPart): string {
  if (p.kind === "pcb" && p.pcb) return [`${p.pcb.layers}-layer`, mm(p.pcb.widthMm, p.pcb.heightMm), finishWord(p.pcb.surfaceFinish)].join(" · ");
  if (p.kind === "3d" && p.print) {
    const bits = [techWord(p.print.technology), p.print.material, p.print.surfaceFinish ? "Surface finish" : "No surface finish"];
    if (p.sizeMm) bits.push(mm(p.sizeMm.l, p.sizeMm.w, p.sizeMm.h));
    return bits.join(" · ");
  }
  return "";
}

/** The parts the order makes: the groups it included, boards first. */
export function orderPartsOf(o: Pick<Order, "parts" | "include">): DraftPart[] {
  return (["pcb", "3d"] as const).flatMap((k) => (o.include[k] ? o.parts.filter((p) => p.kind === k) : []));
}

/** Production scope (G06): the services the accepted quote covers, in the request's order.
 *  Assembly names its process and sides: "Assembly (SMT, single-side)". */
export function scopeOf(o: Pick<Order, "services" | "assemblyProcess" | "sides">): string[] {
  const order: ServiceId[] = ["fabrication", "assembly", "sourcing", "printing", "stencil", "testing"];
  return order
    .filter((id) => o.services[id])
    .map((id) => {
      const word = serviceOf(id).short;
      if (id !== "assembly") return word;
      const how = [o.assemblyProcess, o.sides?.toLowerCase()].filter(Boolean).join(", ");
      return how ? `${word} (${how})` : word;
    });
}

export type PartPrice = { unitCents: number; totalCents: number };

/**
 * What each item cost inside the accepted quote (G07, F3): the quote's base for the order's volume
 * is IDEEZA's estimate of each item (its ticked services) times the manufacturer's factor, so the
 * base splits back by each item's share. Per Unit = the item's part ÷ the volume; the groups' Grand
 * Totals add up to the base, the Order Summary's first line. Rounding goes to the last item.
 */
export function partPricesOf(o: Pick<Order, "parts" | "include" | "services" | "volume">, baseCents: number): Map<string, PartPrice> {
  const parts = orderPartsOf(o);
  const est = parts.map((p) => requestEstimateCents([p], o.include, o.services, o.volume));
  const sum = est.reduce((s, c) => s + c, 0);
  const out = new Map<string, PartPrice>();
  let left = baseCents;
  parts.forEach((p, i) => {
    const last = i === parts.length - 1;
    const total = last ? left : sum > 0 ? Math.round((baseCents * est[i]) / sum) : Math.round(baseCents / parts.length);
    left -= total;
    out.set(p.id, { totalCents: total, unitCents: Math.round(total / Math.max(1, o.volume)) });
  });
  return out;
}

/** A group's Grand Total on the order (G07). */
export function groupCentsOf(prices: ReadonlyMap<string, PartPrice>, parts: readonly DraftPart[], kind: PartKind): number {
  return parts.filter((p) => p.kind === kind).reduce((s, p) => s + (prices.get(p.id)?.totalCents ?? 0), 0);
}

/** "PCB Items (3 items)", "3D Module (1 item)" (F41: the stray ")" and "item" fixed). */
export const groupTitle = (kind: PartKind, n: number): string => `${kind === "pcb" ? "PCB Items" : "3D Module"} (${n} ${n === 1 ? "item" : "items"})`;

/** The i-th file of a kind for the i-th part of that kind, when the counts line up (each board
 *  sends one board file, each 3D part with a model one model). */
export function fileOfPart(parts: readonly DraftPart[], files: readonly FileRef[], part: DraftPart): FileRef | null {
  const kind = part.kind === "pcb" ? "board" : "model";
  const own = parts.filter((p) => p.kind === part.kind && (part.kind === "pcb" || !!p.modelUrl));
  const list = files.filter((f) => f.kind === kind);
  const i = own.findIndex((p) => p.id === part.id);
  return i >= 0 && own.length === list.length ? list[i] : null;
}

export type FactRow = readonly [string, string];
export type FactSection = { title: string | null; rows: FactRow[] };

const yesNo = (b: boolean): string => (b ? "Yes" : "No");
const kg = (n: number): string => `${n.toFixed(2)} kg`;

/** PCB Details as accepted (G07, F33): the board, then Assembly and Stencil when they're on. */
export function pcbDetailsOf(o: Pick<Order, "volume" | "buildTime" | "leadDays">, part: DraftPart, file: FileRef | null): FactSection[] {
  const s = part.pcb;
  if (!s) return [];
  const board: FactRow[] = [
    ...(file ? [["Gerber file", file.name] as const] : []),
    ["Build Time", buildTimeLabel(o.buildTime, o.leadDays)],
    ["Base Material", s.baseMaterial],
    ["Layers", String(s.layers)],
    ["Dimension", mm(s.widthMm, s.heightMm)],
    ["PCB Qty", o.volume.toLocaleString("en-US")],
    ["Product Type", s.productType],
    ["Different Design", String(s.differentDesign)],
    ["Delivery Format", s.deliveryFormat],
    ["PCB Thickness", s.thickness],
    ["PCB Color", s.color],
    ["Silkscreen", s.silkscreen],
    ["Material Type", s.materialType],
    ["Via Covering", s.viaCovering],
    ["Surface Finish", s.surfaceFinish],
    ["Outer Copper Weight", s.outerCopper],
    ["Gold Fingers", yesNo(s.goldFingers)],
    ["Electrical Test", s.electricalTest],
    ["Castellated Holes", yesNo(s.castellated)],
    ["Edge Plating", yesNo(s.edgePlating)],
    ["Mark on PCB", s.markOnPcb],
    ["Blind Slot", yesNo(s.blindSlots)],
    ["Min via hole size/diameter", s.minVia],
    ["Via Plating Method", s.viaPlating],
    ["Confirm Production file", yesNo(s.confirmFile)],
    ["Board Outline Tolerance", s.outlineTolerance],
    ["UL Marking", s.ulMarking],
    ["Humidity Indicator Card", yesNo(s.humidityCard)],
    ["Gross Weight", kg(weightKgOf([part], { pcb: true, "3d": true }, o.volume))],
    ["PCB Assembly", s.assembly ? "On" : "Off"],
    ["Stencil", s.stencil ? "On" : "Off"],
  ];
  const out: FactSection[] = [{ title: null, rows: board }];
  const a = s.assembly;
  if (a)
    out.push({
      title: "Assembly",
      rows: [
        ["Assembly Side", a.side],
        ["PCBA Type", a.pcbaType],
        ["Tooling holes", a.toolingHoles],
        ["Confirm Parts Placement", yesNo(a.confirmPlacement)],
        ["Stencil Storage", yesNo(a.stencilStorage)],
        ["Fixture Storage", yesNo(a.fixtureStorage)],
        ["Parts Selection", a.partsSelection],
        ...Object.entries(a.advanced).map(([k, v]) => [k, v] as const),
        ...(a.remark.trim() ? [["PCBA remark", a.remark.trim()] as const] : []),
      ],
    });
  const st = s.stencil;
  if (st) {
    const size = st.size.kind === "standard" ? (STENCIL_SIZES.find((z) => z.id === (st.size as { id: string }).id)?.label ?? "Standard Size") : mm(st.size.widthMm, st.size.heightMm);
    out.push({
      title: "Stencil",
      rows: [
        ["Framework", yesNo(st.framework)],
        ["Step Stencil", yesNo(st.stepStencil)],
        ["Stencil Side", st.side],
        ["Dimensions", size],
        ["Stencil Qty", String(st.qty)],
        ["Thickness", st.thickness.by === "customer" ? st.thickness.value : "Select by Manufacturer"],
        ["Process Type", st.processType],
        ["Fiducials", st.fiducials],
        ["Confirm Production file", yesNo(st.confirmFile)],
        ["Engrave Text", st.engrave === null ? "No" : st.engrave || "Yes"],
        ["Package Box", st.packageBox],
        ...(st.remark.trim() ? [["Remark", st.remark.trim()] as const] : []),
      ],
    });
  }
  return out;
}

/** 3D Details as accepted (G07, F33). */
export function printDetailsOf(o: Pick<Order, "volume" | "buildTime" | "leadDays">, part: DraftPart, file: FileRef | null): FactRow[] {
  const s = part.print;
  if (!s) return [];
  const desc = s.productDesc && "other" in s.productDesc ? s.productDesc.other : productDescText(s.productDesc);
  return [
    ...(file ? [["3D file", file.name] as const] : []),
    ...(part.sizeMm ? [["Dimensions", mm(part.sizeMm.l, part.sizeMm.w, part.sizeMm.h)] as const] : []),
    ["3D Technology", s.technology],
    ["Material", s.material],
    ["Colors", s.color],
    ["Surface Finish", yesNo(s.surfaceFinish)],
    ["Build Time", buildTimeLabel(o.buildTime, o.leadDays)],
    ["Gross Weight", kg(weightKgOf([part], { pcb: true, "3d": true }, o.volume))],
    ["Qty", o.volume.toLocaleString("en-US")],
    ...(desc ? [["Product Desc", desc] as const] : []),
    ...(s.remark.trim() ? [["Remark 3D", s.remark.trim()] as const] : []),
  ];
}

/** "100 pcs · as quoted" (G06). */
export const asQuoted = (volume: number): string => `${pcs(volume)} · as quoted`;

/** D5: when a delivered order you don't confirm pays the manufacturer. */
export const releaseAtOf = (deliveredAt: number): number => deliveredAt + AUTO_RELEASE_DAYS * DAY_MS;

/** U23: the bell reminds you this many days before the money goes by itself. */
export const CONFIRM_REMINDER_DAYS = 3;

/** "Confirm or report a problem by …" (U23): the reminder's day, before the automatic release. */
export const confirmByOf = (deliveredAt: number): number => releaseAtOf(deliveredAt) - CONFIRM_REMINDER_DAYS * DAY_MS;

/** The Estimate Shipping Date the order was paid with (U20): the build time from the day paid. */
export const orderShipDateOf = (o: Pick<Order, "paid" | "buildTime" | "leadDays">): number => shipDateOf(o.paid.at, o.buildTime, o.leadDays);

/** Arrives by (U20): the same date checkout promised, from the day paid. */
export const orderArrivesByOf = (o: Pick<Order, "paid" | "buildTime" | "leadDays" | "shipping">): number =>
  arrivesByOf(o.paid.at, o.buildTime, o.leadDays, o.shipping.methodId) ?? orderShipDateOf(o);

/** U24: production starts the day after paying (the manufacturer checks the files first), the
 *  same day at 24 Hours. Until then the order can be cancelled. */
export const productionStartOf = (o: Pick<Order, "paid" | "buildTime">): number => addDays(o.paid.at, o.buildTime === "rush" ? 0 : 1);

/** U24: the cancel rule on an Accepted order and in its Cancel Order dialog. */
export const cancelRuleOf = (o: Pick<Order, "paid" | "buildTime" | "totalCents">): string =>
  `You can cancel until production starts (est. ${shortDate(productionStartOf(o))}). You get the full ${usd(o.totalCents)} back.`;

/** When the money went to the manufacturer: Confirm Delivery, or 14 days after delivery (D5). */
export const releasedAtOf = (o: Pick<Order, "confirmedAt">, deliveredAt: number | null): number | null =>
  o.confirmedAt ?? (deliveredAt !== null ? releaseAtOf(deliveredAt) : null);

/** Where the money is (U21), under the order's Total and on the Messages "Order Created" card:
 *  held by IDEEZA until delivery is confirmed, then released; refunds, cancels and disputes say so. */
export function paymentLineOf(o: Order, status: OrderStatus, mfr: string, deliveredAt: number | null): string {
  switch (status) {
    case "completed": {
      const at = releasedAtOf(o, deliveredAt);
      return at !== null ? `Released to ${mfr} on ${shortDate(at)}` : `Released to ${mfr}`;
    }
    case "cancelled":
      return o.cancel ? `Refunded to you in full on ${shortDate(o.cancel.answerAt)}` : "Refunded to you in full";
    case "refunded":
      return o.refund ? `${usd(o.refund.cents)} refunded to you on ${shortDate(o.dispute?.outcome?.at ?? o.refund.answerAt)}` : "Refunded to you";
    case "disputed":
      return o.dispute?.stage === "court" ? "Held by IDEEZA while the case is in court" : "Held by IDEEZA until the dispute ends";
    case "cancel_requested":
      return `Held by IDEEZA while ${mfr} answers your cancel request`;
    case "refund_requested":
      return `Held by IDEEZA while ${mfr} answers your refund request`;
    default: {
      const auto = releaseAtOf(deliveredAt ?? orderArrivesByOf(o));
      return `Held by IDEEZA · released when you confirm delivery or on ${shortDate(auto)}`;
    }
  }
}

export type StandLine = { tone: "info" | "attention" | "good" | "error"; text: string };

/** Where a cancel, a refund, a dispute or a delivery stands (H02, H04, D5): one line on the
 *  order, or null when nothing waits. `mfr` is the manufacturer's name. An Accepted order says
 *  until when it can be cancelled (U24); a Completed one when and to whom it was paid (U30). */
export function standOf(o: Order, status: OrderStatus, mfr: string, deliveredAt: number | null, now = Date.now()): StandLine | null {
  // U24: a Change address request waiting for the manufacturer comes first while it waits.
  if (o.addressChange && o.addressChange.answerAt > now && !["cancelled", "refunded", "completed", "disputed"].includes(status))
    return { tone: "info", text: `Address change requested on ${dateText(o.addressChange.at)}. ${mfr} answers soon; until then it ships to the address below.` };
  switch (status) {
    case "needs_answer":
      return o.question ? { tone: "attention", text: `${mfr} asked a question on ${dateText(o.question.at)}. Production waits for your answer.` } : null;
    case "shipped":
      return now > orderArrivesByOf(o)
        ? { tone: "attention", text: `It should have arrived by ${dateText(orderArrivesByOf(o))}. If it hasn't, you can request a refund for not or late delivery.` }
        : null;
    case "cancel_requested":
      return o.cancel ? { tone: "info", text: `You asked to cancel on ${dateText(o.cancel.at)} (${o.cancel.reason}). Production is paused until ${mfr} answers.` } : null;
    case "cancelled":
      return o.cancel
        ? { tone: "info", text: `Cancelled on ${dateText(o.cancel.answerAt)}. The ${usd(o.totalCents)} you paid came back.` }
        : null;
    case "refund_requested":
      return o.refund ? { tone: "info", text: `You asked for a ${usd(o.refund.cents)} refund on ${dateText(o.refund.at)} (${o.refund.reason}). Waiting for ${mfr}'s answer.` } : null;
    case "refunded":
      return o.refund ? { tone: "good", text: `${usd(o.refund.cents)} was refunded to you on ${dateText(o.dispute?.outcome?.at ?? o.refund.answerAt)}.` } : null;
    case "disputed":
      // Owner 2026-11-30 (dispute.ts): whose turn it is, the round, or the court.
      return o.dispute
        ? { tone: "error", text: `In dispute since ${dateText(o.dispute.openedAt)}: ${usd(o.dispute.cents)} for "${o.dispute.reason}". ${disputeStateWordsOf(o.dispute, manufacturerOf(o.manufacturerId) ?? null)}. IDEEZA holds the money.` }
        : null;
    case "delivered":
      return deliveredAt !== null
        ? { tone: "attention", text: `Delivered on ${dateText(deliveredAt)}. Confirm Delivery to release ${usd(o.totalCents)} to ${mfr}; if you don't, it goes to them on ${dateText(releaseAtOf(deliveredAt))}.` }
        : null;
    case "accepted":
      return { tone: "info", text: cancelRuleOf(o) };
    case "completed": {
      const at = releasedAtOf(o, deliveredAt);
      return at !== null ? { tone: "good", text: `Completed ${shortDate(at)} · ${usd(o.totalCents)} paid to ${mfr}` } : null;
    }
    default:
      return null;
  }
}

/** "#567648" from "CASE-567648" — the Dispute Center's "Case ID#567648". */
export const caseNumberOf = (caseId: string): string => caseId.replace(/^CASE-/i, "");

export type DisputeFileView = { key: string; name: string; size: number; type: string; url?: string; messageId: string };

/** Every file in a dispute's thread, oldest first: the case's Attachment tiles (H05). */
export function disputeFilesOf(messages: readonly DisputeMessage[]): DisputeFileView[] {
  return messages.flatMap((m) => m.files.map((f, i) => ({ key: `${m.id}:${i}`, name: f.name, size: f.size, type: f.type, ...(f.url ? { url: f.url } : null), messageId: m.id })));
}

/** "JPG", "PDF" — a file's kind on its tile. */
export function extOf(name: string): string {
  const ext = name.includes(".") ? name.split(".").pop() ?? "" : "";
  return ext.toUpperCase() || "FILE";
}

/** A file that opens as a picture. */
export const isImageFile = (f: { name: string; type: string }): boolean => /^image\//.test(f.type) || /\.(png|jpe?g|gif|webp)$/i.test(f.name);

/** U26: IDEEZA's decision is due 7 business days after a dispute opens (weekends skipped). */
export function decisionByOf(openedAt: number): number {
  let at = openedAt;
  let left = 7;
  while (left > 0) {
    at += DAY_MS;
    const day = new Date(at).getDay();
    if (day !== 0 && day !== 6) left -= 1;
  }
  return at;
}

/** U28: "Step 3 of 7 · PCB fabrication" — where production is, on the Production Overview. */
export function stepLineOf(step: number): string {
  const s = PRODUCTION_STEPS[Math.max(0, Math.min(PRODUCTION_STEPS.length - 1, step))];
  return `Step ${PRODUCTION_STEPS.indexOf(s) + 1} of ${PRODUCTION_STEPS.length} · ${s.title}`;
}

/** U28: the one small line under an order row's status chip: what needs you, or when it lands. */
export function rowLineOf(o: Order, status: OrderStatus, deliveredAt: number | null, now: number): string | null {
  if (o.addressChange && o.addressChange.answerAt > now && (status === "accepted" || status === "in_progress" || status === "needs_answer")) return "Address change requested";
  switch (status) {
    case "accepted":
    case "in_progress":
      return arrivesByShort(orderArrivesByOf(o));
    case "needs_answer":
      return "Production waits for you";
    case "shipped":
      return now > orderArrivesByOf(o) ? `Was due ${shortDate(orderArrivesByOf(o))}` : arrivesByShort(orderArrivesByOf(o));
    case "delivered":
      return deliveredAt !== null ? `Confirm by ${shortDate(releaseAtOf(deliveredAt))}` : null;
    case "cancel_requested":
    case "refund_requested":
      return "Waiting for the manufacturer";
    case "disputed":
      return o.dispute ? disputeRowWordsOf(o.dispute) : null;
    case "refunded":
      return o.refund ? `${usd(o.refund.cents)} refunded` : null;
    case "cancelled":
      return `${usd(o.totalCents)} refunded`;
    case "completed": {
      const at = releasedAtOf(o, deliveredAt);
      return at !== null ? `Completed ${shortDate(at)}` : null;
    }
    default:
      return null;
  }
}

const arrivesByShort = (ms: number): string => `Arrives by ${shortDate(ms)}`;

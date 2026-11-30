// The Dispute Center (Figma "Dispute Details"; owner 2026-11-30, in his words: IDEEZA's person
// mentions both and gives the rules; the one the dispute is against gets the claim and IDEEZA's note
// together and can Agree or Disagree; disagreeing, they write their side with attachments; IDEEZA
// takes it to the maker and asks "do you agree?"; the maker agrees (the case ends) or disagrees with
// their own words and evidence, which IDEEZA takes back to the other side. Not a loop: at most
// DISPUTE_ROUNDS times. After that IDEEZA proposes a lawyer whose fee both share; both agreeing
// sends it to an international court, either saying no dismisses it.)
//
// The maker opens a case when a refund isn't agreed, so the maker is the claimant and the sample
// manufacturer the respondent; its turns are simulated (sim.ts): it agrees when the maker's latest
// word carries evidence (files), else disagrees, and it always agrees to share the lawyer's fee.
// Stages: respondent (its turn) → you (yours) → … → lawyer → court | dismissed; resolved when either
// side agrees. `YOU` / `YOU_START` stand for the maker's first name, filled in where it is drawn.
// Pure; relative imports only.

import { usd } from "./money";
import type { Manufacturer } from "./manufacturers";
import type { DisputeMessage, DisputeStage, Order } from "./types";

/** IDEEZA's case manager, as the design draws them (initials avatar). */
export const MEDIATOR = { name: "Domale Bell", initials: "DB" } as const;

/** How many times the case goes back and forth before the lawyer (owner: "2 to 3"; he took 3). */
export const DISPUTE_ROUNDS = 3;

/** The lawyer's fee for an international court, shared equally (prototype figure). */
export const LAWYER_FEE_CENTS = 50_000;

/** Seconds the sample manufacturer takes to answer its turn in the prototype. */
export const DISPUTE_SECONDS = 6;

/** The maker's first name in a stored message: `YOU` inside a sentence, `YOU_START` opening one.
 *  An account with no name reads "you" / "You", so every sentence reads right both ways. */
export const YOU = "{you}";
export const YOU_START = "{You}";

/** A stored message's words for the maker named `firstName` (null: no name on the account). */
export function fillYou(text: string, firstName: string | null): string {
  return text.split(YOU_START).join(firstName ?? "You").split(YOU).join(firstName ?? "you");
}

type Dispute = NonNullable<Order["dispute"]>;

const SECOND = 1000;

/** The case with no turn waiting (the key left out, so it reads back the same from storage). */
function noTurn(d: Dispute): Dispute {
  const rest = { ...d };
  delete rest.dueAt;
  return rest;
}

const contactOf = (m: Manufacturer | null) => m?.contact.split(" ")[0] ?? "the manufacturer";
const nameOf = (m: Manufacturer | null) => m?.name ?? "the manufacturer";

/** A reply's words as IDEEZA quotes them, with its files counted. */
function quoteOf(reply: Pick<DisputeMessage, "text" | "files">): string {
  const words = reply.text.trim().replace(/\s+/g, " ");
  const excerpt = words.length > 200 ? `${words.slice(0, 197)}…` : words;
  const n = reply.files.length;
  return `“${excerpt}”${n ? ` (${n} ${n === 1 ? "file" : "files"} attached)` : ""}`;
}

/** The stage, for a case from before stages (it was waiting on the maker). */
export const stageOf = (d: Dispute): DisputeStage => d.stage ?? "you";
export const roundOf = (d: Dispute): number => d.round ?? 1;
export const isClosed = (d: Dispute): boolean => ["resolved", "court", "dismissed"].includes(stageOf(d));

/** IDEEZA's opening note to both: the money held, how the case runs, how it ends. */
export function welcomeOf(m: Manufacturer | null, reason: string, cents: number): Pick<DisputeMessage, "text" | "points" | "outro"> {
  const contact = contactOf(m);
  const name = nameOf(m);
  return {
    text: `Hello ${YOU} and ${contact},\n\nI'm ${MEDIATOR.name} from the IDEEZA Dispute Center, and I'm looking after this case. ${YOU_START} asked for a refund of ${usd(cents)} for "${reason}" and ${name} didn't agree, so the ${usd(cents)} stays with IDEEZA until the case ends. This is how it works:`,
    points: [
      `${contact}, you get this claim and this note. Agree, and the refund goes to ${YOU}. Disagree, and tell us why, with your evidence.`,
      `Then IDEEZA brings your answer to ${YOU}, to agree or disagree, again with evidence.`,
      `It goes back and forth at most ${DISPUTE_ROUNDS} times, and either of you agreeing ends the case at once.`,
      `If you still don't agree after ${DISPUTE_ROUNDS} rounds, the case can go to a lawyer and an international court. You share the lawyer's fee; if either of you says no to that, the dispute is dismissed.`,
    ],
    outro: `${contact}, please agree or disagree.`,
  };
}

/** The case's first two messages: the maker's claim and IDEEZA's note; the manufacturer's turn
 *  comes `DISPUTE_SECONDS` later (sim.ts). */
export function openingOf(p: {
  idPrefix: string;
  claimAt: number;
  openedAt: number;
  reason: string;
  cents: number;
  claim: string;
  claimFiles: DisputeMessage["files"];
  m: Manufacturer | null;
}): Pick<Dispute, "messages" | "round" | "stage" | "dueAt"> {
  return {
    messages: [
      { id: `${p.idPrefix}-claim`, at: p.claimAt, author: "you", text: p.claim.trim() || p.reason, files: p.claimFiles.map((f) => ({ ...f })) },
      { id: `${p.idPrefix}-open`, at: p.openedAt, author: "ideeza", files: [], ...welcomeOf(p.m, p.reason, p.cents) },
    ],
    round: 1,
    stage: "respondent",
    dueAt: p.openedAt + DISPUTE_SECONDS * SECOND,
  };
}

/** The maker's latest word in the case (the claim at first). */
function lastOfYours(d: Dispute): DisputeMessage | undefined {
  return [...d.messages].reverse().find((x) => x.author === "you");
}

/** The sample manufacturer's statement when it disagrees, by round. */
function sideOf(o: Pick<Order, "volume">, d: Dispute, m: Manufacturer | null, round: number): string {
  const sign = m ? ` — ${m.contact}, ${m.name}` : "";
  if (round === 1)
    return `We made ${o.volume.toLocaleString("en-US")} pcs to the accepted specification and checked every unit before shipping. We can't refund ${usd(d.cents)} for "${d.reason}" without evidence of the problem. Please share photos or test results.${sign}`;
  return `We have read this again. Without photos or test results we can't see a problem with what we made, so we still can't agree to the refund.${sign}`;
}

/**
 * The manufacturer's turn (sim.ts, when `dueAt` has come): agree when the maker's latest word has
 * evidence — the case closes with the refund — else disagree with its side, and IDEEZA asks the
 * maker. At the lawyer stage it agrees to share the fee. Returns the case as it then stands.
 */
export function respondentTurn(o: Pick<Order, "volume">, d: Dispute, m: Manufacturer | null, at: number, sideFiles: DisputeMessage["files"] = []): Dispute {
  const contact = contactOf(m);
  const name = nameOf(m);
  const id = (k: string) => `${d.messages.length}-${k}-${at}`;
  if (stageOf(d) === "lawyer") {
    const lawyer = { feeCents: d.lawyer?.feeCents ?? LAWYER_FEE_CENTS, ...d.lawyer, them: "agree" as const };
    const said: DisputeMessage = { id: id("m"), at, author: "manufacturer", decision: "agree", text: "We agree to share the lawyer's fee.", files: [] };
    return closeLawyer({ ...noTurn(d), lawyer, messages: [...d.messages, said] }, m, at + SECOND);
  }
  const evidence = (lastOfYours(d)?.files.length ?? 0) > 0;
  if (evidence) {
    const said: DisputeMessage = { id: id("m"), at, author: "manufacturer", decision: "agree", text: `Thank you for the evidence. We agree to refund ${usd(d.cents)}.`, files: [] };
    const close: DisputeMessage = { id: id("i"), at: at + SECOND, author: "ideeza", files: [], text: `Hello ${YOU} and ${contact},\n\n${name} agreed. The case is closed and ${usd(d.cents)} is refunded to ${YOU}.` };
    return { ...noTurn(d), stage: "resolved", outcome: { kind: "refunded", at }, messages: [...d.messages, said, close] };
  }
  const round = roundOf(d);
  const said: DisputeMessage = { id: id("m"), at, author: "manufacturer", decision: "disagree", text: sideOf(o, d, m, round), files: sideFiles.map((f) => ({ ...f })) };
  const ask: DisputeMessage = {
    id: id("i"),
    at: at + SECOND,
    author: "ideeza",
    files: [],
    text: `Hello ${YOU},\n\n${contact} disagrees and says:\n${quoteOf(said)}`,
    outro: `Do you agree? If you agree, the case closes and the ${usd(d.cents)} goes to ${name}. If you don't, tell us why and add your evidence. Round ${round} of ${DISPUTE_ROUNDS}.`,
  };
  return { ...noTurn(d), stage: "you", messages: [...d.messages, said, ask] };
}

/** Your answer when it's your turn: agree (the case closes, no refund) or disagree with your words
 *  and evidence — IDEEZA takes it to the manufacturer, or after the last round proposes the lawyer. */
export function yourTurn(d: Dispute, m: Manufacturer | null, a: { decision: "agree" | "disagree"; text: string; files: DisputeMessage["files"] }, at: number): Dispute {
  const contact = contactOf(m);
  const name = nameOf(m);
  const id = (k: string) => `${d.messages.length}-${k}-${at}`;
  if (a.decision === "agree") {
    const said: DisputeMessage = { id: id("y"), at, author: "you", decision: "agree", text: a.text.trim() || `I agree with ${contact}'s answer.`, files: a.files.map((f) => ({ ...f })) };
    const close: DisputeMessage = { id: id("i"), at: at + SECOND, author: "ideeza", files: [], text: `Hello ${YOU} and ${contact},\n\n${YOU_START} agreed. The case is closed: no refund, and the payment goes to ${name}.` };
    return { ...noTurn(d), stage: "resolved", outcome: { kind: "released", at }, messages: [...d.messages, said, close] };
  }
  const said: DisputeMessage = { id: id("y"), at, author: "you", decision: "disagree", text: a.text.trim(), files: a.files.map((f) => ({ ...f })) };
  const round = roundOf(d);
  if (round >= DISPUTE_ROUNDS) {
    const fee = LAWYER_FEE_CENTS;
    const lawyer: DisputeMessage = {
      id: id("i"),
      at: at + SECOND,
      author: "ideeza",
      files: [],
      text: `Hello ${YOU} and ${contact},\n\nWe've heard you both over ${DISPUTE_ROUNDS} rounds and you still don't agree, so this has to go to a lawyer and an international court. The lawyer costs ${usd(fee)}, shared equally: ${usd(fee / 2)} each.`,
      points: [
        `If you both agree to share the fee, the case goes to an international court and the ${usd(d.cents)} stays with IDEEZA until the court decides.`,
        `If either of you says no, the dispute is dismissed: no refund, and the payment goes to ${name}.`,
      ],
      outro: "Do you agree to share the lawyer's fee?",
    };
    return { ...d, stage: "lawyer", lawyer: { feeCents: fee }, dueAt: at + DISPUTE_SECONDS * SECOND, messages: [...d.messages, said, lawyer] };
  }
  const forward: DisputeMessage = {
    id: id("i"),
    at: at + SECOND,
    author: "ideeza",
    files: [],
    text: `Hello ${contact},\n\nNo agreement yet. ${YOU_START} wrote:\n${quoteOf(said)}`,
    outro: `Please agree or disagree. Round ${round + 1} of ${DISPUTE_ROUNDS}.`,
  };
  return { ...d, stage: "respondent", round: round + 1, dueAt: at + DISPUTE_SECONDS * SECOND, messages: [...d.messages, said, forward] };
}

/** Your answer to the lawyer: agree to share the fee, or not (the dispute is dismissed). */
export function yourLawyerAnswer(d: Dispute, m: Manufacturer | null, agree: boolean, at: number): Dispute {
  const said: DisputeMessage = {
    id: `${d.messages.length}-y-${at}`,
    at,
    author: "you",
    decision: agree ? "agree" : "disagree",
    text: agree ? "I agree to share the lawyer's fee." : "I don't agree to the lawyer.",
    files: [],
  };
  const lawyer = { feeCents: d.lawyer?.feeCents ?? LAWYER_FEE_CENTS, ...d.lawyer, you: agree ? ("agree" as const) : ("disagree" as const) };
  return closeLawyer({ ...d, lawyer, messages: [...d.messages, said] }, m, at + SECOND);
}

/** Once both have answered the lawyer (or one said no): court or dismissed, said by IDEEZA. */
function closeLawyer(d: Dispute, m: Manufacturer | null, at: number): Dispute {
  const l = d.lawyer;
  if (!l) return d;
  const contact = contactOf(m);
  const name = nameOf(m);
  const no = l.you === "disagree" ? YOU_START : l.them === "disagree" ? contact : null;
  if (no) {
    const close: DisputeMessage = {
      id: `${d.messages.length}-i-${at}`,
      at,
      author: "ideeza",
      files: [],
      text: `Hello ${YOU} and ${contact},\n\n${no} said no to the lawyer, so the dispute is dismissed: no refund, and the payment goes to ${name}.`,
    };
    return { ...noTurn(d), stage: "dismissed", outcome: { kind: "dismissed", at }, messages: [...d.messages, close] };
  }
  if (l.you === "agree" && l.them === "agree") {
    const close: DisputeMessage = {
      id: `${d.messages.length}-i-${at}`,
      at,
      author: "ideeza",
      files: [],
      text: `Hello ${YOU} and ${contact},\n\nYou both agreed. The case goes to an international court, and IDEEZA sends each of you the lawyer's invoice for ${usd(l.feeCents / 2)}. The ${usd(d.cents)} stays with IDEEZA until the court decides.`,
    };
    return { ...noTurn(d), stage: "court", outcome: { kind: "court", at }, messages: [...d.messages, close] };
  }
  return d;
}

/** The hub row's short line for a case still open. */
export function disputeRowWordsOf(d: Dispute): string {
  switch (stageOf(d)) {
    case "you":
      return "Your answer needed";
    case "lawyer":
      return d.lawyer?.you ? "Waiting on the lawyer" : "Lawyer's fee: your answer";
    case "court":
      return "In court";
    default:
      return `Waiting for the manufacturer · Round ${roundOf(d)} of ${DISPUTE_ROUNDS}`;
  }
}

/** Where the case stands, in a few words (chip, order line, hub row). */
export function disputeStateWordsOf(d: Dispute, m: Manufacturer | null): string {
  const r = `Round ${roundOf(d)} of ${DISPUTE_ROUNDS}`;
  switch (stageOf(d)) {
    case "respondent":
      return `Waiting for ${nameOf(m)} · ${r}`;
    case "you":
      return `Your answer needed · ${r}`;
    case "lawyer":
      return d.lawyer?.you ? `Waiting for ${nameOf(m)} on the lawyer` : "Lawyer's fee: your answer needed";
    case "resolved":
      return d.outcome?.kind === "refunded" ? "Resolved: refunded" : "Resolved: no refund";
    case "court":
      return "In an international court";
    case "dismissed":
      return "Dismissed";
  }
}

// The agent view (owner 2026-12-06: "more interactive, more agentic; our extras
// just hide, no need to throw code away"; plan XqoVdZmhUGQ1WyYCR3PZRk, every
// default D1–D12). The workspace is laid out as the dev team's agent screen:
// one header row with the piece tabs, the conversation in its own design with
// the agent's extras inside it, the piece filling the canvas. What that screen doesn't have is switched off
// here, never deleted: set a switch to true and the part comes back as it was.

export const SHOW = {
  /** H1 — the right rail: Ready to explore, Downloads, Issues to review, Versions, and its hide strip. The sliders
   *  in the header open Steps and costs, Versions and Issues in a drawer instead (D1). */
  sideRail: false,
  /** H2 — the piece tab row under the header and the products' tab row with ‹: the header carries the piece tabs (D2)
   *  and the product ▾ the products (D7). */
  tabRows: false,
  /** H3 — the header's "Built in · waited", its Steps and costs link and "n need you" (the sliders carry a dot). */
  headerFacts: false,
  // H4–H9 came back on 2026-12-06 (owner: "why change the chat area? keep the earlier design and add only what goes
  // extra"): the conversation keeps its own design — the card above the composer, the build card, a turn's head, Try
  // asking, Steps and costs in the composer, the priced change card — and the agent view's extras sit inside it ("/"
  // for a piece, Stop and continue, answers typed in the box, the quality under your message).
  /** H10 — with several products, open on the All products cards: the workspace opens on the first product, and All
   *  products is the first entry of the product ▾ (D7). */
  openOnAllProducts: false,
  /** H11 — the agent transcript and its chat box (agent-chat.tsx, AgentComposer) in place of the conversation: tool-call
   *  groups, prose with the question in bold, one box for every answer. Off: the conversation keeps its own design. */
  agentChat: false,
} as const;

/** The agent screen: the header's piece tabs, the sliders drawer, the piece filling the canvas. */
export const AGENT = true;

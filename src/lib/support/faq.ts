// Help's questions (mobile Figma "Faq and Contact Support" › FAQs). The web
// has no help FAQ of its own, so every answer here says what the app really
// does today, in the web's words (Plan & pricing's FAQs, Get paid, the
// identity check, the testnet demo). The Figma's own questions are kept
// where the app has an answer to them; each answer may name the phone screen
// that does it. Search folds case and matches every typed word anywhere in
// the question or the answer, questions first.
//
// Pure. The AI flow is the one the web and the phone share now (D26): a few
// questions, the plan, Start, and one price for the whole product, its picture
// included (WHOLE_PRODUCT_COSTS, read from the build's own table so it never
// drifts). A build's pieces are named as every screen names them (D27): the
// web's PIECE_NAME in its PIECE_ORDER (lib/ai-run/status.ts), written out here
// because this module stays pure; tests/projects/m-ai-run-places.test.mjs holds
// the two equal.

import { WHOLE_PRODUCT_COSTS } from "../create/pieces";
import { PLANS, type PlanTier } from "../create/plans";
import { blockTexts, normalizeDoc } from "../blog/doc";
import type { BlogDoc } from "../blog/types";

/** A plan's AI credits as the plan card says them ("1,500"). */
const credits = (tier: PlanTier) => (PLANS.find((p) => p.tier === tier)?.credits ?? 0).toLocaleString("en-US");

/** "Schematic, PCB, 3D Module, BOM, Firmware and Assembly": the pieces a build makes for each product. */
export const BUILD_PIECES = "Schematic, PCB, 3D Module, BOM, Firmware and Assembly";

export type FaqItem = {
  id: string;
  q: string;
  /** The answer as plain words (what search reads). */
  a: string;
  link?: { label: string; href: string };
  /** An answer the IDEEZA team wrote in Super Admin › FAQ: its optional title over it … */
  title?: string;
  /** … and its body as the blog editor keeps it (Help draws it with the blog's article renderer). */
  doc?: BlogDoc;
};

export const FAQS: readonly FaqItem[] = [
  {
    id: "no-knowledge",
    q: "Can I use IDEEZA without knowing hardware design?",
    a: `Yes. Describe your idea in plain words on the AI tab. IDEEZA AI asks what it needs to know and shows you the plan; once you press Start, it draws each product and makes its ${BUILD_PIECES}.`,
    link: { label: "Start with an idea", href: "/m/ai" },
  },
  {
    id: "electronics",
    q: "I'm not familiar with the electronics part. How do I go about it?",
    a: "You don't need to be. IDEEZA AI makes the schematic, the PCB, the firmware and the 3D Module for you. If you want to change them, each piece opens in its own editor on a computer; on the phone you can look at every piece and ask for changes in words.",
  },
  {
    id: "credits",
    q: "What does a credit pay for?",
    a: `AI work. A product costs ${WHOLE_PRODUCT_COSTS} credits by its Quality (Low, Medium or High), charged once when you press Start, its picture included. If the picture doesn't come out, your credits come back. A change you ask for afterwards shows its price before it runs. Free gives its credits once; a paid plan adds credits every month, and you can buy more any time.`,
    link: { label: "See your credits", href: "/m/plans/credits" },
  },
  {
    id: "pricing",
    q: "Pricing & availability",
    a: `Free is $0 with ${credits("free")} AI credits, once. Tinkerer is $8 a month (${credits("tinkerer")} credits), Builder $10 (${credits("builder")} credits) and Disruptor $20 (${credits("disruptor")} credits). Paying yearly takes 20% off. Every plan, Free included, can mint, list and buy.`,
    link: { label: "Compare plans", href: "/m/plans" },
  },
  {
    id: "projects-count",
    q: "When does a project count toward my plan?",
    // The web's Plan & pricing answer (CL-082), word for word.
    a: "Only when you publish it: Keep private, Give to the community or Sell. Everything AI makes, and every project you save, stays a draft until then. Drafts have their own allowance, twice your plan's projects: Free keeps 6, Tinkerer 10, Builder 40 and Disruptor 100.",
    link: { label: "See My projects", href: "/m/projects" },
  },
  {
    id: "change-plan",
    q: "Can I change or cancel my plan?",
    a: "Yes. An upgrade starts now, and the unused time of your current plan comes off its price. A smaller plan, monthly billing or a cancel starts when your period ends. Nothing you made is deleted.",
    link: { label: "Open Billing", href: "/m/plans?tab=billing" },
  },
  {
    id: "pay",
    q: "How do I pay?",
    a: "Payments aren't on yet. In this demo you pay with test USDT or IDZ from the demo wallet, on testnet, and no real money moves. Card and PayPal come later.",
    link: { label: "Payment method", href: "/m/settings/payments" },
  },
  {
    id: "get-paid",
    q: "How do I get paid when I sell?",
    a: "Your share of each sale lands in Get paid, after the 2.5% IDEEZA fee and any splits. Withdraw it whenever you like to a wallet address; you sign each withdrawal in your demo wallet.",
    link: { label: "Open Get paid", href: "/m/settings/idz-pay" },
  },
  {
    id: "payout-status",
    q: "How does my payout status work?",
    a: "A withdrawal you sign is recorded as Complete, with a reference to quote. A payout you asked for in a project's Earn before Get paid existed shows as Pending. No coins move in the testnet demo.",
    link: { label: "Withdrawal history", href: "/m/settings/idz-pay/history" },
  },
  {
    id: "identity",
    q: "Why do I need to verify my identity?",
    a: "Your first withdrawal asks for it, and so does selling physical copies. Level 1 asks your legal name and your country. From $1,000 and from $5,000 of total sales, fuller checks with ID documents are asked. Nothing is checked or limited in this demo.",
    link: { label: "KYC verification", href: "/m/settings/kyc" },
  },
  {
    id: "shipping",
    q: "How does shipping work?",
    a: "Buying a Physical NFT doesn't ship anything by itself: it gives you the files and the units to have the product made. To have it made, use Send to manufacturing on the website: the manufacturer ships the order to your address, and IDEEZA holds your payment until you confirm the delivery. In this testnet demo no factory makes or sends anything.",
  },
  {
    id: "where-kept",
    q: "Where is my work kept?",
    a: "Your account, projects, profile and wallet are kept in this browser. Come back in the same browser and sign in to find them.",
  },
  {
    id: "real-money",
    q: "Is any of the money real?",
    a: "No. The wallet, minting, the marketplace, plans and credits are a testnet demo: test coins only, and nothing is written to a real blockchain.",
  },
  {
    id: "earn-idz",
    q: "How can I earn IDZ?",
    a: "Refer other creators, stake IDZ, and watch tutorial videos once they're out (each pays 2 IDZ once). Everything you earn lands in your demo wallet.",
    link: { label: "Earn Coin", href: "/m/earn" },
  },
  {
    id: "report",
    q: "How do I report a problem?",
    a: "Use Report a problem: say what it's about, how much it's in your way and what happened, and add up to 3 screenshots. It goes to the IDEEZA team with a reference you can quote.",
    link: { label: "Report a problem", href: "/m/help/report" },
  },
];

/** The words of a query, folded. */
function wordsOf(s: string): string[] {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}

/** Every item holding every typed word, questions that hold them all first; all of them for an empty query. */
export function searchFaqs(items: readonly FaqItem[], query: string): FaqItem[] {
  const words = wordsOf(query);
  if (!words.length) return items.slice();
  const scored: { item: FaqItem; score: number; at: number }[] = [];
  items.forEach((item, at) => {
    const q = wordsOf(item.q).join(" ");
    const all = `${q} ${wordsOf(item.a).join(" ")}`;
    if (!words.every((w) => all.includes(w))) return;
    scored.push({ item, score: words.filter((w) => q.includes(w)).length, at });
  });
  return scored.sort((a, b) => b.score - a.score || a.at - b.at).map((s) => s.item);
}

// ── Super Admin › FAQ: the IDEEZA team's changes over these questions ─────────
//
// The admin sorts the questions into categories, writes, edits and deletes them; Help shows what the
// admin left, in the admin's order (categories first to last, each category's questions in order). The
// record keeps only the admin's changes — the layout once anything moved, and the questions written or
// changed there — so with no record Help reads the questions above, sorted into the sample categories.

export const FAQ_ADMIN_KEY = "ideeza:admin:faq";

/** A category of questions on Super Admin › FAQ: its name and its questions' ids, in order. */
export type FaqCategory = { id: string; name: string; questions: readonly string[] };

/** The questions above sorted by what they are about (the admin's starting point). */
export const FAQ_CATEGORIES: readonly FaqCategory[] = [
  { id: "getting-started", name: "Getting started", questions: ["no-knowledge", "electronics", "where-kept"] },
  { id: "ai-credits", name: "AI and credits", questions: ["credits"] },
  { id: "plans", name: "Plans and pricing", questions: ["pricing", "projects-count", "change-plan", "pay"] },
  { id: "selling", name: "Selling and NFTs", questions: ["real-money", "shipping"] },
  { id: "payouts", name: "Payouts and identity", questions: ["get-paid", "payout-status", "identity", "earn-idz"] },
  { id: "help", name: "Help and reports", questions: ["report"] },
];

/** A question written or changed on Super Admin › FAQ. */
export type FaqWritten = { q: string; title: string; doc: BlogDoc };

export type FaqRecord = {
  v: 1;
  /** The admin's categories in order; null while the sample layout stands. */
  layout: FaqCategory[] | null;
  /** Questions written or changed by the admin, by id. */
  written: Record<string, FaqWritten>;
};

export const NO_FAQ_RECORD: FaqRecord = { v: 1, layout: null, written: {} };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : null);

/** Any stored value → a record (anything it can't read is left out, never guessed). */
export function faqRecordOf(raw: unknown): FaqRecord {
  if (!isObj(raw)) return NO_FAQ_RECORD;
  let layout: FaqCategory[] | null = null;
  if (Array.isArray(raw.layout)) {
    layout = [];
    const seenCats = new Set<string>();
    const seenQs = new Set<string>();
    for (const c of raw.layout) {
      if (!isObj(c)) continue;
      const id = str(c.id, 60);
      const name = str(c.name, 120);
      if (!id || name === null || seenCats.has(id)) continue;
      seenCats.add(id);
      const questions = (Array.isArray(c.questions) ? c.questions : []).filter((q): q is string => typeof q === "string" && !seenQs.has(q) && (seenQs.add(q), true));
      layout.push({ id, name, questions });
    }
  }
  const written: Record<string, FaqWritten> = {};
  if (isObj(raw.written)) {
    for (const [id, w] of Object.entries(raw.written)) {
      if (!isObj(w)) continue;
      const q = str(w.q, 300);
      if (!q) continue;
      written[id] = { q, title: str(w.title, 120) ?? "", doc: normalizeDoc(w.doc) };
    }
  }
  return { v: 1, layout, written };
}

/** The plain words of an answer the admin wrote. */
export const docWords = (doc: BlogDoc) => blockTexts(doc).join(" ").replace(/\s+/g, " ").trim();

/** One question as Help shows it: the sample's, or the admin's words over it (its link stays). */
export function faqItemOf(id: string, record: FaqRecord): FaqItem | null {
  const base = FAQS.find((f) => f.id === id) ?? null;
  const w = record.written[id];
  if (!w) return base;
  return {
    id,
    q: w.q,
    a: [w.title.trim(), docWords(w.doc)].filter(Boolean).join(" "),
    ...(base?.link ? { link: base.link } : null),
    ...(w.title.trim() ? { title: w.title.trim() } : null),
    doc: w.doc,
  };
}

/** What Help shows: the admin's changes over FAQS, in the admin's order. */
export function faqsWith(record: FaqRecord | null | undefined): FaqItem[] {
  const r = record ?? NO_FAQ_RECORD;
  const out: FaqItem[] = [];
  for (const c of r.layout ?? FAQ_CATEGORIES) {
    for (const id of c.questions) {
      const item = faqItemOf(id, r);
      if (item) out.push(item);
    }
  }
  return out;
}

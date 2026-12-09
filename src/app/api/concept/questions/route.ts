// POST /api/concept/questions
//
// IDEEZA AI asks before it draws (owner 2026-12-08, plan AyZJkdXpwW6DLcyHfkrg8s): what the idea leaves
// open that would change the product a lot — how it is driven, powered, how big, where it is used, what
// else is on it — asked before the picture, each with IDEEZA AI's recommendation first. What the idea
// already says is never asked, and an idea that says enough gets no questions at all.
//
// Two calls, in rounds (owner 2026-12-08: "ask what is needed, four at a time; think with the answers, ask
// what is still needed, then the plan"):
//   reading — { prompt, title? } → IdeaBrief { product, known, asks (everything it needs, 0–8), by }
//   more    — { prompt, more: { product, answered, open, room } } → { asks: Question[] } (0–room): what is still
//             open after the answers; [] when nothing is. { asks: null } when the model can't say (not an error of
//             the request, so the browser logs none): the workspace then asks what the catalog
//             (lib/create/questions.ts moreByRule) finds.
//
// Same shape as /api/concept/companions: the app's text model (lib/server/text-model.ts), strict JSON,
// and the catalog when the model is unreachable or answers something we cannot use.

import { NextResponse } from "next/server";
import { askText } from "@/lib/server/text-model";
import { briefByRule, parseBrief, type IdeaBrief } from "@/lib/create/questions";

const SHAPE =
  'A Question is {"header": string of at most 12 characters, "text": one short question of at most 60 characters, "multi": boolean (true only when several answers can go together, like extras), ' +
  '"options": [Option]} with 2 to 4 options, your recommendation first. ' +
  'An Option is {"label": at most 40 characters, "detail": one plain sentence of at most 80 characters saying what choosing it changes (size, run time, parts), ' +
  '"brief": at most 80 characters, how it reads in a description of the product ("driven from a 2.4 GHz handheld remote"), ' +
  '"adds": {"name": string, "why": string} only when this choice needs a separate physical product with its own case, such as a handheld remote or a charger for spare packs, otherwise leave it out, ' +
  '"power": "usb" | "battery" | "aa" | "wall" only on options that say how it is powered}. ' +
  "Use plain everyday words, no jargon, no marketing.";

const SYSTEM =
  "You help someone describe an electronics product before it is designed. They typed an idea. " +
  "Find what the idea leaves open that would change the product a lot, and ask only that: how it is controlled, " +
  "how it is powered and how long it runs, how big it is, where it is used (indoors, outdoors, worn), " +
  "extras such as lights, sensors, a screen or a camera, and what it talks to (a remote, a phone app, the internet, nothing). " +
  "Never ask what the idea already says, nor about colours, the price, the name, a project, or anything you can decide well yourself (such as the chip). " +
  "Reply with STRICT JSON and nothing else (no markdown, no code fence) in the shape " +
  '{"product": string, "power": "usb" | "battery" | "aa" | "wall" | null, "known": [{"header": string, "value": string}], "asks": [Question]}. ' +
  '"product" says what it is in at most 4 words ("RC car", "Smart lamp"). ' +
  '"power" is how the idea says it is powered, or null when it does not say. ' +
  '"known" lists up to 5 things the idea already says that shape the product, each a header of at most 12 characters and a short value. ' +
  '"asks" has every question you need, 0 to 8, the most important first (they are asked four at a time); give 0 when the idea already says enough to build it. ' +
  SHAPE;

const SYSTEM_MORE =
  "You help someone describe an electronics product before it is designed. They typed an idea and answered your questions. " +
  "Think about their answers: ask only what is still open that would change the product a lot — something an answer opened " +
  "(a camera opens where its picture is watched), or an important question still waiting. " +
  "Never ask again what was asked or what the idea says, nor about colours, the price, the name, or what you can decide well yourself. " +
  "When nothing important is left, ask nothing. " +
  'Reply with STRICT JSON and nothing else (no markdown, no code fence) in the shape {"asks": [Question]}. ' +
  SHAPE;

type More = { product: string; answered: { header: string; text: string; answer: string }[]; open: string[]; room: number };

function unfence(text: string): string {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  return (fenced ? fenced[1] : text).trim();
}

async function briefWithAI(prompt: string): Promise<IdeaBrief | null> {
  const answer = await askText({ system: SYSTEM, user: prompt, json: true });
  const text = unfence(answer ?? "");
  if (!text || text.length > 12000) return null;
  try {
    return parseBrief(JSON.parse(text), prompt);
  } catch {
    return null;
  }
}

/** The next round, as the model's raw JSON (the workspace holds it to the rules and to the room left). */
async function moreWithAI(prompt: string, more: More): Promise<unknown | null> {
  const user = [
    `Idea: ${prompt}`,
    `Product: ${more.product}`,
    "Answered:",
    ...more.answered.map((a) => `- ${a.header} (${a.text}): ${a.answer}`),
    more.open.length ? `Not asked yet: ${more.open.join("; ")}` : "",
    `Ask at most ${more.room} questions.`,
  ]
    .filter(Boolean)
    .join("\n");
  const answer = await askText({ system: SYSTEM_MORE, user, json: true });
  const text = unfence(answer ?? "");
  if (!text || text.length > 12000) return null;
  try {
    const raw = JSON.parse(text) as { asks?: unknown };
    return Array.isArray(raw?.asks) ? raw : null;
  } catch {
    return null;
  }
}

const words = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const obj = typeof body === "object" && body !== null ? (body as { prompt?: unknown; title?: unknown; more?: unknown }) : {};
  const prompt = String(obj.prompt ?? "").trim();
  if (!prompt) return NextResponse.json({ error: "prompt is required" }, { status: 400 });
  if (obj.more && typeof obj.more === "object") {
    const m = obj.more as Record<string, unknown>;
    const more: More = {
      product: words(m.product, 60),
      answered: (Array.isArray(m.answered) ? m.answered : []).slice(0, 16).map((a) => {
        const x = (a ?? {}) as Record<string, unknown>;
        return { header: words(x.header, 20), text: words(x.text, 100), answer: words(x.answer, 120) };
      }),
      open: (Array.isArray(m.open) ? m.open : []).slice(0, 8).map((x) => words(x, 100)),
      room: Math.max(0, Math.min(4, Number(m.room) || 0)),
    };
    if (!more.room) return NextResponse.json({ asks: [] });
    const raw = await moreWithAI(prompt, more);
    return NextResponse.json(raw ?? { asks: null });
  }
  const title = String(obj.title ?? "").trim();
  const brief = (await briefWithAI(prompt)) ?? briefByRule(prompt, title || undefined);
  return NextResponse.json(brief);
}

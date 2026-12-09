// The guide's words on the phone: the web's (lib/tour/guide.ts GUIDE_STEPS), except where the
// phone's control has another name — Generate (the AI tab's send), Share to Feed (the phone has
// no Innovations), the bar under the top bar (no bell) — and the editor, which only a computer
// opens. A new idea on the phone is an IDEEZA AI run (D1): it asks its questions, shows the plan
// and waits for Start, which is the one charge; the picture and the build follow by themselves,
// so the steps say that, in the run screen's words (no Start drawing, no Build line).

import type { GuideStep, GuideStepId } from "@/lib/tour/guide";
import { PIECE_NAME, PIECE_ORDER } from "@/lib/ai-run/status";

/** "Schematic, PCB, 3D Module, BOM, Firmware and Assembly": the pieces a build makes, in the run's order. */
const pieces = PIECE_ORDER.map((k) => PIECE_NAME[k]);
const PIECES_LIST = `${pieces.slice(0, -1).join(", ")} and ${pieces[pieces.length - 1]}`;

const PHONE: Partial<Record<GuideStepId, { title?: string; body?: string; waiting?: string }>> = {
  idea: { body: "Say what you want to make in plain words, like “a lamp that turns on when I clap”, then press Generate." },
  answer: {
    title: "Answer its questions",
    body: "Answer its questions one at a time, then look over the plan and press Start. Nothing is charged before that.",
    waiting: "AI is reading your idea. Its first question shows here in a few seconds.",
  },
  concept: {
    body: "AI draws your product once you press Start. If the picture doesn’t come out, press Try again: no credits are used.",
    waiting: "AI is drawing your product. It usually takes under a minute.",
  },
  build: {
    title: "Let it build",
    body: `Your concept is ready. The build starts by itself and makes the ${PIECES_LIST}.`,
  },
  save: {
    body: "Your build is ready. Look over each piece, then press Save and choose a new project or one you have. It stays a draft until you publish it.",
    waiting: "Your build is running, about a minute. You can look around; the bar under the top bar tells you when it’s ready.",
  },
  editor: { body: "On a computer, open your product’s page and press Open in editor. AI already made every part; change anything you like." },
  share: { body: "Show it to the community: open ⋯ on your project and choose Share to Feed. It asks for the videos first." },
};

/** The step's name on the phone. */
export function phoneStepTitle(step: GuideStep): string {
  return PHONE[step.id]?.title ?? step.title;
}

/** What to do now, or what the app is doing while it works on the step. */
export function phoneStepWords(step: GuideStep, waiting: boolean): string {
  const own = PHONE[step.id];
  if (waiting) return own?.waiting ?? step.waiting ?? own?.body ?? step.body;
  return own?.body ?? step.body;
}

/** The editor step, which the phone leaves out of its count. */
export const ON_A_COMPUTER = "On a computer";

/** The guide's last card (the web's GuideDone), for the phone's tour. */
export const GUIDE_DONE = {
  title: "Your first product is done",
  body: "You made it, minted it and shared it. The tour shows the rest of IDEEZA, tab by tab.",
  action: "Take the tour",
};

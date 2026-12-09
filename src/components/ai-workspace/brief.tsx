"use client";

// The canvas while IDEEZA AI plans the product with you (owner 2026-12-08), before anything is drawn or charged.
//
// It is the dot field the whole way (reading-field.tsx), and only its words change with the step (owner: "the right
// side keeps the aesthetic and the animation; its content changes as each step needs"): your idea while its questions
// wait in the chat or it thinks about your answers, then the plan — the product it will make, the others it makes
// with it, and what you chose. Nothing on the canvas asks or changes anything: the questions, the plan's ticks and
// Start are in the card above the chat box (owner: "the plan's specs don't need changing again; the cards on the right
// don't look good; the chat card can show what is in the plan, everything ticked, untick what you don't want and
// start"). Unticking a product there takes it out of the words here at once.

import { withWords } from "@/lib/create/questions";
import { ReadingField } from "./reading-field";
import type { Run } from "./use-run";

export function BriefView({ r }: { r: Run }) {
  const ask = r.ask;
  if (!ask) return null;
  const idea = r.idea?.text?.trim() || r.chat?.title || ask.brief.product;
  if (ask.thinking)
    return <ReadingField idea={idea} label="Thinking about your answers" line="Then I ask what's still open, or make the plan." />;
  if (!ask.done) {
    const answered = ask.asked.filter((q) => ask.answers[q.id]).length;
    return (
      <ReadingField
        idea={idea}
        busy={false}
        label={`Planning it with you · ${answered} of ${ask.asked.length} answered`}
        line="Answer the questions in the chat. I'll make the plan from your answers."
      />
    );
  }
  const name = r.setup?.productName?.trim() || ask.brief.product;
  const chose = ask.rows.map((row) => row.value).filter(Boolean);
  return (
    <ReadingField
      idea={name}
      busy={false}
      done
      label="The plan is ready"
      lead={withWords(ask.making.map((c) => c.name)) || undefined}
      line={chose.length ? chose.join(" · ") : "Press Start in the chat when you're ready."}
    />
  );
}

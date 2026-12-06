// The web's project question (owner 2026-12-03, report LSQUG71isiWGrHEKoGwH1v): generation starts
// on the prompt and nothing asks for a project before or while drawing. Save asks where it goes:
// two radio cards, New project (picked first, its name inside) and A project I have (the list);
// several products only start a new project unless the chat came from a project's Add a product,
// which keeps that project. Whatever is saved stays a draft.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../src/${path}`, import.meta.url), "utf8");

test("setup question: asks only what to build; one product answers itself; Add a product keeps its project", () => {
  const src = read("components/create/setup-turn.tsx");
  assert.doesNotMatch(src, /Which project is (this|these) for\?|What should the project be called\?/);
  assert.match(src, /const answersItself = status === "asking" && companions\.length === 0;/);
  assert.match(src, /onAnswer\(\{ projectId: addTo\?\.id \?\? "", projectName: "", picked: \[\] \}\)/);
  assert.match(src, /It stays a draft: you pick its project when you save\./);
});

test("Build gate: no project question and no plan card", () => {
  const chat = read("components/create/concept-chat.tsx");
  assert.doesNotMatch(chat, /gateLimit|gateNeedsRoom|projectLimit=/);
  assert.doesNotMatch(read("components/create/confirm-build-dialog.tsx"), /projectLimit/);
});

test("Save: New project or A project I have, the draft line, a button that says what happens", () => {
  const save = read("components/create/save-step.tsx");
  assert.match(save, /<ProjectChoices/);
  assert.match(save, /"It stays a draft until you publish it\. Saving doesn't use one of your plan's projects\."/);
  assert.match(save, /: "Save as new project";/);
  assert.match(save, /`Add to \$\{joinTarget\.name\}`/);
  const choices = read("components/create/project-choices.tsx");
  assert.match(choices, /role="radiogroup"/);
  assert.match(choices, /title: "New project"/);
  assert.match(choices, /title: "A project I have"/);
});

test("Save: several products never get to join a project at Save; a chosen project (Add a product) is kept", () => {
  const save = read("lib/manual/save-step.ts");
  assert.match(save, /const canJoin = single && projects\.length > 0;/);
  assert.match(save, /if \(chosen\) return \{ kind: "join", project: chosen \};/);
});

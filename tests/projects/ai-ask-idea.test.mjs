// ASK-IDEA (owner 2026-12-09 "Yes, fix both", phone run audit H3 + H4): what the person said before Start is never asked
// again after the build, and IDEEZA AI's own picks never go against the idea. Web and phone share lib/create/questions.ts.
//   H3 — "Wall outlet" chosen for a model-written Power question carried no power kind, so the build asked
//        "Use Wall adapter (12 V · 2 A)?" anyway. Answers to a question about power now say their kind from their words.
//   H4 — "a smart plant pot that waters itself": the catalog missed "waters itself" and "Choose the rest for me" picked
//        "No, just tell me". The catalog reads it now; a model's question the idea answers is not asked; an option the
//        idea names leads, so it is the pick.
import { test } from "node:test";
import assert from "node:assert/strict";

const L = "../../.tmp-test/lib/";
const Q = await import(L + "create/questions.js");

const opt = (id, label, brief = label.toLowerCase()) => ({ id, label, detail: "", brief });
const modelPower = {
  id: "power",
  header: "Power",
  text: "How should the lamp get power?",
  options: [opt("wall_outlet", "Wall outlet"), opt("usb", "USB")],
};

test("ASK-IDEA-1 an answer to a model's power question says its kind (no power question after the build)", () => {
  const brief = { product: "Smart lamp", known: [], asks: [modelPower], by: "model" };
  const rounds = [[modelPower]];
  assert.equal(Q.briefPowerOf(brief, rounds, { power: { picked: ["wall_outlet"], by: "mine" } }), "wall");
  assert.equal(Q.briefPowerOf(brief, rounds, { power: { picked: ["usb"], by: "you" } }), "usb");
  assert.equal(Q.briefPowerOf(brief, rounds, { power: { picked: [], other: "two AA batteries", by: "you" } }), "aa");
  assert.equal(Q.batteryOfPower(Q.briefPowerOf(brief, rounds, { power: { picked: ["wall_outlet"], by: "mine" } })), "adapter");
  // Nothing about power answered: still asked after the build.
  assert.equal(Q.briefPowerOf(brief, rounds, {}), null);
});

test("ASK-IDEA-2 the model's power options carry their kind once parsed; a charging question says nothing about power", () => {
  const b = Q.parseBrief({
    product: "Smart lamp",
    asks: [
      { header: "Power", text: "How is it powered?", options: [{ label: "Wall outlet" }, { label: "Rechargeable battery" }] },
      { header: "Charging", text: "How does the battery charge?", options: [{ label: "USB-C cable" }, { label: "Wireless pad" }] },
    ],
  });
  assert.deepEqual(b.asks[0].options.map((o) => o.power), ["wall", "battery"]);
  assert.deepEqual(b.asks[1].options.map((o) => o.power ?? null), [null, null]);
  assert.equal(Q.powerOfWords("Built-in battery · USB-C"), "battery");
  assert.equal(Q.powerOfWords("USB-C plug"), "usb");
  assert.equal(Q.powerOfWords("Mains adapter"), "wall");
  assert.equal(Q.powerOfWords("Blue"), null);
});

test("ASK-IDEA-3 the catalog reads 'waters itself': watering is known, not asked, and is the pump", () => {
  for (const idea of ["a smart plant pot that waters itself", "a self-watering plant pot", "plant pot that waters the plants automatically"]) {
    const b = Q.briefByRule(idea);
    assert.ok(!b.asks.some((q) => q.id === "water"), idea);
    assert.ok(b.known.some((f) => f.header === "Watering" && /pump/i.test(f.value)), idea);
  }
  // Without the idea saying it, it is asked.
  assert.ok(Q.briefByRule("a smart plant pot").asks.some((q) => q.id === "water"));
});

test("ASK-IDEA-4 a model's question the idea already answers is known, not asked", () => {
  const b = Q.parseBrief(
    {
      product: "Plant monitor",
      asks: [
        { header: "Watering", text: "Should it water the plant?", options: [{ label: "No, just tell me" }, { label: "Yes, with a pump" }] },
        { header: "Display", text: "Where do you see it?", options: [{ label: "Phone app" }, { label: "Small screen" }] },
      ],
    },
    "a smart plant pot that waters itself",
  );
  assert.deepEqual(b.asks.map((q) => q.header), ["Display"]);
  assert.ok(b.known.some((f) => f.header === "Watering"));
});

test("ASK-IDEA-5 an option the idea names leads, so 'Choose the rest for me' takes it; a 'no' never leads that way", () => {
  const q = { id: "mode", header: "Mode", text: "How should it work?", options: [opt("manual", "Manual only"), opt("self", "Self-watering")] };
  const led = Q.ideaFirst(q, "a pot that waters itself");
  assert.equal(led.options[0].id, "self");
  assert.deepEqual(Q.recommendedOf(led), ["self"]);
  // Said no to: stays as it was.
  assert.equal(Q.ideaFirst(q, "a pot without watering").options[0].id, "manual");
  // Nothing named: unchanged.
  assert.equal(Q.ideaFirst(q, "a smart pot").options[0].id, "manual");
  // Picks follow the led order.
  const rounds = [[led]];
  assert.deepEqual(Q.withMyPicks(rounds, {}).mode.picked, ["self"]);
});

test("ASK-IDEA-6 the next round is held to the idea too", () => {
  const rounds = [[modelPower]];
  const more = Q.parseMore(
    { asks: [{ header: "Watering", text: "Should it water itself?", options: [{ label: "No" }, { label: "Yes, a pump" }] }, { header: "Colour", text: "Which colour?", options: [{ label: "White" }, { label: "Black" }] }] },
    rounds,
    "a smart plant pot that waters itself",
  );
  assert.deepEqual(more.map((q) => q.header), ["Colour"]);
});

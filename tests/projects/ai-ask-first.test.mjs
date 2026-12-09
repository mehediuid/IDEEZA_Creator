// ASK-FIRST (owner 2026-12-08, plan AyZJkdXpwW6DLcyHfkrg8s, "sob recommended"): an idea that leaves the product open
// ("make an RC car") is asked about before anything is drawn or charged — CLI style, one question at a time, IDEEZA
// AI's pick first and already picked, "Something else…", Esc for my picks — and an idea that says enough asks
// nothing (D4). The answers feed the picture, the parts and the products it makes (D5), and a power answer means the
// power question after the build is never asked (D7). lib/create/questions.ts is the catalog and the rules; the AI
// workspace shows them (conversation.tsx's card, brief.tsx's What I'll make).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const L = "../../.tmp-test/lib/";
const Q = await import(L + "create/questions.js");
const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

const RC = "Make an RC car";
const COMPLETE = "A 1:10 off-road RC car with a 2.4 GHz handheld remote, a 2S Li-Po charged over USB-C and LED headlights.";

test("ASK-1: 'make an RC car' asks four questions, each with IDEEZA AI's pick first; nothing it decides itself is listed", () => {
  const b = Q.briefByRule(RC);
  assert.equal(b.product, "RC car");
  assert.deepEqual(
    b.asks.map((q) => q.header),
    ["Control", "Size", "Power", "Extras"],
  );
  assert.deepEqual(b.known, []);
  assert.equal(b.picks, undefined, "no 'my pick' rows (owner 2026-12-08: it asks me nothing, listing it only confuses)");
  for (const q of b.asks) {
    assert.ok(q.options.length >= 2 && q.options.length <= 4, q.header);
    assert.ok(q.header.length <= Q.HEADER_MAX);
    for (const o of q.options) assert.ok(o.detail && o.brief, `${q.header} · ${o.label}`);
  }
  assert.deepEqual(Q.roundsOf(b).map((r) => r.length), [4], "the first round is the reading's first four");
  assert.deepEqual(Q.recommendedOf(b.asks[0]), ["remote"]);
  assert.deepEqual(Q.recommendedOf(b.asks[3]), ["lights"], "extras pick several; the pick is headlights");
  assert.match(Q.askWords(b, 4), /^An RC car can be built many ways\. Before I draw it, I have \*\*4 quick questions\*\*\./);
  assert.equal(Q.readWords(b), "✓ Read your idea · ✓ Checked what an RC car needs");
});

test("ASK-2: an idea that says enough asks nothing (D4); what it says is 'your idea', and its remote comes with it", () => {
  const b = Q.briefByRule(COMPLETE);
  assert.equal(b.asks.length, 0);
  const rounds = Q.roundsOf(b);
  assert.equal(Q.askedOf(rounds).length, 0);
  assert.deepEqual(
    b.known.map((f) => `${f.header}: ${f.value}`),
    ["Control: Handheld remote · 2.4 GHz", "Size: 1:10", "Power: Built-in battery · USB-C", "Extras: Headlights"],
  );
  assert.equal(Q.briefPowerOf(b, rounds, {}), "battery");
  assert.deepEqual(
    Q.alsoMakesOf(b, rounds, {}, []).map((c) => `${c.name} · ${c.because}`),
    ["Remote controller · Your idea: Handheld remote"],
  );
  const lamp = Q.briefByRule("A USB-C desk lamp you touch to dim, warm white light");
  assert.equal(lamp.asks.length, 0, "the lamp's power, control and light are all said");
  assert.equal(Q.briefPowerOf(lamp, Q.roundsOf(lamp), {}), "usb");
});

test("ASK-3: typed words answer the questions they name; 'ok' takes the pick; 'you choose' takes every pick", () => {
  const b = Q.briefByRule(RC);
  const rounds = Q.roundsOf(b);
  const t = Q.typedAnswersOf(rounds, {}, "big one with lights", "control");
  assert.deepEqual(t.answered, ["size", "extras"]);
  assert.deepEqual(t.answers.size.picked, ["large"]);
  assert.deepEqual(t.answers.extras.picked, ["lights"]);
  assert.equal(t.answers.control, undefined, "how it is driven still waits");
  const ok = Q.typedAnswersOf(rounds, t.answers, "ok", "control");
  assert.deepEqual(ok.answers.control, { picked: ["remote"], by: "typed" });
  const other = Q.typedAnswersOf(rounds, ok.answers, "a solar panel on the roof", "power");
  assert.deepEqual(other.answers.power, { picked: [], other: "a solar panel on the roof", by: "typed" }, "words that name nothing are its Something else");
  const mine = Q.typedAnswersOf(rounds, {}, "you choose");
  assert.equal(mine.mine, true);
  assert.equal(Q.pendingOf(rounds, mine.answers).length, 0);
});

test("ASK-4: in rounds — four, then what the answers opened; Esc fills a round; it stops when nothing is open or the budget is spent", () => {
  const b = Q.briefByRule(RC);
  const one = Q.roundsOf(b);
  const a = Q.withMyPicks(one, { extras: { picked: ["lights", "camera"], by: "you" } });
  assert.equal(Q.pendingOf(one, a).length, 0, "Esc: every question left in the round takes the pick");
  assert.equal(a.control.by, "mine");
  const next = Q.moreByRule(b, one, a);
  assert.deepEqual(next.map((q) => q.id), ["camera_view"], "the camera opens one more question, asked in the next round");
  const two = [...one, next];
  assert.deepEqual(Q.pendingOf(two, a).map((q) => q.id), ["camera_view"]);
  const a2 = { ...a, camera_view: { picked: ["live"], by: "you" } };
  assert.deepEqual(Q.moreByRule(b, two, a2), [], "nothing more: the plan comes");
  // The camera taken off again: its question goes with it.
  const off = { ...a2, extras: { picked: ["lights"], by: "you" } };
  assert.deepEqual(Q.askedOf(Q.liveRoundsOf(two, off)).map((q) => q.id), ["control", "size", "power", "extras"]);
  // Five needed: four now, one after thinking (owner: "if 5 are needed, 5 come").
  const five = { ...b, asks: [...b.asks, { id: "range", header: "Range", text: "How far?", options: b.asks[0].options }] };
  assert.deepEqual(Q.moreByRule(five, Q.roundsOf(five), Q.withMyPicks(Q.roundsOf(five), {})).map((q) => q.id), ["range"]);
  // The budget: three rounds at most, twelve questions in all.
  assert.equal(Q.roomOf([[], [], []]), 0);
  assert.equal(Q.roomOf([Array.from({ length: 10 }, () => b.asks[0])]), 2);
  assert.notEqual(Q.answersKey(a), Q.answersKey(a2), "a changed answer means the plan is made again");
  assert.equal(Q.answersKey({ x: { picked: ["b", "a"], by: "you" } }), Q.answersKey({ x: { picked: ["a", "b"], by: "typed" } }));
});

test("ASK-5: the answers are what the picture and parts are made from, and they bring their products (D5)", () => {
  const b = Q.briefByRule(RC);
  const rounds = Q.roundsOf(b);
  const a = Q.withMyPicks(rounds, { power: { picked: ["pack"], by: "you" } });
  const prompt = Q.briefPromptOf(RC, rounds, a);
  assert.equal(
    prompt,
    "Make an RC car. Driven from a 2.4 GHz handheld remote; about 25 cm long (1:16 scale); a swappable battery pack; LED headlights.",
  );
  assert.ok(Q.sameProduct("RC transmitter", "Remote controller"), "a transmitter is the remote");
  assert.ok(Q.sameProduct("Charging dock", "Battery charger"));
  assert.ok(!Q.sameProduct("Battery charger", "Remote controller"));
  const offered = [{ id: "remote-control", name: "Remote control", why: "The reading's own remote." }];
  assert.deepEqual(
    Q.alsoMakesOf(b, rounds, a, offered).map((c) => `${c.name} · ${c.from}`),
    ["Remote control · answer", "Battery charger · answer"],
    "the reading's remote is kept under its own name; the packs bring a charger",
  );
  assert.equal(Q.alsoMakesOf(b, rounds, a, offered)[0].because, "You chose Handheld remote");
  const app = { ...a, control: { picked: ["app"], by: "you" } };
  assert.deepEqual(
    Q.alsoMakesOf(b, rounds, app, offered).map((c) => c.name),
    ["Battery charger"],
    "a phone app needs no remote, even one the reading offered",
  );
  assert.equal(Q.batteryOfPower(Q.briefPowerOf(b, rounds, { power: { picked: ["aa"], by: "you" } })), "aa-4");
  assert.equal(Q.batteryOfPower("usb"), "none");
  assert.equal(Q.batteryOfPower("battery"), undefined, "a rechargeable pack is sized by the parts");
});

test("ASK-6: the plan's product lists what your idea says and each answer, nothing else", () => {
  const b = Q.briefByRule("Make an RC car with headlights");
  const rows = Q.briefRowsOf(b, Q.roundsOf(b), { control: { picked: ["remote"], by: "you" } });
  assert.deepEqual(
    rows.map((r) => `${r.header}=${r.value} (${r.source})`),
    [
      "Extras=Headlights (idea)",
      "Control=Handheld remote · 2.4 GHz (you)",
      "Size=Waiting for your answer (waiting)",
      "Power=Waiting for your answer (waiting)",
    ],
  );
});

test("ASK-7: the model's questions are held to the rules: 8 named, 2–4 options, short tabs; its next round never repeats one", () => {
  const opt = (label, extra = {}) => ({ label, detail: "d", brief: label.toLowerCase(), ...extra });
  const q = (header, n = 3) => ({ header, text: `${header}?`, options: Array.from({ length: n }, (_, i) => opt(`${header} ${i}`)) });
  const b = Q.parseBrief({
    product: "Smart doorbell",
    power: "battery",
    known: [{ header: "Camera", value: "1080p" }],
    asks: [q("Chime"), q("A very long header indeed"), q("Mount", 1), q("Night"), q("Storage", 6), q("Talk")],
    picks: [q("Brain", 2)],
  });
  assert.equal(b.product, "Smart doorbell");
  assert.deepEqual(b.asks.map((x) => x.header), ["Chime", "A very long", "Night", "Storage", "Talk"]);
  assert.equal(b.picks, undefined, "what the model would decide itself is not kept");
  assert.equal(b.asks[3].options.length, 4, "six options cut to four");
  const rounds = Q.roundsOf(b);
  assert.deepEqual(rounds[0].map((x) => x.header), ["Chime", "A very long", "Night", "Storage"]);
  const more = Q.parseMore({ asks: [q("Chime"), q("Talk"), q("Battery"), q("Wi-Fi"), q("Bell"), q("Lock")] }, rounds);
  assert.deepEqual(more.map((x) => x.header), ["Talk", "Battery", "Wi-Fi", "Bell"], "never Chime again; four at a time");
  assert.deepEqual(Q.parseMore({ asks: [] }, rounds), [], "nothing more: the plan");
  assert.equal(Q.parseMore({ nope: 1 }, rounds), null, "unusable: the catalog's rule decides");
  const sized = Q.parseBrief({ product: "RC car", asks: [{ header: "Size", text: "How big?", options: [opt("Small, hand-sized"), opt("About 30 cm long"), opt("Large, about 60 cm")] }] });
  assert.deepEqual(Q.typedAnswersOf(Q.roundsOf(sized), {}, "a big one").answers[sized.asks[0].id].picked, [sized.asks[0].options[2].id], "big → Large");
  const other = Q.parseBrief({ product: "RC car", asks: [{ header: "Control", text: "How?", options: [opt("Remote"), opt("Phone app"), opt("Other")] }] });
  assert.deepEqual(other.asks[0].options.map((o) => o.label), ["Remote", "Phone app"], "the card has its own Something else…");
  assert.equal(Q.briefPowerOf(b, rounds, {}), "battery", "the idea's power is kept");
  assert.equal(Q.parseBrief({ asks: [] }), null, "no product, no brief");
  const generic = Q.briefByRule("a smart doorbell");
  assert.deepEqual(generic.asks.map((x) => x.header), ["Power", "Where"], "an idea the catalog doesn't know: power and where it is used");
});

test("ASK-8: the workspace asks in rounds, thinks about each, says the plan, in DS parts, and never asks power twice (D7)", () => {
  const run = read("src/components/ai-workspace/use-run.ts");
  assert.match(run, /askFirst: true/);
  assert.match(run, /briefPowerOf\(setup\.brief, roundsOf\(setup\.brief, r\.brief\?\.rounds\)/);
  assert.match(run, /!powerSaid && !r\.questions\.some/);
  assert.match(run, /"Starting with what you chose\."/);
  // Once a round is answered: it thinks (steps shown), then the next round or the plan, said once each.
  assert.match(run, /const steps = thinkStepsOf\(rounds, given\);/);
  assert.match(run, /await nextRoundOf\(setup\.prompt, ask\.brief, rounds, given\)/);
  assert.match(run, /next\.length \? moreWords\(next\) : planWords\(names, again\)/);
  assert.match(run, /`think:\$\{n\}`/);
  assert.match(run, /done: pending\.length === 0 && !thinking && briefRec\?\.planned === key/);
  const flow = read("src/components/mobile/ai/use-concept-flow.ts");
  assert.match(flow, /askFirst \? ask\("\/api\/concept\/questions"\)/);
  assert.match(flow, /parseBrief\(asked, prompt\) \?\? briefByRule\(prompt, productName\)/);
  const card = read("src/components/ai-workspace/conversation.tsx");
  assert.match(card, /function AskCard\(/);
  assert.match(card, /<Radio size="sm" checked=\{on\} decorative \/>/);
  assert.match(card, /<Checkbox size="sm" checked=\{on\} disabled=\{locked\} decorative \/>/);
  assert.match(card, /<Badge tone="brand">Recommended<\/Badge>/);
  assert.match(card, /Something else…/);
  assert.match(card, /Esc my picks for the rest/);
  assert.match(card, /\{last \? "Done" : "Next"\}/, "a round's last answer goes to IDEEZA AI to think about");
  assert.doesNotMatch(card, /label: "Review"/, "no Review step: it thinks instead");
  assert.match(card, /!r\.ask\.thinking &&/, "the card steps aside while it thinks");
  assert.match(card, /r\.answerTyped\(words\)/);
  const turns = read("src/components/ai-workspace/turns.tsx");
  assert.match(turns, /\{r\.ask\?\.thinking && <ThinkingAnswers thinking=\{r\.ask\.thinking\} \/>\}/);
  assert.match(turns, /kind: "thought", id: m\.id, text: plain\(m\.text\), steps: m\.thinking/);
  // The plan is picked in the card above the chat box (owner 2026-12-08: "show what is in the plan here, all ticked,
  // untick what you don't want and submit"): a checkbox row per product, the main one locked, then Start with its price.
  assert.match(card, /\{q \? <AskQuestion key=\{q\.id\} r=\{r\} q=\{q\} onAct=\{onAct\} \/> : <AskPlan r=\{r\} \/>\}/);
  assert.match(card, /function AskPlan\(/);
  assert.match(card, /locked\s+plain\s+focusable\s+focusMark=\{false\}\s+label=\{name\}\s+tag=\{several \? "Main product" : undefined\}/);
  assert.match(card, /onPick=\{\(\) => r\.toggleAlso\(c\.id\)\}/);
  assert.match(card, /note=\{on \? c\.because : "Left out: not drawn or charged"\}/);
  assert.match(card, /Start\s+<CreditBadge credits=\{ask\.cost\} onBrand \/>/);
  assert.doesNotMatch(card, /Check the plan|onCheckStart/, "no button that only points at the canvas");
  // The canvas: only the dot field, its words following the step; nothing on it asks or changes anything.
  const brief = read("src/components/ai-workspace/brief.tsx");
  assert.match(brief, /label="Thinking about your answers"/);
  assert.match(brief, /label="The plan is ready"/);
  assert.match(brief, /lead=\{withWords\(ask\.making\.map\(\(c\) => c\.name\)\) \|\| undefined\}/);
  assert.doesNotMatch(brief, /Change|Toggle|SetupFooter|onAsk|my pick|Also makes/, "the plan's answers are not changed again on the canvas");
  const route = read("src/app/api/concept/questions/route.ts");
  assert.match(route, /askText\(\{ system: SYSTEM, user: prompt, json: true \}\)/);
  assert.match(route, /askText\(\{ system: SYSTEM_MORE, user, json: true \}\)/);
  assert.match(route, /\?\? briefByRule\(prompt/);
  assert.doesNotMatch(route, /"picks"/, "the model is not asked for picks of its own");
});

test("ASK-10: thinking about a round says what it went through, then the next questions or the plan", () => {
  const b = Q.briefByRule("Make a drone");
  assert.deepEqual(b.asks.map((q) => q.header), ["Size", "Camera", "Control", "Power"]);
  const rounds = Q.roundsOf(b);
  const a = {
    size: { picked: ["palm"], by: "you" },
    camera: { picked: ["live"], by: "you" },
    control: { picked: ["remote"], by: "you" },
    power: { picked: ["pack"], by: "you" },
  };
  const steps = Q.thinkStepsOf(rounds, a);
  assert.deepEqual(steps.map((s) => s.text), ["Reading your answers", "Checking what they change", "Working out what's still open"]);
  assert.match(steps[0].detail, /^Size: Palm-sized · indoors · Camera: Live view · Control: Handheld remote · 2\.4 GHz · 1 more$/);
  assert.equal(steps[1].detail, "Remote controller is a product of its own to make.");
  const next = Q.moreByRule(b, rounds, a);
  assert.deepEqual(next.map((q) => q.header), ["Live view"], "live view opens where it is watched");
  assert.equal(Q.thoughtSteps(steps, next)[2].detail, "1 more to ask: Live view");
  assert.equal(Q.thoughtSteps(steps, [])[2].detail, "Nothing more to ask");
  assert.equal(Q.moreWords(next), "Your answers leave one thing open, so I have **1 more question**. Then I'll make the plan.");
  assert.equal(
    Q.planWords(["Compact Drone", "Remote controller"], false),
    "I have everything I need. The plan: **Compact Drone**, with a **Remote controller**. Untick what you don't need, then press Start.",
  );
  assert.equal(Q.withWords(["Remote Controller", "Ground Station"]), "with a Remote Controller and a Ground Station");
  assert.equal(Q.withWords(["Air quality sensor"]), "with an Air quality sensor");
  assert.equal(Q.withWords([]), "");
  assert.match(Q.planWords(["Lamp"], false), /\*\*Lamp\*\*\. Press Start when you're ready\.$/);
  assert.match(Q.planWords(["Lamp"], true), /^I've made the plan again with your change\. The plan: \*\*Lamp\*\*\./);
});

test("ASK-9: while the idea is read the whole canvas is the dot field with the idea read in its middle (owner 2026-12-08)", () => {
  const canvas = read("src/components/ai-workspace/canvas.tsx");
  const field = read("src/components/ai-workspace/reading-field.tsx");
  const css = read("src/app/globals.css");
  // The old card in an empty canvas is gone; the field takes the canvas.
  assert.match(canvas, /return <ReadingField idea=\{prompt\} \/>;/);
  assert.doesNotMatch(canvas, /title="Reading your idea"/);
  // Colours and sizes come from the design system, read live so the theme switch reaches the field.
  for (const v of ["--color-border-strong", "--color-icon-brand", "--spacing-12", "--border-width-1", "--opacity-muted"]) {
    assert.ok(field.includes(`"${v}"`), `${v} is read`);
  }
  assert.doesNotMatch(field, /#[0-9a-f]{3,8}\b|rgba?\(/i, "no colours of its own");
  // Calm when asked: no loop under reduced motion; the words are still a status for screen readers.
  assert.match(field, /prefers-reduced-motion: reduce/);
  assert.match(field, /role="status"/);
  assert.match(field, /<span className="sr-only">\{lead \? `\$\{idea\}, \$\{lead\}` : idea\}<\/span>/);
  // It answers the pointer (owner 2026-12-08: "when the mouse moves over it, it should answer"): the dots near it lean
  // away and light, a tap sends a ring; all eased frame by frame, none of it under reduced motion (no loop runs).
  assert.match(field, /host\.addEventListener\("pointermove", onMove\)/);
  assert.match(field, /host\.addEventListener\("pointerdown", onDown\)/);
  assert.match(field, /host\.removeEventListener\("pointermove", onMove\)/);
  assert.match(field, /const follow = 1 - Math\.exp\(-dt \* 10\)/);
  // The reading keyframe moves colour only, through the DS text colours.
  const kf = css.slice(css.indexOf("@keyframes ix-ai-read"), css.indexOf(".ix-ai-read {"));
  assert.ok(kf.includes("--color-text-brand") && kf.includes("--color-text-primary") && kf.includes("--color-text-tertiary"));
  assert.doesNotMatch(kf, /transform|opacity|filter|shadow/);
});

test("ASK-11: a dropped connection while the idea is read is tried again, and an odd saved round never breaks the page", async () => {
  const { postJson, RETRY_WAITS } = await import(L + "create/post-json.js");
  const ok = (body) => ({ ok: true, json: async () => body });
  // The server restarting: two network failures, then the answer.
  let calls = 0;
  const slept = [];
  const flaky = async () => {
    calls += 1;
    if (calls < 3) throw new TypeError("network error");
    return ok({ asks: [] });
  };
  assert.deepEqual(await postJson("/x", { prompt: "a drone" }, { fetcher: flaky, sleep: async (ms) => void slept.push(ms) }), { asks: [] });
  assert.equal(calls, 3);
  assert.deepEqual(slept, [...RETRY_WAITS]);
  // Never back: null once the waits are used up, so the catalog stands in.
  let down = 0;
  const gone = async () => {
    down += 1;
    throw new TypeError("Failed to fetch");
  };
  assert.equal(await postJson("/x", {}, { fetcher: gone, sleep: async () => {} }), null);
  assert.equal(down, RETRY_WAITS.length + 1);
  // The server's own answer is final: an error code, or a body that isn't JSON, is not tried again.
  let said = 0;
  assert.equal(await postJson("/x", {}, { fetcher: async () => (said += 1, { ok: false, json: async () => ({}) }), sleep: async () => {} }), null);
  assert.equal(said, 1);
  let bad = 0;
  const notJson = async () => (bad += 1, { ok: true, json: async () => { throw new SyntaxError("Unexpected token"); } });
  assert.equal(await postJson("/x", {}, { fetcher: notJson, sleep: async () => {} }), null);
  assert.equal(bad, 1);
  // The model saying nothing about the next round is not a failed request (no red line in the console): { asks: null },
  // which the workspace reads as "ask what the catalog finds".
  assert.match(read("src/app/api/concept/questions/route.ts"), /return NextResponse\.json\(raw \?\? \{ asks: null \}\);/);
  assert.doesNotMatch(read("src/app/api/concept/questions/route.ts"), /status: 422/);
  assert.equal(Q.parseMore({ asks: null }, Q.roundsOf(Q.briefByRule("Make a drone"))), null);
  // Both reads go through it.
  assert.match(read("src/components/mobile/ai/use-concept-flow.ts"), /const ask = \(path: string\) => postJson\(path, \{ prompt \}\);/);
  assert.match(read("src/components/ai-workspace/use-run.ts"), /const reply = await postJson\("\/api\/concept\/questions"/);
  // A saved round of another shape (an older record) asks the reading's first round again instead of breaking.
  const b = Q.briefByRule("Make a drone");
  const first = Q.roundsOf(b).map((r) => r.map((q) => q.id));
  for (const odd of [1, "x", {}, [1], [[{}]], [null]]) assert.deepEqual(Q.roundsOf(b, odd).map((r) => r.map((q) => q.id)), first);
  const saved = [b.asks.slice(0, 2), b.asks.slice(2, 3)];
  assert.equal(Q.roundsOf(b, saved), saved, "a good saved round is kept");
});

// Phone AI flow, phase 6 "away and back" (judge §6): an IDEEZA AI run calls the person back. The bell's run notices
// (one per moment, stable ids so the read state holds), the build pill's run line and what lands where (`?need=`),
// and a run's build never said twice (the build notices leave runs out). The engine's words come in as a lens: the
// stand-in below says what status.ts says for these records.
import { test } from "node:test";
import assert from "node:assert/strict";

const N = await import("../../.tmp-test/lib/ai-run/notices.js");
const { buildNotices } = await import("../../.tmp-test/lib/notifications/sources.js");
const { phoneHrefOf } = await import("../../.tmp-test/lib/notifications/phone.js");
const { answersKey } = await import("../../.tmp-test/lib/create/questions.js");

const T0 = new Date(2026, 11, 9, 10, 0).getTime();
const MIN = 60_000;

const NAME = { "3d": "3D Module", pcb: "PCB", code: "Firmware", wiring: "Schematic", assembly: "Assembly", parts: "BOM" };

function statusOf(job) {
  if (job.status === "queued" || job.status === "failed") return job.status;
  const live = [...job.items, ...(job.companions ?? []).flatMap((c) => c.items)].filter((i) => i.status !== "skipped");
  if (live.every((i) => i.status === "ready")) return "ready";
  if (live.some((i) => i.status === "building" || i.status === "pending")) return "running";
  return "partial";
}

/** What status.ts says for these records (runStatusOf before the build, issueRows from the job). */
const lens = {
  statusOf,
  runNameOf: ({ chatTitle, job, savedName }) => savedName || (job && !(job.companions ?? []).length ? job.title : "") || chatTitle || "Untitled idea",
  runStatusOf: (run, job, chat) => {
    if ((run?.questions ?? []).some((q) => q.status === "open")) return { tone: "needs", text: "1 question" };
    if (!job) {
      const setup = chat?.turns.find((t) => t.role === "setup");
      if (setup?.status === "asking" && setup.brief && !run?.brief?.startedAt) {
        const answers = run?.brief?.answers ?? {};
        const all = (run?.brief?.rounds ?? [setup.brief.asks]).flat();
        const done = all.every((q) => answers[q.id]) && run?.brief?.planned === answersKey(answers);
        return { tone: "needs", text: done ? "Ready to start" : "Waiting for your answers" };
      }
      const latest = chat?.turns.filter((t) => t.role === "assistant").at(-1);
      if (latest?.status === "pending") return { tone: "busy", text: "Drawing the concept" };
      if (latest?.status === "failed") return { tone: "error", text: "The picture didn't come out" };
      return null;
    }
    const st = statusOf(job);
    return st === "ready" ? { tone: "ok", text: "Ready · Checked" } : st === "running" ? { tone: "busy", text: "Building" } : { tone: "error", text: "Didn't finish" };
  },
  issueRows: (job, run) =>
    (job?.issues ?? []).map((i) => ({ ...i, state: run?.reviewed?.includes(i.key) ? "kept" : (run?.changes ?? []).some((c) => c.issueKey === i.key) ? "fixing" : "open" })),
  productLine: ({ concept, items, jobQueued }) => ({
    text: !items && concept === "none" ? "Reading your idea" : jobQueued ? "Waiting for the build before it to finish" : "Getting the build ready",
  }),
  pieceName: NAME,
  drawFail: (reason) => (reason === "busy" ? "The free image service was too busy to finish. No credits were used." : "The request didn't reach the image service. No credits were used."),
};

const Q = (id) => ({ id, header: id, text: `${id}?`, options: [{ id: `${id}-a`, label: "A", brief: "a" }, { id: `${id}-b`, label: "B", brief: "b" }] });
const brief = { product: "RC car", known: [], asks: [Q("control"), Q("size")], by: "rule" };

const chatOf = (turns = [], id = "c1") => ({ id, title: "RC Car", turns, createdAt: T0, updatedAt: T0 });
const setup = (status, extra = {}) => ({ id: "s1", role: "setup", prompt: "make an RC car", status, companions: [], ts: T0, ...extra });
const drawing = (status, extra = {}) => ({ id: "t1", role: "assistant", prompt: "RC car", kind: "concept", status, ts: T0 + MIN, ...extra });
const runOf = (extra = {}, chatId = "c1") => ({
  chatId,
  createdAt: T0,
  chosen: ["primary"],
  messages: [],
  questions: [],
  changes: [],
  versions: [],
  current: {},
  said: [],
  ...extra,
});
const item = (kind, status, progress = status === "ready" ? 100 : 0) => ({ kind, status, progress });
const jobOf = (extra = {}) => ({
  id: "b1",
  chatId: "c1",
  title: "RC Car",
  status: "running",
  items: [item("pcb", "ready"), item("3d", "building", 40), item("code", "pending")],
  companions: [],
  createdAt: T0 + 2 * MIN,
  updatedAt: T0 + 3 * MIN,
  creditsCharged: true,
  creditsRefunded: false,
  ...extra,
});
const ready = (extra = {}) => jobOf({ items: [item("pcb", "ready"), item("3d", "ready"), item("code", "ready")], endedAt: T0 + 5 * MIN, ...extra });

const notices = (run, chat, job, now = T0 + 10 * MIN) => N.runNotices({ [run.chatId]: run }, [chat], job ? [job] : [], now, lens);
const pill = (run, chat, job, now = T0 + 10 * MIN) => N.runPillOf(run, job ?? null, chat, lens, now);

test("reading, drawing and building are said on the pill only, never in the bell", () => {
  const reading = chatOf([setup("loading")]);
  assert.deepEqual(notices(runOf(), reading, null), []);
  const p = pill(runOf(), reading, null);
  assert.equal(p.title, "RC Car");
  assert.equal(p.detail, "Reading your idea");
  assert.equal(p.act, undefined, "working: nothing to do, the bar opens the run");
  assert.equal(p.href, "/m/ai/chat/c1");
  assert.equal(p.needs, false);
  assert.equal(p.lasting, true);

  const drawingChat = chatOf([setup("answered", { brief }), drawing("pending")]);
  const started = runOf({ brief: { answers: {}, startedAt: T0 } });
  assert.deepEqual(notices(started, drawingChat, null), []);
  assert.equal(pill(started, drawingChat, null).detail, "Drawing the concept");

  const building = jobOf();
  assert.deepEqual(notices(runOf(), drawingChat, building), []);
  const b = pill(runOf(), drawingChat, building);
  assert.equal(b.title, "RC Car");
  assert.equal(b.detail, "Building · 47 %", "the build's overall %, never a piece's (audit M1)");
  assert.equal(b.percent, 47, "the same number as the run screen's 2 pt line: every piece, a ready one at 100");
  assert.equal(pill(runOf(), drawingChat, jobOf({ status: "queued" })).detail, "Waiting for the build before it to finish");
  const stopped = pill(runOf(), drawingChat, jobOf({ pausedAt: T0 }));
  assert.equal(stopped.detail, "Stopped · 47 %");
  assert.equal(stopped.percent, 47);
});

test("the questions before drawing: a notice per round, then the plan; thinking says nothing in the bell", () => {
  const chat = chatOf([setup("asking", { brief })]);
  const asking = runOf({ brief: { answers: {} } });
  const [n] = notices(asking, chat, null);
  assert.equal(n.id, "run:c1:asks:1");
  assert.equal(n.kind, "product");
  assert.equal(n.title, "RC Car is waiting for your answers");
  assert.equal(n.href, "/ai/c1");
  assert.equal(phoneHrefOf(n), "/m/ai/chat/c1");
  const p = pill(asking, chat, null);
  assert.equal(p.title, "RC Car", "the name alone on line 1 (audit M11)");
  assert.equal(p.detail, "Waiting for your answers");
  assert.equal(p.mark, "brand", "a question in brand ink (audit M16)");
  assert.equal(p.act, "Answer");
  assert.equal(p.needs, true);
  assert.equal(p.noticeId, "run:c1:asks:1");

  const answers = { control: { picked: ["control-a"], by: "you" }, size: { picked: ["size-a"], by: "you" } };
  const round2 = runOf({ brief: { answers, rounds: [[Q("control"), Q("size")], [Q("camera")]] } });
  assert.equal(notices(round2, chat, null)[0].id, "run:c1:asks:2");

  const thinking = runOf({ brief: { answers, thinking: { at: T0, key: answersKey(answers), steps: [] } } });
  assert.deepEqual(notices(thinking, chat, null), []);
  assert.equal(pill(thinking, chat, null).detail, "Thinking about your answers");

  const plan = runOf({ brief: { answers, planned: answersKey(answers) } });
  const [pn] = notices(plan, chat, null);
  assert.equal(pn.id, "run:c1:plan");
  assert.equal(pn.title, "RC Car’s plan is ready");
  const pp = pill(plan, chat, null);
  assert.equal(pp.title, "RC Car");
  assert.equal(pp.detail, "Ready to start");
  assert.equal(pp.act, "Open");
});

test("a picture that didn't come out: the bell says so with the credits in words, the pill asks for a try again", () => {
  const chat = chatOf([setup("answered", { brief }), drawing("failed", { failReason: "busy" })]);
  const run = runOf({ brief: { answers: {}, startedAt: T0 } });
  const [n] = notices(run, chat, null);
  assert.equal(n.id, "run:c1:draw-failed:t1");
  assert.equal(n.title, "Couldn’t draw RC Car’s picture");
  assert.match(n.body, /No credits were used\.$/);
  assert.equal(N.runPopsUp(n), false, "a try again stays out of the browser's pop-ups");
  const p = pill(run, chat, null);
  assert.equal(p.title, "RC Car");
  assert.equal(p.detail, "The picture didn't come out");
  assert.equal(p.tone, "error");
  assert.doesNotMatch(`${p.title} ${p.detail ?? ""}`, /free/i);
});

test("a question on a built product lands on the run with ?need=q:", () => {
  const chat = chatOf([setup("answered"), drawing("ready")]);
  const q = { id: "q_power_primary", productId: "primary", productName: "RC Car", topic: "Power", text: "Use 2S Li-Po for RC Car?", status: "open", askedAt: T0 + 6 * MIN };
  const run = runOf({ questions: [q] });
  const list = notices(run, chat, ready());
  const n = list.find((x) => x.id === "run:c1:q:q_power_primary");
  assert.equal(n.title, "RC Car needs one answer: Power");
  assert.equal(n.body, "Use 2S Li-Po for RC Car?");
  assert.equal(n.href, "/ai/c1?need=q%3Aq_power_primary");
  assert.equal(new URLSearchParams(phoneHrefOf(n).split("?")[1]).get("need"), "q:q_power_primary");
  assert.ok(phoneHrefOf(n).startsWith("/m/ai/chat/c1?need="));
  assert.equal(N.runPopsUp(n), true);
  const p = pill(run, chat, ready());
  assert.equal(p.title, "RC Car");
  assert.equal(p.detail, "Needs you · Power", "what waits, by its topic (audit M11)");
  assert.equal(p.state, "Needs you");
  assert.equal(p.mark, "brand");
  assert.equal(p.act, "Answer");
  assert.equal(p.href, "/m/ai/chat/c1?need=q%3Aq_power_primary");
  assert.equal(p.lasting, true, "it stays while the question waits");
  // Answered: gone.
  assert.equal(notices(runOf({ questions: [{ ...q, status: "kept" }] }), chat, ready()).some((x) => x.id.includes(":q:")), false);
});

test("an open issue: one notice per issue key, kept ones say nothing; the pill counts them", () => {
  const chat = chatOf([setup("answered"), drawing("ready")]);
  const key = "primary|design-rule|Traces too close — keep 0.2 mm";
  const job = ready({ projectId: "p1", issues: [{ key, productId: "primary", productName: "RC Car", place: "PCB", problem: "Traces too close — keep 0.2 mm" }] });
  const [n] = notices(runOf(), chat, job);
  assert.equal(n.id, `run:c1:issue:${key}`);
  assert.equal(n.title, "RC Car · PCB: Traces too close");
  assert.equal(n.projectId, "p1");
  assert.equal(new URLSearchParams(n.href.split("?")[1]).get("need"), `issue:${key}`);
  const p = pill(runOf(), chat, job);
  assert.equal(p.title, "RC Car");
  assert.equal(p.detail, "Needs you · PCB");
  assert.equal(p.mark, "warning", "an issue in warning ink (audit M16)");
  assert.equal(p.act, "Review");
  assert.equal(p.dismissBuild, "b1");
  assert.equal(p.lasting, false);
  assert.deepEqual(notices(runOf({ reviewed: [key] }), chat, job), [], "kept as it is: nothing waits (and saved: no ready)");
});

test("a priced change waits for the go-ahead once it is worked out", () => {
  const chat = chatOf([setup("answered"), drawing("ready")]);
  const change = { id: "ch1", productId: "primary", productName: "RC Car", ask: "make it red", summary: "Draw a red look", redoes: ["3d"], keeps: [], credits: 4, status: "proposed", at: T0 + 6 * MIN, thoughtAt: T0 + 7 * MIN };
  const run = runOf({ changes: [change] });
  const job = ready({ projectId: "p1" });
  assert.equal(notices(run, chat, job, T0 + 6.5 * MIN).length, 0, "still being worked out");
  const [n] = notices(run, chat, job);
  assert.equal(n.id, "run:c1:change:ch1");
  assert.equal(n.title, "RC Car · Change priced · 4 credits");
  assert.equal(n.href, "/ai/c1?need=change%3Ach1");
  const cp = pill(run, chat, job);
  assert.equal(cp.title, "RC Car");
  assert.equal(cp.detail, "Needs you · Change priced", "the price is said once, on the change's card");
  assert.equal(cp.act, "Review");
  const running = runOf({ changes: [{ ...change, status: "running" }], versions: [{ n: 1, productId: "primary" }] });
  assert.equal(pill(running, chat, jobOf({ projectId: "p1" })).detail, "Making Version 2 · 40 %", "the redo's own pieces, as the run screen's line");
});

test("paused for credits, a piece that didn't finish, a build stopped on our side", () => {
  const chat = chatOf([setup("answered"), drawing("ready")]);
  const paused = jobOf({ status: "queued", blocked: "credits", blockedAt: T0 + 4 * MIN });
  const [pn] = notices(runOf(), chat, paused);
  assert.equal(pn.id, "run:c1:paused:b1");
  assert.equal(pn.href, "/ai/c1?need=credits");
  assert.equal(phoneHrefOf(pn), "/m/ai/chat/c1?need=credits");
  assert.equal(pill(runOf(), chat, paused).detail, "Needs you · Paused for credits");

  const partial = jobOf({ items: [item("pcb", "failed"), item("3d", "ready")] });
  const [fn] = notices(runOf(), chat, partial);
  assert.equal(fn.id, "run:c1:failed:b1");
  assert.equal(fn.title, "RC Car: PCB didn’t finish");
  const fp = pill(runOf(), chat, partial);
  assert.equal(fp.title, "RC Car");
  assert.equal(fp.detail, "The PCB didn't finish");
  assert.equal(fp.tone, "error");
  assert.doesNotMatch(`${fp.title} ${fp.detail}`, /free/i);

  const system = jobOf({ status: "failed", failure: "system", creditsRefunded: true });
  const [sn] = notices(runOf(), chat, system);
  assert.equal(sn.title, "RC Car stopped");
  assert.equal(sn.body, "Your credits are back.");
  assert.equal(pill(runOf(), chat, system).detail, "It stopped on our side · Your credits are back.");
});

test("ready until it is saved; a deleted chat says nothing; ids stay the same over time", () => {
  const chat = chatOf([setup("answered"), drawing("ready")]);
  const [n] = notices(runOf(), chat, ready());
  assert.equal(n.id, "run:c1:ready");
  assert.equal(n.title, "RC Car is ready");
  const rp = pill(runOf(), chat, ready());
  assert.equal(rp.title, "RC Car");
  assert.equal(rp.detail, "Ready");
  assert.equal(rp.act, "Open");
  assert.equal(rp.tone, "done");
  assert.deepEqual(notices(runOf(), chat, ready({ projectId: "p1" })), []);
  assert.equal(pill(runOf(), chat, ready({ projectId: "p1" })), null);
  assert.deepEqual(N.runNotices({ c1: runOf() }, [], [ready()], T0, lens), []);
  const a = notices(runOf(), chat, ready(), T0 + 10 * MIN).map((x) => x.id);
  const b = notices(runOf(), chat, ready(), T0 + 99 * MIN).map((x) => x.id);
  assert.deepEqual(a, b);
});

test("a run's build is said once: the build notices leave runs out", () => {
  const chat = chatOf([setup("answered"), drawing("ready")]);
  const job = ready();
  const runs = { c1: runOf() };
  const atts = [
    { job, reason: "review", message: "Your build “RC Car” is ready to review." },
    { job: { ...job, id: "b2", chatId: "old" }, reason: "review", message: "Your build “Lamp” is ready to review." },
  ];
  const all = [...buildNotices(N.withoutRuns(atts, runs), () => true), ...N.runNotices(runs, [chat], [job], T0 + 10 * MIN, lens)];
  assert.deepEqual(
    all.map((n) => n.id),
    ["build:b2:review", "run:c1:ready"],
  );
});

test("helpers: the run on screen, a notice's moment, the orb's runs", () => {
  assert.equal(N.runOnScreen("/m/ai/chat/c1"), "c1");
  assert.equal(N.runOnScreen("/ai/c1"), "c1");
  assert.equal(N.runOnScreen("/m/ai"), null);
  assert.equal(N.runOnScreen("/messages/x"), null);
  assert.deepEqual(N.runMomentOf("run:c1:issue:a|b|c — d"), { chatId: "c1", moment: "issue" });
  assert.equal(N.runMomentOf("build:b1:review"), null);
  assert.deepEqual(N.runsNeedingYou([{ id: "run:c1:q:x" }, { id: "run:c1:ready" }, { id: "run:c2:plan" }, { id: "msg:1" }]), ["c1", "c2"]);
  assert.equal(N.runPhoneHref("c1", "issue:a|b"), "/m/ai/chat/c1?need=issue%3Aa%7Cb");
});
